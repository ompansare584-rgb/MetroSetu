# Security Summary

**Reviewed Files**: 19
**Issues Resolved**: 2

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Exposed Google API Key | `firebase-applet-config.json` | 4 | A literal Firebase Web Client API key (`AIza...`) was committed in tracked JSON configuration, triggering GitHub Secret Scanning. | Medium (Public client identifier, but unrestricted keys risk quota misuse if other Google APIs are enabled on the project and remain in Git history commit `1d3b8d24`). | Needs Follow-Up | Removed the literal `apiKey` from `firebase-applet-config.json`, updated `src/lib/firebase.ts` to load `VITE_FIREBASE_*` from environment variables with safe unconfigured fallbacks, updated `.gitignore` and `.env.example`, and documented key rotation and HTTP-referrer/API restrictions in `README.md`. |
| Serverless Runtime Compatibility | `server.ts`, `api/*.ts` | 1 | Gemini server routes existed only inside `server.ts` (Express), which is not natively executed as Vercel Hobby serverless routes without an `/api/` directory and `vercel.json`. | Medium | Fixed | Extracted shared Gemini server handlers into `api/_lib/gemini.ts`, added Vercel serverless endpoints (`api/health.ts`, `api/chat.ts`, `api/analyze-issue.ts`, `api/find-duplicates.ts`, `api/station-insights.ts`), and added `vercel.json` with SPA fallback rewrites preserving `/api/*`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Gemini API Key Isolation | `api/_lib/gemini.ts`, `server.ts` | `GEMINI_API_KEY` is accessed exclusively on the server via `process.env.GEMINI_API_KEY`, never prefixed with `VITE_`, never imported in `src/`, and verified absent from `dist/` client bundles. |
| Input & Payload Validation | `api/_lib/gemini.ts`, `api/_lib/http.ts` | Enforces `POST`-only handlers, strict character limits (`1500` chat, `2000` issue description), image MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), and `< 4.5 MB` payload guards. |
| Database Access Control | `firestore.rules`, `src/services/reportService.ts` | Enforces `email_verified == true`, strict field allowlists (`hasAll` / `hasOnly`), immutable `reporterUid`/`createdAt`, owner-scoped list queries, and admin-only officer status transitions. |

---

## PoC Verification

### 1. Client Bundle Secret Exclusion & Missing-Key Safety

#### Summary
| Field | Value |
|---|---|
| Issue Type | Secret Exposure & Unconfigured Client Boot Safety |
| Impact | Medium |
| Affected File | `firebase-applet-config.json:4`, `src/lib/firebase.ts:1` |
| Test Scenario | Run production Vite build (`npm run build`) with scrubbed `firebase-applet-config.json` and grep `dist/` for any `AIza` or `GEMINI_API_KEY` literal. |

#### How It Was Fixed
`firebase-applet-config.json` no longer embeds a hardcoded `AIza...` key, and `src/lib/firebase.ts` reads `VITE_FIREBASE_API_KEY` dynamically from Vite environment variables while guarding `initializeApp` behind `isFirebaseConfigured` so missing credentials produce an inline setup banner instead of a runtime crash.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `vite build` bundles `src/lib/firebase.ts` and `firebase-applet-config.json` | Static `apiKey` resolves to `""` unless `VITE_FIREBASE_API_KEY` is provided at build time |
| 2 | `src/lib/firebase.ts:24` checks `isFirebaseConfigured` before `initializeApp` | App boots cleanly without `auth/invalid-api-key` crash if unconfigured |
| 3 | `api/_lib/gemini.ts:15` reads `process.env.GEMINI_API_KEY` only on the server | No Gemini key or `@google/genai` SDK enters `dist/` |

#### Conclusion
**Fix Verified** - Neither `GEMINI_API_KEY` nor hardcoded Google `AIza...` API keys appear in tracked source files or compiled frontend bundles.

### 2. Unauthenticated / Oversized Serverless API Request Handling

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Method Guard & Oversized/Invalid Payload |
| Impact | Medium |
| Affected File | `api/_lib/http.ts:47`, `api/_lib/gemini.ts:95` |
| Test Scenario | `GET /api/chat` or `POST /api/analyze-issue` with `description: "a"` or `> 4MB` base64 image payload. |

#### How It Was Fixed
`createPostHandler` rejects non-`POST` requests with HTTP `405` before parsing, `readJsonBody` aborts streams exceeding `4.5 MB`, and `runAnalyzeIssue` validates description length, station name, MIME allowlist, and image size before calling `@google/genai`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Non-POST request arrives at `api/chat.ts` | Rejected immediately with `405 Method Not Allowed` at `api/_lib/http.ts:48` |
| 2 | Oversized or malformed `POST` arrives at `runAnalyzeIssue` | Rejected with `400` JSON error before constructing Gemini payload |
| 3 | Missing `GEMINI_API_KEY` on server | Caught and mapped to safe `503` message without leaking server internals |

#### Conclusion
**Fix Verified** - Serverless Gemini endpoints fail closed on invalid methods, oversized inputs, and unconfigured keys without leaking credentials.
