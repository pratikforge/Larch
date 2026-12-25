# Larch

[![Larch CI Quality & Security Gate](https://github.com/pratikforge/Larch/actions/workflows/ci.yml/badge.svg)](https://github.com/pratikforge/Larch/actions/workflows/ci.yml)

**Your gym journey, one checkpoint at a time.**

Larch is a mobile-first gym habit companion and co-motivating lifting club built for **Track 02 (Hit the Gym)** of the **Sarvam AI Year-End Hackathon**. Named after the mountain conifer that sheds its needles to survive winter and grows fresh green needles every spring, Larch is built around **resting without quitting**: calm daylight craft, Indic/Hinglish workout logging, permanent personal checkpoints, on-device visual privacy, and real-friends accountability.

---

## Build Progress (Day 1 Foundation)

This repository is being shipped iteratively across the 5-day build sprint:

- **Day 1 (Live on `main`):**
  - Calm daylight design system with 5 over-the-air seasonal themes (`public/themes/themes.json`: Winter/Christmas default, Spring, Summer, Autumn, Festive)
  - Stage 1 emotional onboarding (`Hold. Breathe. Begin.` 2.4s radial wave + confetti -> `Starts are this simple, {Name}.`) + 1-click `Preview Demo Account` + non-blocking Stage 2 personalization
  - Tab 1 (`You`): vertically scrollable S-curve checkpoint map, seasonal SVG terrain, glowing `Today` node, and side-by-side 2-card past-checkpoint preview popup (`My Logs` | `My Journey`)
  - Offline-first IndexedDB vault (`Dexie.js`) + Settings & live OTA theme switcher
  - **2 live server-side Sarvam AI routes** with strict Zod validation, CORS allowlist, per-IP rate limiting, LRU response caching, and graceful offline fallback:
    1. **Sarvam Prism** (`POST /api/sarvam/readiness`, `sarvam-prism`): calibrated pre-session readiness cue (`Push`, `Steady`, `Go Easy`)
    2. **Sarvam 105B** (`POST /api/sarvam/parse-workout`, `sarvam-105b-conversations`): parses English and Hinglish gym logs into structured exercises, sets, muscle groups, and weight-free relative milestones
  - 4-tier automated test suite (Complexity, Domain Logic, UI Integration, STRIDE/OWASP Security) + GitHub Actions CI & Gitleaks secret scanning
- **Day 2 (Next):** Hands-free voice transcription (**Saaras** `saaras:v4`), trainer split photo importer (**Document AI** `sarvam-vision-v1`), celebratory partner voice cheers (**Sarvam's latest TTS model**), and full interactive set table
- **Day 3:** Deep past-checkpoint logs, Spotify-Wrapped `My Journey`, on-device Visual Progress Vault (`Stored only on your device`), and client-side `1080x1920` HTML5 Canvas Story Card Studio
- **Day 4:** Tab 3 (`Club`) honest `Self-logged` Journey Feed, opt-in Mutual Friends Leaderboard, and optional Supabase text-only sync with silent Dexie fallback
- **Day 5:** Hardened Capacitor Android native APK packaging, bundle optimization, and live Vercel deployment

---

## Sarvam AI Integrations (Server-Side Only)

All Sarvam API calls run strictly inside `api/sarvam/*` server handlers so `SARVAM_API_KEY` never enters client JavaScript.

| Sarvam Product | Endpoint | Purpose in Larch |
|---|---|---|
| **Sarvam Prism** (`sarvam-prism`) | `POST /api/sarvam/readiness` | Classifies daily training readiness (`push`, `steady`, `go_easy`) from energy, soreness, sleep, and weekly rhythm |
| **Sarvam 105B** (`sarvam-105b-conversations`) | `POST /api/sarvam/parse-workout` | Converts Hinglish/English workout text into validated exercises, sets, target muscles, and relative milestones |

---

## Tech Stack

- **Frontend:** Vite 8 + React 19 + TypeScript (Strict) + Tailwind CSS v4 + Self-Hosted `Plus Jakarta Sans` & `Nunito`
- **Local Persistence:** Dexie.js (IndexedDB `larch_local_vault`)
- **API & Validation:** Vercel Serverless Web Standard handlers (`api/sarvam/*`) + Zod v4
- **Testing & Security:** Vitest 5 (4-Tier Suite), Oxlint, Gitleaks, `.githooks/` commit/push guards, and protected `main` branch CI gates

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js `>= 24` and `pnpm` `>= 11`
- A Sarvam AI API key from https://indus.sarvam.ai/key-management

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Enable Local Commit Protection Hooks
```bash
git config core.hooksPath .githooks
```

### 3. Configure Environment
```bash
cp .env.example .env.local
```
Set `SARVAM_API_KEY` in `.env.local` (gitignored, never committed). If `SARVAM_API_KEY` is omitted, Larch falls back cleanly to deterministic local parsing and readiness logic so offline testing always works.

### 4. Start Dev Server (Mobile Shell + Local `/api/sarvam/*` Proxy)
```bash
pnpm dev
```
Open `http://localhost:5173/`. Tap **Preview Demo Account** on the welcome screen to explore a seeded 14-checkpoint HYROX Prep workspace, or complete Stage 1 onboarding fresh.

### 5. Run Verification Gates
```bash
pnpm typecheck
pnpm lint
pnpm test:all
pnpm build
```

---

## Product Boundaries

- **Permanently Excluded:** Calorie/macro tracking, camera pose/form estimation, workout timers, GPS gym check-ins, AI photo verification, cloud photo hosting, and global stranger leaderboards.
- **v1 Scope:** Phone-first with zero wearable hardware required; optional Apple Watch / WearOS / Health Connect integrations are scoped for v2.
