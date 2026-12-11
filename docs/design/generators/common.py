import math

INK, PAPER, CARD, TOMATO, BASIL, MIE, GRIDLINE = "#1E2A47", "#F3EEE4", "#FFFDF8", "#C23A22", "#3F6E4A", "#E6D9BF", "#DCE2EC"
NAME, LETTER = "Feuilleté", "F"  # nom retenu le 11/12/2026 (avant : {NAME}, T)
R = 29
C = 2 * math.pi * R
GAP = 32
ROT = 315 - (360 - 180 * GAP / C)
DOT = (54 + R * math.cos(math.radians(315)), 54 + R * math.sin(math.radians(315)))


def o8(size, ring=INK, t=INK, dot=TOMATO, extra=""):
    """Logo O8: open ring + serif letter + tomato dot in the gap."""
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"{extra}>'
            f'<g transform="rotate(-8 54 54)">'
            f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{ring}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="{C - GAP:.1f} {GAP}" transform="rotate({ROT:.1f} 54 54)"/>'
            f'<text x="54" y="67" text-anchor="middle" font-family="Young Serif, serif" font-size="36" fill="{t}">{LETTER}</text>'
            f'<circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{dot}"/></g></svg>')


def o8_icon(size, bg=CARD, ring=INK, t=INK, dot=TOMATO, round_=False, border=True):
    radius = "50%" if round_ else f"{round(size * 0.24)}px"
    bd = f"box-shadow: 0 0 0 1.5px {INK};" if border else ""
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true" '
            f'style="border-radius: {radius}; overflow: hidden; display: block; {bd}">'
            f'<rect width="108" height="108" fill="{bg}"/><g transform="rotate(-8 54 54)">'
            f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{ring}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="{C - GAP:.1f} {GAP}" transform="rotate({ROT:.1f} 54 54)"/>'
            f'<text x="54" y="67" text-anchor="middle" font-family="Young Serif, serif" font-size="36" fill="{t}">{LETTER}</text>'
            f'<circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{dot}"/></g></svg>')


ICON = {
    "home": '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    "search": '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "list": '<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    "bell": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    "back": '<path d="M15 5l-7 7 7 7"/>',
    "close": '<path d="M6 6l12 12M18 6L6 18"/>',
    "bookmark": '<path d="M6 3h12v18l-6-4-6 4z"/>',
    "heart": '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    "chat": '<path d="M4 5h16v11H9l-5 4z"/>',
    "camera": '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    "star": '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
}


def ic(name, size=22, color=INK, sw=2, fill="none"):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="{fill}" stroke="{color}" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{ICON[name]}</svg>')


def tabbar(active="home"):
    items = [("home", "Accueil"), ("search", "Rechercher"), ("plus", "Créer"), ("list", "Courses"), ("user", "Profil")]
    out = '<div class="tabs">'
    for key, label in items:
        if key == "plus":
            out += f'<button class="tab plus" aria-label="{label}">{ic("plus", 22, CARD, 2.4)}</button>'
        else:
            col = TOMATO if key == active else INK
            out += f'<button class="tab" aria-label="{label}">{ic(key, 24, col)}</button>'
    return out + "</div>"


def photo(h, plate=96, tint=MIE, food="#D98A3D"):
    inner = round(plate * 0.62)
    return (f'<div aria-hidden="true" style="height: {h}px; background: {tint}; display: flex; align-items: center; justify-content: center">'
            f'<div style="width: {plate}px; height: {plate}px; border-radius: 50%; background: {PAPER}; display: flex; align-items: center; justify-content: center">'
            f'<div style="width: {inner}px; height: {inner}px; border-radius: 50%; background: {food}"></div></div></div>')


def taped(h, rot=-1.5, plate=96, tint=MIE, food="#D98A3D", tape_left="40%"):
    return (f'<div style="position: relative; margin-top: 8px">'
            f'<div aria-hidden="true" class="tape" style="left: {tape_left}"></div>'
            f'<div class="polar" style="transform: rotate({rot}deg)">{photo(h, plate, tint, food)}</div></div>')


