import math, sys

OUT = sys.argv[1]
R = 29
C = 2 * math.pi * R
INK, PAPER, TOMATO, WHITE, BASIL, MIE = "#1E2A47", "#F3EEE4", "#C23A22", "#FFFDF8", "#3F6E4A", "#E6D9BF"


def ring(fg, gap=32.0, phi=315.0, sw=6, cap="round"):
    L = C - gap
    rot = phi - (360 - 180 * gap / C)
    return (f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{fg}" stroke-width="{sw}" '
            f'stroke-linecap="{cap}" stroke-dasharray="{L:.1f} {gap}" transform="rotate({rot:.1f} 54 54)"/>')


def serif_t(fg, size=36, y=67):
    return f'<text x="54" y="{y}" text-anchor="middle" font-family="Young Serif, serif" font-size="{size}" fill="{fg}">T</text>'


def stroke_t(fg, bar="M42 44h24", sw=7.5):
    return f'<path d="{bar}M54 44v24" fill="none" stroke="{fg}" stroke-width="{sw}" stroke-linecap="round"/>'


def at(phi, rad):
    a = math.radians(phi)
    return 54 + rad * math.cos(a), 54 + rad * math.sin(a)


def v8_dot():
    x, y = at(315, R)
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="4.6" fill="{TOMATO}"/>'


def crescent(fg, bg):
    d = ("M22 54a32 32 0 1 0 64 0a32 32 0 1 0 -64 0Z"
         "M30 53.2a25.5 25.5 0 1 0 51 0a25.5 25.5 0 1 0 -51 0Z")
    over_rot = 315 - (24 / 2) / C * 360
    return (f'<path d="{d}" fill="{fg}" fill-rule="evenodd"/>'
            f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{bg}" stroke-width="15" '
            f'stroke-dasharray="24 {C - 24:.1f}" transform="rotate({over_rot:.1f} 54 54)"/>')


