package com.abyssseek.chat;

import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

/** In-app browser used for agreements, help pages and links inside chat. */
public class BrowserActivity extends BaseActivity {
    private WebView web;
    private TextView titleView;
    private ProgressBar progress;
    private String primary;
    private String mirror;
    private String asset;
    private boolean mirrorTried;
    private boolean assetTried;

    public static void open(android.app.Activity a, String url, String mirrorUrl, String assetFile, String title) {
        Intent i = new Intent(a, BrowserActivity.class);
        i.putExtra("url", url);
        i.putExtra("mirror", mirrorUrl);
        i.putExtra("asset", assetFile);
        i.putExtra("title", title);
        a.startActivity(i);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        primary = getIntent().getStringExtra("url");
        mirror = getIntent().getStringExtra("mirror");
        asset = getIntent().getStringExtra("asset");
        String given = getIntent().getStringExtra("title");

        LinearLayout root = Ui.vbox(this);
        root.setBackgroundColor(p.bg());
        setContentView(root);

        FrameLayout bar = new FrameLayout(this);
        bar.setLayoutParams(new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(this, 52)));

        FrameLayout close = new FrameLayout(this);
        close.setBackground(Ui.ripple(p.card(), Ui.dp(this, 17), p.ripple()));
        ImageView ci = Ui.icon(this, R.drawable.ic_close, 17, p.text());
        close.addView(ci, new FrameLayout.LayoutParams(Ui.dp(this, 17), Ui.dp(this, 17), Gravity.CENTER));
        FrameLayout.LayoutParams clp = new FrameLayout.LayoutParams(Ui.dp(this, 34), Ui.dp(this, 34),
                Gravity.START | Gravity.CENTER_VERTICAL);
        clp.leftMargin = Ui.dp(this, 10);
        bar.addView(close, clp);
        close.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });

        titleView = Ui.tv(this, TextUtils.isEmpty(given) ? "AbyssSeek" : given, 14.5f, p.text(), true);
        titleView.setGravity(Gravity.CENTER);
        titleView.setSingleLine(true);
        titleView.setEllipsize(TextUtils.TruncateAt.END);
        FrameLayout.LayoutParams tlp = new FrameLayout.LayoutParams(Ui.MATCH, Ui.WRAP);
        tlp.leftMargin = Ui.dp(this, 52);
        tlp.rightMargin = Ui.dp(this, 52);
        tlp.gravity = Gravity.CENTER;
        bar.addView(titleView, tlp);

        FrameLayout refresh = new FrameLayout(this);
        refresh.setBackground(Ui.ripple(p.card(), Ui.dp(this, 17), p.ripple()));
        ImageView ri = Ui.icon(this, R.drawable.ic_refresh, 17, p.textDim());
        refresh.addView(ri, new FrameLayout.LayoutParams(Ui.dp(this, 17), Ui.dp(this, 17), Gravity.CENTER));
        FrameLayout.LayoutParams rlp = new FrameLayout.LayoutParams(Ui.dp(this, 34), Ui.dp(this, 34),
                Gravity.END | Gravity.CENTER_VERTICAL);
        rlp.rightMargin = Ui.dp(this, 10);
        bar.addView(refresh, rlp);
        refresh.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                if (web != null) web.reload();
            }
        });

        root.addView(bar);

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setMax(100);
        progress.setProgress(0);
        progress.setProgressTintList(ColorStateList.valueOf(p.accent()));
        progress.setProgressBackgroundTintList(ColorStateList.valueOf(0x00000000));
        root.addView(progress, new LinearLayout.LayoutParams(Ui.MATCH, Ui.dp(this, 2)));

        web = new WebView(this);
        LinearLayout.LayoutParams wlp = new LinearLayout.LayoutParams(Ui.MATCH, 0, 1f);
        root.addView(web, wlp);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " AbyssSeek/1.0");

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                progress.setProgress(newProgress);
                progress.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            }
        });

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                progress.setVisibility(View.VISIBLE);
                progress.setProgress(5);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                progress.setVisibility(View.GONE);
                String t = view.getTitle();
                if (!TextUtils.isEmpty(t)) {
                    titleView.setText(t);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (Build.VERSION.SDK_INT >= 21 && request.isForMainFrame()) {
                    fail();
                }
            }

            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                fail();
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse errorResponse) {
                if (Build.VERSION.SDK_INT >= 21 && request.isForMainFrame()
                        && errorResponse != null && errorResponse.getStatusCode() >= 400) {
                    fail();
                }
            }
        });

        String start = TextUtils.isEmpty(primary) ? "about:blank" : primary;
        web.loadUrl(start);
    }

    private void fail() {
        if (!mirrorTried && !TextUtils.isEmpty(mirror)) {
            mirrorTried = true;
            web.loadUrl(mirror);
            return;
        }
        if (!assetTried && !TextUtils.isEmpty(asset)) {
            assetTried = true;
            web.loadUrl("file:///android_asset/legal/" + asset);
            Ui.toast(this, "网络不可用，已加载离线版本");
        }
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            try {
                web.loadUrl("about:blank");
                web.destroy();
            } catch (Exception ignored) {
            }
            web = null;
        }
        super.onDestroy();
    }
}