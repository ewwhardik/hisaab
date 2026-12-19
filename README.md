# Hisaab (हिसाब) — Student Budget Coach

> **ATLAS Hackathon 2026: Prompt to Product** · Problem Statement **EC1 – Student Budget Coach**  
> **Live App:** https://hisaab-atlas.pages.dev · **Source:** https://github.com/ewwhardik/hisaab  
> Built by **Sai Ram Dash** (Class 11 Commerce) · Zero-backend, privacy-first, production-ready web application.

Students don't go broke from one big purchase — they leak 35–60% of their allowance through low-friction **₹20–₹200 UPI taps** (*chai, momos, late-night Zomato/Blinkit*) and forgotten **UPI Autopay** subscriptions. **Hisaab** (*"keeping account"*) restores the *pain of paying* using **Class 11 Double-Entry Accountancy**, deterministic micro-leak detection, Hinglish NLP parsing, an explainable hybrid AI coach, a 24-hour impulse cooling-off vault, and real recurring `.ics` weekly money reviews.

---

## Core Architecture & Features

| Module | What It Actually Does |
| :--- | :--- |
| **Bahi Double-Entry Ledger** (`src/engine/ledger.ts`) | Integer-paise (`₹0.00` rounding drift) double-entry journal applying Real / Nominal / Personal rules (`Dr === Cr` verified live across Trial Balance & Accounting Equation). |
| **Silent Micro-Leak Radar** (`src/engine/leakDetector.ts`) | Normalized merchant clustering (strictly recurring discretionary drips `≥ 2` hits), interval-CV subscription/autopay detector with zombie flags, and weekday × weekend time-window heatmap. |
| **Hinglish Quick-Log + SMS/CSV Importer** (`src/engine/nlpParser.ts`) | Multi-clause Hinglish parser (`"45 momos aur 20 chai upi, 149 spotify autopay"`), Indian bank/UPI debit & credit SMS batch parser, smart CSV mapper, and FNV-1a double-hash deduplication. |
| **Hybrid Explainable AI Coach** (`src/engine/coachEngine.ts`) | Zero-key Deterministic Grounded Engine by default (100% reliable offline) + optional **Live Gemini API (BYOK)** stored strictly in `sessionStorage` with read-only ledger snapshot injection, evidence trace pills, and mutating Action Cards. |
| **Goals & 24h Cooling-Off Vault** (`src/engine/simulator.ts`) | Honest velocity-based goal ETAs, real annuity-due monthly SIP compounding simulator (`FV = P × [((1+r)ⁿ − 1)/r] × (1+r)`), affordability checker, and live 24-hour impulse lock timer (`Skipped — Bank It` posts `Dr 1201 / Cr 1001`). |
| **Weekly Money Review** (`src/engine/reminders.ts`) | Real RFC-5545 `.ics` recurring calendar invite export (`RRULE:FREQ=WEEKLY`), Web Notification API test trigger, WhatsApp/parent digest copy, and weekly check-in streak tracker. |
| **Economics Lab & Research** (`src/data/research.ts`) | Verified NPCI FY 2025–26 & Apr–Nov 2026 UPI data, behavioral economics citations (Prelec & Loewenstein 1998; Zellermayer 1996; Thaler 1985; Laibson 1997), live Commerce ratios, and complete **AI & Development Log**. |

---

## Quick Start

```bash
npm install
npm test          # Runs 11 Vitest unit tests across all pure financial engines
npm run build     # Strict tsc --noEmit + Vite production build
npm run preview   # Serves dist/ locally
```

## Deploy in 30 Seconds (Public Judge Link)

Includes `vercel.json` and `public/manifest.json` for zero-config static deployment:

```bash
npx vercel --prod
```

*(Also works cleanly on Netlify, Cloudflare Pages, or GitHub Pages — zero backend server or mandatory API key required!)*

## Submission Files

- `submission/PITCH_SCRIPT_75S.md` — Tight second-by-second script for the 60–90 second Round 1 pitch video.
- `submission/Hisaab_ATLAS_Hackathon_2026_Submission.pdf` — Complete 4-page Round 1 submission PDF including problem statement, verified NPCI research, architecture, and AI & Development Log.

## Privacy & Synthetic Data Notice

All three demo student personas (*Aarav — Day Scholar*, *Meera — Hostel*, *Rohan — Tutoring*) use deterministic synthetic 90-day datasets generated locally. Real bank/UPI SMS alerts, CSV statements, and transactions stay strictly in browser `localStorage`; optional Gemini BYOK keys stay strictly in `sessionStorage` for the active tab.
