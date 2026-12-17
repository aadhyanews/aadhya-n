package com.aadhyanews.telugu.data.notifications

import android.content.Intent
import com.aadhyanews.telugu.data.model.DeepLinkTarget
import java.net.URI
import java.net.URLDecoder
import java.util.Locale

object DeepLinkParser {
    private val VALID_ID_REGEX = Regex("^[a-zA-Z0-9_-]{1,128}$")

    fun parse(intent: Intent?): DeepLinkTarget? {
        if (intent == null) return null
        val extras = intent.extras
        val newsIdExtra = extras?.getString("targetNewsId")
            ?: extras?.getString("newsId")
            ?: extras?.getString("articleId")
        val openTabExtra = extras?.getString("openTab")
        val typeExtra = extras?.getString("targetType") ?: extras?.getString("type")
        val uriString = intent.dataString
        return parseRaw(
            newsIdExtra = newsIdExtra,
            openTabExtra = openTabExtra,
            typeExtra = typeExtra,
            uriString = uriString,
        )
    }

    /**
     * Pure-JVM entry point for parsing notification extras and deep-link URIs.
     */
    fun parseRaw(
        newsIdExtra: String? = null,
        openTabExtra: String? = null,
        typeExtra: String? = null,
        uriString: String? = null,
    ): DeepLinkTarget? {
        val cleanNews = newsIdExtra?.trim().orEmpty()
        if (cleanNews.isNotEmpty() && VALID_ID_REGEX.matches(cleanNews)) {
            return DeepLinkTarget.Article(cleanNews)
        }

        val tabHint = (openTabExtra ?: typeExtra)?.trim()?.lowercase(Locale.US).orEmpty()
        when (tabHint) {
            "live", "live_tv", "livetv" -> return DeepLinkTarget.LiveTv
            "videos", "video" -> return DeepLinkTarget.Videos
            "local" -> return DeepLinkTarget.Local
        }

        if (!uriString.isNullOrBlank()) {
            val uri = runCatching { URI(uriString.trim()) }.getOrNull() ?: return null
            val scheme = uri.scheme?.lowercase(Locale.US).orEmpty()
            val host = uri.host?.lowercase(Locale.US).orEmpty()
            val segments = uri.rawPath.orEmpty().split('/').filter { it.isNotBlank() }

            if (scheme == "aadhyanews") {
                return when (host) {
                    "live", "live-tv" -> DeepLinkTarget.LiveTv
                    "videos" -> DeepLinkTarget.Videos
                    "local" -> DeepLinkTarget.Local
                    "news" -> segments.firstOrNull()
                        ?.takeIf { VALID_ID_REGEX.matches(it) }
                        ?.let { DeepLinkTarget.Article(it) }
                    else -> null
                }
            }

            if (scheme == "https" && (host == "aadhyanews.shop" || host == "www.aadhyanews.shop")) {
                val queryNews = queryParam(uri.rawQuery, "news") ?: queryParam(uri.rawQuery, "newsId")
                if (!queryNews.isNullOrBlank() && VALID_ID_REGEX.matches(queryNews)) {
                    return DeepLinkTarget.Article(queryNews)
                }
                val queryTab = queryParam(uri.rawQuery, "tab")?.lowercase(Locale.US)
                when (queryTab) {
                    "live", "live_tv" -> return DeepLinkTarget.LiveTv
                    "videos" -> return DeepLinkTarget.Videos
                    "local" -> return DeepLinkTarget.Local
                }
                val first = segments.firstOrNull()?.lowercase(Locale.US).orEmpty()
                return when (first) {
                    "live", "live-tv" -> DeepLinkTarget.LiveTv
                    "videos" -> DeepLinkTarget.Videos
                    "local" -> DeepLinkTarget.Local
                    "news" -> segments.getOrNull(1)
                        ?.takeIf { VALID_ID_REGEX.matches(it) }
                        ?.let { DeepLinkTarget.Article(it) }
                    else -> null
                }
            }
        }
        return null
    }

    private fun queryParam(rawQuery: String?, key: String): String? {
        if (rawQuery.isNullOrBlank()) return null
        for (pair in rawQuery.split('&')) {
            val eqIdx = pair.indexOf('=')
            val k = if (eqIdx >= 0) pair.substring(0, eqIdx) else pair
            if (k == key) {
                val v = if (eqIdx >= 0) pair.substring(eqIdx + 1) else ""
                return runCatching { URLDecoder.decode(v, "UTF-8") }.getOrDefault(v)
            }
        }
        return null
    }
}
