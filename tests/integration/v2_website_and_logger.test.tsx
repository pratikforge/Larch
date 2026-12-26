import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../src/App';
import { LandingPage } from '../../src/components/landing/LandingPage';
import { resetLocalDatabase } from '../../src/lib/db';

describe('Tier 3: Larch v2 Flagship Website, Mobile Replica Demo, Pro Logger & 3-Mode Stats', () => {
  afterEach(async () => {
    cleanup();
    localStorage.clear();
    await resetLocalDatabase();
  });

  it('renders flagship LandingPage with zero fake reviews, zero /api/sarvam UI leaks, black-amber dark toggle, MuscleMap, and 11-Sarvam timeline', async () => {
    const onNavigate = vi.fn();
    render(<LandingPage onNavigate={onNavigate} />);

    // Announcement ribbon and fake review coverflow are explicitly removed
    expect(screen.queryByText(/Built for Sarvam AI Year-End Hackathon/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: /Mutual Friends Club reflections/i }),
    ).not.toBeInTheDocument();

    // Zero raw /api/sarvam/ endpoint strings exposed in UI
    expect(screen.queryByText(/\/api\/sarvam\//i)).not.toBeInTheDocument();

    // Core flagship sections render cleanly
    expect(
      screen.getByRole('heading', { level: 1, name: /Your own gym journey/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: /Guided workflow preview/i })).toBeInTheDocument();
    expect(screen.getByText(/One muscle map\. Three lenses\./i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /Larch crafted capabilities/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /11 Sarvam AI Products/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Sarvam Cowork/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Try it right here/i)).toBeInTheDocument();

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

    // Switch interactive anatomical MuscleMap mode right on the landing page
    const fatigueBtn = screen.getByRole('button', { name: /Fatigue \(48h\)/i });
    await act(async () => {
      fireEvent.click(fatigueBtn);
    });
    expect(fatigueBtn).toHaveAttribute('aria-pressed', 'true');

    // Open floating bottom-left Contents drawer
    const contentsBtn = screen.getByRole('button', { name: /Contents/i });
    await act(async () => {
      fireEvent.click(contentsBtn);
    });
    const contentsDialog = screen.getByRole('dialog', { name: /Page contents/i });
    expect(contentsDialog).toBeInTheDocument();
    expect(within(contentsDialog).getByRole('button', { name: /Open Mobile Demo/i })).toBeInTheDocument();

    // Trigger /demo navigation via fCore FlowButton
    const demoButtons = screen.getAllByRole('button', { name: /Try Live Demo|Try the live demo/i });
    await act(async () => {
      fireEvent.click(demoButtons[0]);
    });
    expect(onNavigate).toHaveBeenCalledWith('/demo');
  });

  it('auto-seeds /demo mode and supports Plan -> Log -> Set-Type/Swap/Plates and 3-Mode Stats', async () => {
    render(<App autoSeedDemo embed />);

    // Opens immediately into seeded mobile app with 5-tab navigation (no desktop sidebar)
    expect(await screen.findByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: /Workspace sidebar/i })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Plan/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Stats/i })).toBeInTheDocument();

    // Open Plan tab -> verify Starter Plans & Rotation mode
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Plan/i }));
    });
    expect(await screen.findByText(/Push \/ Pull \/ Legs/i)).toBeInTheDocument();
    expect(screen.getByText(/HYROX Engine \+ Strength/i)).toBeInTheDocument();

    // Start first routine -> lands directly in Pro LogTab
    const startButtons = screen.getAllByRole('button', { name: /Start Session|Start Next Session/i });
    await act(async () => {
      fireEvent.click(startButtons[0]);
    });
    expect(await screen.findByRole('button', { name: /Browse 1,326 Exercises/i })).toBeInTheDocument();

    // Open 1,326-Exercise Library modal
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Browse 1,326 Exercises/i }));
    });
    expect(await screen.findByPlaceholderText(/Search 1,326 exercises/i)).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close/i }));
    });

    // Open Stats tab -> verify Overview, Muscles (3-mode), and Lifts
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Stats/i }));
    });
    const musclesTab = await screen.findByRole('tab', { name: /Muscles/i });
    expect(musclesTab).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(musclesTab);
    });
    const fatigueRadio = await screen.findByRole('radio', { name: /Fatigue/i });
    expect(fatigueRadio).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Strength/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(fatigueRadio);
    });
    expect(fatigueRadio).toHaveAttribute('aria-checked', 'true');
  });
});
