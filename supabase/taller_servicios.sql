-- Taller: catálogo de servicios con precio + servicios cargados en las órdenes.
-- Migración ADITIVA sobre taller.sql (correr DESPUÉS de taller.sql). No borra datos.
-- Reversión: taller_servicios_down.sql (correrla ANTES de taller_down.sql).
--
-- Igual que el resto del módulo: RLS activado y SIN policies (sólo service_role desde el server).
-- Las vistas *_sin_precio son las únicas que lee la app con sesión de mecánico.

-- 1) Catálogo de servicios (precio en CLP, sólo admin)
create table if not exists public.taller_servicios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text,
  precio bigint not null check (precio >= 0),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists taller_servicios_nombre_uidx on public.taller_servicios (lower(nombre));
alter table public.taller_servicios enable row level security;

-- 2) Servicios cargados en una orden. precio_unitario es un snapshot del precio del catálogo.
--    agregado_por: quién la cargó (null = admin por env). Un mecánico sólo puede quitar las suyas.
create table if not exists public.taller_orden_servicios (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.taller_ordenes(id) on delete cascade,
  servicio_id uuid not null references public.taller_servicios(id) on delete restrict,
  cantidad numeric(12, 2) not null default 1 check (cantidad > 0),
  precio_unitario bigint not null default 0 check (precio_unitario >= 0), -- CLP snapshot, sólo admin
  agregado_por uuid references public.taller_usuarios(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists taller_orden_servicios_orden_idx on public.taller_orden_servicios (orden_id);
alter table public.taller_orden_servicios enable row level security;

-- 3) Los repuestos/insumos también registran quién los cargó.
alter table public.taller_orden_items
  add column if not exists agregado_por uuid references public.taller_usuarios(id) on delete set null;

-- 4) Vistas SIN columnas de precio (security_invoker: respetan el RLS de las tablas base).
create or replace view public.taller_servicios_sin_precio with (security_invoker = true) as
  select id, nombre, categoria, activo
  from public.taller_servicios;

create or replace view public.taller_orden_servicios_sin_precio with (security_invoker = true) as
  select s.id, s.orden_id, s.servicio_id, c.nombre as servicio_nombre, s.cantidad, s.agregado_por, s.created_at
  from public.taller_orden_servicios s
  join public.taller_servicios c on c.id = s.servicio_id;

-- La vista de ítems gana la columna agregado_por AL FINAL (create or replace no permite reordenar).
create or replace view public.taller_orden_items_sin_precio with (security_invoker = true) as
  select i.id, i.orden_id, i.producto_id, p.nombre as producto_nombre, p.unidad, i.cantidad, i.created_at, i.agregado_por
  from public.taller_orden_items i
  join public.taller_productos p on p.id = i.producto_id;

revoke all on public.taller_servicios_sin_precio, public.taller_orden_servicios_sin_precio, public.taller_orden_items_sin_precio
  from anon, authenticated;

notify pgrst, 'reload schema';
