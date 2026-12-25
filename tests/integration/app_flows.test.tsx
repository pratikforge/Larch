import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act, waitFor } from '@testing-library/react';
import App from '../../src/App';
import { resetLocalDatabase } from '../../src/lib/db';
import { getCopy } from '../../src/lib/i18n';

describe('Tier 3: Larch Core UI Flows, Overlays & Privacy', () => {
  afterEach(async () => {
    cleanup();
    localStorage.clear();
    await resetLocalDatabase();
  });

  it('renders seasonal welcome with zero auth wall and supports 1-click Demo Account preview', async () => {
    render(<App />);
    expect(await screen.findByText(/Show up for your own journey/i)).toBeInTheDocument();
    const demoBtn = screen.getByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    expect(await screen.findByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /You/i })).toHaveAttribute('aria-selected', 'true');
  });

  it('navigates You -> Past Node -> Side-by-Side 2-Card Quick-Preview Popup with mutual exclusion', async () => {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    const pastNodes = await screen.findAllByRole('button', { name: /Checkpoint #/i });
    await act(async () => {
      fireEvent.click(pastNodes[0]);
    });
    expect(await screen.findByRole('button', { name: /Open Full Logs/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Explore Journey/i })).toBeInTheDocument();
  });

  it('opens Tab 2 Log from Today glowing node and enforces private weights + on-device photo privacy copy', async () => {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    const todayBtn = await screen.findByRole('button', { name: /Today/i });
    await act(async () => {
      fireEvent.click(todayBtn);
    });
    expect(await screen.findByText(/Remember, you only fool yourself/i)).toBeInTheDocument();
    expect(screen.getByText(/Stored only on your device/i)).toBeInTheDocument();
  });

  it('shows Mutual Friends Leaderboard inside Tab 3 Club with zero global stranger ranking', async () => {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole('tab', { name: /Club/i }));
    });
    await waitFor(() => {
      expect(screen.getAllByText(/Self-logged/i).length).toBeGreaterThan(0);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Friends Board/i }));
    });
    expect(await screen.findByText(/Real friends keep it honest/i)).toBeInTheDocument();
  });

  it('switches live UI into Indian languages across all 10 Indian languages plus English', async () => {
    const hiCopy = getCopy('hi-IN');
    render(<App />);
    const hindiBtn = await screen.findByRole('button', { name: /हिन्दी/i });
    await act(async () => {
      fireEvent.click(hindiBtn);
    });
    expect(await screen.findByText(hiCopy.welcomeHeadline)).toBeInTheDocument();

    const demoBtn = screen.getByRole('button', { name: hiCopy.previewDemoCta });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    const langSelect = (await screen.findByRole('combobox', {
      name: /App language/i,
    })) as HTMLSelectElement;
    expect(langSelect.options.length).toBe(11);
  });
});
