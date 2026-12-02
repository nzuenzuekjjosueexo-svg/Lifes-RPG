# Security Summary

**Reviewed Files**: 14 (`server.js`, `cloud.js`, `payments.js`, `ui.js`, `engine.js`, `avatar.js`, `arena.js`, `fx.js`, `tour.js`, `notifications.js`, `pwa.js`, `sw.js`, `firestore.rules`, `package.json`)
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unverified Email API Access | `server.js` | 199 | `/api/ai/coach` accepted Firebase ID tokens without checking `emailVerified`. | Medium | Fixed | Added explicit `authRes.emailVerified` guard returning HTTP `403` if unverified. |
| Missing Server-Side Quota & Rate Limit | `server.js` | 212 | The 20/day AI Coach limit was only enforced in client code (`cloud.js`), allowing direct API bursts. | High | Fixed | Added per-UID burst rate limiting (6 req/min) and daily quota (20 req/day) enforcement returning HTTP `429`. |
| Unvalidated AI Output Schema | `server.js` | 260 | `weekly_review` JSON returned directly from the model without clamping string lengths or validating `focusStat`. | Medium | Fixed | Added `sanitizeWeeklyReview()` enforcing the 5 allowed stat keys and bounded clean strings. |
| Verbose Error Leakage | `server.js` | 318 | Upstream SDK error messages were concatenated directly into client HTTP error payloads. | Medium | Fixed | Logged upstream details server-side only and returned generic safe messages to the browser. |
| Unvalidated Profile Image URL | `ui.js` | 1152 | Google `photoURL` was assigned to `img.src` without strict `https://` protocol verification or error fallback. | Medium | Fixed | Enforced `safeHttpsUrl()` filtering and added `onerror` fallback to initial/generated SVG avatar. |
| Security Headers & Static File Exposure | `server.js` | 39 | Missing `X-Content-Type-Options` / `Referrer-Policy` / `Permissions-Policy` headers and `/tests` or docs could be requested over static hosting. | Low | Fixed | Added baseline response headers and blocked `/tests`, `/scripts`, dotfiles, and docs from static serving. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `server.js`, `.env.example` | `GEMINI_API_KEY` and payment secrets are read exclusively on the server via `process.env`; never exposed to browser JS. |
| Firestore Access Control | `firestore.rules` | Default deny-all rule, strict schema/type validation, `ownerId == uid` + `email_verified == true` checks, atomic voucher redemption, and client `eslint firestore.rules` validation. |
| DOM Rendering | `ui.js`, `arena.js`, `tour.js`, `avatar.js`, `fx.js` | All user-supplied text (quest titles, rewards, profile names, AI responses) uses `textContent` or `Avatar.svg` integer/whitelist lookups. |
| Dependency Audit | `package.json`, `bun.lock` | `bun audit` found only transitive Node-side `@grpc/grpc-js` inside `firebase`; browser code loads only vendored ESM client files (`vendor/firebase/*.js`) over HTTPS. |

## PoC Verification

### Bypassing Client-Side AI Coach Quota & Calling With Unverified Token
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Server-Side Rate Limit & Verification Guard |
| Impact | High |
| Affected File | `server.js:199-216` |
| Test Scenario | Sending a request to `POST /api/ai/coach` with an unverified email token, or sending >6 rapid requests for the same `uid`. |

#### How It Was Fixed
Added `authRes.emailVerified` check returning `403` and `checkAndConsumeAiQuota(uid)` enforcing 6 calls/minute and 20 calls/day per UID on the server.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `POST /api/ai/coach` at `server.js:195` | Firebase ID token verified |
| 2 | `if (!authRes.emailVerified)` at `server.js:199` | Unverified accounts rejected with HTTP `403` |
| 3 | `checkAndConsumeAiQuota(authRes.uid)` at `server.js:212` | Request #7 within 60s or #21 on the same day rejected with HTTP `429` (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Direct API abuse from unverified accounts or scripted bursts is blocked server-side before invoking Gemini.

### Unvalidated Profile Photo URL Injection / Broken Image
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unvalidated URL Assignment & Missing Fallback |
| Impact | Medium |
| Affected File | `ui.js:75-155,1152-1170` |
| Test Scenario | `cloudStatus.user.photoURL` set to `"javascript:alert(1)"`, `"http://insecure.example/a.png"`, or a dead HTTPS image URL. |

#### How It Was Fixed
`getGooglePhotoUrl()` and `renderCloudUI()` pass `photoURL` through `safeHttpsUrl()`, and image elements attach an `onerror` fallback that swaps cleanly back to the generated SVG avatar or account initial.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Malformed or non-HTTPS URL passed to `safeHttpsUrl()` at `ui.js:63` | Rejected and normalized to `""` |
| 2 | Valid HTTPS URL fails to load in browser (`error` event at `ui.js:132`) | Cached as `"error"` in `photoLoadState`; `<img>` removed leaving `Avatar.svg` visible (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Only valid HTTPS profile photo URLs can load, and any unavailable photo falls back cleanly to the app avatar.
