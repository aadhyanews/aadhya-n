# AADHYA NEWS Admin Dashboard — Setup & Deployment Guide

## 1. Architecture Overview

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, DOMPurify, Google Fonts (`Plus Jakarta Sans`, `Noto Sans Telugu`, `IBM Plex Mono`).
- **Backend**: Node.js + Express (`server.ts`) running on port `3000`. Verifies Firebase ID tokens with `firebase-admin/auth` (`verifyIdToken`) and resolves caller roles via Firestore REST API using the caller's own token (so `firestore.rules` enforce access without requiring service account IAM keys).
- **Database & Auth**: Firebase Firestore & Firebase Authentication (configured in `firebase-applet-config.json`).
- **Security Rules**: Hardened zero-trust rules in `firestore.rules` (see `security_spec.md` and `firestore.rules.test.ts`).

## 2. Connecting to Your Existing Android Firebase Project

If you provisioned a fresh AI Studio Firebase project during initial setup and now want to attach your existing **AADHYA NEWS** Android Firebase project:

1. In Firebase Console → **Project Settings → Your apps → Web app**, register or copy your existing project's web `firebaseConfig`.
2. Update `firebase-applet-config.json` with your existing `projectId`, `appId`, `apiKey`, `authDomain`, `storageBucket`, `messagingSenderId`, and set `firestoreDatabaseId` to `"(default)"` (or your named Firestore database ID).
3. In Firebase Console → **Authentication → Sign-in method**, ensure **Google** is enabled (and add your hosted admin domain under **Authorized domains**). If your Android app uses Email/Password or Phone auth, enable those providers and extend `src/components/auth/AuthScreen.tsx`.
4. **Android Collection Names (Pre-Synced)**: `src/config/schema.ts`, `firestore.rules`, and `firebase-blueprint.json` are aligned with the 18 Android app collections: `users`, `admins`, `reporters`, `news`, `news_categories`, `states`, `districts`, `constituencies`, `mandals`, `villages`, `bookmarks`, `notifications`, `advertisements`, `video_news`, `live_tv`, `polls`, `app_settings` (`general` and public `branding`), and `audit_logs` (plus companion admin-only workflow collections `roles`, `reporter_requests`, `reporter_notifications`, `citizen_news`, `media`, `wordpress_config`, `backups`, and `meta`).
5. **Deploy Security Rules**:
   ```bash
   firebase login
   firebase use <your-existing-project-id>
   firebase deploy --only firestore:rules
   ```
   > Review `firestore.rules` carefully before deploying to a live Android database to ensure existing Android client read/write queries match the rules.

## 3. Environment Variables

Copy `.env.example` to `.env` (or configure secrets in your hosting provider / Cloud Run):

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No (default `3000`) | HTTP server listening port |
| `APP_URL` | Recommended | Public base URL of the admin panel |
| `BOOTSTRAP_ADMIN_EMAIL` | Optional | Verified Google email granted initial admin access |
| `WORDPRESS_ALLOWED_HOSTS` | Recommended | Comma-separated hostnames permitted for WordPress API imports |
| `WORDPRESS_API_USER` | Optional | WordPress username for authenticated REST API fetches (server-only) |
| `WORDPRESS_APP_PASSWORD` | Optional | WordPress Application Password (server-only, never sent to browser) |

Never put private credentials in `VITE_*` variables, frontend source files, or Firestore documents.

## 4. Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and sign in with your verified Google account.

- To load starter Telugu categories, locations, reporters, sample articles, a poll, and a Live TV channel, sign in as Admin and click **Load Sample Telugu Data** on the Dashboard (runs at most once, guarded by `meta/seed`).
- To lint TypeScript and Firestore security rules:
  ```bash
  npm run lint
  npx eslint firestore.rules
  ```

## 5. Production Build & Deployment

### Build
```bash
npm run build
NODE_ENV=production npm start
```

### Deploy to Cloud Run
1. Build and deploy the container/source directory targeting port `3000`.
2. Set `NODE_ENV=production` and your `.env` secrets via Secret Manager or Cloud Run environment variables.
3. Add your Cloud Run HTTPS domain to Firebase Authentication → **Settings → Authorized domains**.
4. **Media Storage Note**: Direct uploads in preview/local dev write to `./uploads/`. On stateless/ephemeral hosts like Cloud Run, configure persistent uploads using Firebase Storage (or a Google Cloud Storage bucket) so uploaded photos survive container restarts.
5. **Live Push Notifications (FCM)**: The dashboard stores and queues push campaigns in Firestore `notifications`. To dispatch live pushes to Android devices via Firebase Cloud Messaging, attach a Cloud Function listening to `notifications/{id}` onCreate (or upgrade to a user-owned Firebase project and grant the backend service account `roles/firebase.sdkAdminServiceAgent` / `roles/cloudmessaging.admin` via IAM).

## 6. Firestore Roles & Workflow

- **Reporter**: Creates drafts, submits to `pending`, edits own `draft` / `rejected` articles, uploads media.
- **Editor**: Reviews `pending` stories, edits copy, moves to `editor_reviewed` or `rejected` (with notification to the reporter), moderates citizen submissions & reporter applications.
- **Admin**: Final approval to `published`, `scheduled`, `unpublished`, toggles Breaking/Featured, manages users, roles, ads, WordPress sources, settings, backups, and views immutable `audit_logs`.
