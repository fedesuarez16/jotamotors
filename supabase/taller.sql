-- Módulo Taller: recepción de vehículos, órdenes de trabajo, mecánicos e inventario.
-- Migración ADITIVA: no borra ni renombra nada existente. Reversión: taller_down.sql.
-- Correr en el SQL editor de Supabase (después de clientes.sql).
--
-- Seguridad: todas las tablas nuevas tienen RLS activado y SIN policies, igual que
-- clientes/cotizaciones: sólo el service_role (server de Next) puede leerlas.
-- Las vistas *_sin_precio son las únicas que usa la app con una sesión de mecánico.

-- 1) Extensión mínima de la tabla existente de clientes
alter table public.clientes add column if not exists rut text;

-- 2) Usuarios del taller (mecánicos y admins adicionales).
--    El admin por env (CRM_USER) sigue existiendo y no necesita fila acá.
create table if not exists public.taller_usuarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  usuario text not null unique check (usuario = lower(usuario) and length(usuario) >= 3),
  password_hash text not null,
  rol text not null default 'mecanico' check (rol in ('admin', 'mecanico')),
  telefono text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.taller_usuarios enable row level security;

-- 3) Vehículos (dueño = cliente existente)
create table if not exists public.taller_vehiculos (
  id uuid primary key default gen_random_uuid(),
  patente text not null unique check (patente ~ '^[A-Z0-9]{4,8}$'),
  marca text,
  modelo text,
  anio int check (anio is null or anio between 1900 and 2100),
  kilometraje int check (kilometraje is null or kilometraje >= 0),
  cliente_id uuid references public.clientes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists taller_vehiculos_cliente_idx on public.taller_vehiculos (cliente_id);
alter table public.taller_vehiculos enable row level security;

-- 4) Ficha de ingreso (recepción)
create table if not exists public.taller_fichas_ingreso (
  id uuid primary key default gen_random_uuid(),
  vehiculo_id uuid not null references public.taller_vehiculos(id) on delete cascade,
  tipo text not null check (tipo in ('rapido', 'completo')),
  kilometraje int check (kilometraje is null or kilometraje >= 0),
  combustible int check (combustible is null or combustible between 0 and 100),
  testigos text[] not null default '{}',
  testigo_otro text,
  -- [{ "vista": "superior|izquierda|derecha", "x": 0-100, "y": 0-100, "tipo": "rayon|golpe|cristal|otro", "nota": "" }]
  danos jsonb not null default '[]'::jsonb check (jsonb_typeof(danos) = 'array'),
  observaciones text,
  created_by uuid references public.taller_usuarios(id) on delete set null,
  created_by_nombre text,
  created_at timestamptz not null default now()
);
alter table public.taller_fichas_ingreso enable row level security;

-- 5) Órdenes de trabajo
create table if not exists public.taller_ordenes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  vehiculo_id uuid not null references public.taller_vehiculos(id) on delete restrict,
  cliente_id uuid references public.clientes(id) on delete set null,
  ficha_id uuid unique references public.taller_fichas_ingreso(id) on delete set null,
  tipo_ingreso text not null check (tipo_ingreso in ('rapido', 'completo')),
  estado text not null default 'ingresada'
    check (estado in ('ingresada', 'diagnostico', 'reparacion', 'terminada', 'entregada')),
  problema text,
  diagnostico text,
  mano_obra bigint not null default 0 check (mano_obra >= 0), -- CLP neto, sólo admin
  kilometraje int,
  created_by uuid references public.taller_usuarios(id) on delete set null,
  created_by_nombre text,
  entregada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists taller_ordenes_estado_idx on public.taller_ordenes (estado);
create index if not exists taller_ordenes_vehiculo_idx on public.taller_ordenes (vehiculo_id);
create index if not exists taller_ordenes_cliente_idx on public.taller_ordenes (cliente_id);
create index if not exists taller_ordenes_created_at_idx on public.taller_ordenes (created_at desc);
alter table public.taller_ordenes enable row level security;

-- 6) Tareas de la orden
create table if not exists public.taller_tareas (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.taller_ordenes(id) on delete cascade,
  descripcion text not null,
  mecanico_id uuid references public.taller_usuarios(id) on delete set null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'realizada')),
  nota text,
  realizada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists taller_tareas_orden_idx on public.taller_tareas (orden_id);
create index if not exists taller_tareas_mecanico_idx on public.taller_tareas (mecanico_id, estado);
alter table public.taller_tareas enable row level security;

-- 7) Inventario
create table if not exists public.taller_productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  categoria text not null check (categoria in ('aceite', 'filtro', 'repuesto', 'insumo')),
  unidad text not null default 'unidad',
  stock numeric(12, 2) not null default 0 check (stock >= 0),
  stock_minimo numeric(12, 2) not null default 0 check (stock_minimo >= 0),
  precio_costo bigint not null default 0 check (precio_costo >= 0), -- CLP, sólo admin
  precio_venta bigint not null default 0 check (precio_venta >= 0), -- CLP, sólo admin
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists taller_productos_nombre_uidx on public.taller_productos (lower(nombre));
alter table public.taller_productos enable row level security;

