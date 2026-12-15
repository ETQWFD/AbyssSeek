package com.abyssseek.chat;

import android.Manifest;
import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.Dialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.PorterDuff;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.text.Editable;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

public class MainActivity extends BaseActivity {
    private static final int REQ_CAMERA = 101;
    private static final int REQ_GALLERY = 102;
    private static final int REQ_FILE = 103;
    private static final int REQ_AUDIO = 104;

    private Store store;
    private Conv conv;
    private boolean thinkOn = false;
    private boolean searchOn = true;
    private boolean sending = false;
    private String pendingImage = null;

    private FrameLayout root;
    private View content;
    private View scrim;
    private View drawer;
    private int drawerWidth;
    private boolean drawerOpen = false;

    private LinearLayout drawerList;
    private LinearLayout chatList;
    private ScrollView chatScroll;
    private View emptyState;
    private TextView titleView;
    private EditText input;
    private LinearLayout chipThink;
    private LinearLayout chipSearch;
    private FrameLayout actionBtn;
    private ImageView micIcon;
    private ImageView sendIcon;
    private LinearLayout attachPreview;
    private View typingView;
    private Dialog sheetDialog;

    private SpeechRecognizer recognizer;
    private Dialog voiceDialog;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        store = new Store(this);
        root = new FrameLayout(this);
        root.setBackgroundColor(p.bg());

        content = buildContent();
        root.addView(content, new FrameLayout.LayoutParams(Ui.MATCH, Ui.MATCH));

