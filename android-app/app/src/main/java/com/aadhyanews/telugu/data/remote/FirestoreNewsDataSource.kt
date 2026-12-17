package com.aadhyanews.telugu.data.remote

import android.content.Context
import com.aadhyanews.telugu.BuildConfig
import com.aadhyanews.telugu.data.model.BrandingConfig
import com.aadhyanews.telugu.data.model.LiveTvChannel
import com.aadhyanews.telugu.data.model.LocationDirectory
import com.aadhyanews.telugu.data.model.LocationLevel
import com.aadhyanews.telugu.data.model.LocationNode
import com.aadhyanews.telugu.data.model.MediaUrlHelper
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.NewsCategory
import com.aadhyanews.telugu.data.model.ReferenceLocations
import com.aadhyanews.telugu.data.model.VideoNewsItem
import com.google.firebase.FirebaseApp
import com.google.firebase.Timestamp
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.tasks.await
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class FirestoreNewsDataSource(private val context: Context) {

    fun isConfigured(): Boolean = FirebaseApp.getApps(context).isNotEmpty()

    fun firestoreOrNull(): FirebaseFirestore? {
        if (!isConfigured()) return null
        val app = FirebaseApp.getInstance()
        val dbId = BuildConfig.FIRESTORE_DATABASE_ID.trim()
        return if (dbId.isNotEmpty() && dbId != "(default)") {
            FirebaseFirestore.getInstance(app, dbId)
        } else {
            FirebaseFirestore.getInstance(app)
        }
    }

    suspend fun fetchPublishedNews(limitCount: Long = 30L): List<NewsArticle> {
        val db = firestoreOrNull() ?: return emptyList()
        val snapshot = db.collection(FirestoreCollections.NEWS)
            .whereEqualTo("status", "published")
            .limit(limitCount)
            .get()
            .await()

        return snapshot.documents
            .mapNotNull { it.toNewsArticle() }
            .sortedByDescending { it.publishedEpochMs }
    }

    suspend fun fetchArticleById(newsId: String): NewsArticle? {
        val cleanId = newsId.trim()
        if (cleanId.isEmpty() || cleanId.startsWith("dev_")) return null
        val db = firestoreOrNull() ?: return null
        val doc = db.collection(FirestoreCollections.NEWS)
            .document(cleanId)
            .get()
            .await()
        if (!doc.exists()) return null
        val status = doc.getString("status")
        if (status != null && status != "published") return null
        return doc.toNewsArticle()
    }

    suspend fun fetchPublishedVideos(limitCount: Long = 40L): List<VideoNewsItem> {
        val db = firestoreOrNull() ?: return emptyList()
        val snapshot = db.collection(FirestoreCollections.VIDEO_NEWS)
            .whereEqualTo("status", "published")
            .limit(limitCount)
            .get()
            .await()

        return snapshot.documents
            .mapNotNull { it.toVideoNewsItem() }
            .sortedWith(
                compareByDescending<VideoNewsItem> { it.isFeatured }
                    .thenByDescending { it.publishedEpochMs },
            )
    }

    suspend fun fetchLiveTvChannels(): List<LiveTvChannel> {
        val db = firestoreOrNull() ?: return emptyList()
        val snapshot = db.collection(FirestoreCollections.LIVE_TV)
            .whereEqualTo("isLive", true)
            .limit(20L)
            .get()
            .await()

        return snapshot.documents
            .mapNotNull { it.toLiveTvChannel() }
            .sortedWith(
                compareByDescending<LiveTvChannel> { it.isPrimary }
                    .thenBy { it.sortOrder }
                    .thenByDescending { it.updatedEpochMs },
            )
    }

    suspend fun fetchActiveCategories(): List<NewsCategory> {
        val db = firestoreOrNull() ?: return emptyList()
        val snapshot = db.collection(FirestoreCollections.NEWS_CATEGORIES)
            .whereEqualTo("isActive", true)
            .limit(50)
            .get()
            .await()

        return snapshot.documents
            .sortedBy { it.getLong("sortOrder") ?: 999L }
            .mapNotNull { doc ->
                val nameTe = doc.getString("nameTe")?.trim().orEmpty()
                val nameEn = doc.getString("nameEn")?.trim().orEmpty()
                if (nameTe.isEmpty() && nameEn.isEmpty()) return@mapNotNull null
                NewsCategory(
                    id = doc.getString("slug")?.ifBlank { doc.id } ?: doc.id,
                    nameTe = nameTe.ifBlank { nameEn },
                    nameEn = nameEn.ifBlank { nameTe },
                )
            }
    }

    suspend fun fetchLocationDirectory(): LocationDirectory = coroutineScope {
        val db = firestoreOrNull() ?: return@coroutineScope ReferenceLocations.DEFAULT
        try {
            val statesDeferred = async { fetchLevelNodes(db, LocationLevel.STATES, 60L) }
            val districtsDeferred = async { fetchLevelNodes(db, LocationLevel.DISTRICTS, 250L) }
            val constituenciesDeferred = async { fetchLevelNodes(db, LocationLevel.CONSTITUENCIES, 450L) }
            val mandalsDeferred = async { fetchLevelNodes(db, LocationLevel.MANDALS, 600L) }
            val villagesDeferred = async { fetchLevelNodes(db, LocationLevel.VILLAGES, 600L) }

            val states = statesDeferred.await()
            if (states.isEmpty()) {
                return@coroutineScope ReferenceLocations.DEFAULT
            }

            LocationDirectory(
                states = states,
                districts = districtsDeferred.await(),
                constituencies = constituenciesDeferred.await(),
                mandals = mandalsDeferred.await(),
                villages = villagesDeferred.await(),
                isReferenceFallback = false,
            )
        } catch (ce: CancellationException) {
            throw ce
        } catch (_: Exception) {
            ReferenceLocations.DEFAULT
        }
    }

    private suspend fun fetchLevelNodes(
        db: FirebaseFirestore,
        level: LocationLevel,
        limitCount: Long,
    ): List<LocationNode> {
        val snapshot = db.collection(level.collection)
            .whereEqualTo("isActive", true)
            .limit(limitCount)
            .get()
            .await()

        return snapshot.documents
            .mapNotNull { doc ->
                val nameEn = doc.getString("nameEn")?.trim().orEmpty()
                val nameTe = doc.getString("nameTe")?.trim().orEmpty()
                if (nameEn.isEmpty() && nameTe.isEmpty()) return@mapNotNull null
                LocationNode(
                    id = doc.id,
                    level = level,
                    nameEn = nameEn.ifBlank { nameTe },
                    nameTe = nameTe.ifBlank { nameEn },
                    parentId = doc.getString("parentId")?.trim().orEmpty(),
                    stateId = doc.getString("stateId")?.trim().orEmpty(),
                    districtId = doc.getString("districtId")?.trim().orEmpty(),
                    constituencyId = doc.getString("constituencyId")?.trim().orEmpty(),
                    mandalId = doc.getString("mandalId")?.trim().orEmpty(),
                )
            }
            .sortedBy { it.nameEn.lowercase(Locale.US) }
    }

    suspend fun fetchBranding(): BrandingConfig? {
        val db = firestoreOrNull() ?: return null
        val doc = db.collection(FirestoreCollections.APP_SETTINGS)
            .document(FirestoreCollections.DOC_BRANDING)
            .get()
            .await()
        if (!doc.exists()) return null
        return BrandingConfig(
            logoUrl = doc.getString("logoUrl").orEmpty(),
            introEnabled = doc.getBoolean("introEnabled") ?: true,
            introTitle = doc.getString("introTitle")?.ifBlank { "AADHYA NEWS" } ?: "AADHYA NEWS",
            introSubtitle = doc.getString("introSubtitle") ?: "ఆధ్య న్యూస్ · నిజం నిక్కచ్చిగా",
            introDurationMs = (doc.getLong("introDurationMs") ?: 2200L).coerceIn(800L, 5000L),
            introTheme = doc.getString("introTheme") ?: "black",
        )
    }

    /**
     * Reads both the web admin field names (`headline`, `shortSummary`, `content`,
     * `coverImage`, `galleryImages`, `viewsCount`) and the Android schema field names
     * (`title`, `shortDescription`, `fullDescription`, `imageUrls`, `viewCount`, `source`).
     */
    private fun DocumentSnapshot.toNewsArticle(): NewsArticle? {
        val title = (getString("title") ?: getString("headline"))?.trim().orEmpty()
        if (title.isEmpty()) return null

        val shortRaw = getString("shortDescription") ?: getString("shortSummary") ?: ""
        val fullRaw = getString("fullDescription") ?: getString("content") ?: shortRaw

        val imageUrls = buildList {
            val listField = get("imageUrls") as? List<*> ?: get("galleryImages") as? List<*>
            listField?.filterIsInstance<String>()
                ?.map { it.trim() }
                ?.filter { it.startsWith("https://") || it.startsWith("http://") }
                ?.forEach { add(it) }
            val cover = getString("coverImage")?.trim()
            if (!cover.isNullOrEmpty() &&
                (cover.startsWith("https://") || cover.startsWith("http://")) &&
                cover !in this
            ) {
                add(0, cover)
            }
        }

        val epochMs = extractEpochMs(get("publishedAt"))
            ?: extractEpochMs(get("updatedAt"))
            ?: extractEpochMs(get("createdAt"))
            ?: System.currentTimeMillis()

        val stateName = getString("stateName")?.trim().orEmpty()
        val districtName = getString("districtName")?.trim().orEmpty()
        val constituencyName = getString("constituencyName")?.trim().orEmpty()
        val mandalName = getString("mandalName")?.trim().orEmpty()
        val villageName = getString("villageName")?.trim().orEmpty()

        val locationParts = listOf(villageName, mandalName, districtName, stateName)
            .filter { it.isNotEmpty() }
            .take(3)

        return NewsArticle(
            id = id,
            title = title,
            shortDescription = stripHtml(shortRaw).ifBlank { stripHtml(fullRaw).take(260) },
            fullDescription = stripHtml(fullRaw),
            categoryId = getString("categoryId") ?: "latest",
            categoryNameTe = getString("categoryName")?.ifBlank { "తాజా వార్తలు" } ?: "తాజా వార్తలు",
            locationLabel = locationParts.joinToString(", ").ifBlank { "తెలంగాణ" },
            stateId = getString("stateId")?.trim().orEmpty(),
            stateName = stateName,
            districtId = getString("districtId")?.trim().orEmpty(),
            districtName = districtName,
            constituencyId = getString("constituencyId")?.trim().orEmpty(),
            constituencyName = constituencyName,
            mandalId = getString("mandalId")?.trim().orEmpty(),
            mandalName = mandalName,
            villageId = getString("villageId")?.trim().orEmpty(),
            villageName = villageName,
            imageUrls = imageUrls,
            videoUrl = getString("videoUrl")?.takeIf { it.isNotBlank() },
            reporterId = getString("reporterId").orEmpty(),
            reporterName = getString("reporterName")?.ifBlank { "ఆధ్య న్యూస్ డెస్క్" } ?: "ఆధ్య న్యూస్ డెస్క్",
            reporterPhotoUrl = getString("reporterPhotoUrl")?.takeIf { it.isNotBlank() },
            source = getString("source")?.ifBlank { "AADHYA NEWS" } ?: "AADHYA NEWS",
            publishedLabel = formatRelativeOrDate(epochMs),
            publishedEpochMs = epochMs,
            isBreaking = getBoolean("isBreaking") ?: false,
            isFeatured = getBoolean("isFeatured") ?: false,
            isTrending = (getLong("viewCount") ?: getLong("viewsCount") ?: 0L) >= 5000L,
            isSponsored = getBoolean("isSponsored") ?: false,
            viewCount = getLong("viewCount") ?: getLong("viewsCount") ?: 0L,
            likeCount = (getLong("likeCount") ?: 0L).toInt(),
        )
    }

    private fun DocumentSnapshot.toVideoNewsItem(): VideoNewsItem? {
        val title = getString("title")?.trim().orEmpty()
        val videoUrl = resolveMediaUrl(getString("videoUrl")) ?: return null
        if (title.isEmpty()) return null

        val epochMs = extractEpochMs(get("updatedAt"))
            ?: extractEpochMs(get("createdAt"))
            ?: System.currentTimeMillis()
        val ytId = MediaUrlHelper.extractYouTubeId(videoUrl)
        val thumb = resolveMediaUrl(getString("thumbnailUrl"))
            ?: ytId?.let { "https://i.ytimg.com/vi/$it/hqdefault.jpg" }
            ?: ""

        return VideoNewsItem(
            id = id,
            title = title,
            description = getString("description")?.trim().orEmpty(),
            videoUrl = videoUrl,
            thumbnailUrl = thumb,
            duration = getString("duration")?.trim().orEmpty(),
            categoryName = getString("categoryName")?.trim()?.ifBlank { "వీడియో వార్తలు" } ?: "వీడియో వార్తలు",
            reporterName = getString("reporterName")?.trim()?.ifBlank { "ఆధ్య న్యూస్ డెస్క్" } ?: "ఆధ్య న్యూస్ డెస్క్",
            isFeatured = getBoolean("isFeatured") ?: false,
            viewsCount = (getLong("viewsCount") ?: getLong("viewCount") ?: 0L).coerceAtLeast(0L),
            publishedLabel = formatRelativeOrDate(epochMs),
            publishedEpochMs = epochMs,
        )
    }

    private fun DocumentSnapshot.toLiveTvChannel(): LiveTvChannel? {
        val channelName = getString("channelName")?.trim().orEmpty()
        val streamUrl = resolveMediaUrl(getString("streamUrl")) ?: return null
        if (channelName.isEmpty()) return null

        val rawType = getString("streamType")?.trim()?.lowercase(Locale.US).orEmpty().ifBlank { "hls" }
        val ytId = MediaUrlHelper.extractYouTubeId(streamUrl)
        val thumb = resolveMediaUrl(getString("thumbnailUrl"))
            ?: ytId?.let { "https://i.ytimg.com/vi/$it/hqdefault.jpg" }
            ?: ""
        val epochMs = extractEpochMs(get("updatedAt"))
            ?: extractEpochMs(get("createdAt"))
            ?: System.currentTimeMillis()

        return LiveTvChannel(
            id = id,
            channelName = channelName,
            streamUrl = streamUrl,
            streamType = if (ytId != null) "youtube" else rawType,
            thumbnailUrl = thumb,
            tickerText = getString("tickerText")?.trim().orEmpty(),
            isLive = getBoolean("isLive") ?: true,
            isPrimary = getBoolean("isPrimary") ?: false,
            sortOrder = getLong("sortOrder") ?: 999L,
            updatedEpochMs = epochMs,
        )
    }

    private fun resolveMediaUrl(raw: String?): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return null
        if (trimmed.startsWith("https://")) return trimmed
        if (trimmed.startsWith("/uploads/")) {
            val base = BuildConfig.WEBSITE_URL.trimEnd('/')
            if (base.startsWith("https://")) return "$base$trimmed"
        }
        return null
    }

    private fun extractEpochMs(raw: Any?): Long? = when (raw) {
        is Timestamp -> raw.toDate().time
        is Date -> raw.time
        is Number -> raw.toLong()
        is String -> runCatching {
            SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US).parse(raw.take(19))?.time
        }.getOrNull()
        else -> null
    }

    private fun stripHtml(input: String): String =
        input
            .replace(Regex("<br\\s*/?>", RegexOption.IGNORE_CASE), "\n")
            .replace(Regex("</p>", RegexOption.IGNORE_CASE), "\n\n")
            .replace(Regex("<[^>]+>"), " ")
            .replace("&nbsp;", " ")
            .replace("&amp;", "&")
            .replace("&quot;", "\"")
            .replace(Regex("[ \\t]+"), " ")
            .replace(Regex("\\n{3,}"), "\n\n")
            .trim()

    private fun formatRelativeOrDate(epochMs: Long): String {
        val diffMin = ((System.currentTimeMillis() - epochMs) / 60_000L).coerceAtLeast(0L)
        return when {
            diffMin < 2L -> "ఇప్పుడే"
            diffMin < 60L -> "$diffMin ని. క్రితం"
            diffMin < 1440L -> "${diffMin / 60} గం. క్రితం"
            else -> SimpleDateFormat("dd MMM, hh:mm a", Locale("te", "IN")).format(Date(epochMs))
        }
    }
}
