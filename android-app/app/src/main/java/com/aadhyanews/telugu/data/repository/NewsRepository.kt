package com.aadhyanews.telugu.data.repository

import com.aadhyanews.telugu.R
import com.aadhyanews.telugu.data.local.DevSampleNews
import com.aadhyanews.telugu.data.model.BrandingConfig
import com.aadhyanews.telugu.data.model.DefaultCategories
import com.aadhyanews.telugu.data.model.LiveTvChannel
import com.aadhyanews.telugu.data.model.LocationDirectory
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.NewsCategory
import com.aadhyanews.telugu.data.model.ReferenceLocations
import com.aadhyanews.telugu.data.model.VideoNewsItem
import com.aadhyanews.telugu.data.remote.FirestoreNewsDataSource

data class NewsLoadResult(
    val articles: List<NewsArticle>,
    val categories: List<NewsCategory>,
    val isDevSampleData: Boolean,
    val noticeMessage: String? = null,
)

interface NewsRepository {
    suspend fun loadHomeFeed(limitCount: Long = 30L): NewsLoadResult
    suspend fun loadBranding(): BrandingConfig
    suspend fun loadLocations(): LocationDirectory = ReferenceLocations.DEFAULT
    suspend fun loadArticleById(newsId: String): NewsArticle? = null
    suspend fun loadVideos(limitCount: Long = 40L): List<VideoNewsItem> = emptyList()
    suspend fun loadLiveTv(): List<LiveTvChannel> = emptyList()
}

