-- Catálogo completo del taller = el mismo listado de Cotizaciones (CATALOGO_SERVICIOS en src/lib/servicios.ts).
-- Generado desde ese archivo: 64 servicios, sin repetidos.
-- Correr DESPUÉS de taller_servicios.sql. Idempotente: se puede correr más de una vez.
-- Entran ACTIVOS y con precio 0, para que el mecánico vea la lista completa ya mismo.
-- El mecánico NUNCA ve precios (lee la vista taller_servicios_sin_precio). El admin los carga en Taller → Servicios.
-- OJO: el precio se copia a la orden al cargar el servicio; las líneas cargadas antes de ponerle precio quedan a $0
-- y el admin las corrige en la orden.
-- Si un servicio ya existe: se le pone la categoría de Cotizaciones y, si estaba desactivado y a $0 (como entraron
-- los "Frecuentes"), se activa. Los que ya tienen precio no se tocan.
-- Reversión: taller_servicios_catalogo_down.sql

insert into public.taller_servicios (nombre, categoria, precio, activo) values
  ('Alineación', 'Frecuentes', 0, true),
  ('Reapriete del tren delantero', 'Frecuentes', 0, true),
  ('Verificar niveles y fluidos', 'Frecuentes', 0, true),
  ('Engrase y lubricación de puertas', 'Frecuentes', 0, true),
  ('Servicio, mano de obra', 'Frecuentes', 0, true),
  ('Revisión de frenos', 'Frecuentes', 0, true),
  ('Cambio de bujías', 'Frecuentes', 0, true),
  ('Limpieza del cuerpo de aceleración', 'Frecuentes', 0, true),
  ('Cilindro de freno con fugas', 'Frecuentes', 0, true),
  ('Balanceo de ruedas', 'Frecuentes', 0, true),
  ('Cambio de líquido refrigerante', 'Frecuentes', 0, true),
  ('Pastillas delanteras en mal estado', 'Frecuentes', 0, true),
  ('Pastillas traseras en mal estado', 'Frecuentes', 0, true),
  ('Juego en terminales de dirección largos', 'Frecuentes', 0, true),
  ('Juego en terminales de dirección cortos', 'Frecuentes', 0, true),
  ('Diagnóstico general (scanner)', 'Frecuentes', 0, true),
  ('Insumos', 'Frecuentes', 0, true),
  ('Cambio de aceite de motor según especificación del fabricante', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de filtro de aceite', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de filtro de aire', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de filtro de combustible diésel y bencina', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de filtro de polen o habitáculo', 'Lubricación y mantenimiento de motor', 0, true),
  ('Mantención preventiva por kilometraje', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de bujías y revisión del sistema de encendido', 'Lubricación y mantenimiento de motor', 0, true),
  ('Limpieza de cuerpo de aceleración y admisión', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de refrigerante y revisión del sistema de refrigeración', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de correas, tensores y kit de distribución', 'Lubricación y mantenimiento de motor', 0, true),
  ('Revisión y reparación de fugas de aceite y refrigerante', 'Lubricación y mantenimiento de motor', 0, true),
  ('Cambio de soportes de motor y caja', 'Lubricación y mantenimiento de motor', 0, true),
  ('Diagnóstico de motor con escáner', 'Lubricación y mantenimiento de motor', 0, true),
  ('Revisión y diagnóstico del sistema de frenos', 'Frenos', 0, true),
  ('Cambio de pastillas delanteras y traseras', 'Frenos', 0, true),
  ('Cambio de discos delanteros y traseros', 'Frenos', 0, true),
  ('Rectificación de discos y tambores', 'Frenos', 0, true),
  ('Cambio de balatas y cilindros de freno', 'Frenos', 0, true),
  ('Mantención y reparación de cálipers', 'Frenos', 0, true),
  ('Cambio de líquido de frenos y purga', 'Frenos', 0, true),
  ('Cambio de flexibles y cañerías de freno', 'Frenos', 0, true),
  ('Cambio de bomba de frenos y servofreno', 'Frenos', 0, true),
  ('Regulación y reparación de freno de estacionamiento', 'Frenos', 0, true),
  ('Diagnóstico del sistema ABS y cambio de sensores', 'Frenos', 0, true),
  ('Diagnóstico y revisión de tren delantero', 'Tren delantero, suspensión y dirección', 0, true),
  ('Reparación de tren delantero', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de bandejas delanteras', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de bujes de bandejas', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de rótulas de suspensión', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de amortiguadores delanteros', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de amortiguadores traseros', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de cazoletas y rodamientos de amortiguadores', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de topes y guardapolvos de amortiguadores', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de espirales de suspensión', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de bieletas', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de bujes de barra estabilizadora', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de terminales de dirección', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de terminales axiales', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de fuelles de dirección', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de cremallera de dirección', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de bomba de dirección hidráulica', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de mangueras de dirección hidráulica', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de líquido de dirección hidráulica', 'Tren delantero, suspensión y dirección', 0, true),
  ('Diagnóstico de dirección eléctrica', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de rodamientos de rueda', 'Tren delantero, suspensión y dirección', 0, true),
  ('Cambio de mazas de rueda', 'Tren delantero, suspensión y dirección', 0, true),
  ('Alineación de dirección', 'Tren delantero, suspensión y dirección', 0, true)
on conflict (lower(nombre)) do update
  set categoria = excluded.categoria,
      activo = taller_servicios.activo or taller_servicios.precio = 0,
      updated_at = now();

notify pgrst, 'reload schema';
