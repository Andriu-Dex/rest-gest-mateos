# Implementación 3.2 — Autenticación, usuarios, roles y sucursales

## 1. Estado

COMPLETADO CON OBSERVACIONES

Se implementó y verificó localmente el primer vertical slice funcional de RestGest Mateos: persistencia PostgreSQL, migración Prisma, API NestJS con autenticación y autorización, interfaz React y pruebas automatizadas. No se realizó commit ni push, conforme al plan.

Las observaciones no bloqueantes son el warning de tamaño del bundle inicial de Vite y tareas de endurecimiento operativo descritas al final del reporte.

## 2. Alcance implementado

- Autenticación interna con `username` y contraseña, sin registro público.
- Roles aprobados exclusivamente: `ADMIN` y `STAFF`.
- Administración de usuarios por `ADMIN`: consulta, creación, edición, activación/desactivación, cambio de rol, asignación de sucursales y restablecimiento de contraseña.
- Administración de sucursales por `ADMIN` y consulta filtrada para `STAFF`.
- Sesiones persistentes con access JWT, refresh JWT rotatorio y revocación.
- Cambio de contraseña propio y cierre de sesión.
- Autorización reutilizable por sucursal.
- Rutas React `/login`, `/`, `/admin/users` y `/admin/branches`.
- Protección de rutas por sesión y rol, manteniendo la autorización real en backend.
- Seed opcional y exclusivamente local para crear el primer administrador sin registro público.

No se implementaron módulos de ventas, mesas, pedidos, menú, inventario, pagos ni otros dominios fuera de alcance.

## 3. Arquitectura

El monolito modular existente se mantuvo. En NestJS se añadieron tres límites funcionales:

- `AuthModule`: credenciales, cookies, JWT, sesiones, refresh, logout y utilidades de seguridad.
- `UsersModule`: administración de usuarios y asignaciones `UserBranch` protegida por `ADMIN`.
- `BranchesModule`: administración de sucursales, listado contextual y `BranchAccessService` reutilizable.

`PrismaModule` continúa como acceso global a persistencia. `JwtAuthGuard` valida el access JWT, la sesión persistente, su vigencia, revocación y el estado activo del usuario. `RolesGuard` aplica metadata declarativa mediante `@Roles()`. `@CurrentUser()` expone únicamente la identidad autenticada necesaria.

En React, TanStack Query mantiene el estado remoto y `GET /api/auth/me` es la fuente de verdad de sesión. React Router protege navegación, React Hook Form administra formularios y Zod valida los datos antes de enviarlos. Todas las llamadas usan `credentials: include`.

## 4. Modelo de datos

| Modelo | Propósito |
|---|---|
| `User` | Identidad interna, perfil, rol, estado, hash de contraseña y auditoría temporal. |
| `Branch` | Sucursal administrable con código único y baja lógica mediante `isActive`. |
| `UserBranch` | Relación explícita muchos-a-muchos entre usuarios y sucursales, con clave compuesta. |
| `AuthSession` | Sesión persistente con hash de refresh token, expiración, revocación y contexto básico. |

Relaciones:

- `User 1 → N AuthSession`.
- `User N ↔ N Branch` mediante `UserBranch`.
- `UserBranch` impide duplicados con clave compuesta `userId + branchId`.
- Los identificadores se generan como UUID.
- No existen endpoints de eliminación física; usuarios y sucursales se desactivan con `isActive`.

## 5. Migración

- Nombre: `20260903233222_init_auth_users_branches`.
- Archivo SQL: `apps/api/prisma/migrations/20260903233222_init_auth_users_branches/migration.sql`.
- Lock de proveedor: `apps/api/prisma/migrations/migration_lock.toml`.
- Creación: `prisma migrate dev --name init_auth_users_branches`.
- Resultado de creación/aplicación local: correcto, sin reset ni operación destructiva.
- `npm run prisma:deploy --workspace api`: correcto; una migración encontrada y ninguna pendiente después de aplicarla.
- No se utilizó `prisma db push` ni se editó manualmente el SQL generado.

## 6. Autenticación

### Login

`POST /api/auth/login` normaliza el username a minúsculas, busca al usuario, comprueba `isActive` y verifica la contraseña con Argon2id. Una respuesta inválida siempre utiliza el mensaje genérico `Usuario o contraseña incorrectos.`. Al aprobar, crea `AuthSession`, actualiza `lastLoginAt` y entrega cookies; el JSON contiene solo datos seguros del usuario y sus sucursales.

