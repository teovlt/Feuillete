import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from common import *
import gen_ecrans as E

WHICH, OUT = sys.argv[1], sys.argv[2]
av, cb, stamp, status, pill = E.av, E.cb, E.stamp, E.status, E.pill
INK2, CORAL = "#5A6480", "#E8735C"
NIGHT, NIGHT_CARD, NIGHT_LINE, NIGHT_TEXT = "#161E33", "#1F2944", "#26304A", "#F3EEE4"
SAGE, SAGE_FOOD = E.SAGE, E.SAGE_FOOD

ICON.update({
    "leaf": '<path d="M5 19c0-8 6-14 15-14 0 9-6 15-14 15"/><path d="M5 19l8-8"/>',
    "flame": '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4 1-3 0-6 0-8z"/>',
    "users": '<circle cx="9" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M15 15c2.7 0 4.6 1.6 5.5 4.5"/>',
    "share": '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6"/>',
    "trash": '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    "wifioff": '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 5-2.7M14 9.8a10 10 0 0 1 5 2.7M12 20h.01"/>',
    "flag": '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    "edit": '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    "basket": '<path d="M3 9h18l-2 11H5z"/><path d="M8 9l4-6 4 6"/>',
    "check": '<path d="M5 12l5 5 9-10"/>',
    "moon": '<path d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>',
    "link": '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
    "copy": '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>',
    "pause": '<path d="M9 5v14M15 5v14"/>',
    "mic": '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    "snow": '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
    "calendar": '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
})

EXTRA = """<style>
.sec{display:flex;flex-direction:column;gap:14px;min-width:0}
.h2{font-family:'Young Serif',serif;font-size:26px;line-height:1.1}
.h3{font-family:'Young Serif',serif;font-size:18px;line-height:1.2}
.cap{font-size:12px;line-height:1.4;color:#5A6480}
.box{background:#FFFDF8;border:1.5px solid #1E2A47;border-radius:10px;padding:20px;display:flex;flex-direction:column;gap:16px;min-width:0}
.row{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.col{display:flex;flex-direction:column;gap:8px;min-width:0}
.input{background:#FFFDF8;border:1.5px solid #1E2A47;border-radius:6px;padding:11px 12px;font-size:14px;display:flex;align-items:center;gap:8px}
.toast{border-radius:8px;padding:12px 14px;display:flex;align-items:center;gap:12px;font-size:14px;line-height:1.35}
table.tk{border-collapse:collapse;width:100%;font-size:12px}
table.tk td,table.tk th{padding:6px 6px;border-bottom:1.5px dashed #DCE2EC;text-align:left;vertical-align:middle}
table.tk th{font-weight:600;font-size:11px;letter-spacing:.08em;text-transform:uppercase}
.sw{width:30px;height:22px;border-radius:4px;border:1.5px solid #1E2A47;display:inline-block;vertical-align:middle}
</style>
"""


