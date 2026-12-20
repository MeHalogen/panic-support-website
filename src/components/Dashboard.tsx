/**
 * Home dashboard: greeting, complete feature discovery hub, timed reflection
 * card, one-tap mood check-in, recovery trends, sleep log, and daily small step.
 */
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCollection } from '../hooks/useCollection';
import { useSiteContent } from '../hooks/useSiteContent';
import type {
  Episode,
  MoodLog,
  MoreView,
  PracticeSession,
  TabId,
  ThoughtRecord,
} from '../types';
import { addItem } from '../lib/db';
import { localDateKey, streakOf } from '../lib/streak';
import { MOTIVATIONAL_NOTES, MOTIVATIONAL_NOTES_BY_TONE } from '../data/motivationalNotes';
import { SMALL_STEPS } from '../data/smallSteps';
import {
  MotivationalNoteControls,
  useMotivationPreferences,
} from './MotivationalNotes';
import {
  VERIFIED_QURAN_VERSES,
  fetchTimedQuranAyah,
  pickTimedItem,
  timeWindowLabel,
  type VerifiedQuranQuote,
} from '../lib/timedQuotes';
import { Card, LoadErrorNotice, PageHeader, SafetyNote, Screen, SectionTitle } from './ui';
import {
  IconBook,
  IconChart,
  IconChat,
  IconCheck,
  IconGear,
  IconGround,
  IconHands,
  IconHeart,
  IconHelp,
  IconJournal,
  IconLeaf,
  IconMood,
} from './icons';
import ProgressTrendChart from './ProgressTrendChart';
import Toolbox from './Toolbox';
import type { ToolId } from '../lib/toolbox';
import SleepLogCard from './SleepLogCard';
import { useIslamicComfort } from '../context/IslamicComfortContext';
import { useLanguage, type StringKey } from '../i18n/LanguageContext';

const MOODS: { id: MoodLog['mood']; labelKey: StringKey; dot: string }[] = [
  { id: 'calm', labelKey: 'dash.moodCalm', dot: 'bg-glow-400' },
  { id: 'okay', labelKey: 'dash.moodOkay', dot: 'bg-softblue-300' },
  { id: 'anxious', labelKey: 'dash.moodAnxious', dot: 'bg-warm-300' },
  { id: 'tense', labelKey: 'dash.moodTense', dot: 'bg-accent-500' },
  { id: 'low', labelKey: 'dash.moodLow', dot: 'bg-rosesoft-300' },
];


