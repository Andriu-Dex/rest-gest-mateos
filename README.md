# RestGest Mateos

Base técnica anticipada del sistema web responsive de Restaurante Mateos. Este repositorio es un monorepo con una aplicación React y una API NestJS. El bootstrap no representa el cierre formal de la actividad 3.1 ni incluye lógica funcional del restaurante.

## Requisitos

- Node.js 24.19.x. La versión de referencia está fijada en `.node-version`.
- npm 11.17.x.
- Docker Desktop con Docker Engine y Docker Compose activos.

El repositorio utiliza npm workspaces para administrar `apps/web` y `apps/api`, con npm 11.17.0 declarado como gestor de referencia en el `package.json` raíz.

## Estructura

```text
apps/
  web/       React, TypeScript y Vite
  api/       NestJS y Prisma
infra/
  docker/    PostgreSQL 18 mediante Docker Compose
docs/        Gestión documental y fuentes de referencia
```

## Variables de entorno

Copie `.env.example` como `.env` para desarrollo local y cambie la contraseña de ejemplo cuando corresponda. El archivo `.env` está ignorado por Git.

| Variable | Finalidad | Valor de ejemplo |
|---|---|---|
| `API_PORT` | Puerto de la API | `3000` |
| `WEB_PORT` | Puerto del servidor de desarrollo web | `5173` |
| `DATABASE_URL` | Conexión de Prisma a PostgreSQL | Véase `.env.example` |
| `POSTGRES_DB` | Nombre de la base local | `restgest_mateos` |
| `POSTGRES_USER` | Usuario local de PostgreSQL | `restgest` |
| `POSTGRES_PASSWORD` | Contraseña exclusiva de desarrollo | Véase `.env.example` |
| `POSTGRES_PORT` | Puerto de PostgreSQL publicado en el equipo | `5433` |
| `JWT_ACCESS_SECRET` | Firma de access tokens (mínimo 32 caracteres) | Véase `.env.example` |
| `JWT_REFRESH_SECRET` | Firma independiente de refresh tokens (mínimo 32 caracteres) | Véase `.env.example` |
| `NODE_ENV` | Entorno de ejecución y política `secure` de cookies | `development` |
| `DEV_ADMIN_PASSWORD` | Contraseña requerida solo para el seed local opcional | Sin valor |

## Instalación

Desde la raíz:

```bash
npm ci
npm run prisma:generate --workspace api
npm run prisma:deploy --workspace api
```

`npm ci` utiliza exclusivamente `package-lock.json`, elimina instalaciones inconsistentes de dependencias y reconstruye el entorno reproduciblemente. Utilice `npm install` solo cuando vaya a modificar dependencias y actualizar el lockfile deliberadamente.

## PostgreSQL

El puerto local documentado es `5433`; dentro del contenedor PostgreSQL utiliza `5432`. Se evita así interferir con instalaciones locales que ya utilicen el puerto estándar.

```bash
docker compose --env-file .env -f infra/docker/compose.yaml up -d
docker compose --env-file .env -f infra/docker/compose.yaml ps
```

Si no se creó `.env`, Compose utiliza valores locales predeterminados equivalentes a `.env.example`.

Para detener el contenedor sin eliminar el volumen:

```bash
docker compose -f infra/docker/compose.yaml down
```

## Ejecución

Con PostgreSQL disponible, ejecute cada aplicación en una terminal desde la raíz:

```bash
npm run dev:api
npm run dev:web
```

- Web: `http://localhost:5173`
- Health API: `http://localhost:3000/api/health`
- Swagger: `http://localhost:3000/api/docs`

Durante desarrollo, Vite redirige `/api` hacia la API local. La pantalla inicial muestra si la API y PostgreSQL están disponibles.

## Calidad y pruebas

```bash
npm run build
npm run typecheck
npm run lint
npm run test
```

Estos mismos comandos se ejecutan automáticamente mediante GitHub Actions en cada `push` a `main` o `develop` y en pull requests dirigidos a cualquiera de esas ramas. CI también levanta un service container efímero PostgreSQL 18 y ejecuta la prueba E2E de infraestructura.

Las pruebas end-to-end de la API requieren PostgreSQL y `DATABASE_URL`:

```bash
npm run test:e2e
```

La prueba inicia NestJS dentro del proceso de pruebas y consulta `GET /api/health`. El endpoint ejecuta `SELECT 1` mediante Prisma, por lo que PostgreSQL debe estar disponible y `DATABASE_URL` debe apuntar a esa instancia.

## Autenticación local

No existe registro público. Para crear el primer administrador en una base de desarrollo vacía, defina `DEV_ADMIN_PASSWORD` en `.env` con entre 10 y 128 caracteres y ejecute manualmente:

```bash
npm run prisma:seed:dev --workspace api
```

El seed no contiene contraseñas, no se ejecuta automáticamente y está bloqueado cuando `NODE_ENV=production`. Puede personalizar `DEV_ADMIN_USERNAME`, `DEV_ADMIN_FIRST_NAME` y `DEV_ADMIN_LAST_NAME`. Después, inicie API y web y acceda a `http://localhost:5173/login`.

La sesión utiliza las cookies HttpOnly `rg_access` y `rg_refresh`. El access token dura 15 minutos y el refresh token 7 días; la aplicación no almacena JWT en `localStorage`, `sessionStorage` ni `IndexedDB`.

## Prisma y migraciones

Prisma está ubicado en `apps/api`. La primera migración crea usuarios, roles `ADMIN`/`STAFF`, sucursales, asignaciones y sesiones de autenticación.

```bash
npm run prisma:generate --workspace api
npm run prisma:migrate --workspace api
npm run prisma:deploy --workspace api
```

Use `prisma:migrate` para crear migraciones durante desarrollo y `prisma:deploy` para aplicar migraciones existentes en CI y otros entornos reproducibles. No sustituya migraciones por `prisma db push`.
