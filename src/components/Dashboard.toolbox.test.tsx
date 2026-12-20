import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Dashboard from './Dashboard';
import { TOOLBOX_STORAGE_KEY } from '../lib/toolbox';
import { LANGUAGE_STORAGE_KEY } from '../i18n/LanguageContext';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1', displayName: 'Sam', email: 'sam@example.com' } }),
}));
vi.mock('../hooks/useCollection', () => ({
  useCollection: () => ({ items: [], loading: false, error: '' }),
}));
vi.mock('../hooks/useSiteContent', () => ({
  useSiteContent: () => ({ items: [], loading: false }),
}));
vi.mock('../lib/db', () => ({ addItem: vi.fn() }));
vi.mock('../lib/timedQuotes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/timedQuotes')>();
  return { ...actual, fetchTimedQuranAyah: vi.fn().mockResolvedValue(null) };
});

describe('Dashboard toolbox', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
  });

  it('keeps the calm space and reach-out cards when tools are pinned', () => {
    localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify(['practice', 'chat']));
    render(
      <Dashboard
        onTab={() => undefined}
        onMore={() => undefined}
        onPanic={() => undefined}
        onEmergency={() => undefined}
      />,
    );
    expect(screen.getByText('Calm space & games')).toBeInTheDocument();
    expect(screen.getByText('Reach relative or friend')).toBeInTheDocument();
    const toolbox = within(screen.getByTestId('toolbox'));
    expect(toolbox.getByRole('button', { name: 'Practice & synced audio' })).toBeInTheDocument();
    expect(toolbox.queryByRole('button', { name: /Calm space|Reach relative/ })).toBeNull();
  });

  it('opens a pinned tool like its card does', () => {
    localStorage.setItem(TOOLBOX_STORAGE_KEY, JSON.stringify(['chat']));
    const onTab = vi.fn();
    render(<Dashboard onTab={onTab} onPanic={() => undefined} />);
    fireEvent.click(
      within(screen.getByTestId('toolbox')).getByRole('button', {
        name: 'Talk to AI companion',
      }),
    );
    expect(onTab).toHaveBeenCalledWith('chat');
  });
});
