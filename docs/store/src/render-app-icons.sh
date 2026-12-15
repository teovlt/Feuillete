#!/bin/sh
# Icônes de l'app (apps/mobile/assets) rendues depuis les SVG du design system (docs/design/assets),
# avec la police Young Serif. À lancer depuis la racine du dépôt : sh docs/store/src/render-app-icons.sh
set -e
ROOT=$(pwd)
SRC="$ROOT/docs/design/assets"
OUT="$ROOT/apps/mobile/assets"
TMP=$(mktemp -d)
CHROME=${CHROME:-google-chrome}

# render <svg> <taille> <sortie> [viewBox] [échelle] : PNG carré à fond transparent.
render() {
  svg=$(sed -e 's/width="[0-9]*" height="[0-9]*"/width="'"$2"'" height="'"$2"'"/' "$SRC/$1")
  # Échelle autour du centre (54, 54) : translate(54·(1−e)) scale(e), sur le groupe prévu pour ça dans les SVG.
  [ -n "$5" ] && svg=$(printf '%s' "$svg" | sed -e 's/translate(0 0) scale(1.0)/translate('"$(echo "54*(1-$5)" | bc -l | cut -c1-6)"' '"$(echo "54*(1-$5)" | bc -l | cut -c1-6)"') scale('"$5"')/')
  [ -n "$4" ] && svg=$(printf '%s' "$svg" | sed -e 's/viewBox="[^"]*"/viewBox="'"$4"'"/')
  cat > "$TMP/page.html" <<HTML
<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="file://$ROOT/docs/store/src/fonts.css">
<style>html,body{background:transparent}svg{display:block}</style>$svg
HTML
  "$CHROME" --headless=new --hide-scrollbars --allow-file-access-from-files --force-device-scale-factor=1 \
    --default-background-color=00000000 --window-size="$2,$2" --screenshot="$3" "file://$TMP/page.html" 2>/dev/null
}

render app-icon-full.svg 1024 "$OUT/icon.png"
# Icône adaptative Android : le lanceur ne montre que le cercle central de 66 sur 108 à coup sûr ; à 84 %,
# l'anneau et le point tomate y tiennent entiers, quel que soit le masque (rond, carré arrondi…).
render app-icon-foreground.svg 1024 "$OUT/android-icon-foreground.png" "" 0.84
render app-icon-background.svg 1024 "$OUT/android-icon-background.png"
render app-icon-monochrome.svg 1024 "$OUT/android-icon-monochrome.png" "" 0.84
# Écran de lancement : le pictogramme seul (zone 18–90 de la grille), version jour et version nuit.
render app-icon-foreground.svg 512 "$OUT/splash-icon.png" "18 18 72 72"
render app-icon-night.svg 512 "$TMP/night.png" "18 18 72 72"
render notification-icon.svg 96 "$OUT/notification-icon.png"
render app-icon-full.svg 48 "$OUT/favicon.png"
cp "$TMP/night.png" "$OUT/splash-icon-dark.png"
rm -rf "$TMP"
