package com.aadhyanews.telugu

import android.app.Application
import com.aadhyanews.telugu.data.notifications.FcmTopicManager
import com.aadhyanews.telugu.data.notifications.FirebaseFcmTopicManager
import com.aadhyanews.telugu.data.notifications.NotificationChannels
import com.aadhyanews.telugu.data.remote.FirestoreNewsDataSource
import com.aadhyanews.telugu.data.repository.AuthRepository
import com.aadhyanews.telugu.data.repository.BookmarkRepository
import com.aadhyanews.telugu.data.repository.DataStorePreferencesRepository
import com.aadhyanews.telugu.data.repository.DefaultNewsRepository
import com.aadhyanews.telugu.data.repository.FirebaseAuthRepository
import com.aadhyanews.telugu.data.repository.FirestoreBookmarkRepository
import com.aadhyanews.telugu.data.repository.NewsRepository
import com.aadhyanews.telugu.data.repository.PreferencesRepository

class AadhyaNewsApp : Application() {

    lateinit var newsRepository: NewsRepository
        private set

    lateinit var preferencesRepository: PreferencesRepository
        private set

    lateinit var bookmarkRepository: BookmarkRepository
        private set

    lateinit var authRepository: AuthRepository
        private set

    lateinit var fcmTopicManager: FcmTopicManager
        private set

    override fun onCreate() {
        super.onCreate()
        NotificationChannels.createAll(applicationContext)

        val remoteDataSource = FirestoreNewsDataSource(applicationContext)
        newsRepository = DefaultNewsRepository(
            remoteDataSource = remoteDataSource,
            allowDevSampleFallback = BuildConfig.USE_DEV_SAMPLE_DATA,
        )
        preferencesRepository = DataStorePreferencesRepository(applicationContext)
        bookmarkRepository = FirestoreBookmarkRepository(remoteDataSource::firestoreOrNull)
        authRepository = FirebaseAuthRepository(applicationContext)
        fcmTopicManager = FirebaseFcmTopicManager(applicationContext)
    }
}
