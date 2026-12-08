# Módulo Taller — Relevamiento y plan

> Paso 0 del módulo "Taller" (recepción de vehículos, órdenes de trabajo, mecánicos e inventario).
> Fuera de alcance: facturación / boletas / SII.

## 1. Relevamiento del sistema existente

### Stack real
| Capa | Qué usa hoy |
|---|---|
| Framework | Next.js 15.5 (App Router) + React 19, TypeScript strict |
| UI / estilos | Tailwind CSS v4 + clases de componente propias en `src/app/globals.css` (`.card`, `.btn*`, `.input`, `.label`, `.table`, `.badge`, `.chip`, `.empty`, `.alert-*`, `.page`). Sin librería de componentes. Iconos SVG inline. |
| Datos | `@supabase/supabase-js` **solo server-side** con `service_role` (`src/lib/supabase.ts`). El browser nunca habla con Supabase. |
| Auth | Usuario único por env (`CRM_USER` / `CRM_PASSWORD`), cookie `jm_session` = HMAC-SHA256 firmado con `AUTH_SECRET` (`src/lib/auth.ts`). `src/middleware.ts` protege todo salvo `/login`. **No hay tabla de usuarios ni roles.** |
| Storage | No se usa Supabase Storage todavía. |
| PDF | `pdf-lib` (`src/lib/cotizacion-pdf.ts`), route handler `GET /cotizaciones/[id]/pdf`. |
| Mail | `nodemailer` (`src/lib/mailer.ts`). |
| Gráficos | `recharts`. |
| Deploy | Vercel (`outputFileTracingIncludes` en `next.config.ts`). |
| Migraciones | Archivos SQL sueltos en `supabase/*.sql` que se corren a mano en el SQL editor (no hay Supabase CLI linkeado). |
| Tests / lint | No hay tests ni ESLint configurado (`npm run lint` = `next lint` sin config). Typecheck: `npx tsc --noEmit` (limpio antes de empezar). |

### Estructura, layout y navegación
- `src/app/layout.tsx`: `<Sidebar/>` (drawer en mobile, sticky en `lg`) + `<Topbar/>` (título por ruta vía `PAGE_META`).
- `src/components/Sidebar.tsx`: array `items` con `href/label/icon`. Secciones: Leads, Chats, Turnos, Clientes, Cotizaciones, Envíos, Seguimientos, Gráficos.
- Cada sección es una carpeta en `src/app/<seccion>/` con `page.tsx` (server component, `force-dynamic`), `actions.ts` (`"use server"`) y componentes cliente al lado.

### Usuarios y roles actuales
- Un solo usuario (el dueño) definido por env. Implícitamente es **admin**: ve todo.
- Protección: middleware valida la cookie; las server actions **no** revalidan sesión (confían en el middleware).

### Tablas existentes que se solapan
| Tabla | Uso en Taller |
|---|---|
| `clientes` (id, nombre, apellido, email unique, telefono, …) | **Se reutiliza** como dueño del vehículo. Se agrega sólo la columna `rut` (opcional). |
| `cotizaciones` | No se toca. La OT tiene su propio PDF. |
| `leads`, `messages`, `turnos`, … | No se tocan. |
| usuarios / productos / stock / archivos | **No existen** → se crean (`taller_usuarios`, `taller_productos`, `taller_stock_movimientos`, bucket `taller-fotos`). |

### Patrones a respetar
- Server actions devuelven `{ ok: true, … } | { ok: false, error }`; validación en funciones puras de `src/lib/*` (ej. `validarCotizacion`); el cliente muestra el error en un `alert-error` o `window.alert`.
- Páginas server con `try/catch` → `alert-error` con el mensaje; estados vacíos con `.empty`.
- Formularios cliente con `useState` + `useTransition`, `router.refresh()` tras guardar.
- Montos en CLP enteros, `formatCLP` de `src/lib/cotizacion.ts`.
- Búsqueda con `.or(ilike…)` sanitizando `,()*%`.

## 2. Decisiones de diseño

### Roles y autenticación (extensión, no reemplazo)
- El login por env **sigue igual** y produce el **mismo token** que hoy → ese usuario es `admin` (no se invalida ninguna sesión abierta).
- Nueva tabla `taller_usuarios` (nombre, usuario, hash scrypt, `rol` ∈ {admin, mecanico}, `activo`). El login prueba primero las credenciales de env y, si no coinciden, busca en esa tabla.
- Token de usuarios de tabla: `u.<id>.<rol>.<hmac>` firmado con el mismo `AUTH_SECRET`.
- Middleware: el `mecanico` sólo puede entrar a `/taller/mecanico`, `/taller/ingreso/*`, `/taller/ordenes/<id>` (las suyas) y `/taller/fotos/*`. Todo lo demás redirige a su panel.
- Toda server action / route del módulo revalida la sesión contra la DB (`requireSession`) — una baja de mecánico corta el acceso en el próximo request.

