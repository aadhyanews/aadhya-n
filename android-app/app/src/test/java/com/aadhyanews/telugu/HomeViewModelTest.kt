package com.aadhyanews.telugu

import com.aadhyanews.telugu.data.model.AppLanguage
import com.aadhyanews.telugu.data.model.BookmarkRecord
import com.aadhyanews.telugu.data.model.BrandingConfig
import com.aadhyanews.telugu.data.model.DeepLinkTarget
import com.aadhyanews.telugu.data.model.DefaultCategories
import com.aadhyanews.telugu.data.model.LiveTvChannel
import com.aadhyanews.telugu.data.model.LocationDirectory
import com.aadhyanews.telugu.data.model.LocationLevel
import com.aadhyanews.telugu.data.model.MediaUrlHelper
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.NotificationKey
import com.aadhyanews.telugu.data.model.NotificationPreferences
import com.aadhyanews.telugu.data.model.ReaderUser
import com.aadhyanews.telugu.data.model.ReadingMode
import com.aadhyanews.telugu.data.model.ReferenceLocations
import com.aadhyanews.telugu.data.model.SelectedLocation
import com.aadhyanews.telugu.data.model.TeluguFontSize
import com.aadhyanews.telugu.data.model.VideoNewsItem
import com.aadhyanews.telugu.data.model.VideoSourceType
import com.aadhyanews.telugu.data.model.VideosSubTab
import com.aadhyanews.telugu.data.notifications.DeepLinkParser
import com.aadhyanews.telugu.data.notifications.FcmTopicManager
import com.aadhyanews.telugu.data.notifications.NoOpFcmTopicManager
import com.aadhyanews.telugu.data.repository.AuthRepository
import com.aadhyanews.telugu.data.repository.BookmarkRepository
import com.aadhyanews.telugu.data.repository.InMemoryPreferencesRepository
import com.aadhyanews.telugu.data.repository.NewsLoadResult
import com.aadhyanews.telugu.data.repository.NewsRepository
import com.aadhyanews.telugu.ui.screens.home.HomeUiState
import com.aadhyanews.telugu.ui.screens.home.HomeViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class HomeViewModelTest {

    private val testDispatcher = StandardTestDispatcher()

    private val sampleArticles = listOf(
        NewsArticle(
            id = "a1",
            title = "హైదరాబాద్ మెట్రో విస్తరణ",
            shortDescription = "మెట్రో రెండో దశ పనులు ప్రారంభం.",
            fullDescription = "మెట్రో రెండో దశ పనులు ప్రారంభం.",
            categoryId = "telangana",
            categoryNameTe = "తెలంగాణ",
            locationLabel = "మాదాపూర్, రంగారెడ్డి, తెలంగాణ",
            stateId = "telangana",
            stateName = "తెలంగాణ",
            districtId = "rangareddy",
            districtName = "రంగారెడ్డి",
            constituencyId = "serilingampally",
            constituencyName = "శేరిలింగంపల్లి",
            mandalId = "madhapur",
            mandalName = "మాదాపూర్",
            isBreaking = true,
            isFeatured = true,
            isTrending = true,
            viewCount = 12000L,
            likeCount = 10,
        ),
        NewsArticle(
            id = "a2",
            title = "గోదావరి రబీ సాగునీరు",
            shortDescription = "రైతులకు సకాలంలో నీటి విడుదల.",
            fullDescription = "రైతులకు సకాలంలో నీటి విడుదల.",
            categoryId = "agriculture",
            categoryNameTe = "వ్యవసాయం",
            locationLabel = "తూర్పు గోదావరి, ఆంధ్రప్రదేశ్",
            stateId = "andhra-pradesh",
            stateName = "ఆంధ్రప్రదేశ్",
            districtId = "east-godavari",
            districtName = "తూర్పు గోదావరి",
            isBreaking = false,
            isFeatured = false,
            isTrending = false,
            viewCount = 3000L,
            likeCount = 5,
        ),
    )

    private class FakeNewsRepository(
        private val articles: List<NewsArticle>,
        private val shouldFail: Boolean = false,
        private val videos: List<VideoNewsItem> = emptyList(),
        private val liveChannels: List<LiveTvChannel> = emptyList(),
    ) : NewsRepository {
        override suspend fun loadHomeFeed(limitCount: Long): NewsLoadResult {
            if (shouldFail) error("Network unavailable")
            return NewsLoadResult(
                articles = articles,
                categories = DefaultCategories.ALL,
                isDevSampleData = false,
            )
        }

        override suspend fun loadBranding(): BrandingConfig = BrandingConfig(introTitle = "AADHYA NEWS")

        override suspend fun loadLocations(): LocationDirectory = ReferenceLocations.DEFAULT

        override suspend fun loadArticleById(newsId: String): NewsArticle? =
            articles.firstOrNull { it.id == newsId }

        override suspend fun loadVideos(limitCount: Long): List<VideoNewsItem> =
            videos.take(limitCount.toInt().coerceAtLeast(0))

        override suspend fun loadLiveTv(): List<LiveTvChannel> = liveChannels
    }

    private class FakeBookmarkRepository(
        private val initial: List<BookmarkRecord> = emptyList(),
        var shouldFailWrites: Boolean = false,
    ) : BookmarkRepository {
        val records = initial.toMutableList()

        override suspend fun fetchBookmarks(uid: String): List<BookmarkRecord> = records.toList()

        override suspend fun addBookmark(uid: String, article: NewsArticle): BookmarkRecord {
            if (shouldFailWrites) error("Firestore write failed")
            val record = BookmarkRecord(
                docId = "${uid}_${article.id}",
                newsId = article.id,
                headline = article.title,
                coverImage = article.primaryImageUrl.orEmpty(),
                categoryName = article.categoryNameTe,
                createdAtMs = 1000L,
                isSynced = true,
            )
            records.removeAll { it.newsId == article.id }
            records.add(0, record)
            return record
        }

        override suspend fun removeBookmark(uid: String, newsId: String, knownDocId: String?) {
            if (shouldFailWrites) error("Firestore delete failed")
            records.removeAll { it.newsId == newsId }
        }
    }

    private class FakeAuthRepository(initialUser: ReaderUser? = null) : AuthRepository {
        private val _user = MutableStateFlow(initialUser)
        override val currentUser: StateFlow<ReaderUser?> = _user.asStateFlow()
        override fun isConfigured(): Boolean = true

        override suspend fun signInWithEmailAndPassword(email: String, password: String): Result<ReaderUser> {
            val user = ReaderUser("u1", "Reader", email, emailVerified = true)
            _user.value = user
            return Result.success(user)
        }

        override fun signOut() {
            _user.value = null
        }
    }

    private fun createViewModel(
        articles: List<NewsArticle> = sampleArticles,
        videos: List<VideoNewsItem> = emptyList(),
        liveChannels: List<LiveTvChannel> = emptyList(),
        prefsRepo: InMemoryPreferencesRepository = InMemoryPreferencesRepository(),
        bookmarkRepo: FakeBookmarkRepository = FakeBookmarkRepository(),
        authRepo: FakeAuthRepository = FakeAuthRepository(),
        fcmTopicManager: FcmTopicManager = NoOpFcmTopicManager(),
        autoLoad: Boolean = true,
    ): HomeViewModel = HomeViewModel(
        repository = FakeNewsRepository(articles = articles, videos = videos, liveChannels = liveChannels),
        preferencesRepository = prefsRepo,
        bookmarkRepository = bookmarkRepo,
        authRepository = authRepo,
        fcmTopicManager = fcmTopicManager,
        ioDispatcher = testDispatcher,
        autoLoad = autoLoad,
    )

    @Before
    fun setUp() {
        Dispatchers.setMain(testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun loadInitial_populatesArticlesAndClearsLoading() = runTest(testDispatcher) {
        val vm = createViewModel()
        advanceUntilIdle()

        val state = vm.uiState.value
        assertFalse(state.isLoading)
        assertEquals(2, state.articles.size)
        assertEquals(1, state.breakingArticles.size)
        assertEquals(ReadingMode.SWIPE, state.preferences.readingMode)
        assertTrue(state.preferencesLoaded)
    }

    @Test
    fun setReadingMode_switchesBetweenSwipeAndFeed() = runTest(testDispatcher) {
        val vm = createViewModel(autoLoad = false)
        assertEquals(ReadingMode.SWIPE, vm.uiState.value.preferences.readingMode)

        vm.setReadingMode(ReadingMode.FEED)
        advanceUntilIdle()
        assertEquals(ReadingMode.FEED, vm.uiState.value.preferences.readingMode)
    }

    @Test
    fun toggleLike_updatesFlagAndCount() = runTest(testDispatcher) {
        val vm = createViewModel()
        advanceUntilIdle()

        vm.toggleLike("a1")
        val liked = vm.uiState.value.articles.first { it.id == "a1" }
        assertTrue(liked.isLiked)
        assertEquals(11, liked.likeCount)

        vm.toggleLike("a1")
        val unliked = vm.uiState.value.articles.first { it.id == "a1" }
        assertFalse(unliked.isLiked)
        assertEquals(10, unliked.likeCount)
    }

    @Test
    fun toggleBookmark_updatesSavedCountAndPersistsAcrossRefresh() = runTest(testDispatcher) {
        val vm = createViewModel()
        advanceUntilIdle()

        vm.toggleBookmark("a2")
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.bookmarkedCount)

        vm.refresh()
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.bookmarkedCount)
        assertTrue(vm.uiState.value.articles.first { it.id == "a2" }.isBookmarked)
    }

    @Test
    fun toggleBookmark_syncsToCloudForVerifiedUserAndRollsBackOnError() = runTest(testDispatcher) {
        val bookmarkRepo = FakeBookmarkRepository()
        val authRepo = FakeAuthRepository(
            ReaderUser(uid = "user_1", displayName = "Aadhya Reader", email = "r@example.com", emailVerified = true),
        )
        val vm = createViewModel(bookmarkRepo = bookmarkRepo, authRepo = authRepo)
        advanceUntilIdle()

        vm.toggleBookmark("a1")
        advanceUntilIdle()
        assertEquals(1, bookmarkRepo.records.size)
        assertEquals(1, vm.uiState.value.cloudBookmarks.size)
        assertTrue(vm.uiState.value.articles.first { it.id == "a1" }.isBookmarked)

        bookmarkRepo.shouldFailWrites = true
        vm.toggleBookmark("a2")
        advanceUntilIdle()
        assertFalse(vm.uiState.value.articles.first { it.id == "a2" }.isBookmarked)
        assertEquals(1, vm.uiState.value.cloudBookmarks.size)
    }

    @Test
    fun completeOnboarding_persistsPreferencesAndSetsScope() = runTest(testDispatcher) {
        val prefsRepo = InMemoryPreferencesRepository()
        val vm = createViewModel(prefsRepo = prefsRepo)
        advanceUntilIdle()

        val loc = SelectedLocation(
            stateId = "telangana",
            stateName = "తెలంగాణ",
            districtId = "rangareddy",
            districtName = "రంగారెడ్డి",
        )
        val notifs = NotificationPreferences(breaking = true, local = true, topStories = true, jobsEducation = false)

        vm.completeOnboarding(AppLanguage.ENGLISH, loc, notifs)
        advanceUntilIdle()

        val saved = prefsRepo.preferencesFlow.first()
        assertTrue(saved.onboardingCompleted)
        assertEquals(AppLanguage.ENGLISH, saved.language)
        assertEquals("rangareddy", saved.location.districtId)
        assertEquals(notifs, saved.notifications)
        assertEquals(LocationLevel.DISTRICTS, vm.uiState.value.localScope)
        assertEquals(listOf("a1"), vm.uiState.value.localFilteredArticles.map { it.id })
    }

    @Test
    fun saveLocation_filtersLocalArticlesAndBroadensScope() = runTest(testDispatcher) {
        val vm = createViewModel()
        advanceUntilIdle()

        val apLoc = SelectedLocation(
            stateId = "andhra-pradesh",
            stateName = "ఆంధ్రప్రదేశ్",
            districtId = "east-godavari",
            districtName = "తూర్పు గోదావరి",
        )
        vm.saveLocation(apLoc)
        advanceUntilIdle()
        assertEquals(listOf("a2"), vm.uiState.value.localFilteredArticles.map { it.id })

        vm.setLocalScope(null)
        assertEquals(2, vm.uiState.value.localFilteredArticles.size)
    }

    @Test
    fun categoryAndSearchFilters_narrowFilteredArticles() = runTest(testDispatcher) {
        val vm = createViewModel()
        advanceUntilIdle()

        vm.selectCategory("breaking")
        assertEquals(listOf("a1"), vm.uiState.value.filteredArticles.map { it.id })

        vm.selectCategory("latest")
        vm.toggleSearch()
        vm.updateSearchQuery("గోదావరి")
        assertEquals(listOf("a2"), vm.uiState.value.filteredArticles.map { it.id })

        vm.toggleSearch()
        assertEquals(2, vm.uiState.value.filteredArticles.size)
    }

    @Test
    fun stepFontSize_clampsWithinBounds() = runTest(testDispatcher) {
        val vm = createViewModel(autoLoad = false)
        assertEquals(TeluguFontSize.NORMAL, vm.uiState.value.preferences.fontSize)

        vm.stepFontSize(increase = true)
        assertEquals(TeluguFontSize.LARGE, vm.uiState.value.preferences.fontSize)

        vm.stepFontSize(increase = true)
        assertEquals(TeluguFontSize.LARGE, vm.uiState.value.preferences.fontSize)

        vm.stepFontSize(increase = false)
        vm.stepFontSize(increase = false)
        assertEquals(TeluguFontSize.SMALL, vm.uiState.value.preferences.fontSize)
    }

    @Test
    fun loadInitial_loadsVideosAndLiveTvAndFiltersVideoCategory() = runTest(testDispatcher) {
        val sampleVideos = listOf(
            VideoNewsItem(
                id = "v1",
                title = "హైదరాబాద్ ప్రత్యేక నివేదిక",
                videoUrl = "https://example.com/videos/v1.mp4",
                categoryName = "తెలంగాణ",
                isFeatured = true,
            ),
            VideoNewsItem(
                id = "v2",
                title = "క్రికెట్ ముఖ్యాంశాలు",
                videoUrl = "https://example.com/videos/v2.m3u8",
                categoryName = "క్రీడలు",
            ),
        )
        val sampleLive = listOf(
            LiveTvChannel(
                id = "ltv1",
                channelName = "AADHYA NEWS LIVE",
                streamUrl = "https://example.com/live/master.m3u8",
                streamType = "hls",
                tickerText = "తాజా వార్తలు ప్రత్యక్ష ప్రసారం",
                isLive = true,
                isPrimary = true,
            ),
        )
        val vm = createViewModel(videos = sampleVideos, liveChannels = sampleLive)
        advanceUntilIdle()

        val state = vm.uiState.value
        assertFalse(state.isVideosLoading)
        assertFalse(state.isLiveLoading)
        assertEquals(2, state.videos.size)
        assertEquals(1, state.liveChannels.size)
        assertTrue(state.hasActiveLiveTv)
        assertEquals(listOf(HomeUiState.ALL_VIDEOS_CATEGORY, "తెలంగాణ", "క్రీడలు"), state.videoCategories)

        vm.selectVideoCategory("క్రీడలు")
        assertEquals(listOf("v2"), vm.uiState.value.filteredVideos.map { it.id })

        vm.setVideosSubTab(VideosSubTab.LIVE_TV)
        assertEquals(VideosSubTab.LIVE_TV, vm.uiState.value.videosSubTab)
    }

    @Test
    fun fcmTopicSync_updatesOnNotificationToggleAndDistrictChange() = runTest(testDispatcher) {
        val topicManager = NoOpFcmTopicManager()
        val vm = createViewModel(fcmTopicManager = topicManager, autoLoad = false)
        advanceUntilIdle()

        vm.completeOnboarding(
            language = AppLanguage.TELUGU,
            location = SelectedLocation(
                stateId = "telangana",
                stateName = "తెలంగాణ",
                districtId = "rangareddy",
                districtName = "రంగారెడ్డి",
            ),
            notifications = NotificationPreferences(
                breaking = true,
                local = true,
                topStories = true,
                jobsEducation = false,
            ),
        )
        advanceUntilIdle()

        assertEquals(true, topicManager.lastSynced["all"])
        assertEquals(true, topicManager.lastSynced["videos"])
        assertEquals(true, topicManager.lastSynced["breaking"])
        assertEquals(true, topicManager.lastSynced["telangana"])
        assertEquals(false, topicManager.lastSynced["andhra-pradesh"])
        assertEquals(true, topicManager.lastSynced["district_rangareddy"])

        val countAfterOnboarding = topicManager.syncCount
        vm.setDarkTheme(true)
        advanceUntilIdle()
        assertEquals(countAfterOnboarding, topicManager.syncCount)

        vm.saveLocation(
            SelectedLocation(
                stateId = "telangana",
                stateName = "తెలంగాణ",
                districtId = "hyderabad",
                districtName = "హైదరాబాద్",
            ),
        )
        advanceUntilIdle()
        assertEquals(false, topicManager.lastSynced["district_rangareddy"])
        assertEquals(true, topicManager.lastSynced["district_hyderabad"])

        vm.toggleNotification(NotificationKey.BREAKING)
        advanceUntilIdle()
        assertEquals(false, topicManager.lastSynced["breaking"])
    }

    @Test
    fun mediaUrlHelper_extractsYouTubeIdsAndClassifiesUrls() {
        assertEquals("AbCdEfGhI_1", MediaUrlHelper.extractYouTubeId("https://www.youtube.com/watch?v=AbCdEfGhI_1"))
        assertEquals("AbCdEfGhI_1", MediaUrlHelper.extractYouTubeId("https://youtu.be/AbCdEfGhI_1?t=12"))
        assertEquals("AbCdEfGhI_1", MediaUrlHelper.extractYouTubeId("https://youtube.com/shorts/AbCdEfGhI_1"))
        assertEquals("AbCdEfGhI_1", MediaUrlHelper.extractYouTubeId("https://www.youtube.com/live/AbCdEfGhI_1?si=xyz"))
        assertNull(MediaUrlHelper.extractYouTubeId("https://www.youtube.com/watch?v=short"))
        assertNull(MediaUrlHelper.extractYouTubeId("https://example.com/watch?v=AbCdEfGhI_1"))

        assertEquals(
            VideoSourceType.YOUTUBE,
            MediaUrlHelper.classifyUrl("https://www.youtube.com/watch?v=AbCdEfGhI_1"),
        )
        assertEquals(
            VideoSourceType.HLS,
            MediaUrlHelper.classifyUrl("https://example.com/live/master.m3u8?token=1"),
        )
        assertEquals(
            VideoSourceType.HLS,
            MediaUrlHelper.classifyUrl("https://example.com/live/feed", explicitType = "hls"),
        )
        assertEquals(
            VideoSourceType.DIRECT,
            MediaUrlHelper.classifyUrl("https://example.com/media/clip.mp4"),
        )
    }

    @Test
    fun deepLinkParser_parsesExtrasCustomSchemeAndHttpsUrls() {
        assertEquals(
            DeepLinkTarget.Article("news_42"),
            DeepLinkParser.parseRaw(newsIdExtra = "news_42"),
        )
        assertEquals(
            DeepLinkTarget.LiveTv,
            DeepLinkParser.parseRaw(uriString = "aadhyanews://live"),
        )
        assertEquals(
            DeepLinkTarget.Article("abc_123"),
            DeepLinkParser.parseRaw(uriString = "https://aadhyanews.shop/news/abc_123"),
        )
        assertEquals(
            DeepLinkTarget.Videos,
            DeepLinkParser.parseRaw(uriString = "https://aadhyanews.shop/?tab=videos"),
        )
        assertNull(DeepLinkParser.parseRaw(uriString = "https://example.com/news/abc_123"))
        assertNull(DeepLinkParser.parseRaw(newsIdExtra = "bad/id with spaces"))
    }

    @Test
    fun handleDeepLink_storesAndConsumesTarget() = runTest(testDispatcher) {
        val vm = createViewModel(autoLoad = false)
        assertNull(vm.uiState.value.pendingDeepLink)

        val target = DeepLinkTarget.Article("a1")
        vm.handleDeepLink(target)
        assertEquals(target, vm.uiState.value.pendingDeepLink)

        vm.consumeDeepLink()
        assertNull(vm.uiState.value.pendingDeepLink)
    }
}
