package com.abyssseek.chat;

import android.app.Activity;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;

/** Applies theme + font scale before any view is inflated. */
public class BaseActivity extends Activity {
    protected Palette p;

    @Override
    protected void attachBaseContext(Context base) {
        Prefs prefs = Prefs.get(base);
        Configuration cfg = new Configuration(base.getResources().getConfiguration());
        if (!prefs.followSystemFont()) {
            cfg.fontScale = prefs.fontScale();
        }
        super.attachBaseContext(base.createConfigurationContext(cfg));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        p = Palette.of(this);
        setTheme(p.dark ? R.style.Theme_AbyssSeek : R.style.Theme_AbyssSeek_Light);
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.setStatusBarColor(p.bg());
        w.setNavigationBarColor(p.bg());
        int flags = 0;
        if (!p.dark) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 27) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
        }
        w.getDecorView().setSystemUiVisibility(flags);
    }

    @Override
    protected void onResume() {
        super.onResume();
        float applied = getResources().getConfiguration().fontScale;
        float wanted = Prefs.get(this).followSystemFont() ? applied : Prefs.get(this).fontScale();
        if (!Prefs.get(this).followSystemFont() && Math.abs(applied - wanted) > 0.001f) {
            recreate();
        }
    }
}