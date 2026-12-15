package com.abyssseek.chat;

import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** 设置 — mirrors the DeepSeek settings structure with AbyssSeek branding. */
public class SettingsActivity extends BaseActivity {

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

        root.addView(Ui.topBar(this, p, "设置", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        }, null));

        root.addView(Ui.section(this, p, "账户"));
        LinearLayout account = Ui.card(this, p);
        account.addView(Ui.row(this, p, R.drawable.ic_person, "账号管理", null, true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        startActivity(new Intent(SettingsActivity.this, AccountActivity.class));
                    }
                }));
        account.addView(Ui.divider(this, p, 50));
        account.addView(Ui.row(this, p, R.drawable.ic_storage, "数据管理", null, true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        startActivity(new Intent(SettingsActivity.this, DataActivity.class));
                    }
                }));
        addCard(root, account);

        root.addView(Ui.section(this, p, "应用"));
        LinearLayout app = Ui.card(this, p);
        app.addView(Ui.row(this, p, R.drawable.ic_globe, "语言", langLabel(), true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        languageDialog();
                    }
                }));
        app.addView(Ui.divider(this, p, 50));
        app.addView(Ui.row(this, p, R.drawable.ic_contrast, "外观", themeLabel(), true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        themeDialog();
                    }
                }));
        app.addView(Ui.divider(this, p, 50));
        app.addView(Ui.row(this, p, R.drawable.ic_text, "字体大小", "", true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        startActivity(new Intent(SettingsActivity.this, FontSizeActivity.class));
                    }
                }));
        addCard(root, app);

        root.addView(Ui.section(this, p, "关于"));
        LinearLayout about = Ui.card(this, p);
        LinearLayout version = Ui.row(this, p, R.drawable.ic_info, "检查更新", "1.0.0 (1)", true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        checkUpdate();
                    }
                });
        version.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                apiDialog();
                return true;
            }
        });
        about.addView(version);
        about.addView(Ui.divider(this, p, 50));
        about.addView(Ui.row(this, p, R.drawable.ic_file, "服务协议", null, true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        startActivity(new Intent(SettingsActivity.this, AgreementsActivity.class));
                    }
                }));
        addCard(root, about);

        LinearLayout help = Ui.card(this, p);
        LinearLayout.LayoutParams helpLp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        helpLp.topMargin = Ui.dp(this, 18);
        helpLp.leftMargin = Ui.dp(this, 12);
        helpLp.rightMargin = Ui.dp(this, 12);
        help.addView(Ui.row(this, p, R.drawable.ic_help, "帮助与反馈", null, true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        BrowserActivity.open(SettingsActivity.this,
                                Docs.base("help.html"), Docs.mirror("help.html"), "help.html", "帮助与反馈");
                    }
                }));
        root.addView(help, helpLp);

        LinearLayout logout = Ui.card(this, p);
        LinearLayout.LayoutParams logoutLp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        logoutLp.topMargin = Ui.dp(this, 18);
        logoutLp.leftMargin = Ui.dp(this, 12);
        logoutLp.rightMargin = Ui.dp(this, 12);
        logout.addView(Ui.row(this, p, R.drawable.ic_logout, "退出登录", null, false,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        logout();
                    }
                }));
        root.addView(logout, logoutLp);

        LinearLayout footer = Ui.vbox(this);
        footer.setGravity(Gravity.CENTER);
        footer.setPadding(Ui.dp(this, 20), Ui.dp(this, 26), Ui.dp(this, 20), 0);

        TextView l1 = Ui.tv(this, "模型名称：AbyssSeek Chat", 12, p.textFaint(), false);
        l1.setGravity(Gravity.CENTER);
        footer.addView(l1);
        TextView l2 = Ui.tv(this, "AbyssSeek · 渊索团队", 12, p.textFaint(), false);
        l2.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams l2lp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        l2lp.topMargin = Ui.dp(this, 5);
        footer.addView(l2, l2lp);
        TextView l3 = Ui.tv(this, "内容由 AI 生成，请仔细甄别，并合法使用", 11.5f, p.textFaint(), false);
        l3.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams l3lp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        l3lp.topMargin = Ui.dp(this, 10);
        footer.addView(l3, l3lp);
        TextView l4 = Ui.tv(this, "© 2026 AbyssSeek", 11, p.textFaint(), false);
        l4.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams l4lp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        l4lp.topMargin = Ui.dp(this, 14);
        footer.addView(l4, l4lp);
        root.addView(footer);
    }

    private void addCard(LinearLayout parent, View card) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        lp.leftMargin = Ui.dp(this, 12);
        lp.rightMargin = Ui.dp(this, 12);
        parent.addView(card, lp);
    }

    private String langLabel() {
        int lang = Prefs.get(this).lang();
        if (lang == 1) return "中文（简体中文）";
        if (lang == 2) return "English";
        if (lang == 3) return "日本語";
        return "系统";
    }

    private String themeLabel() {
        int t = Prefs.get(this).themeMode();
        if (t == 1) return "浅色";
        if (t == 2) return "深色";
        return "系统";
    }

    private void languageDialog() {
        String[] options = new String[]{"系统", "中文（简体中文）", "English", "日本語"};
        Ui.showChoice(this, p, "语言", options, Prefs.get(this).lang(), new Ui.Choice() {
            @Override
            public void onChoice(int index) {
                Prefs.get(SettingsActivity.this).setLang(index);
                if (index > 1) {
                    Ui.toast(SettingsActivity.this, "该语言界面正在适配，当前仍显示中文");
                }
                recreate();
            }
        });
    }

    private void themeDialog() {
        String[] options = new String[]{"系统", "浅色", "深色"};
        Ui.showChoice(this, p, "外观", options, Prefs.get(this).themeMode(), new Ui.Choice() {
            @Override
            public void onChoice(int index) {
                Prefs.get(SettingsActivity.this).setThemeMode(index);
                recreate();
            }
        });
    }

    private void checkUpdate() {
        LinearLayout body = Ui.vbox(this);
        body.setPadding(Ui.dp(this, 24), Ui.dp(this, 6), Ui.dp(this, 24), 0);
        TextView t = Ui.tv(this, "当前版本 1.0.0 (1)\n已是最新版本", 14.5f, p.textDim(), false);
        t.setGravity(Gravity.CENTER);
        t.setLineSpacing(Ui.dp(this, 6), 1f);
        body.addView(t);
        Ui.dialog(this, p, "检查更新", body, null, "确定", null);
    }

    private void apiDialog() {
        LinearLayout body = Ui.vbox(this);
        body.setPadding(Ui.dp(this, 20), Ui.dp(this, 6), Ui.dp(this, 20), 0);

        final EditText base = field("API 地址，例如 https://api.example.com/v1", Prefs.get(this).apiBase());
        final EditText key = field("API Key（可留空）", Prefs.get(this).apiKey());
        final EditText model = field("模型名称", Prefs.get(this).apiModel());
        key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);

        body.addView(fieldLabel("API 地址"));
        body.addView(base);
        body.addView(fieldLabel("API Key"));
        body.addView(key);
        body.addView(fieldLabel("模型名称"));
        body.addView(model);

        TextView hint = Ui.tv(this, "兼容 OpenAI 接口格式，AbyssSeek / DeepSeek / vLLM / Ollama 均可接入。",
                11.5f, p.textFaint(), false);
        LinearLayout.LayoutParams hlp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        hlp.topMargin = Ui.dp(this, 12);
        body.addView(hint, hlp);

        Ui.dialog(this, p, "模型服务配置", body, "取消", "保存", new Runnable() {
            @Override
            public void run() {
                String b = base.getText().toString().trim();
                while (b.endsWith("/")) {
                    b = b.substring(0, b.length() - 1);
                }
                String m = model.getText().toString().trim();
                Prefs.get(SettingsActivity.this).setApi(b, key.getText().toString().trim(),
                        m.length() == 0 ? "abyssseek-chat" : m);
                Ui.toast(SettingsActivity.this, "模型服务已保存");
            }
        });
    }

    private TextView fieldLabel(String s) {
        TextView t = Ui.tv(this, s, 12, p.textFaint(), false);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(Ui.WRAP, Ui.WRAP);
        lp.topMargin = Ui.dp(this, 12);
        lp.bottomMargin = Ui.dp(this, 6);
        t.setLayoutParams(lp);
        return t;
    }

    private EditText field(String hint, String value) {
        EditText e = new EditText(this);
        e.setHint(hint);
        e.setHintTextColor(p.textFaint());
        e.setTextColor(p.text());
        e.setText(value);
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        e.setSingleLine(true);
        e.setBackground(Ui.round(p.cardAlt(), Ui.dp(this, 10)));
        e.setPadding(Ui.dp(this, 12), Ui.dp(this, 10), Ui.dp(this, 12), Ui.dp(this, 10));
        e.setLayoutParams(new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));
        return e;
    }

    private void logout() {
        Ui.confirm(this, p, "退出登录", "退出后将清除本机保存的手机号、邮箱与微信绑定信息，对话记录仍保留在本机。", "退出",
                new Runnable() {
                    @Override
                    public void run() {
                        Prefs pr = Prefs.get(SettingsActivity.this);
                        pr.setPhone("");
                        pr.setEmail("");
                        pr.setWechat(false);
                        pr.setNickname("ET");
                        Ui.toast(SettingsActivity.this, "已退出登录");
                        recreate();
                    }
                });
    }
}