### Access token

- JWT con duración de 15 minutos.
- Se entrega únicamente en `rg_access`.
- El guard comprueba además la sesión persistida y el usuario activo.

### Refresh token

- JWT con duración de 7 días.
- Se entrega únicamente en `rg_refresh`.
- Solo se almacena su hash Argon2id en `AuthSession`.
- Cada emisión incorpora un `nonce` UUID para garantizar un token diferente incluso dentro del mismo segundo.

### Rotación

Al refrescar se valida firma, tipo, sesión, expiración, revocación, usuario activo y hash. Se emite un refresh distinto y se reemplaza atómicamente el hash vigente en la sesión. La E2E confirmó que el token anterior deja de funcionar.

### Logout

`POST /api/auth/logout` marca `revokedAt` y elimina ambas cookies. Un refresh posterior con el token revocado responde 401.

## 7. Seguridad

- Contraseñas y refresh tokens protegidos con Argon2id.
- Política de contraseña de 10 a 128 caracteres, sin truncamiento.
- Secretos distintos: `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET`, ambos validados con mínimo de 32 caracteres al iniciar la API.
- Cookies `httpOnly`, `sameSite=lax`, `secure=true` en producción y `secure=false` solo fuera de producción HTTPS.
- JWT ausentes del JSON, logs, `localStorage`, `sessionStorage` e `IndexedDB`.
- `passwordHash` no se serializa en respuestas; las E2E lo verifican expresamente.
- Usuario inactivo bloqueado tanto en login como en sesiones ya emitidas.
- RBAC centralizado mediante `JwtAuthGuard`, `RolesGuard` y `@Roles(UserRole.ADMIN)`.
- Autorización de sucursal centralizada en `BranchAccessService`: `ADMIN` tiene acceso global y `STAFF` requiere asignación a una sucursal activa.
- `ValidationPipe` global usa transformación, whitelist y rechazo de propiedades desconocidas.
- La auditoría no encontró JWT reales ni archivos `.env` preparados para versionarse.

## 8. Endpoints

| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| `POST` | `/api/auth/login` | Público con credenciales | Inicia sesión; no registra usuarios. |
| `POST` | `/api/auth/refresh` | Refresh válido | Rota refresh y renueva cookies. |
| `POST` | `/api/auth/logout` | Autenticado | Revoca la sesión y elimina cookies. |
| `GET` | `/api/auth/me` | Autenticado | Devuelve la sesión segura actual. |
| `POST` | `/api/auth/change-password` | Autenticado | Cambia contraseña propia y revoca sesiones. |
| `GET` | `/api/users` | `ADMIN` | Lista usuarios sin hashes. |
| `GET` | `/api/users/:id` | `ADMIN` | Consulta un usuario. |
| `POST` | `/api/users` | `ADMIN` | Crea `ADMIN` o `STAFF`. |
| `PATCH` | `/api/users/:id` | `ADMIN` | Edita nombres, rol o estado. |
| `PUT` | `/api/users/:id/branches` | `ADMIN` | Reemplaza asignaciones de sucursales. |
| `POST` | `/api/users/:id/reset-password` | `ADMIN` | Restablece contraseña y revoca sesiones. |
| `GET` | `/api/branches` | Autenticado | Todas para `ADMIN`; solo asignadas y activas para `STAFF`. |
| `POST` | `/api/branches` | `ADMIN` | Crea una sucursal. |
| `PATCH` | `/api/branches/:id` | `ADMIN` | Edita o activa/desactiva una sucursal. |

Los DTO, operaciones principales y autenticación por cookie se exponen en Swagger. No se añadieron endpoints `DELETE` ni registro público.

## 9. Frontend

- `/login`: formulario en español, validación Zod, estado cargando y error genérico.
- `/`: inicio autenticado con rol y sucursales disponibles.
- `/admin/users`: listado, creación, edición de nombres, cambio de rol/estado, asignación de sucursales y restablecimiento de contraseña.
- `/admin/branches`: listado, creación, edición y activación/desactivación.
- Navegación responsive con componentes Material UI.
- Las rutas administrativas redirigen a `STAFF` aunque escriba la URL manualmente.
- `/auth/me` determina la sesión; un 401 redirige a `/login`.
- No se añadió Redux ni almacenamiento manual de tokens.

