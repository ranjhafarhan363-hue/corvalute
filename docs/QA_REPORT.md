# CoreVault — Production Readiness QA Report

**Audit Date:** 2026-12-28  
**Environment:** AI Studio Dev Container (`Node.js v22.24.0`, Express + Vite on port `3000`)  
**Status Legend:** `PASS` (verified directly), `FAIL` (verified failing), `BLOCKED` (external console action required), `NOT RUN` (requires interactive signed-in browser session)

| # | Area / Test Case | Status | Evidence / Notes |
| --- | --- | --- | --- |
| 1 | TypeScript static check (`npm run lint`) | `PASS` | `tsc --noEmit` completed with exit code `0` and zero errors. |
| 2 | Production frontend build (`npm run build`) | `PASS` | `vite build` succeeded cleanly via `compile_applet`. |
| 3 | API health & non-secret diagnostics (`GET /api/health`) | `PASS` | Returned `HTTP 200` with `aiConfigured: true`, `storageBucketConfigured: true`, and configured model names (`gemini-helium`). |
| 4 | Unauthenticated admin route lock (`GET /api/ai/stats`) | `PASS` | Returned `HTTP 401`. |
| 5 | Unauthenticated AI route lock (`POST /api/ai/analyze`) | `PASS` | Returned `HTTP 401`. |
| 6 | Unauthenticated file delete lock (`DELETE /api/uploads/:filename`) | `PASS` | Returned `HTTP 401`. |
| 7 | Deterministic market pricing math (`< 3` independent used sources) | `PASS` | Unit test via `npx tsx`: 2 OLX ads + 1 new retail ad returned `insufficientData: true`, `independentUsedCount: 1`, `recommendedSellingPkr: null`. |
| 8 | Deterministic market pricing math (`>= 3` sources + outlier exclusion) | `PASS` | Unit test via `npx tsx`: 4 clean independent used sources + 1 fake Rs. 10,000 ad excluded outlier (`suspiciousCount: 1`), computed `median: 73000`, `avg: 73000`, `rec: 70000`, `quick: 63000`, `minAcc: 57500`. |
| 9 | Hardened Firestore rules deployment (`firestore.rules`) | `PASS` | Deployed via `fax.DeployRules` RPC with authoritative `unitPricePkr`, atomic `stockQuantity` deduction (`getAfter`), `storeSettings/main` shipping validation, and bank transfer `awaiting_verification` locks. |
| 10 | PWA manifest & icon suite serving | `PASS` | `/manifest.webmanifest`, `/pwa-192x192.png`, `/favicon-32x32.png`, `/apple-touch-icon.png` all returned `HTTP 200`; linked in `index.html`. |
| 11 | SEO endpoints (`/robots.txt`, `/sitemap.xml`) | `PASS` | Both returned `HTTP 200`. |
| 12 | CoreVault CV logo consistency | `PASS` | Verified in code across header, footer, login card, admin sidebar, admin sign-in/restricted cards, favicon, apple-touch-icon, and PWA icons. |
| 13 | Firebase Storage rules deployment & live upload | `BLOCKED` | `storage.rules` and `src/lib/storage.ts` are implemented with strict MIME/size/admin rules and safe server fallback, but AI Studio does not expose a Storage rules deploy RPC. Enable Firebase Storage in the Firebase Console and run `firebase deploy --only storage` before production. |
| 14 | Live Google Sign-In & customer/admin RBAC in browser | `NOT RUN` | Requires interactive Google OAuth popup sign-in in a user browser. |
| 15 | End-to-end live Gemini photo identification & market research | `NOT RUN` | Requires signed-in admin Firebase ID token in browser to invoke `/api/ai/analyze`, `/api/ai/research`, and `/api/ai/generate-listing`. |
| 16 | End-to-end checkout, atomic stock deduction & Firestore rule rejection spoof test | `NOT RUN` | Requires signed-in verified customer session and a live published product document in Firestore. |
| 17 | End-to-end Bank Transfer TID submission & admin verify/reject | `NOT RUN` | Code and Firestore rules deployed; live flow requires interactive customer + admin sessions. |
| 18 | WhatsApp prefilled ordering link verification | `NOT RUN` | Link builder (`https://wa.me/923349851756`) preserved and configurable in Admin Settings; external WhatsApp client launch not tested in headless container. |

## Security Review Reminder

Please review `firestore.rules` and `storage.rules` carefully before scaling traffic broadly, enable Firebase Storage + scheduled Firestore backups in your Firebase Console, and set `ADMIN_EMAILS` explicitly in your production environment secrets.
