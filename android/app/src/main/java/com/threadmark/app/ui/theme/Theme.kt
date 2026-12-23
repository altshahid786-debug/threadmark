package com.threadmark.app.ui.theme

import android.os.Build
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import com.threadmark.app.data.local.AppThemeMode

data class SemanticColors(
    val paper: Color,
    val surface: Color,
    val surfaceSubtle: Color,
    val border: Color,
    val ink: Color,
    val muted: Color,
    val amber: Color,
    val amberBg: Color,
    val teal: Color,
    val tealBg: Color,
    val coral: Color,
    val coralBg: Color,
    val indigo: Color,
    val indigoBg: Color,
    val sepiaBg: Color = Color(0xFFF4ECD8),
    val sepiaInk: Color = Color(0xFF2B241A),
)

private val LightSemantic = SemanticColors(
    paper = Color(0xFFFAF9F6),
    surface = Color(0xFFFFFFFF),
    surfaceSubtle = Color(0xFFF2EFE9),
    border = Color(0xFFD8D3C9),
    ink = Color(0xFF17191E),
    muted = Color(0xFF565D6A),
    amber = Color(0xFF9A5B00),
    amberBg = Color(0xFFFEF3C7),
    teal = Color(0xFF0F6B66),
    tealBg = Color(0xFFE6F4F2),
    coral = Color(0xFFA62B2B),
    coralBg = Color(0xFFFDECEC),
    indigo = Color(0xFF3E4C8A),
    indigoBg = Color(0xFFEDF0FA),
)

private val DarkSemantic = SemanticColors(
    paper = Color(0xFF111318),
    surface = Color(0xFF181B22),
    surfaceSubtle = Color(0xFF212630),
    border = Color(0xFF2E3442),
    ink = Color(0xFFF3F4F6),
    muted = Color(0xFFA1A9B8),
    amber = Color(0xFFF2B84B),
    amberBg = Color(0xFF2F2511),
    teal = Color(0xFF4FD1C5),
    tealBg = Color(0xFF112D2B),
    coral = Color(0xFFF28B82),
    coralBg = Color(0xFF321B1B),
    indigo = Color(0xFF9AA8E8),
    indigoBg = Color(0xFF1C233A),
)

val LocalSemanticColors = staticCompositionLocalOf { LightSemantic }

private val LightColorScheme = lightColorScheme(
    primary = Color(0xFF17191E),
    onPrimary = Color(0xFFFAF9F6),
    secondary = Color(0xFF0F6B66),
    onSecondary = Color(0xFFFFFFFF),
    tertiary = Color(0xFF9A5B00),
    background = Color(0xFFFAF9F6),
    onBackground = Color(0xFF17191E),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF17191E),
    surfaceVariant = Color(0xFFF2EFE9),
    onSurfaceVariant = Color(0xFF565D6A),
    outline = Color(0xFFD8D3C9),
)

private val DarkColorScheme = darkColorScheme(
    primary = Color(0xFFE5A93C),
    onPrimary = Color(0xFF111318),
    secondary = Color(0xFF4FD1C5),
    onSecondary = Color(0xFF0A1D1B),
    tertiary = Color(0xFFF2B84B),
    background = Color(0xFF111318),
    onBackground = Color(0xFFF3F4F6),
    surface = Color(0xFF181B22),
    onSurface = Color(0xFFF3F4F6),
    surfaceVariant = Color(0xFF212630),
    onSurfaceVariant = Color(0xFFA1A9B8),
    outline = Color(0xFF2E3442),
)

@Composable
fun ThreadmarkTheme(
    mode: AppThemeMode = AppThemeMode.SYSTEM,
    dynamicColors: Boolean = false,
    content: @Composable () -> Unit,
) {
    val isDark = when (mode) {
        AppThemeMode.SYSTEM -> isSystemInDarkTheme()
        AppThemeMode.LIGHT -> false
        AppThemeMode.DARK -> true
    }
    val context = LocalContext.current
    val scheme = when {
        dynamicColors && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S -> {
            if (isDark) dynamicDarkColorScheme(context) else dynamicLightColorScheme(context)
        }
        isDark -> DarkColorScheme
        else -> LightColorScheme
    }
    val sem = if (isDark) DarkSemantic else LightSemantic

    CompositionLocalProvider(LocalSemanticColors provides sem) {
        MaterialTheme(
            colorScheme = scheme,
            content = content,
        )
    }
}
