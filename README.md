# Larch

[![Larch CI Quality & Security Gate](https://github.com/pratikforge/Larch/actions/workflows/ci.yml/badge.svg)](https://github.com/pratikforge/Larch/actions/workflows/ci.yml)

**Start messy. Start now. Start · Log · Share.**

- **Live Web App:** [https://larch-phi.vercel.app](https://larch-phi.vercel.app)
- **Live Interactive Demo:** [https://larch-phi.vercel.app/demo](https://larch-phi.vercel.app/demo)
- **Direct Android APK & QR Download:** [https://larch-phi.vercel.app/download](https://larch-phi.vercel.app/download) (also attached to GitHub Releases `v1.1.3`, `5.2 MB`)
- **Keynote Demo Video (Live Sarvam Integration, Voiced with Sarvam TTS Girish):** [https://youtu.be/UNhgWubwHMw](https://youtu.be/UNhgWubwHMw)
- **Unassisted Real-User Gym Test (Android APK):** [https://youtu.be/KDeyXMMu8VU](https://youtu.be/KDeyXMMu8VU)

Larch is a mobile-first gym habit companion, multilingual voice logger, and mutual-friends lifting community built for **Track 02 (Hit the Gym)** of the **Sarvam AI Year-End Hackathon**. Named after the mountain conifer that sheds its needles to survive winter and grows fresh golden needles every spring, Larch is built around **resting without quitting**: calm daylight and obsidian-amber craft, hands-free logging across **10 Indian languages + English**, permanent personal checkpoints that never reset, on-device visual privacy, and real-friends accountability.

## Product Showcase

| Flagship Editorial Site & Live Gym Trail | 9:16 Story Card with Glowing Muscle Anatomy |
|---|---|
| ![Flagship Gym Trail](docs/screenshots/01-flagship-gym-trail.jpg) | ![9:16 Story Card Anatomy](docs/screenshots/02-story-card-anatomy.jpg) |

| Connect Feed Live Mayura Translation (Malayalam -> English) | Direct Android APK (`v1.1.3`, `5.2 MB`) & Scannable QR |
|---|---|
| ![Connect Live Mayura Translation](docs/screenshots/03-connect-mayura-translate.jpg) | ![Download Larch Mobile APK QR](docs/screenshots/04-download-apk-qr.jpg) |

## Real Gym-Floor User Test & Final Hardened Ship (`v1.1.3`)

Before shipping `v1.1.0` and `v1.1.1`, we handed the compiled Android APK to a real gym-goer on the gym floor with zero prior explanation ([unassisted 3m21s recording](https://youtu.be/KDeyXMMu8VU)) and shipped five direct product and audio-pipeline fixes from real testing:
1. **Removed Plan Clutter:** Collapsed starter splits by default and separated `Rotation | Fixed Week | Specials` so beginners are never overwhelmed on first open.
2. **Floating `Speak to Log` Dock + Hardened 16 kHz PCM WAV Voice Pipeline (`681ms` E2E):** Swapped heavy inline voice forms for a compact assistant dock, replaced browser-dependent `MediaRecorder` WebM/Opus (`HTTP 400` on Saaras) with direct Web Audio API **16 kHz mono 16-bit PCM WAV** capture (`src/lib/audioEncoder.ts`) + exclusive mobile mic capture (preventing Android Chrome Audio HAL contention) + magic-byte MIME canonicalization + spoken English/Hinglish/Devanagari number normalization + full `log`/`replace`/`update_set`/`append`/`remove` voice edits + `Undo` & `Fix` recovery + typed fallback (`396ms` Saaras + `285ms` Sarvam 105B = `681ms` live E2E), plus hardened Android `MainActivity.java` `RESOURCE_AUDIO_CAPTURE` WebView mic lifecycle and an inline reflection mic powered by Sarvam Dictate.
3. **Added 7-Day Split Calendar & Custom Template Popover:** Added an interactive calendar strip and clean split switcher directly inside `Log` so lifters can switch days without rebuilding routines.
4. **Searchable 1,326+ Catalog with Inline `Add Your Own`:** Eliminated hardcoded quick-pick chips in favor of full-catalog search with instant custom lift creation persisted to IndexedDB, plus zero-match Discover invite/import recovery.
5. **All 11/11 Sarvam Products Wired Directly in Active UI:** Paired System-1 `Sarvam Prism` pacing with `Sarvam Cowork` inside `Specials -> Weekly Coach`, wired inline `Sarvam Dictate` in `Log`, and fixed stale Mayura language toggles in `Connect`.

---

## System Architecture

```mermaid
flowchart TD
    subgraph Clients["Client Surfaces (Offline-First)"]
        WEB["Flagship Site / & /download (5 Embedded Mobile Demos + APK QR)"]
        APP["Interactive App /demo (You, Plan, Log, Stats, Connect)"]
        APK["Capacitor 6 Android App (android/ -> Larch-v1.1.3.apk, 5.2 MB)"]
    end

    subgraph LocalCore["On-Device Privacy Core (Browser / Device)"]
        DEXIE["Dexie IndexedDB (Weights, Checkpoints, Private Photos)"]
        CANVAS["HTML5 Canvas Studio (1080x1920 Photo + Anatomy Story Cards)"]
        CATALOG["1,326 MIT Exercises + Custom Searchable Catalog + 10-Lang i18n"]
    end

    subgraph EdgeAPI["Vercel Fluid Compute bom1 Mumbai (api/sarvam/*)"]
        GUARD["Zod Strict + Exact Origin + IPv6 /64 Rate Limit + Coalesce + SHA-256 Cache + 250/Day Cap"]
        FALLBACK["Deterministic Offline Fallback (Zero Key Exposure)"]
    end

    subgraph Sarvam["All 11 Sarvam AI Integrations (Verified Live, Server-Side Only)"]
        S_CORE["Saaras v4 + Sarvam 105B + Sarvam Prism + Dictate"]
        S_MEDIA["Bulbul TTS + Document AI + Mayura Translate + Content Studio"]
        S_TF["Token Factory (gemma4 Journey Wrap)"]
        S_VOICE["Voice Agents (Samvaad apps.sarvam.ai Signed WS)"]
        S_COWORK["Cowork (@sarvam/managed-agents SDK)"]
    end

    subgraph Sync["Optional Mutual Friends Sync"]
        SUPA["Supabase (Text-Only Milestones, Silent Local Fallback)"]
    end

    subgraph Verify["Formal & Empirical Verification"]
        LEAN["Lean 4.37.1 (26 Theorems, 0 sorry, larch-verify 11/11)"]
        VITEST["Vitest 5 (80/80 Parity, Voice, UI, Perf, STRIDE/OWASP Tests + 0 Audit CVEs)"]
    end

    WEB --> APP
    APP --> LocalCore
    APK --> LocalCore
    APP -->|"HTTPS JSON / Audio"| GUARD
    GUARD -->|"SARVAM_API_KEY"| Sarvam
    GUARD -->|"Offline / Cap Reached"| FALLBACK
    APP -->|"Opt-In Text Only"| SUPA
    LEAN -.->|"Formal Spec & Repo Audit"| LocalCore
    VITEST -.->|"Differential Parity"| EdgeAPI
```

---

## Product Architecture

- **Mobile-Demo-First Flagship Website (`/`), Download Page (`/download`) & Full-Bleed App (`/demo`):** Opening `/` presents a responsive editorial website with sculptural `Fraunces Variable` display typography, a symbol-only light/dark toggle (warm daylight cream + obsidian-amber dark mode), mobile navigation drawer, fCore `FlowButton` CTAs, verified-only footer hyperlinks, and **5 live deep-linked mobile demos** embedded directly in `19.5:9` phone showcases (`?embed=1&tab=you`, `tab=log` + `Plan A/B/C` toggle, `tab=stats&statsView=muscles`, `tab=club&clubView=profiles`, and `tab=club&clubView=board`). Opening `/download` provides a scannable ISO/IEC 18004 QR code and direct browser APK download (`Larch-v1.1.3.apk`, `5.2 MB`) alongside an iOS `Coming soon - Try demo` CTA linking to `/demo`.
- **Native Android Companion (`android/`):** Packaged with Capacitor 6 (`@capacitor/android`, `@capacitor/filesystem`, `@capacitor/haptics`, `@capacitor/share`), dynamic light/dark system bars (`MainActivity.java`), runtime microphone permission bridge, hardware back navigation, `allowBackup="false"`, HTTPS-only `network_security_config.xml`, and zero GPS permissions.
- **100% Localized 10 Indian Languages + English (End-to-End):** Instant dropdown switching in Settings across **Hindi (`hi-IN`), Tamil (`ta-IN`), Telugu (`te-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Marathi (`mr-IN`), Bengali (`bn-IN`), Gujarati (`gu-IN`), Punjabi (`pa-IN`), Odia (`od-IN`)**, and **Indian English (`en-IN`)**. Native-script UI copy (`src/lib/i18n.ts`), voice logging, reflection dictation, partner cheers, Document AI split parsing, Weekly Cowork Coach plans, and 1-tap Connect feed translation all operate in the chosen language.
- **Pro Gym-Floor Logger & Searchable 1,326+ Exercise Library:** Lazy-loaded 1,326-exercise catalog (`public/data/exercises.json`, MIT text data + 8 HYROX stations; see `NOTICE.md`) with clickable anatomical muscle filtering (MIT male & female front/back SVG geometry), zero hardcoded quick-pick chips (every picker searches the full catalog and offers inline **"Add Your Own"** creation when unmatched), 1-tap `"Machine Taken?"` swap, **Barbell Plates | Dumbbells Load Calculator**, Warm-up/Working/Drop/Failure set badges, optional RIR effort picker, Dexie `PREV` history + dismissible linear progression nudges, auto-collapsing finished exercise cards, superset linking, and 100% client-side workout CSV import.
- **5-Tab Flow (`You · Plan · Log · Stats · Connect`):**
  - **`You`:** Vertically scrollable S-curve checkpoint map, glowing `Today` node, side-by-side 2-card past-checkpoint preview popup (`My Logs` | `My Journey` powered by Token Factory Journey Wrap), and 3-photo playing-card onboarding (`/app`).
  - **`Plan`:** 3-way schedule switcher (**`Rotation` | `Fixed Week` | `Specials`**) with a central Plan customizer, per-day routine editor (`sets x reps`) backed by the searchable exercise catalog + **"Add Your Own"** persistence, collapsible Starter Splits, **Event-Based Focus Prep** (`Save Goal` with live countdown), and **Sarvam Cowork Weekly Coach** scoped cleanly inside `Specials`.
  - **`Log`:** Compact 7-day split calendar strip, custom template popover switcher, floating **`Speak to Log`** voice assistant dock (animated waveform + `+` drawer for **Document AI Split Sheet OCR** and regional voice samples -> **Saaras v4 + Sarvam 105B** with post-ASR homophone guard), auto-collapsing completed lifts, live `@Partner` follower autocomplete, optional private weights by default, and **1080x1920 full-bleed dark-tinted photo Story Cards** with glowing floating Front/Back anatomical muscle vectors, custom photo upload, and 1-tap Instagram Stories share.
  - **`Stats`:** Multi-column analytics (`Overview`, high-contrast 16-week Consistency Grid, **3-Mode Anatomical MuscleMap** `Volume / Fatigue / Strength`, **Estimated 1RM Progression Chart**, and the **On-Device Visual Progress Vault** `"On-device only"`).
  - **`Connect`:** Unified community tab (`Feed | Discover | Profile | Board`) featuring `Suggested Athletes`, authentic regional-language friend reflections (**Malayalam, Marathi, Tamil, Hindi, Telugu**) with 1-tap **Mayura / Sarvam Translate** into your Settings language across all 10 Indian languages + English, Discover search with photo-backed profiles, adoptable splits, and zero-match invite/import recovery, embedded personal **Profile** (`@handle`, interactive Sessions/Sets/Volume chart, dashboard shortcuts with top `<- Back to Profile` navigation), dedicated **Followers & Following directory** (`mutual | followers | following | For You` underlined tabs + live search), and clickable **Mutual Friends Board** training insights (zero global stranger rankings).
- **On-Device Media Privacy:** Progress photos stay strictly on-device in IndexedDB, and **9:16 Progress Story Cards (`1080x1920` PNG)** render 100% locally via HTML5 Canvas (`Path2D` anatomical vectors).

---

## All 11 Sarvam AI Integrations (Server-Side Only)

Every Sarvam API call runs inside Web Standard serverless routes (`api/sarvam/*`) with strict Zod `.strict()` validation, CORS allowlist, magic-byte upload checks, per-IP sliding-window rate limiting, a configurable daily live budget cap (`SARVAM_DAILY_LIVE_CAP`, default `250/day`), bounded LRU response caching, and deterministic offline fallback. `SARVAM_API_KEY` never enters client JavaScript.

| # | Sarvam Product | Server Route & UI Caller | SDK / API Used | Verified Live Prod | Role in Larch |
|---|---|---|---|---|---|
| 1 | **Sarvam 105B** | `POST /api/sarvam/parse-workout` (`LogTab.tsx`) | `sarvam-105b-conversations` (`/v2/chat/completions`) | `285ms` (live) | Parses Hinglish/Indic gym logs into structured exercises, sets, target muscles, and weight-free milestones |
| 2 | **Sarvam Prism** | `POST /api/sarvam/readiness` (`PlanTab.tsx`) | `sarvam-prism` (`/v2/systemone`) | `726ms` (live) | System-1 weekly pacing triage (`push`, `steady`, `go_easy`) paired directly with Cowork Weekly Coach inside `Specials` |
| 3 | **Saaras** | `POST /api/sarvam/transcribe` (`LogTab.tsx`) | `saaras:v4` -> `saaras:v3` (`/speech-to-text`, `mode=codemix`, 16 kHz PCM WAV) | `396ms` (live) | Hands-free gym voice transcription in 10 Indian languages + gym `keyterms` + magic-byte MIME fix + post-ASR homophone guard |
| 4 | **Bulbul** | `POST /api/sarvam/cheer` (`SettingsDrawer.tsx`, `App.tsx`) | `bulbul:v3` / configurable `SARVAM_TTS_MODEL` (`/text-to-speech`, tested with Sarvam's latest TTS model) | `1,893ms` (live) | Expressive multilingual partner milestone voice cheers across all 10 Indian languages |
| 5 | **Document AI** | `POST /api/sarvam/import-split` (`LogTab.tsx`, `ClubTab.tsx`) | Document AI v1 (`/doc-ai/v1/job/parse`) | `2,889ms` (live) | Parses printed or handwritten trainer split sheets (multipart `image`/`file`) into selectable workout days |
| 6 | **Mayura / Sarvam Translate** | `POST /api/sarvam/translate` (`ClubTab.tsx`, `ClubProfileModal.tsx`) | `mayura:v1` / `sarvam-translate:v1` (`/translate` + `/text-lid`) | `734ms` (live) | 1-tap Connect feed and profile reflection translation across Malayalam, Marathi, Tamil, Hindi, Telugu, and all 10 Indian languages + English |
| 7 | **Dictate** | `POST /api/sarvam/dictate` (`LogTab.tsx`) | `/v2/dictate` (`mode=codemix`, `preset=clean`, gym vocabulary) | `814ms` (live) | Inline reflection microphone inside `Log` that cleans raw spoken workout notes into crisp punctuated reflections with post-ASR guard |
| 8 | **Token Factory** | `POST /api/sarvam/journey-wrap` (`DeepJourneyView.tsx`) | `gemma4` (`/v2/chat/completions`, `deepseekv4.1-flash-1017` fallback) | `1,167ms` (live) | Synthesizes editorial checkpoint journey wraps and Event Prep pacing cues |
| 9 | **Content Studio** | `POST /api/sarvam/content-studio` (`ContentStudioModal.tsx`, `SettingsDrawer.tsx`) | `/dubbing/jobs` (`voice_cloning: true`, `od-IN -> or-IN`), `/voices`, `/voices/clone` | `722ms` (live) | Multilingual milestone audio dubbing jobs and consented personal partner voice cheers |
| 10 | **Voice Agents (Samvaad)** | `GET / POST /api/sarvam/voice-agent` (`VoicePartnerModal.tsx`) | Samvaad App Runtime (`https://apps.sarvam.ai/api/app-runtime` signed WebSocket bootstrap + `https://apps.sarvam.ai/api/app-authoring` via `X-API-Key`) + `Saaras v4` + `/v2/responses` + `Bulbul` | `4,666ms` (live) | Hands-free spoken 1-to-1 "Larch Partner" post-workout check-in dialogue in all 10 Indian languages |
| 11 | **Cowork (Managed Agents)** | `POST /api/sarvam/cowork-agent` (`PlanTab.tsx`, `StatsTab.tsx`, `DeepJourneyView.tsx`) | Official `@sarvam/managed-agents` SDK (`SarvamManagedAgents` -> `https://chat.sarvamclaw.sarvam.ai`, agent versioning, deploy, session turns stream) | `9,460ms` (live) | Weekly Accountability & Event Prep Coach generating 3 balanced sessions with 1-tap Load into Log |

---

## Lean 4 Formal Verification & Empirical Test Suite

Core mathematical and product invariants are formally proved in **Lean 4.37.1** (`formal/LarchProofs/`, **26 machine-checked theorems**, **0 `sorry`**) and paired with a compiled Lean 4 empirical codebase verifier (`lake exe larch-verify`, `11/11` live repo checks including Android security hardening, Content Studio Dubbing contracts, and post-ASR safety guards) plus our 4-tier Vitest suite (`80/80` passing across 11 files, including 25 voice-logging parser/merge/mobile-guard tests, differential TypeScript parity, ReDoS timing, security hardening, and native Capacitor mobile tests) with `0` `pnpm audit` vulnerabilities:

- **`LarchProofs/PlateMath.lean` (5 theorems):** Machine-checked proofs that barbell plate decomposition never exceeds target load, preserves exact `achievable + remainder = target` conservation, returns an empty bar below bar weight, and matches exact 80 kg / 65 kg vectors.
- **`LarchProofs/Epley1RM.lean` (8 theorems):** Machine-checked proofs of Epley 1RM boundary behavior (`reps = 1 => 1RM = kg`), non-negativity, `1RM >= weight`, monotonicity in both weight and reps, and the 30-rep saturation cap (`2 * kg`).
- **`LarchProofs/TrailInvariants.lean` (6 theorems):** Machine-checked proofs that permanent checkpoints are monotonically non-decreasing across arbitrary rest-day sequences (never reset), muscle heatmap tiers are strictly bounded in `0..3` and monotone in sets, and relative milestone percentages clamp cleanly to `[2%, 45%]`.
- **`LarchProofs/StackBoundaries.lean` (3 theorems):** Machine-checked proofs of 11 distinct Sarvam API routes, 11 distinct locale codes (`10 Indian + en-IN`), and zero overlap with excluded metrics.
- **`LarchProofs/BudgetSafety.lean` (4 theorems):** Machine-checked proofs that the daily live Sarvam budget cap state machine never exceeds `cap`, strictly denies when `cap = 0`, is monotonically non-decreasing intra-day, and resets cleanly to `1` on UTC day rollover.
- **`Main.lean` (`lake exe larch-verify`):** Compiled native empirical verifier (`11/11` checks) that reads live repository artifacts (`api/sarvam/*.ts`, `package.json`, `public/data/exercises.json`, `public/themes/themes.json`, `vercel.json`, `index.html`, `README.md`, `src/lib/i18n.ts`, `src/lib/sanitizer.ts`, `android/`) and checks 57 differential math vectors.
- **`tests/unit/lean_formal_parity.test.ts`:** Differential Vitest suite bridging the Lean 4 models to runtime TypeScript (`src/lib/proLifter.ts`, `src/lib/workoutLogic.ts`), plus Samvaad Voice Agent and CSP regression tests.

---

## Tech Stack

- **Frontend & PWA:** Vite 8 + React 19 + TypeScript (Strict) + Tailwind CSS v4 + Self-Hosted Latin-Subset `Fraunces Variable`, `Plus Jakarta Sans`, and `Nunito` (`182 KB` total fonts)
- **Mobile Runtime:** Capacitor 6 Android (`android/` -> downloadable `Larch-v1.1.3.apk`, `5.2 MB`, Android 12+ `data_extraction_rules`, scoped `FileProvider`)
- **Offline Storage & Sync:** Dexie.js (IndexedDB `larch_local_vault` with resilient memory fallback) + Optional zero-dependency PostgREST sync (`supabase/schema.sql`) with automatic silent fallback to local Dexie/seeded demo data
- **API & SDKs:** Vercel Fluid Compute (`bom1` Mumbai) Web Standard handlers (`api/sarvam/*`), `@sarvam/managed-agents`, and Zod v4
- **Verification & Security:** Lean 4 (`formal/LarchProofs/`), Vitest 5 (Complexity, Logic, UI Integration, STRIDE/OWASP Security), Oxlint, custom static-capsule and anti-generic-icon lint guards, strict CSP (`script-src 'self'`), and Gitleaks CI

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js `>= 24` and `pnpm` `>= 11`
- Optional for formal proofs: Lean 4 (`elan` / `lake`)
- Optional for native APK builds: JDK 17+ + Android SDK (Gradle wrapper included in `android/`)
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
Set `SARVAM_API_KEY` in `.env.local` (gitignored, never committed). Optional `SARVAM_DAILY_LIVE_CAP` (default `250`), Samvaad (`SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID`, `SARVAM_VOICE_AGENT_APP_ID`), Cowork (`SARVAM_COWORK_AGENT_ID`), and Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) variables are supported; if omitted, Larch runs offline-first with realistic seeded friends and checkpoints automatically.

### 4. Start Local Dev Server (Flagship Site + Demo + Local `/api/sarvam/*` Proxy)
```bash
pnpm dev
```
Open `http://localhost:5173/` for the flagship website, `http://localhost:5173/download` for the Android APK QR download page, or `http://localhost:5173/demo` for the interactive 14-checkpoint demo app across all **10 Indian languages + English**.

### 5. Run Verification Gates
```bash
pnpm typecheck
pnpm lint
pnpm test:all
pnpm test:lean
pnpm build
```

---

## Product Boundaries

- **Permanently Excluded:** Calorie/macro tracking, camera pose/form estimation, forced workout timers, GPS gym check-ins, AI photo verification, cloud photo hosting, and global stranger leaderboards.
- **v1 Scope:** Phone-first with zero wearable hardware required; optional watch and health integrations are scoped cleanly for v2.
