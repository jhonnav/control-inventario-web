
# Primera etapa: compilación de Angular
FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

# Segunda etapa: servidor web Nginx
FROM nginx:alpine

# Configuración personalizada de Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copiar archivos compilados de Angular
COPY --from=build /app/dist/web/browser/ /usr/share/nginx/html/

# Sustituir la configuración local por la de Docker
COPY config.docker.js /usr/share/nginx/html/config.js

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
