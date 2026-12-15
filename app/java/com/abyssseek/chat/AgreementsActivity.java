package com.abyssseek.chat;

import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;

public class AgreementsActivity extends BaseActivity {

    private static final String[][] DOCS = new String[][]{
            {"用户协议", "terms.html"},
            {"隐私政策", "privacy.html"},
            {"第三方信息共享清单", "third-party.html"},
            {"个人信息收集清单", "personal-info.html"},
            {"应用权限", "permissions.html"},
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(p.bg());
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout root = Ui.vbox(this);
        scroll.addView(root, new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP));
        setContentView(scroll);

        root.addView(Ui.topBar(this, p, "服务协议", true, new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        }, null));

        LinearLayout card = Ui.card(this, p);
        LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        clp.topMargin = Ui.dp(this, 18);
        clp.leftMargin = Ui.dp(this, 12);
        clp.rightMargin = Ui.dp(this, 12);

        for (int i = 0; i < DOCS.length; i++) {
            final String title = DOCS[i][0];
            final String file = DOCS[i][1];
            card.addView(Ui.row(this, p, R.drawable.ic_file, title, null, true,
                    new View.OnClickListener() {
                        @Override
                        public void onClick(View v) {
                            BrowserActivity.open(AgreementsActivity.this, Docs.base(file),
                                    Docs.mirror(file), file, title);
                        }
                    }));
            if (i < DOCS.length - 1) {
                card.addView(Ui.divider(this, p, 50));
            }
        }
        root.addView(card, clp);
    }
}