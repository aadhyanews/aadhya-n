package com.aadhyanews.telugu.ui.components

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

class TeluguTtsController(
    context: Context,
    private val onSpeakingChanged: (String?) -> Unit,
    private val onUnavailable: (String) -> Unit,
) : TextToSpeech.OnInitListener {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = TextToSpeech(context.applicationContext, this)
    private var isReady = false
    private var isLanguageSupported = false
    private var currentArticleId: String? = null
    private var pendingUtterance: Pair<String, String>? = null

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) {
            isReady = false
            isLanguageSupported = false
            postUnavailable("ఈ పరికరంలో ఆడియో వార్తల సేవ అందుబాటులో లేదు.")
            return
        }

        val engine = tts ?: return
        val teluguLocale = Locale("te", "IN")
        val langResult = engine.setLanguage(teluguLocale)
        isLanguageSupported = langResult != TextToSpeech.LANG_MISSING_DATA &&
            langResult != TextToSpeech.LANG_NOT_SUPPORTED

        engine.setSpeechRate(0.95f)
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                val activeId = utteranceId?.takeIf { it.isNotBlank() }
                mainHandler.post { onSpeakingChanged(activeId) }
            }

            override fun onDone(utteranceId: String?) {
                if (currentArticleId == utteranceId) {
                    currentArticleId = null
                    mainHandler.post { onSpeakingChanged(null) }
                }
            }

            @Deprecated("Deprecated in Android SDK; required for API compatibility")
            override fun onError(utteranceId: String?) {
                if (currentArticleId == utteranceId) {
                    currentArticleId = null
                    mainHandler.post { onSpeakingChanged(null) }
                }
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                if (currentArticleId == utteranceId) {
                    currentArticleId = null
                    mainHandler.post { onSpeakingChanged(null) }
                }
            }
        })

        isReady = true
        val queued = pendingUtterance
        pendingUtterance = null
        if (queued != null) {
            speakInternal(queued.first, queued.second)
        }
    }

    fun toggleSpeak(articleId: String, text: String) {
        if (currentArticleId == articleId) {
            stop()
            return
        }
        val cleaned = text.trim()
        if (cleaned.isEmpty()) return

        if (!isReady) {
            pendingUtterance = articleId to cleaned
            return
        }
        speakInternal(articleId, cleaned)
    }

    private fun speakInternal(articleId: String, text: String) {
        val engine = tts ?: return
        if (!isLanguageSupported) {
            postUnavailable("తెలుగు వాయిస్ ప్యాక్ ఇన్‌స్టాల్ కాలేదు. పరికర TTS సెట్టింగ్స్‌లో తెలుగును డౌన్‌లోడ్ చేయండి.")
            return
        }
        currentArticleId = articleId
        mainHandler.post { onSpeakingChanged(articleId) }
        val maxLen = TextToSpeech.getMaxSpeechInputLength().coerceAtLeast(1000)
        val clipped = if (text.length > maxLen) text.take(maxLen) else text
        engine.speak(clipped, TextToSpeech.QUEUE_FLUSH, null, articleId)
    }

    fun stop() {
        pendingUtterance = null
        currentArticleId = null
        tts?.stop()
        mainHandler.post { onSpeakingChanged(null) }
    }

    fun release() {
        pendingUtterance = null
        currentArticleId = null
        tts?.stop()
        tts?.shutdown()
        tts = null
    }

    private fun postUnavailable(message: String) {
        mainHandler.post {
            onSpeakingChanged(null)
            onUnavailable(message)
        }
    }
}