-- Movimientos de stock. orden_id sin FK a propósito: el trigger registra la devolución
-- incluso cuando la orden se está borrando en cascada.
create table if not exists public.taller_stock_movimientos (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.taller_productos(id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'salida', 'devolucion', 'ajuste')),
  cantidad numeric(12, 2) not null, -- con signo: + suma stock, - resta
  costo_unitario bigint,
  proveedor text,
  nota text,
  orden_id uuid,
  created_by_nombre text,
  created_at timestamptz not null default now()
);
create index if not exists taller_stock_mov_producto_idx on public.taller_stock_movimientos (producto_id, created_at desc);
alter table public.taller_stock_movimientos enable row level security;

-- 8) Repuestos/insumos usados en una orden
create table if not exists public.taller_orden_items (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.taller_ordenes(id) on delete cascade,
  producto_id uuid not null references public.taller_productos(id) on delete restrict,
  cantidad numeric(12, 2) not null check (cantidad > 0),
  precio_unitario bigint not null default 0 check (precio_unitario >= 0), -- CLP snapshot, sólo admin
  created_at timestamptz not null default now()
);
create index if not exists taller_orden_items_orden_idx on public.taller_orden_items (orden_id);
alter table public.taller_orden_items enable row level security;

-- 9) Fotos (recepción y trabajo). El archivo vive en el bucket privado taller-fotos.
create table if not exists public.taller_fotos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.taller_ordenes(id) on delete cascade,
  tarea_id uuid references public.taller_tareas(id) on delete set null,
  etapa text not null check (etapa in ('recepcion', 'trabajo')),
  storage_path text not null unique,
  comentario text,
  created_by uuid references public.taller_usuarios(id) on delete set null,
  created_by_nombre text,
  created_at timestamptz not null default now()
);
create index if not exists taller_fotos_orden_idx on public.taller_fotos (orden_id, created_at);
alter table public.taller_fotos enable row level security;

-- 10) Vistas SIN columnas de precio (las que usa la app con sesión de mecánico).
--     security_invoker: respetan el RLS de las tablas base.
create or replace view public.taller_productos_sin_precio with (security_invoker = true) as
  select id, nombre, categoria, unidad, stock, stock_minimo, activo
  from public.taller_productos;

create or replace view public.taller_orden_items_sin_precio with (security_invoker = true) as
  select i.id, i.orden_id, i.producto_id, p.nombre as producto_nombre, p.unidad, i.cantidad, i.created_at
  from public.taller_orden_items i
  join public.taller_productos p on p.id = i.producto_id;

revoke all on public.taller_productos_sin_precio, public.taller_orden_items_sin_precio from anon, authenticated;

-- 11) Stock automático: usar un insumo en una OT descuenta, quitarlo repone.
create or replace function public.taller_orden_items_stock()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  delta numeric(12, 2);
  prod uuid;
  ord uuid;
  nombre_prod text;
begin
  if tg_op = 'INSERT' then
    delta := -new.cantidad; prod := new.producto_id; ord := new.orden_id;
  elsif tg_op = 'DELETE' then
    delta := old.cantidad; prod := old.producto_id; ord := old.orden_id;
  else
    if new.producto_id <> old.producto_id then
      raise exception 'No se puede cambiar el producto de un ítem; quitalo y agregá otro';
    end if;
    delta := old.cantidad - new.cantidad; prod := new.producto_id; ord := new.orden_id;
  end if;

  if delta = 0 then
    return coalesce(new, old);
  end if;

  update public.taller_productos
     set stock = stock + delta, updated_at = now()
   where id = prod and stock + delta >= 0;
  if not found then
    select nombre into nombre_prod from public.taller_productos where id = prod;
    raise exception 'Stock insuficiente de %', coalesce(nombre_prod, 'producto')
      using errcode = 'P0001';
  end if;

  insert into public.taller_stock_movimientos (producto_id, tipo, cantidad, orden_id, nota)
  values (prod, case when delta < 0 then 'salida' else 'devolucion' end, delta, ord,
          case tg_op when 'UPDATE' then 'Ajuste de cantidad en OT' else null end);

  return coalesce(new, old);
end;
$$;

drop trigger if exists taller_orden_items_stock_trg on public.taller_orden_items;
create trigger taller_orden_items_stock_trg
  after insert or update of cantidad, producto_id or delete on public.taller_orden_items
  for each row execute function public.taller_orden_items_stock();

-- 12) Entrada de compra: suma stock y deja registro (atómico).
create or replace function public.taller_registrar_entrada(
  p_producto_id uuid,
  p_cantidad numeric,
  p_costo_unitario bigint,
  p_proveedor text,
  p_nota text,
  p_usuario text
) returns void
language plpgsql
set search_path = public
as $$
begin
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a 0' using errcode = 'P0001';
  end if;
  update public.taller_productos
     set stock = stock + p_cantidad,
         precio_costo = coalesce(nullif(p_costo_unitario, 0), precio_costo),
         updated_at = now()
   where id = p_producto_id;
  if not found then
    raise exception 'El producto no existe' using errcode = 'P0001';
  end if;
  insert into public.taller_stock_movimientos (producto_id, tipo, cantidad, costo_unitario, proveedor, nota, created_by_nombre)
  values (p_producto_id, 'entrada', p_cantidad, nullif(p_costo_unitario, 0), p_proveedor, p_nota, p_usuario);
end;
$$;

revoke all on function public.taller_orden_items_stock() from public, anon, authenticated;
revoke all on function public.taller_registrar_entrada(uuid, numeric, bigint, text, text, text) from public, anon, authenticated;

-- 13) Bucket privado para fotos (máx. 5 MB, sólo imágenes). Sin policies: sólo service_role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('taller-fotos', 'taller-fotos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

notify pgrst, 'reload schema';
