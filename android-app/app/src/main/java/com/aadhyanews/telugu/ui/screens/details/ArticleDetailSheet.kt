package com.aadhyanews.telugu.ui.screens.details

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Radio
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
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
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.UserPreferences
import com.aadhyanews.telugu.data.notifications.FcmTopicCatalog
import com.aadhyanews.telugu.ui.components.AadhyaVideoPlayer
import com.aadhyanews.telugu.ui.components.EditorialTag
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.GoldAccent
import com.aadhyanews.telugu.ui.theme.InkPrimary
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite

@Composable
fun ArticleDetailDialog(
    article: NewsArticle,
    isSpeaking: Boolean,
    isReported: Boolean,
    onDismiss: () -> Unit,
    onDecreaseFont: () -> Unit,
    onIncreaseFont: () -> Unit,
    onToggleLike: () -> Unit,
    onToggleBookmark: () -> Unit,
    onShare: () -> Unit,
    onToggleAudio: () -> Unit,
    onReport: () -> Unit,
) {
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.surface,
            contentColor = MaterialTheme.colorScheme.onSurface,
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                // Top reader toolbar
                Column(modifier = Modifier.fillMaxWidth().statusBarsPadding()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(54.dp)
                            .padding(horizontal = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        IconButton(onClick = onDismiss) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = "మూసివేయి",
                            )
                        }
                        Text(
                            text = article.categoryNameTe,
                            style = MaterialTheme.typography.titleSmall,
                            color = NewsRed,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                        FontStepButton(label = "A-", onClick = onDecreaseFont)
                        Spacer(modifier = Modifier.width(4.dp))
                        FontStepButton(label = "A+", onClick = onIncreaseFont)
                        IconButton(onClick = onToggleAudio) {
                            Icon(
                                imageVector = if (isSpeaking) Icons.Rounded.Stop else Icons.Rounded.VolumeUp,
                                contentDescription = if (isSpeaking) "ఆపు" else "వినండి",
                                tint = if (isSpeaking) NewsRed else MaterialTheme.colorScheme.onSurface,
                            )
                        }
                        IconButton(onClick = onToggleBookmark) {
                            Icon(
                                imageVector = if (article.isBookmarked) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                                contentDescription = "సేవ్",
                                tint = if (article.isBookmarked) NewsRed else MaterialTheme.colorScheme.onSurface,
                            )
                        }
                        IconButton(onClick = onShare) {
                            Icon(
                                imageVector = Icons.Rounded.Share,
                                contentDescription = "షేర్",
                            )
                        }
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }

                // Scrollable article content
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 18.dp, vertical = 16.dp),
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (article.isBreaking) {
                            EditorialTag(
                                text = "బ్రేకింగ్",
                                containerColor = NewsRed,
                                contentColor = PureWhite,
                            )
                        }
                        EditorialTag(
                            text = article.categoryNameTe,
                            containerColor = DarkNavy,
                            contentColor = PureWhite,
                        )
                        if (article.isSponsored) {
                            EditorialTag(
                                text = "స్పాన్సర్డ్",
                                containerColor = GoldAccent,
                                contentColor = InkPrimary,
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    Text(
                        text = article.title,
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(MaterialTheme.colorScheme.primaryContainer),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = article.reporterName.trim().take(1).ifEmpty { "ఆ" },
                                style = MaterialTheme.typography.labelLarge,
                                color = NewsRed,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = article.reporterName,
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    imageVector = Icons.Rounded.LocationOn,
                                    contentDescription = null,
                                    tint = NewsRed,
                                    modifier = Modifier.size(13.dp),
                                )
                                Spacer(modifier = Modifier.width(2.dp))
                                Text(
                                    text = "${article.locationLabel} · ${article.publishedLabel}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(16.dp))

                    val articleVideoUrl = article.videoUrl?.takeIf { it.isNotBlank() }
                    if (articleVideoUrl != null) {
                        AadhyaVideoPlayer(
                            url = articleVideoUrl,
                            posterUrl = article.primaryImageUrl,
                            active = true,
                            playWhenReady = false,
                            muted = true,
                            useController = true,
                            cropToFill = false,
                            showOpenYouTubeButton = true,
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(16f / 9f)
                                .clip(RoundedCornerShape(8.dp)),
                        )
                    } else {
                        val heroModel: Any = article.primaryImageUrl
                            ?: article.localDrawableRes
                            ?: R.drawable.ic_aadhya_logo

                        AsyncImage(
                            model = ImageRequest.Builder(LocalContext.current)
                                .data(heroModel)
                                .crossfade(true)
                                .build(),
                            contentDescription = article.title,
                            placeholder = painterResource(R.drawable.ic_aadhya_logo),
                            error = painterResource(R.drawable.ic_aadhya_logo),
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(16f / 10f)
                                .clip(RoundedCornerShape(8.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant),
                        )
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    val bodyText = article.fullDescription.ifBlank { article.shortDescription }
                    val paragraphs = bodyText.split(Regex("\\n{2,}")).filter { it.isNotBlank() }
                    if (paragraphs.isEmpty()) {
                        Text(
                            text = bodyText,
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                    } else {
                        paragraphs.forEachIndexed { idx, paragraph ->
                            Text(
                                text = paragraph.trim(),
                                style = MaterialTheme.typography.bodyLarge,
                                color = MaterialTheme.colorScheme.onSurface,
                            )
                            if (idx < paragraphs.lastIndex) {
                                Spacer(modifier = Modifier.height(14.dp))
                            }
                        }
                    }

                    // Secondary gallery images when present
                    if (article.imageUrls.size > 1) {
                        Spacer(modifier = Modifier.height(18.dp))
                        article.imageUrls.drop(1).forEach { extraUrl ->
                            AsyncImage(
                                model = ImageRequest.Builder(LocalContext.current)
                                    .data(extraUrl)
                                    .crossfade(true)
                                    .build(),
                                contentDescription = article.title,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(16f / 10f)
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(MaterialTheme.colorScheme.surfaceVariant),
                            )
                            Spacer(modifier = Modifier.height(12.dp))
                        }
                    }

                    Spacer(modifier = Modifier.height(22.dp))
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Spacer(modifier = Modifier.height(14.dp))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Button(
                            onClick = onToggleLike,
                            shape = RoundedCornerShape(4.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (article.isLiked) NewsRed else MaterialTheme.colorScheme.surfaceVariant,
                                contentColor = if (article.isLiked) PureWhite else MaterialTheme.colorScheme.onSurface,
                            ),
                            modifier = Modifier.weight(1f),
                        ) {
                            Icon(
                                imageVector = if (article.isLiked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "లైక్ (${article.likeCount})",
                                style = MaterialTheme.typography.labelLarge,
                            )
                        }

                        OutlinedButton(
                            onClick = onShare,
                            shape = RoundedCornerShape(4.dp),
                            modifier = Modifier.weight(1f),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Share,
                                contentDescription = null,
                                tint = NewsRed,
                                modifier = Modifier.size(16.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "షేర్ చేయండి",
                                style = MaterialTheme.typography.labelLarge,
                                color = NewsRed,
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    TextButton(
                        onClick = onReport,
                        modifier = Modifier.align(Alignment.CenterHorizontally),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Flag,
                            contentDescription = null,
                            tint = if (isReported) NewsRed else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (isReported) "నివేదిక నమోదైంది" else "తప్పుడు వార్తను నివేదించండి",
                            style = MaterialTheme.typography.labelMedium,
                            color = if (isReported) NewsRed else MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "${article.source} · ${BuildConfig.WEBSITE_URL.removePrefix("https://")}",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier
                            .align(Alignment.CenterHorizontally)
                            .navigationBarsPadding(),
                    )
                }
            }
        }
    }
}

@Composable
private fun FontStepButton(
    label: String,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(4.dp))
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(4.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
fun ReportNewsDialog(
    articleTitle: String,
    onDismiss: () -> Unit,
    onSubmit: (String) -> Unit,
) {
    val reasons = remember {
        listOf(
            "తప్పుడు సమాచారం",
            "శీర్షిక తప్పుదోవ పట్టిస్తోంది",
            "నకిలీ లేదా పాత వార్త",
            "అనుచితమైన చిత్రం లేదా కంటెంట్",
        )
    }
    var selectedReason by remember { mutableStateOf(reasons.first()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "వార్తను నివేదించండి",
                style = MaterialTheme.typography.titleMedium,
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = articleTitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(modifier = Modifier.height(8.dp))
                reasons.forEach { reason ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(4.dp))
                            .clickable { selectedReason = reason }
                            .padding(vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        RadioButton(
                            selected = selectedReason == reason,
                            onClick = { selectedReason = reason },
                            colors = RadioButtonDefaults.colors(selectedColor = NewsRed),
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = reason,
                            style = MaterialTheme.typography.bodyMedium,
                        )
                    }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = { onSubmit(selectedReason) },
                shape = RoundedCornerShape(4.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
            ) {
                Text("సమర్పించండి")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("రద్దు చేయండి")
            }
        },
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun NotificationsDialog(
    breakingArticles: List<NewsArticle>,
    liveChannels: List<LiveTvChannel> = emptyList(),
    preferences: UserPreferences = UserPreferences(),
    hasNotificationPermission: Boolean = true,
    onDismiss: () -> Unit,
    onOpenArticle: (NewsArticle) -> Unit,
    onOpenLiveTv: () -> Unit = {},
    onRequestNotificationPermission: () -> Unit = {},
) {
    val activeTopics = remember(preferences.notifications, preferences.location) {
        FcmTopicCatalog.activeTopicLabels(preferences)
    }
    val primaryLive = liveChannels.firstOrNull()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                text = "నోటిఫికేషన్లు & బ్రేకింగ్ అలర్ట్స్",
                style = MaterialTheme.typography.titleMedium,
            )
        },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (!hasNotificationPermission) {
                    Surface(
                        color = MaterialTheme.colorScheme.primaryContainer,
                        shape = RoundedCornerShape(6.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, NewsRed.copy(alpha = 0.5f), RoundedCornerShape(6.dp)),
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.NotificationsActive,
                                contentDescription = null,
                                tint = NewsRed,
                                modifier = Modifier.size(18.dp),
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(
                                text = "బ్రేకింగ్ అలర్ట్‌ల కోసం అనుమతి ఇవ్వండి.",
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.weight(1f),
                            )
                            TextButton(onClick = onRequestNotificationPermission) {
                                Text("అనుమతించు", color = NewsRed, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }

                if (primaryLive != null) {
                    Surface(
                        color = DarkNavy,
                        shape = RoundedCornerShape(6.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, NewsRed, RoundedCornerShape(6.dp))
                            .clickable {
                                onDismiss()
                                onOpenLiveTv()
                            },
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = Icons.Rounded.Radio,
                                        contentDescription = null,
                                        tint = NewsRed,
                                        modifier = Modifier.size(14.dp),
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = "LIVE NOW",
                                        fontSize = 10.sp,
                                        fontWeight = FontWeight.ExtraBold,
                                        color = PureWhite,
                                    )
                                }
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = primaryLive.channelName,
                                    style = MaterialTheme.typography.titleSmall,
                                    color = PureWhite,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                                if (primaryLive.tickerText.isNotBlank()) {
                                    Text(
                                        text = primaryLive.tickerText,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = PureWhite.copy(alpha = 0.78f),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.width(8.dp))
                            EditorialTag(
                                text = "చూడండి",
                                containerColor = NewsRed,
                                contentColor = PureWhite,
                            )
                        }
                    }
                }

                if (breakingArticles.isEmpty()) {
                    Text(
                        text = "ప్రస్తుతం కొత్త బ్రేకింగ్ న్యూస్ అలర్ట్‌లు లేవు.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                } else {
                    val displayed = breakingArticles.take(5)
                    displayed.forEachIndexed { idx, article ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(4.dp))
                                .clickable {
                                    onDismiss()
                                    onOpenArticle(article)
                                }
                                .padding(vertical = 4.dp),
                        ) {
                            Text(
                                text = "బ్రేకింగ్ · ${article.publishedLabel}",
                                style = MaterialTheme.typography.labelSmall,
                                color = NewsRed,
                                fontWeight = FontWeight.Bold,
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = article.title,
                                style = MaterialTheme.typography.titleSmall,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                        if (idx < displayed.lastIndex) {
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        }
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                Text(
                    text = "యాక్టివ్ FCM టాపిక్స్",
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    activeTopics.forEach { topic ->
                        EditorialTag(
                            text = topic.labelTe,
                            containerColor = MaterialTheme.colorScheme.surfaceVariant,
                            contentColor = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                Text(
                    text = "మీ నోటిఫికేషన్ ఎంపికలు Firebase Cloud Messaging (FCM) టాపిక్‌లతో సింక్ అవుతాయి (లైవ్ పుష్ డెలివరీకి app/google-services.json అవసరం).",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("మూసివేయి", color = NewsRed)
            }
        },
    )
}
