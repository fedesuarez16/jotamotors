-- Servicios de ejemplo con precio (CLP neto). Correr después de taller_servicios.sql.
-- Idempotente: no pisa servicios que ya existan con el mismo nombre.
-- Reversión: taller_servicios_seed_down.sql (borra por nombre exacto los que no estén en órdenes).

insert into public.taller_servicios (nombre, categoria, precio) values
  ('Cambio de aceite y filtro', 'Mantención', 25000),
  ('Cambio de pastillas delanteras', 'Frenos', 35000),
  ('Cambio de pastillas traseras', 'Frenos', 32000),
  ('Escaneo computarizado', 'Diagnóstico', 20000),
  ('Alineación y balanceo', 'Suspensión y dirección', 28000),
  ('Cambio de correa de distribución', 'Motor', 120000),
  ('Cambio de batería (mano de obra)', 'Eléctrico', 8000),
  ('Revisión pre-compra', 'Diagnóstico', 45000)
on conflict (lower(nombre)) do nothing;
