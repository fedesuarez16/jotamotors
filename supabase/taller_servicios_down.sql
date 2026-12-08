-- Reversión de taller_servicios.sql. Borra el catálogo de servicios y los servicios cargados en órdenes.
-- Correr ANTES de taller_down.sql (si no, taller_down falla por las vistas/FK que dependen de taller.sql).

drop view if exists public.taller_orden_servicios_sin_precio;
drop view if exists public.taller_servicios_sin_precio;

-- La vista de ítems vuelve a su definición original de taller.sql (sin agregado_por).
-- Hay que dropearla: create or replace no permite quitar columnas.
drop view if exists public.taller_orden_items_sin_precio;
create view public.taller_orden_items_sin_precio with (security_invoker = true) as
  select i.id, i.orden_id, i.producto_id, p.nombre as producto_nombre, p.unidad, i.cantidad, i.created_at
  from public.taller_orden_items i
  join public.taller_productos p on p.id = i.producto_id;
revoke all on public.taller_orden_items_sin_precio from anon, authenticated;

drop table if exists public.taller_orden_servicios;
drop table if exists public.taller_servicios;

alter table public.taller_orden_items drop column if exists agregado_por;

notify pgrst, 'reload schema';