HEAD = """<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Young+Serif&amp;family=Work+Sans:wght@400;500;600&amp;family=Caveat:wght@500;700&amp;display=swap" rel="stylesheet">
<style>
body{{margin:0}}
a{{color:#C23A22}}a:hover{{color:#8F2A18}}
h1,h2,h3,p{{margin:0}}
button{{font:inherit;cursor:pointer}}
.ys{{font-family:'Young Serif',serif;font-weight:400;line-height:1.15}}
.cv{{font-family:Caveat,cursive;color:#C23A22;line-height:1.1}}
.grid{{background-color:#F6F2E9;background-image:linear-gradient(#DCE2EC 1px,transparent 1px),linear-gradient(90deg,#DCE2EC 1px,transparent 1px);background-size:16px 16px}}
.ph{{width:340px;height:720px;box-sizing:border-box;border-radius:44px;border:10px solid #1E2A47;overflow:hidden;display:flex;flex-direction:column;position:relative}}
.card{{background:#FFFDF8;border:1.5px solid #1E2A47;box-shadow:2px 3px 0 #1E2A47;border-radius:6px}}
.tape{{position:absolute;top:-10px;width:78px;height:22px;background:#E6D9BF;opacity:.92;transform:rotate(-4deg);z-index:1}}
.polar{{border:6px solid #FFFFFF;box-shadow:0 1px 0 rgba(30,42,71,.25)}}
.chip{{font-size:12px;padding:5px 10px;border:1.5px solid #1E2A47;border-radius:99px;background:#FFFDF8;white-space:nowrap}}
.chip.on{{background:#1E2A47;color:#F3EEE4}}
.btn{{height:50px;border:1.5px solid #1E2A47;border-radius:6px;background:#C23A22;color:#FFFFFF;font-size:15px;font-weight:600;box-shadow:2px 3px 0 #1E2A47}}
.btn2{{height:50px;border:1.5px solid #1E2A47;border-radius:6px;background:#FFFDF8;color:#1E2A47;font-size:15px;font-weight:600}}
.tabs{{display:flex;justify-content:space-around;align-items:center;padding:10px 8px 16px;border-top:1.5px solid #1E2A47;background:#FFFDF8;margin-top:auto}}
.tab{{background:none;border:0;width:44px;height:44px;display:flex;align-items:center;justify-content:center}}
.tab.plus{{background:#1E2A47;border-radius:22px}}
.iconbtn{{width:44px;height:44px;border:1.5px solid #1E2A47;border-radius:22px;background:#FFFDF8;display:flex;align-items:center;justify-content:center;flex-shrink:0}}
.lbl{{font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}}
</style>
</helmet>
"""

TAIL = """</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
"""

# ---------- Texture C : le carnet en détail
MIE_DARK = "#CDB98F"
SECTIONS = [("Découvrir", TOMATO), ("Recettes", BASIL), ("Courses", MIE_DARK), ("Carnet", INK)]
HOLES = "radial-gradient(circle at 7px 50%, #D9D1C1 3.2px, transparent 3.8px)"
MARGIN = "linear-gradient(90deg, transparent 15px, rgba(194,58,34,.35) 15px, rgba(194,58,34,.35) 16.5px, transparent 16.5px)"
STAIN = "radial-gradient(circle at 78% 66%, transparent 33px, rgba(150,100,50,.16) 34px, rgba(150,100,50,.24) 36px, rgba(150,100,50,.08) 39px, transparent 41px)"


def carnet_bg(stain=False, base="#F6F2E9", line=GRIDLINE, holes=True):
    layers, sizes = [], []
    if stain:
        layers.append(STAIN); sizes.append("100% 100%")
    if holes:
        layers.append(HOLES); sizes.append("100% 44px")
    layers += [MARGIN, f"linear-gradient({line} 1px, transparent 1px)", f"linear-gradient(90deg, {line} 1px, transparent 1px)"]
    sizes += ["100% 100%", "16px 16px", "16px 16px"]
    return f"background-color: {base}; background-image: {', '.join(layers)}; background-size: {', '.join(sizes)};"


def intercalaires(active, top=150, step=58):
    out = ""
    for i, (_, col) in enumerate(SECTIONS):
        w = 9 if i == active else 5
        out += (f'<span aria-hidden="true" style="position: absolute; right: 0; top: {top + i * step}px; width: {w}px; height: 46px; '
                f'background: {col}; border-radius: 3px 0 0 3px; z-index: 3"></span>')
    return out
