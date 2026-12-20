import { fireEvent, render, screen } from '@testing-library/react';
import type { User } from 'firebase/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EpisodeTracker from './EpisodeTracker';
import ThoughtJournal from './ThoughtJournal';
import { translate } from '../i18n/LanguageContext';

const state = vi.hoisted(() => ({ items: [] as unknown[] }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'user-1', email: 'test@example.com' } as User,
  }),
}));

vi.mock('../hooks/useCollection', () => ({
  useCollection: () => ({ items: state.items, loading: false, error: '' }),
}));

vi.mock('../lib/db', () => ({
  addItem: vi.fn(),
  updateItem: vi.fn(),
  deleteItem: vi.fn(),
}));

beforeEach(() => {
  state.items = [];
  window.localStorage.clear();
});

describe('empty states with one next step', () => {
  it('notes: an empty list offers a button that takes you to the composer', () => {
    render(<ThoughtJournal />);

    expect(screen.getByRole('heading', { name: 'No notes yet' })).toBeInTheDocument();
    const cta = screen.getByRole('button', { name: 'Write your first note' });
    expect(cta).toHaveClass('min-h-11');

    fireEvent.click(cta);

    // focus moves into the composer, which sits in the same section as the quick check-in
    const composer = screen.getByRole('button', { name: 'Save quick check-in' }).closest('section');
    expect(composer).toContainElement(document.activeElement as HTMLElement);
    expect(document.activeElement).not.toBe(cta);
  });

  it('notes: a list with entries shows no empty state', () => {
    state.items = [
      {
        id: 'a',
        createdAt: { toMillis: () => 1 },
        entryMode: 'quick',
        feelings: ['Anxious / on edge'],
        thoughts: [],
        thoughtTags: [],
        behaviors: [],
      },
    ];
    render(<ThoughtJournal />);

    expect(screen.queryByRole('heading', { name: 'No notes yet' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Write your first note' })).not.toBeInTheDocument();
  });

  it('episodes: an empty list offers a button that opens the form', () => {
    render(<EpisodeTracker />);

    expect(screen.getByRole('heading', { name: 'No episodes logged yet' })).toBeInTheDocument();
    const cta = screen.getByRole('button', { name: 'Log your first episode' });
    expect(cta).toHaveClass('min-h-11');

    fireEvent.click(cta);

    expect(screen.getByRole('heading', { name: 'Log an episode' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log your first episode' })).not.toBeInTheDocument();
  });

  it('has Bangla text for every new string', () => {
    for (const key of [
      'empty.notesTitle',
      'empty.notesBody',
      'empty.notesCta',
      'empty.episodesTitle',
      'empty.episodesBody',
      'empty.episodesCta',
    ] as const) {
      expect(translate('bn', key), key).not.toBe(translate('en', key));
    }
  });
});
