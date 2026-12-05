# Site-ul Astro, randat pe server (SSR) de Node. nginx (deploy/nginx) stă în fața lui.
# Etapa 1: build. Etapa 2: doar rezultatul build-ului + dependențele de producție.
FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/web --include-workspace-root=false
COPY apps/web apps/web
ARG PUBLIC_SITE_URL=http://localhost:8090
ENV PUBLIC_SITE_URL=$PUBLIC_SITE_URL
RUN npm run build -w apps/web

FROM node:22-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci --omit=dev -w apps/web --include-workspace-root=false

FROM node:22-alpine
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
WORKDIR /app
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=build /repo/apps/web/dist ./dist
USER node
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:4321/despre >/dev/null || exit 1
CMD ["node", "dist/server/entry.mjs"]