def page(title, kicker, sub, inner, W, H):
    head = HEAD.format(title=f"{NAME}, {title}").replace("</helmet>", EXTRA + "</helmet>")
    return head + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 60px 64px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 40px">
  <div style="display: flex; flex-direction: column; gap: 8px"><div class="lbl">{kicker}</div><h1 class="ys" style="font-size: 46px; line-height: 1.05">{title}</h1><p style="font-size: 15px; max-width: 900px; line-height: 1.5">{sub}</p></div>
{inner}
</div>
''' + TAIL.format(w=W, h=H)


def sec(title, inner, note=""):
    n = f'<p class="cap" style="font-size: 13px">{note}</p>' if note else ""
    return f'<div class="sec"><h2 class="h2">{title}</h2>{n}{inner}</div>'


def labeled(el, label, w=None):
    ws = f"width: {w}px;" if w else ""
    return f'<div class="col" style="align-items: center; {ws}">{el}<span class="cap" style="text-align: center">{label}</span></div>'


def ring_p(p, size, col=INK, t=False, dot=False, extra=""):
    L = C * p
    s = (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"{extra}><g transform="rotate(-8 54 54)">'
         f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{GRIDLINE}" stroke-width="6"/>'
         f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{col}" stroke-width="6" stroke-linecap="round" '
         f'stroke-dasharray="{L:.1f} {C:.1f}" transform="rotate({ROT:.1f} 54 54)"/>')
    if t:
        s += f'<text x="54" y="67" text-anchor="middle" font-family="Young Serif, serif" font-size="36" fill="{col}">{LETTER}</text>'
    if dot:
        s += f'<circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{TOMATO}"/>'
    return s + "</g></svg>"


def story_ring(size, col=TOMATO):
    r, c = 30, 2 * 3.14159 * 30
    gap = 12
    import math as _m
    a = _m.radians(-45)
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 66 66" aria-hidden="true" style="position: absolute; inset: 0">'
            f'<circle cx="33" cy="33" r="{r}" fill="none" stroke="{col}" stroke-width="3" stroke-linecap="round" '
            f'stroke-dasharray="{c - gap:.1f} {gap}" transform="rotate({-45 + 360 * (gap / 2) / c:.1f} 33 33)"/>'
            f'<circle cx="{33 + r * _m.cos(a):.1f}" cy="{33 + r * _m.sin(a):.1f}" r="3.2" fill="{col}"/></svg>')


def loader(size, phase):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"><g transform="rotate({phase} 54 54)">'
            f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="{C - GAP:.1f} {GAP}" transform="rotate({ROT:.1f} 54 54)"/>'
            f'<circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{TOMATO}"/></g></svg>')


def badge(size, col, inner, locked=False):
    if locked:
        ring = f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="#B9B2A3" stroke-width="3" stroke-dasharray="4 6"/>'
        outer = f'<circle cx="54" cy="54" r="40" fill="none" stroke="#D5CEC0" stroke-width="1.5"/>'
        col = "#B9B2A3"
    else:
        ring = (f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{col}" stroke-width="6" stroke-linecap="round" '
                f'stroke-dasharray="{C - GAP:.1f} {GAP}" transform="rotate({ROT:.1f} 54 54)"/>'
                f'<circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{col}"/>')
        outer = f'<circle cx="54" cy="54" r="40" fill="none" stroke="{col}" stroke-width="1.5" stroke-dasharray="2 3"/>'
    if inner.startswith("icon:"):
        name = inner[5:]
        content = (f'<g transform="translate(54 54) scale(1.55) translate(-12 -12)" fill="none" stroke="{col}" stroke-width="2.2" '
                   f'stroke-linecap="round" stroke-linejoin="round">{ICON[name]}</g>')
    else:
        fs = 30 if len(inner) <= 2 else 22
        content = f'<text x="54" y="{54 + fs * 0.36:.0f}" text-anchor="middle" font-family="Young Serif, serif" font-size="{fs}" fill="{col}">{inner}</text>'
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"><g transform="rotate(-8 54 54)">'
            f'{outer}{ring}{content}</g></svg>')


def heirloom(size):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"><defs><path id="arc" d="M54 54m-36 0a36 36 0 1 1 72 0a36 36 0 1 1 -72 0"/></defs>'
            f'<g transform="rotate(-8 54 54)"><circle cx="54" cy="54" r="46" fill="none" stroke="{TOMATO}" stroke-width="3"/>'
            f'<circle cx="54" cy="54" r="27" fill="none" stroke="{TOMATO}" stroke-width="1.5"/>'
            f'<text font-family="Work Sans, sans-serif" font-size="10.5" font-weight="600" letter-spacing="2.4" fill="{TOMATO}">'
            f'<textPath href="#arc">RECETTE DE FAMILLE · DEPUIS 1962 ·</textPath></text>'
            f'<g transform="translate(54 54) scale(1.25) translate(-12 -12)" fill="{TOMATO}" stroke="none">{ICON["heart"]}</g></g></svg>')


def toast(bg, fg, icon, text, action="", border=""):
    a = f'<span style="margin-left: auto; font-weight: 600; font-size: 13px; color: {CORAL if bg == INK else TOMATO}; letter-spacing: .04em; text-transform: uppercase">{action}</span>' if action else ""
    b = f"border: 1.5px solid {border};" if border else ""
    sh = "box-shadow: 2px 3px 0 #1E2A47;" if bg != INK else ""
    return f'<div class="toast" style="background: {bg}; color: {fg}; {b} {sh}">{icon}<span>{text}</span>{a}</div>'


S = 0.72
PW, PH = round(340 * S), round(720 * S)


def mini(content, bg_style, label="", overlay=""):
    lab = f'<div class="cap" style="font-size: 12px; color: {INK}">{label}</div>' if label else ""
    return (f'<div style="display: flex; flex-direction: column; gap: 10px; width: {PW}px; flex-shrink: 0">'
            f'<div style="width: {PW}px; height: {PH}px; overflow: hidden">'
            f'<div class="ph" style="{bg_style} transform: scale({S}); transform-origin: 0 0">{overlay}{content}</div></div>{lab}</div>')


# =====================================================================
def fondations():
    W = 1600
    # couleurs
    rows = [
        ("papier", PAPER, NIGHT, "fond des écrans"), ("carte", CARD, NIGHT_CARD, "cartes, champs, barres"),
        ("encre", INK, NIGHT_TEXT, "texte, contours, ombres"), ("encre-douce", INK2, "#A9B1C7", "texte secondaire"),
        ("tomate", TOMATO, CORAL, "action, tampon, accent"), ("basilic", BASIL, "#7FB08A", "succès, végé, de saison"),
        ("mie", MIE, "#3A3426", "photos, scotch"), ("mie-foncée", MIE_DARK, "#8C7B57", "intercalaire Courses"),
        ("quadrillage", GRIDLINE, NIGHT_LINE, "texture du carnet"),
    ]
    tr = "".join(f'<tr><td><code style="font-size: 12px">{n}</code></td><td><span class="sw" style="background: {l}"></span> {l}</td>'
                 f'<td><span class="sw" style="background: {d}"></span> {d}</td><td>{u}</td></tr>' for n, l, d, u in rows)
    colors = sec("Couleurs · jour et nuit", f'''<div class="box"><table class="tk"><tr><th>Jeton</th><th>Jour</th><th>Nuit</th><th>Usage</th></tr>{tr}</table>
      <div class="cap">Contrastes : tomate sur papier 5,4 ; texte blanc sur tomate 5,4 ; corail sur nuit 6,1. Tout passe le niveau AA.</div></div>''')

    # typo
    ty = [("Affiche", "font-family: 'Young Serif', serif; font-size: 34px; line-height: 38px", "On mange quoi ?", "Young Serif 34/38"),
          ("Titre d'écran", "font-family: 'Young Serif', serif; font-size: 26px; line-height: 30px", "Mes courses", "Young Serif 26/30"),
          ("Titre de carte", "font-family: 'Young Serif', serif; font-size: 19px; line-height: 23px", "Gratin de Mamie", "Young Serif 19/23"),
          ("Sous-titre", "font-size: 16px; font-weight: 600; line-height: 22px", "Ingrédients pour 4", "Work Sans 600 16/22"),
          ("Corps", "font-size: 15px; line-height: 22px", "Fais fondre les poireaux.", "Work Sans 15/22"),
          ("Corps petit", "font-size: 13px; line-height: 18px", "par Léa · 128 l'ont fait", "Work Sans 13/18"),
          ("Étiquette", "font-size: 12px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase", "Crèmerie", "Work Sans 600 12, capitales"),
          ("Légende", "font-size: 11px; line-height: 14px", "il y a 2 h", "Work Sans 11/14"),
          ("Note", f"font-family: Caveat, cursive; font-size: 22px; line-height: 24px; color: {TOMATO}", "Mamie en met plus !", "Caveat 600 22/24")]
    trs = "".join(f'<div style="display: grid; grid-template-columns: 120px 1fr 170px; gap: 12px; align-items: baseline; padding: 6px 0; border-bottom: 1.5px dashed {GRIDLINE}">'
                  f'<span class="cap">{a}</span><span style="{b}">{c}</span><span class="cap">{d}</span></div>' for a, b, c, d in ty)
    typo = sec("Typographie", f'<div class="box" style="gap: 0">{trs}</div>')

    # texture
    ann = lambda top, left, txt: (f'<div style="position: absolute; top: {top}px; left: {left}px; font-family: Caveat, cursive; font-size: 19px; color: {TOMATO}; '
                                  f'line-height: 1.05; white-space: nowrap">{txt}</div>')
    texture = sec("Texture C · le carnet en détail", f'''<div style="display: flex; gap: 24px; align-items: flex-start">
      <div style="position: relative; width: 300px; height: 380px; border: 1.5px solid {INK}; border-radius: 10px; overflow: hidden; flex-shrink: 0; {carnet_bg(stain=True)}">
        {intercalaires(1, top=40, step=56)}
        <div class="card" style="position: absolute; left: 34px; top: 40px; width: 150px; padding: 10px"><div class="h3" style="font-size: 15px">Une carte</div><div class="cap">posée sur le carnet</div></div>
      </div>
      <div class="col" style="gap: 12px; font-size: 13px; line-height: 1.45">
        <div><strong>Quadrillage</strong> · carreaux de 16 px, trait 1 px quadrillage.</div>
        <div><strong>Trous de reliure</strong> · ronds de 7 px tous les 44 px, à 7 px du bord gauche.</div>
        <div><strong>Marge</strong> · trait tomate à 35 %, à 15 px du bord ; le contenu commence à 18 px.</div>
        <div><strong>Intercalaires</strong> · onglets au bord droit, un par section ; l'actif est plus large (9 px contre 5).</div>
        <div style="display: flex; gap: 10px; flex-wrap: wrap">{"".join(f'<span class="chip" style="display: inline-flex; gap: 6px; align-items: center"><span style="width: 10px; height: 10px; border-radius: 2px; background: {c}"></span>{n}</span>' for n, c in SECTIONS)}</div>
        <div><strong>Tache de café</strong> · sur une recette que tu as faite 5 fois ou plus. Jamais sous du texte important.</div>
        <div><strong>Nuit</strong> · même dessin, quadrillage {NIGHT_LINE} sur {NIGHT}, trous et marge atténués.</div>
      </div></div>''')

    # espacements etc
    sp = "".join(labeled(f'<div style="width: {v}px; height: {v}px; background: {TOMATO}; border-radius: 2px"></div>', f"{v}") for v in [4, 8, 12, 16, 20, 24, 32, 48])
    rad = "".join(labeled(f'<div style="width: 64px; height: 48px; border: 1.5px solid {INK}; background: {CARD}; border-radius: {r}px"></div>', f"{r}{' px' if r < 99 else ''} · {u}") for r, u in [(4, "photo"), (6, "carte, bouton"), (12, "feuille"), (99, "pastille")])
    ombres = (labeled(f'<div class="card" style="width: 90px; height: 52px"></div>', "ombre tampon · 2 3 0 encre")
              + labeled(f'<div class="card" style="width: 90px; height: 52px; box-shadow: none; transform: translate(2px, 3px)"></div>', "appuyé · l'ombre disparaît")
              + labeled(f'<div style="width: 90px; height: 52px; border: 1.5px solid {INK}; border-radius: 6px; background: {CARD}"></div>', "à plat · champs")
              + labeled(f'<div style="width: 90px; height: 52px; border: 1.5px dashed {INK}; border-radius: 6px"></div>', "pointillé · zone à remplir"))
    metrics = sec("Espacements, rayons, ombres", f'''<div class="box">
      <div class="lbl" style="font-size: 11px">Espacements (base 4)</div><div class="row" style="align-items: flex-end; gap: 18px">{sp}</div>
      <div class="lbl" style="font-size: 11px">Rayons</div><div class="row" style="gap: 18px">{rad}</div>
      <div class="lbl" style="font-size: 11px">Relief</div><div class="row" style="gap: 18px; align-items: flex-start">{ombres}</div>
      <div class="cap">Bordure 1,5 px encre partout. Zone tactile minimale 44 × 44.</div></div>''')

    icons = "".join(labeled(f'<div style="width: 48px; height: 48px; border: 1.5px dashed {GRIDLINE}; border-radius: 6px; display: flex; align-items: center; justify-content: center">{ic(k, 24)}</div>', k, 60)
                    for k in ["home", "search", "plus", "list", "user", "bell", "bookmark", "heart", "chat", "camera", "clock", "star", "leaf", "flame", "basket", "share", "edit", "trash", "flag", "calendar", "mic", "users", "wifioff", "moon"])
    iconog = sec("Icônes", f'<div class="box"><div class="row" style="gap: 10px">{icons}</div><div class="cap">Grille 24, trait 2 px, bouts et angles arrondis, comme le tampon au trait. Actif = tomate ; jamais d\'icône pleine sauf cœur et étoile actifs.</div></div>')

    motion = sec("Mouvement", f'''<div class="box" style="gap: 10px; font-size: 13px; line-height: 1.45">
      <div style="display: grid; grid-template-columns: 150px 1fr; gap: 8px 14px">
        <strong>Rapide · 120 ms</strong><span>appui, cases, interrupteurs</span>
        <strong>Normal · 200 ms</strong><span>feuilles, toasts, onglets</span>
        <strong>Lent · 320 ms</strong><span>coup de tampon, changement de section</span>
        <strong>Coup de tampon</strong><span>agrandi ×1,4 et penché à −14°, il retombe à ×1 et −8° avec un léger rebond, des gouttes d'encre et une vibration courte</span>
        <strong>Page tournée</strong><span>entre deux sections, la page glisse avec 2° de rotation, comme une page de carnet</span>
        <strong>Réduire les animations</strong><span>tout devient un simple fondu si le téléphone le demande</span>
      </div></div>''')

    inner = f'''<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: start">{colors}{typo}</div>
