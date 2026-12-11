import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from common import *
import gen_ecrans as E

OUT = sys.argv[1]
SCREENS = [("Accueil", E.s2), ("Courses", E.s9), ("Recette", E.s4), ("Mode cuisine", E.s5)]
BASE = "#F6F2E9"


def grid_bg(n, col=GRIDLINE, base=BASE):
    return (f"background-color: {base}; background-image: linear-gradient({col} 1px, transparent 1px), "
            f"linear-gradient(90deg, {col} 1px, transparent 1px); background-size: {n}px {n}px;")


SEYES = (f"background-color: #F8F5EE; background-image: "
         f"linear-gradient(90deg, transparent 11px, #E9A79C 11px, #E9A79C 12.5px, transparent 12.5px), "
         f"linear-gradient(#B8C5E3 1px, transparent 1px), linear-gradient(#E4E9F4 1px, transparent 1px), "
         f"linear-gradient(90deg, #DCE3F1 1px, transparent 1px); "
         f"background-size: 100% 100%, 100% 32px, 100% 8px, 32px 100%;")

LINED = (f"background-color: #FAF8F2; background-image: "
         f"linear-gradient(90deg, transparent 11px, #E9A79C 11px, #E9A79C 12.5px, transparent 12.5px, transparent 14px, #E9A79C 14px, #E9A79C 15.5px, transparent 15.5px), "
         f"linear-gradient(#C9D4EA 1px, transparent 1px); background-size: 100% 100%, 100% 30px; background-position: 0 0, 0 12px;")

PLAIN = "background-color: #F8F4EC;"

HOLES = "radial-gradient(circle at 7px 50%, #D9D1C1 3.2px, transparent 3.8px)"


def detail_bg(stain=False):
    layers = [HOLES, "linear-gradient(90deg, transparent 15px, rgba(194,58,34,.35) 15px, rgba(194,58,34,.35) 16.5px, transparent 16.5px)"]
    sizes = ["100% 44px", "100% 100%"]
    if stain:
        layers.insert(0, "radial-gradient(circle at 78% 66%, transparent 33px, rgba(150,100,50,.16) 34px, rgba(150,100,50,.24) 36px, rgba(150,100,50,.08) 39px, transparent 41px)")
        sizes.insert(0, "100% 100%")
    layers += [f"linear-gradient({GRIDLINE} 1px, transparent 1px)", f"linear-gradient(90deg, {GRIDLINE} 1px, transparent 1px)"]
    sizes += ["16px 16px", "16px 16px"]
    return f"background-color: {BASE}; background-image: {', '.join(layers)}; background-size: {', '.join(sizes)};"


TAB_COLORS = [TOMATO, MIE, BASIL, INK]


def tabs_overlay(active):
    out = ""
    for i, col in enumerate(TAB_COLORS):
        w = 9 if i == active else 5
        out += (f'<span aria-hidden="true" style="position: absolute; right: 0; top: {150 + i * 58}px; width: {w}px; height: 46px; '
                f'background: {col}; border-radius: 3px 0 0 3px; z-index: 3"></span>')
    return out


S = 0.72
PW, PH = round(340 * S), round(720 * S)


def mini(content, bg, label, overlay=""):
    return (f'<div style="display: flex; flex-direction: column; gap: 10px; width: {PW}px; flex-shrink: 0">'
            f'<div style="width: {PW}px; height: {PH}px; overflow: hidden">'
            f'<div class="ph" style="{bg} transform: scale({S}); transform-origin: 0 0">{overlay}{content}</div></div>'
            f'<div style="font-size: 12px; line-height: 1.35"><strong>{label[0]}</strong> · {label[1]}</div></div>')


ROWS = [
    ("A", "Le zoom", "Plus on entre dans le détail, plus on zoome dans le carnet : petits carreaux pour la vue d'ensemble, grands carreaux très pâles quand on cuisine.",
     [grid_bg(12), grid_bg(16), grid_bg(24), grid_bg(44, "#E6EAF1")],
     ["carreaux de 12, vue d'ensemble", "carreaux de 16", "carreaux de 24, on zoome", "carreaux de 44, presque uni"], [""] * 4),
    ("B", "Un papier par usage", "Chaque écran prend le papier qui lui va : quadrillé pour explorer, bloc ligné pour les listes, Seyès de cahier d'école pour la recette, papier uni pour cuisiner sans distraction.",
     [grid_bg(16), LINED, SEYES, PLAIN],
     ["petits carreaux", "bloc ligné, double marge", "Seyès + marge rouge", "papier uni, concentration"], [""] * 4),
    ("C", "Le carnet en détail", "Même quadrillage, mais un vrai carnet : trous de reliure, marge rouge, intercalaires colorés au bord qui disent où l'on est, une tache de café sur les recettes qu'on a aimées.",
     [detail_bg(), detail_bg(), detail_bg(stain=True), detail_bg()],
     ["intercalaire tomate", "intercalaire mie", "intercalaire basilic + tache", "intercalaire encre"], [tabs_overlay(i) for i in range(4)]),
]

rows_html = ""
for code, name, desc, bgs, caps, ovs in ROWS:
    phones = "".join(mini(c, bgs[i], (SCREENS[i][0], caps[i]), ovs[i]) for i, (_, c) in enumerate(SCREENS))
    rows_html += f'''  <div style="display: flex; gap: 36px; align-items: flex-start">
    <div style="width: 230px; flex-shrink: 0; display: flex; flex-direction: column; gap: 10px; padding-top: 8px">
      <div class="ys" style="font-size: 56px; line-height: 1; color: {TOMATO}">{code}</div>
      <h2 class="ys" style="font-size: 26px">{name}</h2>
      <p style="font-size: 14px; line-height: 1.5">{desc}</p>
    </div>
    <div style="display: flex; gap: 28px">{phones}</div>
  </div>
'''

W, H = 1440, 2020
html = HEAD.format(title=f"{NAME}, fonds de carnet") + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 56px 64px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 40px">
  <div style="display: flex; flex-direction: column; gap: 8px">
    <div class="lbl">DA retenue · fonds</div>
    <h1 class="ys" style="font-size: 44px">Faire vivre le cahier</h1>
    <p style="font-size: 15px">Trois façons d'éviter le même fond partout, sur les mêmes quatre écrans.</p>
  </div>
{rows_html}</div>
''' + TAIL.format(w=W, h=H)
open(OUT, "w").write(html)
print(len(html))
