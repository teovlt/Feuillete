"""Pistes de nom « carnet + nourriture » (Feuilleté retenu le 11/12/2026). Usage : python3 gen_noms.py pistes|situation <sortie.dc.html>"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403
import gen_ecrans as E  # noqa: E402

WHICH, OUT = sys.argv[1], sys.argv[2]
LIBRE, RISQUE, AVERIF = "libre", "risque", "à vérifier"
CORAL = "#E8735C"


def mark(letter, size, ring=INK, t=INK, dot=TOMATO, extra=""):
    fs = 36 if letter not in "MW" else 32
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 108 108" aria-hidden="true"{extra}><g transform="rotate(-8 54 54)">'
            f'<circle cx="54" cy="54" r="{R}" fill="none" stroke="{ring}" stroke-width="6" stroke-linecap="round" '
            f'stroke-dasharray="{C - GAP:.1f} {GAP}" transform="rotate({ROT:.1f} 54 54)"/>'
            f'<text x="54" y="{54 + fs * 0.36:.0f}" text-anchor="middle" font-family="Young Serif, serif" font-size="{fs}" fill="{t}">{letter}</text>'
            f'<circle cx="{DOT[0]:.1f}" cy="{DOT[1]:.1f}" r="4.6" fill="{dot}"/></g></svg>')


def icon(letter, size, round_=False):
    rad = "50%" if round_ else f"{round(size * 0.24)}px"
    return (f'<div style="width: {size}px; height: {size}px; border-radius: {rad}; background: {CARD}; box-shadow: 0 0 0 1.5px {INK}; '
            f'display: flex; align-items: center; justify-content: center; flex-shrink: 0">{mark(letter, size)}</div>')


GROUPS = [
    ("Un mot, deux sens", "Le même mot parle du carnet et de la cuisine.", [
        ("Papillote", "P", "la papillote de Noël cache un petit mot en papier", "la cuisson en papillote", LIBRE, True),
        ("Feuilleté", "F", "on feuillette son carnet", "la pâte feuilletée", LIBRE, True),
        ("Petits Carreaux", "P", "le cahier à petits carreaux, notre fond", "le carrelage de la cuisine", LIBRE, True),
        ("Mille-Feuille", "M", "mille pages de recettes", "le gâteau", RISQUE, False),
        ("Ardoise", "A", "l'ardoise où l'on écrit", "l'ardoise du bistrot, le plat du jour", RISQUE, False),
        ("Brouillon", "B", "le cahier de brouillon", "on y entend « bouillon »", AVERIF, False),
        ("Feuille de Chou", "F", "un petit journal maison", "le chou", AVERIF, False),
        ("Papier Sulfurisé", "P", "une feuille de papier", "celle qui va au four", AVERIF, False),
    ]),
    ("Jeux de mots", "Une expression du papier, avec un ingrédient glissé dedans.", [
        ("Mie en Page", "M", "la mise en page", "la mie de pain", LIBRE, True),
        ("Marque-Pâte", "M", "le marque-page, pour garder une recette", "la pâte", LIBRE, False),
        ("Pâte à Papier", "P", "la pâte à papier", "la pâte à tarte", LIBRE, False),
        ("Grignotes", "G", "des notes", "grignoter", AVERIF, False),
        ("Croque-Notes", "C", "les notes du carnet", "le croque-monsieur", AVERIF, False),
        ("Page Blanquette", "P", "la page blanche", "la blanquette de veau", AVERIF, False),
        ("Recto Vermicelle", "R", "recto verso", "les vermicelles", AVERIF, False),
    ]),
    ("Deux mots qui se répondent", "Plus clair, plus classique.", [
        ("Encre & Farine", "E", "l'encre", "la farine", AVERIF, False),
        ("Carnet Mijoté", "C", "le carnet", "ça mijote", AVERIF, False),
        ("Toque & Plume", "T", "la plume", "la toque", AVERIF, False),
        ("Sel & Stylo", "S", "le stylo", "le sel", AVERIF, False),
        ("Cahier Gourmand", "C", "le cahier", "gourmand", AVERIF, False),
        ("Popote Papier", "P", "le papier", "la popote", AVERIF, False),
    ]),
]

TAG = {LIBRE: (BASIL, "#FFFFFF", "aucune appli trouvée"), RISQUE: (TOMATO, "#FFFFFF", "nom déjà utilisé"), AVERIF: (MIE, INK, "pas encore cherché")}


def card(name, letter, carnet, food, status, fav):
    bg, fg, label = TAG[status]
    star = f'<span style="position: absolute; top: -10px; right: 12px; font-family: Caveat, cursive; font-size: 20px; color: {TOMATO}; background: {PAPER}; padding: 0 6px">{"retenu !" if name == NAME else "coup de cœur"}</span>' if fav else ""
    fs = 26 if len(name) <= 12 else 22
    return f'''<div class="card" style="position: relative; padding: 16px; display: flex; flex-direction: column; gap: 10px; min-width: 0{"; border-color: " + TOMATO + "; box-shadow: 2px 3px 0 " + TOMATO if fav else ""}">{star}
      <div style="display: flex; align-items: center; gap: 6px">{mark(letter, 52)}<span class="ys" style="font-size: {fs}px; line-height: 1">{name}</span></div>
      <div style="display: grid; grid-template-columns: 78px 1fr; gap: 4px 8px; font-size: 13px; line-height: 1.35">
        <span class="lbl" style="font-size: 10px; padding-top: 2px">Carnet</span><span>{carnet}</span>
        <span class="lbl" style="font-size: 10px; padding-top: 2px; color: {TOMATO}">Cuisine</span><span>{food}</span>
      </div>
      <span style="align-self: flex-start; font-size: 11px; font-weight: 600; background: {bg}; color: {fg}; border-radius: 99px; padding: 3px 9px">{label}</span>
    </div>'''


def pistes():
    W = 1600
    body = ""
    for title, sub, items in GROUPS:
        cards = "".join(card(*it) for it in items)
        body += f'''<div style="display: flex; flex-direction: column; gap: 16px">
      <div style="display: flex; align-items: baseline; gap: 14px"><h2 class="ys" style="font-size: 28px">{title}</h2><span style="font-size: 14px">{sub}</span></div>
      <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 22px 18px">{cards}</div></div>'''
    legend = "".join(f'<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 13px"><span style="width: 12px; height: 12px; border-radius: 6px; background: {b}"></span>{l}</span>' for b, _, l in TAG.values())
    H = 1630
    return HEAD.format(title=f"{NAME}, pistes de nom") + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 60px 64px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 40px">
  <div style="display: flex; flex-direction: column; gap: 10px"><div class="lbl">Nom · pistes</div>
    <h1 class="ys" style="font-size: 46px; line-height: 1.05">Un nom qui fait carnet <span style="color: {TOMATO}">et</span> cuisine</h1>
    <p style="font-size: 15px; max-width: 980px; line-height: 1.5">21 pistes. Le tampon reste le même, seule la lettre change. Disponibilité : une recherche web rapide sur les stores, pas une vérification de marque (à faire sur la base INPI avant de choisir).</p>
    <div style="display: flex; gap: 20px">{legend}</div></div>
{body}
</div>
''' + TAIL.format(w=W, h=H)


TOP = [("Papillote", "P", "Le petit mot qui cuit au four."), ("Feuilleté", "F", "Le carnet qu'on feuillette."), ("Petits Carreaux", "P", "Le cahier de la cuisine.")]
S = 0.66
PW, PH = round(340 * S), round(720 * S)


def mini(content, sec):
    return (f'<div style="width: {PW}px; height: {PH}px; overflow: hidden; flex-shrink: 0">'
            f'<div class="ph" style="{carnet_bg()} transform: scale({S}); transform-origin: 0 0">{intercalaires(sec) if sec >= 0 else ""}{content}</div></div>')


def rename(html, name, letter):
    fs_big = 34 if len(name) <= 10 else 28
    return (html.replace(f">{LETTER}</text>", f">{letter}</text>")
            .replace(f'font-size: 34px; line-height: 1">{NAME}', f'font-size: {fs_big}px; line-height: 1">{NAME}')
            .replace(NAME, name))


def feature(name, letter, line):
    return f'''<div style="width: 470px; height: 230px; border-radius: 8px; overflow: hidden; position: relative; border: 1.5px solid {INK}; flex-shrink: 0; {carnet_bg()}">
      <div style="position: absolute; left: 32px; top: 40px; display: flex; flex-direction: column; gap: 10px; width: 260px">
        <div style="display: flex; align-items: center; gap: 4px">{mark(letter, 46)}<span class="ys" style="font-size: {28 if len(name) <= 10 else 23}px">{name}</span></div>
        <div class="ys" style="font-size: 20px; line-height: 1.15">Les recettes qu'on se passe.</div>
        <div class="cv" style="font-size: 20px">{line.lower().rstrip('.')}</div></div>
      <div style="position: absolute; right: 26px; top: 26px; width: 150px">{taped(130, rot=3, plate=86)}</div>
      <div style="position: absolute; right: 130px; top: 132px">{mark(letter, 76, TOMATO, TOMATO, INK)}</div></div>'''


def situation():
    W = 1600
    rows = ""
    for name, letter, line in TOP:
        icons = (f'<div style="display: flex; flex-direction: column; gap: 14px; width: 190px; flex-shrink: 0">'
                 f'<div class="ys" style="font-size: 34px; line-height: 1">{name}</div><div class="cv" style="font-size: 22px">{line}</div>'
                 f'<div style="display: flex; gap: 12px; align-items: flex-end">{icon(letter, 76)}{icon(letter, 52, True)}{icon(letter, 24, True)}</div>'
                 f'<div style="display: flex; align-items: center; gap: 8px; background: {INK}; color: {PAPER}; border-radius: 8px; padding: 10px 12px; font-size: 13px">'
                 f'{mark(letter, 30, CORAL, CORAL, PAPER)}<span style="white-space: nowrap"><strong>Tamponnée !</strong></span></div></div>')
        rows += f'''<div style="display: flex; gap: 28px; align-items: flex-start; padding-bottom: 36px; border-bottom: 1.5px dashed {GRIDLINE}">
      {icons}{mini(rename(E.s1, name, letter), -1)}{mini(rename(E.s2, name, letter), 0)}{feature(name, letter, line)}</div>'''
    H = 1870
    return HEAD.format(title=f"{NAME}, noms en situation") + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 60px 64px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 36px">
  <div style="display: flex; flex-direction: column; gap: 10px"><div class="lbl">Nom · en situation</div>
    <h1 class="ys" style="font-size: 46px; line-height: 1.05">Les 3 coups de cœur en vrai</h1>
    <p style="font-size: 15px">Icône, toast, écran de bienvenue (logo empilé), accueil (tampon seul) et image du Play Store.</p></div>
{rows}
</div>
''' + TAIL.format(w=W, h=H)


html = {"pistes": pistes, "situation": situation}[WHICH]()
open(OUT, "w").write(html)
print(WHICH, len(html))
