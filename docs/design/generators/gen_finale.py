import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from common import *

OUT = sys.argv[1]
W, H = 1440, 920

swatches = [
    ("Papier", PAPER, "fond des écrans"),
    ("Carte", CARD, "cartes, champs"),
    ("Encre", INK, "texte, contours, ombres"),
    ("Tomate", TOMATO, "actions, accents, logo"),
    ("Basilic", BASIL, "succès, végé, frais"),
    ("Mie", MIE, "photos, scotch"),
    ("Quadrillage", GRIDLINE, "texture du papier"),
]
sw_html = ""
for name, hexv, role in swatches:
    sw_html += (f'<div style="display: flex; gap: 12px; align-items: center">'
                f'<div style="width: 44px; height: 44px; border-radius: 6px; background: {hexv}; border: 1.5px solid {INK}; flex-shrink: 0"></div>'
                f'<div style="font-size: 13px; line-height: 1.35"><strong>{name}</strong> · {hexv}<br>{role}</div></div>')

html = HEAD.format(title=f"{NAME}, DA retenue") + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 64px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 32px">
  <div style="display: flex; flex-direction: column; gap: 10px">
    <div class="lbl">Phase 1 · récapitulatif</div>
    <h1 class="ys" style="font-size: 48px; line-height: 1.05">La DA retenue</h1>
  </div>

  <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 28px; align-items: start">
    <div style="display: flex; flex-direction: column; gap: 20px">
      <h2 class="ys" style="font-size: 22px">Logo</h2>
      <div style="display: flex; flex-direction: column; gap: 6px">
        <div class="grid card" style="height: 110px; display: flex; align-items: center; justify-content: center; gap: 8px">
          {o8(64)}<span class="ys" style="font-size: 38px; line-height: 1">{NAME}</span>
        </div>
        <div style="font-size: 12px"><strong>Horizontal</strong> · partage, store, site, communication</div>
      </div>
      <div style="display: flex; gap: 14px">
        <div style="flex: 1.4; min-width: 0; display: flex; flex-direction: column; gap: 6px">
          <div class="grid card" style="height: 140px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px">
            {o8(70)}<span class="ys" style="font-size: 26px; line-height: 1">{NAME}</span>
          </div>
          <div style="font-size: 12px"><strong>Empilé</strong> · connexion, inscription, lancement</div>
        </div>
        <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px">
          <div class="grid card" style="height: 140px; display: flex; align-items: center; justify-content: center">{o8(60)}</div>
          <div style="font-size: 12px"><strong>Seul</strong> · barre du haut, à gauche</div>
        </div>
      </div>
      <div style="font-size: 13px; line-height: 1.45">Le tampon à l'anneau ouvert, un point tomate dans le manque.</div>
      <h2 class="ys" style="font-size: 22px">Icône d'app</h2>
      <div style="display: flex; gap: 18px; align-items: flex-end">
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px">{o8_icon(96)}icône</div>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px">{o8_icon(60, round_=True)}ronde</div>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px">{o8_icon(60, bg=INK, ring=PAPER, t=PAPER, dot="#E8735C", round_=True, border=False)}sombre</div>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px">{o8_icon(44, bg="#DCE3F0", ring="#24324F", t="#24324F", dot="#24324F", round_=True, border=False)}mono</div>
        <div style="display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 11px">{o8_icon(24, round_=True)}24 px</div>
      </div>
    </div>

    <div style="display: flex; flex-direction: column; gap: 20px">
      <h2 class="ys" style="font-size: 22px">Couleurs</h2>
      <div style="display: flex; flex-direction: column; gap: 10px">{sw_html}</div>
      <h2 class="ys" style="font-size: 22px">Typographies</h2>
      <div class="card" style="padding: 16px; display: flex; flex-direction: column; gap: 8px">
        <div class="ys" style="font-size: 30px; line-height: 1.1">Titre d'écran</div>
        <div class="ys" style="font-size: 20px">Titre de section ou de carte</div>
        <div style="font-size: 15px; line-height: 1.5">Work Sans pour tout le texte d'interface, les étapes et les listes.</div>
        <div class="lbl">Étiquette · 12 px</div>
        <div class="cv" style="font-size: 22px">Caveat pour les notes dans la marge</div>
      </div>
    </div>

    <div style="display: flex; flex-direction: column; gap: 20px">
      <h2 class="ys" style="font-size: 22px">Texture &amp; composants</h2>
      <div class="grid card" style="padding: 18px 18px 22px; display: flex; flex-direction: column; gap: 16px">
        {taped(110, plate=74)}
        <div class="cv" style="font-size: 20px">photos scotchées, ombres « tampon »</div>
      </div>
      <div style="display: flex; flex-direction: column; gap: 12px">
        <button class="btn">Bouton principal</button>
        <button class="btn2">Bouton secondaire</button>
        <div style="display: flex; gap: 8px; flex-wrap: wrap"><span class="chip on">Rapide</span><span class="chip">Pas cher</span><span class="chip">Végé</span><span class="chip">De saison</span></div>
        <div class="card" style="padding: 12px 14px; font-size: 14px; display: flex; align-items: center; gap: 10px">{ic("search", 18)}Qu'est-ce qu'on mange ce soir ?</div>
        <div style="display: flex; align-items: center; gap: 10px">{o8(40, ring=TOMATO, t=TOMATO, dot=INK)}<span style="font-size: 13px"><strong>128</strong> l'ont tamponnée « Je l'ai fait »</span></div>
      </div>
    </div>
  </div>
</div>
''' + TAIL.format(w=W, h=H)
open(OUT, "w").write(html)
print(len(html))
