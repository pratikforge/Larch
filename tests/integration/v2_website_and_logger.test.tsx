import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../src/App';
import { LandingPage } from '../../src/components/landing/LandingPage';
import { resetLocalDatabase } from '../../src/lib/db';

describe('Tier 3: Larch Minimal 3-Pillar Website, Sarvam-Style Footer, Mobile Demo & Club Splits', () => {
  afterEach(async () => {
    cleanup();
    localStorage.clear();
    await resetLocalDatabase();
  });

  it('renders minimal 3-pillar LandingPage (For You, Sharing, Club), Sarvam-style footer, black-amber dark toggle, and 11-Sarvam timeline', async () => {
    const onNavigate = vi.fn();
    render(<LandingPage onNavigate={onNavigate} />);

    // Announcement ribbon, fake reviews, and raw /api/sarvam UI strings are absent
    expect(screen.queryByText(/Built for Sarvam AI Year-End Hackathon/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/api\/sarvam\//i)).not.toBeInTheDocument();

    // Minimal editorial serif Hero + 3-World Showcase
    expect(
      screen.getByRole('heading', { level: 1, name: /Starts are this simple\./i }),
    ).toBeInTheDocument();
    const showcaseTabs = screen.getByRole('tablist', {
      name: /Larch three-world product showcase/i,
    });
    expect(within(showcaseTabs).getByRole('tab', { name: /For You/i })).toBeInTheDocument();
    expect(within(showcaseTabs).getByRole('tab', { name: /Sharing/i })).toBeInTheDocument();
    expect(within(showcaseTabs).getByRole('tab', { name: /Club/i })).toBeInTheDocument();

    // Switch through Sharing (Strava-style story cards) & Club (followable profiles + splits)
    await act(async () => {
      fireEvent.click(within(showcaseTabs).getByRole('tab', { name: /Sharing/i }));
    });
    expect(screen.getByText(/9:16 Story PNG/i)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(within(showcaseTabs).getByRole('tab', { name: /Club/i }));
    });
    expect(screen.getByText(/HYROX & Strength 4-Day/i)).toBeInTheDocument();

    // 11 Sarvam AI products timeline + live mobile demo + Sarvam-style 5-column footer
    expect(
      screen.getByRole('heading', { level: 2, name: /Eleven Sarvam AI products/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Sarvam Cowork/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Hold it in your hand\./i)).toBeInTheDocument();
    expect(screen.getByText(/Find us at/i)).toBeInTheDocument();
    expect(screen.getByText(/© 2026 Larch\./i)).toBeInTheDocument();

    // Central Light / Dark mode toggle applies pure black + amber gold dark tokens
    const darkBtn = screen.getByRole('button', { name: /^Dark mode$/i });
    await act(async () => {
      fireEvent.click(darkBtn);
    });
    expect(document.documentElement.dataset.colorMode).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--bg-canvas')).toBe('#000000');
    expect(document.documentElement.style.getPropertyValue('--brand-primary')).toBe('#F59E0B');

    const lightBtn = screen.getByRole('button', { name: /^Light mode$/i });
    await act(async () => {
      fireEvent.click(lightBtn);
    });
    expect(document.documentElement.dataset.colorMode).toBe('light');

    // Floating Contents drawer + Try Live Demo navigation
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Contents/i }));
    });
    const contentsDialog = screen.getByRole('dialog', { name: /Page contents/i });
    expect(within(contentsDialog).getByRole('button', { name: /Open Mobile Demo/i })).toBeInTheDocument();

    const demoButtons = screen.getAllByRole('button', { name: /Try Live Demo/i });
    await act(async () => {
      fireEvent.click(demoButtons[0]);
    });
    expect(onNavigate).toHaveBeenCalledWith('/demo');
  });

  it('auto-seeds /demo mode and supports Plan, Pro Logger, 3-Mode Stats, and Club Followable Profiles + Split Adoption', async () => {
    render(<App autoSeedDemo embed />);

    // Mobile-only shell with zero desktop sidebar
    expect(await screen.findByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: /Workspace sidebar/i })).not.toBeInTheDocument();

    // Open Club tab -> Profiles -> inspect Meera Nair's shared workout split -> adopt into Plan
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Club/i }));
    });
    const profilesBtn = await screen.findByRole('button', { name: /^Profiles$/i });
    await act(async () => {
      fireEvent.click(profilesBtn);
    });
    expect(await screen.findByText(/HYROX & Strength 4-Day Split/i)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByText(/HYROX & Strength 4-Day Split/i));
    });
    const adoptBtn = await screen.findByRole('button', { name: /Add Split to My Plan/i });
    await act(async () => {
      fireEvent.click(adoptBtn);
    });
    expect(await screen.findByRole('button', { name: /Added to your Plan/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close/i }));
    });

    // Open Plan tab -> verify adopted split loaded + start session into Pro LogTab
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Plan/i }));
    });
    expect(
      (await screen.findAllByText(/Day 1 · Upper Pull & Core/i)).length,
    ).toBeGreaterThanOrEqual(1);

    const startButtons = screen.getAllByRole('button', { name: /Start Session|Start Next Session/i });
    await act(async () => {
      fireEvent.click(startButtons[0]);
    });
    expect(
      await screen.findByRole('button', { name: /Browse 1,326 Exercises/i }, { timeout: 4000 }),
    ).toBeInTheDocument();

    // Open Stats tab -> verify 3-mode anatomy switcher
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Stats/i }));
    });
    const musclesTab = await screen.findByRole('tab', { name: /Muscles/i });
    await act(async () => {
      fireEvent.click(musclesTab);
    });
    const fatigueRadio = await screen.findByRole('radio', { name: /Fatigue/i });
    await act(async () => {
      fireEvent.click(fatigueRadio);
    });
    expect(fatigueRadio).toHaveAttribute('aria-checked', 'true');
  });
});
