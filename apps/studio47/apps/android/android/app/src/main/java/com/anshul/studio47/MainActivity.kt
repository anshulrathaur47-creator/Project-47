package com.anshul.studio47

import android.os.Bundle
import androidx.activity.enableEdgeToEdge
import com.anshul.studio47.files.S47FilesPlugin
import com.anshul.studio47.files.S47WebViewClient
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(SherpaPlugin::class.java)
        registerPlugin(S47FilesPlugin::class.java)
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        // adds the range-capable /_s47_media_/ route; everything else is Capacitor's
        bridge.setWebViewClient(S47WebViewClient(bridge))
    }
}
