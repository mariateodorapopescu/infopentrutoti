# nginx cu configurația noastră + redirect-urile vechilor pagini .html
FROM nginx:1.30-alpine
COPY deploy/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY apps/web/public/_redirects /tmp/_redirects
# transformăm lista de redirect-uri (format Netlify) în reguli nginx, ca să nu o scriem de două ori
RUN awk '!/^#/ && NF>=2 { printf "location = %s { return 301 %s; }\n", $1, $2 }' /tmp/_redirects > /etc/nginx/redirects.conf && rm /tmp/_redirects
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/health >/dev/null || exit 1
