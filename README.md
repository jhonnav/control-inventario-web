# Stock Pilot - Control de inventario

Aplicación web local para controlar productos, entradas, salidas y stock bajo.

**Tecnologías:** Angular, Express, SQLite (`node:sqlite`), Docker, Docker Compose y Nginx.

## Requisitos

Para ejecución local:

- Node.js 22.22.3 o superior de la línea 22, o una versión compatible con Angular 22 (ver https://angular.dev/reference/versions).
- npm y Git.

Para ejecución con Docker:

- Docker Desktop instalado.
- Docker Compose disponible.

## 1. API

```bash
cd api
npm ci
cp .env.example .env
npm start
```

En CMD de Windows usa:

```cmd
copy .env.example .env
```

La API queda en http://localhost:3000/api/productos.

La base de datos y las tablas se crean al iniciar mediante las migraciones de `api/migrations`.

## 2. Frontend (en otra terminal)

```bash
cd web
npm ci
npm start
```

Abre http://localhost:4200.

## 3. Ejecución con Docker

El proyecto incluye Dockerfiles independientes para el frontend y el backend, además de un archivo `docker-compose.yml` para administrar ambos servicios.

Desde la carpeta raíz del proyecto, ejecuta:

### Construir e iniciar los servicios

```bash
docker compose up -d --build
```

### Verificar los contenedores

```bash
docker compose ps
```

La aplicación estará disponible en:

- Frontend: http://localhost:8080
- API: http://localhost:3000
- Verificación de salud: http://localhost:3000/api/salud

### Administración de los servicios

Consultar registros:

```bash
docker compose logs -f
```

Reiniciar los servicios:

```bash
docker compose restart
```

Detener los servicios:

```bash
docker compose stop
```

Iniciar los servicios detenidos:

```bash
docker compose start
```

Detener y eliminar los contenedores:

```bash
docker compose down
```

## 4. Arquitectura de despliegue

La aplicación se ejecuta mediante dos servicios contenerizados:

- **Frontend:** Angular compilado y servido mediante Nginx.
- **Backend:** API REST desarrollada con Express y Node.js.
- **Base de datos:** SQLite, almacenada en un volumen persistente de Docker.

Nginx sirve la aplicación web y redirige las solicitudes que comienzan con `/api/` hacia el backend.

## 5. Persistencia de datos

Docker Compose utiliza un volumen denominado `stockpilot_datos` para almacenar la base de datos SQLite.

Esto permite conservar los registros aunque los contenedores se reinicien o se eliminen y vuelvan a crear.

**Importante:** no utilizar `docker compose down -v` si se desea conservar la información, ya que elimina también los volúmenes asociados.

## 6. Configuración

| Variable (`api/.env`) | Uso                                       | Valor por defecto       |
| --------------------- | ----------------------------------------- | ----------------------- |
| `HOST`                | Interfaz de red                           | `127.0.0.1`             |
| `PORT`                | Puerto de la API                          | `3000`                  |
| `DB_ARCHIVO`          | Archivo SQLite, relativo a `api`          | `inventario.db`         |
| `CORS_ORIGIN`         | Orígenes autorizados, separados por comas | `http://localhost:4200` |

La dirección de la API para el frontend en ejecución local está en `web/public/config.js`.

Para Docker se utiliza `web/config.docker.js`, que configura la dirección relativa `/api` y permite la comunicación mediante Nginx.

## 7. Restricciones

- El código es único (letras sin tilde, números, `-` y `_`).
- El stock cambia solo mediante entradas y salidas, y nunca es negativo ni mayor que 999999.
- Cada cambio de stock queda en el historial, incluido el saldo inicial.
- Cada producto tiene un stock mínimo. Estados: Agotado (0), Stock bajo (hasta el mínimo) y Disponible.
- Solo se elimina un producto sin stock. Es una baja lógica: el historial se conserva y el código no se reutiliza.

## 8. API

| Método | Ruta                                 | Función                       |
| ------ | ------------------------------------ | ----------------------------- |
| GET    | `/api/categorias`                    | Listar categorías             |
| GET    | `/api/productos`                     | Listar productos              |
| GET    | `/api/productos/:codigo`             | Consultar un producto         |
| POST   | `/api/productos`                     | Registrar                     |
| PUT    | `/api/productos/:codigo`             | Editar (sin cantidad)         |
| DELETE | `/api/productos/:codigo`             | Dar de baja                   |
| GET    | `/api/productos/:codigo/movimientos` | Historial                     |
| POST   | `/api/productos/:codigo/movimientos` | Registrar entrada o salida    |
| GET    | `/api/salud`                         | Verificar el estado de la API |

## 9. Pruebas

Backend:

```bash
cd api
npm test
```

Frontend:

```bash
cd web
npm test -- --watch=false
```

## 10. Datos de una versión anterior

Para conservar un `inventario.db` antiguo, haz primero una copia de respaldo y colócalo en `api/`.

La migración lo convierte al nuevo modelo al iniciar.
