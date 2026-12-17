package com.aadhyanews.telugu.data.repository

import android.content.Context
import com.aadhyanews.telugu.data.model.ReaderUser
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.tasks.await

interface AuthRepository {
    val currentUser: StateFlow<ReaderUser?>
    fun isConfigured(): Boolean
    suspend fun signInWithEmailAndPassword(email: String, password: String): Result<ReaderUser>
    fun signOut()
}

/**
 * Firebase Auth wrapper that safely handles unconfigured debug builds where
 * `app/google-services.json` is not yet present. Does not fabricate OAuth client IDs.
 */
class FirebaseAuthRepository(
    private val context: Context,
) : AuthRepository {

    private val _currentUser = MutableStateFlow<ReaderUser?>(null)
    override val currentUser: StateFlow<ReaderUser?> = _currentUser.asStateFlow()

    private val authStateListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        _currentUser.value = firebaseAuth.currentUser?.toReaderUser()
    }

    init {
        authOrNull()?.let { auth ->
            _currentUser.value = auth.currentUser?.toReaderUser()
            auth.addAuthStateListener(authStateListener)
        }
    }

    override fun isConfigured(): Boolean = FirebaseApp.getApps(context).isNotEmpty()

    private fun authOrNull(): FirebaseAuth? =
        if (isConfigured()) runCatching { FirebaseAuth.getInstance() }.getOrNull() else null

    override suspend fun signInWithEmailAndPassword(
        email: String,
        password: String,
    ): Result<ReaderUser> {
        val auth = authOrNull()
            ?: return Result.failure(
                IllegalStateException(
                    "Firebase is not configured yet. Add app/google-services.json and enable Email/Password sign-in in Firebase Console.",
                ),
            )

        val cleanEmail = email.trim()
        if (cleanEmail.isEmpty() || password.isEmpty()) {
            return Result.failure(IllegalArgumentException("ఇమెయిల్ మరియు పాస్‌వర్డ్ నమోదు చేయండి."))
        }

        return runCatching {
            val result = auth.signInWithEmailAndPassword(cleanEmail, password).await()
            val user = result.user?.toReaderUser()
                ?: error("సైన్ ఇన్ విఫలమైంది. దయచేసి మళ్లీ ప్రయత్నించండి.")
            _currentUser.value = user
            user
        }
    }

    override fun signOut() {
        authOrNull()?.signOut()
        _currentUser.value = null
    }

    private fun FirebaseUser.toReaderUser(): ReaderUser = ReaderUser(
        uid = uid,
        displayName = displayName?.trim().orEmpty().ifBlank {
            email?.substringBefore("@").orEmpty().ifBlank { "పాఠకుడు" }
        },
        email = email.orEmpty(),
        photoUrl = photoUrl?.toString(),
        emailVerified = isEmailVerified,
    )
}

class GuestOnlyAuthRepository : AuthRepository {
    private val _currentUser = MutableStateFlow<ReaderUser?>(null)
    override val currentUser: StateFlow<ReaderUser?> = _currentUser.asStateFlow()
    override fun isConfigured(): Boolean = false
    override suspend fun signInWithEmailAndPassword(email: String, password: String): Result<ReaderUser> =
        Result.failure(IllegalStateException("Auth not configured"))
    override fun signOut() {
        _currentUser.value = null
    }
}
