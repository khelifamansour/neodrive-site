package fr.neodrive.studio

import android.app.Application

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        QueueStore.init(this)
        Notifier.createChannels(this)
    }
}
