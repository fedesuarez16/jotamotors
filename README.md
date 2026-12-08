# Jotamotors CRM

CRM mínimo para visualizar los leads que entran por WhatsApp (vía el workflow de n8n + YCloud) y se persisten en Supabase.

## Stack

- Next.js 15 (App Router) + React 19
- TypeScript
- Tailwind CSS v4
- Supabase JS client (server-side, service_role)

## Funcionalidad actual

- Tabla con todos los leads ordenados por último contacto
- Filtros: todos / Meta Ads / orgánico
- Stats: totales por origen
- Badges para `source` y `status`
- Estado vacío + manejo de error si falta config

## Pasos para correrlo (lo que tenés que hacer vos)

### 1. Instalar dependencias

```bash
cd crm
npm install
```

### 2. Configurar variables de entorno

Crear el archivo `crm/.env.local` con este contenido:

```bash
SUPABASE_URL=https://TU_PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJI...
```

Dónde obtenerlas:
- En Supabase → tu proyecto → **Project Settings** → **API**
- `SUPABASE_URL` = "Project URL"
- `SUPABASE_SERVICE_ROLE_KEY` = "Project API keys" → **service_role** (la `secret`, no la `anon`)

> Importante: la `service_role` key bypassea RLS. Solo se usa server-side, NUNCA llega al browser. No la commitees ni la pongas en una variable `NEXT_PUBLIC_*`.

### 3. Levantar el servidor de desarrollo

```bash
npm run dev
```

Abrir http://localhost:3000

### 4. (Opcional) Build de producción

```bash
npm run build
npm run start
```

## Estructura

```
crm/
├── src/
│   ├── app/
│   │   ├── layout.tsx       # Layout raíz con Tailwind
│   │   ├── page.tsx         # Página única: tabla + filtros + stats
│   │   └── globals.css      # Tailwind v4 import + theme tokens
│   ├── components/
│   │   ├── Badge.tsx        # SourceBadge / StatusBadge
│   │   ├── Filters.tsx      # Tabs de filtro por origen (URL-based)
│   │   └── LeadsTable.tsx   # Tabla principal
│   └── lib/
│       ├── supabase.ts      # Cliente server-only con service_role
│       └── types.ts         # Lead, LeadSource, LeadStatus
├── package.json
├── tsconfig.json
├── next.config.ts
└── postcss.config.mjs
```

## Limitaciones intencionales (por ser MVP)

- **Sin autenticación**: cualquiera con la URL puede ver los leads. Antes de exponerlo a internet hay que agregar Supabase Auth, NextAuth o similar.
- **Sin paginación**: limitado a los 200 leads más recientes. Si superan ese número, agregar paginación.
- **Solo lectura**: no se puede cambiar `status` ni eliminar leads desde la UI todavía.
- **Sin vista de mensajes**: la tabla `messages` con el historial existe en Supabase pero el CRM aún no la muestra.
- **Sin gráficos / analytics**: solo conteos básicos.

## Próximos pasos sugeridos

1. Página `/leads/[id]` con detalle del lead + historial de mensajes
2. Acción para cambiar `status` (server action)
3. Auth (Supabase Auth con magic link es lo más rápido)
4. Real-time updates (Supabase realtime sub a la tabla `leads`)
5. Paginación / búsqueda por teléfono

---

## Módulo Taller

Recepción de vehículos, órdenes de trabajo, mecánicos e inventario. Vive en `/taller` (ítem **Taller** del menú). Relevamiento y decisiones: [`TALLER_PLAN.md`](TALLER_PLAN.md). Sin facturación (boletas/SII fuera de alcance).

### Instalación (una vez)

En el SQL editor de Supabase, en este orden:

1. `supabase/taller.sql` — migración aditiva (tablas `taller_*`, vistas sin precio, trigger de stock, bucket privado `taller-fotos`, columna `clientes.rut`).
2. `supabase/taller_seed.sql` — *opcional*, datos de prueba (2 mecánicos, 5 clientes/vehículos, 10 productos, 6 órdenes). Clientes marcados con `etiquetas = 'seed-taller'`.

