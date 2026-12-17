package com.aadhyanews.telugu.data.notifications

import android.Manifest
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.aadhyanews.telugu.MainActivity
import com.aadhyanews.telugu.R
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class AadhyaFirebaseMessagingService : FirebaseMessagingService() {

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        // Topic-based alerts are managed via FirebaseFcmTopicManager; direct token upload
        // is intentionally omitted until a backend push-token endpoint is configured.
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)

        val data = message.data
        val title = message.notification?.title
            ?: data["title"]
            ?: getString(R.string.app_name)
        val body = message.notification?.body
            ?: data["body"]
            ?: data["message"]
            ?: ""

        if (title.isBlank() && body.isBlank()) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return
        }

        NotificationChannels.createAll(applicationContext)

        val targetNewsId = data["targetNewsId"] ?: data["newsId"]
        val openTab = data["openTab"]
        val targetType = data["targetType"] ?: data["type"]
        val targetTopic = data["targetTopic"] ?: message.from?.removePrefix("/topics/")

        val channelId = NotificationChannels.resolveChannelId(targetTopic, targetType)

        val tapIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
            if (!targetNewsId.isNullOrBlank()) putExtra("targetNewsId", targetNewsId)
            if (!openTab.isNullOrBlank()) putExtra("openTab", openTab)
            if (!targetType.isNullOrBlank()) putExtra("targetType", targetType)
        }

        val notificationId = (message.messageId?.hashCode() ?: System.currentTimeMillis().toInt())
        val pendingIntent = PendingIntent.getActivity(
            this,
            notificationId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val notification = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_aadhya_logo)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setPriority(
                if (channelId == NotificationChannels.BREAKING || channelId == NotificationChannels.LIVE) {
                    NotificationCompat.PRIORITY_HIGH
                } else {
                    NotificationCompat.PRIORITY_DEFAULT
                },
            )
            .setContentIntent(pendingIntent)
            .build()

        runCatching {
            NotificationManagerCompat.from(this).notify(notificationId, notification)
        }
    }
}
