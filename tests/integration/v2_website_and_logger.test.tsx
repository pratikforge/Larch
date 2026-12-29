import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../../src/App';
import { DownloadPage } from '../../src/components/landing/DownloadPage';
import { LandingPage } from '../../src/components/landing/LandingPage';
import { resetLocalDatabase } from '../../src/lib/db';

describe('Tier 3: Larch Editorial Website, Download Subpage, Pro Logger & Connect Splits', () => {
  afterEach(async () => {
    cleanup();
    localStorage.clear();
    await resetLocalDatabase();
  });

  it('renders mobile-demo-first Larch LandingPage with Connect naming, Download nav, 11-Sarvam timeline, dark toggle, and tapestry footer', async () => {
    const onNavigate = vi.fn();
    render(<LandingPage onNavigate={onNavigate} />);

    // Announcement ribbon, fake reviews, raw /api/sarvam strings, cost/$0 claims, and competitor names are absent
    expect(screen.queryByText(/Built for Sarvam AI Year-End Hackathon/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Google reviews/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\/api\/sarvam\//i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Strava/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hevy/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/FitNotes/i)).not.toBeInTheDocument();

    // Navbar has Connect & Download (no 11 Sarvam nav link)
    expect(screen.getByRole('link', { name: /^Connect$/i })).toBeInTheDocument();
    const downloadNav = screen.getByRole('link', { name: /^Download$/i });
    expect(downloadNav).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /11 Sarvam/i })).not.toBeInTheDocument();

    // Hero with concise aspirational copy
    expect(
      screen.getByRole('heading', { level: 1, name: /STARTS ARE THIS SIMPLE/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Start messy\. Start now\./i)).toBeInTheDocument();

    // Live Mobile Demo Sections: You, Log (+ Plan tab), Stats, Connect/Follow, Mutual Friends Board
    expect(screen.getByRole('heading', { level: 2, name: /YOUR OWN/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /THE METHOD/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /LOG BETWEEN/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /SEE WHAT/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: /Followable Connect Splits/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /FOLLOW REAL\s*SPLITS/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /FRIENDS WHO/i })).toBeInTheDocument();

    // Expand THE METHOD -> 03 Muscle & Progress Map
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Muscle & Progress Map/i }));
    });
    expect(screen.getByRole('button', { name: /^fatigue$/i })).toBeInTheDocument();

    // Verify zero tech jargon on marketing copy
    expect(screen.queryByText(/IndexedDB/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/MIT MuscleMap/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/1-Tap Adopt/i)).not.toBeInTheDocument();

    // 11 Sarvam timeline, lifters, Event Focus Prep, Bibs, FAQ, Tapestry Footer
    expect(
      screen.getByRole('heading', { level: 2, name: /11 SARVAM AI PRODUCTS/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /EVENT-BASED/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /SHARE YOUR CHECKPOINT/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /QUESTIONS/i })).toBeInTheDocument();

    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByText(/Clean-room MIT open-source build/i)).toBeInTheDocument();
    expect(within(footer).getByRole('heading', { name: /Open Source/i })).toBeInTheDocument();

    // Central Light / Dark mode toggle applies pure black + amber gold dark tokens
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Dark mode$/i }));
    });
    expect(document.documentElement.dataset.colorMode).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--bg-canvas')).toBe('#000000');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Light mode$/i }));
    });
    expect(document.documentElement.dataset.colorMode).toBe('light');

    // Download nav triggers /download route
    await act(async () => {
      fireEvent.click(downloadNav);
    });
    expect(onNavigate).toHaveBeenCalledWith('/download');
  });

  it('renders personalized DownloadPage with Android QR + direct APK FlowButton, clickable iOS Coming soon - Try demo CTA, and Back callback', async () => {
    const onNavigate = vi.fn();
    const onGoBack = vi.fn();
    render(<DownloadPage onNavigate={onNavigate} onGoBack={onGoBack} />);

    expect(
      screen.getByRole('heading', { level: 1, name: /Download\s*Larch\s*for mobile/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /QR code to download Larch Android APK/i })).toBeInTheDocument();
    const androidLink = screen.getByRole('link', { name: /Download for Android/i });
    expect(androidLink).toHaveAttribute('href', '/downloads/Larch-v1.0.apk');
    expect(androidLink).toHaveAttribute('download', 'Larch-v1.1.2.apk');
    const iosDemoLink = screen.getByRole('link', { name: /iOS coming soon - try demo/i });
    expect(iosDemoLink).toHaveAttribute('href', '/demo');
    expect(screen.getByText(/Coming soon - Try demo/i)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(iosDemoLink);
    });
    expect(onNavigate).toHaveBeenCalledWith('/demo');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Back to previous page/i }));
    });
    expect(onGoBack).toHaveBeenCalledTimes(1);
  });

  it('auto-seeds /demo mode and supports Plan customizer, Pro Logger, 3-Mode Stats (without Weekly Wrap), and Connect Discover + Split Adoption', async () => {
    render(<App autoSeedDemo embed />);

    expect(await screen.findByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();

    // Open Connect tab -> Discover -> inspect Meera Nair's shared workout split -> adopt into Plan
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Connect/i }));
    });
    const discoverTab = await screen.findByRole('tab', { name: /^Discover$/i });
    await act(async () => {
      fireEvent.click(discoverTab);
    });
    expect(await screen.findByText(/HYROX & Strength 4-Day Split/i)).toBeInTheDocument();

    // Open Meera Nair's profile card in Discover
    await act(async () => {
      fireEvent.click(screen.getAllByRole('button', { name: /Meera Nair/i })[0]);
    });
    const adoptBtn = await screen.findByRole('button', { name: /Add Split to My Plan/i });
    await act(async () => {
      fireEvent.click(adoptBtn);
    });
    expect(await screen.findByRole('button', { name: /Added to your Plan/i })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close/i }));
    });

    // Open Plan tab -> verify adopted split loaded + central Plan customizer + Edit Day button + start session
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Plan/i }));
    });
    expect(
      (await screen.findAllByText(/Day 1 · Upper Pull & Core/i)).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('button', { name: /Edit Day/i }).length).toBeGreaterThanOrEqual(1);

    const startButtons = screen.getAllByRole('button', { name: /Start Session|Start Next/i });
    await act(async () => {
      fireEvent.click(startButtons[0]);
    });
    expect(
      await screen.findByRole('button', { name: /Browse 1,326 Exercises/i }, { timeout: 4000 }),
    ).toBeInTheDocument();

    // Open Stats tab -> confirm Weekly Wrap removed & 3-mode anatomy switcher works
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: /Stats/i }));
    });
    expect(screen.queryByRole('heading', { name: /Weekly Wrap/i })).not.toBeInTheDocument();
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
