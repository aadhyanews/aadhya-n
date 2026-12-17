package com.aadhyanews.telugu.data.repository

import com.aadhyanews.telugu.data.model.BookmarkRecord
import com.aadhyanews.telugu.data.model.NewsArticle
import com.aadhyanews.telugu.data.remote.FirestoreCollections
import com.google.firebase.Timestamp
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.tasks.await
import java.util.Date

object BookmarkIdHelper {
    private val validIdRegex = Regex("^[a-zA-Z0-9_-]{1,128}$")
    private val cleanRegex = Regex("[^a-zA-Z0-9_-]")

    fun buildDocId(uid: String, newsId: String): String {
        val cleanUid = uid.replace(cleanRegex, "")
        val cleanNews = newsId.replace(cleanRegex, "")
        return "${cleanUid}_${cleanNews}".take(128)
    }

    fun isSyncableArticleId(newsId: String): Boolean =
        newsId.isNotBlank() && !newsId.startsWith("dev_") && validIdRegex.matches(newsId)
}

interface BookmarkRepository {
    suspend fun fetchBookmarks(uid: String): List<BookmarkRecord>
    suspend fun addBookmark(uid: String, article: NewsArticle): BookmarkRecord?
    suspend fun removeBookmark(uid: String, newsId: String, knownDocId: String? = null)
}

/**
 * Syncs reader bookmarks with Firestore `bookmarks` collection matching `firestore.rules`
 * `isValidBookmark` constraints (`allow create` only with `serverTimestamp()`, `allow update: if false`).
 */
class FirestoreBookmarkRepository(
    private val firestoreProvider: () -> FirebaseFirestore?,
) : BookmarkRepository {

    override suspend fun fetchBookmarks(uid: String): List<BookmarkRecord> {
        val db = firestoreProvider() ?: return emptyList()
        if (uid.isBlank()) return emptyList()

        val snapshot = db.collection(FirestoreCollections.BOOKMARKS)
            .whereEqualTo("userId", uid)
            .limit(100)
            .get()
            .await()

        return snapshot.documents
            .mapNotNull { doc ->
                val newsId = doc.getString("newsId")?.trim().orEmpty()
                if (newsId.isEmpty()) return@mapNotNull null
                val createdRaw = doc.get("createdAt")
                val createdAtMs = when (createdRaw) {
                    is Timestamp -> createdRaw.toDate().time
                    is Date -> createdRaw.time
                    is Number -> createdRaw.toLong()
                    else -> 0L
                }
                val rawCover = doc.getString("coverImage")?.trim().orEmpty()
                val safeCover = if (rawCover.startsWith("https://") || rawCover.startsWith("http://")) {
                    rawCover
                } else {
                    ""
                }
                BookmarkRecord(
                    docId = doc.id,
                    newsId = newsId,
                    headline = doc.getString("headline").orEmpty(),
                    coverImage = safeCover,
                    categoryName = doc.getString("categoryName").orEmpty(),
                    createdAtMs = createdAtMs,
                    isSynced = true,
                )
            }
            .sortedByDescending { it.createdAtMs }
    }

    override suspend fun addBookmark(uid: String, article: NewsArticle): BookmarkRecord? {
        val db = firestoreProvider() ?: return null
        if (uid.isBlank() || !BookmarkIdHelper.isSyncableArticleId(article.id)) return null

        val docId = BookmarkIdHelper.buildDocId(uid, article.id)
        val ref = db.collection(FirestoreCollections.BOOKMARKS).document(docId)
        val existing = ref.get().await()
        if (!existing.exists()) {
            val cover = article.primaryImageUrl.orEmpty()
            val payload = hashMapOf<String, Any>(
                "userId" to uid,
                "newsId" to article.id.take(128),
                "headline" to article.title.take(300),
                "coverImage" to cover.take(800),
                "categoryName" to article.categoryNameTe.take(120),
                "createdAt" to FieldValue.serverTimestamp(),
            )
            ref.set(payload).await()
        }

        return BookmarkRecord(
            docId = docId,
            newsId = article.id,
            headline = article.title,
            coverImage = article.primaryImageUrl.orEmpty(),
            categoryName = article.categoryNameTe,
            createdAtMs = System.currentTimeMillis(),
            isSynced = true,
        )
    }

    override suspend fun removeBookmark(uid: String, newsId: String, knownDocId: String?) {
        val db = firestoreProvider() ?: return
        if (uid.isBlank() || newsId.isBlank()) return
        val docId = knownDocId?.takeIf { it.isNotBlank() } ?: BookmarkIdHelper.buildDocId(uid, newsId)
        db.collection(FirestoreCollections.BOOKMARKS)
            .document(docId)
            .delete()
            .await()
    }
}

class NoOpBookmarkRepository : BookmarkRepository {
    override suspend fun fetchBookmarks(uid: String): List<BookmarkRecord> = emptyList()
    override suspend fun addBookmark(uid: String, article: NewsArticle): BookmarkRecord? = null
    override suspend fun removeBookmark(uid: String, newsId: String, knownDocId: String?) = Unit
}
