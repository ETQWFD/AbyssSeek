package com.abyssseek.chat;

import android.content.Context;
import android.content.SharedPreferences;

/** Local settings storage. Everything stays on the device. */
public class Prefs {
    private static final String NAME = "abyssseek_prefs";
    private static Prefs inst;
    private final SharedPreferences sp;

    private Prefs(Context c) {
        sp = c.getApplicationContext().getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    public static synchronized Prefs get(Context c) {
        if (inst == null) {
            inst = new Prefs(c);
        }
        return inst;
    }

    public int themeMode() { return sp.getInt("theme", 2); }
    public void setThemeMode(int v) { sp.edit().putInt("theme", v).apply(); }

    public float fontScale() { return sp.getFloat("font_scale", 1f); }
    public void setFontScale(float v) { sp.edit().putFloat("font_scale", v).apply(); }
    public boolean followSystemFont() { return sp.getBoolean("font_follow", true); }
    public void setFollowSystemFont(boolean v) { sp.edit().putBoolean("font_follow", v).apply(); }

    public int lang() { return sp.getInt("lang", 0); }
    public void setLang(int v) { sp.edit().putInt("lang", v).apply(); }

    public boolean usageData() { return sp.getBoolean("usage_data", true); }
    public void setUsageData(boolean v) { sp.edit().putBoolean("usage_data", v).apply(); }

    public String phone() { return sp.getString("phone", ""); }
    public void setPhone(String v) { sp.edit().putString("phone", v).apply(); }

    public String email() { return sp.getString("email", ""); }
    public void setEmail(String v) { sp.edit().putString("email", v).apply(); }

    public boolean wechat() { return sp.getBoolean("wechat", false); }
    public void setWechat(boolean v) { sp.edit().putBoolean("wechat", v).apply(); }

    public String nickname() { return sp.getString("nickname", "ET"); }
    public void setNickname(String v) { sp.edit().putString("nickname", v).apply(); }

    public String apiBase() { return sp.getString("api_base", ""); }
    public String apiKey() { return sp.getString("api_key", ""); }
    public String apiModel() { return sp.getString("api_model", "abyssseek-chat"); }

    public void setApi(String base, String key, String model) {
        sp.edit().putString("api_base", base).putString("api_key", key)
                .putString("api_model", model).apply();
    }

    public String conversations() { return sp.getString("conversations", "[]"); }
    public void setConversations(String json) { sp.edit().putString("conversations", json).apply(); }

    public void clearAll() { sp.edit().clear().apply(); }
}