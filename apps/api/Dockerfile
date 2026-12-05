# Imagine Docker pentru API, construită în etape („multi-stage build”):
#  1. „deps”  – doar dependențele de producție (fără TypeScript, Vitest etc.)
#  2. „build” – compilează TypeScript în JavaScript
#  3. finală  – Node + dependențele + codul compilat, fără sursele TypeScript și fără uneltele de build.
# Se construiește din rădăcina repo-ului:  docker build -f apps/api/Dockerfile .

FROM node:22-alpine AS manifests
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/

FROM manifests AS deps
RUN npm ci --omit=dev -w apps/api --include-workspace-root=false

FROM manifests AS build
RUN npm ci -w apps/api --include-workspace-root=false
COPY apps/api apps/api
RUN npm run build -w apps/api

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=build /repo/apps/api/package.json ./
COPY --from=build /repo/apps/api/dist ./dist
COPY --from=build /repo/apps/api/drizzle ./drizzle
# articolele și imaginile inițiale (încărcate o singură dată, la prima pornire)
COPY --from=build /repo/apps/api/seed ./seed
# imaginile încărcate din /admin stau într-un volum Docker, ca să nu se piardă la actualizări
RUN mkdir -p /data/uploads && chown node:node /data/uploads
ENV UPLOAD_DIR=/data/uploads
VOLUME /data/uploads
# nu rulăm ca root: dacă cineva ar compromite procesul, ar avea drepturi minime
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8787/health || exit 1
CMD ["node", "dist/server.js"]
