-- Mecánico asignado a nivel ORDEN (reemplaza la asignación por tarea en la UI).
-- Correr DESPUÉS de taller.sql. Idempotente: se puede correr más de una vez.
-- Reversión: taller_orden_mecanico_down.sql

alter table public.taller_ordenes
  add column if not exists mecanico_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'taller_ordenes_mecanico_id_fkey') then
    alter table public.taller_ordenes
      add constraint taller_ordenes_mecanico_id_fkey
      foreign key (mecanico_id) references public.taller_usuarios(id) on delete set null;
  end if;
end $$;

create index if not exists taller_ordenes_mecanico_idx on public.taller_ordenes (mecanico_id, estado);

-- Migración de datos: a cada orden sin mecánico le asigna el de su tarea asignada más reciente,
-- para que ningún mecánico pierda acceso a las órdenes que ya trabajaba.
update public.taller_ordenes o
set mecanico_id = t.mecanico_id
from (
  select distinct on (orden_id) orden_id, mecanico_id
  from public.taller_tareas
  where mecanico_id is not null
  order by orden_id, created_at desc
) t
where t.orden_id = o.id
  and o.mecanico_id is null;

notify pgrst, 'reload schema';