        scrim = new View(this);
        scrim.setBackgroundColor(p.scrim());
        scrim.setAlpha(0f);
        scrim.setVisibility(View.GONE);
        scrim.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                closeDrawer();
            }
        });
        root.addView(scrim, new FrameLayout.LayoutParams(Ui.MATCH, Ui.MATCH));

        drawer = buildDrawer();
        drawerWidth = Ui.dp(this, 302);
        FrameLayout.LayoutParams dlp = new FrameLayout.LayoutParams(drawerWidth, Ui.MATCH, Gravity.START);
        root.addView(drawer, dlp);
        drawer.setTranslationX(-drawerWidth);

        setContentView(root);
        refreshDrawer();
        refreshTitle();
        renderChat();
    }

    private View buildContent() {
        LinearLayout col = Ui.vbox(this);
        col.setBackgroundColor(p.bg());

        FrameLayout bar = new FrameLayout(this);
        bar.setLayoutParams(new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(this, 56)));

        FrameLayout menu = circleIcon(R.drawable.ic_menu, 38, 20);
        FrameLayout.LayoutParams mlp = new FrameLayout.LayoutParams(Ui.dp(this, 38), Ui.dp(this, 38),
                Gravity.START | Gravity.CENTER_VERTICAL);
        mlp.leftMargin = Ui.dp(this, 10);
        bar.addView(menu, mlp);
        menu.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openDrawer();
            }
        });

        titleView = Ui.tv(this, "新对话", 17.5f, p.text(), true);
        bar.addView(titleView, new FrameLayout.LayoutParams(Ui.WRAP, Ui.WRAP, Gravity.CENTER));

        FrameLayout plus = circleIcon(R.drawable.ic_add_circle, 38, 22);
        FrameLayout.LayoutParams plp = new FrameLayout.LayoutParams(Ui.dp(this, 38), Ui.dp(this, 38),
                Gravity.END | Gravity.CENTER_VERTICAL);
        plp.rightMargin = Ui.dp(this, 10);
        bar.addView(plus, plp);
        plus.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                newChat();
            }
        });

        col.addView(bar);

        FrameLayout chatArea = new FrameLayout(this);
        LinearLayout.LayoutParams calp = new LinearLayout.LayoutParams(Ui.MATCH, 0, 1f);
        col.addView(chatArea, calp);

        chatScroll = new ScrollView(this);
        chatScroll.setFillViewport(true);
        chatScroll.setClipToPadding(false);
        chatScroll.setVerticalScrollBarEnabled(false);
        chatList = Ui.vbox(this);
        chatList.setPadding(Ui.dp(this, 16), 0, Ui.dp(this, 16), Ui.dp(this, 10));
        chatScroll.addView(chatList, new FrameLayout.LayoutParams(Ui.MATCH, Ui.WRAP));
        chatArea.addView(chatScroll, new FrameLayout.LayoutParams(Ui.MATCH, Ui.MATCH));

        emptyState = buildEmptyState();
        FrameLayout.LayoutParams elp = new FrameLayout.LayoutParams(Ui.WRAP, Ui.WRAP, Gravity.CENTER);
        chatArea.addView(emptyState, elp);

        col.addView(buildComposer());
        return col;
    }

    private View buildEmptyState() {
        LinearLayout v = Ui.vbox(this);
        v.setGravity(Gravity.CENTER_HORIZONTAL);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo_round);
        v.addView(logo, new LinearLayout.LayoutParams(Ui.dp(this, 92), Ui.dp(this, 92)));

        TextView greet = Ui.tv(this, "今天有什么可以帮到你？", 18.5f, p.text(), true);
        greet.setLetterSpacing(0.05f);
        LinearLayout.LayoutParams glp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        glp.topMargin = Ui.dp(this, 26);
        v.addView(greet, glp);

        TextView brand = Ui.tv(this, "AbyssSeek · 渊索", 12, p.textFaint(), false);
        brand.setLetterSpacing(0.12f);
        LinearLayout.LayoutParams blp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        blp.topMargin = Ui.dp(this, 12);
        v.addView(brand, blp);
        return v;
    }

    private View buildComposer() {
        LinearLayout wrap = Ui.vbox(this);
        wrap.setPadding(Ui.dp(this, 12), Ui.dp(this, 4), Ui.dp(this, 12), Ui.dp(this, 14));

        attachPreview = Ui.hbox(this);
        attachPreview.setVisibility(View.GONE);
        wrap.addView(attachPreview);

        LinearLayout box = Ui.vbox(this);
        box.setBackground(Ui.stroke(p.card(), p.line(), Ui.dp(this, 26), Ui.dp(this, 1)));
        box.setPadding(Ui.dp(this, 16), Ui.dp(this, 10), Ui.dp(this, 10), Ui.dp(this, 8));

        input = new EditText(this);
        input.setBackground(null);
        input.setHint("发消息或按住说话");
        input.setHintTextColor(p.textFaint());
        input.setTextColor(p.text());
        input.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f);
        input.setTypeface(Ui.serif());
        input.setPadding(0, Ui.dp(this, 4), 0, Ui.dp(this, 4));
        input.setMinLines(1);
        input.setMaxLines(6);
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT
                | android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        input.setImeOptions(EditorInfo.IME_ACTION_NONE);
        box.addView(input, new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));

        LinearLayout tools = Ui.hbox(this);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        tlp.topMargin = Ui.dp(this, 6);
        tools.setLayoutParams(tlp);

        chipThink = buildChip("深度思考", R.drawable.ic_atom, 0);
        tools.addView(chipThink);
        chipSearch = buildChip("智能搜索", R.drawable.ic_globe, 1);
        LinearLayout.LayoutParams c2 = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        c2.leftMargin = Ui.dp(this, 8);
        tools.addView(chipSearch, c2);

        View spacer = new View(this);
        tools.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));

        FrameLayout plus = smallIconButton(R.drawable.ic_add, 18);
        tools.addView(plus);
        plus.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showAttachSheet();
            }
        });

        actionBtn = new FrameLayout(this);
        actionBtn.setBackground(Ui.ripple(p.card(), Ui.dp(this, 16), p.ripple()));
        LinearLayout.LayoutParams alp = new LinearLayout.LayoutParams(Ui.dp(this, 32), Ui.dp(this, 32));
        alp.leftMargin = Ui.dp(this, 4);
        actionBtn.setLayoutParams(alp);
        micIcon = Ui.icon(this, R.drawable.ic_wave, 18, p.textDim());
        FrameLayout.LayoutParams milp = new FrameLayout.LayoutParams(Ui.dp(this, 18), Ui.dp(this, 18), Gravity.CENTER);
        actionBtn.addView(micIcon, milp);
        sendIcon = Ui.icon(this, R.drawable.ic_send, 18, p.accent());
        FrameLayout.LayoutParams silp = new FrameLayout.LayoutParams(Ui.dp(this, 18), Ui.dp(this, 18), Gravity.CENTER);
        actionBtn.addView(sendIcon, silp);
        sendIcon.setVisibility(View.GONE);
        tools.addView(actionBtn);

        actionBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (input.getText().length() > 0) {
                    sendMessage();
                } else {
                    Ui.toast(MainActivity.this, "按住说话，松开结束");
                }
            }
        });
        actionBtn.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                if (input.getText().length() == 0) {
                    startVoice();
                    return true;
                }
                return false;
            }
        });

        box.addView(tools);
        wrap.addView(box, new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));

        input.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
                boolean has = s.length() > 0;
                micIcon.setVisibility(has ? View.GONE : View.VISIBLE);
                sendIcon.setVisibility(has ? View.VISIBLE : View.GONE);
            }

            @Override
            public void afterTextChanged(Editable s) {
            }
        });
        return wrap;
    }

    private LinearLayout buildChip(String label, int iconRes, final int which) {
        LinearLayout chip = Ui.hbox(this);
        chip.setPadding(Ui.dp(this, 10), Ui.dp(this, 5), Ui.dp(this, 12), Ui.dp(this, 5));
        ImageView iv = Ui.icon(this, iconRes, 13, p.textDim());
        chip.addView(iv, new LinearLayout.LayoutParams(Ui.dp(this, 13), Ui.dp(this, 13)));
        TextView t = Ui.tv(this, label, 12.5f, p.textDim(), false);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        tlp.leftMargin = Ui.dp(this, 5);
        chip.addView(t, tlp);
        final LinearLayout chipRef = chip;
        chip.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (which == 0) {
                    thinkOn = !thinkOn;
                    styleChip(chipRef, thinkOn);
                } else {
                    searchOn = !searchOn;
                    styleChip(chipRef, searchOn);
                }
            }
        });
        styleChip(chip, which == 0 ? thinkOn : searchOn);
        return chip;
    }

    private void styleChip(LinearLayout chip, boolean on) {
        if (on) {
            int border = (p.accent() & 0x00FFFFFF) | 0x66000000;
            chip.setBackground(Ui.stroke(p.accentSoft(), border, Ui.dp(this, 20), Ui.dp(this, 1)));
        } else {
            chip.setBackground(Ui.stroke(0, p.chipBorder(), Ui.dp(this, 20), Ui.dp(this, 1)));
        }
        int color = on ? p.accent() : p.textDim();
        ((ImageView) chip.getChildAt(0)).setColorFilter(color, PorterDuff.Mode.SRC_IN);
        ((TextView) chip.getChildAt(1)).setTextColor(color);
    }

    private FrameLayout smallIconButton(int res, float iconDp) {
        FrameLayout f = new FrameLayout(this);
        f.setBackground(Ui.ripple(0, Ui.dp(this, 16), p.ripple()));
        f.setLayoutParams(new LinearLayout.LayoutParams(Ui.dp(this, 32), Ui.dp(this, 32)));
        ImageView iv = Ui.icon(this, res, iconDp, p.textDim());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Ui.dp(this, iconDp), Ui.dp(this, iconDp), Gravity.CENTER);
        f.addView(iv, lp);
        return f;
    }

    private FrameLayout circleIcon(int res, float boxDp, float iconDp) {
        FrameLayout f = new FrameLayout(this);
        f.setBackground(Ui.ripple(p.card(), Ui.dp(this, boxDp / 2f), p.ripple()));
        ImageView iv = Ui.icon(this, res, iconDp, p.text());
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Ui.dp(this, iconDp), Ui.dp(this, iconDp), Gravity.CENTER);
        f.addView(iv, lp);
        return f;
    }

    private View buildDrawer() {
        LinearLayout panel = Ui.vbox(this);
        panel.setBackgroundColor(p.surface());
        panel.setElevation(Ui.dp(this, 16));

        ScrollView sv = new ScrollView(this);
        sv.setLayoutParams(new LinearLayout.LayoutParams(Ui.MATCH, 0, 1f));
        sv.setVerticalScrollBarEnabled(false);
        drawerList = Ui.vbox(this);
        drawerList.setPadding(0, Ui.dp(this, 16), 0, Ui.dp(this, 8));
        sv.addView(drawerList);
        panel.addView(sv);

        LinearLayout user = Ui.hbox(this);
        user.setPadding(Ui.dp(this, 16), Ui.dp(this, 10), Ui.dp(this, 12), Ui.dp(this, 18));
        user.setBackground(Ui.rippleTransparent(0, p.ripple()));

        TextView avatar = Ui.tv(this, initials(), 11.5f, 0xFFEDF2F7, false);
        avatar.setGravity(Gravity.CENTER);
        avatar.setBackground(Ui.round(0xFF33414F, Ui.dp(this, 15)));
        user.addView(avatar, new LinearLayout.LayoutParams(Ui.dp(this, 30), Ui.dp(this, 30)));

        TextView name = Ui.tv(this, Prefs.get(this).nickname(), 15.5f, p.text(), true);
        LinearLayout.LayoutParams nlp = new LinearLayout.LayoutParams(0, Ui.WRAP, 1f);
        nlp.leftMargin = Ui.dp(this, 10);
        user.addView(name, nlp);

        ImageView more = Ui.icon(this, R.drawable.ic_more, 18, p.textDim());
        more.setPadding(Ui.dp(this, 6), Ui.dp(this, 6), Ui.dp(this, 6), Ui.dp(this, 6));
        user.addView(more, new LinearLayout.LayoutParams(Ui.dp(this, 30), Ui.dp(this, 30)));
        more.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                userMenu();
            }
        });
        user.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                closeDrawer();
                startActivity(new Intent(MainActivity.this, SettingsActivity.class));
            }
        });
        panel.addView(user);
        return panel;
    }

    private String initials() {
        String n = Prefs.get(this).nickname().trim();
        if (n.length() == 0) return "AS";
        return n.length() >= 2 ? n.substring(0, 2).toUpperCase() : n.toUpperCase();
    }

    private void refreshDrawer() {
        if (drawerList == null) return;
        drawerList.removeAllViews();
        List<Conv> list = store.list();
        if (list.isEmpty()) {
            TextView t = Ui.tv(this, "暂无对话", 14, p.textFaint(), false);
            t.setPadding(Ui.dp(this, 20), Ui.dp(this, 12), Ui.dp(this, 20), Ui.dp(this, 12));
            drawerList.addView(t);
            return;
        }
        String lastGroup = null;
        for (final Conv c : list) {
            String g = groupOf(c.updated);
            if (!g.equals(lastGroup)) {
                lastGroup = g;
                TextView h = Ui.tv(this, g, 12.5f, p.textFaint(), false);
                h.setPadding(Ui.dp(this, 20), Ui.dp(this, 16), Ui.dp(this, 20), Ui.dp(this, 6));
                drawerList.addView(h);
            }
            TextView row = Ui.tv(this, TextUtils.isEmpty(c.title) ? "新对话" : c.title, 15.5f, p.text(), true);
            row.setSingleLine(true);
            row.setEllipsize(TextUtils.TruncateAt.END);
            row.setPadding(Ui.dp(this, 20), Ui.dp(this, 11), Ui.dp(this, 20), Ui.dp(this, 11));
            row.setBackground(Ui.rippleTransparent(0, p.ripple()));
            row.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    conv = c;
                    closeDrawer();
                    refreshTitle();
                    renderChat();
                }
            });
            row.setOnLongClickListener(new View.OnLongClickListener() {
                @Override
                public boolean onLongClick(View v) {
                    convMenu(c);
                    return true;
                }
            });
            drawerList.addView(row);
        }
    }

    private String groupOf(long ts) {
        if (ts <= 0) return "更早";
        Calendar now = Calendar.getInstance();
        Calendar t = Calendar.getInstance();
        t.setTimeInMillis(ts);
        if (sameDay(now, t)) return "今天";
        now.add(Calendar.DAY_OF_YEAR, -1);
        if (sameDay(now, t)) return "昨天";
        if (System.currentTimeMillis() - ts < 7L * 24L * 3600L * 1000L) return "7 天内";
        return "更早";
    }

    private boolean sameDay(Calendar a, Calendar b) {
        return a.get(Calendar.YEAR) == b.get(Calendar.YEAR)
                && a.get(Calendar.DAY_OF_YEAR) == b.get(Calendar.DAY_OF_YEAR);
    }

    private void convMenu(final Conv c) {
        LinearLayout body = Ui.vbox(this);
        body.setPadding(0, Ui.dp(this, 6), 0, 0);
        final Dialog[] holder = new Dialog[1];

        TextView rename = Ui.tv(this, "重命名", 15.5f, p.text(), true);
        rename.setPadding(Ui.dp(this, 22), Ui.dp(this, 14), Ui.dp(this, 22), Ui.dp(this, 14));
        rename.setBackground(Ui.rippleTransparent(0, p.ripple()));
        rename.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (holder[0] != null) holder[0].dismiss();
                renameDialog(c);
            }
        });
        body.addView(rename);

        TextView del = Ui.tv(this, "删除", 15.5f, p.danger(), true);
        del.setPadding(Ui.dp(this, 22), Ui.dp(this, 14), Ui.dp(this, 22), Ui.dp(this, 14));
        del.setBackground(Ui.rippleTransparent(0, p.ripple()));
        del.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (holder[0] != null) holder[0].dismiss();
                Ui.confirm(MainActivity.this, p, "删除对话", "删除后无法恢复，确定删除「" + c.title + "」吗？", "删除",
                        new Runnable() {
                            @Override
                            public void run() {
                                store.delete(c);
                                if (c == conv) {
                                    conv = null;
                                    refreshTitle();
                                    renderChat();
                                }
                                refreshDrawer();
                            }
                        });
            }
        });
        body.addView(del);

        holder[0] = Ui.dialog(this, p, "对话", body, null, "取消", null);
    }

    private void renameDialog(final Conv c) {
        final EditText e = new EditText(this);
        e.setText(c.title);
        e.setSingleLine(true);
        e.setTextColor(p.text());
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f);
        e.setBackground(Ui.round(p.cardAlt(), Ui.dp(this, 12)));
        e.setPadding(Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12));
        LinearLayout body = Ui.vbox(this);
        body.setPadding(Ui.dp(this, 20), Ui.dp(this, 10), Ui.dp(this, 20), 0);
        body.addView(e);
        Ui.dialog(this, p, "重命名对话", body, "取消", "保存", new Runnable() {
            @Override
            public void run() {
                String t = e.getText().toString().trim();
                if (t.length() > 0) {
                    c.title = t;
                    store.save();
                    refreshDrawer();
                    refreshTitle();
                }
            }
        });
    }

    private void userMenu() {
        LinearLayout body = Ui.vbox(this);
        body.setPadding(0, Ui.dp(this, 6), 0, 0);
        final Dialog[] holder = new Dialog[1];

        TextView settings = Ui.tv(this, "设置", 15.5f, p.text(), true);
        settings.setPadding(Ui.dp(this, 22), Ui.dp(this, 14), Ui.dp(this, 22), Ui.dp(this, 14));
        settings.setBackground(Ui.rippleTransparent(0, p.ripple()));
        settings.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (holder[0] != null) holder[0].dismiss();
                closeDrawer();
                startActivity(new Intent(MainActivity.this, SettingsActivity.class));
            }
        });
        body.addView(settings);

        TextView rename = Ui.tv(this, "修改昵称", 15.5f, p.text(), true);
        rename.setPadding(Ui.dp(this, 22), Ui.dp(this, 14), Ui.dp(this, 22), Ui.dp(this, 14));
        rename.setBackground(Ui.rippleTransparent(0, p.ripple()));
        rename.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (holder[0] != null) holder[0].dismiss();
                renameNickname();
            }
        });
        body.addView(rename);

        TextView clear = Ui.tv(this, "清空对话记录", 15.5f, p.danger(), true);
        clear.setPadding(Ui.dp(this, 22), Ui.dp(this, 14), Ui.dp(this, 22), Ui.dp(this, 14));
        clear.setBackground(Ui.rippleTransparent(0, p.ripple()));
        clear.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (holder[0] != null) holder[0].dismiss();
                Ui.confirm(MainActivity.this, p, "清空对话记录", "所有对话都将被删除且无法恢复。", "清空",
                        new Runnable() {
                            @Override
                            public void run() {
                                store.clear();
                                conv = null;
                                refreshDrawer();
                                refreshTitle();
                                renderChat();
                            }
                        });
            }
        });
        body.addView(clear);

        holder[0] = Ui.dialog(this, p, "账号", body, null, "取消", null);
    }

    private void renameNickname() {
        final EditText e = new EditText(this);
        e.setText(Prefs.get(this).nickname());
        e.setSingleLine(true);
        e.setTextColor(p.text());
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15.5f);
        e.setBackground(Ui.round(p.cardAlt(), Ui.dp(this, 12)));
        e.setPadding(Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12));
        LinearLayout body = Ui.vbox(this);
        body.setPadding(Ui.dp(this, 20), Ui.dp(this, 10), Ui.dp(this, 20), 0);
        body.addView(e);
        Ui.dialog(this, p, "修改昵称", body, "取消", "保存", new Runnable() {
            @Override
            public void run() {
                String t = e.getText().toString().trim();
                if (t.length() > 0) {
                    Prefs.get(MainActivity.this).setNickname(t);
                    closeDrawer();
                    root.removeView(drawer);
                    drawer = buildDrawer();
                    FrameLayout.LayoutParams dlp = new FrameLayout.LayoutParams(drawerWidth, Ui.MATCH, Gravity.START);
                    root.addView(drawer, dlp);
                    drawer.setTranslationX(-drawerWidth);
                    refreshDrawer();
                }
            }
        });
    }

    private void openDrawer() {
        refreshDrawer();
        drawerOpen = true;
        scrim.setVisibility(View.VISIBLE);
        scrim.animate().alpha(1f).setDuration(220).start();
        drawer.animate().translationX(0).setDuration(220).start();
    }

    private void closeDrawer() {
        drawerOpen = false;
        drawer.animate().translationX(-drawerWidth).setDuration(190).start();
        scrim.animate().alpha(0f).setDuration(190).withEndAction(new Runnable() {
            @Override
            public void run() {
                scrim.setVisibility(View.GONE);
            }
        }).start();
    }

    private void newChat() {
        conv = null;
        input.setText("");
        pendingImage = null;
        updateAttachPreview();
        refreshTitle();
        renderChat();
        hideKeyboard();
    }

    private void refreshTitle() {
        if (titleView != null) {
            titleView.setText(conv == null || TextUtils.isEmpty(conv.title) ? "新对话" : conv.title);
        }
    }

    private void renderChat() {
        if (chatList == null) return;
        chatList.removeAllViews();
        boolean empty = (conv == null || conv.msgs.isEmpty()) && typingView == null;
        if (empty) {
            emptyState.setVisibility(View.VISIBLE);
            chatScroll.setVisibility(View.GONE);
            return;
        }
        emptyState.setVisibility(View.GONE);
        chatScroll.setVisibility(View.VISIBLE);
        if (conv != null) {
            for (Msg m : conv.msgs) {
                chatList.addView("user".equals(m.role) ? userView(m) : aiView(m));
            }
        }
        if (typingView != null) {
            chatList.addView(typingView);
        }
        chatScroll.post(new Runnable() {
            @Override
            public void run() {
                chatScroll.fullScroll(View.FOCUS_DOWN);
            }
        });
    }

    private View userView(Msg m) {
        LinearLayout row = Ui.vbox(this);
        row.setGravity(Gravity.END);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        rlp.topMargin = Ui.dp(this, 18);
        row.setLayoutParams(rlp);

        LinearLayout bubble = Ui.vbox(this);
        bubble.setBackground(Ui.round(p.userBubble(), Ui.dp(this, 18)));
        bubble.setPadding(Ui.dp(this, 14), Ui.dp(this, 10), Ui.dp(this, 14), Ui.dp(this, 10));
        bubble.setClickable(true);

        if (m.img != null && m.img.length() > 0) {
            Bitmap bmp = BitmapFactory.decodeFile(m.img);
            if (bmp != null) {
                ImageView iv = new ImageView(this);
                iv.setImageBitmap(bmp);
                iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
                int w = Math.min(Ui.dp(this, 220), bmp.getWidth());
                int h = (int) (w * (float) bmp.getHeight() / Math.max(1, bmp.getWidth()));
                LinearLayout.LayoutParams ilp = new LinearLayout.LayoutParams(w, Math.min(h, Ui.dp(this, 260)));
                iv.setBackground(Ui.round(0xFF000000, Ui.dp(this, 12)));
                iv.setClipToOutline(true);
                bubble.addView(iv, ilp);
            }
        }

        if (m.text != null && m.text.length() > 0) {
            TextView t = Ui.tv(this, m.text, 15.5f, p.userText(), false);
            t.setLineSpacing(Ui.dp(this, 4), 1f);
            int maxWidth = getResources().getDisplayMetrics().widthPixels - Ui.dp(this, 96);
            t.setMaxWidth(maxWidth);
            if (m.img != null && m.img.length() > 0) {
                t.setPadding(0, Ui.dp(this, 6), 0, 0);
            }
            bubble.addView(t);
        }

        final String copyText = m.text;
        bubble.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                Ui.copy(MainActivity.this, copyText);
                return true;
            }
        });
        row.addView(bubble);
        return row;
    }

    private View aiView(Msg m) {
        LinearLayout row = Ui.hbox(this);
        row.setGravity(Gravity.TOP);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        rlp.topMargin = Ui.dp(this, 18);
        row.setLayoutParams(rlp);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo_round);
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(Ui.dp(this, 26), Ui.dp(this, 26));
        llp.topMargin = Ui.dp(this, 2);
        row.addView(logo, llp);

        LinearLayout col = Ui.vbox(this);
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(0, Ui.WRAP, 1f);
        clp.leftMargin = Ui.dp(this, 10);
        row.addView(col, clp);

        if (m.reason != null && m.reason.length() > 0) {
            LinearLayout head = Ui.hbox(this);
            ImageView ai = Ui.icon(this, R.drawable.ic_atom, 13, p.textFaint());
            head.addView(ai, new LinearLayout.LayoutParams(Ui.dp(this, 13), Ui.dp(this, 13)));
            TextView label = Ui.tv(this, "已深度思考", 12.5f, p.textDim(), false);
            LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
            tlp.leftMargin = Ui.dp(this, 5);
            head.addView(label, tlp);
            col.addView(head);

            final TextView reason = Ui.tv(this, m.reason, 13, p.textFaint(), false);
            reason.setLineSpacing(Ui.dp(this, 3), 1f);
            reason.setPadding(Ui.dp(this, 10), Ui.dp(this, 6), 0, Ui.dp(this, 6));
            reason.setVisibility(View.GONE);
            LinearLayout.LayoutParams rlp2 = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
            rlp2.topMargin = Ui.dp(this, 4);
            col.addView(reason, rlp2);
            head.setPadding(0, 0, 0, Ui.dp(this, 6));
            head.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    reason.setVisibility(reason.getVisibility() == View.GONE ? View.VISIBLE : View.GONE);
                }
            });
        }

        TextView body = Ui.tv(this, "", 15.5f, p.text(), false);
        body.setLineSpacing(Ui.dp(this, 5), 1f);
        Ui.richText(this, body, m.text == null ? "" : m.text, p);
        col.addView(body);

        body.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                Ui.copy(MainActivity.this, ((TextView) v).getText().toString());
                return true;
            }
        });
        return row;
    }

    private View buildTyping() {
        LinearLayout row = Ui.hbox(this);
        LinearLayout.LayoutParams rlp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        rlp.topMargin = Ui.dp(this, 18);
        row.setLayoutParams(rlp);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.logo_round);
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(Ui.dp(this, 26), Ui.dp(this, 26));
        llp.topMargin = Ui.dp(this, 2);
        row.addView(logo, llp);

        TextView t = Ui.tv(this, "正在思考", 14, p.textDim(), false);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        tlp.leftMargin = Ui.dp(this, 10);
        row.addView(t, tlp);

        ObjectAnimator anim = ObjectAnimator.ofFloat(t, "alpha", 0.35f, 1f);
        anim.setDuration(720);
        anim.setRepeatCount(ValueAnimator.INFINITE);
        anim.setRepeatMode(ValueAnimator.REVERSE);
        anim.start();
        return row;
    }

    private void sendMessage() {
        if (sending) return;
        String text = input.getText().toString().trim();
        if (text.length() == 0 && pendingImage == null) return;

        if (conv == null) {
            conv = store.create();
        }
        Msg m = new Msg();
        m.role = "user";
        m.text = text;
        m.img = pendingImage == null ? "" : pendingImage;
        m.ts = System.currentTimeMillis();
        conv.msgs.add(m);
        if (TextUtils.isEmpty(conv.title) || "新对话".equals(conv.title)) {
            conv.title = Ui.ellipsize(text.length() > 0 ? text : "图片", 18);
        }
        conv.updated = m.ts;
        store.save();

        input.setText("");
        pendingImage = null;
        updateAttachPreview();
        refreshTitle();
        refreshDrawer();

        if (!ChatClient.configured(this)) {
            sending = true;
            typingView = buildTyping();
            renderChat();
            new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                @Override
                public void run() {
                    sending = false;
                    typingView = null;
                    if (conv == null) return;
                    Msg a = new Msg();
                    a.role = "assistant";
                    a.ts = System.currentTimeMillis();
                    a.text = "AbyssSeek Chat 尚未连接模型服务。\n\n请打开「设置 → 关于 → 检查更新」，长按版本号填写 API 地址、密钥与模型名称，保存后即可开始对话。";
                    conv.msgs.add(a);
                    conv.updated = a.ts;
                    store.save();
                    renderChat();
                }
            }, 700);
            return;
        }

        sending = true;
        typingView = buildTyping();
        renderChat();
        final Conv current = conv;
        ChatClient.send(this, new ArrayList<Msg>(current.msgs), new ChatClient.Callback() {
            @Override
            public void onResult(String content, String reason) {
                sending = false;
                typingView = null;
                Msg a = new Msg();
                a.role = "assistant";
                a.text = content == null ? "" : content.trim();
                a.reason = reason == null ? "" : reason.trim();
                a.ts = System.currentTimeMillis();
                if (a.text.length() == 0) {
                    a.text = "（模型没有返回内容）";
                }
                current.msgs.add(a);
                current.updated = a.ts;
                store.save();
                renderChat();
                refreshDrawer();
            }

            @Override
            public void onError(String message) {
                sending = false;
                typingView = null;
                Msg a = new Msg();
                a.role = "assistant";
                a.text = "请求失败：" + message;
                a.ts = System.currentTimeMillis();
                current.msgs.add(a);
                current.updated = a.ts;
                store.save();
                renderChat();
            }
        });
    }

    private void updateAttachPreview() {
        attachPreview.removeAllViews();
        if (pendingImage == null) {
            attachPreview.setVisibility(View.GONE);
            return;
        }
        attachPreview.setVisibility(View.VISIBLE);
        Bitmap bmp = BitmapFactory.decodeFile(pendingImage);
        FrameLayout holder = new FrameLayout(this);
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(Ui.dp(this, 62), Ui.dp(this, 62));
        hlp.bottomMargin = Ui.dp(this, 8);
        holder.setLayoutParams(hlp);
        holder.setBackground(Ui.round(0xFF000000, Ui.dp(this, 12)));
        holder.setClipToOutline(true);
        if (bmp != null) {
            ImageView iv = new ImageView(this);
            iv.setImageBitmap(bmp);
            iv.setScaleType(ImageView.ScaleType.CENTER_CROP);
            holder.addView(iv, new FrameLayout.LayoutParams(Ui.MATCH, Ui.MATCH));
        }
        TextView x = Ui.tv(this, "×", 14, 0xFFFFFFFF, false);
        x.setGravity(Gravity.CENTER);
        x.setBackground(Ui.round(0xB3000000, Ui.dp(this, 9)));
        FrameLayout.LayoutParams xlp = new FrameLayout.LayoutParams(Ui.dp(this, 18), Ui.dp(this, 18), Gravity.END | Gravity.TOP);
        xlp.topMargin = Ui.dp(this, 3);
        xlp.rightMargin = Ui.dp(this, 3);
        holder.addView(x, xlp);
        x.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                pendingImage = null;
                updateAttachPreview();
            }
        });
        attachPreview.addView(holder);
    }

    private void showAttachSheet() {
        LinearLayout sheet = Ui.vbox(this);
        sheet.setBackground(Ui.topRounded(p.surface(), Ui.dp(this, 22)));
        sheet.setPadding(Ui.dp(this, 14), Ui.dp(this, 18), Ui.dp(this, 14), Ui.dp(this, 26));

        LinearLayout row = Ui.hbox(this);
        row.setGravity(Gravity.TOP);
        addTile(row, R.drawable.ic_camera, "拍照", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (sheetDialog != null) sheetDialog.dismiss();
                takePhoto();
            }
        });
        addTile(row, R.drawable.ic_image, "相册", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (sheetDialog != null) sheetDialog.dismiss();
                pickImage();
            }
        });
        addTile(row, R.drawable.ic_file, "文件", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (sheetDialog != null) sheetDialog.dismiss();
                pickFile();
            }
        });
        sheet.addView(row);
        sheetDialog = Ui.sheet(this, sheet);
    }

    private void addTile(LinearLayout parent, int iconRes, String label, View.OnClickListener l) {
        LinearLayout tile = Ui.vbox(this);
        tile.setGravity(Gravity.CENTER);
        tile.setBackground(Ui.ripple(p.cardAlt(), Ui.dp(this, 18), p.ripple()));
        tile.setClickable(true);
        tile.setOnClickListener(l);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, Ui.dp(this, 96), 1f);
        tlp.leftMargin = Ui.dp(this, 5);
        tlp.rightMargin = Ui.dp(this, 5);
        parent.addView(tile, tlp);

        ImageView iv = Ui.icon(this, iconRes, 24, p.text());
        tile.addView(iv, new LinearLayout.LayoutParams(Ui.dp(this, 24), Ui.dp(this, 24)));
        TextView t = Ui.tv(this, label, 12.5f, p.textDim(), false);
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        llp.topMargin = Ui.dp(this, 10);
        tile.addView(t, llp);
    }

    private void takePhoto() {
        try {
            Intent i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            startActivityForResult(i, REQ_CAMERA);
        } catch (Exception e) {
            Ui.toast(this, "未找到可用的相机应用");
        }
    }

    private void pickImage() {
        try {
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.setType("image/*");
            i.addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(Intent.createChooser(i, "选择图片"), REQ_GALLERY);
        } catch (Exception e) {
            Ui.toast(this, "无法打开相册");
        }
    }

    private void pickFile() {
        try {
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.setType("*/*");
            i.addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(Intent.createChooser(i, "选择文件"), REQ_FILE);
        } catch (Exception e) {
            Ui.toast(this, "无法打开文件选择器");
        }
    }

    private void startVoice() {
        if (Build.VERSION.SDK_INT >= 23
                && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO);
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Ui.toast(this, "当前设备未提供语音识别服务");
            return;
        }
        try {
            if (recognizer == null) {
                recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            }
            final Dialog d = Ui.dialog(this, p, "语音输入", voiceBody("正在聆听…"), "取消", "停止", new Runnable() {
                @Override
                public void run() {
                    stopVoice();
                }
            });
            voiceDialog = d;
            recognizer.setRecognitionListener(new RecognitionListener() {
                @Override
                public void onReadyForSpeech(Bundle params) {
                }

                @Override
                public void onBeginningOfSpeech() {
                }

                @Override
                public void onRmsChanged(float rmsdB) {
                }

                @Override
                public void onBufferReceived(byte[] buffer) {
                }

                @Override
                public void onEndOfSpeech() {
                }

                @Override
                public void onError(int error) {
                    if (voiceDialog != null) {
                        voiceDialog.dismiss();
                        voiceDialog = null;
                    }
                    Ui.toast(MainActivity.this, "没有识别到语音，请重试");
                }

                @Override
                public void onResults(Bundle results) {
                    if (voiceDialog != null) {
                        voiceDialog.dismiss();
                        voiceDialog = null;
                    }
                    ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (list != null && !list.isEmpty()) {
                        input.setText(list.get(0));
                        input.setSelection(input.getText().length());
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {
                }

                @Override
                public void onEvent(int eventType, Bundle params) {
                }
            });
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "zh-CN");
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            recognizer.startListening(intent);
        } catch (Exception e) {
            Ui.toast(this, "语音输入启动失败：" + e.getMessage());
        }
    }

    private View voiceBody(String text) {
        LinearLayout v = Ui.vbox(this);
        v.setGravity(Gravity.CENTER);
        v.setPadding(Ui.dp(this, 20), Ui.dp(this, 6), Ui.dp(this, 20), Ui.dp(this, 6));
        ImageView iv = Ui.icon(this, R.drawable.ic_wave, 34, p.accent());
        v.addView(iv);
        TextView t = Ui.tv(this, text, 14, p.textDim(), false);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        tlp.topMargin = Ui.dp(this, 12);
        v.addView(t, tlp);
        return v;
    }

    private void stopVoice() {
        try {
            if (recognizer != null) {
                recognizer.stopListening();
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (resultCode != RESULT_OK || data == null) return;
        if (requestCode == REQ_CAMERA) {
            Object extra = data.getExtras() != null ? data.getExtras().get("data") : null;
            if (extra instanceof Bitmap) {
                pendingImage = saveBitmap((Bitmap) extra);
                updateAttachPreview();
            }
        } else if (requestCode == REQ_GALLERY) {
            Uri uri = data.getData();
            if (uri != null) {
                pendingImage = copyUri(uri, "img");
                updateAttachPreview();
            }
        } else if (requestCode == REQ_FILE) {
            Uri uri = data.getData();
            if (uri != null) {
                String name = queryName(uri);
                input.append("[文件] " + name + " ");
            }
        }
    }

    private String saveBitmap(Bitmap bmp) {
        try {
            File f = new File(getCacheDir(), "img_" + System.currentTimeMillis() + ".jpg");
            FileOutputStream out = new FileOutputStream(f);
            bmp.compress(Bitmap.CompressFormat.JPEG, 92, out);
            out.close();
            return f.getAbsolutePath();
        } catch (Exception e) {
            return null;
        }
    }

    private String copyUri(Uri uri, String prefix) {
        try {
            InputStream in = getContentResolver().openInputStream(uri);
            if (in == null) return null;
            File f = new File(getCacheDir(), prefix + "_" + System.currentTimeMillis() + ".jpg");
            OutputStream out = new FileOutputStream(f);
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            out.close();
            in.close();
            return f.getAbsolutePath();
        } catch (Exception e) {
            Ui.toast(this, "读取图片失败");
            return null;
        }
    }

    private String queryName(Uri uri) {
        String name = "文件";
        try {
            android.database.Cursor c = getContentResolver().query(uri, null, null, null, null);
            if (c != null) {
                int idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (c.moveToFirst() && idx >= 0) {
                    name = c.getString(idx);
                }
                c.close();
            }
        } catch (Exception ignored) {
        }
        return name;
    }

    private void hideKeyboard() {
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (imm != null) {
            imm.hideSoftInputFromWindow(input.getWindowToken(), 0);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_AUDIO) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                Ui.toast(this, "已授权，请再次按住话筒");
            } else {
                Ui.toast(this, "未获得麦克风权限");
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (drawerOpen) {
            closeDrawer();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (recognizer != null) {
            try {
                recognizer.destroy();
            } catch (Exception ignored) {
            }
            recognizer = null;
        }
        super.onDestroy();
    }
}