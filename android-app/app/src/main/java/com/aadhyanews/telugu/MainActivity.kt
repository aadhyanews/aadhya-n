package com.aadhyanews.telugu

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.notifications.DeepLinkParser
import com.aadhyanews.telugu.data.repository.BookmarkIdHelper
import com.aadhyanews.telugu.ui.components.TeluguTtsController
import com.aadhyanews.telugu.ui.navigation.AadhyaNavHost
import com.aadhyanews.telugu.ui.screens.home.HomeViewModel
import com.aadhyanews.telugu.ui.theme.AadhyaNewsTheme

class MainActivity : ComponentActivity() {

    private val viewModel: HomeViewModel by viewModels {
        val app = application as AadhyaNewsApp
        HomeViewModel.factory(
            repository = app.newsRepository,
            preferencesRepository = app.preferencesRepository,
            bookmarkRepository = app.bookmarkRepository,
            authRepository = app.authRepository,
            fcmTopicManager = app.fcmTopicManager,
        )
    }

    private var ttsController: TeluguTtsController? = null
    private var hasNotificationPermission by mutableStateOf(true)

    private val requestNotificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission(),
    ) { granted ->
        hasNotificationPermission = granted || isNotificationPermissionGranted()
        if (granted) {
            viewModel.showMessage("నోటిఫికేషన్లు ఆన్ చేయబడ్డాయి.")
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        hasNotificationPermission = isNotificationPermissionGranted()
        if (savedInstanceState == null) {
            viewModel.handleDeepLink(DeepLinkParser.parse(intent))
        }

        ttsController = TeluguTtsController(
            context = this,
            onSpeakingChanged = { articleId -> viewModel.setSpeakingArticleId(articleId) },
            onUnavailable = { message -> viewModel.showMessage(message) },
        )

        setContent {
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()
            val darkTheme = uiState.preferences.darkTheme

            DisposableEffect(darkTheme) {
                enableEdgeToEdge(
                    statusBarStyle = if (darkTheme) {
                        SystemBarStyle.dark(Color.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
                    },
                    navigationBarStyle = if (darkTheme) {
                        SystemBarStyle.dark(Color.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT)
                    },
                )
                onDispose {}
            }

            AadhyaNewsTheme(
                darkTheme = darkTheme,
                fontScale = uiState.preferences.fontSize.scale,
            ) {
                AadhyaNavHost(
                    uiState = uiState,
                    viewModel = viewModel,
                    hasNotificationPermission = hasNotificationPermission,
                    onRequestNotificationPermission = ::requestNotificationPermission,
                    onShareArticle = ::shareArticle,
                    onShareText = ::shareText,
                    onToggleAudio = { article ->
                        val speechText = buildString {
                            append(article.title)
                            append(". ")
                            append(article.shortDescription.ifBlank { article.fullDescription })
                        }
                        ttsController?.toggleSpeak(article.id, speechText)
                    },
                    onStopAudio = { ttsController?.stop() },
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        hasNotificationPermission = isNotificationPermissionGranted()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        viewModel.handleDeepLink(DeepLinkParser.parse(intent))
    }

    private fun isNotificationPermissionGranted(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return true
        return ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.POST_NOTIFICATIONS,
        ) == PackageManager.PERMISSION_GRANTED
    }

    private fun requestNotificationPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            hasNotificationPermission = true
            return
        }
        if (isNotificationPermissionGranted()) {
            hasNotificationPermission = true
            return
        }
        requestNotificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
    }

    private fun shareArticle(article: NewsArticle) {
        val link = if (BookmarkIdHelper.isSyncableArticleId(article.id)) {
            "${BuildConfig.WEBSITE_URL.trimEnd('/')}/news/${article.id}"
        } else {
            BuildConfig.WEBSITE_URL
        }
        val body = buildString {
            append(article.title)
            if (article.shortDescription.isNotBlank()) {
                append("\n\n")
                append(article.shortDescription)
            }
            append("\n\n— AADHYA NEWS (")
            append(link)
            append(")")
        }
        shareText(article.title, body)
    }

    private fun shareText(title: String, body: String) {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, title)
            putExtra(Intent.EXTRA_TEXT, body)
        }
        val chooser = Intent.createChooser(sendIntent, "షేర్ చేయండి")
        runCatching { startActivity(chooser) }
            .onFailure { viewModel.showMessage("షేర్ యాప్ అందుబాటులో లేదు.") }
    }

    override fun onStop() {
        super.onStop()
        ttsController?.stop()
    }

    override fun onDestroy() {
        ttsController?.release()
        ttsController = null
        super.onDestroy()
    }
}