### Ocultación de precios a nivel backend
1. **DB**: todas las tablas nuevas con RLS activado y **sin policies** (sólo `service_role` accede; anon/authenticated no ven nada). Vista `taller_orden_items_sin_precio` y `taller_productos_sin_precio` sin columnas de precio/costo.
2. **Capa de datos** (`src/lib/taller/repo.ts`): para `mecanico` las queries leen de las vistas sin precio y devuelven DTOs tipados sin campos monetarios (`OrdenMecanico`). No hay forma de pedir el precio con una sesión de mecánico: no existe query que lo seleccione en ese camino.
3. **Server actions/routes**: chequeo de rol antes de cualquier lectura/escritura con valores; el PDF es sólo admin.
4. Test automatizado que verifica que el DTO de mecánico no tiene claves monetarias.

### Inventario y stock
- `taller_productos` (nombre, categoría aceite/filtro/repuesto/insumo, unidad, stock, stock_minimo, precio_costo, precio_venta).
- `taller_stock_movimientos` (entrada de compra, salida por OT, devolución, ajuste).
- **Trigger en DB** sobre `taller_orden_items`: insert descuenta stock, delete repone, update ajusta la diferencia. Atómico y no depende de la app. Stock insuficiente → error.
- Alerta: `stock <= stock_minimo` → aviso en el panel del taller y lista "A reponer".

### Fotos
- Bucket privado `taller-fotos` en Supabase Storage. Subida server-side (route handler `POST /taller/api/fotos`) después de comprimir en el browser (canvas → JPEG máx. 1600px, q≈0.75, sin librerías nuevas). Se suben de a una para no chocar con el límite de body.
- Lectura vía `GET /taller/fotos/<id>` que chequea permiso y redirige a una signed URL de corta vida.

## 3. Plan de cambios

### Base de datos (`supabase/`)
- `taller.sql` — migración aditiva: `alter table clientes add column if not exists rut`; tablas `taller_usuarios`, `taller_vehiculos`, `taller_fichas_ingreso`, `taller_ordenes`, `taller_tareas`, `taller_productos`, `taller_stock_movimientos`, `taller_orden_items`, `taller_fotos`; vistas sin precio; trigger de stock; RPC `taller_registrar_entrada`; bucket `taller-fotos`.
- `taller_down.sql` — reversión (dropea sólo lo que agrega `taller.sql`).
- `taller_seed.sql` / `taller_seed_down.sql` — datos de prueba marcados (`etiquetas = 'seed-taller'`).

### Código
| Archivo | Cambio |
|---|---|
| `src/lib/auth.ts` | **Modificado (aditivo)**: `parseSession`, `createUserSessionToken`. Funciones existentes intactas. |
| `src/middleware.ts` | **Modificado**: reglas de ruta para `mecanico`. Admin sin cambios. |
| `src/app/login/actions.ts` | **Modificado**: fallback a `taller_usuarios` si fallan las credenciales de env. |
| `src/app/layout.tsx`, `src/components/Sidebar.tsx`, `src/components/Topbar.tsx` | **Modificado**: item "Taller", menú reducido para mecánico, meta de título. |
| `src/lib/cotizacion-pdf.ts` | **Modificado**: se exportan `winAnsi` y `wrap` para reutilizarlos en el PDF de OT (sin cambio de comportamiento). |
| `src/lib/taller/*` | Nuevo: tipos, validaciones puras, sesión, repo, PDF, password. |
| `src/app/taller/**` | Nuevo: panel admin (kanban + alertas), ingreso, órdenes, panel mecánico, vehículos, inventario, mecánicos, API de fotos, PDF. |
| `tests/taller/*.test.ts` + script `npm test` | Nuevo: tests de lógica pura con `node:test` (sin dependencias nuevas). |

### Riesgo conocido del sistema existente (documentado, no modificado)
Las server actions existentes (leads, envíos, cotizaciones) no chequean sesión: confían en el middleware. Un mecánico **no** carga los bundles de esas páginas (el middleware lo bloquea), así que no conoce los IDs de esas actions, pero no es una defensa en profundidad. Recomendación posterior: agregar `requireAdmin()` al inicio de cada action existente.
