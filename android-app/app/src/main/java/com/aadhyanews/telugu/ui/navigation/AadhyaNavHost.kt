package com.aadhyanews.telugu.ui.navigation

import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.aadhyanews.telugu.data.model.DeepLinkTarget
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.VideosSubTab
import com.aadhyanews.telugu.ui.components.AadhyaBottomBar
import com.aadhyanews.telugu.ui.components.AadhyaDrawerContent
import com.aadhyanews.telugu.ui.components.AadhyaTopBar
import com.aadhyanews.telugu.ui.screens.auth.SignInDialog
import com.aadhyanews.telugu.ui.screens.details.ArticleDetailDialog
import com.aadhyanews.telugu.ui.screens.details.NotificationsDialog
import com.aadhyanews.telugu.ui.screens.details.ReportNewsDialog
import com.aadhyanews.telugu.ui.screens.home.HomeScreen
import com.aadhyanews.telugu.ui.screens.home.HomeUiState
import com.aadhyanews.telugu.ui.screens.home.HomeViewModel
import com.aadhyanews.telugu.ui.screens.local.LocalNewsScreen
import com.aadhyanews.telugu.ui.screens.local.LocationPickerDialog
import com.aadhyanews.telugu.ui.screens.onboarding.OnboardingScreen
import com.aadhyanews.telugu.ui.screens.splash.SplashScreen
import com.aadhyanews.telugu.ui.screens.tabs.CategoriesTabScreen
import com.aadhyanews.telugu.ui.screens.tabs.ProfileTabScreen
import com.aadhyanews.telugu.ui.screens.videos.VideosLiveScreen
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun AadhyaNavHost(
    uiState: HomeUiState,
    viewModel: HomeViewModel,
    hasNotificationPermission: Boolean,
    onRequestNotificationPermission: () -> Unit,
    onShareArticle: (NewsArticle) -> Unit,
    onShareText: (title: String, text: String) -> Unit,
    onToggleAudio: (NewsArticle) -> Unit,
    onStopAudio: () -> Unit,
) {
    val navController = rememberNavController()
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val hideChrome = currentRoute == null ||
        currentRoute == NavRoute.Splash.route ||
        currentRoute == NavRoute.Onboarding.route
    var splashDone by remember { mutableStateOf(false) }

    LaunchedEffect(uiState.snackbarMessage) {
        val message = uiState.snackbarMessage
        if (!message.isNullOrBlank()) {
            snackbarHostState.showSnackbar(message)
            viewModel.clearMessage()
        }
    }

    // Route out of Splash once both animation finished and DataStore preferences loaded (with safety fallback).
    LaunchedEffect(splashDone, uiState.preferencesLoaded, currentRoute) {
        if (!splashDone || currentRoute != NavRoute.Splash.route) return@LaunchedEffect
        if (!uiState.preferencesLoaded) {
            delay(800L)
        }
        val target = if (uiState.preferences.onboardingCompleted) {
            NavRoute.Home.route
        } else {
            NavRoute.Onboarding.route
        }
        navController.navigate(target) {
            popUpTo(NavRoute.Splash.route) { inclusive = true }
            launchSingleTop = true
        }
    }

    // Support replaying onboarding from Profile tab.
    LaunchedEffect(uiState.replayingOnboarding, currentRoute) {
        if (uiState.replayingOnboarding && currentRoute != NavRoute.Onboarding.route) {
            viewModel.consumeReplayOnboarding()
            navController.navigate(NavRoute.Onboarding.route) {
                launchSingleTop = true
            }
        }
    }

    val navigateToTab: (NavRoute) -> Unit = { tab ->
        if (currentRoute != tab.route) {
            navController.navigate(tab.route) {
                popUpTo(NavRoute.Home.route) {
                    saveState = true
                }
                launchSingleTop = true
                restoreState = true
            }
        }
    }

    // Consume pending FCM / URI deep links once past Splash and Onboarding.
    LaunchedEffect(uiState.pendingDeepLink, currentRoute) {
        val target = uiState.pendingDeepLink ?: return@LaunchedEffect
        if (currentRoute == null ||
            currentRoute == NavRoute.Splash.route ||
            currentRoute == NavRoute.Onboarding.route
        ) {
            return@LaunchedEffect
        }
        viewModel.consumeDeepLink()
        when (target) {
            is DeepLinkTarget.Article -> {
                navigateToTab(NavRoute.Home)
                viewModel.openBookmark(target.newsId)
            }
            DeepLinkTarget.LiveTv -> {
                viewModel.setVideosSubTab(VideosSubTab.LIVE_TV)
                navigateToTab(NavRoute.Videos)
            }
            DeepLinkTarget.Videos -> {
                viewModel.setVideosSubTab(VideosSubTab.VIDEOS)
                navigateToTab(NavRoute.Videos)
            }
            DeepLinkTarget.Local -> {
                navigateToTab(NavRoute.Local)
            }
        }
    }

    ModalNavigationDrawer(
        drawerState = drawerState,
        gesturesEnabled = !hideChrome,
        drawerContent = {
            AadhyaDrawerContent(
                categories = uiState.categories,
                selectedCategoryId = uiState.selectedCategoryId,
                selectedLocationLabel = uiState.preferences.selectedLocationLabel,
                darkTheme = uiState.preferences.darkTheme,
                fontSize = uiState.preferences.fontSize,
                hasActiveLiveTv = uiState.hasActiveLiveTv,
                onOpenLiveTv = {
                    scope.launch { drawerState.close() }
                    viewModel.setVideosSubTab(VideosSubTab.LIVE_TV)
                    navigateToTab(NavRoute.Videos)
                },
                onOpenLocationPicker = {
                    scope.launch { drawerState.close() }
                    viewModel.setLocationPickerOpen(true)
                },
                onToggleDarkTheme = viewModel::setDarkTheme,
                onSelectFontSize = viewModel::setFontSize,
                onSelectCategory = { categoryId ->
                    viewModel.selectCategory(categoryId)
                    scope.launch { drawerState.close() }
                    navigateToTab(NavRoute.Home)
                },
            )
        },
    ) {
        Scaffold(
            modifier = Modifier.fillMaxSize(),
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            topBar = {
                if (!hideChrome) {
                    AadhyaTopBar(
                        isSearchOpen = uiState.isSearchOpen,
                        searchQuery = uiState.searchQuery,
                        hasUnreadBreaking = uiState.breakingArticles.isNotEmpty() || uiState.hasActiveLiveTv,
                        hasActiveLiveTv = uiState.hasActiveLiveTv,
                        onMenuClick = { scope.launch { drawerState.open() } },
                        onLogoClick = {
                            viewModel.selectCategory("latest")
                            navigateToTab(NavRoute.Home)
                        },
                        onLiveClick = {
                            viewModel.setVideosSubTab(VideosSubTab.LIVE_TV)
                            navigateToTab(NavRoute.Videos)
                        },
                        onToggleSearch = {
                            viewModel.toggleSearch()
                            if (currentRoute != NavRoute.Home.route) {
                                navigateToTab(NavRoute.Home)
                            }
                        },
                        onSearchQueryChange = viewModel::updateSearchQuery,
                        onNotificationsClick = { viewModel.setNotificationsOpen(true) },
                    )
                }
            },
            bottomBar = {
                if (!hideChrome) {
                    AadhyaBottomBar(
                        currentRoute = currentRoute,
                        onSelectTab = navigateToTab,
                    )
                }
            },
        ) { innerPadding ->
            NavHost(
                navController = navController,
                startDestination = NavRoute.Splash.route,
                enterTransition = { fadeIn(animationSpec = tween(220)) },
                exitTransition = { fadeOut(animationSpec = tween(180)) },
                modifier = if (hideChrome) {
                    Modifier.fillMaxSize()
                } else {
                    Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                },
            ) {
                composable(NavRoute.Splash.route) {
                    SplashScreen(
                        branding = uiState.branding,
                        onFinished = { splashDone = true },
                    )
                }

                composable(NavRoute.Onboarding.route) {
                    OnboardingScreen(
                        directory = uiState.locationDirectory,
                        isLocationsLoading = uiState.isLocationsLoading,
                        initialLanguage = uiState.preferences.language,
                        initialLocation = uiState.preferences.location,
                        initialNotifications = uiState.preferences.notifications,
                        currentUser = uiState.currentUser,
                        onOpenSignIn = { viewModel.setSignInDialogOpen(true) },
                        onComplete = { language, location, notifications ->
                            viewModel.completeOnboarding(language, location, notifications)
                            navController.navigate(NavRoute.Home.route) {
                                popUpTo(NavRoute.Onboarding.route) { inclusive = true }
                                launchSingleTop = true
                            }
                        },
                    )
                }

                composable(NavRoute.Home.route) {
                    HomeScreen(
                        uiState = uiState,
                        onSelectCategory = viewModel::selectCategory,
                        onSetReadingMode = viewModel::setReadingMode,
                        onRefresh = viewModel::refresh,
                        onRetry = viewModel::loadInitial,
                        onClearFilters = {
                            viewModel.selectCategory("latest")
                            if (uiState.isSearchOpen) viewModel.toggleSearch()
                        },
                        onLoadMore = viewModel::loadMore,
                        onOpenArticle = viewModel::openArticle,
                        onToggleLike = viewModel::toggleLike,
                        onToggleBookmark = viewModel::toggleBookmark,
                        onShare = onShareArticle,
                        onToggleAudio = onToggleAudio,
                        onReport = viewModel::openReportDialog,
                    )
                }

                composable(NavRoute.Local.route) {
                    LocalNewsScreen(
                        uiState = uiState,
                        onOpenLocationPicker = { viewModel.setLocationPickerOpen(true) },
                        onSelectScope = viewModel::setLocalScope,
                        onOpenArticle = viewModel::openArticle,
                        onToggleBookmark = viewModel::toggleBookmark,
                        onShare = onShareArticle,
                    )
                }

                composable(NavRoute.Videos.route) {
                    VideosLiveScreen(
                        uiState = uiState,
                        onSelectSubTab = viewModel::setVideosSubTab,
                        onSelectCategory = viewModel::selectVideoCategory,
                        onRefresh = viewModel::refreshMedia,
                        onShareText = onShareText,
                    )
                }

                composable(NavRoute.Categories.route) {
                    CategoriesTabScreen(
                        categories = uiState.categories,
                        selectedCategoryId = uiState.selectedCategoryId,
                        onSelectCategory = { categoryId ->
                            viewModel.selectCategory(categoryId)
                            navigateToTab(NavRoute.Home)
                        },
                    )
                }

                composable(NavRoute.Profile.route) {
                    ProfileTabScreen(
                        preferences = uiState.preferences,
                        currentUser = uiState.currentUser,
                        isBookmarksSyncing = uiState.isBookmarksSyncing,
                        savedBookmarks = uiState.savedBookmarks,
                        hasNotificationPermission = hasNotificationPermission,
                        onRequestNotificationPermission = onRequestNotificationPermission,
                        onOpenSignIn = { viewModel.setSignInDialogOpen(true) },
                        onSignOut = viewModel::signOut,
                        onOpenLocationPicker = { viewModel.setLocationPickerOpen(true) },
                        onToggleDarkTheme = viewModel::setDarkTheme,
                        onSelectFontSize = viewModel::setFontSize,
                        onSetReadingMode = viewModel::setReadingMode,
                        onToggleNotification = viewModel::toggleNotification,
                        onOpenBookmark = viewModel::openBookmark,
                        onRemoveBookmark = viewModel::toggleBookmark,
                        onReplayOnboarding = viewModel::replayOnboarding,
                    )
                }
            }
        }
    }

    // Location picker modal
    if (uiState.isLocationPickerOpen) {
        LocationPickerDialog(
            directory = uiState.locationDirectory,
            initialValue = uiState.preferences.location,
            language = uiState.preferences.language,
            isLoading = uiState.isLocationsLoading,
            onDismiss = { viewModel.setLocationPickerOpen(false) },
            onSave = viewModel::saveLocation,
        )
    }

    // Firebase email/password sign-in dialog
    if (uiState.isSignInDialogOpen) {
        SignInDialog(
            isConfigured = uiState.isAuthConfigured,
            isSigningIn = uiState.isSigningIn,
            errorMessage = uiState.authMessage,
            onDismiss = { viewModel.setSignInDialogOpen(false) },
            onSubmit = viewModel::signInWithEmail,
        )
    }

    // Full-screen article reader
    val selectedArticle = uiState.selectedArticle
    if (selectedArticle != null) {
        ArticleDetailDialog(
            article = selectedArticle,
            isSpeaking = uiState.speakingArticleId == selectedArticle.id,
            isReported = selectedArticle.id in uiState.reportedArticleIds,
            onDismiss = {
                if (uiState.speakingArticleId == selectedArticle.id) {
                    onStopAudio()
                }
                viewModel.closeArticle()
            },
            onDecreaseFont = { viewModel.stepFontSize(increase = false) },
            onIncreaseFont = { viewModel.stepFontSize(increase = true) },
            onToggleLike = { viewModel.toggleLike(selectedArticle.id) },
            onToggleBookmark = { viewModel.toggleBookmark(selectedArticle.id) },
            onShare = { onShareArticle(selectedArticle) },
            onToggleAudio = { onToggleAudio(selectedArticle) },
            onReport = { viewModel.openReportDialog(selectedArticle) },
        )
    }

    // Report incorrect news dialog
    val reportingArticle = uiState.reportingArticle
    if (reportingArticle != null) {
        ReportNewsDialog(
            articleTitle = reportingArticle.title,
            onDismiss = viewModel::dismissReportDialog,
            onSubmit = { reason -> viewModel.submitReport(reportingArticle.id, reason) },
        )
    }

    // Breaking notifications dialog
    if (uiState.isNotificationsOpen) {
        NotificationsDialog(
            breakingArticles = uiState.breakingArticles,
            liveChannels = uiState.liveChannels,
            preferences = uiState.preferences,
            hasNotificationPermission = hasNotificationPermission,
            onDismiss = { viewModel.setNotificationsOpen(false) },
            onOpenArticle = viewModel::openArticle,
            onOpenLiveTv = {
                viewModel.setVideosSubTab(VideosSubTab.LIVE_TV)
                navigateToTab(NavRoute.Videos)
            },
            onRequestNotificationPermission = onRequestNotificationPermission,
        )
    }
}
