import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SlowReplyNotice } from './AIChat';

describe('SlowReplyNotice', () => {
  it('tells the user the reply is slow, in English and Bangla', () => {
    render(<SlowReplyNotice />);
    const notice = screen.getByTestId('slow-reply-notice');
    expect(notice).toHaveAttribute('role', 'status');
    expect(notice).toHaveTextContent('Still thinking');
    expect(notice).toHaveTextContent('এখনও ভাবছি');
  });

  it('shows no buttons when there is nothing to retry with', () => {
    render(<SlowReplyNotice />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('runs the retry and offline actions', () => {
    const onRetry = vi.fn();
    const onOffline = vi.fn();
    render(
      <SlowReplyNotice onRetry={onRetry} retryLabel="Retry with LLM7" onOffline={onOffline} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry with LLM7' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onOffline).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Use Offline CBT Guide now' }));
    expect(onOffline).toHaveBeenCalledTimes(1);
  });

  it('offers only the offline guide when no other model is available', () => {
    render(<SlowReplyNotice onOffline={() => undefined} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});
