package com.abyssseek.chat;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;

/** Minimal OpenAI-compatible chat client (works with AbyssSeek / DeepSeek / vLLM / Ollama). */
public class ChatClient {

    public interface Callback {
        void onResult(String content, String reason);

        void onError(String message);
    }

    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    public static boolean configured(Context c) {
        return Prefs.get(c).apiBase().trim().length() > 0;
    }

    private static String endpoint(String base) {
        String b = base.trim();
        while (b.endsWith("/")) {
            b = b.substring(0, b.length() - 1);
        }
        if (b.endsWith("/chat/completions")) {
            return b;
        }
        return b + "/chat/completions";
    }

    public static void send(final Context ctx, final List<Msg> history, final Callback cb) {
        final Prefs prefs = Prefs.get(ctx);
        final String base = prefs.apiBase();
        if (base.trim().length() == 0) {
            MAIN.post(new Runnable() {
                @Override
                public void run() {
                    cb.onError("尚未配置模型服务");
                }
            });
            return;
        }
        new Thread(new Runnable() {
            @Override
            public void run() {
                HttpURLConnection conn = null;
                try {
                    JSONArray messages = new JSONArray();
                    for (Msg m : history) {
                        if (m.text == null || m.text.length() == 0) continue;
                        JSONObject o = new JSONObject();
                        o.put("role", "assistant".equals(m.role) ? "assistant" : "user");
                        o.put("content", m.text);
                        messages.put(o);
                    }
                    JSONObject body = new JSONObject();
                    body.put("model", prefs.apiModel().trim().length() == 0 ? "abyssseek-chat" : prefs.apiModel());
                    body.put("messages", messages);
                    body.put("stream", false);

                    URL url = new URL(endpoint(base));
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(120000);
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    conn.setRequestProperty("Accept", "application/json");
                    if (prefs.apiKey().trim().length() > 0) {
                        conn.setRequestProperty("Authorization", "Bearer " + prefs.apiKey().trim());
                    }
                    OutputStream os = conn.getOutputStream();
                    os.write(body.toString().getBytes("UTF-8"));
                    os.flush();
                    os.close();

                    int code = conn.getResponseCode();
                    InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
                    String resp = read(is);
                    if (code < 200 || code >= 300) {
                        final String err = "模型服务返回错误 " + code
                                + (resp != null && resp.length() > 0 ? "：" + Ui.ellipsize(resp, 180) : "");
                        MAIN.post(new Runnable() {
                            @Override
                            public void run() {
                                cb.onError(err);
                            }
                        });
                        return;
                    }
                    JSONObject jo = new JSONObject(resp);
                    JSONObject msg = jo.getJSONArray("choices").getJSONObject(0).getJSONObject("message");
                    final String content = msg.optString("content", "");
                    final String reason = msg.optString("reasoning_content", "");
                    MAIN.post(new Runnable() {
                        @Override
                        public void run() {
                            cb.onResult(content, reason);
                        }
                    });
                } catch (final Exception e) {
                    final String message = "连接模型服务失败：" + (e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage());
                    MAIN.post(new Runnable() {
                        @Override
                        public void run() {
                            cb.onError(message);
                        }
                    });
                } finally {
                    if (conn != null) {
                        conn.disconnect();
                    }
                }
            }
        }).start();
    }

    private static String read(InputStream is) {
        if (is == null) return "";
        StringBuilder sb = new StringBuilder();
        try {
            BufferedReader br = new BufferedReader(new InputStreamReader(is, "UTF-8"));
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
            br.close();
        } catch (Exception ignored) {
        }
        return sb.toString();
    }
}