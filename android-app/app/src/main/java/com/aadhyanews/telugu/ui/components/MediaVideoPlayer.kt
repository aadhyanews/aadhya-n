package com.aadhyanews.telugu.ui.components

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.hls.HlsMediaSource
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.aadhyanews.telugu.R
import com.aadhyanews.telugu.data.model.MediaUrlHelper
import com.aadhyanews.telugu.data.model.VideoSourceType
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite
import java.util.Locale

private val ALLOWED_YOUTUBE_WEB_HOSTS = setOf(
    "youtube-nocookie.com",
    "www.youtube-nocookie.com",
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "www.youtu.be",
    "ytimg.com",
    "i.ytimg.com",
    "s.ytimg.com",
    "googlevideo.com",
    "google.com",
    "www.google.com",
    "accounts.google.com",
)

private fun isAllowedYouTubeHost(host: String?): Boolean {
    val h = host?.lowercase(Locale.US) ?: return false
    return h in ALLOWED_YOUTUBE_WEB_HOSTS ||
        h.endsWith(".youtube-nocookie.com") ||
        h.endsWith(".youtube.com") ||
        h.endsWith(".ytimg.com") ||
        h.endsWith(".googlevideo.com")
}

@Composable
fun AadhyaVideoPlayer(
    url: String,
    modifier: Modifier = Modifier,
    explicitStreamType: String? = null,
    posterUrl: String? = null,
    active: Boolean = true,
    playWhenReady: Boolean = true,
    muted: Boolean = true,
    loop: Boolean = false,
    useController: Boolean = false,
    isLive: Boolean = false,
    cropToFill: Boolean = false,
    showOpenYouTubeButton: Boolean = false,
) {
    val sourceType = remember(url, explicitStreamType) {
        MediaUrlHelper.classifyUrl(url, explicitStreamType)
    }
    val youtubeId = remember(url) { MediaUrlHelper.extractYouTubeId(url) }

    if (sourceType == VideoSourceType.YOUTUBE && youtubeId != null) {
        YouTubeEmbedPlayer(
            videoId = youtubeId,
            posterUrl = posterUrl,
            active = active,
            autoplay = playWhenReady,
            muted = muted,
            showOpenButton = showOpenYouTubeButton,
            modifier = modifier,
        )
    } else {
        ExoVideoPlayer(
            url = url,
            sourceType = sourceType,
            active = active,
            playWhenReady = playWhenReady,
            muted = muted,
            loop = loop,
            useController = useController,
            isLive = isLive,
            cropToFill = cropToFill,
            modifier = modifier,
        )
    }
}

