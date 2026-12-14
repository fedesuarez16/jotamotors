-- Quita los servicios frecuentes de taller_servicios_frecuentes.sql que no estén usados en órdenes.

delete from public.taller_servicios s
 where s.categoria = 'Frecuentes'
   and s.nombre in (
     'Alineación', 'Reapriete del tren delantero', 'Verificar niveles y fluidos',
     'Engrase y lubricación de puertas', 'Servicio, mano de obra', 'Revisión de frenos',
     'Cambio de bujías', 'Limpieza del cuerpo de aceleración', 'Cilindro de freno con fugas',
     'Balanceo de ruedas', 'Cambio de líquido refrigerante', 'Pastillas delanteras en mal estado',
     'Pastillas traseras en mal estado', 'Juego en terminales de dirección largos',
     'Juego en terminales de dirección cortos', 'Diagnóstico general (scanner)', 'Insumos')
   and not exists (select 1 from public.taller_orden_servicios os where os.servicio_id = s.id);
