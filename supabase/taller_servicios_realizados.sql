-- Taller: el mecánico marca qué servicios de la orden ya realizó.
-- Migración ADITIVA e idempotente. Correr DESPUÉS de taller_servicios.sql y ANTES de publicar el código que la usa.
-- Los servicios ya cargados quedan sin marcar. Reversión: taller_servicios_realizados_down.sql

alter table public.taller_orden_servicios
  add column if not exists realizado boolean not null default false;

-- La columna nueva va AL FINAL (create or replace no permite reordenar). Sigue sin exponer precios.
create or replace view public.taller_orden_servicios_sin_precio with (security_invoker = true) as
  select s.id, s.orden_id, s.servicio_id, c.nombre as servicio_nombre, s.cantidad, s.agregado_por, s.created_at, s.realizado
  from public.taller_orden_servicios s
  join public.taller_servicios c on c.id = s.servicio_id;

revoke all on public.taller_orden_servicios_sin_precio from anon, authenticated;

notify pgrst, 'reload schema';
