#!/usr/bin/env bash
set -euo pipefail
RES="android/app/src/main/res"
LOGO="assets/noor-icon.svg"
test -s "$LOGO"
mkdir -p "$RES"/mipmap-mdpi "$RES"/mipmap-hdpi "$RES"/mipmap-xhdpi "$RES"/mipmap-xxhdpi "$RES"/mipmap-xxxhdpi "$RES"/mipmap-anydpi-v26 "$RES"/values

# Render the SVG explicitly with librsvg first; ImageMagick then handles only PNGs.
inkscape "$LOGO" --export-type=png --export-filename=/tmp/noor-icon-full.png --export-width=1024 --export-height=1024
identify /tmp/noor-icon-full.png
for spec in "mdpi 48 108" "hdpi 72 162" "xhdpi 96 216" "xxhdpi 144 324" "xxxhdpi 192 432"; do
  read -r density legacy foreground <<< "$spec"
  convert /tmp/noor-icon-full.png -resize "${legacy}x${legacy}^" -gravity center -extent "${legacy}x${legacy}" "$RES/mipmap-${density}/ic_launcher.png"
  cp "$RES/mipmap-${density}/ic_launcher.png" "$RES/mipmap-${density}/ic_launcher_round.png"
  convert -size "${foreground}x${foreground}" xc:'#F8F0DF' \( /tmp/noor-icon-full.png -resize "$((foreground*74/100))x$((foreground*74/100))" \) -gravity center -composite "$RES/mipmap-${density}/ic_launcher_foreground.png"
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
<resources><color name="noor_icon_background">#F8F0DF</color></resources>
XML
echo "Official Noor launcher icons generated from librsvg-rendered branded artwork."
