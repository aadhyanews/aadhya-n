package com.aadhyanews.telugu.ui.screens.videos

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ClosedCaption
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.LiveTv
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Radio
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.aadhyanews.telugu.BuildConfig
import com.aadhyanews.telugu.R
import com.aadhyanews.telugu.data.model.LiveTvChannel
import com.aadhyanews.telugu.data.model.MediaUrlHelper
import com.aadhyanews.telugu.data.model.VideoNewsItem
import com.aadhyanews.telugu.data.model.VideoSourceType
import com.aadhyanews.telugu.data.model.VideosSubTab
import com.aadhyanews.telugu.ui.components.AadhyaVideoPlayer
import com.aadhyanews.telugu.ui.components.EditorialTag
import com.aadhyanews.telugu.ui.screens.home.HomeUiState
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.GoldAccent
import com.aadhyanews.telugu.ui.theme.InkPrimary
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite

private val ObsidianBg = Color(0xFF09090B)
private val NavyBorder = Color(0xFF23384F)
private val NavyDarkStrip = Color(0xFF0A141F)

@Composable
fun VideosLiveScreen(
    uiState: HomeUiState,
    onSelectSubTab: (VideosSubTab) -> Unit,
    onSelectCategory: (String) -> Unit,
    onRefresh: () -> Unit,
    onShareText: (title: String, text: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val isVideos = uiState.videosSubTab == VideosSubTab.VIDEOS
    var muted by remember { mutableStateOf(true) }
    var pausedByUser by remember { mutableStateOf(false) }
    var showCaptions by remember { mutableStateOf(true) }
    var fullscreenVideo by remember { mutableStateOf<VideoNewsItem?>(null) }

    var selectedChannelId by remember { mutableStateOf<String?>(null) }
    var liveMuted by remember { mutableStateOf(true) }
    var livePlaying by remember { mutableStateOf(true) }
    var liveFullscreen by remember { mutableStateOf(false) }

    val activeChannel = remember(uiState.liveChannels, selectedChannelId) {
        uiState.liveChannels.firstOrNull { it.id == selectedChannelId }
            ?: uiState.liveChannels.firstOrNull()
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(if (isVideos) ObsidianBg else MaterialTheme.colorScheme.background),
    ) {
        // Sub-tab switcher header
        Surface(
            color = if (isVideos) DarkNavy else MaterialTheme.colorScheme.surface,
            contentColor = if (isVideos) PureWhite else MaterialTheme.colorScheme.onSurface,
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                        .padding(horizontal = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .border(
                                1.dp,
                                if (isVideos) NavyBorder else MaterialTheme.colorScheme.outlineVariant,
                                RoundedCornerShape(4.dp),
                            )
                            .background(if (isVideos) NavyDarkStrip else MaterialTheme.colorScheme.surfaceVariant)
                            .padding(2.dp),
                        horizontalArrangement = Arrangement.spacedBy(2.dp),
                    ) {
                        SubTabButton(
                            label = "షార్ట్ వీడియోలు",
                            icon = Icons.Rounded.PlayCircle,
                            selected = isVideos,
                            darkSurface = isVideos,
                            showLiveDot = false,
                            onClick = { onSelectSubTab(VideosSubTab.VIDEOS) },
                        )
                        SubTabButton(
                            label = "లైవ్ టీవీ",
                            icon = Icons.Rounded.LiveTv,
                            selected = !isVideos,
                            darkSurface = isVideos,
                            showLiveDot = uiState.hasActiveLiveTv,
                            onClick = { onSelectSubTab(VideosSubTab.LIVE_TV) },
                        )
                    }

                    IconButton(
                        onClick = onRefresh,
                        enabled = !uiState.isVideosLoading && !uiState.isLiveLoading,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Refresh,
                            contentDescription = "రిఫ్రెష్",
                            tint = if (isVideos) PureWhite else MaterialTheme.colorScheme.onSurface,
                        )
                    }
                }

                if (isVideos && uiState.videoCategories.size > 1) {
                    HorizontalDivider(color = NavyBorder, thickness = 0.5.dp)
                    LazyRow(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(NavyDarkStrip),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(uiState.videoCategories, key = { it }) { category ->
                            val selected = category == uiState.selectedVideoCategory
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(3.dp))
                                    .background(if (selected) NewsRed else Color.Transparent)
                                    .border(
                                        1.dp,
                                        if (selected) NewsRed else NavyBorder,
                                        RoundedCornerShape(3.dp),
                                    )
                                    .clickable { onSelectCategory(category) }
                                    .padding(horizontal = 10.dp, vertical = 5.dp),
                            ) {
                                Text(
                                    text = category,
                                    style = MaterialTheme.typography.labelMedium,
                                    color = if (selected) PureWhite else PureWhite.copy(alpha = 0.78f),
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                )
                            }
                        }
                    }
                }

                HorizontalDivider(
                    color = if (isVideos) NavyBorder else MaterialTheme.colorScheme.outlineVariant,
                )
            }
        }

        if (isVideos) {
            ShortVideosPagerSection(
                videos = uiState.filteredVideos,
                isLoading = uiState.isVideosLoading,
                selectedCategory = uiState.selectedVideoCategory,
                muted = muted,
                pausedByUser = pausedByUser,
                showCaptions = showCaptions,
                suspendPlayback = fullscreenVideo != null,
                onToggleMute = { muted = !muted },
                onTogglePause = { pausedByUser = !pausedByUser },
                onResetPause = { pausedByUser = false },
                onToggleCaptions = { showCaptions = !showCaptions },
                onOpenFullscreen = { fullscreenVideo = it },
                onClearCategory = { onSelectCategory(HomeUiState.ALL_VIDEOS_CATEGORY) },
                onRefresh = onRefresh,
                onShare = { video ->
                    val link = video.videoUrl.ifBlank { "${BuildConfig.WEBSITE_URL}/?tab=videos" }
                    val body = buildString {
                        append(video.title)
                        if (video.description.isNotBlank()) {
                            append("\n\n")
                            append(video.description)
                        }
                        append("\n\n")
                        append(link)
                        append("\n— AADHYA NEWS")
                    }
                    onShareText(video.title, body)
                },
                modifier = Modifier.weight(1f),
            )
        } else {
            LiveTvSection(
                channels = uiState.liveChannels,
                activeChannel = activeChannel,
                isLoading = uiState.isLiveLoading,
                muted = liveMuted,
                playing = livePlaying,
                suspendPlayback = liveFullscreen,
                onSelectChannel = { channel ->
                    selectedChannelId = channel.id
                    livePlaying = true
                },
                onToggleMute = { liveMuted = !liveMuted },
                onOpenFullscreen = { liveFullscreen = true },
                onBrowseVideos = { onSelectSubTab(VideosSubTab.VIDEOS) },
                onRefresh = onRefresh,
                onShare = { channel ->
                    val body = buildString {
                        append("${channel.channelName} — LIVE")
                        if (channel.tickerText.isNotBlank()) {
                            append("\n")
                            append(channel.tickerText)
                        }
                        append("\n${BuildConfig.WEBSITE_URL}/live\n— AADHYA NEWS")
                    }
                    onShareText("${channel.channelName} LIVE", body)
                },
                modifier = Modifier.weight(1f),
            )
        }
    }

    val fsVideo = fullscreenVideo
    if (fsVideo != null) {
        FullscreenVideoDialog(
            title = fsVideo.title,
            url = fsVideo.videoUrl,
            posterUrl = fsVideo.thumbnailUrl,
            explicitStreamType = null,
            muted = muted,
            isLive = false,
            onDismiss = { fullscreenVideo = null },
        )
    }

    if (liveFullscreen && activeChannel != null) {
        FullscreenVideoDialog(
            title = activeChannel.channelName,
            url = activeChannel.streamUrl,
            posterUrl = activeChannel.thumbnailUrl,
            explicitStreamType = activeChannel.streamType,
            muted = liveMuted,
            isLive = true,
            onDismiss = { liveFullscreen = false },
        )
    }
}

