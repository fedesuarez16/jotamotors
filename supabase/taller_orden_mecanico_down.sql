-- Reversión de taller_orden_mecanico.sql. Las tareas no se tocaron, así que vuelven a mandar ellas.
drop index if exists public.taller_ordenes_mecanico_idx;
alter table public.taller_ordenes drop constraint if exists taller_ordenes_mecanico_id_fkey;
alter table public.taller_ordenes drop column if exists mecanico_id;

notify pgrst, 'reload schema';
