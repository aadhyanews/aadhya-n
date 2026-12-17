package com.aadhyanews.telugu.data.model

import androidx.annotation.DrawableRes
import java.net.URI
import java.net.URLDecoder
import java.util.Locale

enum class VideoSourceType {
    YOUTUBE,
    HLS,
    DIRECT,
}

enum class VideosSubTab {
    VIDEOS,
    LIVE_TV,
}

data class VideoNewsItem(
    val id: String,
    val title: String,
    val description: String = "",
    val videoUrl: String = "",
    val thumbnailUrl: String = "",
    @DrawableRes val localDrawableRes: Int? = null,
    val duration: String = "",
    val categoryName: String = "వీడియో వార్తలు",
    val reporterName: String = "ఆధ్య న్యూస్ డెస్క్",
    val isFeatured: Boolean = false,
    val viewsCount: Long = 0L,
    val publishedLabel: String = "",
    val publishedEpochMs: Long = 0L,
    val isPreviewOnly: Boolean = false,
) {
    val sourceType: VideoSourceType
        get() = MediaUrlHelper.classifyUrl(videoUrl)

    val youtubeId: String?
        get() = MediaUrlHelper.extractYouTubeId(videoUrl)
}

data class LiveTvChannel(
    val id: String,
    val channelName: String,
    val streamUrl: String,
    val streamType: String = "hls",
    val thumbnailUrl: String = "",
    val tickerText: String = "",
    val isLive: Boolean = true,
    val isPrimary: Boolean = false,
    val sortOrder: Long = 999L,
    val updatedEpochMs: Long = 0L,
) {
    val sourceType: VideoSourceType
        get() = MediaUrlHelper.classifyUrl(streamUrl, streamType)

    val youtubeId: String?
        get() = MediaUrlHelper.extractYouTubeId(streamUrl)

    val formatLabel: String
        get() = when {
            youtubeId != null || streamType.equals("youtube", ignoreCase = true) -> "YouTube Live"
            streamType.equals("hls", ignoreCase = true) -> "HLS (.m3u8)"
            streamType.equals("dash", ignoreCase = true) -> "MPEG-DASH"
            else -> "Live Stream"
        }
}

sealed interface DeepLinkTarget {
    data class Article(val newsId: String) : DeepLinkTarget
    data object Videos : DeepLinkTarget
    data object LiveTv : DeepLinkTarget
    data object Local : DeepLinkTarget
}

/**
 * Pure-JVM helpers for classifying stream URLs and extracting validated 11-character
 * YouTube video IDs without scraping raw streams or depending on android.net.Uri.
 */
object MediaUrlHelper {
    private val YOUTUBE_ID_REGEX = Regex("^[a-zA-Z0-9_-]{11}$")
    private val YOUTUBE_HOSTS = setOf(
        "youtube.com",
        "www.youtube.com",
        "m.youtube.com",
        "music.youtube.com",
        "youtu.be",
        "www.youtu.be",
        "youtube-nocookie.com",
        "www.youtube-nocookie.com",
    )

    fun extractYouTubeId(rawUrl: String?): String? {
        val trimmed = rawUrl?.trim().orEmpty()
        if (trimmed.isEmpty()) return null
        val uri = runCatching { URI(trimmed) }.getOrNull() ?: return null
        val host = uri.host?.lowercase(Locale.US) ?: return null
        if (host !in YOUTUBE_HOSTS) return null

        val pathSegments = uri.rawPath.orEmpty()
            .split('/')
            .filter { it.isNotBlank() }

        if (host == "youtu.be" || host == "www.youtu.be") {
            val first = pathSegments.firstOrNull().orEmpty()
            return first.takeIf { YOUTUBE_ID_REGEX.matches(it) }
        }

        val vParam = queryParam(uri.rawQuery, "v")
        if (vParam != null && YOUTUBE_ID_REGEX.matches(vParam)) {
            return vParam
        }

        if (pathSegments.size >= 2) {
            val prefix = pathSegments[0].lowercase(Locale.US)
            if (prefix in setOf("shorts", "live", "embed", "v")) {
                val candidate = pathSegments[1]
                return candidate.takeIf { YOUTUBE_ID_REGEX.matches(it) }
            }
        }
        return null
    }

    fun classifyUrl(rawUrl: String?, explicitType: String? = null): VideoSourceType {
        val url = rawUrl?.trim().orEmpty()
        val hint = explicitType?.trim()?.lowercase(Locale.US).orEmpty()
        if (extractYouTubeId(url) != null || hint == "youtube") return VideoSourceType.YOUTUBE
        if (hint == "hls") return VideoSourceType.HLS
        val lower = url.lowercase(Locale.US)
        val withoutQuery = lower.substringBefore('?')
        if (withoutQuery.endsWith(".m3u8") || lower.contains(".m3u8?")) return VideoSourceType.HLS
        return VideoSourceType.DIRECT
    }

    fun buildYouTubeEmbedUrl(videoId: String, autoplay: Boolean = false, muted: Boolean = true): String {
        val params = buildList {
            add("playsinline=1")
            add("rel=0")
            add("modestbranding=1")
            if (autoplay) add("autoplay=1")
            if (muted) add("mute=1")
        }.joinToString("&")
        return "https://www.youtube-nocookie.com/embed/$videoId?$params"
    }

    fun buildYouTubeWatchUrl(videoId: String): String = "https://www.youtube.com/watch?v=$videoId"

    fun formatCompactViews(count: Long): String {
        if (count <= 0L) return "0"
        if (count >= 1_000_000L) {
            val formatted = String.format(Locale.US, "%.1f", count / 1_000_000.0).removeSuffix(".0")
            return "${formatted}M"
        }
        if (count >= 1_000L) {
            val formatted = String.format(Locale.US, "%.1f", count / 1_000.0).removeSuffix(".0")
            return "${formatted}K"
        }
        return count.toString()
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
