package com.aadhyanews.telugu.data.remote

/**
 * Single source of truth for Firestore collection names shared with the AADHYA NEWS
 * web admin dashboard (`src/config/schema.ts` and `firestore.rules`).
 *
 * Note: Update `NEWS_CATEGORIES`, `VIDEO_NEWS`, or add `POLL_VOTES` / `NEWS_SUBMISSIONS`
 * here if your production Firebase database uses alternate names, keeping `firestore.rules`
 * synchronized.
 */
object FirestoreCollections {
    const val USERS = "users"
    const val ADMINS = "admins"
    const val REPORTERS = "reporters"
    const val NEWS = "news"
    const val NEWS_CATEGORIES = "news_categories"
    const val STATES = "states"
    const val DISTRICTS = "districts"
    const val CONSTITUENCIES = "constituencies"
    const val MANDALS = "mandals"
    const val VILLAGES = "villages"
    const val BOOKMARKS = "bookmarks"
    const val NOTIFICATIONS = "notifications"
    const val ADVERTISEMENTS = "advertisements"
    const val VIDEO_NEWS = "video_news"
    const val LIVE_TV = "live_tv"
    const val POLLS = "polls"
    const val APP_SETTINGS = "app_settings"
    const val AUDIT_LOGS = "audit_logs"

    const val DOC_BRANDING = "branding"
    const val DOC_GENERAL = "general"
}