<div style="display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 40px; align-items: start">{texture}{metrics}</div>
<div style="display: grid; grid-template-columns: 1.1fr 0.9fr; gap: 40px; align-items: start">{iconog}{motion}</div>'''
    return page("Fondations", "Design system · 1", "Les jetons de base : couleurs jour et nuit, typographie, texture du carnet, espacements, relief, icônes et mouvement. Tout le reste en découle.", inner, W, 1780)


# =====================================================================
def composants():
    W = 1600
    spinner = loader(20, 0).replace(INK, "#FFFFFF").replace(TOMATO, "#FFFFFF")

    def b(cls, text, extra="", w=150):
        return f'<button class="{cls}" style="width: {w}px; {extra}">{text}</button>'
    states = ["Défaut", "Appuyé", "Désactivé", "Chargement"]
    prim = [b("btn", "Tamponner"), b("btn", "Tamponner", "box-shadow: none; transform: translate(2px, 3px); background: #A9301B"),
            b("btn", "Tamponner", f"background: {MIE}; color: #8C8270; border-color: #B9B2A3; box-shadow: none"),
            f'<button class="btn" style="width: 150px; display: flex; align-items: center; justify-content: center; gap: 8px" aria-label="Chargement">{spinner}</button>']
    sec2 = [b("btn2", "Enregistrer"), b("btn2", "Enregistrer", f"background: {MIE}"), b("btn2", "Enregistrer", "opacity: .45"), b("btn2", "Enregistrer…", "")]
    ghost = [b("btn2", "Tout voir", "border-color: transparent; background: none; text-decoration: underline")] * 1
    grid = '<div style="display: grid; grid-template-columns: 110px repeat(4, 160px); gap: 12px 10px; align-items: center">'
    grid += '<span></span>' + "".join(f'<span class="cap">{s}</span>' for s in states)
    grid += '<span class="cap">Principal</span>' + "".join(prim)
    grid += '<span class="cap">Secondaire</span>' + "".join(sec2)
    grid += '</div>'
    others = f'''<div class="row" style="gap: 12px">
      <button class="btn2" style="width: 120px; border-color: transparent; background: none; text-decoration: underline">Tout voir</button>
      <button class="btn2" style="width: 150px; color: {TOMATO}; border-color: {TOMATO}; display: flex; align-items: center; justify-content: center; gap: 6px">{ic("trash", 18, TOMATO)}Supprimer</button>
      <button class="btn" style="width: 110px; height: 40px; font-size: 14px">Petit</button>
      <button class="iconbtn" aria-label="Enregistrer">{ic("bookmark", 20)}</button>
      <button class="iconbtn" aria-label="Partager">{ic("share", 20)}</button>
      <button aria-label="Créer" style="width: 56px; height: 56px; border-radius: 28px; background: {INK}; border: 0; display: flex; align-items: center; justify-content: center; box-shadow: 2px 3px 0 {TOMATO}">{ic("plus", 26, CARD, 2.4)}</button>
      <button aria-label="Tamponner" style="height: 44px; padding: 0 14px 0 8px; border-radius: 22px; border: 1.5px solid {TOMATO}; background: {CARD}; color: {TOMATO}; display: flex; align-items: center; gap: 6px; font-weight: 600">{stamp(30)}128</button>
    </div>'''
    buttons = sec("Boutons", f'<div class="box">{grid}{others}<div class="cap">Bouton principal : un seul par écran. Appuyé : l\'ombre disparaît et le bouton s\'enfonce de 2 × 3 px, comme un tampon.</div></div>')

    fields = f'''<div class="box"><div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px">
      <div class="col"><span class="lbl" style="font-size: 11px">Titre</span><div class="input">Tarte aux pommes</div><span class="cap">par défaut</span></div>
      <div class="col"><span class="lbl" style="font-size: 11px">Titre</span><div class="input" style="border: 2px solid {TOMATO}; box-shadow: 0 0 0 3px rgba(194,58,34,.15)">Tarte aux pom<span style="width: 1.5px; height: 18px; background: {INK}"></span></div><span class="cap">en cours de saisie</span></div>
      <div class="col"><span class="lbl" style="font-size: 11px">Temps</span><div class="input" style="border-color: {TOMATO}">90 heures</div><span style="font-size: 12px; color: {TOMATO}; font-weight: 600">C'est long, tu voulais dire 90 minutes ?</span></div>
      <div class="col"><span class="lbl" style="font-size: 11px">Portions</span><div class="input" style="justify-content: space-between; padding: 4px 6px"><button class="iconbtn" style="width: 36px; height: 36px" aria-label="Moins">−</button><strong>6</strong><button class="iconbtn" style="width: 36px; height: 36px" aria-label="Plus">+</button></div><span class="cap">compteur</span></div>
      <div class="col" style="grid-column: span 2"><div class="input">{ic("search", 18)}<span style="color: {INK2}">Une recette, un ingrédient, un ami…</span><span style="margin-left: auto">{ic("mic", 18)}</span></div><span class="cap">recherche avec dictée</span></div>
      <div class="col" style="grid-column: span 2"><span class="lbl" style="font-size: 11px">Ton astuce</span><div class="input" style="min-height: 64px; align-items: flex-start; font-family: Caveat, cursive; font-size: 21px; color: {INK2}">une note dans la marge…</div><span class="cap">zone de note, en écriture manuscrite</span></div>
    </div></div>'''
    inputs = sec("Champs", fields)

    sw_on = f'<span role="switch" aria-checked="true" style="width: 46px; height: 28px; border-radius: 14px; background: {BASIL}; border: 1.5px solid {INK}; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: flex-end; padding: 2px"><span style="width: 20px; height: 20px; border-radius: 50%; background: {CARD}; border: 1.5px solid {INK}"></span></span>'
    sw_off = f'<span role="switch" aria-checked="false" style="width: 46px; height: 28px; border-radius: 14px; background: {MIE}; border: 1.5px solid {INK}; box-sizing: border-box; display: inline-flex; align-items: center; padding: 2px"><span style="width: 20px; height: 20px; border-radius: 50%; background: {CARD}; border: 1.5px solid {INK}"></span></span>'
    radio = lambda on: f'<span style="width: 20px; height: 20px; border-radius: 50%; border: 1.5px solid {INK}; background: {CARD}; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center">{f"<span style=\'width: 10px; height: 10px; border-radius: 50%; background: {TOMATO}\'></span>" if on else ""}</span>'
    indet = f'<span style="width: 20px; height: 20px; border-radius: 4px; background: {TOMATO}; border: 1.5px solid {INK}; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center"><span style="width: 10px; height: 2.5px; background: #FFFFFF; border-radius: 2px"></span></span>'
    seg = f'''<div style="display: flex; border: 1.5px solid {INK}; border-radius: 99px; overflow: hidden; font-size: 13px; font-weight: 600; width: 320px">
      <span style="flex: 1; text-align: center; padding: 8px; background: {INK}; color: {PAPER}">Mes amis</span><span style="flex: 1; text-align: center; padding: 8px; background: {CARD}">Pour toi</span><span style="flex: 1; text-align: center; padding: 8px; background: {CARD}; border-left: 1.5px solid {INK}">Saison</span></div>'''
    rm = lambda t: f'<span class="chip" style="display: inline-flex; align-items: center; gap: 5px">{t}<span aria-hidden="true">×</span></span>'
    selectors = sec("Sélecteurs", f'''<div class="box">
      <div class="row"><span class="chip">Végé</span><span class="chip on">Rapide</span>{pill("30 min", "clock")}<span class="chip" style="display: inline-flex; gap: 4px; align-items: center; border-color: {BASIL}; color: {BASIL}">{ic("leaf", 14, BASIL)}De saison</span>{rm("Poireaux")}<span class="chip" style="opacity: .45">Indisponible</span></div>
      {seg}
      <div class="row" style="gap: 22px">{labeled(cb(False), "vide")}{labeled(cb(True), "cochée")}{labeled(indet, "en partie")}{labeled(radio(False), "radio")}{labeled(radio(True), "radio active")}{labeled(sw_off, "désactivé")}{labeled(sw_on, "activé")}</div>
      <div class="col"><div style="display: flex; justify-content: space-between; font-size: 13px"><span>Temps max</span><strong>45 min</strong></div>
        <div style="position: relative; height: 24px"><div style="position: absolute; top: 10px; left: 0; right: 0; height: 4px; border-radius: 2px; background: {MIE}"></div><div style="position: absolute; top: 10px; left: 0; width: 45%; height: 4px; border-radius: 2px; background: {TOMATO}"></div><div style="position: absolute; top: 1px; left: calc(45% - 11px); width: 22px; height: 22px; border-radius: 50%; background: {CARD}; border: 1.5px solid {INK}; box-shadow: 1px 2px 0 {INK}"></div></div></div>
    </div>''')

    big = f'''<div class="card" style="width: 300px; overflow: hidden; position: relative">{photo(170, 110)}
      <div style="position: absolute; right: 10px; top: 128px">{stamp(70, ' style="display: block"')}</div>
      <div style="padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 6px; border-top: 1.5px solid {INK}">
        <div class="lbl" style="font-size: 10px; color: {BASIL}">De saison</div>
        <div class="h3" style="font-size: 19px">Le gratin de poireaux de Mamie</div>
        <div style="display: flex; align-items: center; gap: 6px; font-size: 12px">{av("LM", 22)}Léa M. · {ic("clock", 13)} 45 min · ★ 4,8</div>
      </div></div>'''
    horiz = E.result("Quiche poireaux-lardons", "Tu as tout", True).replace('class="card" style="', 'class="card" style="width: 300px; box-sizing: border-box; ', 1)
    horiz2 = E.result("Flammekueche", "Il manque : pâte à pain", False, "#EAD3C4", "#C9704A").replace('class="card" style="', 'class="card" style="width: 300px; box-sizing: border-box; ', 1)
    minis = f'<div style="display: flex; gap: 12px; width: 300px">{E.mini_card("Velouté de potimarron", "30 min")}{E.mini_card("Poireaux vinaigrette", "20 min", SAGE, SAGE_FOOD)}</div>'
    heir = f'''<div class="card" style="width: 300px; padding: 14px; display: flex; gap: 12px; align-items: center">{heirloom(84)}
      <div class="col" style="gap: 4px"><div class="h3" style="font-size: 16px">Recette de famille</div><div class="cap">sceau réservé aux recettes transmises, avec l'année d'origine</div></div></div>'''
    skeleton = f'''<div class="card" style="width: 300px; padding: 10px; display: flex; gap: 10px; align-items: center; box-shadow: none">
      <div style="width: 62px; height: 62px; border-radius: 4px; background: {MIE}"></div>
      <div class="col" style="flex: 1; gap: 8px"><div style="height: 12px; width: 80%; border-radius: 3px; background: {MIE}"></div><div style="height: 10px; width: 45%; border-radius: 3px; background: #EFE6D3"></div></div></div>'''
    cards = sec("Cartes recette", f'''<div style="display: flex; gap: 24px; align-items: flex-start">
      {labeled(big, "grande · accueil, recherche")}
      <div class="col" style="gap: 14px">{labeled(horiz, "ligne · résultats du frigo")}{horiz2}{labeled(minis, "mini · carrousels")}{labeled(skeleton, "chargement")}</div>
      <div class="col" style="gap: 14px">{labeled(E.post("HB", SAGE, "Hugo", "a fait <strong>le gratin de Mamie</strong>", "il y a 2 h", "Je le refais dimanche", 24, 3, MIE, "#D98A3D", -1.5).replace('class="card" style="', 'class="card" style="width: 300px; box-sizing: border-box; ', 1), "fil · amis")}{heir}</div>
    </div>''')

    topbar1 = f'''<div style="width: 340px; display: flex; align-items: center; justify-content: space-between; padding: 8px 14px; border: 1.5px dashed {GRIDLINE}; border-radius: 6px">
      {o8(44)}<div style="position: relative"><button class="iconbtn" aria-label="Notifications, 3 nouvelles">{ic("bell", 20)}</button>
      <span style="position: absolute; top: -4px; right: -4px; min-width: 20px; height: 20px; border-radius: 10px; background: {TOMATO}; color: #FFFFFF; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center; border: 1.5px solid {PAPER}">3</span></div></div>'''
    topbar2 = f'<div style="width: 340px; padding: 8px 14px; border: 1.5px dashed {GRIDLINE}; border-radius: 6px; box-sizing: border-box">{E.head("Mes courses", right=f"<button class=\'iconbtn\' aria-label=\'Partager\'>{ic(chr(115)+chr(104)+chr(97)+chr(114)+chr(101), 20)}</button>")}</div>'
    tabdot = '<div class="tabs" style="width: 340px; box-sizing: border-box; border: 1.5px solid ' + INK + '; border-radius: 8px; margin: 0">'
    for k, on in [("home", True), ("search", False), ("plus", False), ("list", False), ("user", False)]:
        if k == "plus":
            tabdot += f'<button class="tab plus" aria-label="Créer">{ic("plus", 22, CARD, 2.4)}</button>'
        else:
            dot = f'<span style="position: absolute; bottom: 2px; left: 50%; margin-left: -3px; width: 6px; height: 6px; border-radius: 3px; background: {TOMATO}"></span>' if on else ""
            tabdot += f'<button class="tab" style="position: relative" aria-label="{k}">{ic(k, 24, TOMATO if on else INK)}{dot}</button>'
    tabdot += "</div>"
    under = f'''<div style="width: 340px; display: flex; gap: 18px; font-size: 14px; border-bottom: 1.5px solid {INK}"><span style="padding-bottom: 8px; border-bottom: 3px solid {TOMATO}; font-weight: 600; margin-bottom: -1.5px">Mon carnet</span><span style="padding-bottom: 8px">Tamponnées</span><span style="padding-bottom: 8px">Favoris</span></div>'''
    steps = "".join(f'<span style="flex: 1; height: 5px; border-radius: 3px; background: {TOMATO if i < 3 else MIE}"></span>' for i in range(6))
    nav = sec("Navigation", f'''<div class="box"><div style="display: grid; grid-template-columns: 1fr 1fr; gap: 18px 24px">
      {labeled(topbar1, "barre du haut · tampon seul + cloche avec pastille")}
      {labeled(topbar2, "barre du haut · retour + titre + action")}
      {labeled(tabdot, "barre d'onglets · point tomate sous l'actif, comme le logo")}
      {labeled(under, "onglets soulignés")}
      {labeled(f'<div style="width: 340px; display: flex; gap: 4px">{steps}</div>', "progression des étapes")}
      {labeled(f'<div style="width: 200px; height: 250px; position: relative; border: 1.5px solid {INK}; border-radius: 8px; overflow: hidden; {carnet_bg()}">' + intercalaires(1, top=12, step=58) + "</div>", "intercalaires au bord droit, Recettes active")}
    </div></div>''')

    avatars = "".join([
        labeled(av("LM", 56), "56"), labeled(av("LM", 40), "40"), labeled(av("LM", 28), "28"),
        labeled(f'<div style="position: relative; width: 66px; height: 66px">{story_ring(66)}'
                f'<div style="position: absolute; inset: 11px">{av("HB", 44, SAGE)}</div></div>', "a cuisiné aujourd'hui"),
        labeled(f'<div style="position: relative">{av("CL", 48, "#EAD3C4")}<div style="position: absolute; right: -6px; bottom: -6px; background: {PAPER}; border-radius: 50%">{stamp(26)}</div></div>', "cuisinier certifié"),
        labeled('<div style="display: flex">' + "".join(f'<div style="margin-left: {-10 if i else 0}px">{av(t, 32, c)}</div>' for i, (t, c) in enumerate([("HB", SAGE), ("CL", "#EAD3C4"), ("MT", MIE)])) + f'<div style="margin-left: -10px">{av("+9", 32, CARD)}</div></div>', "groupe"),
    ])
    tags = f'''<div class="row">
      <span style="font-size: 11px; font-weight: 600; color: #FFFFFF; background: {BASIL}; border-radius: 99px; padding: 3px 9px">Tu as tout</span>
      <span style="font-size: 11px; font-weight: 600; color: {TOMATO}; border: 1.5px solid {TOMATO}; border-radius: 99px; padding: 2px 8px">Il manque 1</span>
      <span style="font-size: 11px; font-weight: 600; color: {CARD}; background: {INK}; border-radius: 4px; padding: 3px 8px; letter-spacing: .08em">NOUVEAU</span>
      <span style="font-size: 11px; font-weight: 600; background: {MIE}; border-radius: 4px; padding: 3px 8px">Végé</span>
      <span style="width: 10px; height: 10px; border-radius: 5px; background: {TOMATO}"></span><span class="cap">non lu</span>
      <span role="img" aria-label="4 étoiles sur 5" style="display: flex; gap: 2px">{ic("star", 18, TOMATO, 2, TOMATO) * 4}{ic("star", 18, INK, 2)}</span>
    </div>'''
    listitems = f'''<div class="card" style="padding: 4px 14px; box-shadow: none">
      <div style="display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1.5px dashed {GRIDLINE}">{ic("bell", 20)}<span style="flex: 1; font-size: 14px">Notifications</span>{sw_on}</div>
      <div style="display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1.5px dashed {GRIDLINE}">{ic("moon", 20)}<span style="flex: 1; font-size: 14px">Carnet de nuit</span><span class="cap">Auto</span></div>
      <div style="display: flex; align-items: center; gap: 12px; padding: 10px 0">{ic("trash", 20, TOMATO)}<span style="flex: 1; font-size: 14px; color: {TOMATO}; font-weight: 600">Supprimer mon compte</span></div></div>'''
    info = sec("Avatars, étiquettes, listes", f'''<div class="box"><div class="row" style="gap: 22px; align-items: flex-end">{avatars}</div>{tags}{listitems}</div>''')

    inner = f'''<div style="display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 40px; align-items: start">{buttons}{inputs}</div>
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: start">{selectors}{info}</div>
{cards}
{nav}'''
    return page("Composants", "Design system · 2", "Tous les morceaux d'interface et leurs états. Ils reposent sur les fondations : bordure 1,5 px encre, ombre tampon, tomate pour l'action.", inner, W, 2430)


# =====================================================================
def tampon():
    W = 1600
    # coup de tampon
    def frame(scale, rot, op, splash=False, label=""):
        drops = ""
        if splash:
            for x, y, r in [(10, 22, 3), (84, 14, 2.4), (90, 72, 3.2), (6, 78, 2), (52, 4, 2)]:
                drops += f'<span style="position: absolute; left: {x}px; top: {y}px; width: {r * 2}px; height: {r * 2}px; border-radius: 50%; background: {TOMATO}; opacity: .8"></span>'
        st = f' style="display: block; transform: scale({scale}) rotate({rot + 8}deg); opacity: {op}"'
        el = f'<div style="position: relative; width: 100px; height: 100px; display: flex; align-items: center; justify-content: center; border: 1.5px dashed {GRIDLINE}; border-radius: 8px">{stamp(70, st)}{drops}</div>'
        return labeled(el, label, 110)
    coup = sec("Le coup de tampon", f'''<div class="box"><div class="row" style="gap: 10px">
      {frame(1.45, -14, .25, label="0 ms · il arrive")}{frame(1.15, -12, .7, label="120 ms")}{frame(0.94, -9, 1, True, label="200 ms · impact, gouttes, vibration")}{frame(1, -8, 1, label="320 ms · posé")}</div>
      <div class="cap">Joué quand on tamponne « Je l'ai fait », quand on publie une recette et quand on débloque un badge. Jamais plus d'une fois par écran.</div></div>''')

    pull = sec("Tirer pour rafraîchir", f'''<div class="box"><div class="row" style="gap: 18px">
      {labeled(ring_p(.2, 70), "on tire")}{labeled(ring_p(.5, 70), "l'anneau se dessine")}{labeled(ring_p(.85, 70, t=True), "le F apparaît")}{labeled(o8(70), "lâché : le point tombe")}</div>
      <div class="cap">L'anneau suit le doigt ; au relâché, le point tomate se pose dans le manque.</div></div>''')

    load = sec("Chargement", f'''<div class="box"><div class="row" style="gap: 18px">
      {labeled(loader(56, 0), "")}{labeled(loader(56, 120), "")}{labeled(loader(56, 240), "")}
      <div class="col" style="flex: 1; min-width: 200px; font-size: 13px; line-height: 1.45">Le manque et le point tournent ensemble, un tour par seconde. Version 20 px blanche dans les boutons.</div></div></div>''')

    toasts = sec("Toasts et messages", f'''<div class="box" style="gap: 12px">
      {toast(INK, PAPER, o8(36, ring=CORAL, t=CORAL, dot=PAPER), "<strong>Recette tamponnée !</strong> Léa est prévenue.")}
      {toast(INK, PAPER, ic("basket", 22, PAPER), "6 ingrédients ajoutés aux courses", "Annuler")}
      {toast(CARD, INK, ic("check", 22, BASIL, 2.6), "Enregistrée dans ton carnet", border=INK)}
      {toast(CARD, INK, ic("wifioff", 22, TOMATO), "Pas de réseau. Tes recettes restent lisibles, on synchronise dès que ça revient.", border=TOMATO)}
      {toast(CARD, INK, badge(44, BASIL, "icon:leaf"), "<strong>Badge débloqué :</strong> 5 recettes de saison", border=INK)}
      <div class="cap">En bas, au-dessus de la barre d'onglets ; 4 s, ou jusqu'à l'action. Les erreurs restent jusqu'à ce qu'on les ferme.</div></div>''')

    like = sec("Le bouton « Tamponner »", f'''<div class="box"><div class="row" style="gap: 18px">
      {labeled(f'<button style="height: 44px; padding: 0 14px 0 6px; border-radius: 22px; border: 1.5px solid {INK}; background: {CARD}; display: flex; align-items: center; gap: 6px; font-weight: 600">{o8(32, ring=INK2, t=INK2, dot=INK2)}128</button>', "pas encore fait")}
      {labeled(f'<button style="height: 44px; padding: 0 14px 0 6px; border-radius: 22px; border: 1.5px solid {TOMATO}; background: {CARD}; color: {TOMATO}; display: flex; align-items: center; gap: 6px; font-weight: 600">{stamp(32)}129</button>', "tamponné")}
      {labeled(f'<button style="height: 44px; padding: 0 16px 0 6px; border-radius: 22px; border: 1.5px solid {INK}; background: {TOMATO}; color: #FFFFFF; display: flex; align-items: center; gap: 6px; font-weight: 600; box-shadow: 2px 3px 0 {INK}">{o8(32, ring="#FFFFFF", t="#FFFFFF", dot=INK)}Je l\'ai fait</button>', "action principale")}
      </div><div class="cap">On ne « like » pas : on tamponne ce qu'on a vraiment cuisiné. Le compteur dit combien de personnes l'ont fait.</div></div>''')

    collection = [("icon:leaf", BASIL, "De saison", "5 recettes de saison"), ("10", TOMATO, "Dix !", "10 recettes faites"),
                  ("1re", INK, "Première", "première recette publiée"), ("icon:flame", TOMATO, "En feu", "7 jours de suite"),
                  ("icon:users", BASIL, "Tablée", "6 amis ont fait ta recette"), ("icon:heart", TOMATO, "Coup de cœur", "100 tampons reçus"),
                  ("icon:snow", INK, "Hiver", "le défi de décembre"), ("50", TOMATO, "Cinquante", "50 recettes faites")]
    bad = ""
    for i, (inner_, col, name, desc) in enumerate(collection):
        locked = i >= 6
        bad += (f'<div class="col" style="align-items: center; width: 116px; gap: 4px">{badge(92, col, inner_, locked)}'
                f'<strong style="font-size: 13px; {"color: #8C8270;" if locked else ""}">{name}</strong><span class="cap" style="text-align: center">{desc}</span></div>')
    badges = sec("Badges de collection", f'<div class="box"><div class="row" style="gap: 14px; align-items: flex-start">{bad}</div><div class="cap">Même dessin que le logo, anneau extérieur en pointillé pour les distinguer. Verrouillé : anneau gris en pointillé. Ils remplissent une page « Mes tampons » du profil.</div></div>')

    def empty(title, note, btn, mark):
        return (f'<div class="card" style="flex: 1; min-width: 0; padding: 22px 18px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; {carnet_bg(holes=False)}">'
                f'{mark}<div class="h3">{title}</div><div class="cv" style="font-size: 20px">{note}</div>{btn}</div>')
    dashed_mark = (f'<svg width="84" height="84" viewBox="0 0 108 108" aria-hidden="true"><g transform="rotate(-8 54 54)"><circle cx="54" cy="54" r="{R}" fill="none" stroke="{INK2}" '
                   f'stroke-width="3" stroke-dasharray="5 6"/><text x="54" y="67" text-anchor="middle" font-family="Young Serif, serif" font-size="36" fill="{INK2}">{LETTER}</text></g></svg>')
    empties = sec("États vides et erreurs", f'''<div style="display: flex; gap: 16px">
      {empty("Ton carnet est vide", "ta première recette t'attend", '<button class="btn" style="width: 180px; height: 44px; font-size: 14px">Ajouter une recette</button>', dashed_mark)}
      {empty("Rien avec « citronnelle »", "essaie un autre mot, ou demande à tes amis", '<button class="btn2" style="width: 180px; height: 44px; font-size: 14px">Effacer la recherche</button>', o8(84, ring=INK2, t=INK2, dot=MIE_DARK))}
      {empty("Hors ligne", "tes recettes enregistrées restent là", '<button class="btn2" style="width: 180px; height: 44px; font-size: 14px">Réessayer</button>', f'<div style="opacity: .5">{loader(84, 0)}</div>')}
    </div>''')

    dots = lambda n, a: '<div style="display: flex; gap: 10px; align-items: center">' + "".join(
        (o8(26) if i == a else f'<span style="width: 10px; height: 10px; border-radius: 50%; border: 1.5px solid {INK}"></span>') for i in range(n)) + "</div>"
    onboard = sec("Petits détails", f'''<div class="box"><div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px">
      {labeled(dots(4, 1), "pagination de l'accueil : le tampon marque la page")}
      {labeled(f'<div style="position: relative; width: 120px; height: 90px">{taped(70, plate=44)}<div style="position: absolute; right: -8px; bottom: -8px">{stamp(44)}</div></div>', "photo tamponnée « fait »")}
      {labeled(f'<div style="display: flex; align-items: center; gap: 8px; font-size: 13px"><span style="font-family: Caveat, cursive; font-size: 22px; color: {TOMATO}">p. 42</span>dans ton carnet</div>', "numéro de page manuscrit dans les fiches")}
    </div></div>''')

    inner = f'''<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: start">{coup}{pull}</div>
<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: start">{toasts}<div class="col" style="gap: 40px">{like}{load}</div></div>
{badges}
<div style="display: grid; grid-template-columns: 1.6fr 1fr; gap: 40px; align-items: start">{empties}{onboard}</div>'''
    return page("Le tampon partout", "Design system · 3", "Le logo n'est pas qu'un logo : c'est le geste de l'app. On tamponne ce qu'on a cuisiné, et le tampon revient dans les animations, les toasts, les badges et les états vides.", inner, W, 1700)


