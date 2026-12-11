"""Plan des écrans MVP en basse fidélité (phase 2). Usage : python3 gen_plan.py <sortie.dc.html>"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F403

OUT = sys.argv[1]
G, G2, W_ = "#CFC8BA", "#E4DED2", "#FFFFFF"


def bar(w, h=6, c=G, mt=0):
    return f'<div style="width: {w}; height: {h}px; border-radius: 2px; background: {c}; margin-top: {mt}px; flex-shrink: 0"></div>'


def box(h, c=G2, dashed=False, extra=""):
    b = f"border: 1.5px dashed {G};" if dashed else ""
    return f'<div style="height: {h}px; border-radius: 4px; background: {"transparent" if dashed else c}; {b} flex-shrink: 0; {extra}"></div>'


def btn(c=G):
    return f'<div style="height: 16px; border-radius: 3px; background: {c}; flex-shrink: 0"></div>'


def tabbar():
    return ('<div style="margin-top: auto; height: 18px; border-top: 1.5px solid ' + G + '; display: flex; justify-content: space-around; align-items: center; flex-shrink: 0">'
            + "".join(f'<span style="width: 8px; height: 8px; border-radius: {4 if i == 2 else 2}px; background: {G}"></span>' for i in range(5)) + '</div>')


T = {
    "splash": lambda: f'<div style="flex: 1; display: flex; align-items: center; justify-content: center"><span style="width: 36px; height: 36px; border-radius: 50%; border: 4px solid {G}"></span></div>',
    "hero": lambda: f'<div style="display: flex; justify-content: center; margin-top: 10px"><span style="width: 26px; height: 26px; border-radius: 50%; border: 3px solid {G}"></span></div>' + box(46) + bar("90%") + bar("60%") + f'<div style="margin-top: auto; display: flex; flex-direction: column; gap: 5px">{btn("#D9A397")}{btn(G2)}</div>',
    "form": lambda: bar("60%", 9) + "".join(box(16, W_, extra=f"border: 1.5px solid {G};") for _ in range(3)) + bar("40%") + f'<div style="margin-top: auto">{btn("#D9A397")}</div>',
    "choice": lambda: bar("70%", 9) + '<div style="display: flex; flex-wrap: wrap; gap: 4px">' + "".join(f'<span style="width: {w}px; height: 12px; border-radius: 6px; border: 1.5px solid {G}"></span>' for w in [30, 22, 34, 26, 20, 30, 24]) + f'</div><div style="margin-top: auto">{btn("#D9A397")}</div>',
    "feed": lambda: '<div style="display: flex; justify-content: space-between"><span style="width: 12px; height: 12px; border-radius: 50%; border: 2px solid ' + G + '"></span><span style="width: 12px; height: 12px; border-radius: 50%; background: ' + G2 + '"></span></div>' + bar("70%", 8) + box(12, W_, extra=f"border: 1.5px solid {G};") + '<div style="display: flex; gap: 4px">' + box(44, extra="flex: 1") + box(44, extra="flex: 1") + "</div>" + box(22) + tabbar(),
    "social": lambda: '<div style="display: flex; gap: 4px">' + bar("50%", 10, G2) + bar("50%", 10) + "</div>" + box(70) + bar("80%") + box(40) + tabbar(),
    "list": lambda: bar("60%", 9) + "".join(f'<div style="display: flex; gap: 5px; align-items: center"><span style="width: 14px; height: 14px; border-radius: 3px; background: {G2}; flex-shrink: 0"></span>{bar("70%")}</div>' for _ in range(6)) + tabbar(),
    "detail": lambda: box(52) + bar("80%", 9) + bar("50%") + '<div style="display: flex; gap: 3px">' + "".join(f'<span style="width: 18px; height: 9px; border-radius: 5px; border: 1.5px solid {G}"></span>' for _ in range(3)) + "</div>" + "".join(bar("90%", 4, G2) for _ in range(4)) + f'<div style="margin-top: auto">{btn("#D9A397")}</div>',
    "cook": lambda: '<div style="display: flex; gap: 2px">' + "".join(f'<span style="flex: 1; height: 3px; background: {"#D9A397" if i < 3 else G2}"></span>' for i in range(6)) + "</div>" + bar("95%", 9) + bar("85%", 9) + bar("60%", 9) + box(24, W_, extra=f"border: 1.5px solid {G};") + f'<div style="margin-top: auto; display: flex; gap: 4px"><div style="flex: 1">{btn(G2)}</div><div style="flex: 1">{btn("#D9A397")}</div></div>',
    "stamp": lambda: f'<div style="position: relative">{box(64)}<span style="position: absolute; right: 4px; bottom: -8px; width: 22px; height: 22px; border-radius: 50%; border: 3px solid #D9A397"></span></div>' + bar("60%", 4, mt=8) + bar("50%", 8) + box(22, W_, extra=f"border: 1.5px solid {G};") + f'<div style="margin-top: auto">{btn("#D9A397")}</div>',
    "sheet": lambda: f'<div style="flex: 1; background: {G2}; margin: -8px -8px 0; position: relative"><div style="position: absolute; left: 0; right: 0; bottom: 0; height: 60px; background: {W_}; border-top: 1.5px solid {G}; border-radius: 8px 8px 0 0; padding: 6px; display: flex; flex-direction: column; gap: 5px">{bar("40%", 5)}<div style="display: flex; justify-content: space-around">' + "".join(f'<span style="width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid {G}"></span>' for _ in range(4)) + '</div></div></div>',
    "dialog": lambda: f'<div style="flex: 1; background: {G2}; margin: -8px -8px -8px; display: flex; align-items: center; justify-content: center"><div style="width: 70%; background: {W_}; border: 1.5px solid {G}; border-radius: 4px; padding: 6px; display: flex; flex-direction: column; gap: 4px">{bar("80%", 6)}{bar("90%", 3, G2)}{bar("70%", 3, G2)}<div style="display: flex; gap: 3px">{box(10, extra="flex: 1")}{box(10, c="#D9A397", extra="flex: 1")}</div></div></div>',
    "profile": lambda: '<div style="display: flex; gap: 6px; align-items: center"><span style="width: 24px; height: 24px; border-radius: 50%; background: ' + G2 + '"></span>' + bar("50%", 8) + "</div>" + '<div style="display: flex; gap: 3px">' + "".join(box(14, W_, extra=f"flex: 1; border: 1.5px solid {G};") for _ in range(3)) + "</div>" + bar("100%", 2) + '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 4px">' + "".join(box(34) for _ in range(4)) + "</div>" + tabbar(),
    "empty": lambda: f'<div style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px"><span style="width: 30px; height: 30px; border-radius: 50%; border: 2px dashed {G}"></span>{bar("60%", 6)}{bar("40%", 4, G2)}<div style="width: 60%">{btn("#D9A397")}</div></div>',
    "search": lambda: box(14, W_, extra=f"border: 1.5px solid {G};") + '<div style="display: flex; gap: 3px">' + "".join(f'<span style="width: 22px; height: 10px; border-radius: 5px; border: 1.5px solid {G}"></span>' for _ in range(3)) + "</div>" + bar("50%", 7) + "".join(f'<div style="display: flex; gap: 5px">{box(22, extra="width: 22px")}<div style="flex: 1; display: flex; flex-direction: column; gap: 3px; justify-content: center">{bar("80%", 5)}{bar("40%", 4, G2)}</div></div>' for _ in range(3)) + tabbar(),
}

SECTIONS_ROWS = [
    ("Accès", INK2 if False else "#8C8270", [
        (1, "Lancement", "splash", True), (2, "Bienvenue", "hero", True), (3, "Inscription", "form", False), (4, "Connexion", "form", False),
        (5, "Mot de passe oublié", "form", False), (6, "Régimes & allergies", "choice", False), (7, "Envies", "choice", False),
        (8, "Suivre des amis", "list", False), (9, "Permission notifs", "hero", True)]),
    ("Découvrir", TOMATO, [
        (10, "Accueil · Pour toi", "feed", True), (11, "Accueil · Amis", "social", True), (12, "Notifications", "list", False),
        (13, "Recherche", "search", False), (14, "Résultats + filtres", "sheet", False), (15, "Dans mon frigo", "search", True),
        (16, "Profil d'un autre", "profile", False), (17, "Abonnés", "list", False)]),
    ("Recettes", BASIL, [
        (18, "Fiche recette", "detail", True), (19, "Commentaires", "list", False), (20, "Mode cuisine", "cook", True),
        (21, "Fin · tu l'as faite ?", "empty", False), (22, "Je l'ai fait", "stamp", True), (23, "Partager / signaler", "sheet", True),
        (24, "Ajouter aux courses", "sheet", False)]),
    ("Créer", INK, [
        (25, "Infos", "form", True), (26, "Ingrédients", "list", False), (27, "Étapes", "list", False), (28, "Aperçu & publier", "detail", False)]),
    ("Courses", MIE_DARK, [(29, "Liste de courses", "list", True), (30, "Ajouter un article", "sheet", False)]),
    ("Carnet & compte", INK, [
        (31, "Mon profil", "profile", True), (32, "Un carnet", "list", False), (33, "Modifier le profil", "form", False),
        (34, "Réglages", "list", False), (35, "Bloqués", "list", False), (36, "Supprimer le compte", "dialog", True),
        (37, "États vides", "empty", True), (38, "Confirmations, toasts", "dialog", True)]),
]


def thumb(n, name, kind, done):
    badge = (f'<span style="position: absolute; top: -8px; right: -8px; width: 22px; height: 22px; border-radius: 50%; background: {TOMATO}; color: #FFFFFF; '
             f'font-size: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; border: 2px solid {PAPER}" title="maquetté">✓</span>') if done else ""
    return (f'<div style="width: 118px; display: flex; flex-direction: column; gap: 8px; flex-shrink: 0">'
            f'<div style="position: relative; width: 118px; height: 230px; box-sizing: border-box; border: 2px solid {INK}; border-radius: 16px; background: {W_}; padding: 14px 8px 8px; display: flex; flex-direction: column; gap: 6px; overflow: visible">'
            f'<div style="position: absolute; inset: 0; border-radius: 14px; overflow: hidden; padding: 14px 8px 8px; display: flex; flex-direction: column; gap: 6px">{T[kind]()}</div>{badge}</div>'
            f'<div style="font-size: 12px; line-height: 1.3"><strong style="color: {TOMATO}">{n}</strong> {name}</div></div>')


rows = ""
for name, col, screens in SECTIONS_ROWS:
    rows += (f'<div style="display: flex; gap: 24px; align-items: flex-start">'
             f'<div style="width: 170px; flex-shrink: 0; display: flex; gap: 10px; align-items: stretch; padding-top: 4px">'
             f'<span style="width: 8px; border-radius: 3px; background: {col}"></span>'
             f'<div style="display: flex; flex-direction: column; gap: 4px"><div class="ys" style="font-size: 22px">{name}</div><div style="font-size: 12px">{len(screens)} écrans</div></div></div>'
             f'<div style="display: flex; gap: 22px; flex-wrap: wrap">{"".join(thumb(*s) for s in screens)}</div></div>')

tabs = "".join(f'<div style="flex: 1; padding: 12px 14px; border: 1.5px solid {INK}; border-radius: 6px; background: {CARD}; display: flex; flex-direction: column; gap: 4px">'
               f'<div style="display: flex; align-items: center; gap: 8px"><span style="width: 10px; height: 10px; border-radius: 2px; background: {c}"></span><strong style="font-size: 14px">{t}</strong></div>'
               f'<div style="font-size: 12px; line-height: 1.4">{d}</div></div>'
               for t, c, d in [("Accueil", TOMATO, "Pour toi · Amis · notifications"), ("Rechercher", TOMATO, "recherche, filtres, frigo, profils"),
                               ("+ Créer", INK, "recette en 3 étapes, brouillons"), ("Courses", MIE_DARK, "liste fusionnée par rayon"),
                               ("Profil", INK, "carnet, tamponnées, favoris, réglages")])

flows = "".join(f'<div style="display: flex; gap: 10px; align-items: baseline; font-size: 13px"><strong style="min-width: 210px">{t}</strong><span>{s}</span></div>'
                for t, s in [("P1 · Premier lancement", "1 → 2 → 3 → 6 → 7 → 8 → 10 → (9 au premier minuteur)"),
                             ("P2 · On mange quoi ce soir ?", "10 → 15 → 18 → 24 → 29"),
                             ("P3 · Cuisiner", "18 → 20 → 21 → 22 → toast + tampon"),
                             ("P4 · Publier", "+ → 25 → 26 → 27 → 28 → coup de tampon"),
                             ("P5 · Courses de la semaine", "18 ×3 → 24 → 29 → partage texte"),
                             ("P7 · Confiance", "23 → signaler · 16 → bloquer → 35")])

W, H = 1600, 2400
html = HEAD.format(title=f"{NAME}, plan des écrans MVP") + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 60px 64px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 36px">
  <div style="display: flex; flex-direction: column; gap: 8px"><div class="lbl">Phase 2 · spec produit</div><h1 class="ys" style="font-size: 46px">Plan des écrans MVP</h1>
    <p style="font-size: 15px">38 écrans en basse fidélité, rangés par section (couleur de l'intercalaire). <span style="color: {TOMATO}; font-weight: 600">✓</span> = déjà maquetté en haute fidélité. Détails dans docs/SPEC.md.</p></div>
  <div style="display: flex; gap: 12px">{tabs}</div>
{rows}
  <div style="display: flex; flex-direction: column; gap: 10px; padding: 20px; border: 1.5px solid {INK}; border-radius: 10px; background: {CARD}">
    <div class="ys" style="font-size: 22px">Parcours clés</div>{flows}</div>
</div>
''' + TAIL.format(w=W, h=H)
open(OUT, "w").write(html)
print(len(html))
