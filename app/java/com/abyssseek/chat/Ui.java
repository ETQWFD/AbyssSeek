package com.abyssseek.chat;

import android.app.Activity;
import android.app.Dialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.PorterDuff;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.TextPaint;
import android.text.method.LinkMovementMethod;
import android.text.style.ClickableSpan;
import android.text.style.StyleSpan;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.TextView;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Shared view helpers — the whole UI is built programmatically. */
public class Ui {
    public static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    public static final int WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;
    private static final Pattern URL = Pattern.compile("https?://[\\w\\-._~:/?#\\[\\]@!$&'()*+,;=%]+");

    public interface Choice {
        void onChoice(int index);
    }

    public static int dp(Context c, float v) {
        return Math.round(v * c.getResources().getDisplayMetrics().density);
    }

    public static GradientDrawable round(int color, float radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(radius);
        return d;
    }

    public static GradientDrawable stroke(int fill, int strokeColor, float radius, float width) {
        GradientDrawable d = round(fill, radius);
        d.setStroke(Math.max(1, Math.round(width)), strokeColor);
        return d;
    }

    public static GradientDrawable topRounded(int color, float radius) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadii(new float[]{radius, radius, radius, radius, 0, 0, 0, 0});
        return d;
    }

    public static RippleDrawable ripple(int fill, float radius, int rippleColor) {
        Drawable content = round(fill, radius);
        Drawable mask = round(Color.WHITE, radius);
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, mask);
    }

    public static RippleDrawable rippleStroke(int fill, int strokeColor, float radius, int rippleColor) {
        Drawable content = stroke(fill, strokeColor, radius, 1);
        Drawable mask = round(Color.WHITE, radius);
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, mask);
    }

    public static RippleDrawable rippleTransparent(float radius, int rippleColor) {
        Drawable content = round(Color.TRANSPARENT, radius);
        Drawable mask = round(Color.WHITE, radius);
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, mask);
    }

    public static Typeface serif() {
        return Typeface.create("serif", Typeface.NORMAL);
    }

    public static Typeface sans() {
        return Typeface.create("sans-serif", Typeface.NORMAL);
    }

    public static TextView tv(Context c, String s, float size, int color, boolean serif) {
        TextView t = new TextView(c);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, size);
        t.setTextColor(color);
        t.setTypeface(serif ? serif() : sans());
        t.setIncludeFontPadding(false);
        return t;
    }

    public static ImageView icon(Context c, int res, float sizeDp, int tint) {
        ImageView iv = new ImageView(c);
        iv.setImageResource(res);
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        if (tint != 0) {
            iv.setColorFilter(tint, PorterDuff.Mode.SRC_IN);
        }
        iv.setLayoutParams(new LinearLayout.LayoutParams(dp(c, sizeDp), dp(c, sizeDp)));
        return iv;
    }

    public static LinearLayout vbox(Context c) {
        LinearLayout v = new LinearLayout(c);
        v.setOrientation(LinearLayout.VERTICAL);
        return v;
    }

    public static LinearLayout hbox(Context c) {
        LinearLayout v = new LinearLayout(c);
        v.setOrientation(LinearLayout.HORIZONTAL);
        v.setGravity(Gravity.CENTER_VERTICAL);
        return v;
    }

    public static View divider(Context c, Palette p, float insetStartDp) {
        View v = new View(c);
        v.setBackgroundColor(p.line());
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(MATCH, Math.max(1, dp(c, 0.6f)));
        lp.leftMargin = dp(c, insetStartDp);
        v.setLayoutParams(lp);
        return v;
    }

    public static TextView section(Context c, Palette p, String s) {
        TextView t = tv(c, s, 12.5f, p.textFaint(), false);
        t.setLetterSpacing(0.04f);
        t.setPadding(dp(c, 20), dp(c, 18), dp(c, 20), dp(c, 8));
        return t;
    }

    public static LinearLayout card(Context c, Palette p) {
        LinearLayout v = vbox(c);
        v.setBackground(round(p.card(), dp(c, 18)));
        v.setClipToOutline(true);
        return v;
    }

    public static LinearLayout row(final Activity a, final Palette p, int iconRes, String label,
                                   String value, boolean chevron, View.OnClickListener l) {
        LinearLayout row = hbox(a);
        row.setPadding(dp(a, 16), 0, dp(a, 14), 0);
        row.setBackground(rippleTransparent(0, p.ripple()));
        row.setClickable(true);
        row.setLayoutParams(new LinearLayout.LayoutParams(MATCH, dp(a, 57)));
        if (iconRes != 0) {
            ImageView iv = new ImageView(a);
            iv.setImageResource(iconRes);
            iv.setColorFilter(p.icon(), PorterDuff.Mode.SRC_IN);
            row.addView(iv, new LinearLayout.LayoutParams(dp(a, 19), dp(a, 19)));
        }
        TextView t = tv(a, label, 16.5f, p.text(), true);
        LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, WRAP, 1f);
        tlp.leftMargin = dp(a, 14);
        row.addView(t, tlp);
        if (value != null && value.length() > 0) {
            TextView v = tv(a, value, 13.5f, p.textFaint(), false);
            row.addView(v);
        }
        if (chevron) {
            ImageView c = new ImageView(a);
            c.setImageResource(R.drawable.ic_chevron);
            c.setColorFilter(p.textFaint(), PorterDuff.Mode.SRC_IN);
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(dp(a, 16), dp(a, 16));
            clp.leftMargin = dp(a, 6);
            row.addView(c, clp);
        }
        row.setOnClickListener(l);
        return row;
    }

    public static FrameLayoutBtn circleButton(final Activity a, final Palette p, int res, float boxDp, float iconDp) {
        FrameLayoutBtn box = new FrameLayoutBtn(a.getBaseContext());
        box.setLayoutParams(new LinearLayout.LayoutParams(dp(a, boxDp), dp(a, boxDp)));
        box.setBackground(ripple(p.card(), dp(a, boxDp), p.ripple()));
        ImageView iv = icon(a, res, iconDp, p.text());
        FrameLayoutBtn.LayoutParams lp = new FrameLayoutBtn.LayoutParams(dp(a, iconDp), dp(a, iconDp));
        lp.gravity = Gravity.CENTER;
        box.addView(iv, lp);
        return box;
    }

    public static android.widget.FrameLayout topBar(final Activity a, final Palette p, String title,
                                                   boolean back, View.OnClickListener onBack, View right) {
        android.widget.FrameLayout bar = new android.widget.FrameLayout(a);
        bar.setLayoutParams(new LinearLayout.LayoutParams(MATCH, dp(a, 56)));

        if (back) {
            TextView b = tv(a, "", 20, p.text(), false);
            b.setBackground(ripple(p.card(), dp(a, 18), p.ripple()));
            ImageView iv = icon(a, R.drawable.ic_back, 19, p.text());
            android.widget.FrameLayout.LayoutParams ilp = new android.widget.FrameLayout.LayoutParams(dp(a, 19), dp(a, 19));
            ilp.gravity = Gravity.CENTER;
            android.widget.FrameLayout holder = new android.widget.FrameLayout(a);
            holder.setBackground(ripple(p.card(), dp(a, 18), p.ripple()));
            holder.addView(iv, ilp);
            android.widget.FrameLayout.LayoutParams hlp = new android.widget.FrameLayout.LayoutParams(dp(a, 36), dp(a, 36));
            hlp.gravity = Gravity.START | Gravity.CENTER_VERTICAL;
            hlp.leftMargin = dp(a, 12);
            bar.addView(holder, hlp);
            holder.setOnClickListener(onBack);
        }

        TextView t = tv(a, title, 17.5f, p.text(), true);
        t.setGravity(Gravity.CENTER);
        android.widget.FrameLayout.LayoutParams tlp = new android.widget.FrameLayout.LayoutParams(WRAP, WRAP);
        tlp.gravity = Gravity.CENTER;
        bar.addView(t, tlp);

        if (right != null) {
            android.widget.FrameLayout.LayoutParams rlp = new android.widget.FrameLayout.LayoutParams(WRAP, WRAP);
            rlp.gravity = Gravity.END | Gravity.CENTER_VERTICAL;
            rlp.rightMargin = dp(a, 12);
            bar.addView(right, rlp);
        }
        return bar;
    }

    /** Simple rounded button used where FrameLayout is enough. */
    public static class FrameLayoutBtn extends android.widget.FrameLayout {
        public FrameLayoutBtn(Context c) {
            super(c);
        }
    }

    public static void richText(final Activity a, TextView tv, String raw, final Palette p) {
        SpannableStringBuilder sb = new SpannableStringBuilder();
        int boldStart = -1;
        int i = 0;
        while (i < raw.length()) {
            if (i + 1 < raw.length() && raw.charAt(i) == '*' && raw.charAt(i + 1) == '*') {
                if (boldStart < 0) {
                    boldStart = sb.length();
                } else {
                    sb.setSpan(new StyleSpan(Typeface.BOLD), boldStart, sb.length(),
                            Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
                    boldStart = -1;
                }
                i += 2;
            } else {
                sb.append(raw.charAt(i));
                i++;
            }
        }
        Matcher m = URL.matcher(sb.toString());
        while (m.find()) {
            final String url = m.group();
            ClickableSpan cs = new ClickableSpan() {
                @Override
                public void onClick(View widget) {
                    BrowserActivity.open(a, url, null, null, url);
                }

                @Override
                public void updateDrawState(TextPaint ds) {
                    ds.setColor(p.accent());
                    ds.setUnderlineText(false);
                }
            };
            sb.setSpan(cs, m.start(), m.end(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        tv.setText(sb);
        tv.setMovementMethod(LinkMovementMethod.getInstance());
        tv.setHighlightColor(Color.TRANSPARENT);
    }

    public static Dialog dialog(Activity a, Palette p, String title, View body,
                                String negative, String positive, final Runnable onPositive) {
        final Dialog d = new Dialog(a);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout root = vbox(a);
        root.setBackground(round(p.dialog(), dp(a, 20)));

        if (title != null && title.length() > 0) {
            TextView t = tv(a, title, 18, p.text(), true);
            t.setGravity(Gravity.CENTER);
            t.setPadding(dp(a, 24), dp(a, 22), dp(a, 24), dp(a, 6));
            root.addView(t);
        }
        if (body != null) {
            root.addView(body, new LinearLayout.LayoutParams(MATCH, WRAP));
        }

        View line = new View(a);
        line.setBackgroundColor(p.line());
        LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(MATCH, 1);
        llp.topMargin = dp(a, 18);
        root.addView(line, llp);

        LinearLayout bar = hbox(a);
        bar.setLayoutParams(new LinearLayout.LayoutParams(MATCH, dp(a, 52)));
        if (negative != null) {
            TextView n = tv(a, negative, 16, p.textDim(), true);
            n.setGravity(Gravity.CENTER);
            n.setBackground(rippleTransparent(0, p.ripple()));
            n.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    d.dismiss();
                }
            });
            bar.addView(n, new LinearLayout.LayoutParams(0, MATCH, 1f));
            View vl = new View(a);
            vl.setBackgroundColor(p.line());
            bar.addView(vl, new LinearLayout.LayoutParams(1, MATCH));
        }
        TextView pos = tv(a, positive, 16, p.accent(), true);
        pos.setGravity(Gravity.CENTER);
        pos.setBackground(rippleTransparent(0, p.ripple()));
        pos.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                d.dismiss();
                if (onPositive != null) {
                    onPositive.run();
                }
            }
        });
        bar.addView(pos, new LinearLayout.LayoutParams(0, MATCH, 1f));
        root.addView(bar, new LinearLayout.LayoutParams(MATCH, dp(a, 52)));

        d.setContentView(root);
        Window w = d.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            int width = Math.min(a.getResources().getDisplayMetrics().widthPixels - dp(a, 62), dp(a, 336));
            w.setLayout(width, WRAP);
            w.setGravity(Gravity.CENTER);
            w.setDimAmount(0.55f);
            w.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        }
        d.setCanceledOnTouchOutside(true);
        d.show();
        return d;
    }

    public static void confirm(Activity a, Palette p, String title, String message,
                               String positive, final Runnable onOk) {
        TextView t = tv(a, message, 14.5f, p.textDim(), false);
        t.setGravity(Gravity.CENTER);
        t.setLineSpacing(dp(a, 4), 1f);
        t.setPadding(dp(a, 24), dp(a, 4), dp(a, 24), dp(a, 2));
        dialog(a, p, title, t, "取消", positive, onOk);
    }

    public static Dialog sheet(Activity a, View content) {
        final Dialog d = new Dialog(a);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        d.setContentView(content);
        Window w = d.getWindow();
        if (w != null) {
            w.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
            w.setLayout(MATCH, WRAP);
            w.setGravity(Gravity.BOTTOM);
            w.setDimAmount(0.5f);
            w.addFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND);
        }
        d.show();
        return d;
    }

    public static void showChoice(Activity a, Palette p, String title, final String[] options,
                                  int current, final Choice cb) {
        final int[] sel = new int[]{current};
        LinearLayout body = vbox(a);
        body.setPadding(dp(a, 8), dp(a, 4), dp(a, 8), 0);
        final List<RadioButton> rbs = new ArrayList<RadioButton>();
        for (int i = 0; i < options.length; i++) {
            final int idx = i;
            LinearLayout row = hbox(a);
            row.setPadding(dp(a, 16), 0, dp(a, 16), 0);
            row.setBackground(rippleTransparent(dp(a, 12), p.ripple()));
            row.setClickable(true);
            RadioButton rb = new RadioButton(a);
            rb.setChecked(i == current);
            rb.setButtonTintList(ColorStateList.valueOf(p.accent()));
            rb.setClickable(false);
            rb.setFocusable(false);
            rb.setPadding(0, 0, 0, 0);
            row.addView(rb, new LinearLayout.LayoutParams(dp(a, 28), dp(a, 24)));
            TextView t = tv(a, options[i], 15.5f, p.text(), true);
            LinearLayout.LayoutParams tlp = new LinearLayout.LayoutParams(0, WRAP, 1f);
            tlp.leftMargin = dp(a, 12);
            row.addView(t, tlp);
            row.setLayoutParams(new LinearLayout.LayoutParams(MATCH, dp(a, 50)));
            row.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    sel[0] = idx;
                    for (int j = 0; j < rbs.size(); j++) {
                        rbs.get(j).setChecked(j == idx);
                    }
                }
            });
            rbs.add(rb);
            body.addView(row);
        }
        dialog(a, p, title, body, "取消", "确认", new Runnable() {
            @Override
            public void run() {
                cb.onChoice(sel[0]);
            }
        });
    }

    public static void toast(Context c, String s) {
        Toast.makeText(c, s, Toast.LENGTH_SHORT).show();
    }

    public static void copy(Context c, String text) {
        ClipboardManager cm = (ClipboardManager) c.getSystemService(Context.CLIPBOARD_SERVICE);
        if (cm != null) {
            cm.setPrimaryClip(ClipData.newPlainText("AbyssSeek", text));
            toast(c, "已复制");
        }
    }

    public static String ellipsize(String s, int max) {
        if (s == null) return "";
        s = s.replace('\n', ' ').trim();
        return s.length() > max ? s.substring(0, max) + "…" : s;
    }
}