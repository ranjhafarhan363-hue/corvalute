# CoreVault

**Power Your Build. Save More.**

CoreVault is a single-vendor, AI-powered used PC and laptop hardware e-commerce platform built for Pakistan (`PKR / Rs.`).

## Architecture Overview

- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router v7
- **Backend API**: Express (`server.ts`) mounting Vite middleware in development and serving `dist/` in production
- **Database & Auth**: Firebase Firestore (Enterprise named database) & Google Sign-In
- **Media Storage**: Firebase Storage (`storage.rules`) with graceful fallback to authenticated `/api/uploads` when Firebase Storage is not yet enabled in the Firebase Console
- **AI Engine**: Server-side `@google/genai` Interactions API with Google Search grounding (`server/ai.ts`)
- **PWA**: Standalone `manifest.webmanifest` + generated icon suite (`public/pwa-*.png`, `public/apple-touch-icon.png`, `public/favicon-32x32.png`) + install button

## Environment Variables

Copy `.env.example` to your environment secrets panel (never commit real keys):

| Variable | Side | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server | Gemini API key for photo identification, grounded Pakistani market research, and draft listing generation |
| `GEMINI_MODEL` | Server | Optional base model override (defaults to `gemini-helium`) |
| `GEMINI_MODEL_VISION` | Server | Optional override for photo identification & OCR |
| `GEMINI_MODEL_RESEARCH` | Server | Optional override for grounded market price research |
| `GEMINI_MODEL_LISTING` | Server | Optional override for draft listing generation |
| `APP_URL` | Server | Canonical app origin for `robots.txt` and `sitemap.xml` |
| `ADMIN_EMAILS` | Server | Comma-separated verified Google account emails authorized for admin API routes (`/api/ai/*`, `/api/uploads`) |
| `VITE_ADMIN_EMAIL` | Client | Optional initial admin email hint for frontend UI gating (enforcement happens in `firestore.rules`, `storage.rules`, and `server/auth.ts`) |

## Firebase Setup & Security Rules

1. **Firestore Configuration**: Managed automatically via `firebase-applet-config.json`. Never hardcode credentials or commit private service account keys.
2. **Firestore Security Rules (`firestore.rules`)**:
   - Default-deny catch-all.
   - Authoritative order pricing: `orders/{orderId}/items/{itemId}` `create` enforces `unitPricePkr == products/{id}.pricePkr` and atomic stock deduction via `getAfter()`.
   - Authoritative shipping fee validation against `storeSettings/main`.
   - Bank transfer security: customers can submit a transaction reference (`awaiting_verification`), never `paid`.
   - Deploy after updates via Firebase CLI:
     ```bash
     firebase deploy --only firestore:rules
     ```
3. **Firebase Storage Setup (`storage.rules`)**:
   - Open your Firebase Console -> **Storage** -> **Get started** to enable the default bucket referenced in `firebase-applet-config.json`.
   - Deploy Storage security rules:
     ```bash
     firebase deploy --only storage
     ```
   - `products/**` is publicly readable for storefront product photography; `ai-uploads/**` is admin-only. All writes/deletes require a verified admin and validate `image/(jpeg|png|webp)` <= 6 MB.
   - Until Firebase Storage is enabled in the Console, the uploader automatically falls back to authenticated `/api/uploads` and displays a notice in the Admin AI Workspace. Existing `/api/uploads/` and `/src/assets/images/` references remain preserved.

## Admin Setup

- Initial admin email fallback (when `ADMIN_EMAILS` env var is unset): configured via `ADMIN_EMAILS` (server) and `firestore.rules` / `admins/{uid}` marker documents.
- Add additional admins by creating `/admins/{uid}` documents in Firestore and adding their verified email to `ADMIN_EMAILS`.
- AI never auto-publishes products. Every AI listing requires manual admin confirmation of condition, testing status, warranty, and selling price before clicking **Approve & Publish**.

## AI Market Research Methodology

- Searches Pakistani hardware marketplaces, classifieds, and retailers via Google Search grounding.
- Separates **used**, **refurbished**, and **new** retail listings.
- Deduplicates comparisons and deterministically flags statistical outliers (`< 0.35×` or `> 2.5×` peer median).
- Strictly requires **>= 3 independent non-suspicious used sources** before computing min, median, average, recommended selling, quick-sale, and minimum acceptable PKR prices.
- If fewer than 3 independent used sources exist, marks research as `insufficientData: true`, suppresses calculated estimates, shows available evidence, and requires manual admin pricing.

## Commands

```bash
npm install        # Install dependencies
npm run dev        # Start Express + Vite dev server on port 3000
npm run lint       # TypeScript type-check (tsc --noEmit)
npm run build      # Build production frontend bundle to dist/
NODE_ENV=production npm start  # Run production Express server serving dist/ and /api/*
```

## Bank Transfer Payment Flow

1. Configure Bank Name, Account Title, Account Number, IBAN, and instructions in **Admin -> Settings**.
2. Customers selecting **Bank Transfer** at checkout see those details and may enter a Transaction ID (TID) immediately or later on **Order History / Track Order**.
3. Orders with a submitted reference enter `awaiting_verification` — never `paid`.
4. Admins verify or reject bank transfers under **Admin -> Orders** (logged in immutable `auditLogs`).

## Backup & Recovery

- **Firestore**: Enable scheduled exports in Google Cloud / Firebase Console (Firestore -> Import/Export) to a dedicated GCS bucket.
- **Media**: Firebase Storage retains uploaded images durably; configure bucket versioning or periodic sync for backup.
- **Legacy Local Uploads**: If any images were uploaded via the `/api/uploads` fallback prior to enabling Firebase Storage, back up the `uploads/` folder before migrating them to `products/<year>/` in Firebase Storage and updating the corresponding Firestore `images` array entries.
