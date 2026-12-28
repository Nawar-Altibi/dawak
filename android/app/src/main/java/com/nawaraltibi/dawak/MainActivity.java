package com.nawaraltibi.dawak;

import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle state) {
        registerPlugin(PhonePlugin.class);
        super.onCreate(state);
        // The window's own colour shows until the page is drawn, light or dark; a colour set here would also print on the paper's margins.
        getBridge().getWebView().setBackgroundColor(Color.TRANSPARENT);
        getWindow().setBackgroundDrawableResource(R.color.opening);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge().getWebView();
                // An open sheet closes first, then the last page, then the app steps aside.
                web.evaluateJavascript("(() => { const d = [...document.querySelectorAll('dialog[open]')].at(-1); if (d) d.close(); return !!d; })()", (closed) -> {
                    if ("true".equals(closed)) return;
                    if (web.canGoBack()) web.goBack();
                    else moveTaskToBack(true);
                });
            }
        });
    }

    /** Tapping a reminder shows today, wherever the app was left. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra("today", false)) getBridge().getWebView().evaluateJavascript("location.hash = '#/'", null);
    }
}
