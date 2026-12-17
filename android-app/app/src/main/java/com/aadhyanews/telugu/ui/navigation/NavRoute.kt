package com.aadhyanews.telugu.ui.navigation

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LocationOn
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.PlayCircle
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.ui.graphics.vector.ImageVector

enum class NavRoute(
    val route: String,
    val labelTe: String,
    val selectedIcon: ImageVector? = null,
    val unselectedIcon: ImageVector? = null,
) {
    Splash(route = "splash", labelTe = "స్ప్లాష్"),
    Onboarding(route = "onboarding", labelTe = "స్వాగతం"),
    Home(
        route = "home",
        labelTe = "హోమ్",
        selectedIcon = Icons.Rounded.Home,
        unselectedIcon = Icons.Outlined.Home,
    ),
    Local(
        route = "local",
        labelTe = "స్థానిక వార్తలు",
        selectedIcon = Icons.Rounded.LocationOn,
        unselectedIcon = Icons.Outlined.LocationOn,
    ),
    Videos(
        route = "videos",
        labelTe = "వీడియోలు",
        selectedIcon = Icons.Rounded.PlayCircle,
        unselectedIcon = Icons.Outlined.PlayCircle,
    ),
    Categories(
        route = "categories",
        labelTe = "విభాగాలు",
        selectedIcon = Icons.Rounded.GridView,
        unselectedIcon = Icons.Outlined.GridView,
    ),
    Profile(
        route = "profile",
        labelTe = "ప్రొఫైల్",
        selectedIcon = Icons.Rounded.Person,
        unselectedIcon = Icons.Outlined.Person,
    );

    companion object {
        val bottomTabs = listOf(Home, Local, Videos, Categories, Profile)
    }
}
