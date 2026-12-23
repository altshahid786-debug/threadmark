package com.threadmark.app

import android.app.Application
import com.threadmark.app.di.appModule
import org.koin.android.ext.koin.androidContext
import org.koin.core.context.startKoin

class ThreadmarkApp : Application() {
    override fun onCreate() {
        super.onCreate()
        startKoin {
            androidContext(this@ThreadmarkApp)
            modules(appModule)
        }
    }
}