@Composable
private fun SubTabButton(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    darkSurface: Boolean,
    showLiveDot: Boolean,
    onClick: () -> Unit,
) {
    val contentColor = when {
        selected -> PureWhite
        darkSurface -> PureWhite.copy(alpha = 0.8f)
        else -> MaterialTheme.colorScheme.onSurface
    }
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(3.dp))
            .background(if (selected) NewsRed else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = contentColor,
            modifier = Modifier.size(15.dp),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.Bold,
            color = contentColor,
        )
        if (showLiveDot) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(2.dp))
                    .background(if (selected) PureWhite else NewsRed)
                    .padding(horizontal = 4.dp, vertical = 1.dp),
            ) {
                Text(
                    text = "LIVE",
                    fontSize = 8.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (selected) NewsRed else PureWhite,
                )
            }
        }
    }
}

@Composable
private fun ShortVideosPagerSection(
    videos: List<VideoNewsItem>,
    isLoading: Boolean,
    selectedCategory: String,
    muted: Boolean,
    pausedByUser: Boolean,
    showCaptions: Boolean,
    suspendPlayback: Boolean,
    onToggleMute: () -> Unit,
    onTogglePause: () -> Unit,
    onResetPause: () -> Unit,
    onToggleCaptions: () -> Unit,
    onOpenFullscreen: (VideoNewsItem) -> Unit,
    onClearCategory: () -> Unit,
    onRefresh: () -> Unit,
    onShare: (VideoNewsItem) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current

    if (isLoading && videos.isEmpty()) {
        Box(modifier = modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                CircularProgressIndicator(color = NewsRed, modifier = Modifier.size(30.dp))
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = "వీడియో వార్తలు లోడ్ అవుతున్నాయి...",
                    style = MaterialTheme.typography.bodySmall,
                    color = PureWhite.copy(alpha = 0.7f),
                )
            }
        }
        return
    }

    if (videos.isEmpty()) {
        Column(
            modifier = modifier
                .fillMaxWidth()
                .padding(32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.PlayCircle,
                contentDescription = null,
                tint = NewsRed,
                modifier = Modifier.size(48.dp),
            )
            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = if (selectedCategory != HomeUiState.ALL_VIDEOS_CATEGORY) {
                    "ఈ విభాగంలో వీడియోలు లేవు"
                } else {
                    "ప్రస్తుతం ప్రచురించిన వీడియో వార్తలు లేవు"
                },
                style = MaterialTheme.typography.titleMedium,
                color = PureWhite,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Admin Desk › Video News లో YouTube, MP4 లేదా HLS వీడియోలను ప్రచురించిన తర్వాత ఇక్కడ కనిపిస్తాయి.",
                style = MaterialTheme.typography.bodySmall,
                color = PureWhite.copy(alpha = 0.7f),
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(18.dp))
            if (selectedCategory != HomeUiState.ALL_VIDEOS_CATEGORY) {
                Button(
                    onClick = onClearCategory,
                    shape = RoundedCornerShape(4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                ) {
                    Text("అన్ని వీడియోలు చూడు")
                }
            } else {
                Button(
                    onClick = onRefresh,
                    shape = RoundedCornerShape(4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                ) {
                    Text("మళ్లీ ప్రయత్నించండి")
                }
            }
        }
        return
    }

    val pagerState = rememberPagerState(initialPage = 0, pageCount = { videos.size })

    LaunchedEffect(pagerState.currentPage) {
        onResetPause()
    }

    LaunchedEffect(selectedCategory, videos.size) {
        if (pagerState.currentPage >= videos.size && videos.isNotEmpty()) {
            pagerState.scrollToPage(0)
        }
    }

    VerticalPager(
        state = pagerState,
        key = { page -> videos.getOrNull(page)?.id ?: page },
        beyondViewportPageCount = 0,
        modifier = modifier.fillMaxWidth(),
    ) { page ->
        val video = videos[page]
        val isCurrent = pagerState.currentPage == page && !suspendPlayback
        val isYouTube = video.sourceType == VideoSourceType.YOUTUBE
        val isPlaying = isCurrent && !pausedByUser

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black),
        ) {
            if (video.isPreviewOnly || video.videoUrl.isBlank()) {
                val posterModel: Any = video.thumbnailUrl.takeIf { it.isNotBlank() }
                    ?: video.localDrawableRes
                    ?: R.drawable.ic_aadhya_logo
                AsyncImage(
                    model = ImageRequest.Builder(context)
                        .data(posterModel)
                        .crossfade(true)
                        .build(),
                    contentDescription = video.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color.Black.copy(alpha = 0.45f)),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(
                        modifier = Modifier
                            .padding(horizontal = 28.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(DarkNavy.copy(alpha = 0.92f))
                            .border(1.dp, GoldAccent.copy(alpha = 0.5f), RoundedCornerShape(6.dp))
                            .padding(18.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        EditorialTag(
                            text = "DEV SAMPLE",
                            containerColor = GoldAccent,
                            contentColor = InkPrimary,
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "నమూనా ప్రివ్యూ కార్డ్ — లైవ్ వీడియో ప్లేబ్యాక్ కోసం Firebase కనెక్ట్ చేసి Admin Desk › Video News లో YouTube, MP4 లేదా HLS లింక్ జోడించండి.",
                            style = MaterialTheme.typography.bodySmall,
                            color = PureWhite.copy(alpha = 0.9f),
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            } else {
                AadhyaVideoPlayer(
                    url = video.videoUrl,
                    posterUrl = video.thumbnailUrl,
                    active = isCurrent,
                    playWhenReady = isPlaying,
                    muted = muted,
                    loop = true,
                    useController = false,
                    isLive = false,
                    cropToFill = !isYouTube,
                    modifier = Modifier.fillMaxSize(),
                )
                if (!isYouTube) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .clickable(onClick = onTogglePause),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (pausedByUser && isCurrent) {
                            Box(
                                modifier = Modifier
                                    .size(58.dp)
                                    .clip(CircleShape)
                                    .background(Color.Black.copy(alpha = 0.6f))
                                    .border(1.dp, PureWhite.copy(alpha = 0.3f), CircleShape),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.PlayArrow,
                                    contentDescription = "ప్లే",
                                    tint = PureWhite,
                                    modifier = Modifier.size(32.dp),
                                )
                            }
                        }
                    }
                }
            }

            // Top overlay
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color.Black.copy(alpha = 0.72f), Color.Transparent),
                        ),
                    )
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (video.isPreviewOnly) {
                        EditorialTag(
                            text = "DEV SAMPLE",
                            containerColor = GoldAccent,
                            contentColor = InkPrimary,
                        )
                    }
                    if (video.isFeatured) {
                        EditorialTag(
                            text = "ప్రత్యేకం",
                            containerColor = NewsRed,
                            contentColor = PureWhite,
                        )
                    }
                    EditorialTag(
                        text = video.categoryName,
                        containerColor = DarkNavy.copy(alpha = 0.85f),
                        contentColor = PureWhite,
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (video.duration.isNotBlank()) {
                        EditorialTag(
                            text = video.duration,
                            containerColor = Color.Black.copy(alpha = 0.65f),
                            contentColor = PureWhite,
                        )
                    }
                    EditorialTag(
                        text = "${page + 1} / ${videos.size}",
                        containerColor = Color.Black.copy(alpha = 0.65f),
                        contentColor = PureWhite,
                    )
                }
            }

            // Right action rail
            Column(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 12.dp, bottom = 108.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                if (!isYouTube && !video.isPreviewOnly && video.videoUrl.isNotBlank()) {
                    ReelActionButton(
                        icon = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                        contentDescription = if (isPlaying) "పాజ్" else "ప్లే",
                        onClick = onTogglePause,
                    )
                }
                if (!video.isPreviewOnly && video.videoUrl.isNotBlank()) {
                    ReelActionButton(
                        icon = if (muted) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                        contentDescription = if (muted) "శబ్దం ఆన్" else "మ్యూట్",
                        onClick = onToggleMute,
                    )
                }
                ReelActionButton(
                    icon = Icons.Rounded.ClosedCaption,
                    contentDescription = "వివరణ",
                    highlighted = showCaptions,
                    onClick = onToggleCaptions,
                )
                if (!video.isPreviewOnly && video.videoUrl.isNotBlank()) {
                    ReelActionButton(
                        icon = Icons.Rounded.Fullscreen,
                        contentDescription = "ఫుల్ స్క్రీన్",
                        onClick = { onOpenFullscreen(video) },
                    )
                }
                ReelActionButton(
                    icon = Icons.Rounded.Share,
                    contentDescription = "షేర్",
                    onClick = { onShare(video) },
                )
                val ytId = video.youtubeId
                if (ytId != null) {
                    ReelActionButton(
                        icon = Icons.Rounded.OpenInNew,
                        contentDescription = "YouTubeలో తెరవండి",
                        onClick = {
                            val uri = Uri.parse(MediaUrlHelper.buildYouTubeWatchUrl(ytId))
                            runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                        },
                    )
                }
            }

            // Bottom gradient caption overlay
            Column(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color.Transparent,
                                Color.Black.copy(alpha = 0.72f),
                                Color.Black.copy(alpha = 0.94f),
                            ),
                        ),
                    )
                    .padding(start = 14.dp, end = 68.dp, top = 42.dp, bottom = 16.dp),
            ) {
                Text(
                    text = video.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = PureWhite,
                    fontWeight = FontWeight.Bold,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                if (showCaptions && video.description.isNotBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = video.description,
                        style = MaterialTheme.typography.bodySmall,
                        color = PureWhite.copy(alpha = 0.85f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(modifier = Modifier.height(6.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        text = video.reporterName,
                        style = MaterialTheme.typography.labelSmall,
                        color = PureWhite.copy(alpha = 0.92f),
                        fontWeight = FontWeight.SemiBold,
                    )
                    if (video.publishedLabel.isNotBlank()) {
                        Text(
                            text = "· ${video.publishedLabel}",
                            style = MaterialTheme.typography.labelSmall,
                            color = PureWhite.copy(alpha = 0.7f),
                        )
                    }
                    if (video.viewsCount > 0L) {
                        Text(
                            text = "·",
                            style = MaterialTheme.typography.labelSmall,
                            color = PureWhite.copy(alpha = 0.7f),
                        )
                        Icon(
                            imageVector = Icons.Rounded.Visibility,
                            contentDescription = null,
                            tint = PureWhite.copy(alpha = 0.7f),
                            modifier = Modifier.size(12.dp),
                        )
                        Text(
                            text = MediaUrlHelper.formatCompactViews(video.viewsCount),
                            style = MaterialTheme.typography.labelSmall,
                            color = PureWhite.copy(alpha = 0.75f),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ReelActionButton(
    icon: ImageVector,
    contentDescription: String,
    highlighted: Boolean = false,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(40.dp)
            .clip(RoundedCornerShape(6.dp))
            .background(if (highlighted) NewsRed.copy(alpha = 0.92f) else Color.Black.copy(alpha = 0.6f))
            .border(
                1.dp,
                if (highlighted) NewsRed else PureWhite.copy(alpha = 0.25f),
                RoundedCornerShape(6.dp),
            )
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDescription,
            tint = PureWhite,
            modifier = Modifier.size(20.dp),
        )
    }
}

@Composable
private fun LiveTvSection(
    channels: List<LiveTvChannel>,
    activeChannel: LiveTvChannel?,
    isLoading: Boolean,
    muted: Boolean,
    playing: Boolean,
    suspendPlayback: Boolean,
    onSelectChannel: (LiveTvChannel) -> Unit,
    onToggleMute: () -> Unit,
    onOpenFullscreen: () -> Unit,
    onBrowseVideos: () -> Unit,
    onRefresh: () -> Unit,
    onShare: (LiveTvChannel) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current

    LazyColumn(
        modifier = modifier.fillMaxWidth(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        if (isLoading && channels.isEmpty()) {
            item(key = "live_loading") {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f)
                        .clip(RoundedCornerShape(8.dp))
                        .background(DarkNavy),
                    contentAlignment = Alignment.Center,
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Icon(
                            imageVector = Icons.Rounded.Radio,
                            contentDescription = null,
                            tint = NewsRed,
                            modifier = Modifier.size(30.dp),
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "లైవ్ టీవీ స్ట్రీమ్ తనిఖీ చేస్తోంది...",
                            style = MaterialTheme.typography.bodySmall,
                            color = PureWhite.copy(alpha = 0.8f),
                        )
                    }
                }
            }
            return@LazyColumn
        }

        if (activeChannel == null) {
            item(key = "live_offline") {
                Surface(
                    color = DarkNavy,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(1.dp, NavyBorder, RoundedCornerShape(8.dp)),
                ) {
                    Column(
                        modifier = Modifier.padding(horizontal = 24.dp, vertical = 32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Image(
                            painter = painterResource(R.drawable.ic_aadhya_logo),
                            contentDescription = "AADHYA NEWS",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(64.dp)
                                .clip(RoundedCornerShape(6.dp))
                                .border(1.dp, GoldAccent.copy(alpha = 0.6f), RoundedCornerShape(6.dp)),
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        EditorialTag(
                            text = "OFF AIR",
                            containerColor = PureWhite.copy(alpha = 0.14f),
                            contentColor = PureWhite.copy(alpha = 0.85f),
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "ప్రస్తుతం లైవ్ ప్రసారం ఆఫ్‌లైన్‌లో ఉంది",
                            style = MaterialTheme.typography.titleMedium,
                            color = PureWhite,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "ఆధ్య న్యూస్ ఎడిటోరియల్ డెస్క్ Admin Desk › Live TV ద్వారా ఛానెల్‌ను ప్రారంభించిన వెంటనే ఇక్కడ ప్రత్యక్ష ప్రసారం కనిపిస్తుంది.",
                            style = MaterialTheme.typography.bodySmall,
                            color = PureWhite.copy(alpha = 0.78f),
                            textAlign = TextAlign.Center,
                        )
                        Spacer(modifier = Modifier.height(20.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                onClick = onRefresh,
                                shape = RoundedCornerShape(4.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                            ) {
                                Text("మళ్లీ తనిఖీ చేయండి")
                            }
                            OutlinedButton(
                                onClick = onBrowseVideos,
                                shape = RoundedCornerShape(4.dp),
                            ) {
                                Text("వీడియోలు", color = PureWhite)
                            }
                        }
                    }
                }
            }
            return@LazyColumn
        }

        item(key = "live_player") {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(8.dp))
                    .border(1.dp, NavyBorder, RoundedCornerShape(8.dp))
                    .background(Color.Black),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(16f / 9f),
                ) {
                    AadhyaVideoPlayer(
                        url = activeChannel.streamUrl,
                        explicitStreamType = activeChannel.streamType,
                        posterUrl = activeChannel.thumbnailUrl,
                        active = !suspendPlayback,
                        playWhenReady = playing,
                        muted = muted,
                        useController = activeChannel.sourceType != VideoSourceType.YOUTUBE,
                        isLive = true,
                        cropToFill = false,
                        modifier = Modifier.fillMaxSize(),
                    )
                    Row(
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        EditorialTag(
                            text = "● LIVE",
                            containerColor = NewsRed,
                            contentColor = PureWhite,
                        )
                        EditorialTag(
                            text = activeChannel.channelName,
                            containerColor = Color.Black.copy(alpha = 0.72f),
                            contentColor = PureWhite,
                        )
                    }
                    Row(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        ReelActionButton(
                            icon = if (muted) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                            contentDescription = if (muted) "శబ్దం ఆన్" else "మ్యూట్",
                            onClick = onToggleMute,
                        )
                        ReelActionButton(
                            icon = Icons.Rounded.Fullscreen,
                            contentDescription = "ఫుల్ స్క్రీన్",
                            onClick = onOpenFullscreen,
                        )
                    }
                }

                if (activeChannel.tickerText.isNotBlank()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(DarkNavy),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .background(NewsRed)
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                        ) {
                            Text(
                                text = "LIVE TICKER",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = PureWhite,
                            )
                        }
                        Text(
                            text = activeChannel.tickerText,
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.SemiBold,
                            color = PureWhite,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                }
            }
        }

        item(key = "live_actions") {
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp)),
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text(
                            text = activeChannel.channelName,
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.weight(1f),
                        )
                        EditorialTag(
                            text = activeChannel.formatLabel,
                            containerColor = MaterialTheme.colorScheme.surfaceVariant,
                            contentColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onShare(activeChannel) },
                            shape = RoundedCornerShape(4.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Share,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("షేర్ చేయండి")
                        }
                        val ytId = activeChannel.youtubeId
                        if (ytId != null) {
                            OutlinedButton(
                                onClick = {
                                    val uri = Uri.parse(MediaUrlHelper.buildYouTubeWatchUrl(ytId))
                                    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                                },
                                shape = RoundedCornerShape(4.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.OpenInNew,
                                    contentDescription = null,
                                    tint = NewsRed,
                                    modifier = Modifier.size(15.dp),
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("YouTubeలో తెరవండి", color = NewsRed)
                            }
                        }
                    }
                }
            }
        }

        if (channels.size > 1) {
            item(key = "live_channels_header") {
                Text(
                    text = "ఇతర లైవ్ ఛానెళ్లు (${channels.size})",
                    style = MaterialTheme.typography.labelLarge,
                    color = NewsRed,
                    fontWeight = FontWeight.Bold,
                )
            }
            items(channels, key = { "ch_${it.id}" }) { ch ->
                val selected = ch.id == activeChannel.id
                Surface(
                    color = if (selected) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(6.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .border(
                            if (selected) 1.5.dp else 1.dp,
                            if (selected) NewsRed else MaterialTheme.colorScheme.outlineVariant,
                            RoundedCornerShape(6.dp),
                        )
                        .clickable { onSelectChannel(ch) },
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = ch.channelName,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = ch.formatLabel + if (ch.isPrimary) " · Primary" else "",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                        EditorialTag(
                            text = "LIVE",
                            containerColor = NewsRed,
                            contentColor = PureWhite,
                        )
                    }
                }
            }
        }

        item(key = "live_broadcast_info") {
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(8.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp)),
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Text(
                        text = "ప్రసార వివరాలు & షెడ్యూల్",
                        style = MaterialTheme.typography.labelLarge,
                        color = NewsRed,
                        fontWeight = FontWeight.Bold,
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "ఈ లైవ్ ప్రసారాన్ని ఆధ్య న్యూస్ Admin Desk › Live TV ద్వారా నేరుగా నియంత్రిస్తారు. ప్రత్యేక కార్యక్రమాల సమయాలు మరియు బ్రేకింగ్ బులెటిన్‌లు లైవ్ టిక్కర్ మరియు పుష్ నోటిఫికేషన్లలో ప్రకటించబడతాయి.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun FullscreenVideoDialog(
    title: String,
    url: String,
    posterUrl: String?,
    explicitStreamType: String?,
    muted: Boolean,
    isLive: Boolean,
    onDismiss: () -> Unit,
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black)
                .statusBarsPadding()
                .navigationBarsPadding(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (isLive) {
                    EditorialTag(
                        text = "LIVE",
                        containerColor = NewsRed,
                        contentColor = PureWhite,
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                }
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleSmall,
                    color = PureWhite,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
                IconButton(onClick = onDismiss) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = "మూసివేయి",
                        tint = PureWhite,
                    )
                }
            }
            AadhyaVideoPlayer(
                url = url,
                explicitStreamType = explicitStreamType,
                posterUrl = posterUrl,
                active = true,
                playWhenReady = true,
                muted = muted,
                useController = MediaUrlHelper.classifyUrl(url, explicitStreamType) != VideoSourceType.YOUTUBE,
                isLive = isLive,
                cropToFill = false,
                showOpenYouTubeButton = true,
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
            )
        }
    }
}
