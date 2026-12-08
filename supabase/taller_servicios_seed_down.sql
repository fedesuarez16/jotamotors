-- Quita SOLO los servicios de ejemplo de taller_servicios_seed.sql que no estén usados en órdenes.

delete from public.taller_servicios s
 where s.nombre in (
   'Cambio de aceite y filtro', 'Cambio de pastillas delanteras', 'Cambio de pastillas traseras',
   'Escaneo computarizado', 'Alineación y balanceo', 'Cambio de correa de distribución',
   'Cambio de batería (mano de obra)', 'Revisión pre-compra')
   and not exists (select 1 from public.taller_orden_servicios os where os.servicio_id = s.id);
