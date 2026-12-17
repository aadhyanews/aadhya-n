package com.aadhyanews.telugu.ui.screens.home

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.ui.components.SwipeNewsCard
import com.aadhyanews.telugu.ui.theme.NewsRed

@Composable
fun SwipeModeContent(
    articles: List<NewsArticle>,
    resetKey: String,
    speakingArticleId: String?,
    reportedArticleIds: Set<String>,
    isLoadingMore: Boolean,
    onReadFull: (NewsArticle) -> Unit,
    onToggleLike: (String) -> Unit,
    onToggleBookmark: (String) -> Unit,
    onShare: (NewsArticle) -> Unit,
    onToggleAudio: (NewsArticle) -> Unit,
    onReport: (NewsArticle) -> Unit,
    onLoadMore: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val pagerState = rememberPagerState(
        initialPage = 0,
        pageCount = { articles.size },
    )

    LaunchedEffect(resetKey) {
        if (articles.isNotEmpty() && pagerState.currentPage != 0) {
            pagerState.scrollToPage(0)
        }
    }

    LaunchedEffect(pagerState.currentPage, articles.size) {
        if (articles.isNotEmpty() && pagerState.currentPage >= articles.size - 3) {
            onLoadMore()
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        VerticalPager(
            state = pagerState,
            key = { index -> articles.getOrNull(index)?.id ?: index },
            beyondViewportPageCount = 1,
            modifier = Modifier.fillMaxSize(),
        ) { page ->
            val article = articles[page]
            SwipeNewsCard(
                article = article,
                pageIndex = page,
                totalCount = articles.size,
                isSpeaking = speakingArticleId == article.id,
                isReported = article.id in reportedArticleIds,
                onReadFull = { onReadFull(article) },
                onToggleLike = { onToggleLike(article.id) },
                onToggleBookmark = { onToggleBookmark(article.id) },
                onShare = { onShare(article) },
                onToggleAudio = { onToggleAudio(article) },
                onReport = { onReport(article) },
            )
        }

        if (isLoadingMore) {
            LinearProgressIndicator(
                color = NewsRed,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth(),
            )
        }
    }
}
