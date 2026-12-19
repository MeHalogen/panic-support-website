import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WorryBalloon from './WorryBalloon';
import { LANGUAGE_STORAGE_KEY } from '../i18n/LanguageContext';

describe('WorryBalloon', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows the worry on a balloon, clears the input and removes it after floating', () => {
    vi.useFakeTimers();
    render(<WorryBalloon />);
    const input = screen.getByLabelText('Your worry');
    fireEvent.change(input, { target: { value: 'What if I fail?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Let it float' }));

    const balloon = screen.getByText('What if I fail?');
    expect(balloon).toBeInTheDocument();
    expect(input).toHaveValue('');

    act(() => {
      vi.advanceTimersByTime(8000);
    });
    expect(screen.queryByText('What if I fail?')).not.toBeInTheDocument();
  });

  it('fills the input from a preset phrase and states nothing is saved', () => {
    render(<WorryBalloon />);
    fireEvent.click(screen.getByRole('button', { name: 'My heart is racing' }));
    expect(screen.getByLabelText('Your worry')).toHaveValue('My heart is racing');
    expect(screen.getByText(/stays on your screen only/i)).toBeInTheDocument();
  });

  it('persists nothing', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<WorryBalloon />);
    fireEvent.change(screen.getByLabelText('Your worry'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Let it float' }));
    expect(setItem).not.toHaveBeenCalled();
    expect(sessionStorage.length).toBe(0);
  });

  it('does nothing for an empty worry', () => {
    render(<WorryBalloon />);
    expect(screen.getByRole('button', { name: 'Let it float' })).toBeDisabled();
  });

  it('uses Bangla strings when the language is Bangla', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');
    render(<WorryBalloon />);
    expect(screen.getByRole('button', { name: 'ভেসে যেতে দিন' })).toBeInTheDocument();
  });
});