def two_gaps(fg):
    return (f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{fg}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="73.1 18 73.1 18" transform="rotate(-27 54 54)"/>')


def overflow_ring(fg):
    return (f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{fg}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="93.3 18 52.8 18" transform="rotate(-2.2 54 54)"/>')


def speckles(fg):
    pts = [(300, 39, 2.0), (310, 42, 1.3), (292, 43, 1.1), (318, 37.5, 1.0)]
    out = ""
    for phi, rad, r in pts:
        x, y = at(phi, rad)
        out += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{fg}"/>'
    return out


VARIANTS = [
    ("O1", "Référence", "l'anneau ouvert d'origine, ouverture en haut", INK, ring(PAPER, 32, 270) + serif_t(PAPER)),
    ("O2", "Petite ouverture", "à peine entamé, en haut à droite", TOMATO, ring(WHITE, 20, 315) + serif_t(WHITE)),
    ("O3", "Ouverture en bas", "le manque d'encre côté bas-gauche", TOMATO, ring(WHITE, 32, 135) + serif_t(WHITE)),
    ("O4", "Grande ouverture", "un quart de l'anneau manquant", TOMATO, ring(WHITE, 55, 315) + serif_t(WHITE)),
    ("O5", "Deux ouvertures", "symétriques, plus graphique", INK, two_gaps(PAPER) + serif_t(PAPER)),
    ("O6", "Le T déborde", "la barre du T sort de l'anneau", TOMATO, overflow_ring(WHITE) + stroke_t(WHITE, "M22 44h64")),
    ("O7", "Encre irrégulière", "trait plus épais d'un côté", TOMATO, crescent(WHITE, TOMATO) + serif_t(WHITE)),
    ("O8", "Point tomate", "un point tomate dans l'ouverture", WHITE, ring(INK, 32, 315) + serif_t(INK) + v8_dot()),
    ("O9", "Éclaboussures", "trois gouttes d'encre près du manque", INK, ring(PAPER, 32, 300) + serif_t(PAPER) + speckles(PAPER)),
    ("O10", "Bouts nets", "extrémités coupées, plus sec", WHITE, ring(TOMATO, 26, 315, cap="butt") + serif_t(TOMATO)),
    ("O11", "T au trait", "anneau ouvert + T arrondi", TOMATO, ring(WHITE, 32, 315) + stroke_t(WHITE)),
    ("O12", "Basilic", "même dessin, fond vert basilic", BASIL, ring(PAPER, 32, 315) + serif_t(PAPER)),
]


def svg(bg, mark, size, cls, extra=""):
    return (f'<svg class="{cls}" width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"{extra}>'
            f'<rect width="108" height="108" fill="{bg}"/><g transform="rotate(-8 54 54)">{mark}</g></svg>')


tiles = []
for code, name, desc, bg, mark in VARIANTS:
    edge = ' style="box-shadow: 0 0 0 1.5px #1E2A47"' if bg == WHITE else ""
    tiles.append(f'''      <div class="tile">
        <div class="sizes">
          <div class="sz">{svg(bg, mark, 104, "sq", edge)}icône</div>
          <div class="sz">{svg(bg, mark, 56, "round", edge)}ronde</div>
          <div class="sz">{svg(bg, mark, 24, "round", edge)}24 px</div>
        </div>
        <div style="font-size: 13px; line-height: 1.4"><strong>{code} · {name}</strong> · {desc}</div>
      </div>''')

o8 = ring(INK, 32, 315) + serif_t(INK) + v8_dot()
o2 = ring(WHITE, 20, 315) + serif_t(WHITE)
o10_photo = ring(TOMATO, 26, 315, sw=7, cap="butt") + serif_t(TOMATO)


def bare(mark, size, extra=""):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"{extra}><g transform="rotate(-8 54 54)">{mark}</g></svg>'


html = f'''<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>TuppaGram, variantes de l'anneau ouvert</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Young+Serif&amp;family=Work+Sans:wght@400;500;600&amp;family=Caveat:wght@600&amp;display=swap" rel="stylesheet">
<style>
body{{margin:0}}
a{{color:#C23A22}}a:hover{{color:#8F2A18}}
h1,h2,p{{margin:0}}
.ys{{font-family:'Young Serif',serif;line-height:1}}
.tile{{background:#FFFDF8;border:1.5px solid #1E2A47;border-radius:10px;padding:18px;display:flex;flex-direction:column;gap:12px}}
.sizes{{display:flex;gap:16px;align-items:flex-end}}
.sz{{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px}}
.round{{border-radius:50%;overflow:hidden;display:block}}
.sq{{border-radius:24px;overflow:hidden;display:block}}
.cap{{font-size:13px}}
</style>
</helmet>
<div style="width: 1440px; height: 1540px; box-sizing: border-box; padding: 64px; background: #F3EEE4; color: #1E2A47; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 32px">
  <div style="display: flex; flex-direction: column; gap: 10px">
    <div style="font-size: 13px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase">Carnet × TuppaGram · 1 sexies</div>
    <h1 class="ys" style="font-size: 48px; font-weight: 400; line-height: 1.05">L'anneau ouvert : 12 variantes</h1>
    <p style="font-size: 16px">Même idée, un tampon mal encré : on joue sur la place et la taille du manque, l'encrage, le T et la couleur.</p>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h2 class="ys" style="font-size: 24px; font-weight: 400">Icône, découpe ronde, 24 px</h2>
    <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px">
{chr(10).join(tiles)}
    </div>
  </div>

  <div style="display: flex; flex-direction: column; gap: 14px">
    <h2 class="ys" style="font-size: 24px; font-weight: 400">En situation (O8 pour le logo, O2 pour l'icône)</h2>
    <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px">
      <div style="display: flex; flex-direction: column; gap: 8px">
        <div style="height: 250px; box-sizing: border-box; border: 1.5px solid #1E2A47; border-radius: 12px; background: #F3EEE4; padding: 18px; display: flex; flex-direction: column; gap: 14px; overflow: hidden">
          <div style="display: flex; align-items: center; justify-content: space-between">
            <div style="display: flex; align-items: center; gap: 6px">{bare(o8, 40)}<span class="ys" style="font-size: 21px">TuppaGram</span></div>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1E2A47" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
          </div>
          <div style="padding: 11px 12px; border: 1.5px solid #1E2A47; border-radius: 8px; font-size: 13px">Qu'est-ce qu'on mange ce soir ?</div>
          <div style="display: flex; gap: 10px"><div style="flex: 1; height: 92px; border-radius: 8px; background: #E6D9BF"></div><div style="flex: 1; height: 92px; border-radius: 8px; background: #CFDCC9"></div></div>
        </div>
        <div class="cap"><strong>En-tête de l'app</strong> · O8 + nom</div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 8px">
        <div style="height: 250px; box-sizing: border-box; border-radius: 12px; background: #C23A22; display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative">
          {bare(o2, 110)}
          <span class="ys" style="position: absolute; bottom: 22px; font-size: 16px; color: #FFFDF8">TuppaGram</span>
        </div>
        <div class="cap"><strong>Écran de lancement</strong> · O2 seul, nom en bas</div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 8px">
        <div style="height: 250px; box-sizing: border-box; border: 1.5px solid #1E2A47; border-radius: 12px; background: #E6D9BF; position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden">
          <div aria-hidden="true" style="width: 140px; height: 140px; border-radius: 70px; background: #F3EEE4; border: 1.5px solid #1E2A47; display: flex; align-items: center; justify-content: center"><div style="width: 90px; height: 90px; border-radius: 45px; background: #D98A3D"></div></div>
          <div style="position: absolute; right: 10px; bottom: 8px; display: flex; flex-direction: column; align-items: center">{bare(o10_photo, 96, ' style="transform: rotate(-10deg)"')}</div>
          <div style="position: absolute; left: 14px; top: 10px; font-family: Caveat, cursive; font-size: 22px">Léa l'a fait hier soir</div>
        </div>
        <div class="cap"><strong>Badge « Je l'ai fait »</strong> · tamponné sur la photo</div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 8px">
        <div style="height: 250px; box-sizing: border-box; border-radius: 12px; background: #33415F; padding: 26px 22px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 18px; justify-items: center">
          <div aria-hidden="true" style="width: 56px; height: 56px; border-radius: 28px; background: #4A5779"></div>
          <div style="display: flex; flex-direction: column; align-items: center; gap: 6px">{svg(TOMATO, o2, 56, "round")}<span style="font-size: 11px; color: #FFFFFF">TuppaGram</span></div>
          <div aria-hidden="true" style="width: 56px; height: 56px; border-radius: 28px; background: #4A5779"></div>
          <div aria-hidden="true" style="width: 56px; height: 56px; border-radius: 28px; background: #4A5779"></div>
          <div aria-hidden="true" style="width: 56px; height: 56px; border-radius: 28px; background: #4A5779"></div>
          <div aria-hidden="true" style="width: 56px; height: 56px; border-radius: 28px; background: #4A5779"></div>
        </div>
        <div class="cap"><strong>Écran d'accueil du téléphone</strong> · O2</div>
      </div>
    </div>
  </div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":1540}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open(OUT, "w").write(html)
print(len(html))
