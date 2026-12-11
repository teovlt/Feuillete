import sys
sys.path.insert(0, __import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from common import *

SAGE, SAGE_FOOD = "#CFDCC9", "#7FA36B"


def status(col=INK, absolute=False):
    pos = "position: absolute; top: 0; left: 0; right: 0; z-index: 2;" if absolute else "flex-shrink: 0;"
    return (f'<div style="{pos} height: 30px; display: flex; align-items: center; justify-content: space-between; padding: 0 22px; font-size: 12px; font-weight: 600; color: {col}">'
            f'<span>9:41</span><span style="display: flex; gap: 5px; align-items: center">'
            f'<span style="width: 14px; height: 9px; border-radius: 2px; background: {col}"></span>'
            f'<span style="width: 20px; height: 10px; border-radius: 3px; border: 1.5px solid {col}; box-sizing: border-box; padding: 1px; display: flex">'
            f'<span style="width: 70%; background: {col}; border-radius: 1px"></span></span></span></div>')


def av(init, size=36, bg=MIE):
    return (f'<div aria-hidden="true" style="width: {size}px; height: {size}px; border-radius: 50%; background: {bg}; border: 1.5px solid {INK}; '
            f'box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: {round(size * 0.36)}px; font-weight: 600; flex-shrink: 0">{init}</div>')


def cb(checked):
    if checked:
        return (f'<span aria-hidden="true" style="width: 20px; height: 20px; border-radius: 4px; background: {TOMATO}; border: 1.5px solid {INK}; box-sizing: border-box; '
                f'display: flex; align-items: center; justify-content: center; flex-shrink: 0"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" '
                f'stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span>')
    return f'<span aria-hidden="true" style="width: 20px; height: 20px; border-radius: 4px; background: {CARD}; border: 1.5px solid {INK}; box-sizing: border-box; flex-shrink: 0"></span>'


def stamp(size, extra=""):
    return o8(size, ring=TOMATO, t=TOMATO, dot=INK, extra=extra)


def logo_row(size=36, fs=20):
    return f'<div style="display: flex; align-items: center; gap: 4px">{o8(size)}<span class="ys" style="font-size: {fs}px">{NAME}</span></div>'


def head(title, left="back", right=""):
    lb = f'<button class="iconbtn" aria-label="{"Retour" if left == "back" else "Fermer"}">{ic(left, 20)}</button>' if left else ""
    return (f'<div style="display: flex; align-items: center; gap: 10px">{lb}'
            f'<h2 class="ys" style="font-size: 23px; flex: 1; min-width: 0">{title}</h2>{right}</div>')


def body(inner, pad="10px 18px 0"):
    return f'<div style="flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 14px; padding: {pad}; overflow: hidden">{inner}</div>'


def phone(content, title, desc, cls="grid", sec=None, stain=False):
    if sec is None:
        inner = f'<div class="ph {cls}">{content}</div>'
    else:
        ov = intercalaires(sec) if sec >= 0 else ""
        inner = f'<div class="ph" style="{carnet_bg(stain)}">{ov}{content}</div>'
    return (f'<div style="display: flex; flex-direction: column; gap: 14px; width: 340px; flex-shrink: 0">'
            f'{inner}'
            f'<div style="font-size: 13px; line-height: 1.4"><strong>{title}</strong> · {desc}</div></div>')


def mini_card(title, meta, tint=MIE, food="#D98A3D"):
    return (f'<div class="card" style="flex: 1; min-width: 0; overflow: hidden">{photo(92, 58, tint, food)}'
            f'<div style="padding: 8px 10px; display: flex; flex-direction: column; gap: 3px; border-top: 1.5px solid {INK}">'
            f'<div class="ys" style="font-size: 14px">{title}</div>'
            f'<div style="font-size: 11px; display: flex; gap: 4px; align-items: center">{ic("clock", 12)}{meta}</div></div></div>')


def pill(text, icon=None):
    i = ic(icon, 14) if icon else ""
    return f'<span class="chip" style="display: inline-flex; align-items: center; gap: 4px">{i}{text}</span>'


# ---------- 1. Bienvenue
s1 = status() + body(f'''
  <div style="display: flex; flex-direction: column; align-items: center; gap: 2px; margin-top: 8px">{o8(96)}<span class="ys" style="font-size: 34px; line-height: 1">{NAME}</span></div>
  <div style="display: flex; gap: 14px; margin-top: 4px">
    <div style="flex: 1; min-width: 0">{taped(108, rot=-3, plate=66)}</div>
    <div style="flex: 1; min-width: 0; margin-top: 18px">{taped(108, rot=2.5, plate=66, tint=SAGE, food=SAGE_FOOD, tape_left="22%")}</div>
  </div>
  <h2 class="ys" style="font-size: 25px; line-height: 1.15; margin-top: 4px; text-align: center">Les recettes qu'on se passe, enfin au même endroit.</h2>
  <div class="cv" style="font-size: 22px; text-align: center">celles de mamie, des potes… et les tiennes</div>
  <div style="margin-top: auto; display: flex; flex-direction: column; gap: 10px">
    <button class="btn">Créer mon carnet</button>
    <button class="btn2">J'ai déjà un compte</button>
  </div>''', pad="12px 22px 22px")

# ---------- 2. Accueil
s2 = status() + body(f'''
  <div style="display: flex; align-items: center; justify-content: space-between"><span role="img" aria-label="{NAME}" style="display: flex">{o8(48)}</span><button class="iconbtn" aria-label="Notifications">{ic("bell", 20)}</button></div>
  <div><div class="cv" style="font-size: 22px">Bonsoir Léa,</div><h2 class="ys" style="font-size: 26px">On mange quoi ce soir ?</h2></div>
  <div class="card" style="padding: 11px 12px; font-size: 13px; display: flex; align-items: center; gap: 8px">{ic("search", 18)}Une recette, un ingrédient, un ami…</div>
  <div style="display: flex; gap: 6px; overflow: hidden"><span class="chip on">Rapide</span><span class="chip">De saison</span><span class="chip">Végé</span><span class="chip">Pas cher</span></div>
  <div style="display: flex; justify-content: space-between; align-items: baseline"><h3 class="ys" style="font-size: 18px">De saison · décembre</h3><span style="font-size: 12px; text-decoration: underline">Tout voir</span></div>
  <div style="display: flex; gap: 12px">{mini_card("Velouté de potimarron", "30 min · Facile")}{mini_card("Poireaux vinaigrette", "20 min · Facile", SAGE, SAGE_FOOD)}</div>
  <div class="card" style="padding: 10px 12px; display: flex; gap: 10px; align-items: center">
    {av("HB", 34, SAGE)}
    <div style="flex: 1; min-width: 0; font-size: 13px; line-height: 1.35"><strong>Hugo</strong> a fait ta<br>tarte tatin</div>
    {stamp(40)}
  </div>''') + tabbar("home")


# ---------- 3. Frigo
def fchip(t):
    return f'<span class="chip" style="display: inline-flex; align-items: center; gap: 5px">{t}<span aria-hidden="true" style="font-size: 14px; line-height: 1">×</span></span>'


def result(title, badge, ok, tint=MIE, food="#D98A3D"):
    b = (f'<span style="font-size: 11px; font-weight: 600; color: #FFFFFF; background: {BASIL}; border-radius: 99px; padding: 3px 9px; align-self: flex-start">{badge}</span>' if ok else
         f'<span style="font-size: 11px; font-weight: 600; color: {TOMATO}; border: 1.5px solid {TOMATO}; border-radius: 99px; padding: 2px 8px; align-self: flex-start">{badge}</span>')
    return (f'<div class="card" style="display: flex; gap: 10px; padding: 8px; align-items: center">'
            f'<div style="width: 62px; height: 62px; border-radius: 4px; overflow: hidden; flex-shrink: 0">{photo(62, 42, tint, food)}</div>'
            f'<div style="display: flex; flex-direction: column; gap: 5px; min-width: 0"><div class="ys" style="font-size: 15px">{title}</div>{b}</div></div>')


s3 = status() + body(f'''
  {head("Dans mon frigo")}
  <div class="cv" style="font-size: 21px; margin-top: -4px">dis-moi ce que tu as, je te dis quoi cuisiner</div>
  <div class="card" style="padding: 12px; display: flex; flex-wrap: wrap; gap: 6px">
    {fchip("Poireaux")}{fchip("Lardons")}{fchip("Crème")}{fchip("Œufs")}{fchip("Gruyère")}
    <span style="font-size: 12px; padding: 5px 4px; color: {TOMATO}; font-weight: 600">+ ajouter</span>
  </div>
  <h3 class="ys" style="font-size: 18px">6 recettes possibles</h3>
  {result("Quiche poireaux-lardons", "Tu as tout", True)}
  {result("Gratin de poireaux", "Tu as tout", True, SAGE, SAGE_FOOD)}
  {result("Flammekueche", "Il manque : pâte à pain", False, "#EAD3C4", "#C9704A")}''') + tabbar("search")

# ---------- 4. Recette
ingr = ""
for q, n in [("3", "poireaux"), ("20 cl", "de crème fraîche"), ("80 g", "de gruyère râpé"), ("1 pincée", "de muscade")]:
    ingr += (f'<div style="display: flex; gap: 8px; font-size: 14px; padding: 6px 0; border-bottom: 1.5px dashed {GRIDLINE}">'
             f'<strong style="min-width: 64px">{q}</strong><span>{n}</span></div>')

s4 = f'''<div style="position: relative; flex-shrink: 0">
  {status(INK, absolute=True)}
  {photo(216, 140)}
  <button class="iconbtn" aria-label="Retour" style="position: absolute; top: 38px; left: 14px">{ic("back", 20)}</button>
  <button class="iconbtn" aria-label="Enregistrer" style="position: absolute; top: 38px; right: 14px">{ic("bookmark", 20)}</button>
  <div style="position: absolute; right: 10px; bottom: -34px">{stamp(88, ' style="display: block"')}</div>
</div>
<div style="flex-shrink: 0; height: 0; border-top: 1.5px solid {INK}"></div>
''' + body(f'''
  <h2 class="ys" style="font-size: 25px; line-height: 1.1; padding-right: 64px">Le gratin de poireaux de Mamie</h2>
  <div style="display: flex; align-items: center; gap: 8px; font-size: 13px">{av("LM", 28)}<span>par <strong>Léa M.</strong> · 128 l'ont fait</span></div>
  <div style="display: flex; gap: 6px">{pill("45 min", "clock")}{pill("4 pers.")}{pill("Facile")}</div>
  <div style="display: flex; justify-content: space-between; align-items: center">
    <h3 class="ys" style="font-size: 18px">Ingrédients</h3>
    <div style="display: flex; align-items: center; border: 1.5px solid {INK}; border-radius: 99px; background: {CARD}; font-size: 13px">
      <button aria-label="Moins" style="width: 32px; height: 28px; border: 0; background: none">−</button><span style="padding: 0 4px">4 pers.</span><button aria-label="Plus" style="width: 32px; height: 28px; border: 0; background: none">+</button>
    </div>
  </div>
  <div style="display: flex; flex-direction: column; margin-top: -6px">{ingr}</div>
  <div class="cv" style="font-size: 20px; transform: rotate(-2deg); margin-top: -4px">→ Mamie en met toujours un peu plus !</div>''', pad="16px 18px 0") + f'''
<div style="flex-shrink: 0; padding: 12px 18px 18px; background: {CARD}; border-top: 1.5px solid {INK}; display: flex"><button class="btn" style="flex: 1">Lancer le mode cuisine</button></div>'''

# ---------- 5. Mode cuisine
bars = "".join(f'<span style="flex: 1; height: 5px; border-radius: 3px; background: {TOMATO if i < 3 else MIE}"></span>' for i in range(6))
s5 = status() + body(f'''
  <div style="display: flex; align-items: center; justify-content: space-between"><button class="iconbtn" aria-label="Quitter">{ic("close", 20)}</button><span style="font-size: 13px; font-weight: 600">Étape 3 sur 6</span><span style="width: 44px"></span></div>
  <div style="display: flex; gap: 4px">{bars}</div>
  <p class="ys" style="font-size: 27px; line-height: 1.25; margin-top: 8px">Fais fondre les poireaux dans le beurre, à feu doux, avec une pincée de sel.</p>
  <div class="cv" style="font-size: 23px; transform: rotate(-2deg)">surtout ne pas les laisser colorer !</div>
  <div class="card" style="padding: 12px 14px; display: flex; align-items: center; justify-content: space-between">
    <div><div style="font-size: 12px">Minuteur</div><div class="ys" style="font-size: 34px; line-height: 1">12:00</div></div>
    <button class="btn" style="padding: 0 18px; height: 44px">Lancer</button>
  </div>
  <div style="display: flex; gap: 6px; flex-wrap: wrap"><span class="chip">3 poireaux</span><span class="chip">30 g de beurre</span><span class="chip">sel</span></div>
  <div style="margin-top: auto; display: flex; gap: 10px"><button class="btn2" style="flex: 1">Précédent</button><button class="btn" style="flex: 1">Suivant</button></div>
  <div style="font-size: 11px; text-align: center; margin-top: -6px">L'écran reste allumé · dis « suivant » pour avancer</div>''', pad="8px 20px 18px")

# ---------- 6. Je l'ai fait
star_on = ic("star", 28, TOMATO, 2, fill=TOMATO)
star_off = ic("star", 28, INK, 2)
s6 = status() + body(f'''
  {head("Je l'ai fait !", left="close")}
  <div style="position: relative">
    {taped(220, rot=-2, plate=130, tint="#EAD3C4", food="#C9704A")}
    <div style="position: absolute; right: -6px; bottom: -26px">{stamp(104, ' style="display: block; transform: rotate(-10deg)"')}</div>
  </div>
  <div style="margin-top: 14px"><div style="font-size: 12px">Ta version de</div><div class="ys" style="font-size: 19px">La tarte tatin de Léa</div></div>
  <div style="display: flex; gap: 4px" role="img" aria-label="4 étoiles sur 5">{star_on * 4}{star_off}</div>
  <div class="card" style="padding: 10px 12px; font-size: 14px; line-height: 1.4; min-height: 54px">Trop bonne ! J'ai mis un peu moins de sucre et une pincée de fleur de sel.</div>
  <label style="display: flex; align-items: center; gap: 8px; font-size: 13px">{cb(True)}Prévenir Léa que je l'ai faite</label>
  <button class="btn" style="margin-top: auto">Tamponner</button>''', pad="8px 20px 18px")


# ---------- 7. Fil
def post(init, bg, who, what, when, quote, likes, comments, tint, food, rot):
    return f'''<div class="card" style="padding: 12px; display: flex; flex-direction: column; gap: 10px">
    <div style="display: flex; align-items: center; gap: 8px">{av(init, 32, bg)}<div style="font-size: 13px; line-height: 1.3; flex: 1; min-width: 0"><strong>{who}</strong> {what}<div style="font-size: 11px">{when}</div></div></div>
    <div style="position: relative">{taped(150, rot=rot, plate=96, tint=tint, food=food)}<div style="position: absolute; right: 4px; bottom: -12px">{stamp(62, ' style="display: block"')}</div></div>
    <div class="cv" style="font-size: 20px; color: {INK}">« {quote} »</div>
    <div style="display: flex; gap: 16px; font-size: 13px; align-items: center">
      <span style="display: flex; gap: 5px; align-items: center">{ic("heart", 20, TOMATO, 2, fill=TOMATO)}{likes}</span>
      <span style="display: flex; gap: 5px; align-items: center">{ic("chat", 20)}{comments}</span>
      <span style="margin-left: auto">{ic("bookmark", 20)}</span>
    </div></div>'''


s7 = status() + body(f'''
  <div style="display: flex; align-items: center; justify-content: space-between"><h2 class="ys" style="font-size: 26px">Le fil</h2><button class="iconbtn" aria-label="Notifications">{ic("bell", 20)}</button></div>
  <div style="display: flex; border: 1.5px solid {INK}; border-radius: 99px; overflow: hidden; font-size: 13px; font-weight: 600; flex-shrink: 0">
    <span style="flex: 1; text-align: center; padding: 8px; background: {INK}; color: {PAPER}">Mes amis</span><span style="flex: 1; text-align: center; padding: 8px; background: {CARD}">Pour toi</span>
  </div>
  {post("HB", SAGE, "Hugo", "a fait <strong>le gratin de Mamie</strong>", "il y a 2 h", "Je le refais dimanche, promis", 24, 3, MIE, "#D98A3D", -1.5)}
  {post("CL", "#EAD3C4", "Camille", "a publié une recette", "hier", "La soupe de ma grand-mère", 51, 8, SAGE, SAGE_FOOD, 1.5)}''') + tabbar("home")


# ---------- 8. Créer
def field(label, value, flex="1"):
    return (f'<div style="flex: {flex}; min-width: 0; display: flex; flex-direction: column; gap: 5px"><span class="lbl" style="font-size: 11px">{label}</span>'
            f'<div class="card" style="padding: 10px 12px; font-size: 14px; box-shadow: none">{value}</div></div>')


steps = ""
for i, t in enumerate(["Infos", "Ingrédients", "Étapes"]):
    on = i == 0
    steps += (f'<span style="flex: 1; display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: {600 if on else 400}">'
              f'<span style="width: 22px; height: 22px; border-radius: 50%; border: 1.5px solid {INK}; box-sizing: border-box; display: flex; align-items: center; justify-content: center; '
              f'font-size: 11px; background: {TOMATO if on else CARD}; color: {"#FFFFFF" if on else INK}">{i + 1}</span>{t}</span>')

s8 = status() + body(f'''
  {head("Nouvelle recette", left="close")}
  <div style="display: flex; gap: 6px">{steps}</div>
  <div style="height: 150px; border: 2px dashed {INK}; border-radius: 8px; background: rgba(255,253,248,.7); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px">
    {ic("camera", 30)}<span style="font-size: 14px; font-weight: 600">Ajouter une photo</span><span class="cv" style="font-size: 19px">même ratée, c'est la vraie !</span>
  </div>
  {field("Titre", "Tarte aux pommes du dimanche", "0 0 auto")}
  <div style="display: flex; gap: 10px">{field("Temps", "1 h 10")}{field("Portions", "6")}</div>
  <div style="display: flex; flex-direction: column; gap: 6px"><span class="lbl" style="font-size: 11px">Difficulté</span><div style="display: flex; gap: 6px"><span class="chip">Facile</span><span class="chip on">Moyen</span><span class="chip">Chef</span></div></div>
  <div style="display: flex; align-items: center; gap: 8px; font-size: 13px; color: {BASIL}; font-weight: 600">{ic("camera", 18, BASIL)}Importer une fiche papier ou un lien</div>
  <button class="btn" style="margin-top: auto">Suivant</button>''', pad="8px 20px 18px")


# ---------- 9. Courses
def item(t, q, done=False):
    style = "text-decoration: line-through; opacity: .5;" if done else ""
    return (f'<div style="display: flex; align-items: center; gap: 10px; font-size: 14px; padding: 5px 0; {style}">{cb(done)}'
            f'<span style="flex: 1">{t}</span><span style="font-size: 12px">{q}</span></div>')


def sect(t):
    return f'<div class="lbl" style="font-size: 11px; color: {TOMATO}; margin-top: 4px">{t}</div>'


s9 = status() + body(f'''
  <div style="display: flex; align-items: center; justify-content: space-between"><h2 class="ys" style="font-size: 26px">Mes courses</h2><button class="iconbtn" aria-label="Partager la liste">{ic("plus", 20)}</button></div>
  <div class="cv" style="font-size: 21px; margin-top: -6px">pour 3 recettes cette semaine</div>
  <div style="display: flex; gap: 6px; overflow: hidden"><span class="chip on">Gratin</span><span class="chip on">Quiche</span><span class="chip on">Tatin</span></div>
  <div class="card" style="padding: 10px 14px; display: flex; flex-direction: column; gap: 2px">
    {sect("Fruits & légumes")}
    {item("Poireaux", "6")}
    {item("Pommes", "1 kg", True)}
    {item("Échalote", "1")}
    {sect("Crèmerie")}
    {item("Crème fraîche", "40 cl")}
    {item("Gruyère râpé", "150 g", True)}
    {item("Beurre doux", "250 g")}
    {sect("Épicerie")}
    {item("Pâte brisée", "1")}
  </div>''') + tabbar("list")


# ---------- 10. Profil
def stat(n, t):
    return f'<div class="card" style="flex: 1; padding: 8px 6px; text-align: center; box-shadow: none"><div class="ys" style="font-size: 20px">{n}</div><div style="font-size: 11px">{t}</div></div>'


def thumb(t, tint, food, rot):
    return (f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px">{taped(96, rot=rot, plate=62, tint=tint, food=food, tape_left="28%")}'
            f'<div class="ys" style="font-size: 13px">{t}</div></div>')


s10 = status() + body(f'''
  <div style="display: flex; align-items: center; gap: 14px; margin-top: 4px">
    {av("LM", 72)}
    <div style="min-width: 0"><h2 class="ys" style="font-size: 24px">Léa Martin</h2><div style="font-size: 13px">@lea.cuisine · Lyon</div></div>
  </div>
  <div class="cv" style="font-size: 21px">je cuisine comme ma grand-mère, mais en plus rapide</div>
  <div style="display: flex; gap: 8px">{stat("42", "recettes")}{stat("318", "fois faites")}{stat("1,2 k", "abonnés")}</div>
  <div style="display: flex; gap: 18px; font-size: 14px; border-bottom: 1.5px solid {INK}">
    <span style="padding-bottom: 8px; border-bottom: 3px solid {TOMATO}; font-weight: 600; margin-bottom: -1.5px">Mon carnet</span><span style="padding-bottom: 8px">Tamponnées</span><span style="padding-bottom: 8px">Favoris</span>
  </div>
  <div style="display: flex; gap: 14px">{thumb("Gratin de Mamie", MIE, "#D98A3D", -2)}{thumb("Tarte tatin", "#EAD3C4", "#C9704A", 2)}</div>''') + tabbar("user")


def _main():
    WHICH, OUT = sys.argv[1], sys.argv[2]
    if WHICH == "1":
        title, kicker, sub = "Découvrir & cuisiner", "DA retenue · écrans 1 à 5", "Bienvenue, accueil, « dans mon frigo », fiche recette, mode cuisine. Fond carnet (texture C), tampon O8, Young Serif, Work Sans, Caveat."
        phones = [phone(s1, "Bienvenue", "logo empilé, réservé à la connexion", sec=-1), phone(s2, "Accueil", "tampon seul à gauche dans la barre", sec=0),
                  phone(s3, "Dans mon frigo", "recettes avec ce qu'on a", sec=0), phone(s4, "Fiche recette", "tache de café : recette souvent faite", sec=1, stain=True),
                  phone(s5, "Mode cuisine", "une étape à la fois, gros texte", sec=1)]
    else:
        title, kicker, sub = "Partager & s'organiser", "DA retenue · écrans 6 à 10", "Je l'ai fait, le fil des amis, créer une recette, liste de courses, profil."
        phones = [phone(s6, "Je l'ai fait", "on tamponne la recette d'un ami", sec=1), phone(s7, "Le fil", "ce que tes amis cuisinent", sec=0),
                  phone(s8, "Créer une recette", "photo, infos, import", sec=3), phone(s9, "Liste de courses", "rangée par rayon", sec=2),
                  phone(s10, "Profil", "le carnet de chacun", sec=3)]

    W, H = 1980, 1080
    html = HEAD.format(title=f"{NAME}, {title}") + f'''<div style="width: {W}px; height: {H}px; box-sizing: border-box; padding: 56px 60px; background: {PAPER}; color: {INK}; font-family: 'Work Sans', sans-serif; display: flex; flex-direction: column; gap: 28px">
      <div style="display: flex; flex-direction: column; gap: 8px"><div class="lbl">{kicker}</div><h1 class="ys" style="font-size: 40px">{title}</h1><p style="font-size: 15px">{sub}</p></div>
      <div style="display: flex; gap: 40px; align-items: flex-start">
    {"".join(phones)}
      </div>
    </div>
    ''' + TAIL.format(w=W, h=H)
    open(OUT, "w").write(html)
    print(WHICH, len(html))


if __name__ == "__main__":
    _main()
