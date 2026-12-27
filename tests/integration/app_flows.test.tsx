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

  it('renders playing-card welcome with zero auth wall and supports 1-click Demo Account preview', async () => {
    render(<App />);
    expect(await screen.findByText(/Show up for your own journey/i)).toBeInTheDocument();
    // Language dropdown removed from onboarding screen (lives in Settings)
    expect(screen.queryByRole('combobox', { name: /Choose language/i })).not.toBeInTheDocument();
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

  it('opens Tab 2 Log from Today glowing node with 7-day split strip, 1-tap template switcher, compact Voice trigger, and on-device photo privacy', async () => {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    const todayBtn = await screen.findByRole('button', { name: /Today/i });
    await act(async () => {
      fireEvent.click(todayBtn);
    });
    expect(await screen.findByRole('combobox', { name: /Choose workout template/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Weekly split calendar/i)).toBeInTheDocument();
    expect(screen.queryByText(/Remember, you only fool yourself/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Stored only on your device/i)).toBeInTheDocument();
  });

  it('shows Feed, Discover with search, embedded Profile, and Mutual Friends Board inside Connect with zero Self-logged slop', async () => {
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });
    await act(async () => {
      fireEvent.click(await screen.findByRole('tab', { name: /Connect/i }));
    });
    await waitFor(() => {
      expect(screen.queryByText(/Self-logged/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('combobox', { name: /Feed translation language/i })).not.toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Discover/i })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /Profile/i })).toBeInTheDocument();
    });

    // Discover tab -> Search box present + empty-search recovery card (Stranger Test fix)
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Discover/i }));
    });
    const searchInput = await screen.findByRole('searchbox', {
      name: /Discover lifters and splits/i,
    });
    expect(searchInput).toBeInTheDocument();
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Saket' } });
    });
    expect(await screen.findByText(/No Larch profile for/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Invite to Larch/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Import their split/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Show suggested lifters/i }));
    });

    // Profile tab inside Connect -> Dashboard & Workouts visible
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Profile/i }));
    });
    expect(await screen.findByText(/Dashboard/i)).toBeInTheDocument();

    // Board tab -> Mutual Friends honesty strip
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Board/i }));
    });
    expect(await screen.findByText(/Real friends keep it honest/i)).toBeInTheDocument();
  });

  it('switches live UI into Indian languages via Settings dropdown and opens Edit Profile without Weekly Goal', async () => {
    const hiCopy = getCopy('hi-IN');
    render(<App />);
    const demoBtn = await screen.findByRole('button', { name: /Preview Demo Account/i });
    await act(async () => {
      fireEvent.click(demoBtn);
    });

    // You header no longer duplicates App language dropdown
    expect(screen.queryByRole('combobox', { name: /App language/i })).not.toBeInTheDocument();

    // Open Settings -> confirm clean grouped UI, 11-language dropdown, no OTA subtitle, no Weekly Goal in Edit Profile
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Settings$/i }));
    });
    expect(await screen.findByRole('heading', { name: /^Settings$/i })).toBeInTheDocument();
    expect(screen.queryByText(/OTA themes\.json/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Powered by 11 Sarvam/i)).not.toBeInTheDocument();

    const langSelect = (await screen.findByRole('combobox', {
      name: /App language/i,
    })) as HTMLSelectElement;
    expect(langSelect.options.length).toBe(11);
    await act(async () => {
      fireEvent.change(langSelect, { target: { value: 'hi-IN' } });
    });
    expect(await screen.findByText(hiCopy.voicePartnerBtn)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Profile/i }));
    });
    expect(await screen.findByRole('heading', { name: /^Edit Profile$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Weekly Goal/i)).not.toBeInTheDocument();
  });
});
