import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import App from '../../src/App';
import { resetLocalDatabase } from '../../src/lib/db';

describe('Tier 3: Larch Day 1 Core UI Flows & Privacy', () => {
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

  it('navigates You -> Past Node -> Side-by-Side 2-Card Quick-Preview Popup', async () => {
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

  it('opens Tab 2 Log from Today node with Sarvam Prism readiness, 105B parser, and privacy guarantees', async () => {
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
    expect(screen.getByRole('button', { name: /Get Readiness Cue/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Parse Sets with Sarvam 105B/i })).toBeInTheDocument();
  });
});
