package com.aadhyanews.telugu.data.model

data class ReaderUser(
    val uid: String,
    val displayName: String,
    val email: String,
    val photoUrl: String? = null,
    val emailVerified: Boolean = false,
)

data class BookmarkRecord(
    val docId: String,
    val newsId: String,
    val headline: String,
    val coverImage: String = "",
    val categoryName: String = "",
    val createdAtMs: Long = 0L,
    val isSynced: Boolean = false,
)
