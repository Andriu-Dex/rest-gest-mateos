# RestGest Mateos

Sistema web responsive para la gestión operativa y administrativa de **Restaurante Mateos**. Implementado como monorepo con frontend en React + Material UI, API REST en NestJS, ORM Prisma y base de datos PostgreSQL 18, con integración continua automatizada en GitHub Actions.

---

## Características implementadas

- **Autenticación segura basada en sesiones persistentes:** inicio de sesión interno (sin registro público), contraseñas y refresh tokens cifrados con **Argon2id**, tokens JWT almacenados exclusivamente en cookies `HttpOnly` (`rg_access` con vigencia de 15 minutos y `rg_refresh` rotatorio de 7 días) y revocación de sesiones en base de datos (`AuthSession`).
- **Control de acceso basado en roles (RBAC):** diferenciación entre `ADMIN` y `STAFF` validada en backend (`JwtAuthGuard`, `RolesGuard`) y reflejada en la navegación protegida del frontend (`/login`, `/`, `/admin/users`, `/admin/branches`).
- **Gestión de usuarios:** creación de cuentas, edición de perfil, cambio de rol, activación/desactivación lógica (`isActive`), restablecimiento de contraseña y asignación múltiple de sucursales.
- **Control multi-sucursal:** administración de sucursales por `ADMIN` y visibilidad restringida a las sucursales activas asignadas para usuarios `STAFF` (`BranchAccessService`).
- **API documentada y monitoreo:** documentación OpenAPI/Swagger en `/api/docs`, validación estricta de entrada (`ValidationPipe` y Zod) y endpoint de salud (`/api/health`) con verificación de conectividad a PostgreSQL.
- **Integración continua (CI):** pipeline automatizado en GitHub Actions que ejecuta instalación reproducible, generación de Prisma Client, migraciones, `typecheck`, `lint`, `build`, pruebas unitarias y pruebas E2E contra un contenedor PostgreSQL 18.

---

## Stack tecnológico

| Capa | Tecnologías |
|---|---|
| **Frontend** | React 19, TypeScript, Vite, Material UI (MUI v7), React Router, TanStack Query, React Hook Form, Zod |
| **Backend** | NestJS 11, TypeScript, Prisma ORM 7 (`@prisma/adapter-pg`), Argon2id, JWT, Cookie Parser, Swagger/OpenAPI |
| **Base de datos** | PostgreSQL 18 |
| **Calidad y pruebas** | Vitest (unitarias y E2E con Supertest), ESLint, Oxlint, Prettier |
| **Infraestructura y CI** | Docker Compose, npm workspaces, GitHub Actions |

---

## Estructura del repositorio

```text
.github/workflows/    Pipeline de integración continua (ci.yml)
apps/
  web/                Aplicación SPA en React, TypeScript, Vite y Material UI
  api/                API REST en NestJS, Prisma ORM, migraciones y pruebas E2E
infra/
  docker/             Orquestación de PostgreSQL 18 mediante Docker Compose
docs/                 Documentación funcional y de referencia del proyecto
reports/technical/    Reportes técnicos de verificación, CI y arquitectura
```

---

## Requisitos

- **Node.js `24.19.x`** (versión fijada en `.node-version` y `package.json`).
- **npm `11.17.x`** (gestor de paquetes declarado en `packageManager`).
- **Docker Desktop** con Docker Engine y Docker Compose activos (para entorno local con PostgreSQL).

---

## Variables de entorno

Copie `.env.example` como `.env` en la raíz del proyecto para desarrollo local y utilice credenciales seguras en cualquier entorno desplegado. El archivo `.env` está excluido del control de versiones.

| Variable | Finalidad | Valor de ejemplo |
|---|---|---|
| `API_PORT` | Puerto HTTP de la API | `3000` |
| `WEB_PORT` | Puerto del servidor de desarrollo web | `5173` |
| `DATABASE_URL` | Cadena de conexión de Prisma a PostgreSQL | Véase `.env.example` |
| `POSTGRES_DB` | Nombre de la base de datos local | `restgest_mateos` |
| `POSTGRES_USER` | Usuario de PostgreSQL | `restgest` |
| `POSTGRES_PASSWORD` | Contraseña local de PostgreSQL | Véase `.env.example` |
| `POSTGRES_PORT` | Puerto publicado en el host | `5433` |
| `JWT_ACCESS_SECRET` | Secreto para firma de access tokens (mínimo 32 caracteres) | Véase `.env.example` |
| `JWT_REFRESH_SECRET` | Secreto independiente para refresh tokens (mínimo 32 caracteres) | Véase `.env.example` |
| `NODE_ENV` | Entorno de ejecución (`development`, `test`, `production`) y política `secure` de cookies | `development` |
| `DEV_ADMIN_USERNAME` | Usuario del administrador inicial en el seed local | `admin` |
| `DEV_ADMIN_FIRST_NAME` | Nombre del administrador inicial en el seed local | `Administrador` |
| `DEV_ADMIN_LAST_NAME` | Apellido del administrador inicial en el seed local | `Local` |
| `DEV_ADMIN_PASSWORD` | Contraseña requerida solo para ejecutar el seed local (10–128 caracteres) | Sin valor por defecto |