class DefaultNewsRepository(
    private val remoteDataSource: FirestoreNewsDataSource,
    private val allowDevSampleFallback: Boolean,
) : NewsRepository {

    override suspend fun loadHomeFeed(limitCount: Long): NewsLoadResult {
        if (!remoteDataSource.isConfigured()) {
            return if (allowDevSampleFallback) {
                NewsLoadResult(
                    articles = DevSampleNews.sampleArticles(),
                    categories = DefaultCategories.ALL,
                    isDevSampleData = true,
                    noticeMessage = "DEV SAMPLE — Add app/google-services.json to load live Firebase news.",
                )
            } else {
                NewsLoadResult(
                    articles = emptyList(),
                    categories = DefaultCategories.ALL,
                    isDevSampleData = false,
                    noticeMessage = "Firebase configuration missing. Contact AADHYA NEWS support.",
                )
            }
        }

        val remoteArticles = remoteDataSource.fetchPublishedNews(limitCount)
        val remoteCategories = runCatching { remoteDataSource.fetchActiveCategories() }
            .getOrDefault(emptyList())
            .ifEmpty { DefaultCategories.ALL }

        if (remoteArticles.isEmpty() && allowDevSampleFallback) {
            return NewsLoadResult(
                articles = DevSampleNews.sampleArticles(),
                categories = remoteCategories,
                isDevSampleData = true,
                noticeMessage = "DEV SAMPLE — No published articles found in Firestore yet.",
            )
        }

        return NewsLoadResult(
            articles = remoteArticles,
            categories = mergeCategoriesWithDefaults(remoteCategories),
            isDevSampleData = false,
        )
    }

    override suspend fun loadBranding(): BrandingConfig {
        return runCatching { remoteDataSource.fetchBranding() }.getOrNull() ?: BrandingConfig()
    }

    override suspend fun loadLocations(): LocationDirectory {
        return runCatching { remoteDataSource.fetchLocationDirectory() }
            .getOrDefault(ReferenceLocations.DEFAULT)
    }

    override suspend fun loadArticleById(newsId: String): NewsArticle? {
        return runCatching { remoteDataSource.fetchArticleById(newsId) }.getOrNull()
    }

    override suspend fun loadVideos(limitCount: Long): List<VideoNewsItem> {
        if (!remoteDataSource.isConfigured()) {
            return if (allowDevSampleFallback) devSampleVideos() else emptyList()
        }
        val remote = runCatching { remoteDataSource.fetchPublishedVideos(limitCount) }
            .getOrDefault(emptyList())
        if (remote.isEmpty() && allowDevSampleFallback) {
            return devSampleVideos()
        }
        return remote
    }

    override suspend fun loadLiveTv(): List<LiveTvChannel> {
        if (!remoteDataSource.isConfigured()) return emptyList()
        return runCatching { remoteDataSource.fetchLiveTvChannels() }
            .getOrDefault(emptyList())
    }

    /**
     * Debug-only preview cards shown strictly when Firestore `video_news` is empty
     * in debug builds. Contains no fabricated external video URLs (`isPreviewOnly = true`).
     */
    private fun devSampleVideos(): List<VideoNewsItem> {
        val now = System.currentTimeMillis()
        return listOf(
            VideoNewsItem(
                id = "dev_vid_hyderabad",
                title = "హైదరాబాద్ మెట్రో రెండో దశ: కీలక కారిడార్ల గ్రౌండ్ రిపోర్ట్",
                description = "ఐటీ కారిడార్ నుంచి శంషాబాద్ విమానాశ్రయం వరకు కొత్త మెట్రో మార్గాలపై ఆధ్య న్యూస్ ప్రత్యేక కథనం.",
                localDrawableRes = R.drawable.sample_hyderabad,
                duration = "01:05",
                categoryName = "తెలంగాణ",
                reporterName = "రవి కుమార్ రెడ్డి",
                isFeatured = true,
                viewsCount = 12400L,
                publishedLabel = "25 ని. క్రితం",
                publishedEpochMs = now - 25 * 60_000L,
                isPreviewOnly = true,
            ),
            VideoNewsItem(
                id = "dev_vid_agriculture",
                title = "గోదావరి డెల్టాలో రబీ సాగునీటి విడుదలపై రైతుల స్పందన",
                description = "తూర్పు గోదావరి జిల్లా కాలువలకు నీటి విడుదల ప్రారంభం — పొలాల నుంచి ప్రత్యక్ష వివరాలు.",
                localDrawableRes = R.drawable.sample_agriculture,
                duration = "00:54",
                categoryName = "వ్యవసాయం",
                reporterName = "లక్ష్మీ ప్రసన్న",
                isFeatured = false,
                viewsCount = 7850L,
                publishedLabel = "1 గం. క్రితం",
                publishedEpochMs = now - 60 * 60_000L,
                isPreviewOnly = true,
            ),
            VideoNewsItem(
                id = "dev_vid_tech",
                title = "మొబైల్ జర్నలిజం & ఫ్యాక్ట్ చెకింగ్‌పై యువ రిపోర్టర్లకు శిక్షణ",
                description = "తెలుగు డిజిటల్ వార్తా వేదికల్లో వేగం, ఖచ్చితత్వంపై హైదరాబాద్ వర్క్‌షాప్ ముఖ్యాంశాలు.",
                localDrawableRes = R.drawable.sample_tech,
                duration = "01:18",
                categoryName = "టెక్నాలజీ",
                reporterName = "సురేష్ బాబు",
                isFeatured = false,
                viewsCount = 4120L,
                publishedLabel = "3 గం. క్రితం",
                publishedEpochMs = now - 180 * 60_000L,
                isPreviewOnly = true,
            ),
        )
    }

    private fun mergeCategoriesWithDefaults(remote: List<NewsCategory>): List<NewsCategory> {
        val hasLatest = remote.any { it.id == "latest" }
        val hasBreaking = remote.any { it.id == "breaking" }
        return buildList {
            if (!hasLatest) add(NewsCategory("latest", "తాజా వార్తలు", "Latest News"))
            if (!hasBreaking) add(NewsCategory("breaking", "బ్రేకింగ్ న్యూస్", "Breaking News"))
            addAll(remote)
        }
    }
}
