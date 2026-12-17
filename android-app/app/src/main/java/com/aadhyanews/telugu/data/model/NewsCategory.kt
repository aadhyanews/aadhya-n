package com.aadhyanews.telugu.data.model

data class NewsCategory(
    val id: String,
    val nameTe: String,
    val nameEn: String,
)

object DefaultCategories {
    val ALL = listOf(
        NewsCategory("latest", "తాజా వార్తలు", "Latest News"),
        NewsCategory("breaking", "బ్రేకింగ్ న్యూస్", "Breaking News"),
        NewsCategory("telangana", "తెలంగాణ", "Telangana"),
        NewsCategory("andhra-pradesh", "ఆంధ్రప్రదేశ్", "Andhra Pradesh"),
        NewsCategory("politics", "రాజకీయం", "Politics"),
        NewsCategory("national", "జాతీయ వార్తలు", "National"),
        NewsCategory("international", "అంతర్జాతీయ వార్తలు", "International"),
        NewsCategory("local", "స్థానిక వార్తలు", "Local News"),
        NewsCategory("cinema", "సినిమా", "Cinema"),
        NewsCategory("sports", "క్రీడలు", "Sports"),
        NewsCategory("education", "విద్య", "Education"),
        NewsCategory("jobs", "ఉద్యోగాలు", "Jobs"),
        NewsCategory("agriculture", "వ్యవసాయం", "Agriculture"),
        NewsCategory("health", "ఆరోగ్యం", "Health"),
        NewsCategory("business", "వ్యాపారం", "Business"),
        NewsCategory("devotional", "ఆధ్యాత్మికం", "Devotional"),
        NewsCategory("technology", "టెక్నాలజీ", "Technology"),
        NewsCategory("video-news", "వీడియో వార్తలు", "Video News"),
    )
}
