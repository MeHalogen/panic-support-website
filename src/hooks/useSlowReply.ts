import { useEffect, useState } from 'react';
import { SLOW_REPLY_MS } from '../lib/chatRequest';

/**
 * True once `active` has stayed true for `delayMs` (default
 * {@link SLOW_REPLY_MS}); false again as soon as it turns false.
 */
export function useSlowReply(active: boolean, delayMs: number = SLOW_REPLY_MS): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSlow(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);
  return active && slow;
}
