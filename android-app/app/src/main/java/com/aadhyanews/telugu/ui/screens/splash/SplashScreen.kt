package com.aadhyanews.telugu.ui.screens.splash

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.aadhyanews.telugu.BuildConfig
import com.aadhyanews.telugu.R
import com.aadhyanews.telugu.data.model.BrandingConfig
import com.aadhyanews.telugu.ui.theme.DarkNavy
import com.aadhyanews.telugu.ui.theme.GoldAccent
import com.aadhyanews.telugu.ui.theme.InkPrimary
import com.aadhyanews.telugu.ui.theme.InkSecondary
import com.aadhyanews.telugu.ui.theme.NewsRed
import com.aadhyanews.telugu.ui.theme.PureWhite
import com.aadhyanews.telugu.ui.theme.SplashObsidian
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun SplashScreen(
    branding: BrandingConfig,
    onFinished: () -> Unit,
) {
    var finished by remember { mutableStateOf(false) }
    val latestOnFinished by rememberUpdatedState(onFinished)
    val completeOnce = remember {
        {
            if (!finished) {
                finished = true
                latestOnFinished()
            }
        }
    }

    val logoScale = remember { Animatable(0.84f) }
    val logoAlpha = remember { Animatable(0f) }
    val textAlpha = remember { Animatable(0f) }
    val ruleFraction = remember { Animatable(0f) }
    val progress = remember { Animatable(0f) }

    val durationMs = branding.introDurationMs.coerceIn(900L, 4500L)

    LaunchedEffect(branding.introEnabled) {
        if (!branding.introEnabled) {
            completeOnce()
            return@LaunchedEffect
        }
        launch {
            ruleFraction.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 650, easing = FastOutSlowInEasing),
            )
        }
        launch {
            logoScale.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 620, easing = FastOutSlowInEasing),
            )
        }
        launch {
            logoAlpha.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 480, easing = FastOutSlowInEasing),
            )
        }
        launch {
            delay(260L)
            textAlpha.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = 460, easing = FastOutSlowInEasing),
            )
        }
        launch {
            progress.animateTo(
                targetValue = 1f,
                animationSpec = tween(durationMillis = durationMs.toInt(), easing = LinearEasing),
            )
        }
        delay(durationMs + 80L)
        completeOnce()
    }

    val themeKey = branding.introTheme.lowercase()
    val backgroundColor = when (themeKey) {
        "white", "light" -> PureWhite
        "red", "crimson" -> NewsRed
        "navy" -> DarkNavy
        else -> SplashObsidian
    }
    val titleColor = when (themeKey) {
        "white", "light" -> InkPrimary
        else -> PureWhite
    }
    val subtitleColor = when (themeKey) {
        "white", "light" -> InkSecondary
        "red", "crimson" -> PureWhite.copy(alpha = 0.88f)
        else -> PureWhite.copy(alpha = 0.78f)
    }
    val ruleColor = when (themeKey) {
        "red", "crimson" -> GoldAccent
        else -> NewsRed
    }
    val trackColor = titleColor.copy(alpha = 0.16f)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(backgroundColor)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = completeOnce,
            )
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Box(
            modifier = Modifier
                .align(Alignment.TopStart)
                .fillMaxWidth(ruleFraction.value)
                .height(3.dp)
                .background(ruleColor),
        )

        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .padding(horizontal = 32.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(144.dp)
                    .scale(logoScale.value)
                    .alpha(logoAlpha.value)
                    .clip(RoundedCornerShape(8.dp))
                    .border(
                        width = 1.5.dp,
                        color = if (themeKey == "white" || themeKey == "light") Color(0xFF18181B) else GoldAccent.copy(alpha = 0.55f),
                        shape = RoundedCornerShape(8.dp),
                    ),
            ) {
                val remoteLogo = branding.logoUrl.trim()
                if (remoteLogo.startsWith("https://") || remoteLogo.startsWith("http://")) {
                    AsyncImage(
                        model = remoteLogo,
                        contentDescription = branding.introTitle,
                        placeholder = painterResource(R.drawable.ic_aadhya_logo),
                        error = painterResource(R.drawable.ic_aadhya_logo),
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                } else {
                    Image(
                        painter = painterResource(R.drawable.ic_aadhya_logo),
                        contentDescription = branding.introTitle,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            Text(
                text = branding.introTitle.uppercase(),
                color = titleColor,
                fontSize = 24.sp,
                fontWeight = FontWeight.ExtraBold,
                letterSpacing = 4.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.alpha(textAlpha.value),
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = branding.introSubtitle,
                style = MaterialTheme.typography.titleSmall,
                color = subtitleColor,
                textAlign = TextAlign.Center,
                modifier = Modifier.alpha(textAlpha.value),
            )
        }

        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(horizontal = 40.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = BuildConfig.WEBSITE_URL.removePrefix("https://"),
                style = MaterialTheme.typography.labelMedium,
                color = subtitleColor.copy(alpha = 0.72f),
                letterSpacing = 1.2.sp,
                modifier = Modifier.alpha(textAlpha.value),
            )
            Spacer(modifier = Modifier.height(12.dp))
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.5.dp)
                    .background(trackColor),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(progress.value)
                        .fillMaxHeight()
                        .background(ruleColor),
                )
            }
        }
    }
}
