package com.aadhyanews.telugu.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember

private val LightColors = lightColorScheme(
    primary = NewsRed,
    onPrimary = PureWhite,
    primaryContainer = NewsRedSoft,
    onPrimaryContainer = NewsRedDark,
    secondary = DarkNavy,
    onSecondary = PureWhite,
    secondaryContainer = ColorTokens.NavyTintLight,
    onSecondaryContainer = DarkNavy,
    tertiary = GoldAccent,
    onTertiary = InkPrimary,
    tertiaryContainer = GoldSoft,
    onTertiaryContainer = InkPrimary,
    background = CanvasLight,
    onBackground = InkPrimary,
    surface = PureWhite,
    onSurface = InkPrimary,
    surfaceVariant = CanvasLight,
    onSurfaceVariant = InkSecondary,
    outline = BorderLight,
    outlineVariant = BorderLight,
    error = NewsRedDark,
    onError = PureWhite,
)

private val DarkColors = darkColorScheme(
    primary = NewsRed,
    onPrimary = PureWhite,
    primaryContainer = NewsRedMutedDark,
    onPrimaryContainer = PureWhite,
    secondary = GoldAccent,
    onSecondary = DarkNavyDeep,
    secondaryContainer = DarkNavySurface,
    onSecondaryContainer = InkDarkPrimary,
    tertiary = GoldAccent,
    onTertiary = DarkNavyDeep,
    background = DarkNavyDeep,
    onBackground = InkDarkPrimary,
    surface = DarkNavy,
    onSurface = InkDarkPrimary,
    surfaceVariant = DarkNavySurface,
    onSurfaceVariant = InkDarkSecondary,
    outline = BorderDark,
    outlineVariant = BorderDark,
    error = NewsRed,
    onError = PureWhite,
)

private object ColorTokens {
    val NavyTintLight = androidx.compose.ui.graphics.Color(0xFFE8EEF5)
}

@Composable
fun AadhyaNewsTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    fontScale: Float = 1f,
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) DarkColors else LightColors
    val typography = remember(fontScale) { buildAadhyaTypography(fontScale) }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = typography,
        content = content,
    )
}
