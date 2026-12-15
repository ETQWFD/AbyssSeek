#!/usr/bin/env bash
# Build a signed AbyssSeek APK without Gradle (aapt2 + javac + d8 + apksigner).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
SDK="${ANDROID_HOME:-$HOME/Android/Sdk}"
BT="${BUILD_TOOLS:-$SDK/build-tools/35.0.0}"
PLATFORM="$SDK/platforms/android-35/android.jar"

if [ ! -f "$PLATFORM" ]; then
  echo "android.jar not found: $PLATFORM" >&2
  exit 1
fi

cd "$ROOT"
rm -rf build dist
mkdir -p build/gen build/classes build/dex dist signing

python3 tools/gen_res.py
python3 tools/gen_docs.py

echo "[1/7] aapt2 compile"
"$BT/aapt2" compile --dir app/res -o build/res.zip

echo "[2/7] aapt2 link"
"$BT/aapt2" link \
  -o build/base.apk \
  -I "$PLATFORM" \
  --manifest app/AndroidManifest.xml \
  build/res.zip \
  --java build/gen \
  --min-sdk-version 23 \
  --target-sdk-version 34 \
  --version-code 2 \
  --version-name 1.0.1 \
  -A app/src/main/assets

echo "[3/7] javac"
find app/java build/gen -name "*.java" > build/sources.txt
JAVAC="${JAVAC:-javac}"
if ! command -v "$JAVAC" >/dev/null 2>&1; then
  if [ -x "$HOME/.gradle/jdks/jdk8u504-b01/bin/javac" ]; then
    JAVAC="$HOME/.gradle/jdks/jdk8u504-b01/bin/javac"
  fi
fi
"$JAVAC" -source 1.8 -target 1.8 -encoding UTF-8 -Xlint:-options \
  -bootclasspath "$PLATFORM" \
  -d build/classes @build/sources.txt

echo "[4/7] d8"
find build/classes -name "*.class" > build/classes.txt
"$BT/d8" --release --min-api 23 --lib "$PLATFORM" --output build/dex @build/classes.txt

echo "[5/7] package"
cp build/base.apk build/unsigned.apk
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk

if [ ! -f signing/abyssseek-release.jks ]; then
  echo "[6/7] generate release keystore"
  keytool -genkeypair -v \
    -keystore signing/abyssseek-release.jks \
    -alias abyssseek \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass AbyssSeek2026 -keypass AbyssSeek2026 \
    -dname "CN=AbyssSeek, OU=YuanSuo Team, O=AbyssSeek, L=Meizhou, ST=Guangdong, C=CN" >/dev/null 2>&1
else
  echo "[6/7] reuse release keystore"
fi

"$BT/apksigner" sign \
  --ks signing/abyssseek-release.jks \
  --ks-key-alias abyssseek \
  --ks-pass pass:AbyssSeek2026 \
  --key-pass pass:AbyssSeek2026 \
  --out "dist/AbyssSeek-1.0.1.apk" \
  build/aligned.apk

echo "[7/7] verify"
"$BT/apksigner" verify --print-certs "dist/AbyssSeek-1.0.1.apk"
"$BT/aapt" dump badging "dist/AbyssSeek-1.0.1.apk" 2>/dev/null | head -12 || true
ls -lh "dist/AbyssSeek-1.0.1.apk"