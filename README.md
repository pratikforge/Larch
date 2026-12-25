# Larch

[![Larch CI Quality & Security Gate](https://github.com/pratikforge/Larch/actions/workflows/ci.yml/badge.svg)](https://github.com/pratikforge/Larch/actions/workflows/ci.yml)

**Your gym journey, one checkpoint at a time.**

Larch is a mobile-first gym habit companion and co-motivating lifting club built for **Track 02 (Hit the Gym)** of the **Sarvam AI Year-End Hackathon**. Named after the mountain conifer that sheds its needles to survive winter and grows fresh green needles every spring, Larch is built around **resting without quitting**: calm daylight craft, hands-free multilingual logging across **10 Indian languages + English**, permanent personal checkpoints, on-device visual privacy, and real-friends accountability.

---

## Core Design & Product Architecture

- **Flagship Product Website (`/`) & Full-Bleed Responsive Demo (`/demo`):** Opening `/` presents a calm daylight Swiss-editorial product page with a live interactive 3-mode anatomical muscle map, lazy-embedded `/demo?embed=1` phone stage, and download options. Opening `/demo` launches the full-bleed responsive daylight web app (zero trapped desktop bezel, centered floating pill dock on desktop, 5-slot mobile dock on phones, and a slide-over **Sarvam Stack `11/11`** live latency drawer).
- **Living Seasonal OTA Themes (`public/themes/themes.json`):** Opens in **Winter · Christmas** daylight with draped fairy string lights, gentle falling snow motes, and frosted card caps across the entire app (plus Spring botanical, Summer linen, Autumn golden larch, and Festive celebration themes), all toggleable in Settings and honoring `prefers-reduced-motion`.
- **100% Localized 10 Indian Languages + English (End-to-End):** Instant 1-tap switching across **Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Marathi (`mr-IN`), Bengali (`bn-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), Odia (`od-IN`)**, and **Indian English (`en-IN`)**. Native-script UI copy (`src/lib/i18n.ts`), voice logging, reflection dictation, partner cheers, Document AI split parsing, Weekly Cowork Coach plans, and 1-tap Club feed translation all operate in the chosen language.
- **Pro Gym-Floor Logger & 1,326+ MIT Exercise Library:** Lazy-loaded 1,326-exercise catalog (`public/data/exercises.json`, MIT text data + 8 HYROX stations; see `NOTICE.md`) with clickable anatomical muscle filtering (`melihcolpan/MuscleMap` MIT male & female front/back SVG geometry), 1-tap `"Machine Taken?"` swap, Warm-up/Working/Drop/Failure set badges, optional RIR effort picker, inline Barbell Plate Calculator, real Dexie `PREV` history + linear progression nudges, superset linking, 4 workout layout modes (`Cards`, `List`, `Compact`, `Focus`), `Fixed Week` vs guilt-free `A -> B -> C` Rotation, and 100% client-side Strong/Hevy/FitNotes CSV import.
- **5-Tab Flow (`You · Plan · Log · Stats · Club`):**
  - **`You`:** Vertically scrollable S-curve checkpoint map, glowing `Today` node, side-by-side 2-card past-checkpoint preview popup (`My Logs` | `My Journey`), and 15-second `Hold. Breathe. Begin.` Stage 1 onboarding (`/app`).
  - **`Plan`:** Guilt-free `A -> B -> C` Rotation or `Fixed Week` routines with miniature anatomical muscle maps, 4 editable starter plans (`PPL`, `Upper/Lower`, `HYROX Engine`, `Full Body`), and **Sarvam Cowork Weekly Coach**.
  - **`Log`:** Hands-free voice transcription (**Saaras**), Hinglish/Indic set parsing (**Sarvam 105B**), pre-session readiness triage (**Sarvam Prism**), trainer split photo OCR (**Document AI**), clean post-workout reflection dictation (**Dictate**), spoken partner check-in (**Voice Agents**), and Pro Set Table with private weights by default (`Remember, you only fool yourself.`).
  - **`Stats`:** Multi-column analytics (`Overview`, 16-week Activity Heatmap, **3-Mode Anatomical MuscleMap** `Volume / Fatigue / Strength`, **Estimated 1RM Progression Chart**, **Sarvam Token Factory Weekly Wrap**, **Sarvam Cowork Coach**, and the **On-Device Visual Progress Vault** `"Stored only on your device. Never uploaded."` + local HTML5 Canvas 9:16 Story Card Studio).
  - **`Club`:** Honest `Self-logged` Journey Feed with 1-tap **Mayura / Sarvam Translate** across all 10 Indian languages, anatomical Muscle Heatmaps, Relative Milestones, Partner tags, Respect/Kudos, and an opt-in **Mutual Friends Leaderboard** (zero global stranger rankings).
- **`$0` Cloud Media Cost:** Progress photos stay strictly on-device in IndexedDB, and **9:16 Story Cards (`1080x1920` PNG)** render 100% locally via HTML5 Canvas for instant Instagram/X sharing.

---

## All 11 Sarvam AI Integrations (Server-Side Only)

Every Sarvam API call runs inside Web Standard serverless routes (`api/sarvam/*`) with strict Zod `.strict()` validation, CORS allowlist, magic-byte upload checks, per-IP rate limiting, bounded LRU response caching, and deterministic offline fallback. `SARVAM_API_KEY` never enters client JavaScript.

| # | Sarvam Product | Server Route | Model / API Used | Role in Larch |
|---|---|---|---|---|
| 1 | **Sarvam 105B** | `POST /api/sarvam/parse-workout` | `sarvam-105b-conversations` (`/v2/chat/completions`) | Parses Hinglish/Indic gym logs into structured exercises, sets, target muscles, and weight-free milestones |
| 2 | **Sarvam Prism** | `POST /api/sarvam/readiness` | `sarvam-prism` (`/v2/systemone`) | Calibrated pre-session readiness triage (`push`, `steady`, `go_easy`) with confidence scores |
| 3 | **Saaras** | `POST /api/sarvam/transcribe` | `saaras:v4` (`/speech-to-text`, `mode=codemix`) | Hands-free gym voice transcription in 10 Indian languages + custom gym `keyterms` |
| 4 | **Bulbul** | `POST /api/sarvam/cheer` | `bulbul:v3` / configurable `SARVAM_TTS_MODEL` (`/text-to-speech`, tested with Sarvam's latest TTS model) | Expressive multilingual partner milestone voice cheers across all 10 Indian languages |
| 5 | **Document AI** | `POST /api/sarvam/import-split` | `sarvam-vision-v1` (`/doc-ai/v1/job/parse`) | Parses printed or handwritten trainer split sheets into selectable workout days |
| 6 | **Mayura / Sarvam Translate** | `POST /api/sarvam/translate` | `mayura:v1` / `sarvam-translate:v1` (`/translate` + `/text-lid`) | 1-tap Club feed post and milestone translation across all 10 Indian languages |
| 7 | **Dictate** | `POST /api/sarvam/dictate` | `/v2/dictate` (`mode=codemix`, `preset=clean`, gym vocabulary) | Cleans raw spoken post-workout reflections into crisp, punctuated checkpoint notes |
| 8 | **Token Factory** | `POST /api/sarvam/journey-wrap` | `gemma4` (`/v2/chat/completions`, `deepseekv4.1-flash-1017` fallback) | Synthesizes Spotify-Wrapped weekly consistency summaries and Event Prep pacing cues |
| 9 | **Content Studio** | `POST /api/sarvam/content-studio` | `/dubbing/jobs`, `/voices`, `/voices/clone` | Multilingual milestone audio dubbing jobs and consented personal partner voice cheers |
| 10 | **Voice Agents** | `POST /api/sarvam/voice-agent` | `/v2/responses` (`sarvam-105b-conversations`) + `Saaras` + `Bulbul` (+ optional Samvaad sync) | Hands-free spoken 1-to-1 "Larch Partner" post-workout check-in dialogue in all 10 Indian languages |
| 11 | **Cowork** | `POST /api/sarvam/cowork-agent` | Managed Agents API (`/v2/agents`, `/v1/conversations`, `/v1/responses`) | Weekly Accountability & Event Prep Coach generating 3 balanced sessions with 1-tap Load into Log |

---

## Tech Stack

- **Frontend & PWA:** Vite 8 + React 19 + TypeScript (Strict) + Tailwind CSS v4 + Self-Hosted `Plus Jakarta Sans` & `Nunito`
- **Offline Storage & Sync:** Dexie.js (IndexedDB `larch_local_vault`) + Optional Supabase text-only sync (`supabase/schema.sql`) with automatic silent fallback to local Dexie/seeded demo data
- **API & Validation:** Vercel Serverless Web Standard handlers (`api/sarvam/*`) + Zod v4
- **Verification & Security:** Vitest 5 (4-Tier Suite: Complexity, Logic, UI Integration, STRIDE/OWASP Security), Oxlint, Gitleaks CI, `.githooks/` guards, and protected `main` branch rules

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
Set `SARVAM_API_KEY` in `.env.local` (gitignored, never committed). Optional Supabase sync can be enabled by applying `supabase/schema.sql` and setting `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; if omitted, Larch runs offline-first with realistic seeded friends and checkpoints automatically.

### 4. Start Local Dev Server (Mobile Frame + Local `/api/sarvam/*` Proxy)
```bash
pnpm dev
```
Open `http://localhost:5173/`. Pick any of the **10 Indian languages + English** on the welcome screen, then tap **Preview Demo Account** to explore a seeded 14-checkpoint HYROX Prep workspace immediately, or complete Stage 1 onboarding fresh.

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
- **v1 Scope:** Phone-first with zero wearable hardware required; optional Apple Watch, WearOS, and Health Connect integrations are scoped cleanly for v2.
