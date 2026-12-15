package com.abyssseek.chat;

import android.content.res.ColorStateList;
import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;

public class DataActivity extends BaseActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(p.bg());
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout root = Ui.vbox(this);
        root.setPadding(0, 0, 0, Ui.dp(this, 26));
        scroll.addView(root, new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));
        setContentView(scroll);

        root.addView(Ui.topBar(this, p, "数据管理", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        }, null));

        root.addView(Ui.section(this, p, "数据"));
        LinearLayout toggleCard = Ui.card(this, p);
        toggleCard.addView(buildToggle());
        addCard(root, toggleCard, 0);

        LinearLayout shareCard = Ui.card(this, p);
        shareCard.addView(Ui.row(this, p, R.drawable.ic_link, "我共享的链接", null, true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        TextView t = Ui.tv(DataActivity.this, "你还没有共享过任何链接。", 14, p.textDim(), false);
                        t.setGravity(android.view.Gravity.CENTER);
                        t.setPadding(Ui.dp(DataActivity.this, 24), Ui.dp(DataActivity.this, 8),
                                Ui.dp(DataActivity.this, 24), 0);
                        Ui.dialog(DataActivity.this, p, "我共享的链接", t, null, "知道了", null);
                    }
                }));
        addCard(root, shareCard, 18);

        LinearLayout deleteCard = Ui.card(this, p);
        LinearLayout row = Ui.hbox(this);
        row.setPadding(Ui.dp(this, 16), 0, Ui.dp(this, 14), 0);
        row.setLayoutParams(new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(this, 57)));
        row.setBackground(Ui.rippleTransparent(0, p.ripple()));
        TextView label = Ui.tv(this, "删除所有历史对话", 16.5f, p.danger(), true);
        row.addView(label);
        row.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Ui.confirm(DataActivity.this, p, "删除所有历史对话", "删除后无法恢复，确定继续吗？", "删除",
                        new Runnable() {
                            @Override
                            public void run() {
                                new Store(DataActivity.this).clear();
                                Ui.toast(DataActivity.this, "已删除所有历史对话");
                            }
                        });
            }
        });
        deleteCard.addView(row);
        addCard(root, deleteCard, 18);
    }

    private void addCard(LinearLayout parent, View card, int topMarginDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        lp.leftMargin = Ui.dp(this, 12);
        lp.rightMargin = Ui.dp(this, 12);
        lp.topMargin = Ui.dp(this, topMarginDp);
        parent.addView(card, lp);
    }

    private View buildToggle() {
        LinearLayout box = Ui.vbox(this);
        box.setPadding(Ui.dp(this, 16), Ui.dp(this, 14), Ui.dp(this, 14), Ui.dp(this, 14));

        LinearLayout top = Ui.hbox(this);
        TextView label = Ui.tv(this, "数据用于优化体验", 16.5f, p.text(), true);
        top.addView(label, new LinearLayout.LayoutParams(0, Ui.WRAP, 1f));

        final Switch sw = new Switch(this);
        sw.setChecked(Prefs.get(this).usageData());
        int[][] states = new int[][]{{android.R.attr.state_checked}, new int[]{}};
        sw.setTrackTintList(new ColorStateList(states, new int[]{p.green(), 0xFF3A3F47}));
        sw.setThumbTintList(new ColorStateList(states, new int[]{0xFFFFFFFF, 0xFFCDD1D7}));
        sw.setOnCheckedChangeListener(new android.widget.CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(android.widget.CompoundButton buttonView, boolean isChecked) {
                Prefs.get(DataActivity.this).setUsageData(isChecked);
            }
        });
        top.addView(sw, new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP));
        box.addView(top);

        TextView desc = Ui.tv(this, "允许我们将你的对话内容用于优化 AbyssSeek 的使用体验。我们保障你的数据隐私安全。",
                12.5f, p.textDim(), false);
        desc.setLineSpacing(Ui.dp(this, 3), 1f);
        LinearLayout.LayoutParams dlp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        dlp.topMargin = Ui.dp(this, 8);
        box.addView(desc, dlp);
        return box;
    }
}