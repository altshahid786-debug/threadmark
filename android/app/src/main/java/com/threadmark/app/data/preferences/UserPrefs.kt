package com.threadmark.app.data.preferences

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.floatPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.threadmark.app.data.local.AppThemeMode
import com.threadmark.app.data.local.ReaderTheme
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "threadmark_prefs")

data class UserSettings(
    val appTheme: AppThemeMode = AppThemeMode.SYSTEM,
    val readerTheme: ReaderTheme = ReaderTheme.PAPER,
    val readerFontSerif: Boolean = true,
    val readerFontSp: Float = 17f,
    val keepScreenOn: Boolean = false,
    val dynamicColors: Boolean = false,
    val lastProjectId: String? = null,
)

class UserPrefs(private val context: Context) {
    private object Keys {
        val APP_THEME = stringPreferencesKey("app_theme")
        val READER_THEME = stringPreferencesKey("reader_theme")
        val FONT_SERIF = booleanPreferencesKey("font_serif")
        val FONT_SP = floatPreferencesKey("font_sp")
        val KEEP_ON = booleanPreferencesKey("keep_screen_on")
        val DYNAMIC_COLOR = booleanPreferencesKey("dynamic_color")
        val LAST_PROJECT = stringPreferencesKey("last_project_id")
    }

    val settings: Flow<UserSettings> = context.dataStore.data.map { p ->
        UserSettings(
            appTheme = runCatching { AppThemeMode.valueOf(p[Keys.APP_THEME] ?: "") }.getOrDefault(AppThemeMode.SYSTEM),
            readerTheme = runCatching { ReaderTheme.valueOf(p[Keys.READER_THEME] ?: "") }.getOrDefault(ReaderTheme.PAPER),
            readerFontSerif = p[Keys.FONT_SERIF] ?: true,
            readerFontSp = p[Keys.FONT_SP] ?: 17f,
            keepScreenOn = p[Keys.KEEP_ON] ?: false,
            dynamicColors = p[Keys.DYNAMIC_COLOR] ?: false,
            lastProjectId = p[Keys.LAST_PROJECT],
        )
    }

    suspend fun setAppTheme(mode: AppThemeMode) {
        context.dataStore.edit { it[Keys.APP_THEME] = mode.name }
    }

    suspend fun setReaderTheme(theme: ReaderTheme) {
        context.dataStore.edit { it[Keys.READER_THEME] = theme.name }
    }

    suspend fun setReaderFontSerif(serif: Boolean) {
        context.dataStore.edit { it[Keys.FONT_SERIF] = serif }
    }

    suspend fun setReaderFontSp(sp: Float) {
        context.dataStore.edit { it[Keys.FONT_SP] = sp.coerceIn(13f, 26f) }
    }

    suspend fun setKeepScreenOn(keep: Boolean) {
        context.dataStore.edit { it[Keys.KEEP_ON] = keep }
    }

    suspend fun setDynamicColors(enabled: Boolean) {
        context.dataStore.edit { it[Keys.DYNAMIC_COLOR] = enabled }
    }

    suspend fun setLastProjectId(id: String?) {
        context.dataStore.edit {
            if (id == null) it.remove(Keys.LAST_PROJECT) else it[Keys.LAST_PROJECT] = id
        }
    }
}
