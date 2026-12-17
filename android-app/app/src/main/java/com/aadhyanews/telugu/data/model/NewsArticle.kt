package com.aadhyanews.telugu.data.model

data class NewsArticle(
    val id: String,
    val title: String,
    val shortDescription: String,
    val fullDescription: String,
    val categoryId: String,
    val categoryNameTe: String,
    val locationLabel: String,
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
    val imageUrls: List<String> = emptyList(),
    val localDrawableRes: Int? = null,
    val videoUrl: String? = null,
    val reporterId: String = "",
    val reporterName: String = "ఆధ్య న్యూస్ డెస్క్",
    val reporterPhotoUrl: String? = null,
    val source: String = "AADHYA NEWS",
    val publishedLabel: String = "ఇప్పుడే",
    val publishedEpochMs: Long = 0L,
    val isBreaking: Boolean = false,
    val isFeatured: Boolean = false,
    val isTrending: Boolean = false,
    val isSponsored: Boolean = false,
    val viewCount: Long = 0L,
    val likeCount: Int = 0,
    val isLiked: Boolean = false,
    val isBookmarked: Boolean = false,
) {
    val primaryImageUrl: String?
        get() = imageUrls.firstOrNull { it.isNotBlank() }

    fun matchesLocation(location: SelectedLocation, scope: LocationLevel?): Boolean {
        if (scope == null) return true
        val hay = locationLabel.trim().lowercase()

        fun matchPair(
            targetId: String,
            targetName: String,
            artId: String,
            artName: String,
            aliases: List<String> = emptyList(),
        ): Boolean {
            val tid = targetId.trim().lowercase()
            val tname = targetName.trim().lowercase()
            if (tid.isEmpty() && tname.isEmpty()) return true
            val aid = artId.trim().lowercase()
            val aname = artName.trim().lowercase()
            if (tid.isNotEmpty() && aid == tid) return true
            if (tname.isNotEmpty() && (aname == tname || aname.contains(tname) || hay.contains(tname))) {
                return true
            }
            for (alias in aliases) {
                val a = alias.trim().lowercase()
                if (a.isNotEmpty() && (aname.contains(a) || hay.contains(a) || aid == a)) {
                    return true
                }
            }
            return false
        }

        return when (scope) {
            LocationLevel.VILLAGES -> matchPair(location.villageId, location.villageName, villageId, villageName)
            LocationLevel.MANDALS -> matchPair(location.mandalId, location.mandalName, mandalId, mandalName)
            LocationLevel.CONSTITUENCIES -> matchPair(
                location.constituencyId,
                location.constituencyName,
                constituencyId,
                constituencyName,
            )
            LocationLevel.DISTRICTS -> matchPair(location.districtId, location.districtName, districtId, districtName)
            LocationLevel.STATES -> matchPair(
                location.stateId,
                location.stateName,
                stateId,
                stateName,
                aliases = listOfNotNull(
                    location.stateId.takeIf { it.isNotBlank() && categoryId.equals(it, ignoreCase = true) },
                    location.stateName.takeIf { it.isNotBlank() && categoryNameTe.equals(it, ignoreCase = true) },
                ),
            )
        }
    }
}

data class BrandingConfig(
    val logoUrl: String = "",
    val introEnabled: Boolean = true,
    val introTitle: String = "AADHYA NEWS",
    val introSubtitle: String = "ఆధ్య న్యూస్ · నిజం నిక్కచ్చిగా",
    val introDurationMs: Long = 2200L,
    val introTheme: String = "black",
)
