import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../src/App';
import { LandingPage } from '../../src/components/landing/LandingPage';
import { resetLocalDatabase } from '../../src/lib/db';

describe('Tier 3: Larch Editorial Kinetic Website, Mobile Replica Demo, Pro Logger & Club Splits', () => {
  afterEach(async () => {
    cleanup();
    localStorage.clear();
    await resetLocalDatabase();
  });

  it('renders HEAT-choreographed Larch LandingPage with For You, Sharing, Club, interactive Rhythm Finder, 11-Sarvam timeline, black-amber dark toggle, and kinetic LARCH footer', async () => {
    const onNavigate = vi.fn();
    render(<LandingPage onNavigate={onNavigate} />);

    // Announcement ribbon, fake Google reviews, raw /api/sarvam strings, cost/$0 claims, and floating widgets are absent
    expect(screen.queryByText(/Built for Sarvam AI Year-End Hackathon/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Google reviews/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/api\/sarvam\//i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$0/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Open page contents/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/07:32/)).not.toBeInTheDocument();

    // Hero, ticker, THE METHOD accordion, FIND YOUR RHYTHM, FOLLOWABLE SPLITS, HOW IT WORKS
    expect(
      screen.getByRole('heading', { level: 1, name: /STARTS ARE THIS SIMPLE/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /THE METHOD/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /FIND YOUR/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Followable Club Splits/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /HOW IT WORKS/i })).toBeInTheDocument();

    // Expand THE METHOD -> 03 3-Mode Muscle Map & switch rhythm finder to 3x / wk
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /3-Mode Muscle Map/i }));
    });
    expect(screen.getByRole('button', { name: /^fatigue$/i })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /3x \/ wk/i }));
    });
    expect(screen.getByText(/3-DAY PUSH \/ PULL \/ LEGS/i)).toBeInTheDocument();

    // Live phone stage, 11 Sarvam timeline, Club lifters, THIS WEEK, HYROX, Bibs, FAQ, Kinetic Footer
    expect(screen.getByRole('heading', { level: 2, name: /HOLD IT/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /11 SARVAM AI PRODUCTS/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Sarvam Cowork/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('heading', { level: 2, name: /FOLLOW REAL/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /THIS WEEK/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /HYROX MUMBAI/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /SHARE YOUR CHECKPOINT/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/offline-first exercises/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /QUESTIONS/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: /SEE YOU ON THE FLOOR/i })).not.toBeInTheDocument();

    // Sarvam-style Golden Larch tapestry footer directly below Questions (without generic icon tiles)
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText(/Clean-room MIT open-source build/i)).toBeInTheDocument();
    expect(within(footer).queryByText(/^MIT Open$/i)).not.toBeInTheDocument();
    expect(within(footer).getByRole('heading', { name: /Open Source/i })).toBeInTheDocument();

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

    // Try Live Demo navigation
    const demoButtons = screen.getAllByRole('button', { name: /Try Live Demo/i });
    await act(async () => {
      fireEvent.click(demoButtons[0]);
    });
    expect(onNavigate).toHaveBeenCalledWith('/demo');
  });

  it('auto-seeds /demo mode and supports Plan, Pro Logger, 3-Mode Stats, and Club Followable Profiles + Split Adoption', async () => {
    render(<App autoSeedDemo embed />);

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
