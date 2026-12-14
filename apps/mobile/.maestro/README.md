# Scénarios de bout en bout (Maestro)

Les parcours clés de la spec (docs/SPEC.md §10) :

| Fichier                     | Parcours                                                      |
| --------------------------- | ------------------------------------------------------------- |
| `p1-premier-lancement.yaml` | P1 · création du carnet, goûts, envies, proches, accueil      |
| `p3-cuisiner.yaml`          | P3 · recherche, fiche, mode cuisine, « Je l'ai fait », tampon |
| `p4-publier.yaml`           | P4 · création guidée, aperçu, publication, puis suppression   |
| `p5-courses.yaml`           | P5 · ajout depuis une fiche, liste par rayon, cocher, vider   |

Ils se lancent sur un téléphone Android branché en USB (débogage USB activé) ou un émulateur, avec l'app
installée (build `development` ou `preview`, voir [docs/DEPLOIEMENT.md](../../../docs/DEPLOIEMENT.md) § 3) et une API
qui contient le référentiel et les recettes @feuillete (`pnpm db:seed`).

```bash
curl -fsSL "https://get.maestro.mobile.dev" | bash          # installe Maestro (Java 17 ou plus)
cd apps/mobile
maestro test .maestro/p1-premier-lancement.yaml             # crée un compte neuf à chaque passage
maestro test -e EMAIL=ton@email.fr -e PASSWORD=… .maestro/  # P3 à P5 avec un compte existant
```

P1 crée un compte `maestro.<chiffres>@example.test` à chaque passage : à lancer sur une API de dev ou de test,
pas sur celle de production. P3 tamponne le gratin de poireaux, P4 supprime la recette qu'il publie et P5 vide la liste.

Les écrans sont repérés par leurs textes et leurs libellés d'accessibilité : un libellé renommé dans l'app doit l'être ici.
Écrits en phase 7 sans émulateur disponible : à faire passer une première fois sur un téléphone et à ajuster.
