# Dekh-Rekh (UnityVault) — Family-Powered & Independent AI Scam Shield

**TechFiesta ’27 (PICT, Pune) • Problem Statement `FT-02` (FinTech) • Team `DMFT561_UnityVault`**

- **Live Web App & Installable PWA:** [https://dekh-rekh.vercel.app](https://dekh-rekh.vercel.app)
- **GitHub Repository:** [https://github.com/sarthakkharade903-tech/Dekh-Rekh](https://github.com/sarthakkharade903-tech/Dekh-Rekh)

> *"Because not every 'Dear Customer' deserves your trust."* — A consent-first digital shield protecting parents, elders, and everyday UPI users across **English, Hindi (हिन्दी), and Marathi (मराठी)** before they click a phishing link, share an OTP, or enter a UPI PIN.

---

## Core Protection Modules

| Module | What It Protects Against | Key Capabilities |
| :--- | :--- | :--- |
| **Message Guard** | Fake KYC, electricity cut, e-Challan, wedding `.apk`, investment/task & courier scams | 17+ deterministic EN/HI/MR rules (Latin + Devanagari + Hinglish), PWA Android Share Target, PDF/image inspection |
| **QR & UPI Guard** | Cashback/refund QR traps & recurring **AutoPay Mandates** | Live camera (`jsQR` / `ZXing`), parses `upi://pay`, `upi://mandate`, `upi://collect` VPAs & pre-filled debit warnings |
| **Call Intelligence** | Digital Arrest, CBI/TRAI impersonation, fake customer-care numbers | TRAI `1600` (financial) vs `140` (promo) vs `1800/1860` (toll-free) vs `1930`/`112` vs `10-digit`/VoIP, call audio upload, UK-159-style Official Helpline Safe-Swap |
| **Email Monitoring** | Spoofed bank emails, SPF/DKIM/DMARC failures, dangerous attachments | Google OAuth 2.0 + Gmail API + Pub/Sub mailbox change signals + DNS MX & disposable domain checks |
| **Family Circle & 1930 SOS** | Isolated panic & delayed fraud reporting | Consent-first parent-child linking, Web Push (VAPID), Supabase Realtime alerts, 1-click **1930 Incident Brief**, trilingual offline shield (`offline.html`), **Safety Bot** with Sarvam Bulbul TTS |

---

## 5-Stage Hybrid Threat Engine (`src/lib/threat-engine/`)

1. **Stage 1 — Local Privacy Pre-Filter & Whitelist (`preFilter.ts`, `whitelistCheck.ts`):** Clears trusted contacts, clean bank credit/debit SMS alerts, and benign OTP messages locally with **0 AI calls and 0 database writes**, while escalating Devanagari, Hinglish, and media/URL/QR payloads.
2. **Stage 2 — Entity Extraction & Deterministic Rules (`extractors.ts`, `upiParser.ts`, `rulesEngine.ts`):** Extracts URLs, `upi://` payloads, `1800/1860/1600/140`/international phone series, APKs, and remote-access apps; masks Aadhaar/cards/OTPs before storage; enforces hard floors on 17+ scam categories + prompt-injection defense + official helpline lookup (`verifiedHelplines.ts`).
3. **Stage 3 — Multi-Provider Threat Intel (`threatIntel.ts`):** Unrolls shortened links (with private-IP SSRF guard) and queries **Google Safe Browsing v4**, **Google Web Risk**, **URLhaus (Auth-Key)**, **VirusTotal v3**, **Abstract Phone/Email Intel** (Supabase cached), and community-reported `scam_numbers`.
4. **Stage 4 — Multimodal AI Verifier (`geminiAnalyzer.ts`):** Isolates user content inside `<untrusted_content>` sandbox using Gemini Flash models with strict trilingual JSON schema (`en`, `hi`, `mr`) and automatic deterministic fallback.
5. **Stage 5 — Multi-Signal Synergy & Score Fusion (`scoreFusion.ts`):** Blends deterministic evidence with AI verdict (`0.48 * det + 0.52 * ai`), applies a compound synergy floor (`>= 68`) when multiple distinct fraud categories trigger together, and persists/alerts via Supabase + Web Push.

---

## Tech Stack

- **Frontend / PWA:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, Web Share Target (`public/manifest.webmanifest`), Service Worker (`public/sw.js`)
- **Backend / Auth / Storage:** Supabase (PostgreSQL + RLS + Realtime + Vault Storage), `web-push` (VAPID), Google OAuth 2.0 + Gmail Pub/Sub
- **AI & Regional Voice:** Google Gemini (`@google/genai`), Sarvam Bulbul TTS (`SARVAM_API_KEY`)
- **Threat Feeds & Parsing:** Google Safe Browsing v4, Google Web Risk, abuse.ch URLhaus (`Auth-Key`), VirusTotal v3, `jsQR`, `@zxing/browser`

---

## Local Setup & Verification

### 1. Run Locally
```bash
git clone https://github.com/sarthakkharade903-tech/Dekh-Rekh.git
cd Dekh-Rekh
npm install
cp .env.example .env.local   # Add your local Supabase, Gemini, URLhaus & Sarvam keys
npm run dev
```
Open [http://localhost:3000](http://localhost:3000). Apply SQL migrations in `supabase/migrations/` (`001` through `007`) to your Supabase project.

### 2. Run Offline Threat Engine Verification Suite (0 API Keys Required)
```bash
node --experimental-strip-types scripts/verify-engine.mjs
```
Tests `test-samples/scam-corpus.json` across `preFilter`, `extractors`, `upiParser`, `rulesEngine`, `scoreFusion`, `verifiedHelplines`, and `phoneSeries`.

---

## Team (`DMFT561_UnityVault`)

- **Sarthak Kharade** — Full-Stack Architecture, Supabase Auth/Realtime/Vault, Gmail OAuth & Pub/Sub, Sarvam Voice Companion, PWA Share Target & UI
- **Ayaz Ali** — Regional Devanagari/Hinglish Pre-Filter, 2025–26 Indian Scam Rules (Investment, e-Challan, Wedding APK, Courier, Fake Customer Care + Verified Helplines), UPI Mandate & Toll-Free Detection, Multi-Signal Score Fusion, UI Localization, 1930 Complaint Brief, Verification Corpus & Docs
