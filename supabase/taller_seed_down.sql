-- Quita SOLO los datos de prueba de taller_seed.sql (clientes con etiquetas = 'seed-taller').

do $$
begin
  -- Órdenes de los vehículos de prueba (items, tareas y fotos caen en cascada; el trigger repone stock).
  delete from public.taller_ordenes
   where vehiculo_id in (
     select v.id from public.taller_vehiculos v
     join public.clientes c on c.id = v.cliente_id
     where c.etiquetas = 'seed-taller');

  delete from public.taller_vehiculos
   where cliente_id in (select id from public.clientes where etiquetas = 'seed-taller');

  delete from public.clientes where etiquetas = 'seed-taller';

  -- Productos de prueba que no estén usados por órdenes reales.
  delete from public.taller_productos p
   where p.nombre in ('Aceite 5W30 sintético', 'Aceite 10W40 semisintético', 'Filtro de aceite', 'Filtro de aire',
                      'Filtro de cabina', 'Pastillas de freno delanteras', 'Disco de freno', 'Bujía iridio',
                      'Líquido de frenos DOT4', 'Refrigerante')
     and not exists (select 1 from public.taller_orden_items i where i.producto_id = p.id);

  delete from public.taller_usuarios where usuario in ('mecanico1', 'mecanico2');
end $$;
