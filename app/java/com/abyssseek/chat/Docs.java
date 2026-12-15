package com.abyssseek.chat;

/** Agreement page locations (GitHub Pages + jsDelivr mirror + bundled offline copy). */
public class Docs {
    public static final String HOST = "https://etqwfd.github.io/AbyssSeek/";
    public static final String CDN = "https://cdn.jsdelivr.net/gh/ETQWFD/AbyssSeek@main/docs/";

    public static String base(String file) {
        return HOST + file;
    }

    public static String mirror(String file) {
        return CDN + file;
    }
}