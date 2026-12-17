package com.aadhyanews.telugu.data.model

enum class ReadingMode {
    SWIPE,
    FEED;

    companion object {
        fun fromName(name: String?): ReadingMode =
            entries.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: SWIPE
    }
}

enum class TeluguFontSize(val labelTe: String, val scale: Float) {
    SMALL("చిన్నది", 0.90f),
    NORMAL("సాధారణం", 1.00f),
    LARGE("పెద్దది", 1.16f);

    companion object {
        fun fromName(name: String?): TeluguFontSize =
            entries.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: NORMAL
    }
}

data class UserPreferences(
    val darkTheme: Boolean = false,
    val fontSize: TeluguFontSize = TeluguFontSize.NORMAL,
    val readingMode: ReadingMode = ReadingMode.SWIPE,
    val language: AppLanguage = AppLanguage.TELUGU,
    val onboardingCompleted: Boolean = false,
    val location: SelectedLocation = SelectedLocation.EMPTY,
    val notifications: NotificationPreferences = NotificationPreferences(),
) {
    val selectedLocationLabel: String
        get() = location.formatLabel()
}
