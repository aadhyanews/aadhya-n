package com.aadhyanews.telugu.data.model

import com.aadhyanews.telugu.data.remote.FirestoreCollections

enum class LocationLevel(
    val collection: String,
    val labelTe: String,
    val labelEn: String,
) {
    STATES(FirestoreCollections.STATES, "రాష్ట్రం", "State"),
    DISTRICTS(FirestoreCollections.DISTRICTS, "జిల్లా", "District"),
    CONSTITUENCIES(FirestoreCollections.CONSTITUENCIES, "నియోజకవర్గం", "Constituency"),
    MANDALS(FirestoreCollections.MANDALS, "మండలం", "Mandal"),
    VILLAGES(FirestoreCollections.VILLAGES, "గ్రామం / పట్టణం", "Village / Town");

    fun label(language: AppLanguage): String = if (language == AppLanguage.ENGLISH) labelEn else labelTe

    fun parentLevel(): LocationLevel? = when (this) {
        STATES -> null
        DISTRICTS -> STATES
        CONSTITUENCIES -> DISTRICTS
        MANDALS -> CONSTITUENCIES
        VILLAGES -> MANDALS
    }
}

enum class AppLanguage(
    val code: String,
    val title: String,
    val subtitle: String,
) {
    TELUGU(
        code = "te",
        title = "తెలుగు (ప్రాథమికం)",
        subtitle = "Telugu — Primary news & interface language",
    ),
    ENGLISH(
        code = "en",
        title = "English labels + తెలుగు వార్తలు",
        subtitle = "English menus with Telugu news articles",
    );

    companion object {
        fun fromCode(code: String?): AppLanguage =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: TELUGU
    }
}

data class LocationNode(
    val id: String,
    val level: LocationLevel,
    val nameEn: String,
    val nameTe: String,
    val parentId: String = "",
    val stateId: String = "",
    val districtId: String = "",
    val constituencyId: String = "",
    val mandalId: String = "",
) {
    fun displayName(language: AppLanguage = AppLanguage.TELUGU): String =
        if (language == AppLanguage.ENGLISH) nameEn.ifBlank { nameTe } else nameTe.ifBlank { nameEn }
}

