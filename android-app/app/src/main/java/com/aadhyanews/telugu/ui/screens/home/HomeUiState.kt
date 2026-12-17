package com.aadhyanews.telugu.ui.screens.home

import com.aadhyanews.telugu.data.model.BookmarkRecord
import com.aadhyanews.telugu.data.model.BrandingConfig
import com.aadhyanews.telugu.data.model.DeepLinkTarget
import com.aadhyanews.telugu.data.model.DefaultCategories
import com.aadhyanews.telugu.data.model.LiveTvChannel
import com.aadhyanews.telugu.data.model.LocationDirectory
import com.aadhyanews.telugu.data.model.LocationLevel
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.NewsCategory
import com.aadhyanews.telugu.data.model.ReaderUser
import com.aadhyanews.telugu.data.model.ReferenceLocations
import com.aadhyanews.telugu.data.model.UserPreferences
import com.aadhyanews.telugu.data.model.VideoNewsItem
import com.aadhyanews.telugu.data.model.VideosSubTab

data class HomeUiState(
    val isLoading: Boolean = true,
    val isRefreshing: Boolean = false,
    val isLoadingMore: Boolean = false,
    val hasMore: Boolean = false,
    val articles: List<NewsArticle> = emptyList(),
    val categories: List<NewsCategory> = DefaultCategories.ALL,
    val selectedCategoryId: String = "latest",
    val searchQuery: String = "",
    val isSearchOpen: Boolean = false,
    val preferences: UserPreferences = UserPreferences(),
    val preferencesLoaded: Boolean = false,
    val branding: BrandingConfig = BrandingConfig(),
    val isDevSampleData: Boolean = false,
    val noticeMessage: String? = null,
    val errorMessage: String? = null,
    val speakingArticleId: String? = null,
    val selectedArticle: NewsArticle? = null,
    val reportingArticle: NewsArticle? = null,
    val reportedArticleIds: Set<String> = emptySet(),
    val isNotificationsOpen: Boolean = false,
    val locationDirectory: LocationDirectory = ReferenceLocations.DEFAULT,
    val isLocationsLoading: Boolean = false,
    val isLocationPickerOpen: Boolean = false,
    val localScope: LocationLevel? = null,
    val currentUser: ReaderUser? = null,
    val isAuthConfigured: Boolean = false,
    val cloudBookmarks: List<BookmarkRecord> = emptyList(),
    val isBookmarksSyncing: Boolean = false,
    val isSigningIn: Boolean = false,
    val authMessage: String? = null,
    val isSignInDialogOpen: Boolean = false,
    val replayingOnboarding: Boolean = false,
    val videos: List<VideoNewsItem> = emptyList(),
    val isVideosLoading: Boolean = false,
    val selectedVideoCategory: String = ALL_VIDEOS_CATEGORY,
    val liveChannels: List<LiveTvChannel> = emptyList(),
    val isLiveLoading: Boolean = false,
    val videosSubTab: VideosSubTab = VideosSubTab.VIDEOS,
    val pendingDeepLink: DeepLinkTarget? = null,
    val snackbarMessage: String? = null,
) {
    val filteredArticles: List<NewsArticle>
        get() {
            val query = searchQuery.trim()
            return articles.filter { article ->
                val matchesCategory = when (selectedCategoryId) {
                    "latest", "" -> true
                    "breaking" -> article.isBreaking
                    "video-news" -> !article.videoUrl.isNullOrBlank() || article.categoryId == "video-news"
                    else -> article.categoryId.equals(selectedCategoryId, ignoreCase = true) ||
                        article.categoryNameTe.equals(selectedCategoryLabel(), ignoreCase = true)
                }
                val matchesQuery = if (query.isEmpty()) {
                    true
                } else {
                    article.title.contains(query, ignoreCase = true) ||
                        article.shortDescription.contains(query, ignoreCase = true) ||
                        article.locationLabel.contains(query, ignoreCase = true) ||
                        article.categoryNameTe.contains(query, ignoreCase = true) ||
                        article.reporterName.contains(query, ignoreCase = true)
                }
                matchesCategory && matchesQuery
            }
        }

    val localFilteredArticles: List<NewsArticle>
        get() = articles.filter { it.matchesLocation(preferences.location, localScope) }

    val breakingArticles: List<NewsArticle>
        get() = articles.filter { it.isBreaking }

    val featuredArticles: List<NewsArticle>
        get() = filteredArticles.filter { it.isFeatured }.ifEmpty { filteredArticles.take(3) }

    val trendingArticles: List<NewsArticle>
        get() = filteredArticles
            .filter { it.isTrending }
            .sortedByDescending { it.viewCount }
            .take(5)

    val bookmarkedArticles: List<NewsArticle>
        get() = articles.filter { it.isBookmarked }

    val savedBookmarks: List<BookmarkRecord>
        get() {
            val merged = LinkedHashMap<String, BookmarkRecord>()
            cloudBookmarks.forEach { record ->
                if (record.newsId.isNotBlank()) {
                    merged[record.newsId] = record.copy(isSynced = true)
                }
            }
            articles.filter { it.isBookmarked }.forEach { article ->
                if (!merged.containsKey(article.id)) {
                    merged[article.id] = BookmarkRecord(
                        docId = "local_${article.id}",
                        newsId = article.id,
                        headline = article.title,
                        coverImage = article.primaryImageUrl.orEmpty(),
                        categoryName = article.categoryNameTe,
                        createdAtMs = article.publishedEpochMs,
                        isSynced = false,
                    )
                }
            }
            return merged.values.toList()
        }

    val bookmarkedCount: Int
        get() = savedBookmarks.size

    val videoCategories: List<String>
        get() = buildList {
            add(ALL_VIDEOS_CATEGORY)
            videos.map { it.categoryName.trim() }
                .filter { it.isNotEmpty() }
                .distinct()
                .forEach { add(it) }
        }

    val filteredVideos: List<VideoNewsItem>
        get() = if (selectedVideoCategory == ALL_VIDEOS_CATEGORY) {
            videos
        } else {
            videos.filter { it.categoryName.trim() == selectedVideoCategory }
        }

    val hasActiveLiveTv: Boolean
        get() = liveChannels.isNotEmpty()

    fun selectedCategoryLabel(): String =
        categories.firstOrNull { it.id == selectedCategoryId }?.nameTe ?: "తాజా వార్తలు"

    companion object {
        const val ALL_VIDEOS_CATEGORY = "అన్నీ"
    }
}
