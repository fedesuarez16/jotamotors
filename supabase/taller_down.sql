-- Reversión de taller.sql. Borra SOLO lo que agregó el módulo Taller.
-- ATENCIÓN: elimina todos los datos del taller (órdenes, inventario, mecánicos, fotos).
--
-- Antes de correrlo: vaciar el bucket "taller-fotos" desde Storage en el dashboard
-- (Supabase no permite borrar objetos de storage con SQL directo).

drop trigger if exists taller_orden_items_stock_trg on public.taller_orden_items;
drop function if exists public.taller_orden_items_stock();
drop function if exists public.taller_registrar_entrada(uuid, numeric, bigint, text, text, text);

drop view if exists public.taller_orden_items_sin_precio;
drop view if exists public.taller_productos_sin_precio;

drop table if exists public.taller_fotos;
drop table if exists public.taller_orden_items;
drop table if exists public.taller_stock_movimientos;
drop table if exists public.taller_productos;
drop table if exists public.taller_tareas;
drop table if exists public.taller_ordenes;
drop table if exists public.taller_fichas_ingreso;
drop table if exists public.taller_vehiculos;
drop table if exists public.taller_usuarios;

delete from storage.buckets where id = 'taller-fotos';

-- Columna agregada por el módulo a la tabla existente.
alter table public.clientes drop column if exists rut;

notify pgrst, 'reload schema';