data class SelectedLocation(
    val stateId: String = "",
    val stateName: String = "",
    val districtId: String = "",
    val districtName: String = "",
    val constituencyId: String = "",
    val constituencyName: String = "",
    val mandalId: String = "",
    val mandalName: String = "",
    val villageId: String = "",
    val villageName: String = "",
) {
    val isEmpty: Boolean
        get() = stateId.isBlank() &&
            districtId.isBlank() &&
            constituencyId.isBlank() &&
            mandalId.isBlank() &&
            villageId.isBlank() &&
            stateName.isBlank() &&
            districtName.isBlank() &&
            constituencyName.isBlank() &&
            mandalName.isBlank() &&
            villageName.isBlank()

    fun idFor(level: LocationLevel): String = when (level) {
        LocationLevel.STATES -> stateId
        LocationLevel.DISTRICTS -> districtId
        LocationLevel.CONSTITUENCIES -> constituencyId
        LocationLevel.MANDALS -> mandalId
        LocationLevel.VILLAGES -> villageId
    }

    fun nameFor(level: LocationLevel): String = when (level) {
        LocationLevel.STATES -> stateName
        LocationLevel.DISTRICTS -> districtName
        LocationLevel.CONSTITUENCIES -> constituencyName
        LocationLevel.MANDALS -> mandalName
        LocationLevel.VILLAGES -> villageName
    }

    fun parentIdFor(level: LocationLevel): String = when (level) {
        LocationLevel.STATES -> ""
        LocationLevel.DISTRICTS -> stateId
        LocationLevel.CONSTITUENCIES -> districtId
        LocationLevel.MANDALS -> constituencyId
        LocationLevel.VILLAGES -> mandalId
    }

    fun withSelection(
        level: LocationLevel,
        node: LocationNode?,
        language: AppLanguage = AppLanguage.TELUGU,
    ): SelectedLocation {
        val nextId = node?.id.orEmpty()
        val nextName = node?.displayName(language).orEmpty()
        return when (level) {
            LocationLevel.STATES -> SelectedLocation(
                stateId = nextId,
                stateName = nextName,
            )
            LocationLevel.DISTRICTS -> copy(
                districtId = nextId,
                districtName = nextName,
                constituencyId = "",
                constituencyName = "",
                mandalId = "",
                mandalName = "",
                villageId = "",
                villageName = "",
            )
            LocationLevel.CONSTITUENCIES -> copy(
                constituencyId = nextId,
                constituencyName = nextName,
                mandalId = "",
                mandalName = "",
                villageId = "",
                villageName = "",
            )
            LocationLevel.MANDALS -> copy(
                mandalId = nextId,
                mandalName = nextName,
                villageId = "",
                villageName = "",
            )
            LocationLevel.VILLAGES -> copy(
                villageId = nextId,
                villageName = nextName,
            )
        }
    }

    fun formatLabel(fallback: String = "తెలంగాణ · ఆంధ్రప్రదేశ్"): String {
        val parts = listOf(villageName, mandalName, constituencyName, districtName, stateName)
            .map { it.trim() }
            .filter { it.isNotEmpty() }
        return if (parts.isEmpty()) fallback else parts.take(3).joinToString(", ")
    }

    fun formatBreadcrumb(): String =
        listOf(stateName, districtName, constituencyName, mandalName, villageName)
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .joinToString(" › ")

    fun deepestLevel(): LocationLevel? = when {
        villageId.isNotBlank() || villageName.isNotBlank() -> LocationLevel.VILLAGES
        mandalId.isNotBlank() || mandalName.isNotBlank() -> LocationLevel.MANDALS
        constituencyId.isNotBlank() || constituencyName.isNotBlank() -> LocationLevel.CONSTITUENCIES
        districtId.isNotBlank() || districtName.isNotBlank() -> LocationLevel.DISTRICTS
        stateId.isNotBlank() || stateName.isNotBlank() -> LocationLevel.STATES
        else -> null
    }

    fun selectedLevels(): List<LocationLevel> =
        LocationLevel.entries.filter { idFor(it).isNotBlank() || nameFor(it).isNotBlank() }

    companion object {
        val EMPTY = SelectedLocation()
    }
}

enum class NotificationKey(
    val titleTe: String,
    val descriptionTe: String,
) {
    BREAKING(
        titleTe = "బ్రేకింగ్ న్యూస్ అలర్ట్స్",
        descriptionTe = "ముఖ్యమైన తక్షణ వార్తలు వెలువడిన వెంటనే సమాచారం.",
    ),
    LOCAL(
        titleTe = "స్థానిక వార్తలు",
        descriptionTe = "మీరు ఎంచుకున్న జిల్లా, మండలం మరియు గ్రామ వార్తలు.",
    ),
    TOP_STORIES(
        titleTe = "ప్రధాన కథనాలు",
        descriptionTe = "రోజువారీ ముఖ్యమైన రాజకీయ, రాష్ట్ర, జాతీయ అప్‌డేట్లు.",
    ),
    JOBS_EDUCATION(
        titleTe = "ఉద్యోగాలు & విద్య",
        descriptionTe = "నోటిఫికేషన్లు, పరీక్షల ఫలితాలు మరియు విద్యా వార్తలు.",
    ),
}

data class NotificationPreferences(
    val breaking: Boolean = true,
    val local: Boolean = true,
    val topStories: Boolean = false,
    val jobsEducation: Boolean = true,
) {
    fun isEnabled(key: NotificationKey): Boolean = when (key) {
        NotificationKey.BREAKING -> breaking
        NotificationKey.LOCAL -> local
        NotificationKey.TOP_STORIES -> topStories
        NotificationKey.JOBS_EDUCATION -> jobsEducation
    }

    fun toggle(key: NotificationKey): NotificationPreferences = when (key) {
        NotificationKey.BREAKING -> copy(breaking = !breaking)
        NotificationKey.LOCAL -> copy(local = !local)
        NotificationKey.TOP_STORIES -> copy(topStories = !topStories)
        NotificationKey.JOBS_EDUCATION -> copy(jobsEducation = !jobsEducation)
    }
}

