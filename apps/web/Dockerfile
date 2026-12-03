# Site-ul static, servit de nginx. Etapa 1: Astro generează HTML/CSS/JS în dist/.
# Etapa 2: doar fișierele generate + nginx (imagine de ~20 MB, fără Node.js).
FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci -w apps/web --include-workspace-root=false
COPY apps/web apps/web
# „/” = API-ul e pe același domeniu (nginx trimite /api către containerul api)
ARG PUBLIC_API_URL=/
ARG PUBLIC_SITE_URL=http://localhost:8080
ENV PUBLIC_API_URL=$PUBLIC_API_URL PUBLIC_SITE_URL=$PUBLIC_SITE_URL
RUN npm run build -w apps/web

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
# transformăm lista de redirect-uri Netlify (public/_redirects) în reguli nginx, ca să nu le scriem de două ori
RUN awk '!/^#/ && NF>=2 { printf "location = %s { return 301 %s; }\n", $1, $2 }' /usr/share/nginx/html/_redirects > /etc/nginx/redirects.conf
EXPOSE 80
