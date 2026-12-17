package com.aadhyanews.telugu.data.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

object NotificationChannels {
    const val BREAKING = "aadhya_breaking"
    const val LIVE = "aadhya_live"
    const val LOCAL = "aadhya_local"
    const val GENERAL = "aadhya_general"

    fun createAll(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            ?: return

        val channels = listOf(
            NotificationChannel(
                BREAKING,
                "బ్రేకింగ్ న్యూస్",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = "తక్షణ ముఖ్యమైన బ్రేకింగ్ న్యూస్ అలర్ట్స్"
            },
            NotificationChannel(
                LIVE,
                "లైవ్ టీవీ & వీడియోలు",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply {
                description = "ఆధ్య న్యూస్ లైవ్ టీవీ ప్రారంభం మరియు ప్రత్యేక వీడియో అలర్ట్స్"
            },
            NotificationChannel(
                LOCAL,
                "స్థానిక వార్తలు",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply {
                description = "మీ రాష్ట్రం, జిల్లా, మండలం స్థానిక వార్తా అప్‌డేట్లు"
            },
            NotificationChannel(
                GENERAL,
                "సాధారణ వార్తలు",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply {
                description = "ప్రధాన కథనాలు, ఉద్యోగాలు మరియు విద్యా సమాచారం"
            },
        )
        manager.createNotificationChannels(channels)
    }

    fun resolveChannelId(targetTopic: String?, type: String?): String {
        val t = type?.trim()?.lowercase().orEmpty()
        val topic = targetTopic?.trim()?.lowercase().orEmpty()
        return when {
            t == "live" || t == "live_tv" || topic == "videos" -> LIVE
            topic == "breaking" || t == "breaking" -> BREAKING
            topic.startsWith("district_") || topic == "telangana" || topic == "andhra-pradesh" -> LOCAL
            else -> GENERAL
        }
    }
}