# =====================================================================
def mobile():
    W = 1600

    def notif(title, text, time="maintenant", actions=(), large="", progress=None, dark=False):
        bg, fg, sub = (NIGHT_CARD, NIGHT_TEXT, "#A9B1C7") if dark else ("#FFFFFF", "#1B1B1F", "#5F6368")
        acts = "".join(f'<span style="font-size: 13px; font-weight: 600; color: {CORAL if dark else TOMATO}">{a}</span>' for a in actions)
        prog = ""
        if progress is not None:
            prog = (f'<div style="height: 4px; border-radius: 2px; background: {"#33405F" if dark else "#E8E2D6"}; margin-top: 4px"><div style="width: {progress}%; height: 100%; border-radius: 2px; background: {CORAL if dark else TOMATO}"></div></div>')
        lg = f'<div style="flex-shrink: 0">{large}</div>' if large else ""
        return (f'<div style="background: {bg}; color: {fg}; border-radius: 22px; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; font-family: \'Work Sans\', sans-serif">'
                f'<div style="display: flex; align-items: center; gap: 6px; font-size: 12px; color: {sub}">'
                f'<span style="width: 20px; height: 20px; border-radius: 50%; background: {TOMATO}; display: flex; align-items: center; justify-content: center">{o8(18, ring="#FFFFFF", t="#FFFFFF", dot="#FFFFFF")}</span>'
                f'{NAME} · {time}</div>'
                f'<div style="display: flex; gap: 12px; align-items: flex-start"><div style="flex: 1; min-width: 0"><div style="font-size: 15px; font-weight: 600">{title}</div>'
                f'<div style="font-size: 14px; line-height: 1.35; color: {sub}">{text}</div>{prog}</div>{lg}</div>'
                + (f'<div style="display: flex; gap: 22px; padding-top: 2px">{acts}</div>' if acts else "") + '</div>')

    thumb = f'<div style="width: 48px; height: 48px; border-radius: 10px; overflow: hidden">{photo(48, 32)}</div>'
    notifs = sec("Notifications push", f'''<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 20px; border-radius: 12px; background: #DAD4C8">
      {notif("Hugo a fait ta tarte tatin", "« Trop bonne, je la refais dimanche ! »", actions=("Répondre", "Voir"), large=av("HB", 40, SAGE))}
      {notif("Minuteur · étape 3 sur 6", "Poireaux au beurre · encore 8 min 42", "en cours", actions=("Pause", "+1 min", "Étape suivante"), progress=28)}
      {notif("Ce soir, pourquoi pas ?", "Velouté de potimarron · 30 min, tu as presque tout", "18 h", large=thumb)}
      {notif("Tes courses sont prêtes", "12 articles pour 3 recettes · partagée avec Hugo", "sam. 9 h", actions=("Ouvrir la liste",))}
    </div><div class="cap" style="font-size: 13px">Petite icône de barre d'état : le tampon en blanc uni. Ton : on tutoie, une seule info par notif. Réglages par type (amis, minuteur, suggestions, courses) ; les suggestions sont désactivées par défaut.</div>''')

    lock = f'''<div class="ph" style="background: linear-gradient(170deg, #2B3A5E, {NIGHT}); width: 300px; height: 620px">
      {status(NIGHT_TEXT)}
      <div style="text-align: center; color: {NIGHT_TEXT}; margin-top: 30px"><div style="font-size: 14px">jeudi 11 décembre</div><div style="font-size: 70px; font-weight: 300; line-height: 1">18:42</div></div>
      <div style="padding: 24px 12px; display: flex; flex-direction: column; gap: 10px">
        {notif("Minuteur · étape 3 sur 6", "Poireaux au beurre · 8 min 42", "en cours", actions=("Pause", "+1 min"), progress=28, dark=True)}
        {notif("Camille a publié", "La soupe de sa grand-mère", "il y a 5 min", dark=True)}
      </div></div>'''
    status_icons = f'''<div style="display: flex; align-items: center; gap: 10px; background: {NIGHT}; color: #FFFFFF; border-radius: 8px; padding: 8px 12px; font-size: 13px; width: 220px">
      <span>18:42</span>{o8(18, ring="#FFFFFF", t="#FFFFFF", dot="#FFFFFF")}<span style="margin-left: auto; opacity: .7">● ● ●</span></div>'''
    lockcol = sec("Écran verrouillé", f'<div style="display: flex; gap: 20px; align-items: flex-start">{lock}<div class="col" style="gap: 10px">{status_icons}<span class="cap">icône de barre d\'état</span></div></div>')

    # widgets
    w42 = f'''<div style="width: 330px; height: 160px; border-radius: 24px; overflow: hidden; display: flex; border: 1.5px solid {INK}; {carnet_bg(holes=False)}">
      <div style="width: 130px; flex-shrink: 0">{photo(160, 90)}</div>
      <div style="flex: 1; padding: 14px; display: flex; flex-direction: column; gap: 6px; border-left: 1.5px solid {INK}">
        <div style="display: flex; align-items: center; gap: 4px">{o8(22)}<span class="cv" style="font-size: 18px">ce soir ?</span></div>
        <div class="h3" style="font-size: 16px">Velouté de potimarron</div><div class="cap">30 min · tu as tout</div>
        <span style="margin-top: auto; align-self: flex-start; font-size: 12px; font-weight: 600; color: #FFFFFF; background: {TOMATO}; border-radius: 99px; padding: 5px 12px">Cuisiner</span></div></div>'''
    w22 = f'''<div style="width: 160px; height: 160px; border-radius: 24px; border: 1.5px solid {INK}; padding: 14px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; {carnet_bg(holes=False)}">
      <div style="display: flex; align-items: center; justify-content: space-between">{ic("basket", 20)}<span class="cap">Courses</span></div>
      <div class="ys" style="font-size: 38px; line-height: 1">9</div><div style="font-size: 12px">articles restants</div>
      <div style="display: flex; gap: 6px; font-size: 12px; align-items: center; margin-top: auto">{cb(True)}<span style="text-decoration: line-through; opacity: .5">Pommes</span></div></div>'''
    wtimer = f'''<div style="width: 160px; height: 160px; border-radius: 24px; background: {INK}; color: {PAPER}; padding: 14px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px">
      {ring_p(.72, 70, CORAL).replace(GRIDLINE, "#33405F")}<div class="ys" style="font-size: 22px">08:42</div><div style="font-size: 11px; opacity: .8">étape 3 sur 6</div></div>'''
    widgets = sec("Widgets d'écran d'accueil", f'<div class="row" style="gap: 16px; align-items: flex-start">{labeled(w42, "4 × 2 · idée du soir")}{labeled(w22, "2 × 2 · courses")}{labeled(wtimer, "2 × 2 · minuteur")}</div>')

    # icône adaptative
    adaptive = f'''<div class="row" style="gap: 22px; align-items: flex-end">
      {labeled(f'<div style="position: relative; width: 120px; height: 120px; background: {CARD}; border: 1.5px dashed {INK2}"><div style="position: absolute; inset: 0; display: flex; align-items: center; justify-content: center">{o8(120)}</div><div style="position: absolute; left: 23px; top: 23px; width: 74px; height: 74px; border-radius: 50%; border: 1.5px dashed {TOMATO}"></div></div>', "108 dp, zone sûre 66 dp")}
      {labeled(o8_icon(84), "carré arrondi")}
      {labeled(o8_icon(84, round_=True), "rond")}
      {labeled(f'<svg width="84" height="84" viewBox="0 0 108 108" aria-hidden="true" style="display: block"><path d="M54 4 C90 4 104 18 104 54 C104 90 90 104 54 104 C18 104 4 90 4 54 C4 18 18 4 54 4Z" fill="{CARD}" stroke="{INK}" stroke-width="2"/></svg>'.replace("</svg>", "") + f'<g transform="rotate(-8 54 54)"><circle cx="54" cy="54" r="{R}" fill="none" stroke="{INK}" stroke-width="6" stroke-linecap="round" stroke-dasharray="{C - GAP:.1f} {GAP}" transform="rotate({ROT:.1f} 54 54)"/><text x="54" y="67" text-anchor="middle" font-family="Young Serif, serif" font-size="36" fill="{INK}">{LETTER}</text><circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{TOMATO}"/></g></svg>', "squircle")}
      {labeled(o8_icon(84, bg="#DCE3F0", ring="#24324F", t="#24324F", dot="#24324F", round_=True, border=False), "thème Android 13")}
      {labeled(o8_icon(84, bg=NIGHT, ring=PAPER, t=PAPER, dot=CORAL, round_=True, border=False), "nuit")}
    </div>'''
    splash = f'''<div class="ph" style="width: 200px; height: 420px; border-width: 8px; border-radius: 32px; {carnet_bg()} align-items: center; justify-content: center">
      <div style="width: 120px; height: 120px; border-radius: 50%; background: {CARD}; border: 1.5px solid {INK}; display: flex; align-items: center; justify-content: center">{o8(110)}</div></div>'''
    icons = sec("Icône d'app et lancement", f'<div style="display: flex; gap: 32px; align-items: flex-start"><div class="col" style="gap: 14px">{adaptive}<div class="cap" style="font-size: 13px; max-width: 640px">Calque avant : le tampon dans la zone sûre. Calque arrière : carte unie. Calque mono pour les icônes à thème. L\'écran de lancement Android 12 reprend l\'icône centrée sur le carnet, puis le carnet s\'ouvre.</div></div>{labeled(splash, "lancement")}</div>')

    # feuilles et dialogues
    dim = "rgba(30,42,71,.45)"
    sheet = f'''<div style="position: absolute; inset: 0; background: {dim}; z-index: 4"></div>
      <div style="position: absolute; left: 0; right: 0; bottom: 0; z-index: 5; background: {CARD}; border-top: 1.5px solid {INK}; border-radius: 18px 18px 0 0; padding: 10px 20px 26px; display: flex; flex-direction: column; gap: 14px">
        <div style="width: 40px; height: 5px; border-radius: 3px; background: {MIE_DARK}; align-self: center"></div>
        <div class="h3">Partager la recette</div>
        <div style="display: flex; justify-content: space-between">{"".join(f'<div class="col" style="align-items: center; gap: 6px; font-size: 11px"><span class="iconbtn" style="width: 52px; height: 52px; border-radius: 26px">{ic(k, 22)}</span>{t}</div>' for k, t in [("users", "Un ami"), ("link", "Lien"), ("copy", "Copier"), ("list", "Courses")])}</div>
        <div style="display: flex; align-items: center; gap: 10px; font-size: 14px; padding-top: 4px; border-top: 1.5px dashed {GRIDLINE}">{ic("flag", 20, TOMATO)}<span style="color: {TOMATO}; font-weight: 600">Signaler</span></div>
      </div>'''
    dialog = f'''<div style="position: absolute; inset: 0; background: {dim}; z-index: 4"></div>
      <div class="card" style="position: absolute; left: 22px; right: 22px; top: 220px; z-index: 5; padding: 20px; display: flex; flex-direction: column; gap: 12px">
        <div class="h3" style="font-size: 20px">Supprimer cette recette ?</div>
        <div style="font-size: 14px; line-height: 1.45">Elle disparaîtra de ton carnet et du fil. Les 128 tampons seront perdus.</div>
        <div style="display: flex; gap: 10px; margin-top: 4px"><button class="btn2" style="flex: 1; height: 46px">Garder</button><button class="btn" style="flex: 1; height: 46px">Supprimer</button></div>
      </div>'''
    perm = status() + E.body(f'''
      <div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; text-align: center">
        <div style="position: relative">{taped(120, rot=-2, plate=70)}<div style="position: absolute; right: -14px; top: -14px">{stamp(60)}</div></div>
        <h2 class="ys" style="font-size: 24px">On te prévient quand un ami fait ta recette ?</h2>
        <div class="cv" style="font-size: 20px">et quand ton minuteur sonne, promis rien d'autre</div>
      </div>
      <div style="display: flex; flex-direction: column; gap: 10px"><button class="btn">Oui, préviens-moi</button><button class="btn2" style="border-color: transparent; background: none">Plus tard</button></div>''', pad="8px 22px 22px")
    offline = f'''<div style="background: {INK}; color: {PAPER}; font-size: 12px; padding: 8px 18px; display: flex; gap: 8px; align-items: center; flex-shrink: 0">{ic("wifioff", 16, PAPER)}Hors ligne · tes recettes enregistrées restent lisibles</div>'''
    sheets = sec("Feuilles, dialogues, permissions", f'''<div style="display: flex; gap: 28px; align-items: flex-start">
      {mini(E.s4 + sheet, carnet_bg(stain=True), "feuille de partage", intercalaires(1))}
      {mini(E.s4 + dialog, carnet_bg(stain=True), "confirmation avant suppression", intercalaires(1))}
      {mini(perm, carnet_bg(), "on explique avant de demander une permission")}
      {mini(E.s2.replace(status(), status() + offline, 1), carnet_bg(), "bandeau hors ligne", intercalaires(0))}
      </div>''')

    # nuit
    night_home = (status(NIGHT_TEXT) + E.body(f'''
      <div style="display: flex; align-items: center; justify-content: space-between">{o8(48, ring=NIGHT_TEXT, t=NIGHT_TEXT, dot=CORAL)}
        <button class="iconbtn" style="background: {NIGHT_CARD}; border-color: {NIGHT_TEXT}" aria-label="Notifications">{ic("bell", 20, NIGHT_TEXT)}</button></div>
      <div><div class="cv" style="font-size: 22px; color: {CORAL}">Bonsoir Léa,</div><h2 class="ys" style="font-size: 26px; color: {NIGHT_TEXT}">On mange quoi ce soir ?</h2></div>
      <div style="padding: 11px 12px; font-size: 13px; display: flex; align-items: center; gap: 8px; background: {NIGHT_CARD}; border: 1.5px solid {NIGHT_TEXT}; border-radius: 6px; color: #A9B1C7">{ic("search", 18, NIGHT_TEXT)}Une recette, un ingrédient, un ami…</div>
      <div style="display: flex; gap: 6px"><span class="chip" style="background: {NIGHT_TEXT}; color: {NIGHT}; border-color: {NIGHT_TEXT}">Rapide</span><span class="chip" style="background: {NIGHT_CARD}; color: {NIGHT_TEXT}; border-color: {NIGHT_TEXT}">De saison</span><span class="chip" style="background: {NIGHT_CARD}; color: {NIGHT_TEXT}; border-color: {NIGHT_TEXT}">Végé</span></div>
      <div style="background: {NIGHT_CARD}; border: 1.5px solid {NIGHT_TEXT}; border-radius: 6px; overflow: hidden; box-shadow: 2px 3px 0 #0B1020">{photo(150, 96, "#3A3426", "#D98A3D")}
        <div style="padding: 10px 12px; color: {NIGHT_TEXT}; border-top: 1.5px solid {NIGHT_TEXT}"><div class="ys" style="font-size: 17px">Velouté de potimarron</div><div style="font-size: 12px; color: #A9B1C7">30 min · Facile</div></div></div>
      <button class="btn" style="background: {CORAL}; color: {NIGHT}; box-shadow: 2px 3px 0 #0B1020; border-color: {NIGHT_TEXT}">Je cuisine ça</button>''')
                  + f'<div class="tabs" style="background: {NIGHT_CARD}; border-top-color: {NIGHT_TEXT}">' + "".join(
                      (f'<button class="tab plus" style="background: {CORAL}" aria-label="Créer">{ic("plus", 22, NIGHT, 2.4)}</button>' if k == "plus" else
                       f'<button class="tab" aria-label="{k}">{ic(k, 24, CORAL if k == "home" else NIGHT_TEXT)}</button>') for k in ["home", "search", "plus", "list", "user"]) + "</div>")
    night_bg = carnet_bg(base=NIGHT, line=NIGHT_LINE).replace("#D9D1C1", "#2E3A58").replace("rgba(194,58,34,.35)", "rgba(232,115,92,.3)")
    night_cook = (status(NIGHT_TEXT) + E.body(f'''
      <div style="display: flex; align-items: center; justify-content: space-between"><button class="iconbtn" style="background: {NIGHT_CARD}; border-color: {NIGHT_TEXT}" aria-label="Quitter">{ic("close", 20, NIGHT_TEXT)}</button><span style="font-size: 13px; font-weight: 600; color: {NIGHT_TEXT}">Étape 3 sur 6</span><span style="width: 44px"></span></div>
      <div style="display: flex; gap: 4px">{"".join(f'<span style="flex: 1; height: 5px; border-radius: 3px; background: {CORAL if i < 3 else NIGHT_LINE}"></span>' for i in range(6))}</div>
      <p class="ys" style="font-size: 27px; line-height: 1.25; margin-top: 8px; color: {NIGHT_TEXT}">Fais fondre les poireaux dans le beurre, à feu doux.</p>
      <div class="cv" style="font-size: 23px; color: {CORAL}">surtout ne pas les laisser colorer !</div>
      <div style="display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 4px; margin-top: 10px">{ring_p(.72, 130, CORAL).replace(GRIDLINE, NIGHT_LINE)}<div class="ys" style="font-size: 30px; color: {NIGHT_TEXT}">08:42</div></div>
      <div style="margin-top: auto; display: flex; gap: 10px"><button class="btn2" style="flex: 1; background: {NIGHT_CARD}; color: {NIGHT_TEXT}; border-color: {NIGHT_TEXT}">Précédent</button><button class="btn" style="flex: 1; background: {CORAL}; color: {NIGHT}; border-color: {NIGHT_TEXT}; box-shadow: none">Suivant</button></div>''', pad="8px 20px 18px"))
    night = sec("Carnet de nuit", f'''<div style="display: flex; gap: 28px; align-items: flex-start">
      {mini(night_home, night_bg, "accueil", intercalaires(0).replace(INK, NIGHT_TEXT))}
      {mini(night_cook, night_bg, "mode cuisine : idéal le soir, écran moins éblouissant")}
      <div class="col" style="gap: 10px; max-width: 300px; font-size: 13px; line-height: 1.5">Le même carnet, de nuit : papier bleu nuit, encre crème, tomate éclaircie en corail. Suit le réglage du téléphone ; choix manuel dans les réglages.</div></div>''')

    # store
    feature = f'''<div style="width: 512px; height: 250px; border-radius: 8px; overflow: hidden; position: relative; border: 1.5px solid {INK}; {carnet_bg()}">
      <div style="position: absolute; left: 34px; top: 44px; display: flex; flex-direction: column; gap: 10px; width: 250px">
        <div style="display: flex; align-items: center; gap: 6px">{o8(48)}<span class="ys" style="font-size: 30px">{NAME}</span></div>
        <div class="ys" style="font-size: 22px; line-height: 1.15">Les recettes qu'on se passe.</div>
        <div class="cv" style="font-size: 20px">celles de mamie, des potes… et les tiennes</div></div>
      <div style="position: absolute; right: 30px; top: 30px; width: 170px">{taped(150, rot=3, plate=100)}</div>
      <div style="position: absolute; right: 150px; top: 150px">{stamp(80)}</div></div>'''

    def shot(caption, content, bg, ov=""):
        return (f'<div style="width: 150px; height: 300px; border-radius: 10px; background: {TOMATO}; padding: 12px 10px 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px; overflow: hidden; flex-shrink: 0">'
                f'<div class="ys" style="font-size: 15px; color: #FFFFFF; line-height: 1.15; text-align: center">{caption}</div>'
                f'<div style="width: 130px; height: 276px; overflow: hidden; border-radius: 16px 16px 0 0"><div class="ph" style="{bg} transform: scale(.38); transform-origin: 0 0; border-width: 14px">{ov}{content}</div></div></div>')
    store = sec("Fiche Play Store", f'''<div style="display: flex; gap: 24px; align-items: flex-start">{labeled(feature, "image de présentation 1024 × 500")}
      <div class="row" style="gap: 12px; align-items: flex-start">
        {shot("Tamponne ce que tu cuisines", E.s6, carnet_bg(), intercalaires(1))}
        {shot("Cuisine avec ce que tu as", E.s3, carnet_bg(), intercalaires(0))}
        {shot("Une étape à la fois", E.s5, carnet_bg(), intercalaires(1))}
        {shot("Les courses rangées pour toi", E.s9, carnet_bg(), intercalaires(2))}
      </div></div>''')

    inner = f'''<div style="display: grid; grid-template-columns: 1.45fr 1fr; gap: 40px; align-items: start">{notifs}{lockcol}</div>
{widgets}
{icons}
{sheets}
{night}
{store}'''
    return page("Surfaces mobiles", "Design system · 4", "Tout ce qui vit autour de l'app sur Android : notifications, écran verrouillé, widgets, icône adaptative, feuilles, permissions, mode nuit et fiche Play Store.", inner, W, 3450)


BOARDS = {"fond": fondations, "comp": composants, "tampon": tampon, "mobile": mobile}
html = BOARDS[WHICH]()
open(OUT, "w").write(html)
print(WHICH, len(html))