data class LocationDirectory(
    val states: List<LocationNode> = emptyList(),
    val districts: List<LocationNode> = emptyList(),
    val constituencies: List<LocationNode> = emptyList(),
    val mandals: List<LocationNode> = emptyList(),
    val villages: List<LocationNode> = emptyList(),
    val isReferenceFallback: Boolean = false,
) {
    fun nodesFor(level: LocationLevel): List<LocationNode> = when (level) {
        LocationLevel.STATES -> states
        LocationLevel.DISTRICTS -> districts
        LocationLevel.CONSTITUENCIES -> constituencies
        LocationLevel.MANDALS -> mandals
        LocationLevel.VILLAGES -> villages
    }

    fun childrenOf(level: LocationLevel, parentId: String): List<LocationNode> {
        if (level == LocationLevel.STATES) return states
        if (parentId.isBlank()) return emptyList()
        return nodesFor(level).filter { node ->
            when {
                node.parentId == parentId -> true
                level == LocationLevel.DISTRICTS && node.stateId == parentId -> true
                level == LocationLevel.CONSTITUENCIES && node.districtId == parentId -> true
                level == LocationLevel.MANDALS && node.constituencyId == parentId -> true
                level == LocationLevel.VILLAGES && node.mandalId == parentId -> true
                else -> false
            }
        }
    }
}

/**
 * Built-in Telangana & Andhra Pradesh geographic reference used only when
 * Firestore's `states` collection has no active records yet or Firebase is unconfigured.
 */
