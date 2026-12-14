-- Servicios frecuentes del taller (mismos nombres que SERVICIOS_FRECUENTES en src/lib/servicios.ts).
-- Correr DESPUÉS de taller_servicios.sql. Idempotente: no pisa servicios que ya existan con el mismo nombre.
-- Entran DESACTIVADOS y con precio 0: el admin les pone precio y los activa en Taller → Servicios.
-- Hasta entonces el mecánico no los ve (así nunca se carga un servicio a $0).
-- Reversión: taller_servicios_frecuentes_down.sql

insert into public.taller_servicios (nombre, categoria, precio, activo) values
  ('Alineación', 'Frecuentes', 0, false),
  ('Reapriete del tren delantero', 'Frecuentes', 0, false),
  ('Verificar niveles y fluidos', 'Frecuentes', 0, false),
  ('Engrase y lubricación de puertas', 'Frecuentes', 0, false),
  ('Servicio, mano de obra', 'Frecuentes', 0, false),
  ('Revisión de frenos', 'Frecuentes', 0, false),
  ('Cambio de bujías', 'Frecuentes', 0, false),
  ('Limpieza del cuerpo de aceleración', 'Frecuentes', 0, false),
  ('Cilindro de freno con fugas', 'Frecuentes', 0, false),
  ('Balanceo de ruedas', 'Frecuentes', 0, false),
  ('Cambio de líquido refrigerante', 'Frecuentes', 0, false),
  ('Pastillas delanteras en mal estado', 'Frecuentes', 0, false),
  ('Pastillas traseras en mal estado', 'Frecuentes', 0, false),
  ('Juego en terminales de dirección largos', 'Frecuentes', 0, false),
  ('Juego en terminales de dirección cortos', 'Frecuentes', 0, false),
  ('Diagnóstico general (scanner)', 'Frecuentes', 0, false),
  ('Insumos', 'Frecuentes', 0, false)
on conflict (lower(nombre)) do nothing;
