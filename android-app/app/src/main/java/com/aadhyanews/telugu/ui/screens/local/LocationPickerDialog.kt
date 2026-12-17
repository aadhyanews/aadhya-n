package com.aadhyanews.telugu.ui.screens.local

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowDropDown
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.aadhyanews.telugu.data.model.AppLanguage
import com.aadhyanews.telugu.data.model.LocationDirectory
import com.aadhyanews.telugu.data.model.LocationLevel
import com.aadhyanews.telugu.data.model.SelectedLocation
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite

@Composable
fun LocationCascadeForm(
    directory: LocationDirectory,
    value: SelectedLocation,
    language: AppLanguage,
    isLoading: Boolean,
    onChange: (SelectedLocation) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (!value.isEmpty) {
            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant,
                shape = RoundedCornerShape(6.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(6.dp)),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.LocationOn,
                        contentDescription = null,
                        tint = NewsRed,
                        modifier = Modifier.size(16.dp),
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = value.formatBreadcrumb(),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    TextButton(onClick = { onChange(SelectedLocation.EMPTY) }) {
                        Text(
                            text = "క్లియర్",
                            style = MaterialTheme.typography.labelSmall,
                            color = NewsRed,
                            fontWeight = FontWeight.Bold,
                        )
                    }
                }
            }
        }

        if (isLoading && directory.states.isEmpty()) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(vertical = 12.dp),
            ) {
                CircularProgressIndicator(
                    color = NewsRed,
                    strokeWidth = 2.dp,
                    modifier = Modifier.size(18.dp),
                )
                Spacer(modifier = Modifier.width(10.dp))
                Text(
                    text = "ప్రాంతాల జాబితా లోడ్ అవుతోంది...",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        } else {
            LocationLevel.entries.forEach { level ->
                val parentLevel = level.parentLevel()
                val parentId = value.parentIdFor(level)
                val options = directory.childrenOf(level, parentId)
                val isParentSelected = parentLevel == null || parentId.isNotBlank()
                val enabled = isParentSelected && options.isNotEmpty()
                val currentId = value.idFor(level)
                val currentName = options.firstOrNull { it.id == currentId }?.displayName(language)
                    ?: value.nameFor(level)
                var expanded by remember(level, parentId) { mutableStateOf(false) }

                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = if (language == AppLanguage.ENGLISH) {
                            "${level.labelEn} (${level.labelTe})"
                        } else {
                            level.labelTe
                        },
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Box(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .alpha(if (enabled) 1f else 0.55f)
                                .clip(RoundedCornerShape(6.dp))
                                .background(MaterialTheme.colorScheme.surface)
                                .border(
                                    width = 1.dp,
                                    color = if (currentId.isNotBlank()) NewsRed.copy(alpha = 0.7f) else MaterialTheme.colorScheme.outline,
                                    shape = RoundedCornerShape(6.dp),
                                )
                                .clickable(enabled = enabled) { expanded = true }
                                .padding(horizontal = 12.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = when {
                                    currentName.isNotBlank() -> currentName
                                    !isParentSelected && parentLevel != null ->
                                        "ముందుగా ${parentLevel.label(language)} ఎంచుకోండి"
                                    options.isEmpty() -> "జాబితాలో నమోదు కాలేదు"
                                    else -> "అన్నీ (${level.label(language)} ఎంచుకోండి)"
                                },
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (currentName.isNotBlank()) {
                                    MaterialTheme.colorScheme.onSurface
                                } else {
                                    MaterialTheme.colorScheme.onSurfaceVariant
                                },
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                            Icon(
                                imageVector = Icons.Rounded.ArrowDropDown,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }

                        DropdownMenu(
                            expanded = expanded,
                            onDismissRequest = { expanded = false },
                            modifier = Modifier
                                .fillMaxWidth(0.82f)
                                .heightIn(max = 280.dp)
                                .background(MaterialTheme.colorScheme.surface),
                        ) {
                            DropdownMenuItem(
                                text = {
                                    Text(
                                        text = "— అన్నీ / ఎంపిక వద్దు —",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    )
                                },
                                onClick = {
                                    expanded = false
                                    onChange(value.withSelection(level, null, language))
                                },
                            )
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                            options.forEach { node ->
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            text = if (node.nameEn.isNotBlank() && node.nameEn != node.nameTe) {
                                                "${node.displayName(language)} · ${if (language == AppLanguage.ENGLISH) node.nameTe else node.nameEn}"
                                            } else {
                                                node.displayName(language)
                                            },
                                            style = MaterialTheme.typography.bodyMedium,
                                            color = if (node.id == currentId) NewsRed else MaterialTheme.colorScheme.onSurface,
                                            fontWeight = if (node.id == currentId) FontWeight.Bold else FontWeight.Normal,
                                        )
                                    },
                                    onClick = {
                                        expanded = false
                                        onChange(value.withSelection(level, node, language))
                                    },
                                )
                            }
                        }
                    }
                }
            }
        }

        if (directory.isReferenceFallback) {
            Text(
                text = "గమనిక: ప్రస్తుతం అంతర్నిర్మిత తెలంగాణ/ఆంధ్రప్రదేశ్ ప్రాథమిక జాబితా చూపబడుతోంది. అడ్మిన్ డెస్క్‌లో ప్రాంతాలు జోడించగానే అవి ఆటోమేటిక్‌గా అప్‌డేట్ అవుతాయి.",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
fun LocationPickerDialog(
    directory: LocationDirectory,
    initialValue: SelectedLocation,
    language: AppLanguage,
    isLoading: Boolean,
    onDismiss: () -> Unit,
    onSave: (SelectedLocation) -> Unit,
) {
    var draft by remember(initialValue) { mutableStateOf(initialValue) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        Surface(
            color = MaterialTheme.colorScheme.background,
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 24.dp),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(DarkNavy)
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(
                            imageVector = Icons.Rounded.LocationOn,
                            contentDescription = null,
                            tint = NewsRed,
                            modifier = Modifier.size(20.dp),
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Column {
                            Text(
                                text = "మీ ప్రాంతం ఎంచుకోండి",
                                style = MaterialTheme.typography.titleMedium,
                                color = PureWhite,
                            )
                            Text(
                                text = "రాష్ట్రం › జిల్లా › నియోజకవర్గం › మండలం › గ్రామం",
                                style = MaterialTheme.typography.labelSmall,
                                color = PureWhite.copy(alpha = 0.78f),
                            )
                        }
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(
                            imageVector = Icons.Rounded.Close,
                            contentDescription = "మూసివేయి",
                            tint = PureWhite,
                        )
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(2.5.dp)
                        .background(NewsRed),
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f, fill = false)
                        .heightIn(max = 460.dp)
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp),
                ) {
                    LocationCascadeForm(
                        directory = directory,
                        value = draft,
                        language = language,
                        isLoading = isLoading,
                        onChange = { draft = it },
                    )
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        shape = RoundedCornerShape(4.dp),
                        modifier = Modifier.weight(1f),
                    ) {
                        Text(text = "రద్దు", style = MaterialTheme.typography.labelLarge)
                    }
                    Button(
                        onClick = { onSave(draft) },
                        shape = RoundedCornerShape(4.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                        modifier = Modifier.weight(1.4f),
                    ) {
                        Text(text = "ప్రాంతం సేవ్ చేయండి", style = MaterialTheme.typography.labelLarge)
                    }
                }
            }
        }
    }
}