object ReferenceLocations {
    val DEFAULT = LocationDirectory(
        states = listOf(
            LocationNode("telangana", LocationLevel.STATES, "Telangana", "తెలంగాణ"),
            LocationNode("andhra-pradesh", LocationLevel.STATES, "Andhra Pradesh", "ఆంధ్రప్రదేశ్"),
        ),
        districts = listOf(
            LocationNode("hyderabad", LocationLevel.DISTRICTS, "Hyderabad", "హైదరాబాద్", "telangana", stateId = "telangana"),
            LocationNode("rangareddy", LocationLevel.DISTRICTS, "Rangareddy", "రంగారెడ్డి", "telangana", stateId = "telangana"),
            LocationNode("warangal", LocationLevel.DISTRICTS, "Warangal", "వరంగల్", "telangana", stateId = "telangana"),
            LocationNode("karimnagar", LocationLevel.DISTRICTS, "Karimnagar", "కరీంనగర్", "telangana", stateId = "telangana"),
            LocationNode("khammam", LocationLevel.DISTRICTS, "Khammam", "ఖమ్మం", "telangana", stateId = "telangana"),
            LocationNode("nizamabad", LocationLevel.DISTRICTS, "Nizamabad", "నిజామాబాద్", "telangana", stateId = "telangana"),
            LocationNode("nalgonda", LocationLevel.DISTRICTS, "Nalgonda", "నల్గొండ", "telangana", stateId = "telangana"),
            LocationNode("visakhapatnam", LocationLevel.DISTRICTS, "Visakhapatnam", "విశాఖపట్నం", "andhra-pradesh", stateId = "andhra-pradesh"),
            LocationNode("ntr-vijayawada", LocationLevel.DISTRICTS, "NTR (Vijayawada)", "ఎన్టీఆర్ (విజయవాడ)", "andhra-pradesh", stateId = "andhra-pradesh"),
            LocationNode("east-godavari", LocationLevel.DISTRICTS, "East Godavari", "తూర్పు గోదావరి", "andhra-pradesh", stateId = "andhra-pradesh"),
            LocationNode("guntur", LocationLevel.DISTRICTS, "Guntur", "గుంటూరు", "andhra-pradesh", stateId = "andhra-pradesh"),
            LocationNode("tirupati", LocationLevel.DISTRICTS, "Tirupati", "తిరుపతి", "andhra-pradesh", stateId = "andhra-pradesh"),
            LocationNode("kurnool", LocationLevel.DISTRICTS, "Kurnool", "కర్నూలు", "andhra-pradesh", stateId = "andhra-pradesh"),
        ),
        constituencies = listOf(
            LocationNode("serilingampally", LocationLevel.CONSTITUENCIES, "Serilingampally", "శేరిలింగంపల్లి", "rangareddy", stateId = "telangana", districtId = "rangareddy"),
            LocationNode("jubilee-hills", LocationLevel.CONSTITUENCIES, "Jubilee Hills", "జూబ్లీహిల్స్", "hyderabad", stateId = "telangana", districtId = "hyderabad"),
            LocationNode("khairatabad", LocationLevel.CONSTITUENCIES, "Khairatabad", "ఖైరతాబాద్", "hyderabad", stateId = "telangana", districtId = "hyderabad"),
            LocationNode("secunderabad", LocationLevel.CONSTITUENCIES, "Secunderabad", "సికింద్రాబాద్", "hyderabad", stateId = "telangana", districtId = "hyderabad"),
            LocationNode("warangal-east", LocationLevel.CONSTITUENCIES, "Warangal East", "వరంగల్ తూర్పు", "warangal", stateId = "telangana", districtId = "warangal"),
            LocationNode("rajahmundry-city", LocationLevel.CONSTITUENCIES, "Rajahmundry City", "రాజమండ్రి సిటీ", "east-godavari", stateId = "andhra-pradesh", districtId = "east-godavari"),
            LocationNode("visakhapatnam-east", LocationLevel.CONSTITUENCIES, "Visakhapatnam East", "విశాఖపట్నం తూర్పు", "visakhapatnam", stateId = "andhra-pradesh", districtId = "visakhapatnam"),
            LocationNode("vijayawada-central", LocationLevel.CONSTITUENCIES, "Vijayawada Central", "విజయవాడ సెంట్రల్", "ntr-vijayawada", stateId = "andhra-pradesh", districtId = "ntr-vijayawada"),
            LocationNode("guntur-west", LocationLevel.CONSTITUENCIES, "Guntur West", "గుంటూరు పశ్చిమ", "guntur", stateId = "andhra-pradesh", districtId = "guntur"),
        ),
        mandals = listOf(
            LocationNode("madhapur", LocationLevel.MANDALS, "Serilingampally / Madhapur", "మాదాపూర్", "serilingampally", districtId = "rangareddy", constituencyId = "serilingampally"),
            LocationNode("shaikpet", LocationLevel.MANDALS, "Shaikpet", "షేక్‌పేట్", "jubilee-hills", districtId = "hyderabad", constituencyId = "jubilee-hills"),
            LocationNode("khairatabad-m", LocationLevel.MANDALS, "Khairatabad", "ఖైరతాబాద్", "khairatabad", districtId = "hyderabad", constituencyId = "khairatabad"),
            LocationNode("rajahmundry-urban", LocationLevel.MANDALS, "Rajahmundry Urban", "రాజమండ్రి అర్బన్", "rajahmundry-city", districtId = "east-godavari", constituencyId = "rajahmundry-city"),
            LocationNode("kadiam", LocationLevel.MANDALS, "Kadiam", "కడియం", "rajahmundry-city", districtId = "east-godavari", constituencyId = "rajahmundry-city"),
            LocationNode("vijayawada-urban", LocationLevel.MANDALS, "Vijayawada Urban", "విజయవాడ అర్బన్", "vijayawada-central", districtId = "ntr-vijayawada", constituencyId = "vijayawada-central"),
        ),
        villages = listOf(
            LocationNode("hitec-city", LocationLevel.VILLAGES, "HITEC City", "హైటెక్ సిటీ", "madhapur", mandalId = "madhapur"),
            LocationNode("gachibowli", LocationLevel.VILLAGES, "Gachibowli", "గచ్చిబౌలి", "madhapur", mandalId = "madhapur"),
            LocationNode("dowleswaram", LocationLevel.VILLAGES, "Dowleswaram", "ధవళేశ్వరం", "rajahmundry-urban", mandalId = "rajahmundry-urban"),
            LocationNode("kadiam-v", LocationLevel.VILLAGES, "Kadiam", "కడియం", "kadiam", mandalId = "kadiam"),
        ),
        isReferenceFallback = true,
    )
}