> En producción, configure `NODE_ENV=production`, secretos JWT independientes y robustos mediante el gestor de variables de su plataforma de despliegue, y sirva la aplicación sobre HTTPS.

---

## Instalación y base de datos

### 1. Levantar PostgreSQL local

El puerto local configurado en Docker Compose es `5433` (mapeado al `5432` interno del contenedor) para evitar conflictos con instancias locales existentes:

```bash
docker compose --env-file .env -f infra/docker/compose.yaml up -d
docker compose --env-file .env -f infra/docker/compose.yaml ps
```

Si no se creó `.env`, Compose utiliza los valores locales predeterminados equivalentes a `.env.example`. Para detener el contenedor manteniendo el volumen de datos:

```bash
docker compose -f infra/docker/compose.yaml down
```

### 2. Instalar dependencias y preparar Prisma

Desde la raíz del monorepo:

```bash
npm ci
npm run prisma:generate --workspace api
npm run prisma:deploy --workspace api
```

`npm ci` instala las versiones exactas definidas en `package-lock.json` para garantizar entornos reproducibles. Utilice `npm install` únicamente cuando modifique dependencias de forma deliberada.

### 3. Crear usuario administrador inicial (solo desarrollo)

No existe registro público de usuarios. Para inicializar el primer administrador en una base de desarrollo vacía, defina `DEV_ADMIN_PASSWORD` en `.env` (entre 10 y 128 caracteres) y ejecute:

```bash
npm run prisma:seed:dev --workspace api
```

El script de seed está bloqueado automáticamente cuando `NODE_ENV=production` y no incluye contraseñas predefinidas en el código fuente.

---

## Ejecución

### Desarrollo local

Con PostgreSQL activo, inicie ambos servicios desde la raíz en terminales separadas:

```bash
npm run dev:api
npm run dev:web
```

Servicios disponibles:

- **Aplicación web:** `http://localhost:5173` (ruta inicial de acceso: `/login`)
- **Health check API:** `http://localhost:3000/api/health`
- **Documentación Swagger:** `http://localhost:3000/api/docs`

Durante el desarrollo, Vite redirige las solicitudes `/api` hacia la API local.

### Compilación y ejecución en producción

Desde la raíz del proyecto:

```bash
npm run build
npm run prisma:deploy --workspace api
npm run start:prod --workspace api
```

- `npm run build` compila los workspaces `apps/web` (`dist/`) y `apps/api` (`dist/`).
- `npm run start:prod --workspace api` ejecuta el servidor NestJS compilado (`node dist/main.js`).

---

## Seguridad y modelo de sesiones

- Las credenciales se validan con **Argon2id** (`10` a `128` caracteres por contraseña).
- Los tokens JWT se entregan únicamente en cookies `HttpOnly` (`rg_access` y `rg_refresh`, con `sameSite=lax` y `secure=true` cuando `NODE_ENV=production`).
- La aplicación frontend no almacena tokens en `localStorage`, `sessionStorage` ni `IndexedDB`; la sesión activa se resuelve contra `GET /api/auth/me`.
- Los endpoints administrativos están protegidos con `JwtAuthGuard` y `RolesGuard`, y el acceso por sucursal se valida en servidor mediante `BranchAccessService`.

---

## Calidad, pruebas y CI/CD

Comandos de verificación desde la raíz:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Las pruebas end-to-end de la API requieren PostgreSQL en ejecución y `DATABASE_URL` configurada:

```bash
npm run test:e2e
```

La suite E2E levanta la aplicación NestJS y verifica el health check contra PostgreSQL junto con los flujos reales de autenticación, rotación/revocación de refresh tokens, cambio de contraseña, RBAC y acceso por sucursales.

Estos controles se ejecutan automáticamente mediante **GitHub Actions** (`.github/workflows/ci.yml`) en cada `push` y `pull_request` hacia las ramas `main` y `develop`, incluyendo un service container efímero de PostgreSQL 18.

---

## Prisma y migraciones

La configuración de Prisma reside en `apps/api`. Las migraciones actuales gestionan usuarios (`User`), roles (`UserRole`: `ADMIN`, `STAFF`), sucursales (`Branch`), asignaciones (`UserBranch`) y sesiones persistentes (`AuthSession`).

```bash
npm run prisma:generate --workspace api
npm run prisma:migrate --workspace api
npm run prisma:deploy --workspace api
```

Utilice `prisma:migrate` para crear migraciones en desarrollo y `prisma:deploy` para aplicar migraciones existentes en CI y entornos desplegados. No sustituya el historial de migraciones por `prisma db push`.

---

## Documentación técnica adicional

Los reportes de verificación, endurecimiento de línea base, configuración de CI e implementación del módulo de autenticación y sucursales se encuentran disponibles en `reports/technical/`.
