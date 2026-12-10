
FROM node:22-bookworm-slim

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev

# Copiar el código del backend
COPY src/ ./src/

# Copiar las migraciones de SQLite
COPY migrations/ ./migrations/

# Copiar las migraciones de PostgreSQL
COPY migrations-postgres/ ./migrations-postgres/

# Crear directorio para la base de datos
RUN mkdir -p /data && chown -R node:node /data

USER node

ENV HOST=0.0.0.0
ENV PORT=3000
ENV DB_ARCHIVO=/data/inventario.db

EXPOSE 3000

CMD ["npm", "start"]
