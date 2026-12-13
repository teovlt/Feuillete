#!/bin/sh
# Démarrage de l'API en production : migrations, données de départ, serveur.
set -e

node dist/migrate.js

# Référentiel d'ingrédients et recettes @feuillete : idempotent, désactivable avec SEED_ON_START=false.
if [ "${SEED_ON_START:-true}" != "false" ]; then
  node dist/seed.js
fi

exec node dist/server.js
