package com.aadhyanews.telugu.ui.screens.onboarding

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.aadhyanews.telugu.R
import com.aadhyanews.telugu.data.model.AppLanguage
import com.aadhyanews.telugu.data.model.LocationDirectory
import com.aadhyanews.telugu.data.model.NotificationKey
import com.aadhyanews.telugu.data.model.NotificationPreferences
import com.aadhyanews.telugu.data.model.ReaderUser
import com.aadhyanews.telugu.data.model.SelectedLocation
import com.aadhyanews.telugu.ui.screens.local.LocationCascadeForm
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.GoldAccent
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite

private const val TOTAL_STEPS = 5

@Composable
fun OnboardingScreen(
    directory: LocationDirectory,
    isLocationsLoading: Boolean,
    initialLanguage: AppLanguage,
    initialLocation: SelectedLocation,
    initialNotifications: NotificationPreferences,
    currentUser: ReaderUser?,
    onOpenSignIn: () -> Unit,
    onComplete: (AppLanguage, SelectedLocation, NotificationPreferences) -> Unit,
) {
    var step by rememberSaveable { mutableIntStateOf(0) }
    var language by remember { mutableStateOf(initialLanguage) }
    var location by remember { mutableStateOf(initialLocation) }
    var notifications by remember { mutableStateOf(initialNotifications) }

    val progress by animateFloatAsState(
        targetValue = (step + 1).toFloat() / TOTAL_STEPS.toFloat(),
        animationSpec = tween(durationMillis = 260),
        label = "onboarding_progress",
    )

    val finish = { onComplete(language, location, notifications) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        // Top progress track
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(3.dp)
                .background(MaterialTheme.colorScheme.outlineVariant),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(progress)
                    .fillMaxHeight()
                    .background(NewsRed),
            )
        }

        // Header bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "${step + 1} / $TOTAL_STEPS",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontWeight = FontWeight.Bold,
            )
            TextButton(onClick = finish) {
                Text(
                    text = "దాటవేయి (Skip)",
                    style = MaterialTheme.typography.labelLarge,
                    color = NewsRed,
                    fontWeight = FontWeight.Bold,
                )
            }
        }

        // Scrollable step body
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 22.dp, vertical = 8.dp),
        ) {
            when (step) {
                0 -> WelcomeStep()
                1 -> LanguageStep(selected = language, onSelect = { language = it })
                2 -> LocationStep(
                    directory = directory,
                    location = location,
                    language = language,
                    isLoading = isLocationsLoading,
                    onChange = { location = it },
                )
                3 -> NotificationsStep(
                    prefs = notifications,
                    onToggle = { key -> notifications = notifications.toggle(key) },
                )
                4 -> AccountStep(
                    currentUser = currentUser,
                    onOpenSignIn = onOpenSignIn,
                    onFinish = finish,
                )
            }
        }

        if (step < TOTAL_STEPS - 1) {
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (step > 0) {
                    OutlinedButton(
                        onClick = { step = (step - 1).coerceAtLeast(0) },
                        shape = RoundedCornerShape(4.dp),
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp),
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(text = "వెనుకకు", style = MaterialTheme.typography.labelLarge)
                    }
                } else {
                    Spacer(modifier = Modifier.width(8.dp))
                }

                Button(
                    onClick = { step = (step + 1).coerceAtMost(TOTAL_STEPS - 1) },
                    shape = RoundedCornerShape(4.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                ) {
                    Text(
                        text = if (step == 0) "ప్రారంభించండి" else "తదుపరి",
                        style = MaterialTheme.typography.labelLarge,
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun StepTitleHeader(
    icon: ImageVector,
    title: String,
    subtitle: String,
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .clip(RoundedCornerShape(6.dp))
                .background(MaterialTheme.colorScheme.primaryContainer),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = NewsRed,
                modifier = Modifier.size(22.dp),
            )
        }
        Spacer(modifier = Modifier.width(12.dp))
        Column {
            Text(text = title, style = MaterialTheme.typography.titleLarge)
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun WelcomeStep() {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(
            modifier = Modifier
                .size(116.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(DarkNavy)
                .border(2.dp, GoldAccent.copy(alpha = 0.6f), RoundedCornerShape(8.dp)),
        ) {
            Image(
                painter = painterResource(R.drawable.ic_aadhya_logo),
                contentDescription = "AADHYA NEWS",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        }
        Spacer(modifier = Modifier.height(22.dp))
        Text(
            text = "AADHYA NEWS",
            color = NewsRed,
            fontSize = 13.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 3.sp,
        )
        Spacer(modifier = Modifier.height(6.dp))
        Text(
            text = "ఆధ్య న్యూస్‌కు స్వాగతం",
            style = MaterialTheme.typography.headlineMedium,
            textAlign = TextAlign.Center,
        )
        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = "తెలంగాణ మరియు ఆంధ్రప్రదేశ్‌లోని తాజా వార్తలు, 60 పదాల సంక్షిప్త కథనాలు మరియు మీ మండలం, గ్రామ స్థాయి స్థానిక సమాచారం ఒక్క స్వైప్‌లో.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        Spacer(modifier = Modifier.height(28.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            HighlightTile("స్వైప్ & ఫీడ్", "వేగవంతమైన వార్తలు", Modifier.weight(1f))
            HighlightTile("మీ ప్రాంతం", "గ్రామం వరకు కవరేజ్", Modifier.weight(1f))
            HighlightTile("తెలుగు ఆడియో", "వార్తలు వినండి", Modifier.weight(1f))
        }
    }
}

@Composable
private fun HighlightTile(title: String, subtitle: String, modifier: Modifier = Modifier) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(6.dp),
        modifier = modifier.border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(6.dp)),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.labelMedium,
                color = NewsRed,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(3.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun LanguageStep(
    selected: AppLanguage,
    onSelect: (AppLanguage) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        StepTitleHeader(
            icon = Icons.Rounded.Public,
            title = "భాషను ఎంచుకోండి",
            subtitle = "Choose your preferred reading language",
        )
        Spacer(modifier = Modifier.height(4.dp))
        AppLanguage.entries.forEach { option ->
            val active = option == selected
            Surface(
                color = if (active) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(6.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(
                        width = if (active) 1.5.dp else 1.dp,
                        color = if (active) NewsRed else MaterialTheme.colorScheme.outlineVariant,
                        shape = RoundedCornerShape(6.dp),
                    )
                    .clickable { onSelect(option) },
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = option.title, style = MaterialTheme.typography.titleSmall)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = option.subtitle,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .size(22.dp)
                            .clip(CircleShape)
                            .background(if (active) NewsRed else MaterialTheme.colorScheme.surface)
                            .border(
                                width = 1.dp,
                                color = if (active) NewsRed else MaterialTheme.colorScheme.outline,
                                shape = CircleShape,
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (active) {
                            Icon(
                                imageVector = Icons.Rounded.Check,
                                contentDescription = null,
                                tint = PureWhite,
                                modifier = Modifier.size(14.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LocationStep(
    directory: LocationDirectory,
    location: SelectedLocation,
    language: AppLanguage,
    isLoading: Boolean,
    onChange: (SelectedLocation) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
        StepTitleHeader(
            icon = Icons.Rounded.LocationOn,
            title = "మీ ప్రాంతం ఎంచుకోండి",
            subtitle = "రాష్ట్రం › జిల్లా › నియోజకవర్గం › మండలం › గ్రామం",
        )
        LocationCascadeForm(
            directory = directory,
            value = location,
            language = language,
            isLoading = isLoading,
            onChange = onChange,
        )
    }
}

@Composable
private fun NotificationsStep(
    prefs: NotificationPreferences,
    onToggle: (NotificationKey) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        StepTitleHeader(
            icon = Icons.Rounded.Notifications,
            title = "నోటిఫికేషన్ ఎంపికలు",
            subtitle = "మీకు కావాల్సిన అలర్ట్‌లను ఎప్పుడైనా మార్చుకోవచ్చు.",
        )
        Spacer(modifier = Modifier.height(2.dp))
        NotificationKey.entries.forEach { key ->
            Surface(
                color = MaterialTheme.colorScheme.surface,
                shape = RoundedCornerShape(6.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(6.dp)),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(text = key.titleTe, style = MaterialTheme.typography.titleSmall)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(
                            text = key.descriptionTe,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Switch(
                        checked = prefs.isEnabled(key),
                        onCheckedChange = { onToggle(key) },
                        colors = SwitchDefaults.colors(
                            checkedThumbColor = PureWhite,
                            checkedTrackColor = NewsRed,
                        ),
                    )
                }
            }
        }
        Text(
            text = "ఈ ఎంపికలు DataStore లో సేవ్ చేయబడి, Firebase కనెక్ట్ చేసినప్పుడు FCM పుష్ టాపిక్‌లకు ఆటోమేటిక్‌గా సింక్ అవుతాయి.",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun AccountStep(
    currentUser: ReaderUser?,
    onOpenSignIn: () -> Unit,
    onFinish: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(
            modifier = Modifier
                .size(64.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(MaterialTheme.colorScheme.primaryContainer),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Rounded.Person,
                contentDescription = null,
                tint = NewsRed,
                modifier = Modifier.size(34.dp),
            )
        }
        Text(
            text = "మీ బుక్‌మార్క్‌లను సింక్ చేయండి",
            style = MaterialTheme.typography.headlineSmall,
            textAlign = TextAlign.Center,
        )
        Text(
            text = "మీ Firebase ఖాతాతో సైన్ ఇన్ చేసి సేవ్ చేసిన వార్తలను అన్ని పరికరాల్లో పొందండి, లేదా అతిథిగా వెంటనే వార్తలు చదవండి.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
        Spacer(modifier = Modifier.height(6.dp))
        if (currentUser != null) {
            Surface(
                color = MaterialTheme.colorScheme.primaryContainer,
                shape = RoundedCornerShape(6.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, NewsRed.copy(alpha = 0.5f), RoundedCornerShape(6.dp)),
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        text = "సైన్ ఇన్ అయింది: ${currentUser.displayName}",
                        style = MaterialTheme.typography.titleSmall,
                    )
                    if (currentUser.email.isNotBlank()) {
                        Text(
                            text = currentUser.email,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        } else {
            Button(
                onClick = onOpenSignIn,
                shape = RoundedCornerShape(4.dp),
                colors = ButtonDefaults.buttonColors(containerColor = NewsRed, contentColor = PureWhite),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
            ) {
                Text(text = "ఇమెయిల్‌తో సైన్ ఇన్ చేయండి", style = MaterialTheme.typography.labelLarge)
            }
        }

        OutlinedButton(
            onClick = onFinish,
            shape = RoundedCornerShape(4.dp),
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
        ) {
            Text(
                text = if (currentUser != null) {
                    "వార్తలు చదవడం ప్రారంభించండి"
                } else {
                    "లాగిన్ దాటవేసి అతిథిగా కొనసాగండి"
                },
                style = MaterialTheme.typography.labelLarge,
            )
        }
    }
}
