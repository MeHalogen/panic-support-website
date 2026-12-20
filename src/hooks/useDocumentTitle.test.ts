import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useDocumentTitle } from './useDocumentTitle';

describe('useDocumentTitle', () => {
  beforeEach(() => {
    document.title = 'Panic Support — My Recovery Space';
  });
  afterEach(() => {
    document.title = '';
  });

  it('sets the screen title and goes back to the base title for the dashboard', () => {
    const { rerender } = renderHook(({ name }) => useDocumentTitle(name), {
      initialProps: { name: 'Chat' as string | null },
    });
    expect(document.title).toBe('Chat · Panic Support');
    rerender({ name: 'Notes' });
    expect(document.title).toBe('Notes · Panic Support');
    rerender({ name: null });
    expect(document.title).toBe('Panic Support — My Recovery Space');
  });

  it('restores the original title when it unmounts', () => {
    const { unmount } = renderHook(() => useDocumentTitle('Settings'));
    expect(document.title).toBe('Settings · Panic Support');
    unmount();
    expect(document.title).toBe('Panic Support — My Recovery Space');
  });
});
