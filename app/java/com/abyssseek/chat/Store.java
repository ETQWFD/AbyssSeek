package com.abyssseek.chat;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

/** Conversation persistence (JSON inside SharedPreferences). */
public class Store {
    private final Context ctx;
    private final List<Conv> convs = new ArrayList<Conv>();

    public Store(Context c) {
        ctx = c.getApplicationContext();
        load();
    }

    private void load() {
        convs.clear();
        try {
            JSONArray arr = new JSONArray(Prefs.get(ctx).conversations());
            for (int i = 0; i < arr.length(); i++) {
                JSONObject o = arr.getJSONObject(i);
                Conv c = new Conv();
                c.id = o.optString("id", String.valueOf(System.currentTimeMillis() + i));
                c.title = o.optString("title", "新对话");
                c.updated = o.optLong("updated", 0L);
                JSONArray ma = o.optJSONArray("msgs");
                if (ma != null) {
                    for (int j = 0; j < ma.length(); j++) {
                        JSONObject mo = ma.getJSONObject(j);
                        Msg m = new Msg();
                        m.role = mo.optString("role", "user");
                        m.text = mo.optString("text", "");
                        m.reason = mo.optString("reason", "");
                        m.img = mo.optString("img", "");
                        m.ts = mo.optLong("ts", 0L);
                        c.msgs.add(m);
                    }
                }
                convs.add(c);
            }
        } catch (Exception ignored) {
        }
        sort();
    }

    private void sort() {
        Collections.sort(convs, new Comparator<Conv>() {
            @Override
            public int compare(Conv a, Conv b) {
                return Long.compare(b.updated, a.updated);
            }
        });
    }

    public void save() {
        try {
            JSONArray arr = new JSONArray();
            for (Conv c : convs) {
                JSONObject o = new JSONObject();
                o.put("id", c.id);
                o.put("title", c.title);
                o.put("updated", c.updated);
                JSONArray ma = new JSONArray();
                for (Msg m : c.msgs) {
                    JSONObject mo = new JSONObject();
                    mo.put("role", m.role);
                    mo.put("text", m.text);
                    mo.put("reason", m.reason);
                    mo.put("img", m.img);
                    mo.put("ts", m.ts);
                    ma.put(mo);
                }
                o.put("msgs", ma);
                arr.put(o);
            }
            Prefs.get(ctx).setConversations(arr.toString());
        } catch (Exception ignored) {
        }
    }

    public List<Conv> list() {
        sort();
        return convs;
    }

    public Conv create() {
        Conv c = new Conv();
        c.id = String.valueOf(System.currentTimeMillis());
        c.updated = System.currentTimeMillis();
        c.title = "新对话";
        convs.add(c);
        save();
        return c;
    }

    public void touch(Conv c) {
        c.updated = System.currentTimeMillis();
        save();
    }

    public void delete(Conv c) {
        convs.remove(c);
        save();
    }

    public void clear() {
        convs.clear();
        save();
    }
}