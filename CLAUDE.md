# Feuilleté : consignes pour Claude Code

Refonte de l'ancienne app web TuppaGram (dans `legacy/`) en app Android Expo + API Fastify, monorepo pnpm + Turborepo.
Pour reprendre le travail : lire d'abord [docs/PHASE-8.md](docs/PHASE-8.md) (phase en cours : publication sur Google Play,
ce qui est en ligne et ce qui reste), [docs/PHASE-7.md](docs/PHASE-7.md) § 2 pour installer un nouvel ordinateur,
puis au besoin [README.md](README.md), [docs/REFONTE.md](docs/REFONTE.md), [docs/SPEC.md](docs/SPEC.md) et [docs/DA.md](docs/DA.md).
Pour l'app : suivre aussi [apps/mobile/AGENTS.md](apps/mobile/AGENTS.md) (Expo SDK 58, doc versionnée, `npx expo install`).

## Règles

- Répondre en français.
- **Validation par phase** : finir une phase, la présenter, attendre le « go » explicite avant la suivante.
  Ne jamais écrire qu'une phase est validée sans que l'utilisateur l'ait dit ; noter l'avancement dans le tableau
  de docs/REFONTE.md § 7.
- `main` est la branche de Feuilleté (depuis le 14/12/2026) et c'est elle que Dokploy déploie : un push sur `main`
  met l'API en production. Travailler sur une branche courte coupée depuis `main`, fusionnée en avance rapide après
  test. Commiter et pousser seulement quand c'est demandé. L'ancienne app web reste dans `legacy/` et au tag `tuppagram-v1`.
- Avant de dire qu'un travail est fini : `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`
  au vert, et un test de bout en bout de ce qui a changé (web sur la vraie API, téléphone quand c'est possible).
- Ports de dev : Postgres 5433, API 4000. Ne pas arrêter les conteneurs Docker d'autres projets.
- Les comptes et mots de passe de démo ne servent qu'en local ; ne pas les recopier ailleurs que dans le seed.
- Si `pnpm typecheck` signale des routes inconnues : `rm -rf apps/mobile/.expo/types` (types générés périmés).
