#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate AbyssSeek launcher icons, in-app logo and vector drawables."""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOGO_SRC = os.environ.get(
    "LOGO_SRC",
    "/home/user/.doubao/agent_mode/workspace/.sessions/38460624007029250/attachments/attachment_1797334551_11",
)
RES = os.path.join(ROOT, "app", "res")

VECTOR = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
%s
</vector>
"""


def stroke_icon(paths, width=1.6):
    body = []
    for p in paths:
        body.append(
            '    <path android:fillColor="#00000000" android:strokeColor="#FFFFFFFF" '
            'android:strokeWidth="%s" android:strokeLineCap="round" '
            'android:strokeLineJoin="round" android:pathData="%s"/>' % (width, p)
        )
    return VECTOR % "\n".join(body)


def fill_icon(paths):
    body = []
    for p in paths:
        body.append('    <path android:fillColor="#FFFFFFFF" android:pathData="%s"/>' % p)
    return VECTOR % "\n".join(body)


STROKE = {
    "ic_menu": ["M3.5,6.5h17", "M3.5,12h17", "M3.5,17.5h17"],
    "ic_add_circle": [
        "M12,3.3a8.7,8.7 0 1,0 0,17.4a8.7,8.7 0 1,0 0,-17.4z",
        "M12,8.2v7.6", "M8.2,12h7.6",
    ],
    "ic_add": ["M12,5.2v13.6", "M5.2,12h13.6"],
    "ic_close": ["M6.2,6.2l11.6,11.6", "M17.8,6.2L6.2,17.8"],
    "ic_back": ["M14.6,5.2L7.8,12l6.8,6.8"],
    "ic_chevron": ["M9.6,5.6L16,12l-6.4,6.4"],
    "ic_check": ["M5.2,12.6l4.4,4.4L18.8,7.2"],
    "ic_camera": [
        "M3.4,8.6h3.1l1.6,-2.2h7.8l1.6,2.2h3.1a1,1 0 0,1 1,1v8a1,1 0 0,1 -1,1h-18a1,1 0 0,1 -1,-1v-8a1,1 0 0,1 1,-1z",
        "M12,10.8a2.9,2.9 0 1,0 0,5.8a2.9,2.9 0 1,0 0,-5.8z",
    ],
    "ic_image": [
        "M3.5,4.6h17a1,1 0 0,1 1,1v12.8a1,1 0 0,1 -1,1h-17a1,1 0 0,1 -1,-1V5.6a1,1 0 0,1 1,-1z",
        "M2.8,16.4l5,-5 4,4 3,-3 5.4,5.4",
        "M8,8.9a1.3,1.3 0 1,0 0,2.6a1.3,1.3 0 1,0 0,-2.6z",
    ],
    "ic_file": [
        "M6.2,3.5h7.6l4.6,4.6v12a1,1 0 0,1 -1,1H6.2a1,1 0 0,1 -1,-1V4.5a1,1 0 0,1 1,-1z",
        "M13.8,3.5V8.1h4.6", "M8.6,13h6.8", "M8.6,16.6h4.8",
    ],
    "ic_person": [
        "M12,3.6a3.6,3.6 0 1,0 0,7.2a3.6,3.6 0 1,0 0,-7.2z",
        "M4.6,20.4c0,-3.6 3.4,-5.6 7.4,-5.6s7.4,2 7.4,5.6",
    ],
    "ic_storage": [
        "M4,6.6c0,-1.4 3.6,-2.6 8,-2.6s8,1.2 8,2.6 -3.6,2.6 -8,2.6 -8,-1.2 -8,-2.6z",
        "M4,6.6v10.8c0,1.4 3.6,2.6 8,2.6s8,-1.2 8,-2.6V6.6",
        "M4,12c0,1.4 3.6,2.6 8,2.6s8,-1.2 8,-2.6",
    ],
    "ic_logout": [
        "M10,4.6H5.6a1,1 0 0,0 -1,1v12.8a1,1 0 0,0 1,1H10",
        "M14.4,8.2l3.8,3.8 -3.8,3.8", "M8.6,12h9.2",
    ],
    "ic_info": [
        "M12,3.3a8.7,8.7 0 1,0 0,17.4a8.7,8.7 0 1,0 0,-17.4z",
        "M12,10.8v5.6", "M12,7.6h0.01",
    ],
    "ic_help": [
        "M12,3.3a8.7,8.7 0 1,0 0,17.4a8.7,8.7 0 1,0 0,-17.4z",
        "M9.7,9.5c0.2,-1.3 1.2,-2.1 2.4,-2.1 1.4,0 2.4,0.9 2.4,2.1 0,1.6 -2.4,1.8 -2.4,3.6",
        "M12,16.6h0.01",
    ],
    "ic_refresh": ["M19.4,12a7.4,7.4 0 1,1 -2.2,-5.3", "M19.4,4.4v4.2h-4.2"],
    "ic_search": [
        "M10.8,4a6.8,6.8 0 1,0 0,13.6a6.8,6.8 0 1,0 0,-13.6z",
        "M15.7,15.7l4.6,4.6",
    ],
    "ic_globe": [
        "M12,3.3a8.7,8.7 0 1,0 0,17.4a8.7,8.7 0 1,0 0,-17.4z",
        "M3.4,12h17.2",
        "M12,3.3c-3.3,3.3 -3.3,14.1 0,17.4",
        "M12,3.3c3.3,3.3 3.3,14.1 0,17.4",
    ],
    "ic_wave": ["M4,10v4", "M8,7.2v9.6", "M12,4.6v14.8", "M16,7.2v9.6", "M20,10v4"],
    "ic_trash": [
        "M4.6,7h14.8", "M9.2,7V4.8h5.6V7",
        "M6.6,7l0.8,12.8a1,1 0 0,0 1,0.9h7.2a1,1 0 0,0 1,-0.9L17.4,7",
        "M10.2,10.8v6.2", "M13.8,10.8v6.2",
    ],
    "ic_copy": [
        "M8.6,8.6h9.8a1,1 0 0,1 1,1v9.8a1,1 0 0,1 -1,1H8.6a1,1 0 0,1 -1,-1v-9.8a1,1 0 0,1 1,-1z",
        "M5.6,15.4h-1a1,1 0 0,1 -1,-1V4.6a1,1 0 0,1 1,-1h9.8a1,1 0 0,1 1,1v1",
    ],
    "ic_phone": [
        "M7.6,3.6l2.5,4 -2,2c1,2.5 3,4.5 5.5,5.5l2,-2 4,2.5 -1,3c-0.3,1 -1.2,1.5 -2.2,1.4C9.4,19.1 4.9,14.6 4,7.8 3.9,6.8 4.4,5.9 5.4,5.6z"
    ],
    "ic_mail": [
        "M3.6,6.6h16.8a1,1 0 0,1 1,1v8.8a1,1 0 0,1 -1,1H3.6a1,1 0 0,1 -1,-1V7.6a1,1 0 0,1 1,-1z",
        "M2.9,7.3L12,13l9.1,-5.7",
    ],
    "ic_wechat": [
        "M4.2,5.6h15.6a1,1 0 0,1 1,1v9a1,1 0 0,1 -1,1h-8.9l-4,3v-3H4.2a1,1 0 0,1 -1,-1v-9a1,1 0 0,1 1,-1z",
        "M8,10.6h0.01", "M12,10.6h0.01", "M16,10.6h0.01",
    ],
    "ic_link": [
        "M9.6,14.4l4.8,-4.8",
        "M8.2,11.2l-1.8,1.8a3.2,3.2 0 0,0 4.5,4.5l1.8,-1.8",
        "M15.8,12.8l1.8,-1.8a3.2,3.2 0 0,0 -4.5,-4.5L11.3,8.3",
    ],
    "ic_text": ["M5.2,6.4h13.6", "M12,6.4v11.2", "M9.2,17.6h5.6"],
    "ic_contrast": [
        "M12,3.3a8.7,8.7 0 1,0 0,17.4a8.7,8.7 0 1,0 0,-17.4z",
        "M12,3.3v17.4",
    ],
    "ic_send": ["M21,3.2L3,10.6l7,2.4 2.4,7z", "M21,3.2L10,13"],
    "ic_edit": [
        "M4,20l4.2,-1L19.6,7.6a1.4,1.4 0 0,0 0,-2l-1.8,-1.8a1.4,1.4 0 0,0 -2,0L4.4,15.2z",
        "M13.4,5.8l4.8,4.8",
    ],
    "ic_folder": [
        "M3.6,6.4h4.8l2,2.4h10a1,1 0 0,1 1,1v8a1,1 0 0,1 -1,1H3.6a1,1 0 0,1 -1,-1V7.4a1,1 0 0,1 1,-1z"
    ],
    "ic_shield": [
        "M12,3.2l7.8,2.9v5.1c0,4.9 -3.3,8.4 -7.8,9.7 -4.5,-1.3 -7.8,-4.8 -7.8,-9.7V6.1z",
        "M8.8,12.2l2.2,2.2 4.2,-4.2",
    ],
    "ic_warn": ["M12,3.6l9,16.2H3z", "M12,9.2v4.6", "M12,16.6h0.01"],
}

FILL = {
    "ic_more": [
        "M6,10.4a1.6,1.6 0 1,0 0,3.2a1.6,1.6 0 1,0 0,-3.2z",
        "M12,10.4a1.6,1.6 0 1,0 0,3.2a1.6,1.6 0 1,0 0,-3.2z",
        "M18,10.4a1.6,1.6 0 1,0 0,3.2a1.6,1.6 0 1,0 0,-3.2z",
    ],
    "ic_atom": [
        "M12,10.7a1.3,1.3 0 1,0 0,2.6a1.3,1.3 0 1,0 0,-2.6z",
    ],
}

ATOM = """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <group android:rotation="0" android:pivotX="12" android:pivotY="12">
        <path android:fillColor="#00000000" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.4"
            android:pathData="M3,12c0,-2.8 4,-5 9,-5s9,2.2 9,5 -4,5 -9,5 -9,-2.2 -9,-5z"/>
    </group>
    <group android:rotation="60" android:pivotX="12" android:pivotY="12">
        <path android:fillColor="#00000000" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.4"
            android:pathData="M3,12c0,-2.8 4,-5 9,-5s9,2.2 9,5 -4,5 -9,5 -9,-2.2 -9,-5z"/>
    </group>
    <group android:rotation="120" android:pivotX="12" android:pivotY="12">
        <path android:fillColor="#00000000" android:strokeColor="#FFFFFFFF" android:strokeWidth="1.4"
            android:pathData="M3,12c0,-2.8 4,-5 9,-5s9,2.2 9,5 -4,5 -9,5 -9,-2.2 -9,-5z"/>
    </group>
    <path android:fillColor="#FFFFFFFF" android:pathData="M12,10.7a1.3,1.3 0 1,0 0,2.6a1.3,1.3 0 1,0 0,-2.6z"/>