export default function Dashboard({
  onTab,
  onMore,
  onPanic,
  onEmergency,
}: {
  onTab: (t: TabId) => void;
  onMore?: (v: Exclude<MoreView, null>) => void;
  onPanic: () => void;
  onEmergency?: () => void;
}) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const uid = user?.uid ?? null;
  const { items: sessions, error: sessionsError } = useCollection<PracticeSession>(
    uid,
    'practiceSessions',
  );
  const { items: records, error: recordsError } = useCollection<ThoughtRecord>(
    uid,
    'thoughtRecords',
  );
  const {
    items: episodes,
    loading: episodesLoading,
    error: episodesError,
  } = useCollection<Episode>(uid, 'episodes');
  const {
    items: moods,
    loading: moodsLoading,
    error: moodsError,
  } = useCollection<MoodLog>(uid, 'moodLogs');
  const loadError = sessionsError || recordsError || episodesError || moodsError;

  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t('dash.goodMorning')
      : hour < 18
        ? t('dash.goodAfternoon')
        : t('dash.goodEvening');
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Friend';

  // Auto-updating hourly quote state
  const [now, setNow] = useState(() => Date.now());
  const [quoteMode, setQuoteMode] = useState<'motivational' | 'islamic'>('motivational');
  // Islamic reflections appear only after explicit opt-in (#125).
  const { optedIn: islamicOptedIn } = useIslamicComfort();
  const effectiveQuoteMode = islamicOptedIn ? quoteMode : 'motivational';
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [timedQuran, setTimedQuran] = useState<VerifiedQuranQuote>(() =>
    pickTimedItem(VERIFIED_QURAN_VERSES),
  );

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!islamicOptedIn || quoteMode !== 'islamic') return;
    const controller = new AbortController();
    void fetchTimedQuranAyah(quoteOffset, controller.signal).then(({ quote }) => {
      setTimedQuran(quote);
    });
    return () => controller.abort();
  }, [islamicOptedIn, quoteMode, quoteOffset, now]);

  const smallStep = useMemo(() => {
    const dayNum = Math.floor(Date.now() / 86400000);
    return SMALL_STEPS[dayNum % SMALL_STEPS.length];
  }, []);

  const motivation = useMotivationPreferences(uid);
  const { items: adminMotivational } = useSiteContent('motivational');
  const motivationPool = useMemo(() => {
    const base =
      motivation.prefs.tone === 'all'
        ? MOTIVATIONAL_NOTES
        : MOTIVATIONAL_NOTES_BY_TONE[motivation.prefs.tone];
    if (motivation.prefs.tone !== 'all' || adminMotivational.length === 0) {
      return base;
    }
    return [
      ...adminMotivational.map((item) => ({
        id: item.id,
        label: item.subtitle || item.title,
        text: item.body,
        tone: 'gentle' as const,
      })),
      ...base,
    ];
  }, [adminMotivational, motivation.prefs.tone]);
  const timedMotivation = pickTimedItem(motivationPool, quoteOffset, now);
  const windowLabel = timeWindowLabel(new Date(now));

  const metrics = useMemo(() => {
    const days = new Set<string>();
    const push = (ts?: number) => {
      if (ts) days.add(localDateKey(new Date(ts)));
    };
    sessions.forEach((s) => push(s.createdAt));
    records.forEach((r) => push(r.createdAt));
    episodes.forEach((e) => push(e.createdAt));
    return {
      practices: sessions.length,
      journaled: records.length,
      logged: episodes.length,
      streak: streakOf(days),
    };
  }, [sessions, records, episodes]);

  const stepDoneToday = sessions.some(
    (s) =>
      s.kind === 'small-step' &&
      localDateKey(new Date(s.createdAt)) === localDateKey(),
  );
  const [stepError, setStepError] = useState('');
  const [markingStep, setMarkingStep] = useState(false);

  const markStepDone = async () => {
    if (!uid || stepDoneToday || markingStep) return;
    setMarkingStep(true);
    setStepError('');
    try {
      await addItem(uid, 'practiceSessions', {
        techniqueId: 'small-step',
        kind: 'small-step',
      });
    } catch {
      setStepError('That could not be saved. Please check your connection and try again.');
    } finally {
      setMarkingStep(false);
    }
  };

  const todayKey = localDateKey();
  const loggedToday = [...moods]
    .sort((a, b) => b.createdAt - a.createdAt)
    .find((m) => localDateKey(new Date(m.createdAt)) === todayKey);
  const [selectedMood, setSelectedMood] = useState<MoodLog['mood'] | null>(null);
  const [moodError, setMoodError] = useState('');
  const moodCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedMood(loggedToday?.mood ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedToday?.id]);

  const logMood = async (mood: MoodLog['mood']) => {
    if (!uid || mood === selectedMood) return;
    const previous = selectedMood;
    setSelectedMood(mood);
    setMoodError('');
    try {
      await addItem(uid, 'moodLogs', { mood });
    } catch {
      setSelectedMood(previous);
      setMoodError('That check-in could not be saved. Please check your connection and try again.');
    }
  };

  const needCards: {
    id?: ToolId;
    title: string;
    body: string;
    Icon: ComponentType<{ className?: string }>;
    action: () => void;
    accent?: 'calm' | 'warm';
  }[] = [
    {
      title: t('dash.cardCalmTitle'),
      body: t('dash.cardCalmBody'),
      Icon: IconHelp,
      action: onPanic,
      accent: 'calm',
    },
    {
      id: 'notes' as const,
      title: t('dash.cardNotesTitle'),
      body: t('dash.cardNotesBody'),
      Icon: IconJournal,
      action: () => onTab('journal'),
    },
    {
      id: 'practice' as const,
      title: t('dash.cardPracticeTitle'),
      body: t('dash.cardPracticeBody'),
      Icon: IconLeaf,
      action: () => onTab('practice'),
    },
    {
      id: 'chat' as const,
      title: t('dash.cardChatTitle'),
      body: t('dash.cardChatBody'),
      Icon: IconChat,
      action: () => onTab('chat'),
    },
    ...(onEmergency
      ? [
          {
            title: t('dash.cardReachTitle'),
            body: t('dash.cardReachBody'),
            Icon: IconHeart,
            action: onEmergency,
            accent: 'warm' as const,
          },
        ]
      : []),
    ...(onMore
      ? [
          {
            id: 'faith' as const,
      title: t('dash.cardFaithTitle'),
            body: islamicOptedIn
              ? t('dash.cardFaithBodyOn')
              : t('dash.cardFaithBodyOff'),
            Icon: IconHands,
            action: () => onMore('faith'),
          },
          {
            id: 'episodes' as const,
      title: t('dash.cardEpisodesTitle'),
            body: t('dash.cardEpisodesBody'),
            Icon: IconChart,
            action: () => onMore('episodes'),
          },
          {
            id: 'hospitals' as const,
      title: t('dash.cardHospitalsTitle'),
            body: t('dash.cardHospitalsBody'),
            Icon: IconGround,
            action: () => onMore('emergency-map'),
          },
        ]
      : []),
    {
      id: 'learn' as const,
      title: t('dash.cardLearnTitle'),
      body: t('dash.cardLearnBody'),
      Icon: IconBook,
      action: () => onTab('learn'),
    },
    ...(onMore
      ? [
          {
            id: 'settings' as const,
      title: t('dash.cardSettingsTitle'),
            body: t('dash.cardSettingsBody'),
            Icon: IconGear,
            action: () => onMore('settings'),
          },
        ]
      : []),
  ];

  const metricCards = [
    { label: t('dash.metricPractices'), value: metrics.practices },
    { label: t('dash.metricNotes'), value: metrics.journaled },
    { label: t('dash.metricLogged'), value: metrics.logged },
    { label: t('dash.metricStreak'), value: metrics.streak },
  ];

  return (
    <Screen>
      <PageHeader
        kicker={greeting}
        title={displayName}
        sub={t('dash.sub')}
      />

      <LoadErrorNotice message={loadError} />

      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
        {/* Left column: Complete Feature Discovery + Mood Check-in + Timed Reflection */}
        <section className="space-y-6">
          <div>
            <SectionTitle sub={t('dash.whatNeedSub')}>
              {t('dash.whatNeed')}
            </SectionTitle>
            <div className="mb-4">
              <Toolbox
                tools={needCards.flatMap((c) =>
                  c.id
                    ? [{ id: c.id, title: c.title, Icon: c.Icon, action: c.action }]
                    : [],
                )}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {needCards.map((c) => (
                <button
                  key={c.title}
                  type="button"
                  onClick={c.action}
                  className={`group flex min-h-28 items-start gap-3.5 rounded-3xl border p-4 text-left shadow-[0_8px_24px_rgba(36,56,43,0.04)] transition-all hover:-translate-y-0.5 ${
                    c.accent === 'calm'
                      ? 'border-glow-400/40 bg-glow-500/15 hover:bg-glow-500/20'
                      : c.accent === 'warm'
                        ? 'border-rosesoft-300/35 bg-rosesoft-300/10 hover:bg-rosesoft-300/15'
                        : 'border-night-700/70 bg-night-900/75 hover:border-glow-400/40 hover:bg-night-850'
                  }`}
                >
                  <div
                    className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${
                      c.accent === 'warm'
                        ? 'bg-rosesoft-300/20 text-rosesoft-300'
                        : 'bg-glow-500/15 text-glow-300 group-hover:bg-glow-500/20'
                    }`}
                  >
                    <c.Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="mb-1 text-sm font-semibold leading-snug text-mist-100">
                      {c.title}
                    </div>
                    <div className="text-xs leading-relaxed text-mist-500">{c.body}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Timed Auto-Updating Quote Card */}
          {motivation.prefs.hidden && effectiveQuoteMode === 'motivational' ? (
            <Card className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-mist-500">{t('dash.hiddenNotes')}</p>
              <button
                type="button"
                onClick={() => void motivation.update({ hidden: false })}
                className="min-h-10 rounded-full border border-glow-400/35 bg-glow-500/15 px-3 text-xs font-semibold text-glow-300"
              >
                {t('dash.showEncouragement')}
              </button>
            </Card>
          ) : (
          <Card className="border-glow-400/25 bg-glow-500/10">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-glow-300">
                {windowLabel} · Auto-updates hourly
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQuoteMode('motivational')}
                  aria-pressed={quoteMode === 'motivational'}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    quoteMode === 'motivational'
                      ? 'border-glow-400 bg-glow-500/20 text-glow-300'
                      : 'border-night-700 text-mist-500'
                  }`}
                >
                  {t('dash.motivational')}
                </button>
                {islamicOptedIn && (
                <button
                  type="button"
                  onClick={() => setQuoteMode('islamic')}
                  aria-pressed={quoteMode === 'islamic'}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                    quoteMode === 'islamic'
                      ? 'border-glow-400 bg-glow-500/20 text-glow-300'
                      : 'border-night-700 text-mist-500'
                  }`}
                >
                  Islamic
                </button>
                )}
                <button
                  type="button"
                  onClick={() => setQuoteOffset((o) => o + 1)}
                  className="rounded-full border border-night-700 px-2.5 py-1 text-[11px] font-medium text-mist-300 hover:text-mist-50"
                >
                  {t('dash.next')}
                </button>
              </div>
            </div>

            {effectiveQuoteMode === 'motivational' ? (
              <>
                <p className="mb-1 text-xs font-medium text-mist-500">
                  {timedMotivation.label}
                </p>
                <p className="font-display text-lg leading-relaxed text-mist-50">
                  “{timedMotivation.text}”
                </p>
                <MotivationalNoteControls
                  note={timedMotivation}
                  prefs={motivation.prefs}
                  loading={motivation.loading}
                  saveError={motivation.saveError}
                  update={motivation.update}
                  onToneChange={() => setQuoteOffset(0)}
                />
              </>
            ) : (
              <>
                <p className="mb-2 text-xs font-medium text-glow-300">
                  {timedQuran.reference}
                </p>
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic mb-2 text-right text-xl leading-[2] text-mist-50"
                >
                  {timedQuran.arabic}
                </p>
                <p className="text-sm italic leading-relaxed text-mist-100">
                  “{timedQuran.english}”
                </p>
                {onMore && (
                  <button
                    type="button"
                    onClick={() => onMore('faith')}
                    className="mt-2 text-xs font-medium text-glow-300 underline"
                  >
                    Open full Faith &amp; Quotes space →
                  </button>
                )}
              </>
            )}
          </Card>
          )}

          {/* One-tap mood check-in */}
          <div ref={moodCardRef} className="scroll-mt-6">
            <Card className="border-glow-400/20 bg-glow-500/5">
              <h3 className="mb-3 flex items-center gap-2 font-display text-lg text-mist-50">
                <IconMood className="h-5 w-5 text-glow-300" />
                {t('dash.moodTitle')}
              </h3>
              <div className="flex flex-wrap gap-2">
                {MOODS.map((mood) => (
                  <button
                    key={mood.id}
                    onClick={() => logMood(mood.id)}
                    aria-pressed={selectedMood === mood.id}
                    className={`flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-all ${
                      selectedMood === mood.id
                        ? 'border-glow-400/60 bg-glow-500/20 text-mist-50'
                        : 'border-white/10 text-mist-300 hover:border-glow-400/30 hover:bg-night-900/60'
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full ${mood.dot}`} />
                    {t(mood.labelKey)}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-mist-500">
                {selectedMood ? t('dash.moodNoted') : t('dash.moodPrivate')}
              </p>
              {moodError && (
                <p role="alert" className="mt-2 text-xs leading-relaxed text-rosesoft-300">
                  {moodError}
                </p>
              )}
            </Card>
          </div>
        </section>

        {/* Right column: Progress Metrics, Trend Chart, Small Step, Sleep Log */}
        <section>
          <SectionTitle sub={t('dash.progressSub')}>{t('dash.progress')}</SectionTitle>
          <div className="mb-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {metricCards.map((m) => (
              <Card key={m.label} className="!rounded-2xl !p-3.5 text-center sm:!p-4">
                <div className="font-display text-2xl text-glow-300">
                  {loadError ? '—' : m.value}
                </div>
                <div className="mt-1 text-[11px] leading-tight text-mist-500">{m.label}</div>
              </Card>
            ))}
          </div>

          <ProgressTrendChart
            moods={moods}
            episodes={episodes}
            loading={episodesLoading || moodsLoading}
          />

          <SectionTitle>{t('dash.smallStep')}</SectionTitle>
          <Card className="mb-4 border-glow-400/25 bg-glow-500/10">
            <p className="mb-4 leading-relaxed text-mist-100">{smallStep}</p>
            <button
              onClick={markStepDone}
              disabled={stepDoneToday || markingStep}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-glow-400/35 bg-glow-400/15 px-4 py-2 text-sm font-medium text-glow-300 hover:bg-glow-400/25 disabled:opacity-60"
            >
              <IconCheck className="h-4 w-4" />
              {stepDoneToday ? t('dash.doneToday') : markingStep ? t('dash.saving') : t('dash.markDone')}
            </button>
            {stepError && (
              <p role="alert" className="mt-2 text-xs leading-relaxed text-rosesoft-300">
                {stepError}
              </p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-mist-500">
              {t('dash.smallStepNote')}
            </p>
          </Card>

          <SleepLogCard uid={uid} moods={moods} />

          <SafetyNote />
        </section>
      </div>
    </Screen>
  );
}
