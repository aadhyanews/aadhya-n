package com.aadhyanews.telugu.data.repository

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.aadhyanews.telugu.data.model.AppLanguage
import com.aadhyanews.telugu.data.model.NotificationPreferences
import com.aadhyanews.telugu.data.model.ReadingMode
import com.aadhyanews.telugu.data.model.SelectedLocation
import com.aadhyanews.telugu.data.model.TeluguFontSize
import com.aadhyanews.telugu.data.model.UserPreferences
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import java.io.IOException

private val Context.readerPrefsDataStore: DataStore<Preferences> by preferencesDataStore(
    name = "aadhya_reader_prefs",
)

interface PreferencesRepository {
    val preferencesFlow: Flow<UserPreferences>
    val localBookmarkIdsFlow: Flow<Set<String>>
    suspend fun updatePreferences(transform: (UserPreferences) -> UserPreferences)
    suspend fun saveLocalBookmarkIds(ids: Set<String>)
}

class DataStorePreferencesRepository(
    private val context: Context,
) : PreferencesRepository {

    private object Keys {
        val DARK_THEME = booleanPreferencesKey("dark_theme")
        val READING_MODE = stringPreferencesKey("reading_mode")
        val FONT_SIZE = stringPreferencesKey("font_size")
        val LANGUAGE = stringPreferencesKey("language")
        val ONBOARDING_COMPLETED = booleanPreferencesKey("onboarding_completed")

        val STATE_ID = stringPreferencesKey("loc_state_id")
        val STATE_NAME = stringPreferencesKey("loc_state_name")
        val DISTRICT_ID = stringPreferencesKey("loc_district_id")
        val DISTRICT_NAME = stringPreferencesKey("loc_district_name")
        val CONSTITUENCY_ID = stringPreferencesKey("loc_constituency_id")
        val CONSTITUENCY_NAME = stringPreferencesKey("loc_constituency_name")
        val MANDAL_ID = stringPreferencesKey("loc_mandal_id")
        val MANDAL_NAME = stringPreferencesKey("loc_mandal_name")
        val VILLAGE_ID = stringPreferencesKey("loc_village_id")
        val VILLAGE_NAME = stringPreferencesKey("loc_village_name")

        val NOTIF_BREAKING = booleanPreferencesKey("notif_breaking")
        val NOTIF_LOCAL = booleanPreferencesKey("notif_local")
        val NOTIF_TOP_STORIES = booleanPreferencesKey("notif_top_stories")
        val NOTIF_JOBS_EDUCATION = booleanPreferencesKey("notif_jobs_education")

        val LOCAL_BOOKMARK_IDS = stringSetPreferencesKey("local_bookmark_ids")
    }

    private val safeData: Flow<Preferences> = context.readerPrefsDataStore.data
        .catch { err ->
            if (err is IOException) {
                emit(emptyPreferences())
            } else {
                throw err
            }
        }

    override val preferencesFlow: Flow<UserPreferences> = safeData.map { prefs ->
        prefs.toUserPreferences()
    }

    override val localBookmarkIdsFlow: Flow<Set<String>> = safeData.map { prefs ->
        prefs[Keys.LOCAL_BOOKMARK_IDS] ?: emptySet()
    }

    override suspend fun updatePreferences(transform: (UserPreferences) -> UserPreferences) {
        context.readerPrefsDataStore.edit { mutable ->
            val updated = transform(mutable.toUserPreferences())
            mutable[Keys.DARK_THEME] = updated.darkTheme
            mutable[Keys.READING_MODE] = updated.readingMode.name
            mutable[Keys.FONT_SIZE] = updated.fontSize.name
            mutable[Keys.LANGUAGE] = updated.language.code
            mutable[Keys.ONBOARDING_COMPLETED] = updated.onboardingCompleted

            mutable[Keys.STATE_ID] = updated.location.stateId
            mutable[Keys.STATE_NAME] = updated.location.stateName
            mutable[Keys.DISTRICT_ID] = updated.location.districtId
            mutable[Keys.DISTRICT_NAME] = updated.location.districtName
            mutable[Keys.CONSTITUENCY_ID] = updated.location.constituencyId
            mutable[Keys.CONSTITUENCY_NAME] = updated.location.constituencyName
            mutable[Keys.MANDAL_ID] = updated.location.mandalId
            mutable[Keys.MANDAL_NAME] = updated.location.mandalName
            mutable[Keys.VILLAGE_ID] = updated.location.villageId
            mutable[Keys.VILLAGE_NAME] = updated.location.villageName

            mutable[Keys.NOTIF_BREAKING] = updated.notifications.breaking
            mutable[Keys.NOTIF_LOCAL] = updated.notifications.local
            mutable[Keys.NOTIF_TOP_STORIES] = updated.notifications.topStories
            mutable[Keys.NOTIF_JOBS_EDUCATION] = updated.notifications.jobsEducation
        }
    }

    override suspend fun saveLocalBookmarkIds(ids: Set<String>) {
        context.readerPrefsDataStore.edit { mutable ->
            mutable[Keys.LOCAL_BOOKMARK_IDS] = ids
        }
    }

    private fun Preferences.toUserPreferences(): UserPreferences = UserPreferences(
        darkTheme = this[Keys.DARK_THEME] ?: false,
        fontSize = TeluguFontSize.fromName(this[Keys.FONT_SIZE]),
        readingMode = ReadingMode.fromName(this[Keys.READING_MODE]),
        language = AppLanguage.fromCode(this[Keys.LANGUAGE]),
        onboardingCompleted = this[Keys.ONBOARDING_COMPLETED] ?: false,
        location = SelectedLocation(
            stateId = this[Keys.STATE_ID].orEmpty(),
            stateName = this[Keys.STATE_NAME].orEmpty(),
            districtId = this[Keys.DISTRICT_ID].orEmpty(),
            districtName = this[Keys.DISTRICT_NAME].orEmpty(),
            constituencyId = this[Keys.CONSTITUENCY_ID].orEmpty(),
            constituencyName = this[Keys.CONSTITUENCY_NAME].orEmpty(),
            mandalId = this[Keys.MANDAL_ID].orEmpty(),
            mandalName = this[Keys.MANDAL_NAME].orEmpty(),
            villageId = this[Keys.VILLAGE_ID].orEmpty(),
            villageName = this[Keys.VILLAGE_NAME].orEmpty(),
        ),
        notifications = NotificationPreferences(
            breaking = this[Keys.NOTIF_BREAKING] ?: true,
            local = this[Keys.NOTIF_LOCAL] ?: true,
            topStories = this[Keys.NOTIF_TOP_STORIES] ?: false,
            jobsEducation = this[Keys.NOTIF_JOBS_EDUCATION] ?: true,
        ),
    )
}

class InMemoryPreferencesRepository(
    initial: UserPreferences = UserPreferences(),
    initialBookmarks: Set<String> = emptySet(),
) : PreferencesRepository {
    private val _prefs = MutableStateFlow(initial)
    private val _bookmarks = MutableStateFlow(initialBookmarks)

    override val preferencesFlow: Flow<UserPreferences> = _prefs.asStateFlow()
    override val localBookmarkIdsFlow: Flow<Set<String>> = _bookmarks.asStateFlow()

    override suspend fun updatePreferences(transform: (UserPreferences) -> UserPreferences) {
        _prefs.update(transform)
    }

    override suspend fun saveLocalBookmarkIds(ids: Set<String>) {
        _bookmarks.value = ids
    }
}
