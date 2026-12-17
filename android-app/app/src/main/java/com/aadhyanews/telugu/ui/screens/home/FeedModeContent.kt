package com.aadhyanews.telugu.ui.screens.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.ui.components.BreakingNewsBanner
import com.aadhyanews.telugu.ui.components.FeaturedNewsCard
import com.aadhyanews.telugu.ui.components.FeedArticleRow
import com.aadhyanews.telugu.ui.components.SectionHeader
import com.aadhyanews.telugu.ui.components.TrendingNewsRow
import com.aadhyanews.telugu.ui.theme.NewsRed

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedModeContent(
    uiState: HomeUiState,
    onRefresh: () -> Unit,
    onLoadMore: () -> Unit,
    onOpenArticle: (NewsArticle) -> Unit,
    onToggleBookmark: (String) -> Unit,
    onShare: (NewsArticle) -> Unit,
    modifier: Modifier = Modifier,
) {
    val articles = uiState.filteredArticles
    val showEditorialSections = uiState.selectedCategoryId == "latest" && uiState.searchQuery.isBlank()
    val breaking = uiState.breakingArticles.firstOrNull()
    val featured = if (showEditorialSections) uiState.featuredArticles else emptyList()
    val trending = if (showEditorialSections) uiState.trendingArticles else emptyList()

    PullToRefreshBox(
        isRefreshing = uiState.isRefreshing,
        onRefresh = onRefresh,
        modifier = modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (breaking != null) {
                item(key = "breaking_banner_${breaking.id}") {
                    BreakingNewsBanner(
                        article = breaking,
                        onClick = { onOpenArticle(breaking) },
                    )
                }
            }

            if (featured.isNotEmpty()) {
                item(key = "featured_header") {
                    Spacer(modifier = Modifier.height(4.dp))
                    SectionHeader(titleTe = "ప్రధాన వార్తలు")
                }
                item(key = "featured_carousel") {
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        items(featured, key = { "feat_${it.id}" }) { article ->
                            FeaturedNewsCard(
                                article = article,
                                onClick = { onOpenArticle(article) },
                            )
                        }
                    }
                }
            }

            if (trending.isNotEmpty()) {
                item(key = "trending_section") {
                    Spacer(modifier = Modifier.height(4.dp))
                    SectionHeader(titleTe = "ట్రెండింగ్")
                    Spacer(modifier = Modifier.height(8.dp))
                    Surface(
                        color = MaterialTheme.colorScheme.surface,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        androidx.compose.foundation.layout.Column {
                            trending.forEachIndexed { index, article ->
                                TrendingNewsRow(
                                    rank = index + 1,
                                    article = article,
                                    onClick = { onOpenArticle(article) },
                                )
                                if (index < trending.lastIndex) {
                                    HorizontalDivider(
                                        thickness = 0.75.dp,
                                        color = MaterialTheme.colorScheme.outlineVariant,
                                        modifier = Modifier.padding(horizontal = 16.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }

            item(key = "latest_header") {
                Spacer(modifier = Modifier.height(4.dp))
                SectionHeader(
                    titleTe = if (uiState.searchQuery.isNotBlank()) {
                        "ఫలితాలు (${articles.size})"
                    } else {
                        uiState.selectedCategoryLabel()
                    },
                    trailingText = "${articles.size} వార్తలు",
                )
            }

            itemsIndexed(articles, key = { _, item -> item.id }) { _, article ->
                FeedArticleRow(
                    article = article,
                    onClick = { onOpenArticle(article) },
                    onToggleBookmark = { onToggleBookmark(article.id) },
                    onShare = { onShare(article) },
                )
            }

            if (uiState.isLoadingMore || uiState.hasMore) {
                item(key = "load_more") {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 8.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (uiState.isLoadingMore) {
                            CircularProgressIndicator(
                                color = NewsRed,
                                strokeWidth = 2.5.dp,
                                modifier = Modifier.size(28.dp),
                            )
                        } else {
                            OutlinedButton(
                                onClick = onLoadMore,
                                shape = RoundedCornerShape(4.dp),
                            ) {
                                Text(
                                    text = "మరిన్ని వార్తలు చూడండి",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = NewsRed,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
