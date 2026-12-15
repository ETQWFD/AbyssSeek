package com.abyssseek.chat;

import android.content.Context;
import android.content.res.Configuration;

/** Colour tokens for the AbyssSeek UI (dark by default, light alternative). */
public class Palette {
    public final boolean dark;

    public Palette(boolean dark) {
        this.dark = dark;
    }

    public static Palette of(Context c) {
        int mode = Prefs.get(c).themeMode();
        boolean d;
        if (mode == 1) {
            d = false;
        } else if (mode == 2) {
            d = true;
        } else {
            d = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                    == Configuration.UI_MODE_NIGHT_YES;
        }
        return new Palette(d);
    }

    public int bg() { return dark ? 0xFF0B0D10 : 0xFFF7F8FA; }
    public int surface() { return dark ? 0xFF111317 : 0xFFFFFFFF; }
    public int card() { return dark ? 0xFF17191E : 0xFFFFFFFF; }
    public int cardAlt() { return dark ? 0xFF1D2026 : 0xFFF0F2F5; }
    public int dialog() { return dark ? 0xFF23262B : 0xFFFFFFFF; }
    public int line() { return dark ? 0xFF2A2D33 : 0xFFE5E7EB; }
    public int text() { return dark ? 0xFFEBEDF1 : 0xFF14161A; }
    public int textDim() { return dark ? 0xFF8B9099 : 0xFF6B7078; }
    public int textFaint() { return dark ? 0xFF5B6068 : 0xFF9BA1A9; }
    public int accent() { return dark ? 0xFF8FD3F4 : 0xFF1F6FB2; }
    public int accentSoft() { return dark ? 0xFF12222F : 0xFFE8F3FB; }
    public int userBubble() { return dark ? 0xFF1E2A38 : 0xFFE9F1F9; }
    public int userText() { return dark ? 0xFFE6EFF7 : 0xFF10202E; }
    public int danger() { return 0xFFE0605A; }
    public int green() { return 0xFF37C25D; }
    public int icon() { return dark ? 0xFFC2C7CF : 0xFF4A4F57; }
    public int chipBorder() { return dark ? 0xFF33373F : 0xFFDDE1E6; }
    public int scrim() { return 0xAA000000; }
    public int ripple() { return dark ? 0x33FFFFFF : 0x1A000000; }
}