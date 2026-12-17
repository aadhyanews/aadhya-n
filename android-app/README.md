# AADHYA NEWS — Native Android App (Phase 1 + Phase 2 + Phase 3)

Native Android (Kotlin + Jetpack Compose + Material 3 + MVVM) application for **AADHYA NEWS (`ఆధ్య న్యూస్`)**.

- **Package Name**: `com.aadhyanews.telugu`
- **Website**: `https://aadhyanews.shop`
- **Min / Target SDK**: `24` / `35`
- **Architecture**: MVVM + Repository Pattern
- **Backend**: Shared Firebase Firestore, Firebase Auth, and Firebase Cloud Messaging (same project and collections as the AADHYA NEWS Web Admin Dashboard)

> **Build status note**: This project was authored inside a Node.js/Vite web workspace that does **not** include a JDK, Gradle runtime, or Android SDK. The Kotlin/Android sources and unit tests in `android-app/` have **not** been compiled or executed with Gradle yet. Open `android-app/` in Android Studio to sync Gradle, compile, and run tests.

---

## What Is Included

### Phase 1 — Core Reader & Theme
- **Project & Theme**: Gradle Version Catalog (`gradle/libs.versions.toml`), News Red (`#C8102E`), White, Dark Navy (`#0D1B2A`), and Gold (`#D4A017`) Material 3 Light & Dark themes, Telugu font scaling (`చిన్నది`, `సాధారణం`, `పెద్దది`), and adaptive launcher icons generated from the official AADHYA NEWS logo.
- **Splash Screen**: AndroidX `core-splashscreen` entry + animated Compose `SplashScreen` that reads `app_settings/branding` when Firebase is configured (tap to skip).
- **Navigation**: Top bar (drawer, logo, inline search, breaking notifications, plus active `LIVE` shortcut), 5 Telugu bottom tabs (`హోమ్`, `స్థానిక వార్తలు`, `వీడియోలు`, `విభాగాలు`, `ప్రొఫైల్`), and slide-out drawer with quick location switcher, Live TV shortcut, dark mode, font size, and all 18 Telugu categories.
- **Home Screen**: Short News **Swipe Mode (`స్వైప్`)** (`VerticalPager`) and **News Feed Mode (`ఫీడ్`)** (`PullToRefreshBox`, breaking banner, featured carousel, ranked trending, latest feed, Coil caching, Load More pagination), plus full-screen article reader (with inline video playback when `videoUrl` is set), Telugu TTS (`te-IN`), share sheet, and report-incorrect-news dialog.

### Phase 2 — Onboarding, Hyperlocal, DataStore & Cloud Bookmarks
- **5-Step Onboarding Flow (`OnboardingScreen`)**: Welcome screen, language preference (`తెలుగు` / `English`), 5-level cascading location picker, notification preferences (`బ్రేకింగ్`, `స్థానిక`, `ప్రధాన కథనాలు`, `ఉద్యోగాలు & విద్య`), and Firebase Sign-In / Skip as Guest. Can be replayed anytime from the Profile tab.
- **Hierarchical Hyperlocal Local News (`LocalNewsScreen` + `LocationPickerDialog`)**:
  - Live 5-level directory from Firestore (`states`, `districts`, `constituencies`, `mandals`, `villages`) where `isActive == true` (falls back to a built-in Telangana & Andhra Pradesh reference directory only when `states` has no active documents yet or Firebase is unconfigured).
  - Selected-area dark-navy header, `ప్రాంతం మార్చు` modal picker, horizontal scope zoom chips (`అన్నీ` + each chosen level), filtered article feed, and an empty state with a one-tap broaden-to-parent-level button.
- **DataStore Preferences Persistence (`DataStorePreferencesRepository`)**: Persists dark theme, reading mode, Telugu font size, language, `onboardingCompleted`, all 5 location levels, all 4 notification toggles, and local bookmark IDs via `androidx.datastore:datastore-preferences:1.1.1`.
- **Firebase Auth & Cloud-Synced Bookmarks (`FirebaseAuthRepository` + `FirestoreBookmarkRepository`)**:
  - Safely checks `FirebaseApp.getApps(context)` before touching FirebaseAuth so debug builds run cleanly without `google-services.json`.
  - Email/Password sign-in dialog + Guest mode (no fabricated `web_client_id`; add Credential Manager using your `default_web_client_id` once `google-services.json` is attached).
  - Syncs verified-user bookmarks to the Firestore `bookmarks` collection matching deployed `firestore.rules` (`isValidBookmark`, `FieldValue.serverTimestamp()`, `allow update: if false`, skips `dev_*` sample IDs), with optimistic UI updates and rollback on error.
  - Upgraded `ProfileTabScreen` with account card, `నా ప్రాంతం` row, reading & notification toggles, notification permission action, active FCM topic slugs, merged cloud + local bookmarks with tap-to-open (fetching by ID if outside the initial feed) and delete, and Replay Onboarding button.

### Phase 3 — Short-Video News, Live TV & FCM Push Notifications
- **Short-Video News (`VideosLiveScreen` + `MediaVideoPlayer`)**:
  - Vertical full-screen `VerticalPager` reels backed by Firestore `video_news` (`status == "published"`), with Media3 ExoPlayer (`1.5.1`) for direct MP4/WebM and HLS (`.m3u8`) streams and a restricted `youtube-nocookie.com` `WebView` embed + watch-link fallback for YouTube URLs (no raw stream scraping).
  - Active-slide auto-play, play/pause, mute/unmute, toggleable captions/description, category filter chips, featured badge, duration, reporter name, compact view counts, fullscreen modal player, and Android share sheet.
  - Debug-only `DEV SAMPLE` placeholder cards (`isPreviewOnly = true`) render bundled sample drawables only — no fabricated external video URLs — and are disabled in release builds.
