package com.aadhyanews.telugu.ui.screens.home

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.aadhyanews.telugu.data.model.AppLanguage
import com.aadhyanews.telugu.data.model.BookmarkRecord
import com.aadhyanews.telugu.data.model.DeepLinkTarget
import com.aadhyanews.telugu.data.model.LocationLevel
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.NotificationKey
import com.aadhyanews.telugu.data.model.NotificationPreferences
import com.aadhyanews.telugu.data.model.ReadingMode
import com.aadhyanews.telugu.data.model.SelectedLocation
import com.aadhyanews.telugu.data.model.TeluguFontSize
import com.aadhyanews.telugu.data.model.UserPreferences
import com.aadhyanews.telugu.data.model.VideosSubTab
import com.aadhyanews.telugu.data.notifications.FcmTopicManager
import com.aadhyanews.telugu.data.notifications.NoOpFcmTopicManager
import com.aadhyanews.telugu.data.repository.AuthRepository
import com.aadhyanews.telugu.data.repository.BookmarkIdHelper
import com.aadhyanews.telugu.data.repository.BookmarkRepository
import com.aadhyanews.telugu.data.repository.GuestOnlyAuthRepository
import com.aadhyanews.telugu.data.repository.InMemoryPreferencesRepository
import com.aadhyanews.telugu.data.repository.NewsRepository
import com.aadhyanews.telugu.data.repository.NoOpBookmarkRepository
import com.aadhyanews.telugu.data.repository.PreferencesRepository
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class HomeViewModel(
    private val repository: NewsRepository,
    private val preferencesRepository: PreferencesRepository = InMemoryPreferencesRepository(),
    private val bookmarkRepository: BookmarkRepository = NoOpBookmarkRepository(),
    private val authRepository: AuthRepository = GuestOnlyAuthRepository(),
    private val fcmTopicManager: FcmTopicManager = NoOpFcmTopicManager(),
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    autoLoad: Boolean = true,
) : ViewModel() {

    private val _uiState = MutableStateFlow(
        HomeUiState(
            currentUser = authRepository.currentUser.value,
            isAuthConfigured = authRepository.isConfigured(),
        ),
    )
    val uiState: StateFlow<HomeUiState> = _uiState.asStateFlow()

    private val likedIds = mutableSetOf<String>()
    private val localBookmarkIds = mutableSetOf<String>()
    private val cloudBookmarkIds = mutableSetOf<String>()
    private var currentLimit: Long = INITIAL_PAGE_SIZE
    private var hasInitializedScope = false
    private var lastSyncedTopicKey: String? = null

    private fun allBookmarkedIds(): Set<String> = localBookmarkIds + cloudBookmarkIds

    init {
        observePreferences()
        observeLocalBookmarks()
        observeAuth()
        if (autoLoad) {
            loadInitial()
        }
    }

    private fun observePreferences() {
        viewModelScope.launch {
            preferencesRepository.preferencesFlow.collect { prefs ->
                _uiState.update { current ->
                    val nextScope = if (!hasInitializedScope) {
                        hasInitializedScope = true
                        prefs.location.deepestLevel()
                    } else {
                        current.localScope
                    }
                    current.copy(
                        preferences = prefs,
                        preferencesLoaded = true,
                        localScope = nextScope,
                    )
                }
                syncTopicsIfChanged(prefs)
            }
        }
    }

    private fun syncTopicsIfChanged(prefs: UserPreferences) {
        val key = "${prefs.notifications}|${prefs.location.stateId}|${prefs.location.districtId}"
        if (key != lastSyncedTopicKey) {
            lastSyncedTopicKey = key
            runCatching { fcmTopicManager.syncPreferences(prefs) }
        }
    }

    private fun observeLocalBookmarks() {
        viewModelScope.launch {
            preferencesRepository.localBookmarkIdsFlow.collect { ids ->
                localBookmarkIds.clear()
                localBookmarkIds.addAll(ids)
                applyBookmarkFlagsToState()
            }
        }
    }

    private fun observeAuth() {
        viewModelScope.launch {
            authRepository.currentUser.collectLatest { user ->
                _uiState.update { it.copy(currentUser = user, isAuthConfigured = authRepository.isConfigured()) }
                if (user != null && user.emailVerified) {
                    syncCloudBookmarks(user.uid)
                } else {
                    cloudBookmarkIds.clear()
                    _uiState.update { current ->
                        current.copy(
                            cloudBookmarks = emptyList(),
                            isBookmarksSyncing = false,
                        )
                    }
                    applyBookmarkFlagsToState()
                }
            }
        }
    }

    fun loadInitial() {
        currentLimit = INITIAL_PAGE_SIZE
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            val branding = withContext(ioDispatcher) { repository.loadBranding() }
            _uiState.update { it.copy(branding = branding) }
            fetchFeed(limit = currentLimit, isRefresh = false, isLoadMore = false)
        }
        loadLocations()
        refreshMedia()
    }

    fun refreshMedia() {
        viewModelScope.launch {
            _uiState.update { it.copy(isVideosLoading = true) }
            val videos = try {
                withContext(ioDispatcher) { repository.loadVideos(40L) }
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                _uiState.value.videos
            }
            _uiState.update { current ->
                val categories = buildSet {
                    add(HomeUiState.ALL_VIDEOS_CATEGORY)
                    videos.forEach { if (it.categoryName.isNotBlank()) add(it.categoryName.trim()) }
                }
                val validCategory = if (current.selectedVideoCategory in categories) {
                    current.selectedVideoCategory
                } else {
                    HomeUiState.ALL_VIDEOS_CATEGORY
                }
                current.copy(
                    videos = videos,
                    selectedVideoCategory = validCategory,
                    isVideosLoading = false,
                )
            }
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLiveLoading = true) }
            val channels = try {
                withContext(ioDispatcher) { repository.loadLiveTv() }
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                _uiState.value.liveChannels
            }
            _uiState.update { it.copy(liveChannels = channels, isLiveLoading = false) }
        }
    }

    fun loadLocations() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLocationsLoading = true) }
            val directory = try {
                withContext(ioDispatcher) { repository.loadLocations() }
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                _uiState.value.locationDirectory
            }
            _uiState.update { it.copy(locationDirectory = directory, isLocationsLoading = false) }
        }
    }

    fun refresh() {
        if (_uiState.value.isRefreshing) return
        currentLimit = INITIAL_PAGE_SIZE
        viewModelScope.launch {
            _uiState.update { it.copy(isRefreshing = true, errorMessage = null) }
            fetchFeed(limit = currentLimit, isRefresh = true, isLoadMore = false)
        }
        val user = _uiState.value.currentUser
        if (user != null && user.emailVerified) {
            viewModelScope.launch { syncCloudBookmarks(user.uid) }
        }
    }

    fun loadMore() {
        val state = _uiState.value
        if (state.isLoading || state.isRefreshing || state.isLoadingMore || !state.hasMore || state.isDevSampleData) {
            return
        }
        val nextLimit = (currentLimit + PAGE_STEP).coerceAtMost(MAX_PAGE_SIZE)
        if (nextLimit == currentLimit) {
            _uiState.update { it.copy(hasMore = false) }
            return
        }
        currentLimit = nextLimit
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingMore = true) }
            fetchFeed(limit = currentLimit, isRefresh = false, isLoadMore = true)
        }
    }

    private suspend fun fetchFeed(limit: Long, isRefresh: Boolean, isLoadMore: Boolean) {
        try {
            val result = withContext(ioDispatcher) { repository.loadHomeFeed(limit) }
            val bookmarked = allBookmarkedIds()
            val mergedArticles = result.articles.map { article ->
                val isLiked = article.id in likedIds
                val isBookmarked = article.id in bookmarked
                article.copy(
                    isLiked = isLiked,
                    likeCount = article.likeCount + if (isLiked && !article.isLiked) 1 else 0,
                    isBookmarked = isBookmarked,
                )
            }
            val canLoadMore = !result.isDevSampleData &&
                result.articles.size >= limit &&
                limit < MAX_PAGE_SIZE

            _uiState.update { current ->
                current.copy(
                    isLoading = false,
                    isRefreshing = false,
                    isLoadingMore = false,
                    hasMore = canLoadMore,
                    articles = mergedArticles,
                    categories = result.categories,
                    isDevSampleData = result.isDevSampleData,
                    noticeMessage = result.noticeMessage,
                    errorMessage = null,
                    selectedArticle = current.selectedArticle?.let { selected ->
                        mergedArticles.firstOrNull { it.id == selected.id } ?: selected
                    },
                )
            }
        } catch (ce: CancellationException) {
            throw ce
        } catch (err: Exception) {
            _uiState.update { current ->
                current.copy(
                    isLoading = false,
                    isRefreshing = false,
                    isLoadingMore = false,
                    errorMessage = if (current.articles.isEmpty() || !isLoadMore) {
                        err.localizedMessage ?: "వార్తలను లోడ్ చేయలేకపోయాము. దయచేసి మళ్లీ ప్రయత్నించండి."
                    } else {
                        current.errorMessage
                    },
                    snackbarMessage = if (isRefresh || isLoadMore) {
                        "నవీకరించడంలో సమస్య ఎదురైంది. మళ్లీ ప్రయత్నించండి."
                    } else {
                        current.snackbarMessage
                    },
                )
            }
        }
    }

    private suspend fun syncCloudBookmarks(uid: String) {
        _uiState.update { it.copy(isBookmarksSyncing = true) }
        try {
            val remote = withContext(ioDispatcher) { bookmarkRepository.fetchBookmarks(uid) }
            cloudBookmarkIds.clear()
            cloudBookmarkIds.addAll(remote.map { it.newsId })
            _uiState.update { it.copy(cloudBookmarks = remote, isBookmarksSyncing = false) }
            applyBookmarkFlagsToState()
        } catch (ce: CancellationException) {
            throw ce
        } catch (_: Exception) {
            _uiState.update { it.copy(isBookmarksSyncing = false) }
        }
    }

    private fun applyBookmarkFlagsToState() {
        val bookmarked = allBookmarkedIds()
        _uiState.update { current ->
            val updated = current.articles.map { article ->
                val flagged = article.id in bookmarked
                if (article.isBookmarked == flagged) article else article.copy(isBookmarked = flagged)
            }
            val updatedSelected = current.selectedArticle?.let { sel ->
                val flagged = sel.id in bookmarked
                if (sel.isBookmarked == flagged) sel else sel.copy(isBookmarked = flagged)
            }
            current.copy(articles = updated, selectedArticle = updatedSelected)
        }
    }

    private fun persistPreferences(transform: (UserPreferences) -> UserPreferences) {
        _uiState.update { it.copy(preferences = transform(it.preferences)) }
        viewModelScope.launch(ioDispatcher) {
            runCatching { preferencesRepository.updatePreferences(transform) }
        }
    }

    fun setReadingMode(mode: ReadingMode) {
        persistPreferences { it.copy(readingMode = mode) }
    }

    fun setDarkTheme(enabled: Boolean) {
        persistPreferences { it.copy(darkTheme = enabled) }
    }

    fun setFontSize(size: TeluguFontSize) {
        persistPreferences { it.copy(fontSize = size) }
    }

    fun stepFontSize(increase: Boolean) {
        val entries = TeluguFontSize.entries
        val currentIdx = entries.indexOf(_uiState.value.preferences.fontSize).coerceAtLeast(0)
        val nextIdx = (currentIdx + if (increase) 1 else -1).coerceIn(0, entries.lastIndex)
        setFontSize(entries[nextIdx])
    }

    fun setLanguage(language: AppLanguage) {
        persistPreferences { it.copy(language = language) }
    }

    fun toggleNotification(key: NotificationKey) {
        persistPreferences { it.copy(notifications = it.notifications.toggle(key)) }
    }

    fun completeOnboarding(
        language: AppLanguage,
        location: SelectedLocation,
        notifications: NotificationPreferences,
    ) {
        hasInitializedScope = true
        _uiState.update {
            it.copy(
                preferences = it.preferences.copy(
                    language = language,
                    location = location,
                    notifications = notifications,
                    onboardingCompleted = true,
                ),
                preferencesLoaded = true,
                localScope = location.deepestLevel(),
                replayingOnboarding = false,
            )
        }
        viewModelScope.launch(ioDispatcher) {
            runCatching {
                preferencesRepository.updatePreferences { prefs ->
                    prefs.copy(
                        language = language,
                        location = location,
                        notifications = notifications,
                        onboardingCompleted = true,
                    )
                }
            }
        }
    }

    fun replayOnboarding() {
        _uiState.update { it.copy(replayingOnboarding = true) }
    }

    fun consumeReplayOnboarding() {
        _uiState.update { it.copy(replayingOnboarding = false) }
    }

    fun setLocationPickerOpen(open: Boolean) {
        _uiState.update { it.copy(isLocationPickerOpen = open) }
    }

    fun saveLocation(location: SelectedLocation) {
        hasInitializedScope = true
        _uiState.update {
            it.copy(
                preferences = it.preferences.copy(location = location),
                localScope = location.deepestLevel(),
                isLocationPickerOpen = false,
                snackbarMessage = if (location.isEmpty) {
                    "ప్రాంత ఎంపిక తొలగించబడింది"
                } else {
                    "ప్రాంతం సేవ్ చేయబడింది: ${location.formatLabel()}"
                },
            )
        }
        viewModelScope.launch(ioDispatcher) {
            runCatching {
                preferencesRepository.updatePreferences { it.copy(location = location) }
            }
        }
    }

    fun setLocalScope(scope: LocationLevel?) {
        hasInitializedScope = true
        _uiState.update { it.copy(localScope = scope) }
    }

    fun setSignInDialogOpen(open: Boolean) {
        _uiState.update {
            it.copy(
                isSignInDialogOpen = open,
                authMessage = if (open) null else it.authMessage,
            )
        }
    }

    fun signInWithEmail(email: String, password: String) {
        if (_uiState.value.isSigningIn) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSigningIn = true, authMessage = null) }
            val result = withContext(ioDispatcher) {
                authRepository.signInWithEmailAndPassword(email, password)
            }
            result.onSuccess { user ->
                _uiState.update {
                    it.copy(
                        isSigningIn = false,
                        isSignInDialogOpen = false,
                        authMessage = null,
                        snackbarMessage = if (user.emailVerified) {
                            "స్వాగతం, ${user.displayName}!"
                        } else {
                            "సైన్ ఇన్ పూర్తయింది. క్లౌడ్ బుక్‌మార్క్ సింక్ కోసం ఇమెయిల్ ధృవీకరణ అవసరం."
                        },
                    )
                }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        isSigningIn = false,
                        authMessage = err.localizedMessage ?: "సైన్ ఇన్ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.",
                    )
                }
            }
        }
    }

    fun signOut() {
        authRepository.signOut()
        cloudBookmarkIds.clear()
        _uiState.update {
            it.copy(
                currentUser = null,
                cloudBookmarks = emptyList(),
                isBookmarksSyncing = false,
                snackbarMessage = "సైన్ అవుట్ పూర్తయింది.",
            )
        }
        applyBookmarkFlagsToState()
    }

    fun selectCategory(categoryId: String) {
        _uiState.update { it.copy(selectedCategoryId = categoryId) }
    }

    fun toggleSearch() {
        _uiState.update { current ->
            val nextOpen = !current.isSearchOpen
            current.copy(
                isSearchOpen = nextOpen,
                searchQuery = if (nextOpen) current.searchQuery else "",
            )
        }
    }

    fun updateSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
    }

    fun toggleLike(articleId: String) {
        val nowLiked = if (articleId in likedIds) {
            likedIds.remove(articleId)
            false
        } else {
            likedIds.add(articleId)
            true
        }
        _uiState.update { current ->
            val updated = current.articles.map { article ->
                if (article.id != articleId) {
                    article
                } else {
                    val delta = when {
                        nowLiked && !article.isLiked -> 1
                        !nowLiked && article.isLiked -> -1
                        else -> 0
                    }
                    article.copy(
                        isLiked = nowLiked,
                        likeCount = (article.likeCount + delta).coerceAtLeast(0),
                    )
                }
            }
            current.copy(
                articles = updated,
                selectedArticle = current.selectedArticle?.let { sel ->
                    if (sel.id == articleId) updated.firstOrNull { it.id == articleId } else sel
                },
            )
        }
    }

    fun toggleBookmark(articleId: String) {
        val previousLocal = localBookmarkIds.toSet()
        val previousCloudIds = cloudBookmarkIds.toSet()
        val previousCloudRecords = _uiState.value.cloudBookmarks

        val wasBookmarked = articleId in previousLocal || articleId in previousCloudIds
        val nowBookmarked = !wasBookmarked

        if (nowBookmarked) {
            localBookmarkIds.add(articleId)
        } else {
            localBookmarkIds.remove(articleId)
            cloudBookmarkIds.remove(articleId)
        }

        val matchingArticle = _uiState.value.articles.firstOrNull { it.id == articleId }
            ?: _uiState.value.selectedArticle?.takeIf { it.id == articleId }
        val knownCloudRecord = previousCloudRecords.firstOrNull { it.newsId == articleId }
        val user = _uiState.value.currentUser
        val shouldSyncCloud = user != null &&
            user.emailVerified &&
            BookmarkIdHelper.isSyncableArticleId(articleId)

        _uiState.update { current ->
            val nextCloud = if (!nowBookmarked) {
                current.cloudBookmarks.filterNot { it.newsId == articleId }
            } else {
                current.cloudBookmarks
            }
            val updatedArticles = current.articles.map { article ->
                if (article.id == articleId) article.copy(isBookmarked = nowBookmarked) else article
            }
            val updatedSelected = current.selectedArticle?.let { sel ->
                if (sel.id == articleId) sel.copy(isBookmarked = nowBookmarked) else sel
            }
            current.copy(
                articles = updatedArticles,
                selectedArticle = updatedSelected,
                cloudBookmarks = nextCloud,
                snackbarMessage = when {
                    nowBookmarked && shouldSyncCloud -> "వార్త సేవ్ చేసి ఖాతాతో సింక్ చేయబడింది"
                    nowBookmarked -> "వార్త బుక్‌మార్క్ చేయబడింది"
                    else -> "బుక్‌మార్క్ తొలగించబడింది"
                },
            )
        }

        val snapshotLocal = localBookmarkIds.toSet()
        viewModelScope.launch(ioDispatcher) {
            runCatching { preferencesRepository.saveLocalBookmarkIds(snapshotLocal) }
        }

        if (shouldSyncCloud && user != null) {
            viewModelScope.launch {
                try {
                    if (nowBookmarked && matchingArticle != null) {
                        val saved: BookmarkRecord? = withContext(ioDispatcher) {
                            bookmarkRepository.addBookmark(user.uid, matchingArticle)
                        }
                        if (saved != null) {
                            cloudBookmarkIds.add(articleId)
                            _uiState.update { current ->
                                current.copy(
                                    cloudBookmarks = listOf(saved) +
                                        current.cloudBookmarks.filterNot { it.newsId == articleId },
                                )
                            }
                        }
                    } else if (!nowBookmarked) {
                        withContext(ioDispatcher) {
                            bookmarkRepository.removeBookmark(user.uid, articleId, knownCloudRecord?.docId)
                        }
                    }
                } catch (ce: CancellationException) {
                    throw ce
                } catch (_: Exception) {
                    // Roll back optimistic state on Firestore failure
                    localBookmarkIds.clear()
                    localBookmarkIds.addAll(previousLocal)
                    cloudBookmarkIds.clear()
                    cloudBookmarkIds.addAll(previousCloudIds)
                    withContext(ioDispatcher) {
                        runCatching { preferencesRepository.saveLocalBookmarkIds(previousLocal) }
                    }
                    val restoredIds = allBookmarkedIds()
                    _uiState.update { current ->
                        current.copy(
                            cloudBookmarks = previousCloudRecords,
                            articles = current.articles.map { article ->
                                article.copy(isBookmarked = article.id in restoredIds)
                            },
                            selectedArticle = current.selectedArticle?.let { sel ->
                                sel.copy(isBookmarked = sel.id in restoredIds)
                            },
                            snackbarMessage = "బుక్‌మార్క్ సింక్ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.",
                        )
                    }
                }
            }
        }
    }

    fun openBookmark(newsId: String) {
        val loaded = _uiState.value.articles.firstOrNull { it.id == newsId }
        if (loaded != null) {
            openArticle(loaded)
            return
        }
        viewModelScope.launch {
            val fetched = try {
                withContext(ioDispatcher) { repository.loadArticleById(newsId) }
            } catch (ce: CancellationException) {
                throw ce
            } catch (_: Exception) {
                null
            }
            if (fetched != null) {
                openArticle(fetched.copy(isBookmarked = fetched.id in allBookmarkedIds()))
            } else {
                showMessage("ఈ వార్త ప్రస్తుతం అందుబాటులో లేదు.")
            }
        }
    }

    fun openArticle(article: NewsArticle) {
        _uiState.update { it.copy(selectedArticle = article) }
    }

    fun closeArticle() {
        _uiState.update { it.copy(selectedArticle = null) }
    }

    fun openReportDialog(article: NewsArticle) {
        _uiState.update { it.copy(reportingArticle = article) }
    }

    fun dismissReportDialog() {
        _uiState.update { it.copy(reportingArticle = null) }
    }

    fun submitReport(articleId: String, reason: String) {
        val cleaned = reason.trim()
        if (cleaned.isEmpty()) return
        _uiState.update { current ->
            current.copy(
                reportingArticle = null,
                reportedArticleIds = current.reportedArticleIds + articleId,
                snackbarMessage = "ధన్యవాదాలు — ఫీడ్‌బ్యాక్ ఈ సెషన్‌లో నమోదైంది.",
            )
        }
    }

    fun setSpeakingArticleId(articleId: String?) {
        _uiState.update { it.copy(speakingArticleId = articleId) }
    }

    fun setNotificationsOpen(open: Boolean) {
        _uiState.update { it.copy(isNotificationsOpen = open) }
    }

    fun showMessage(message: String) {
        _uiState.update { it.copy(snackbarMessage = message) }
    }

    fun setVideosSubTab(tab: VideosSubTab) {
        _uiState.update { it.copy(videosSubTab = tab) }
    }

    fun selectVideoCategory(category: String) {
        _uiState.update { it.copy(selectedVideoCategory = category) }
    }

    fun handleDeepLink(target: DeepLinkTarget?) {
        if (target == null) return
        _uiState.update { it.copy(pendingDeepLink = target) }
    }

    fun consumeDeepLink() {
        _uiState.update { it.copy(pendingDeepLink = null) }
    }

    fun clearMessage() {
        _uiState.update { it.copy(snackbarMessage = null) }
    }

    companion object {
        private const val INITIAL_PAGE_SIZE = 30L
        private const val PAGE_STEP = 20L
        private const val MAX_PAGE_SIZE = 100L

        fun factory(
            repository: NewsRepository,
            preferencesRepository: PreferencesRepository,
            bookmarkRepository: BookmarkRepository,
            authRepository: AuthRepository,
            fcmTopicManager: FcmTopicManager = NoOpFcmTopicManager(),
        ): ViewModelProvider.Factory =
            object : ViewModelProvider.Factory {
                @Suppress("UNCHECKED_CAST")
                override fun <T : ViewModel> create(modelClass: Class<T>): T {
                    if (modelClass.isAssignableFrom(HomeViewModel::class.java)) {
                        return HomeViewModel(
                            repository = repository,
                            preferencesRepository = preferencesRepository,
                            bookmarkRepository = bookmarkRepository,
                            authRepository = authRepository,
                            fcmTopicManager = fcmTopicManager,
                        ) as T
                    }
                    throw IllegalArgumentException("Unknown ViewModel class: ${modelClass.name}")
                }
            }
    }
}
