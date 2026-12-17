package com.aadhyanews.telugu.ui.screens.home

import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ViewDay
import androidx.compose.material.icons.rounded.ViewStream
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.model.ReadingMode
import com.aadhyanews.telugu.ui.components.EmptyOrErrorState
import com.aadhyanews.telugu.ui.components.FeedNewsSkeleton
import com.aadhyanews.telugu.ui.components.SwipeNewsSkeleton
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.GoldAccent
import com.aadhyanews.telugu.ui.theme.InkPrimary
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite

@Composable
fun HomeScreen(
    uiState: HomeUiState,
    onSelectCategory: (String) -> Unit,
    onSetReadingMode: (ReadingMode) -> Unit,
    onRefresh: () -> Unit,
    onRetry: () -> Unit,
    onClearFilters: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenArticle: (NewsArticle) -> Unit,
    onToggleLike: (String) -> Unit,
    onToggleBookmark: (String) -> Unit,
    onShare: (NewsArticle) -> Unit,
    onToggleAudio: (NewsArticle) -> Unit,
    onReport: (NewsArticle) -> Unit,
    modifier: Modifier = Modifier,
) {
    val categoryListState = rememberLazyListState()

    LaunchedEffect(uiState.selectedCategoryId, uiState.categories) {
        val index = uiState.categories.indexOfFirst { it.id == uiState.selectedCategoryId }
        if (index >= 0) {
            categoryListState.animateScrollToItem(index)
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
    ) {
        // Category underline strip + Swipe/Feed segmented toggle
        Surface(color = MaterialTheme.colorScheme.surface) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(44.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    LazyRow(
                        state = categoryListState,
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                        contentPadding = PaddingValues(horizontal = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        items(uiState.categories, key = { it.id }) { category ->
                            val selected = category.id == uiState.selectedCategoryId
                            Column(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .clickable { onSelectCategory(category.id) },
                                verticalArrangement = Arrangement.SpaceBetween,
                                horizontalAlignment = Alignment.CenterHorizontally,
                            ) {
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = category.nameTe,
                                    style = MaterialTheme.typography.labelLarge,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    color = if (selected) NewsRed else MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    modifier = Modifier.padding(horizontal = 2.dp),
                                )
                                Box(
                                    modifier = Modifier
                                        .width(if (selected) 28.dp else 0.dp)
                                        .height(2.5.dp)
                                        .background(if (selected) NewsRed else Color.Transparent),
                                )
                            }
                        }
                    }

                    Box(
                        modifier = Modifier
                            .width(1.dp)
                            .height(22.dp)
                            .background(MaterialTheme.colorScheme.outlineVariant),
                    )

                    ReadingModeToggle(
                        mode = uiState.preferences.readingMode,
                        onSelectMode = onSetReadingMode,
                        modifier = Modifier.padding(horizontal = 8.dp),
                    )
                }
                HorizontalDivider(thickness = 1.dp, color = MaterialTheme.colorScheme.outlineVariant)
            }
        }

        // Clearly labeled development-only sample data notice
        if (uiState.isDevSampleData) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(DarkNavy)
                    .padding(horizontal = 12.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(3.dp))
                        .background(GoldAccent)
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                ) {
                    Text(
                        text = "DEV SAMPLE",
                        color = InkPrimary,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                    )
                }
                Text(
                    text = uiState.noticeMessage
                        ?: "Development sample stories — connect app/google-services.json for live news.",
                    color = PureWhite.copy(alpha = 0.9f),
                    style = MaterialTheme.typography.labelSmall,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f),
                )
            }
        }

        // Main content area
        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            val filtered = uiState.filteredArticles
            when {
                uiState.isLoading -> {
                    if (uiState.preferences.readingMode == ReadingMode.SWIPE) {
                        SwipeNewsSkeleton()
                    } else {
                        FeedNewsSkeleton()
                    }
                }

                uiState.errorMessage != null && uiState.articles.isEmpty() -> {
                    EmptyOrErrorState(
                        title = "వార్తలను లోడ్ చేయలేకపోయాము",
                        subtitle = uiState.errorMessage,
                        isError = true,
                        actionLabel = "మళ్లీ ప్రయత్నించండి",
                        onAction = onRetry,
                    )
                }

                filtered.isEmpty() -> {
                    val hasFilters = uiState.selectedCategoryId != "latest" || uiState.searchQuery.isNotBlank()
                    EmptyOrErrorState(
                        title = if (hasFilters) "ఈ ఎంపికలో వార్తలు లేవు" else "ప్రస్తుతం వార్తలు అందుబాటులో లేవు",
                        subtitle = when {
                            hasFilters -> "మరో విభాగాన్ని ఎంచుకోండి లేదా శోధన పదాన్ని మార్చండి."
                            !uiState.noticeMessage.isNullOrBlank() -> uiState.noticeMessage
                            else -> "కొద్దిసేపటి తర్వాత మళ్లీ రీఫ్రెష్ చేసి చూడండి."
                        },
                        isError = false,
                        actionLabel = if (hasFilters) "అన్ని వార్తలు చూడు" else "రీఫ్రెష్ చేయండి",
                        onAction = if (hasFilters) onClearFilters else onRefresh,
                    )
                }

                else -> {
                    Crossfade(
                        targetState = uiState.preferences.readingMode,
                        label = "reading_mode_crossfade",
                    ) { mode ->
                        when (mode) {
                            ReadingMode.SWIPE -> SwipeModeContent(
                                articles = filtered,
                                resetKey = "${uiState.selectedCategoryId}|${uiState.searchQuery}",
                                speakingArticleId = uiState.speakingArticleId,
                                reportedArticleIds = uiState.reportedArticleIds,
                                isLoadingMore = uiState.isLoadingMore,
                                onReadFull = onOpenArticle,
                                onToggleLike = onToggleLike,
                                onToggleBookmark = onToggleBookmark,
                                onShare = onShare,
                                onToggleAudio = onToggleAudio,
                                onReport = onReport,
                                onLoadMore = onLoadMore,
                            )

                            ReadingMode.FEED -> FeedModeContent(
                                uiState = uiState,
                                onRefresh = onRefresh,
                                onLoadMore = onLoadMore,
                                onOpenArticle = onOpenArticle,
                                onToggleBookmark = onToggleBookmark,
                                onShare = onShare,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ReadingModeToggle(
    mode: ReadingMode,
    onSelectMode: (ReadingMode) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(4.dp))
            .background(MaterialTheme.colorScheme.surfaceVariant)
            .border(1.dp, MaterialTheme.colorScheme.outline, RoundedCornerShape(4.dp))
            .padding(2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        ModeSegment(
            label = "స్వైప్",
            icon = Icons.Rounded.ViewDay,
            selected = mode == ReadingMode.SWIPE,
            onClick = { onSelectMode(ReadingMode.SWIPE) },
        )
        ModeSegment(
            label = "ఫీడ్",
            icon = Icons.Rounded.ViewStream,
            selected = mode == ReadingMode.FEED,
            onClick = { onSelectMode(ReadingMode.FEED) },
        )
    }
}

@Composable
private fun ModeSegment(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(3.dp))
            .background(if (selected) NewsRed else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 7.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = label,
            tint = if (selected) PureWhite else MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(14.dp),
        )
        Text(
            text = label,
            fontSize = 10.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) PureWhite else MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
        )
    }
}