- **Live TV (`లైవ్ టీవీ`)**:
  - Backed by Firestore `live_tv` (`isLive == true`), surfaced via the `వీడియోలు` tab toggle, the top-bar `LIVE` chip, and the navigation drawer when a channel is active.
  - Supports HLS (`.m3u8`) and YouTube Live streams, `LIVE` indicator, `LIVE TICKER` strip (`tickerText`), multi-channel switcher, mute/unmute, fullscreen dialog, share, honest broadcast metadata (no fabricated TV schedules), and an offline card when no channel is live.
- **Push Notifications, FCM Topics & Deep Links**:
  - `AadhyaFirebaseMessagingService` handles `onNewToken` and `onMessageReceived`, routing alerts into 4 notification channels (`aadhya_breaking`, `aadhya_live`, `aadhya_local`, `aadhya_general`) with Android 13+ (`API 33+`) `POST_NOTIFICATIONS` runtime permission handling in `MainActivity`.
  - `FcmTopicCatalog` & `FirebaseFcmTopicManager` sync topic subscriptions to match the Admin Desk slugs (`all`, `breaking`, `videos`, `telangana`, `andhra-pradesh`, `top_stories`, `jobs_education`, plus sanitized `district_*`, unsubscribing the previous district on change). Active topic slugs are shown in both `ProfileTabScreen` and `NotificationsDialog`.
  - `DeepLinkParser` routes notification extras (`targetNewsId`, `newsId`, `openTab`, `targetType`), `aadhyanews://` custom links, and `https://aadhyanews.shop/` links (`/news/:id`, `/live`, `/videos`, `/local`, `?news=`, `?tab=`) in `MainActivity` (`launchMode="singleTop"`), consumed once past Splash/Onboarding in `AadhyaNavHost`.
- **Unit Tests**: Expanded `HomeViewModelTest.kt` covering onboarding persistence, hyperlocal location filtering/broadening, cloud bookmark sync + rollback, video/Live TV loading and category filtering, FCM topic sync & district switching, `MediaUrlHelper` parsing, and `DeepLinkParser` / pending deep-link handling using in-memory fakes.

---

## Setup Instructions

### 1. Prerequisites
- **Android Studio** Ladybug (2024.2) or newer
- **JDK 17** (bundled with Android Studio)
- **Android SDK 35**

### 2. Open & Sync
1. Open the `android-app/` folder (not the parent web folder) in Android Studio.
2. Let Android Studio sync Gradle automatically.
   - To generate a local `./gradlew` wrapper script from the terminal (with Gradle 8.9+ installed):
     ```bash
     gradle wrapper --gradle-version 8.9
     ```

### 3. Connect Firebase (Optional for Debug Preview, Required for Live Data, FCM & Release)
No Firebase credentials are committed to this repository.
1. In the Firebase Console, open your existing AADHYA NEWS project (same project as the web admin dashboard).
2. Add an Android app with package name `com.aadhyanews.telugu`.
3. Download `google-services.json` and place it at:
   ```text
   android-app/app/google-services.json
   ```
   `app/build.gradle.kts` automatically applies `com.google.gms.google-services` when that file exists. FCM topic subscriptions and push delivery activate automatically once `google-services.json` is present and the user grants notification permission on Android 13+.
4. Enable **Email/Password** sign-in in Firebase Authentication (and optionally **Google** sign-in if you wire Credential Manager with your `default_web_client_id`). Note that deployed `firestore.rules` require a verified email (`email_verified == true`) to read/write the `bookmarks` collection.
5. Confirm `FIRESTORE_DATABASE_ID` in `app/build.gradle.kts`:
   - Currently set to `ai-studio-715eb59d-8171-4b3f-92bd-326bf80d8461` to match the workspace's deployed Firestore database.
   - Change it to `"(default)"` if your live production Android project uses the default Firestore database.
6. Deploy composite indexes when ready:
   ```bash
   firebase deploy --only firestore:indexes
   ```

---

## Build & Test Commands

```bash
# Run unit tests
./gradlew testDebugUnitTest

# Build debug APK (runs with DEV SAMPLE fallback if google-services.json is absent)
./gradlew assembleDebug

# Build minified release APK (requires google-services.json and your release signing config)
./gradlew assembleRelease

# Build Play Store App Bundle (AAB)
./gradlew bundleRelease
```

Keep release keystore passwords out of source control (use `local.properties` or environment variables).

---

## Shared Firestore Schema Note

`FirestoreCollections.kt` keeps the existing deployed AADHYA NEWS collections (`news`, `news_categories`, `video_news`, `admins`, `users`, `reporters`, `states`, `districts`, `constituencies`, `mandals`, `villages`, `bookmarks`, `notifications`, `advertisements`, `live_tv`, `polls`, `app_settings`, `audit_logs`) so both the live web admin dashboard and deployed `firestore.rules` stay fully compatible.

`FirestoreNewsDataSource.kt` reads **both** field-naming styles defensively (`title`/`headline`, `shortDescription`/`shortSummary`, `fullDescription`/`content`, `imageUrls`/`coverImage`+`galleryImages`, `viewCount`/`viewsCount`).

---

## Planned Next Phases

- **Phase 4**: Polls, branded share-card image export, reporter submission/approval tools, advertisements, and WordPress/offline caching polish.