</vector>
"""


def ensure(path):
    os.makedirs(path, exist_ok=True)


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def rounded(im, size, ratio=0.23):
    big = im.resize((size * 4, size * 4), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size * 4, size * 4), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=int(size * 4 * ratio), fill=255)
    big.putalpha(mask)
    return big.resize((size, size), Image.LANCZOS)


def circle(im, size):
    big = im.resize((size * 4, size * 4), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size * 4, size * 4), 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([0, 0, size * 4 - 1, size * 4 - 1], fill=255)
    big.putalpha(mask)
    return big.resize((size, size), Image.LANCZOS)


def main():
    ensure(os.path.join(RES, "drawable"))
    for name, paths in STROKE.items():
        write(os.path.join(RES, "drawable", name + ".xml"), stroke_icon(paths))
    for name, paths in FILL.items():
        write(os.path.join(RES, "drawable", name + ".xml"), fill_icon(paths))
    write(os.path.join(RES, "drawable", "ic_atom.xml"), ATOM)
    write(
        os.path.join(RES, "drawable", "fg_transparent.xml"),
        '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n    <solid android:color="#00000000"/>\n</shape>\n',
    )

    logo = Image.open(LOGO_SRC).convert("RGB")
    logo_sq = logo.resize((512, 512), Image.LANCZOS)
    logo_round = rounded(logo_sq, 512, 0.24)
    ensure(os.path.join(RES, "drawable-nodpi"))
    logo_round.save(os.path.join(RES, "drawable-nodpi", "logo_round.png"))

    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for d, size in densities.items():
        folder = os.path.join(RES, "mipmap-" + d)
        ensure(folder)
        rounded(logo_sq, size).save(os.path.join(folder, "ic_launcher.png"))
        circle(logo_sq, size).save(os.path.join(folder, "ic_launcher_round.png"))

    adaptive = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
    for d, size in adaptive.items():
        folder = os.path.join(RES, "mipmap-" + d)
        logo_sq.resize((size, size), Image.LANCZOS).save(os.path.join(folder, "ic_launcher_bg.png"))

    ensure(os.path.join(RES, "mipmap-anydpi-v26"))
    adaptive_xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_bg"/>
    <foreground android:drawable="@drawable/fg_transparent"/>
</adaptive-icon>
"""
    write(os.path.join(RES, "mipmap-anydpi-v26", "ic_launcher.xml"), adaptive_xml)
    write(os.path.join(RES, "mipmap-anydpi-v26", "ic_launcher_round.xml"), adaptive_xml)
    print("resources generated at", RES)


if __name__ == "__main__":
    main()