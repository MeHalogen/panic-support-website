/**
 * Consistent footer on every screen: About story, contact links,
 * and maker credit. No email — none is public in the repo.
 */
import { useLanguage } from '../i18n/LanguageContext';

export default function AppFooter({ className = '' }: { className?: string }) {
  const { t } = useLanguage();
  const linkClass =
    'text-mist-500 hover:text-glow-300 whitespace-nowrap text-[13px] font-medium underline-offset-4 transition hover:underline sm:text-sm';
  return (
    <footer
      className={`border-night-700/50 mx-auto w-full max-w-7xl border-t px-4 pb-28 pt-6 text-center lg:pb-10 ${className}`}
    >
      <nav aria-label="Footer" className="flex flex-nowrap items-center justify-center gap-x-3 sm:gap-x-5">
        <a href="/about" className={linkClass}>
          {t('about.link')}
        </a>
        <a
          href="https://github.com/hasan2733/panic-support-website"
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          GitHub
        </a>
        <a
          href="https://abidhasan27.me"
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          Portfolio
        </a>
      </nav>
      <p className="text-mist-500 mt-4 text-sm">
        Built with ❤️ by{' '}
        <a
          href="https://abidhasan27.me"
          target="_blank"
          rel="noreferrer"
          className="text-glow-300 font-medium underline-offset-4 hover:underline"
        >
          Abid Hasan
        </a>
      </p>
    </footer>
  );
}
