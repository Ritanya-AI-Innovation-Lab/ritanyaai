#!/bin/sh
set -eu
# Per-user installation. A new version uses its own directory and keeps existing data.
base=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
share=${XDG_DATA_HOME:-"$HOME/.local/share"}
case "$share" in
  *[!a-zA-Z0-9./_\ -]*) echo 'Use a local XDG_DATA_HOME path without special characters.' >&2; exit 1 ;;
esac
mkdir -p "$share/ritanya-qc" "$share/applications"
target=$(mktemp -d "$share/ritanya-qc/desktop.XXXXXXXX")
cp -R "$base/app/." "$target/"
chmod 755 "$target/ritanya-qc" "$target/chrome-sandbox" "$target/chrome_crashpad_handler"
entry=$(mktemp "$share/applications/.ritanya-qc.XXXXXXXX")
cat > "$entry" <<EOF
[Desktop Entry]
Type=Application
Name=Ritanya QC
Comment=Garment quality control
Exec="$target/ritanya-qc"
Icon=$target/icon.png
Terminal=false
Categories=Utility;
EOF
chmod 644 "$entry"
mv "$entry" "$share/applications/ritanya-qc.desktop"
printf 'Ritanya QC installed. Use the applications menu or run "%s/ritanya-qc".\n' "$target"
