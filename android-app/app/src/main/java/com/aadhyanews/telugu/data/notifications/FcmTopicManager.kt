package com.aadhyanews.telugu.data.notifications

import android.content.Context
import com.aadhyanews.telugu.data.model.UserPreferences
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import java.util.Locale

data class FcmTopicLabel(
    val slug: String,
    val labelTe: String,
)

interface FcmTopicManager {
    fun syncPreferences(prefs: UserPreferences)
}

object FcmTopicCatalog {
    private val VALID_TOPIC_REGEX = Regex("^[a-zA-Z0-9-_.~%]+$")
    private val SANITIZE_REGEX = Regex("[^a-z0-9-_]")
    private val MULTI_UNDERSCORE_REGEX = Regex("_+")

    const val TOPIC_ALL = "all"
    const val TOPIC_BREAKING = "breaking"
    const val TOPIC_VIDEOS = "videos"
    const val TOPIC_TELANGANA = "telangana"
    const val TOPIC_ANDHRA = "andhra-pradesh"
    const val TOPIC_TOP_STORIES = "top_stories"
    const val TOPIC_JOBS_EDUCATION = "jobs_education"

    fun sanitizeSlug(raw: String): String =
        raw.trim()
            .lowercase(Locale.US)
            .replace(SANITIZE_REGEX, "_")
            .replace(MULTI_UNDERSCORE_REGEX, "_")
            .trim('_')
            .take(48)

    fun isValidTopic(topic: String): Boolean =
        topic.isNotBlank() && topic.length <= 900 && VALID_TOPIC_REGEX.matches(topic)

    /**
     * Computes desired subscription state for each FCM topic matching the Admin Desk
     * Push Notifications module (`all`, `breaking`, `telangana`, `andhra-pradesh`, `videos`)
     * plus reader preference and selected district slugs.
     */
    fun computeTopics(
        prefs: UserPreferences,
        previousDistrictTopic: String? = null,
    ): Map<String, Boolean> {
        val result = linkedMapOf<String, Boolean>()
        result[TOPIC_ALL] = true
        result[TOPIC_VIDEOS] = true
        result[TOPIC_BREAKING] = prefs.notifications.breaking
        result[TOPIC_TOP_STORIES] = prefs.notifications.topStories
        result[TOPIC_JOBS_EDUCATION] = prefs.notifications.jobsEducation

        val stateId = prefs.location.stateId.trim().lowercase(Locale.US)
        val localOn = prefs.notifications.local
        result[TOPIC_TELANGANA] = localOn && stateId == TOPIC_TELANGANA
        result[TOPIC_ANDHRA] = localOn && stateId == TOPIC_ANDHRA

        val districtSlug = sanitizeSlug(prefs.location.districtId)
        val nextDistrictTopic = if (districtSlug.isNotEmpty()) "district_$districtSlug" else null

        if (!previousDistrictTopic.isNullOrBlank() && previousDistrictTopic != nextDistrictTopic) {
            result[previousDistrictTopic] = false
        }
        if (nextDistrictTopic != null) {
            result[nextDistrictTopic] = localOn
        }

        return result.filterKeys { isValidTopic(it) }
    }

    fun activeTopicLabels(prefs: UserPreferences): List<FcmTopicLabel> = buildList {
        add(FcmTopicLabel(TOPIC_ALL, "అన్ని వార్తలు"))
        add(FcmTopicLabel(TOPIC_VIDEOS, "వీడియోలు & లైవ్"))
        if (prefs.notifications.breaking) add(FcmTopicLabel(TOPIC_BREAKING, "బ్రేకింగ్ న్యూస్"))
        if (prefs.notifications.topStories) add(FcmTopicLabel(TOPIC_TOP_STORIES, "ప్రధాన కథనాలు"))
        if (prefs.notifications.jobsEducation) add(FcmTopicLabel(TOPIC_JOBS_EDUCATION, "ఉద్యోగాలు & విద్య"))
        if (prefs.notifications.local) {
            when (prefs.location.stateId.trim().lowercase(Locale.US)) {
                TOPIC_TELANGANA -> add(FcmTopicLabel(TOPIC_TELANGANA, "తెలంగాణ"))
                TOPIC_ANDHRA -> add(FcmTopicLabel(TOPIC_ANDHRA, "ఆంధ్రప్రదేశ్"))
            }
            val districtSlug = sanitizeSlug(prefs.location.districtId)
            if (districtSlug.isNotEmpty()) {
                add(
                    FcmTopicLabel(
                        "district_$districtSlug",
                        prefs.location.districtName.ifBlank { districtSlug },
                    ),
                )
            }
        }
    }
}

class FirebaseFcmTopicManager(private val context: Context) : FcmTopicManager {

    private val sharedPrefs by lazy {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }

    override fun syncPreferences(prefs: UserPreferences) {
        val prevDistrict = sharedPrefs.getString(KEY_LAST_DISTRICT_TOPIC, null)
        val topics = FcmTopicCatalog.computeTopics(prefs, prevDistrict)

        val currentDistrict = FcmTopicCatalog.sanitizeSlug(prefs.location.districtId)
            .takeIf { it.isNotEmpty() }
            ?.let { "district_$it" }
        sharedPrefs.edit().putString(KEY_LAST_DISTRICT_TOPIC, currentDistrict).apply()

        if (FirebaseApp.getApps(context).isEmpty()) return

        val messaging = runCatching { FirebaseMessaging.getInstance() }.getOrNull() ?: return
        topics.forEach { (topic, subscribe) ->
            if (!FcmTopicCatalog.isValidTopic(topic)) return@forEach
            runCatching {
                if (subscribe) {
                    messaging.subscribeToTopic(topic)
                } else {
                    messaging.unsubscribeFromTopic(topic)
                }
            }
        }
    }

    private companion object {
        const val PREFS_NAME = "aadhya_fcm_topics"
        const val KEY_LAST_DISTRICT_TOPIC = "last_district_topic"
    }
}

class NoOpFcmTopicManager : FcmTopicManager {
    var lastSynced: Map<String, Boolean> = emptyMap()
        private set
    var syncCount: Int = 0
        private set
    private var lastDistrictTopic: String? = null

    override fun syncPreferences(prefs: UserPreferences) {
        lastSynced = FcmTopicCatalog.computeTopics(prefs, lastDistrictTopic)
        lastDistrictTopic = FcmTopicCatalog.sanitizeSlug(prefs.location.districtId)
            .takeIf { it.isNotEmpty() }
            ?.let { "district_$it" }
        syncCount += 1
    }
}
