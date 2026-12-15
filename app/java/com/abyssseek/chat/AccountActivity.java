package com.abyssseek.chat;

import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.View;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class AccountActivity extends BaseActivity {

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

        root.addView(Ui.topBar(this, p, "账号管理", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        }, null));

        root.addView(Ui.section(this, p, "账户"));
        LinearLayout card = Ui.card(this, p);
        card.addView(Ui.row(this, p, R.drawable.ic_phone, "手机号", phoneLabel(), true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        editPhone();
                    }
                }));
        card.addView(Ui.divider(this, p, 50));
        card.addView(Ui.row(this, p, R.drawable.ic_mail, "电子邮箱", emailLabel(), true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        editEmail();
                    }
                }));
        card.addView(Ui.divider(this, p, 50));
        card.addView(Ui.row(this, p, R.drawable.ic_wechat, "微信", wechatLabel(), true,
                new View.OnClickListener() {
                    @Override
                    public void onClick(View v) {
                        wechat();
                    }
                }));
        addCard(root, card, 0);

        LinearLayout devices = Ui.card(this, p);
        devices.addView(dangerRow("退出所有设备", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Ui.dialog(AccountActivity.this, p, "退出所有设备", message("当前为本地账号，没有其他在线设备。"), null, "知道了", null);
            }
        }));
        addCard(root, devices, 18);

        LinearLayout destroy = Ui.card(this, p);
        destroy.addView(dangerRow("注销账号", new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                Ui.confirm(AccountActivity.this, p, "注销账号",
                        "注销后将清除本机的账号信息与全部对话记录，且无法恢复。", "注销",
                        new Runnable() {
                            @Override
                            public void run() {
                                new Store(AccountActivity.this).clear();
                                Prefs.get(AccountActivity.this).clearAll();
                                Ui.toast(AccountActivity.this, "账号已注销");
                                finish();
                            }
                        });
            }
        }));
        addCard(root, destroy, 18);
    }

    private void addCard(LinearLayout parent, View card, int topMarginDp) {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        lp.leftMargin = Ui.dp(this, 12);
        lp.rightMargin = Ui.dp(this, 12);
        lp.topMargin = Ui.dp(this, topMarginDp);
        parent.addView(card, lp);
    }

    private LinearLayout dangerRow(String label, View.OnClickListener l) {
        LinearLayout row = Ui.hbox(this);
        row.setPadding(Ui.dp(this, 16), 0, Ui.dp(this, 14), 0);
        row.setLayoutParams(new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(this, 57)));
        row.setBackground(Ui.rippleTransparent(0, p.ripple()));
        TextView t = Ui.tv(this, label, 16.5f, p.danger(), true);
        row.addView(t);
        row.setOnClickListener(l);
        return row;
    }

    private TextView message(String s) {
        TextView t = Ui.tv(this, s, 14, p.textDim(), false);
        t.setGravity(android.view.Gravity.CENTER);
        t.setLineSpacing(Ui.dp(this, 4), 1f);
        t.setPadding(Ui.dp(this, 24), Ui.dp(this, 6), Ui.dp(this, 24), 0);
        return t;
    }

    private String phoneLabel() {
        String s = Prefs.get(this).phone();
        if (s.length() == 0) return "未绑定";
        if (s.length() >= 7) {
            return s.substring(0, 3) + "******" + s.substring(s.length() - 2);
        }
        return s;
    }

    private String emailLabel() {
        String s = Prefs.get(this).email();
        return s.length() == 0 ? "未绑定" : s;
    }

    private String wechatLabel() {
        return Prefs.get(this).wechat() ? "已绑定" : "未绑定";
    }

    private void editPhone() {
        final EditText e = field(Prefs.get(this).phone(), "请输入手机号", InputType.TYPE_CLASS_PHONE);
        LinearLayout body = wrap(e);
        Ui.dialog(this, p, "手机号", body, "取消", "保存", new Runnable() {
            @Override
            public void run() {
                Prefs.get(AccountActivity.this).setPhone(e.getText().toString().trim());
                recreate();
            }
        });
    }

    private void editEmail() {
        final EditText e = field(Prefs.get(this).email(), "请输入邮箱",
                InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        LinearLayout body = wrap(e);
        Ui.dialog(this, p, "电子邮箱", body, "取消", "保存", new Runnable() {
            @Override
            public void run() {
                Prefs.get(AccountActivity.this).setEmail(e.getText().toString().trim());
                recreate();
            }
        });
    }

    private void wechat() {
        if (Prefs.get(this).wechat()) {
            Ui.confirm(this, p, "微信", "解除微信绑定？", "解除", new Runnable() {
                @Override
                public void run() {
                    Prefs.get(AccountActivity.this).setWechat(false);
                    recreate();
                }
            });
        } else {
            Ui.dialog(this, p, "微信绑定", message("微信绑定需要接入微信开放平台账号体系，当前版本暂未开通。"), null, "知道了", null);
        }
    }

    private EditText field(String value, String hint, int type) {
        EditText e = new EditText(this);
        e.setText(value);
        e.setHint(hint);
        e.setHintTextColor(p.textFaint());
        e.setTextColor(p.text());
        e.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        e.setInputType(type);
        e.setSingleLine(true);
        e.setBackground(Ui.round(p.cardAlt(), Ui.dp(this, 12)));
        e.setPadding(Ui.dp(this, 14), Ui.dp(this, 12), Ui.dp(this, 14), Ui.dp(this, 12));
        return e;
    }

    private LinearLayout wrap(View v) {
        LinearLayout body = Ui.vbox(this);
        body.setPadding(Ui.dp(this, 20), Ui.dp(this, 10), Ui.dp(this, 20), 0);
        body.addView(v, new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));
        return body;
    }
}