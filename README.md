# MetroSetu — Gemini-Powered Pune Metro Passenger Assistant

**Your Metro. Your Language. Your Voice.**

MetroSetu is an independent student prototype (Team TITANS: Om Pansare, Atman Borikar, Om Gawande, Atha_2807) built to make Pune Metro station information accessible in **English, Hindi, and Marathi**, streamline **multimodal text + image issue reporting**, and provide an **Officer Operations Control Dashboard** for triage, duplicate clustering, and station insights.

> **Disclaimer**: MetroSetu is an independent student prototype and is not officially integrated with Pune Metro / MahaMetro systems.

---

## 1. Project Overview

MetroSetu brings together two purpose-built interfaces inside one web application:

- **Passenger App (Mobile-First)**:
  - Instant language switching (`English`, `हिन्दी`, `मराठी`).
  - **Ask MetroSetu**: Conversational AI assistant grounded in verified Pune Metro Purple Line, Aqua Line, and Civil Court Interchange station facility data.
  - **Report an Issue**: Text and optional photo submission with Gemini multimodal triage (structured summary, category, priority, safety implications, and keywords) that passengers review before submitting.
  - **My Reports**: Unique Complaint IDs (`MS-2026-XXXX`) with status tracking and chronological officer timelines.
- **Officer Operations Dashboard (Desktop-First)**:
  - KPI overview, category distribution, corridor breakdown, and high/critical priority dispatch queue.
  - Multi-filter reports table (`Station`, `Category`, `Priority`, `Status`, and live search) with officer update drawer.
  - **Duplicate Review**: Gemini-powered semantic clustering of overlapping station reports.
  - **Insights**: Station-level incident breakdown and Gemini operational synthesis.

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Serverless Backend**: Vercel Node.js Serverless Functions (`/api/*.ts`) + Express local dev parity (`server.ts`)
- **Generative AI**: Google `@google/genai` SDK (`gemini-4-hydrogen`) executed strictly on the server
- **Database & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`firestore.rules`)
- **Hosting Target**: Vercel Free Hobby Plan (zero Google Cloud Run or billing required)

---

## 3. Local Installation Instructions

1. **Clone the repository**:
   ```bash
   git clone https://github.com/ompansare584-rgb/MetroSetu.git
   cd MetroSetu
   ```
2. **Install dependencies**:
   ```bash
   npm install
   ```
3. **Create `.env.local` from `.env.example`**:
   ```bash
   cp .env.example .env.local
   ```
   Fill in your `GEMINI_API_KEY` and `VITE_FIREBASE_*` values in `.env.local` (never commit `.env.local`).