@OptIn(UnstableApi::class)
@Composable
fun ExoVideoPlayer(
    url: String,
    sourceType: VideoSourceType,
    modifier: Modifier = Modifier,
    active: Boolean = true,
    playWhenReady: Boolean = true,
    muted: Boolean = true,
    loop: Boolean = false,
    useController: Boolean = false,
    isLive: Boolean = false,
    cropToFill: Boolean = false,
) {
    val context = LocalContext.current
    var retryTick by remember { mutableIntStateOf(0) }
    var errorMessage by remember(url, retryTick) { mutableStateOf<String?>(null) }

    val exoPlayer = remember(context) {
        ExoPlayer.Builder(context).build()
    }

    LaunchedEffect(url, sourceType, retryTick) {
        if (url.isBlank()) return@LaunchedEffect
        errorMessage = null
        runCatching {
            val mediaItem = MediaItem.fromUri(url)
            if (sourceType == VideoSourceType.HLS) {
                val dataSourceFactory = DefaultHttpDataSource.Factory()
                    .setUserAgent("AadhyaNewsAndroid/1.0")
                    .setAllowCrossProtocolRedirects(true)
                val hlsSource = HlsMediaSource.Factory(dataSourceFactory)
                    .setAllowChunklessPreparation(true)
                    .createMediaSource(mediaItem)
                exoPlayer.setMediaSource(hlsSource)
            } else {
                exoPlayer.setMediaItem(mediaItem)
            }
            exoPlayer.prepare()
        }.onFailure {
            errorMessage = if (isLive) {
                "లైవ్ స్ట్రీమ్‌ను ప్రారంభించలేకపోయాము."
            } else {
                "వీడియోను లోడ్ చేయలేకపోయాము."
            }
        }
    }

    LaunchedEffect(active, playWhenReady, muted, loop, isLive, errorMessage) {
        exoPlayer.volume = if (muted) 0f else 1f
        exoPlayer.repeatMode = if (loop && !isLive) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
        exoPlayer.playWhenReady = active && playWhenReady && errorMessage == null
    }

    DisposableEffect(exoPlayer) {
        val listener = object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
                errorMessage = if (isLive) {
                    "లైవ్ స్ట్రీమ్ ప్రస్తుతం అందుబాటులో లేదు."
                } else {
                    "వీడియో ప్లే చేయడంలో సమస్య ఎదురైంది."
                }
            }
        }
        exoPlayer.addListener(listener)
        onDispose {
            exoPlayer.removeListener(listener)
            exoPlayer.release()
        }
    }

    val resizeMode = if (cropToFill) {
        AspectRatioFrameLayout.RESIZE_MODE_ZOOM
    } else {
        AspectRatioFrameLayout.RESIZE_MODE_FIT
    }

    Box(modifier = modifier.background(Color.Black)) {
        if (errorMessage != null) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(24.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Icon(
                    imageVector = Icons.Rounded.ErrorOutline,
                    contentDescription = null,
                    tint = NewsRed,
                    modifier = Modifier.size(34.dp),
                )
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = errorMessage.orEmpty(),
                    style = MaterialTheme.typography.bodyMedium,
                    color = PureWhite.copy(alpha = 0.9f),
                    textAlign = TextAlign.Center,
                )
                Spacer(modifier = Modifier.height(12.dp))
                Button(
                    onClick = { retryTick += 1 },
                    shape = RoundedCornerShape(4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("మళ్లీ ప్రయత్నించండి")
                }
            }
        } else {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    PlayerView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT,
                        )
                        player = exoPlayer
                        this.useController = useController
                        this.resizeMode = resizeMode
                        setShutterBackgroundColor(AndroidColor.BLACK)
                        setBackgroundColor(AndroidColor.BLACK)
                    }
                },
                update = { view ->
                    if (view.player !== exoPlayer) {
                        view.player = exoPlayer
                    }
                    view.useController = useController
                    view.resizeMode = resizeMode
                },
            )
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun YouTubeEmbedPlayer(
    videoId: String,
    posterUrl: String?,
    active: Boolean,
    autoplay: Boolean,
    muted: Boolean,
    showOpenButton: Boolean,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val fallbackThumb = posterUrl?.takeIf { it.isNotBlank() }
        ?: "https://i.ytimg.com/vi/$videoId/hqdefault.jpg"

    Box(modifier = modifier.background(Color.Black)) {
        if (!active) {
            AsyncImage(
                model = ImageRequest.Builder(context)
                    .data(fallbackThumb)
                    .crossfade(true)
                    .build(),
                contentDescription = "YouTube preview",
                placeholder = painterResource(R.drawable.ic_aadhya_logo),
                error = painterResource(R.drawable.ic_aadhya_logo),
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            val embedUrl = remember(videoId, autoplay, muted) {
                MediaUrlHelper.buildYouTubeEmbedUrl(videoId, autoplay = autoplay, muted = muted)
            }
            key(embedUrl) {
                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        WebView(ctx).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT,
                            )
                            setBackgroundColor(AndroidColor.BLACK)
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.mediaPlaybackRequiresUserGesture = false
                            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                            webChromeClient = WebChromeClient()
                            webViewClient = object : WebViewClient() {
                                override fun shouldOverrideUrlLoading(
                                    view: WebView?,
                                    request: WebResourceRequest?,
                                ): Boolean {
                                    val targetUri = request?.url ?: return true
                                    val scheme = targetUri.scheme?.lowercase(Locale.US)
                                    if (scheme != "https") return true
                                    if (isAllowedYouTubeHost(targetUri.host)) {
                                        return false
                                    }
                                    runCatching {
                                        ctx.startActivity(Intent(Intent.ACTION_VIEW, targetUri))
                                    }
                                    return true
                                }
                            }
                            loadUrl(embedUrl)
                        }
                    },
                    onRelease = { webView ->
                        webView.stopLoading()
                        webView.loadUrl("about:blank")
                        webView.destroy()
                    },
                )
            }
        }

        if (showOpenButton) {
            OutlinedButton(
                onClick = {
                    val watchUri = Uri.parse(MediaUrlHelper.buildYouTubeWatchUrl(videoId))
                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, watchUri)) }
                },
                shape = RoundedCornerShape(4.dp),
                colors = ButtonDefaults.outlinedButtonColors(
                    containerColor = Color.Black.copy(alpha = 0.65f),
                    contentColor = PureWhite,
                ),
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(10.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.OpenInNew,
                    contentDescription = null,
                    modifier = Modifier.size(14.dp),
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = "YouTubeలో తెరవండి",
                    style = MaterialTheme.typography.labelSmall,
                )
            }
        }
    }
}