## 10. Pruebas unitarias

| Área | Casos | Resultado |
|---|---:|---|
| API health controller | 1 | PASS |
| Argon2id | 1: hash, verificación correcta e incorrecta | PASS |
| `RolesGuard` | 2: acceso `ADMIN`, rechazo `STAFF` | PASS |
| `BranchAccessService` | 2: acceso global `ADMIN`, asignación requerida para `STAFF` | PASS |
| Frontend API/health | 4: health, error health, login con cookies, error genérico | PASS |
| Frontend role policy | 2: navegación/acceso `ADMIN` y bloqueo `STAFF` | PASS |

Resultado total de `npm run test`: 12 pruebas en 7 archivos, todas correctas. Los flujos de login, refresh, logout, revocación e inactividad se validaron con mayor fidelidad en la suite E2E real.

## 11. E2E

| # | Escenario obligatorio | Resultado |
|---:|---|---|
| 1 | Health funciona contra PostgreSQL | PASS |
| 2 | `ADMIN` puede iniciar sesión | PASS |
| 3 | Login incorrecto devuelve 401 genérico | PASS |
| 4 | Usuario desactivado no inicia sesión | PASS (401) |
| 5 | `/auth/me` sin sesión | PASS (401) |
| 6 | `/auth/me` con sesión | PASS (200) |
| 7 | `ADMIN` crea `STAFF` | PASS |
| 8 | `STAFF` no crea usuarios | PASS (403) |
| 9 | `ADMIN` crea sucursal | PASS |
| 10 | `STAFF` solo ve sucursales asignadas | PASS |
| 11 | Refresh válido funciona | PASS |
| 12 | Refresh rotado invalida el token anterior | PASS |
| 13 | Logout revoca la sesión | PASS |
| 14 | Refresh posterior al logout falla | PASS (401) |

La suite contiene 12 tests porque los escenarios 11–12 y 13–14 se agrupan respectivamente en una prueba de ciclo completo. Usa PostgreSQL real, fixtures únicos por ejecución y limpieza selectiva por prefijo; no resetea la base ni depende de orden accidental de datos preexistentes.

## 12. CI

`.github/workflows/ci.yml` ahora define secretos efímeros exclusivos del job y ejecuta:

1. `npm ci`.
2. Prisma generate.
3. `prisma migrate deploy`.
4. Typecheck.
5. Lint.
6. Unit tests.
7. Build.
8. E2E contra el service container PostgreSQL 18.

No se utilizó `db push`. Al no haber commit ni push en esta tarea, la nueva configuración aún no fue ejecutada remotamente.

## 13. Variables de entorno

- `API_PORT`.
- `WEB_PORT`.
- `DATABASE_URL`.
- `POSTGRES_DB`.
- `POSTGRES_USER`.
- `POSTGRES_PASSWORD`.
- `POSTGRES_PORT`.
- `NODE_ENV`.
- `JWT_ACCESS_SECRET`.
- `JWT_REFRESH_SECRET`.
- `DEV_ADMIN_USERNAME`.
- `DEV_ADMIN_FIRST_NAME`.
- `DEV_ADMIN_LAST_NAME`.
- `DEV_ADMIN_PASSWORD`.

No se registran valores secretos reales. `DEV_ADMIN_PASSWORD` queda vacío en `.env.example` y es obligatorio solo al invocar manualmente el seed local.

## 14. Archivos principales creados

- `apps/api/prisma/migrations/20260903233222_init_auth_users_branches/migration.sql`.
- `apps/api/prisma/seed.ts`.
- `apps/api/src/auth/`: módulo, controller, service, DTO, decoradores, guards, tipos y pruebas.
- `apps/api/src/users/`: módulo, controller, service y DTO.
- `apps/api/src/branches/`: módulo, controller, services, DTO y prueba de autorización.
- `apps/api/test/auth.e2e-spec.ts`.
- `apps/web/src/api/client.ts` y su prueba.
- `apps/web/src/auth-policy.ts` y su prueba.
- `reports/technical/auth-rbac-branches-report.md`.

## 15. Archivos principales modificados