4. **Run the local full-stack development server** (serves Vite frontend + `/api/*` Gemini routes on port `3000`):
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000`.

---

## 4. Required Environment Variables

| Variable | Scope | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | **Server-only** (never `VITE_`) | Authenticates `/api/*` serverless functions with Google Gemini API. |
| `VITE_FIREBASE_API_KEY` | Client (restricted public key) | Firebase Web SDK API key (must be HTTP-referrer and Firebase-API restricted). |
| `VITE_FIREBASE_AUTH_DOMAIN` | Client | Firebase Auth domain (`probable-prism-4q7xb.firebaseapp.com`). |
| `VITE_FIREBASE_PROJECT_ID` | Client | Firebase project ID (`probable-prism-4q7xb`). |
| `VITE_FIREBASE_STORAGE_BUCKET` | Client | Firebase storage bucket. |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Client | Firebase messaging sender ID. |
| `VITE_FIREBASE_APP_ID` | Client | Firebase web app ID. |
| `VITE_FIREBASE_DATABASE_ID` | Client | Firestore database ID (`ai-studio-89e26736-456b-4b41-9e58-7b76dd6c36ca`). |

---

## 5. Secure Gemini API Configuration

- All Gemini SDK calls live exclusively inside server-side modules (`/api/_lib/gemini.ts`, invoked by `/api/chat.ts`, `/api/analyze-issue.ts`, `/api/find-duplicates.ts`, `/api/station-insights.ts`, and `server.ts` for local dev).
- `@google/genai` is **never** imported in `src/` browser components.
- `GEMINI_API_KEY` is read strictly from `process.env.GEMINI_API_KEY` on the server and is never returned in API responses or bundled into `dist/`.
- Every `/api/*` endpoint validates HTTP method, payload length, MIME types, and error states cleanly (returning `503` if `GEMINI_API_KEY` is unset, `429` on rate limit, `400` on invalid inputs/key).

---

## 6. Firebase Configuration Instructions

MetroSetu uses the Firebase Client SDK for Google Sign-In and Cloud Firestore persistence, governed by strict security rules in `firestore.rules`.

1. **Authorized Domains (Required for Vercel & Localhost)**:
   - Open [Firebase Console](https://console.firebase.google.com/) → **Authentication → Settings → Authorized domains**.
   - Ensure `localhost` and your Vercel deployment domain (e.g., `your-project.vercel.app`) are listed.
2. **Restrict & Rotate the Firebase Web API Key**:
   - Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → Credentials** for your Firebase project.
   - Rotate the previously committed `firebase-applet-config.json` key if exposed in Git history, then restrict the new Firebase Web API key:
     - **Application restrictions**: `HTTP referrers` (`https://your-project.vercel.app/*`, `http://localhost:3000/*`).
     - **API restrictions**: Restrict strictly to Firebase services (**Identity Toolkit API**, **Token Service API**, **Cloud Firestore API**, **Firebase Installations API**). Do **not** include Generative Language API on this client key.
3. **Deploy Firestore Rules**:
   - Keep `firestore.rules` synchronized with `firebase-blueprint.json` and deploy via Firebase CLI (`firebase deploy --only firestore:rules`) whenever rules change.

---

## 7. Vercel Deployment Instructions (Free Hobby Plan)

1. Push your updated code (with `firebase-applet-config.json` scrubbed of literal API keys) to GitHub.
2. Go to [vercel.com](https://vercel.com/) and sign in with GitHub (Free Hobby plan, no credit card required).
3. Click **Add New → Project** and import `ompansare584-rgb/MetroSetu`.
4. Confirm the Build & Output settings (automatically detected from `vercel.json`):
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm install`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
5. Expand **Environment Variables** and add:
   - `GEMINI_API_KEY` (Server-only secret from Google AI Studio)
   - `VITE_FIREBASE_API_KEY` (Your restricted Firebase Web API key)
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_DATABASE_ID`
6. Click **Deploy**.
7. After deployment finishes, copy your `.vercel.app` domain and add it to **Firebase Console → Authentication → Settings → Authorized domains** and your Google Cloud API key's HTTP referrer allowlist.

---

## 8. Build and Deployment Settings

Configured in `vercel.json`:
- **Framework**: `vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing Rewrite**: `"/((?!api/).*)"` → `"/index.html"` (keeps `/api/*` serverless functions active while supporting direct URL navigation and page refreshes).
- **Serverless Functions**: 5 lightweight Node.js endpoints under `/api/` (`health`, `chat`, `analyze-issue`, `find-duplicates`, `station-insights`), well within Vercel Hobby's 12-function deployment limit.

---

## 9. Security Precautions

- **Never commit `.env`, `.env.local`, or `.env.production`**. `.gitignore` excludes all `.env*` files except `.env.example`.
- **Keep `GEMINI_API_KEY` separate from Firebase Web API keys**: Never enable Gemini/Generative Language API on your public `VITE_FIREBASE_API_KEY`.
- **Git History Notice**: Removing a key in a new commit does not delete it from older commit history (`1d3b8d24`). Rotate/restrict the exposed key in Google Cloud Console and mark the GitHub alert resolved once rotated.
- **Firestore Security Rules**: `firestore.rules` enforces verified Google authentication, schema validation, owner-only passenger queries, and admin-only officer status transitions (`ompansare584@gmail.com` or `/admins/{uid}`).

---

## 10. Known Limitations

- MetroSetu is an independent student prototype using verified reference station data (`src/data/puneMetroData.ts`) and does not fetch live Pune Metro train telemetry or AFC gate status.
- Image uploads are compressed client-side into JPEG thumbnails (`< 180 KB`) for direct Firestore document storage rather than external object storage, keeping Free-tier deployment simple.
- Vercel Hobby serverless requests have standard payload (`4.5 MB`) and execution timeout limits; keep uploaded images under 3 MB.
