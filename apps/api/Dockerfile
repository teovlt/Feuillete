# Image de production de l'API. À construire depuis la racine du monorepo :
#   docker build -f apps/api/Dockerfile -t feuillete-api .
# Au démarrage : migrations, données de départ (idempotent), puis le serveur.

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /app

# Scripts npm ignorés (husky…) : esbuild et sharp prennent leurs binaires dans les paquets optionnels.
# Le mode « hoisted » du dépôt (pour Metro) installe tout le monorepo, Expo compris : l'image prend `pnpm deploy`.
# Seulement les manifestes : l'installation reste en cache tant que les dépendances ne changent pas.
FROM base AS manifests
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY packages/config/package.json packages/config/

FROM manifests AS build
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile --ignore-scripts --filter @feuillete/api...
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter @feuillete/api build

# Dépendances de production de l'API seule, sans le reste du monorepo.
FROM build AS prod-deps
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm --filter @feuillete/api deploy --prod --ignore-scripts --config.node-linker=isolated /out

FROM node:24-slim AS runtime
ENV NODE_ENV=production PORT=4000 HOST=0.0.0.0 UPLOAD_DIR=/data/uploads
WORKDIR /app
COPY --from=prod-deps /out/node_modules apps/api/node_modules
COPY --from=build /app/apps/api/dist apps/api/dist
COPY apps/api/drizzle apps/api/drizzle
COPY apps/api/seed-photos apps/api/seed-photos
COPY apps/api/package.json apps/api/
COPY apps/api/docker/entrypoint.sh /usr/local/bin/feuillete-entrypoint
RUN chmod +x /usr/local/bin/feuillete-entrypoint && mkdir -p /data/uploads && chown -R node:node /data
USER node
WORKDIR /app/apps/api
VOLUME ["/data/uploads"]
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["feuillete-entrypoint"]
