package com.abyssseek.chat;

import android.content.res.ColorStateList;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Switch;
import android.widget.TextView;

public class FontSizeActivity extends BaseActivity {
    private static final float MIN = 0.85f;
    private static final float STEP = 0.05f;

    private TextView preview1;
    private TextView preview2;
    private SeekBar bar;
    private Switch follow;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        LinearLayout root = Ui.vbox(this);
        root.setBackgroundColor(p.bg());
        setContentView(root);

        root.addView(Ui.topBar(this, p, "字体大小", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        }, null));

        ScrollView scroll = new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        root.addView(scroll, new LinearLayout.LayoutParams(Ui.MATCH, 0, 1f));

        LinearLayout inner = Ui.vbox(this);
        inner.setPadding(Ui.dp(this, 20), Ui.dp(this, 18), Ui.dp(this, 20), Ui.dp(this, 24));
        scroll.addView(inner);

        LinearLayout chipRow = Ui.hbox(this);
        chipRow.setGravity(Gravity.END);
        TextView chip = Ui.tv(this, "预览文字大小", 12, p.textDim(), false);
        chip.setPadding(Ui.dp(this, 12), Ui.dp(this, 6), Ui.dp(this, 12), Ui.dp(this, 6));
        chip.setBackground(Ui.round(p.cardAlt(), Ui.dp(this, 14)));
        chipRow.addView(chip);
        inner.addView(chipRow);

        preview1 = Ui.tv(this, "你可以拖动滑块来调整字体大小。", 16, p.text(), true);
        preview1.setLineSpacing(Ui.dp(this, 6), 1f);
        LinearLayout.LayoutParams p1lp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        p1lp.topMargin = Ui.dp(this, 22);
        inner.addView(preview1, p1lp);

        preview2 = Ui.tv(this, "如果在使用过程中存在问题或建议，可反馈给 AbyssSeek 团队。", 15, p.textDim(), true);
        preview2.setLineSpacing(Ui.dp(this, 6), 1f);
        LinearLayout.LayoutParams p2lp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        p2lp.topMargin = Ui.dp(this, 18);
        inner.addView(preview2, p2lp);

        LinearLayout bottom = Ui.vbox(this);
        bottom.setBackgroundColor(p.bg());
        root.addView(bottom, new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));

        View line = new View(this);
        line.setBackgroundColor(p.line());
        bottom.addView(line, new LinearLayout.LayoutParams(Ui.MATCH, 1));

        LinearLayout followRow = Ui.hbox(this);
        followRow.setPadding(Ui.dp(this, 20), Ui.dp(this, 14), Ui.dp(this, 18), Ui.dp(this, 10));
        TextView followLabel = Ui.tv(this, "跟随系统", 16.5f, p.text(), true);
        followRow.addView(followLabel, new LinearLayout.LayoutParams(0, Ui.WRAP, 1f));

        follow = new Switch(this);
        follow.setChecked(Prefs.get(this).followSystemFont());
        int[][] states = new int[][]{{android.R.attr.state_checked}, new int[]{}};
        follow.setTrackTintList(new ColorStateList(states, new int[]{p.green(), 0xFF3A3F47}));
        follow.setThumbTintList(new ColorStateList(states, new int[]{0xFFFFFFFF, 0xFFCDD1D7}));
        followRow.addView(follow, new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP));
        bottom.addView(followRow);

        LinearLayout sliderRow = Ui.hbox(this);
        sliderRow.setPadding(Ui.dp(this, 18), 0, Ui.dp(this, 18), 0);
        TextView a1 = Ui.tv(this, "A", 12, p.textDim(), true);
        sliderRow.addView(a1);
        bar = new SeekBar(this);
        bar.setMax(Math.round(0.45f / STEP));
        bar.setProgressTintList(ColorStateList.valueOf(p.accent()));
        bar.setThumbTintList(ColorStateList.valueOf(p.accent()));
        bar.setProgressBackgroundTintList(ColorStateList.valueOf(p.line()));
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(0, Ui.WRAP, 1f);
        blp.leftMargin = Ui.dp(this, 10);
        blp.rightMargin = Ui.dp(this, 10);
        sliderRow.addView(bar, blp);
        TextView a2 = Ui.tv(this, "A", 20, p.textDim(), true);
        sliderRow.addView(a2);
        bottom.addView(sliderRow);

        LinearLayout ticks = Ui.hbox(this);
        ticks.setPadding(Ui.dp(this, 44), 0, Ui.dp(this, 44), Ui.dp(this, 22));
        for (int i = 0; i < 6; i++) {
            View tick = new View(this);
            tick.setBackgroundColor(p.line());
            LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(1, Ui.dp(this, 5));
            tlp.weight = 1f;
            ticks.addView(tick, tlp);
        }
        bottom.addView(ticks);

        float initial = Prefs.get(this).followSystemFont()
                ? getResources().getConfiguration().fontScale
                : Prefs.get(this).fontScale();
        int idx = Math.round((initial - MIN) / STEP);
        if (idx < 0) idx = 0;
        if (idx > bar.getMax()) idx = bar.getMax();
        bar.setProgress(idx);
        bar.setEnabled(!Prefs.get(this).followSystemFont());
        applyPreview(initial);

        follow.setOnCheckedChangeListener(new android.widget.CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(android.widget.CompoundButton buttonView, boolean isChecked) {
                Prefs.get(FontSizeActivity.this).setFollowSystemFont(isChecked);
                bar.setEnabled(!isChecked);
                float s = isChecked ? getResources().getConfiguration().fontScale
                        : Prefs.get(FontSizeActivity.this).fontScale();
                applyPreview(s);
            }
        });

        bar.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override
            public void onProgressChanged(SeekBar seekBar, int progress, boolean fromUser) {
                float s = MIN + progress * STEP;
                Prefs.get(FontSizeActivity.this).setFontScale(s);
                Prefs.get(FontSizeActivity.this).setFollowSystemFont(false);
                if (follow.isChecked()) {
                    follow.setChecked(false);
                }
                bar.setEnabled(true);
                applyPreview(s);
            }

            @Override
            public void onStartTrackingTouch(SeekBar seekBar) {
            }

            @Override
            public void onStopTrackingTouch(SeekBar seekBar) {
            }
        });
    }

    private void applyPreview(float scale) {
        preview1.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16 * scale);
        preview2.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15 * scale);
    }
}