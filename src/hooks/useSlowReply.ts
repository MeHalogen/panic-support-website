import { useEffect, useState } from 'react';
import { SLOW_REPLY_MS } from '../lib/chatRequest';

/**
 * True once `active` has stayed true for `delayMs` (default
 * {@link SLOW_REPLY_MS}); false again as soon as it turns false.
 *
 * `attempt` identifies the current request. When it changes (a retry replaces a
 * slow request without `active` ever being seen as false, because React batches
 * the false and true updates) the timer starts over and the result is false
 * again straight away.
 */
export function useSlowReply(
  active: boolean,
  delayMs: number = SLOW_REPLY_MS,
  attempt: number = 0,
): boolean {
  const [slowAttempt, setSlowAttempt] = useState<number | null>(null);
  useEffect(() => {
    if (!active) {
      setSlowAttempt(null);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlowAttempt(attempt), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs, attempt]);
  return active && slowAttempt === attempt;
}
