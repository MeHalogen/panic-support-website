import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SLOW_REPLY_MS } from '../lib/chatRequest';
import { useSlowReply } from './useSlowReply';

describe('useSlowReply', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('stays false until the reply has taken longer than the delay', () => {
    const { result } = renderHook(({ active }) => useSlowReply(active), {
      initialProps: { active: true },
    });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS - 1));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
  });

  it('is never true while nothing is being sent', () => {
    const { result } = renderHook(() => useSlowReply(false));
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS * 3));
    expect(result.current).toBe(false);
  });

  it('turns off as soon as the reply arrives and starts over for the next one', () => {
    const { result, rerender } = renderHook(({ active }) => useSlowReply(active), {
      initialProps: { active: true },
    });
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS));
    expect(result.current).toBe(true);
    rerender({ active: false });
    expect(result.current).toBe(false);
    rerender({ active: true });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS));
    expect(result.current).toBe(true);
  });

  it('does not fire after the reply arrived before the delay', () => {
    const { result, rerender } = renderHook(({ active }) => useSlowReply(active), {
      initialProps: { active: true },
    });
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS - 100));
    rerender({ active: false });
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS));
    expect(result.current).toBe(false);
  });

  it('accepts a custom delay', () => {
    const { result } = renderHook(() => useSlowReply(true, 500));
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(true);
  });

  it('starts over when a retry replaces a slow request without active ever turning false', () => {
    const { result, rerender } = renderHook(
      ({ attempt }) => useSlowReply(true, SLOW_REPLY_MS, attempt),
      { initialProps: { attempt: 1 } },
    );
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS));
    expect(result.current).toBe(true);
    rerender({ attempt: 2 });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(SLOW_REPLY_MS - 1));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
  });
});
