"""Exporte les logos et l'icône d'app en SVG dans ../assets.

Le T et le nom sont en texte Young Serif : avant l'export final des icônes
(phase 5), les convertir en tracés pour ne plus dépendre de la police.
Usage : python3 gen_assets.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import C, DOT, GAP, R, ROT, CARD, INK, PAPER, TOMATO, NAME, LETTER  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets")
CORAL, NIGHT = "#E8735C", "#161E33"
FONT = "Young Serif, serif"


def mark(ring=INK, t=INK, dot=TOMATO, tx=0, ty=0, scale=1.0):
    """Le tampon O8 dans un repère 108 × 108 (centre 54, 54)."""
    return (f'<g transform="translate({tx} {ty}) scale({scale})"><g transform="rotate(-8 54 54)">'
            f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{ring}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="{C - GAP:.2f} {GAP}" transform="rotate({ROT:.2f} 54 54)"/>'
            f'<text x="54" y="67" text-anchor="middle" font-family="{FONT}" font-size="36" fill="{t}">{LETTER}</text>'
            f'<circle cx="{DOT[0]:.2f}" cy="{DOT[1]:.2f}" r="4.6" fill="{dot}"/></g></g>')


def svg(w, h, body, vb=None, title=NAME):
    vb = vb or f"0 0 {w} {h}"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')


# Le tampon occupe le cercle r = 29 + 3 (trait) ; on recadre sur 22..86 avec une marge.
CROP = "18 18 72 72"
FILES = {
    "mark.svg": svg(72, 72, mark(), CROP),
    "mark-white.svg": svg(72, 72, mark("#FFFFFF", "#FFFFFF", "#FFFFFF"), CROP),
    "mark-tomato.svg": svg(72, 72, mark(TOMATO, TOMATO, INK), CROP, "Tamponné"),
    "mark-night.svg": svg(72, 72, mark(PAPER, PAPER, CORAL), CROP),
    "mark-mono.svg": svg(72, 72, mark("currentColor", "currentColor", "currentColor"), CROP),
    "lockup-horizontal.svg": svg(360, 80, mark(scale=1.0, tx=-18, ty=-14)
                                 + f'<text x="78" y="55" font-family="{FONT}" font-size="44" fill="{INK}">{NAME}</text>', "0 0 360 80"),
    "lockup-horizontal-white.svg": svg(360, 80, mark("#FFFFFF", "#FFFFFF", INK, tx=-18, ty=-14)
                                       + f'<text x="78" y="55" font-family="{FONT}" font-size="44" fill="#FFFFFF">{NAME}</text>', "0 0 360 80"),
    "lockup-stacked.svg": svg(240, 168, mark(scale=1.5, tx=39, ty=-30)
                              + f'<text x="120" y="152" text-anchor="middle" font-family="{FONT}" font-size="40" fill="{INK}">{NAME}</text>', "0 0 240 168"),
    # Icône adaptative Android : calques 108 dp, zone sûre = cercle central de 66 dp.
    "app-icon-foreground.svg": svg(108, 108, mark()),
    "app-icon-background.svg": svg(108, 108, f'<rect width="108" height="108" fill="{CARD}"/>'),
    "app-icon-monochrome.svg": svg(108, 108, mark("#000000", "#000000", "#000000")),
    "app-icon-full.svg": svg(108, 108, f'<rect width="108" height="108" fill="{CARD}"/>' + mark()),
    "app-icon-night.svg": svg(108, 108, f'<rect width="108" height="108" fill="{NIGHT}"/>' + mark(PAPER, PAPER, CORAL)),
    # Petite icône de notification : silhouette blanche unie, Android la teinte.
    "notification-icon.svg": svg(24, 24, mark("#FFFFFF", "#FFFFFF", "#FFFFFF"), CROP),
}

os.makedirs(OUT, exist_ok=True)
for name, content in FILES.items():
    with open(os.path.join(OUT, name), "w") as f:
        f.write(content)
print(len(FILES), "fichiers dans", os.path.normpath(OUT))