Reversión: `supabase/taller_seed_down.sql` (sólo datos de prueba) y `supabase/taller_down.sql` (todo el módulo; antes vaciar el bucket `taller-fotos` desde Storage).

No hay variables de entorno nuevas: usa `SUPABASE_*`, `AUTH_SECRET` y los `EMPRESA_*` del PDF de cotizaciones.

### Roles

| Rol | Cómo entra | Qué ve |
|---|---|---|
| **admin** | El usuario actual del CRM (`CRM_USER`), sin cambios. También usuarios de `taller_usuarios` con rol admin. | Todo el CRM + Taller con precios, totales, inventario, mecánicos y PDF. |
| **mecanico** | Usuario creado en *Taller → Mecánicos*, mismo login. | Sólo *Mis tareas* y *Nuevo ingreso*. Ve sus tareas, insumos con nombre y cantidad, nunca precios. |

Los precios se ocultan en el **backend**: el camino de mecánico lee de las vistas `taller_orden_items_sin_precio` / `taller_productos_sin_precio`, nunca selecciona `mano_obra`, y el DTO pasa por `asegurarSinPrecios()`. Middleware + chequeo de sesión contra la DB en cada action/route. Todas las tablas nuevas tienen RLS sin policies (sólo `service_role`).

### Funcionalidades

- **Ficha de ingreso** (`/taller/ingreso/nuevo`): rápido o completo, patente con autocompletado, cliente existente o nuevo (tabla `clientes`), km, combustible, testigos, diagrama SVG de daños (superior + laterales), fotos con cámara comprimidas en el browser. Al guardar crea la orden.
- **Orden de trabajo** (`/taller/ordenes/[id]`): número `OT-00001`, problema/diagnóstico, tareas con mecánico y estado, repuestos del inventario, mano de obra y total (admin), fotos de trabajo con comentario, estados ingresada → diagnóstico → reparación → terminada → entregada, PDF para el cliente (admin).
- **Panel de mecánico** (`/taller/mecanico`): tareas agrupadas por patente, botones grandes (empezar, realizada, foto, nota).
- **Tablero** (`/taller`): kanban por estado con mecánicos y progreso + alerta de stock bajo. **Órdenes** (`/taller/ordenes`): filtros por estado, fechas, mecánico y patente.
- **Vehículos** (`/taller/vehiculos`): búsqueda por patente/marca/cliente e historial por vehículo y por cliente.
- **Inventario** (`/taller/inventario`): productos con categoría, unidad, stock, mínimo, costo y venta; entradas de compra; lista "A reponer"; movimientos. El stock lo descuenta/repone un trigger de la DB al agregar/quitar insumos de una orden (no permite stock negativo).

### Cómo probarlo

1. Correr las dos migraciones y `npm run dev`.
2. Entrar como admin → *Taller → Nuevo ingreso* → crear uno rápido y uno completo (daños, testigos, fotos).
3. En la orden: agregar tareas asignadas a `mecanico1`, agregar insumos (ver precio y total), cambiar estado, *PDF cliente*.
4. *Inventario*: ver que bajó el stock; con stock ≤ mínimo aparece la alerta en el tablero y en "A reponer".
5. Cerrar sesión, entrar con un mecánico creado en *Taller → Mecánicos*: sólo ve sus tareas, las marca realizadas y sube fotos; no hay precios en pantalla ni en las respuestas del server; `/`, `/taller/inventario` o el PDF lo redirigen a su panel.

### Tests y chequeos

```bash
npm test          # node:test sobre la lógica pura del módulo y la sesión (sin dependencias nuevas)
npm run typecheck # tsc --noEmit
npm run build
```

`npm run lint` no está configurado en el proyecto (no hay ESLint instalado); no se agregó para no sumar dependencias.