- `apps/api/prisma/schema.prisma`.
- `apps/api/src/app.module.ts`.
- `apps/api/src/main.ts`.
- `apps/api/src/config/environment.ts`.
- `apps/api/package.json`.
- `apps/web/src/App.tsx` y `App.css`.
- `apps/web/package.json`.
- `.github/workflows/ci.yml`.
- `.env.example`.
- `README.md`.
- `package-lock.json`, actualizado mediante npm.
- La prueba E2E de infraestructura anterior fue reemplazada por la suite funcional que conserva el escenario health.

## 16. Verificaciones

| Comando | Resultado |
|---|---|
| `npm ci --no-audit --no-fund` | PASS, exit code 0; 746 paquetes instalados reproduciblemente |
| `npm run prisma:generate --workspace api` | PASS, Prisma Client 7.10.0 generado |
| `npm run prisma:deploy --workspace api` | PASS, una migración encontrada, ninguna pendiente |
| `npm run typecheck` | PASS, web y API |
| `npm run lint` | PASS, ESLint y oxlint |
| `npm run test` | PASS, 12/12 pruebas |
| `npm run build` | PASS, Vite y NestJS |
| `npm run test:e2e` | PASS, 12/12 pruebas y 14 escenarios |
| `docker compose -f infra/docker/compose.yaml config` | PASS |
| `docker compose -f infra/docker/compose.yaml ps` | PASS, PostgreSQL 18 `healthy` |
| `git diff --check` | PASS |

## 17. Problemas encontrados

- La primera ejecución E2E detectó que `JwtService` no estaba exportado desde el módulo global de autenticación; se corrigió exportando `JwtModule`.
- La E2E de rotación reveló que dos JWT emitidos dentro del mismo segundo podían resultar idénticos con payload determinista. Se corrigió incorporando un `nonce` UUID por emisión y se confirmó que el refresh anterior devuelve 401.
- La suite React completa con MUI/Router en JSDOM bloqueó el runner local. Se sustituyó por pruebas deterministas de la política de rutas/navegación utilizada por la aplicación y del cliente de login, sin reducir las verificaciones E2E del backend.
- Vite emitió un warning porque el chunk inicial minificado alcanza aproximadamente 603 kB. El build finalizó correctamente.
- `npm ci` informa que cuatro paquetes con scripts de instalación no están incluidos en la política local `allowScripts`; pese al warning, la prueba real de Argon2id y todas las verificaciones terminaron correctamente.

## 18. Deuda técnica

- Dividir por carga diferida las pantallas administrativas para reducir el chunk inicial cuando la aplicación crezca.
- Ampliar pruebas de componentes React cuando se estabilice una configuración DOM compatible con el stack actual.
- Valorar índices adicionales sobre sesiones y asignaciones cuando existan métricas y volumen real; no se añadieron índices especulativos.

## 19. Seguridad pendiente

- Incorporar protección CSRF explícita si la aplicación amplía orígenes, cambia `SameSite` o incorpora operaciones expuestas desde contextos de terceros.
- Añadir rate limiting para login y refresh antes de un despliegue público.
- Configurar secretos mediante el mecanismo seguro del entorno de despliegue y exigir HTTPS en producción; el repositorio solo contiene placeholders y secretos efímeros de test/CI.
- Definir una política operativa para impedir desactivar o degradar al último `ADMIN`, una regla que aún no fue aprobada en el alcance funcional.

## 20. Git

- Rama: `develop`.
- Seguimiento inicial: sincronizado con `origin/develop` antes de implementar.
- Staged: ninguno.
- Cambios: únicamente el incremento funcional, configuración, migración, pruebas, documentación y este reporte.
- Untracked: nuevos módulos, migración, pruebas y reporte enumerados en el estado de trabajo.
- Commit: no realizado.
- Push: no realizado.

## 21. Siguiente paso recomendado

Revisar el diff y el reporte, y aprobar la creación de un commit único del incremento 3.2 para ejecutar la nueva matriz completa en GitHub Actions.

---

MODELOS PERSISTENTES CREADOS:
SÍ

PRIMERA MIGRACIÓN REAL:
SÍ

LOGIN FUNCIONAL:
SÍ

REFRESH ROTATION:
SÍ

RBAC FUNCIONAL:
SÍ

AUTORIZACIÓN POR SUCURSAL:
SÍ

FRONTEND FUNCIONAL:
SÍ

UNIT TESTS:
PASS

E2E:
PASS

MIGRATE DEPLOY EN CI:
SÍ

LISTO PARA REVISIÓN:
SÍ

COMMIT:
NO

PUSH:
NO
