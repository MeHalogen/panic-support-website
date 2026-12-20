/**
 * Sentence-by-sentence speech for chat replies (issue #205).
 *
 * A reply is split into sentences that are queued as separate
 * `speechSynthesis` utterances, so the first sentence is heard while the
 * rest are still waiting. The browser queues utterances one after another,
 * so they never overlap, and `cancel()` clears the whole queue. Everything
 * here is the browser's own free speech synthesis.
 */

/** A sentence longer than this is cut at a comma, semicolon or space. */
export const MAX_UTTERANCE_CHARS = 220;

/** Words whose full stop does not end a sentence. */
const ABBREVIATIONS = new Set(['dr', 'mr', 'mrs', 'ms', 'vs', 'e.g', 'i.e']);

const SENTENCE_END = new Set(['.', '!', '?', '।', '॥', '…']);
const CLOSERS = new Set(['"', "'", ')', ']', '”', '’', '»']);

function isBoundary(line: string, end: number): boolean {
  // `end` is the index of the last terminator in a run such as "?!" or "...".
  const next = line[end + 1];
  if (next !== undefined && !/\s/.test(next) && !CLOSERS.has(next)) return false;
  if (line[end] !== '.') return true;
  const before = line.slice(0, end);
  const word = /([A-Za-z]+(?:\.[A-Za-z]+)*)$/.exec(before)?.[1]?.toLowerCase();
  if (word && ABBREVIATIONS.has(word)) return false;
  // A number such as "3. " in a list is not a finished sentence either.
  return !/(^|\s)\d+$/.test(before);
}

/** Cuts text that is still too long at the last comma or space before the limit. */
function cutLong(sentence: string): string[] {
  const out: string[] = [];
  let rest = sentence.trim();
  while (rest.length > MAX_UTTERANCE_CHARS) {
    const window = rest.slice(0, MAX_UTTERANCE_CHARS);
    let at = Math.max(
      window.lastIndexOf(', '),
      window.lastIndexOf('; '),
      window.lastIndexOf(': '),
      window.lastIndexOf('، '),
    );
    if (at < MAX_UTTERANCE_CHARS / 3) at = window.lastIndexOf(' ');
    if (at < 1) at = MAX_UTTERANCE_CHARS - 1;
    out.push(rest.slice(0, at + 1).trim());
    rest = rest.slice(at + 1).trim();
  }
  if (rest) out.push(rest);
  return out;
}

/**
 * Splits text into sentences for speaking. Breaks at . ! ? … and the Bangla
 * danda (।), at line breaks, and keeps the punctuation (and any closing quote
 * or bracket) with its sentence. It does not break inside numbers like 3.5,
 * after common abbreviations like "Dr.", or after a list number like "1.".
 */
export function splitSentences(text: string): string[] {
  const sentences: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    let start = 0;
    let i = 0;
    while (i < line.length) {
      if (!SENTENCE_END.has(line[i])) {
        i += 1;
        continue;
      }
      let end = i;
      while (end + 1 < line.length && SENTENCE_END.has(line[end + 1])) end += 1;
      if (isBoundary(line, end)) {
        let stop = end + 1;
        while (stop < line.length && CLOSERS.has(line[stop])) stop += 1;
        sentences.push(...cutLong(line.slice(start, stop)));
        start = stop;
        i = stop;
      } else {
        i = end + 1;
      }
    }
    const tail = line.slice(start).trim();
    if (tail) sentences.push(...cutLong(tail));
  }
  return sentences.map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

export interface SpeechQueueOptions {
  rate?: number;
  /** Called once, after the last sentence finished speaking. */
  onEnd: () => void;
  /** Called if speaking fails or is cancelled. */
  onError: () => void;
}

/**
 * Cancels anything already speaking, then queues one utterance per sentence.
 * Returns how many were queued (0 if there was nothing to say).
 */
export function speakInSentences(
  synth: Pick<SpeechSynthesis, 'cancel' | 'speak'>,
  createUtterance: (text: string) => SpeechSynthesisUtterance,
  text: string,
  { rate = 0.95, onEnd, onError }: SpeechQueueOptions,
): number {
  synth.cancel();
  const sentences = splitSentences(text);
  sentences.forEach((sentence, index) => {
    const utterance = createUtterance(sentence);
    utterance.rate = rate;
    if (index === sentences.length - 1) utterance.onend = onEnd;
    utterance.onerror = onError;
    synth.speak(utterance);
  });
  return sentences.length;
}
