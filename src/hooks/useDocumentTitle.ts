import { useEffect, useRef } from 'react';
import { formatDocumentTitle } from '../lib/screenTitle';

/**
 * Sets the browser tab title to `<screenName> · Panic Support`, or back to the
 * page's original title when `screenName` is null. The original title is
 * restored when the component unmounts.
 */
export function useDocumentTitle(screenName: string | null) {
  const baseTitle = useRef<string | null>(null);
  if (baseTitle.current === null) baseTitle.current = document.title;

  useEffect(() => {
    document.title = formatDocumentTitle(screenName, baseTitle.current ?? document.title);
  }, [screenName]);

  useEffect(() => {
    const original = baseTitle.current;
    return () => {
      if (original !== null) document.title = original;
    };
  }, []);
}
