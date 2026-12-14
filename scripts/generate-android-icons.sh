#!/usr/bin/env bash
set -euo pipefail
RES="android/app/src/main/res"
mkdir -p "$RES"/mipmap-mdpi "$RES"/mipmap-hdpi "$RES"/mipmap-xhdpi "$RES"/mipmap-xxhdpi "$RES"/mipmap-xxxhdpi "$RES"/mipmap-anydpi-v26 "$RES"/values
for spec in "mdpi 48 108" "hdpi 72 162" "xhdpi 96 216" "xxhdpi 144 324" "xxxhdpi 192 432"; do
  read -r density legacy foreground <<< "$spec"
  convert -background none assets/noor-icon.svg -resize "${legacy}x${legacy}" "$RES/mipmap-${density}/ic_launcher.png"
  cp "$RES/mipmap-${density}/ic_launcher.png" "$RES/mipmap-${density}/ic_launcher_round.png"
  convert -background none assets/noor-icon-foreground.svg -resize "${foreground}x${foreground}" "$RES/mipmap-${density}/ic_launcher_foreground.png"
done
cat > "$RES/mipmap-anydpi-v26/ic_launcher.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/noor_icon_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
XML
cp "$RES/mipmap-anydpi-v26/ic_launcher.xml" "$RES/mipmap-anydpi-v26/ic_launcher_round.xml"
cat > "$RES/values/noor_icon_background.xml" <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<resources><color name="noor_icon_background">#075B4B</color></resources>
XML
echo "NOOR launcher icons generated."
