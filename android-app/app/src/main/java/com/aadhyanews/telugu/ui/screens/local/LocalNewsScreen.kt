package com.aadhyanews.telugu.ui.screens.local

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.aadhyanews.telugu.data.model.LocationLevel
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.ui.components.FeedArticleRow
import com.aadhyanews.telugu.ui.screens.home.HomeUiState
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.GoldAccent
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite

@Composable
fun LocalNewsScreen(
    uiState: HomeUiState,
    onOpenLocationPicker: () -> Unit,
    onSelectScope: (LocationLevel?) -> Unit,
    onOpenArticle: (NewsArticle) -> Unit,
    onToggleBookmark: (String) -> Unit,
    onShare: (NewsArticle) -> Unit,
    modifier: Modifier = Modifier,
) {
    val location = uiState.preferences.location
    val selectedLevels = location.selectedLevels()
    val activeScope = uiState.localScope
    val filtered = uiState.localFilteredArticles

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background),
        contentPadding = PaddingValues(bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Selected area header card
        item(key = "local_header") {
            Surface(
                color = DarkNavy,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 16.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f),
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.LocationOn,
                                contentDescription = null,
                                tint = NewsRed,
                                modifier = Modifier.size(20.dp),
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "స్థానిక వార్తలు · HYPERLOCAL",
                                style = MaterialTheme.typography.labelSmall,
                                color = GoldAccent,
                                fontWeight = FontWeight.Bold,
                            )
                        }
                        Surface(
                            color = NewsRed,
                            shape = RoundedCornerShape(4.dp),
                            modifier = Modifier.clickable(onClick = onOpenLocationPicker),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Tune,
                                    contentDescription = null,
                                    tint = PureWhite,
                                    modifier = Modifier.size(14.dp),
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = if (location.isEmpty) "ఎంచుకోండి" else "ప్రాంతం మార్చు",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = PureWhite,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))

                    Text(
                        text = location.formatLabel(),
                        style = MaterialTheme.typography.titleLarge,
                        color = PureWhite,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )

                    val breadcrumb = location.formatBreadcrumb()
                    if (breadcrumb.isNotBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = breadcrumb,
                            style = MaterialTheme.typography.bodySmall,
                            color = PureWhite.copy(alpha = 0.78f),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    } else {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "మీ రాష్ట్రం, జిల్లా, నియోజకవర్గం, మండలం లేదా గ్రామాన్ని ఎంచుకుని స్థానిక వార్తలను చూడండి.",
                            style = MaterialTheme.typography.bodySmall,
                            color = PureWhite.copy(alpha = 0.78f),
                        )
                    }
                }
            }
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.5.dp)
                    .background(NewsRed),
            )
        }

        // Scope zoom-level chips
        if (selectedLevels.isNotEmpty()) {
            item(key = "local_scope_chips") {
                LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    item(key = "scope_all") {
                        ScopeChip(
                            label = "అన్నీ (${uiState.articles.size})",
                            selected = activeScope == null,
                            onClick = { onSelectScope(null) },
                        )
                    }
                    items(selectedLevels, key = { it.name }) { level ->
                        val label = location.nameFor(level).ifBlank { level.labelTe }
                        ScopeChip(
                            label = label,
                            selected = activeScope == level,
                            onClick = { onSelectScope(level) },
                        )
                    }
                }
            }
        }

        // Result count bar
        item(key = "local_count") {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = if (activeScope == null) {
                        "అన్ని ప్రాంతాల వార్తలు"
                    } else {
                        "${location.nameFor(activeScope).ifBlank { activeScope.labelTe }} వార్తలు"
                    },
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onBackground,
                )
                Text(
                    text = "${filtered.size} వార్తలు",
                    style = MaterialTheme.typography.labelMedium,
                    color = NewsRed,
                    fontWeight = FontWeight.Bold,
                )
            }
        }

        if (filtered.isEmpty()) {
            item(key = "local_empty") {
                val broaderLevel: LocationLevel? = activeScope?.let { scope ->
                    val idx = selectedLevels.indexOf(scope)
                    if (idx > 0) selectedLevels[idx - 1] else null
                }
                Surface(
                    color = MaterialTheme.colorScheme.surface,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp)
                        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(8.dp)),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.LocationOn,
                            contentDescription = null,
                            tint = NewsRed,
                            modifier = Modifier.size(36.dp),
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = "ఈ ప్రాంతంలో ప్రస్తుతం వార్తలు లేవు",
                            style = MaterialTheme.typography.titleMedium,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = if (activeScope != null) {
                                "${location.nameFor(activeScope).ifBlank { activeScope.labelTe }} స్థాయిలో ఇంకా ప్రచురించిన వార్తలు కనిపించలేదు. సమీప పెద్ద ప్రాంతాన్ని చూడండి."
                            } else {
                                "ప్రస్తుతం ప్రచురించిన వార్తలు ఏవీ అందుబాటులో లేవు."
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        if (broaderLevel != null) {
                            val broaderName = location.nameFor(broaderLevel).ifBlank { broaderLevel.labelTe }
                            Button(
                                onClick = { onSelectScope(broaderLevel) },
                                shape = RoundedCornerShape(4.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                            ) {
                                Text(text = "$broaderName వార్తలు చూడండి", style = MaterialTheme.typography.labelLarge)
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                        }
                        if (activeScope != null) {
                            OutlinedButton(
                                onClick = { onSelectScope(null) },
                                shape = RoundedCornerShape(4.dp),
                            ) {
                                Text(text = "అన్ని ప్రాంతాల వార్తలు చూడండి", style = MaterialTheme.typography.labelLarge)
                            }
                        } else {
                            Button(
                                onClick = onOpenLocationPicker,
                                shape = RoundedCornerShape(4.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                            ) {
                                Text(text = "ప్రాంతం ఎంచుకోండి", style = MaterialTheme.typography.labelLarge)
                            }
                        }
                    }
                }
            }
        } else {
            items(filtered, key = { "loc_${it.id}" }) { article ->
                FeedArticleRow(
                    article = article,
                    onClick = { onOpenArticle(article) },
                    onToggleBookmark = { onToggleBookmark(article.id) },
                    onShare = { onShare(article) },
                )
            }
        }
    }
}

@Composable
private fun ScopeChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(if (selected) NewsRed else MaterialTheme.colorScheme.surface)
            .border(
                width = 1.dp,
                color = if (selected) NewsRed else MaterialTheme.colorScheme.outline,
                shape = RoundedCornerShape(4.dp),
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 7.dp),
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium,
            color = if (selected) PureWhite else MaterialTheme.colorScheme.onSurface,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            maxLines = 1,
        )
    }
}
