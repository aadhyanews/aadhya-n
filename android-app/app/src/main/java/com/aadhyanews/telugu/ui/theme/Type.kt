package com.aadhyanews.telugu.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

/**
 * Android natively renders Telugu script using Noto Sans Telugu via FontFamily.SansSerif.
 * To bundle custom static Noto Sans Telugu TTF weights offline, add:
 *   res/font/noto_sans_telugu_regular.ttf
 *   res/font/noto_sans_telugu_medium.ttf
 *   res/font/noto_sans_telugu_bold.ttf
 * and replace FontFamily.SansSerif with FontFamily(Font(R.font.noto_sans_telugu_regular, ...)).
 */
val AadhyaFontFamily: FontFamily = FontFamily.SansSerif

fun buildAadhyaTypography(scale: Float = 1f): Typography = Typography(
    headlineLarge = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = (24 * scale).sp,
        lineHeight = (34 * scale).sp,
    ),
    headlineMedium = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = (21 * scale).sp,
        lineHeight = (30 * scale).sp,
    ),
    headlineSmall = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = (18 * scale).sp,
        lineHeight = (27 * scale).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Bold,
        fontSize = (18 * scale).sp,
        lineHeight = (26 * scale).sp,
    ),
    titleMedium = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = (16 * scale).sp,
        lineHeight = (24 * scale).sp,
    ),
    titleSmall = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = (14 * scale).sp,
        lineHeight = (20 * scale).sp,
    ),
    bodyLarge = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = (15.5 * scale).sp,
        lineHeight = (25 * scale).sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = (14 * scale).sp,
        lineHeight = (22 * scale).sp,
    ),
    bodySmall = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = (12 * scale).sp,
        lineHeight = (18 * scale).sp,
    ),
    labelLarge = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        lineHeight = 18.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 11.5.sp,
        lineHeight = 16.sp,
    ),
    labelSmall = TextStyle(
        fontFamily = AadhyaFontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 10.5.sp,
        lineHeight = 14.sp,
    ),
)
