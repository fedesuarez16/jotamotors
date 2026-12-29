-- Reversión de taller_servicios_realizados.sql. Se pierden las marcas de "realizado".
-- Volver antes a la versión anterior del código. Correr ANTES de taller_servicios_down.sql.

-- Hay que dropear la vista: create or replace no permite quitar columnas.
drop view if exists public.taller_orden_servicios_sin_precio;
create view public.taller_orden_servicios_sin_precio with (security_invoker = true) as
  select s.id, s.orden_id, s.servicio_id, c.nombre as servicio_nombre, s.cantidad, s.agregado_por, s.created_at
  from public.taller_orden_servicios s
  join public.taller_servicios c on c.id = s.servicio_id;
revoke all on public.taller_orden_servicios_sin_precio from anon, authenticated;

alter table public.taller_orden_servicios drop column if exists realizado;

notify pgrst, 'reload schema';
