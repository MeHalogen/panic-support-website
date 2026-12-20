import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Toolbox, { type ToolboxTool } from './Toolbox';
import { TOOLBOX_STORAGE_KEY } from '../lib/toolbox';
import { LANGUAGE_STORAGE_KEY } from '../i18n/LanguageContext';

const Icon = () => <svg aria-hidden="true" />;

function makeTools(actions: Record<string, () => void> = {}): ToolboxTool[] {
  const titles = {
    notes: 'Notes',
    practice: 'Practice',
    chat: 'Chat',
    faith: 'Faith',
    episodes: 'Episodes',
    hospitals: 'Hospitals',
    learn: 'Learn',
    settings: 'Settings',
  } as const;
  return (Object.keys(titles) as (keyof typeof titles)[]).map((id) => ({
    id,
    title: titles[id],
    Icon,
    action: actions[id] ?? (() => undefined),
  }));
}

const stored = () => JSON.parse(localStorage.getItem(TOOLBOX_STORAGE_KEY) ?? 'null');
const pinnedOrder = () =>
  within(screen.getByTestId('toolbox'))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

describe('Toolbox', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  it('suggests default tools when nothing is pinned, and pins from the suggestion', () => {
    render(<Toolbox tools={makeTools()} />);
    expect(screen.getByText(/Pin the tools you use most/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pin Practice' }));
    expect(stored()).toEqual(['practice']);
    expect(screen.getByRole('button', { name: 'Practice' })).toBeInTheDocument();
    expect(screen.queryByText(/Pin the tools you use most/)).toBeNull();
  });

  it('opens the pinned tool when it is tapped', () => {
    localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify(['chat']));
    const chat = vi.fn();
    render(<Toolbox tools={makeTools({ chat })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Chat' }));
    expect(chat).toHaveBeenCalledTimes(1);
  });

  it('shows saved pins in their saved order after a reload', () => {
    localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify(['learn', 'chat', 'notes']));
    render(<Toolbox tools={makeTools()} />);
    expect(pinnedOrder()).toEqual(['Learn', 'Chat', 'Notes']);
  });

  it('pins, reorders and unpins in edit mode, and keeps the result', () => {
    render(<Toolbox tools={makeTools()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pin Chat' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pin Notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pin Learn' }));
    expect(stored()).toEqual(['chat', 'notes', 'learn']);

    fireEvent.click(screen.getByRole('button', { name: 'Move earlier: Learn' }));
    expect(stored()).toEqual(['chat', 'learn', 'notes']);
    fireEvent.click(screen.getByRole('button', { name: 'Move later: Chat' }));
    expect(stored()).toEqual(['learn', 'chat', 'notes']);

    fireEvent.click(screen.getByRole('button', { name: 'Unpin: Chat' }));
    expect(stored()).toEqual(['learn', 'notes']);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(pinnedOrder()).toEqual(['Learn', 'Notes']);
  });

  it('disables moving the first tool earlier and the last tool later', () => {
    localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify(['chat', 'notes']));
    render(<Toolbox tools={makeTools()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Move earlier: Chat' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move later: Notes' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move later: Chat' })).toBeEnabled();
  });

  it('allows at most six pinned tools', () => {
    localStorage.setItem(
      TOOLBOX_STORAGE_KEY,
      JSON.stringify(['notes', 'practice', 'chat', 'faith', 'episodes', 'hospitals']),
    );
    render(<Toolbox tools={makeTools()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByText(/toolbox is full/i)).toBeInTheDocument();
    const pin = screen.getByRole('button', { name: 'Pin Learn' });
    expect(pin).toBeDisabled();
    fireEvent.click(pin);
    expect(stored()).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Unpin: Notes' }));
    expect(screen.getByRole('button', { name: 'Pin Learn' })).toBeEnabled();
  });

  it('only offers the tools it is given, so panic and emergency entries cannot be pinned', () => {
    render(<Toolbox tools={makeTools()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels.join(' ')).not.toMatch(/panic|calm|reach|emergency/i);
  });

  it('uses Bangla labels when the language is Bangla', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bn');
    render(<Toolbox tools={makeTools()} />);
    expect(screen.getByText('আমার টুলবক্স')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'সম্পাদনা' })).toBeInTheDocument();
  });
});
