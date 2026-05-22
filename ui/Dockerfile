FROM node:20-alpine AS minifier

WORKDIR /work

COPY ui/ ./

RUN npm install terser@5.39.0 --no-save \
  && find . -name "*.js" ! -path "*/node_modules/*" \
       -exec ./node_modules/.bin/terser {} --compress --mangle --output {} \;

FROM nginx:1.27-alpine

COPY ui/nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=minifier /work/ /usr/share/nginx/html/

EXPOSE 80
