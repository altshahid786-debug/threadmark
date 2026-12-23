package com.threadmark.app.di

import com.threadmark.app.data.local.ThreadmarkDatabase
import com.threadmark.app.data.preferences.UserPrefs
import com.threadmark.app.data.repository.ResearchRepository
import com.threadmark.app.ui.MainViewModel
import okhttp3.OkHttpClient
import org.koin.android.ext.koin.androidContext
import org.koin.core.module.dsl.viewModel
import org.koin.dsl.module
import java.util.concurrent.TimeUnit

val appModule = module {
    single { ThreadmarkDatabase.create(androidContext()) }
    single { get<ThreadmarkDatabase>().dao() }
    single { UserPrefs(androidContext()) }
    single {
        OkHttpClient.Builder()
            .connectTimeout(10, TimeUnit.SECONDS)
            .readTimeout(15, TimeUnit.SECONDS)
            .followRedirects(true)
            .build()
    }
    single { ResearchRepository(androidContext(), get(), get()) }
    viewModel { MainViewModel(get(), get(), get()) }
}
