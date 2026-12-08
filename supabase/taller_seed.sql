-- Datos de prueba del módulo Taller. NO toca datos existentes:
-- clientes nuevos marcados con etiquetas = 'seed-taller' y emails @jotamotors.test.
-- Reversión: taller_seed_down.sql. Correr después de taller.sql.
--
-- Mecánicos de prueba (la contraseña NO se documenta en el repo; cambiarla tras el seed):
--   usuario "mecanico1" → Pedro Soto
--   usuario "mecanico2" → Matías Rojas

do $$
declare
  m1 uuid; m2 uuid;
  c uuid[] := '{}'; v uuid[] := '{}';
  p_5w30 uuid; p_10w40 uuid; p_faceite uuid; p_faire uuid; p_fcabina uuid;
  p_pastillas uuid; p_disco uuid; p_bujia uuid; p_dot4 uuid; p_refrig uuid;
  f uuid; o uuid; t uuid;
  i int;
begin
  if exists (select 1 from public.clientes where etiquetas = 'seed-taller') then
    raise notice 'El seed del taller ya estaba cargado; no se hace nada.';
    return;
  end if;

  -- Mecánicos
  insert into public.taller_usuarios (nombre, usuario, password_hash, rol, telefono)
  values ('Pedro Soto', 'mecanico1', 'scrypt$6a6d2d7365656431$2c1b6aff040c18eb29bcd774cb92fafdecdb79082a74ee8032c83b7a68fb77d03151e64ea4ba901af0c1e9e06b61a269565a6384f9a72921d3756463a128e0f0', 'mecanico', '+56911111111')
  returning id into m1;
  insert into public.taller_usuarios (nombre, usuario, password_hash, rol, telefono)
  values ('Matías Rojas', 'mecanico2', 'scrypt$6a6d2d7365656432$6433d78a690ea0acec6df0156987b589988454209a82999a58050085018d78e8246e02772d2264e31aa2a2e7ed8c562404cde1cb795cb95fc2eeea8c360d3a0a', 'mecanico', '+56922222222')
  returning id into m2;

  -- Clientes de prueba (tabla existente, filas nuevas marcadas)
  for i in 1..5 loop
    insert into public.clientes (nombre, apellido, email, telefono, etiquetas, fuente, rut)
    values (
      (array['Camila', 'Jorge', 'Valentina', 'Rodrigo', 'Francisca'])[i],
      (array['Muñoz', 'González', 'Díaz', 'Pérez', 'Fuentes'])[i],
      'seed-taller-' || i || '@jotamotors.test',
      '+5699000000' || i,
      'seed-taller',
      'taller',
      (array['12.345.678-5', '9.876.543-3', '15.432.198-K', '17.654.321-0', '11.222.333-9'])[i]
    )
    returning id into f;
    c := c || f;
  end loop;

  -- Vehículos
  for i in 1..5 loop
    insert into public.taller_vehiculos (patente, marca, modelo, anio, kilometraje, cliente_id)
    values (
      (array['KXPT21', 'HJRS45', 'LBGW88', 'FZKD10', 'JPRT77'])[i],
      (array['Toyota', 'Chevrolet', 'Hyundai', 'Kia', 'Nissan'])[i],
      (array['Yaris', 'Sail', 'Tucson', 'Morning', 'Navara'])[i],
      (array[2019, 2017, 2021, 2020, 2018])[i],
      (array[58200, 112400, 41000, 67350, 98700])[i],
      c[i]
    )
    returning id into f;
    v := v || f;
  end loop;

  -- Inventario (10 productos). Tras las OTs quedan bajo mínimo:
  -- Aceite 10W40, Filtro de aire, Disco de freno, Refrigerante.
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Aceite 5W30 sintético',        'aceite',   'L',      40, 10,  6500,  9900) returning id into p_5w30;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Aceite 10W40 semisintético',   'aceite',   'L',      12, 10,  4800,  7500) returning id into p_10w40;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Filtro de aceite',             'filtro',   'unidad', 14,  4,  3200,  5900) returning id into p_faceite;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Filtro de aire',               'filtro',   'unidad',  3,  3,  5500,  9900) returning id into p_faire;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Filtro de cabina',             'filtro',   'unidad',  6,  2,  4800,  8900) returning id into p_fcabina;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Pastillas de freno delanteras','repuesto', 'juego',   5,  2, 18000, 32000) returning id into p_pastillas;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Disco de freno',               'repuesto', 'unidad',  1,  2, 24000, 42000) returning id into p_disco;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Bujía iridio',                 'repuesto', 'unidad', 20,  8,  6900, 12500) returning id into p_bujia;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Líquido de frenos DOT4',       'insumo',   'L',       3,  2,  5200,  8900) returning id into p_dot4;
  insert into public.taller_productos (nombre, categoria, unidad, stock, stock_minimo, precio_costo, precio_venta) values
    ('Refrigerante',                 'insumo',   'L',       4,  5,  3500,  6500) returning id into p_refrig;

  insert into public.taller_stock_movimientos (producto_id, tipo, cantidad, costo_unitario, proveedor, nota, created_by_nombre)
  select id, 'entrada', stock, precio_costo, 'Proveedor de prueba', 'Stock inicial (seed)', 'seed'
  from public.taller_productos
  where id in (p_5w30, p_10w40, p_faceite, p_faire, p_fcabina, p_pastillas, p_disco, p_bujia, p_dot4, p_refrig);

  -- OT 1: ingresada (rápido)
  insert into public.taller_fichas_ingreso (vehiculo_id, tipo, kilometraje, combustible, testigos, created_by_nombre)
  values (v[1], 'rapido', 58200, 50, '{}', 'Administrador') returning id into f;
  insert into public.taller_ordenes (vehiculo_id, cliente_id, ficha_id, tipo_ingreso, estado, problema, kilometraje, created_by_nombre)
  values (v[1], c[1], f, 'rapido', 'ingresada', 'Mantención 60.000 km', 58200, 'Administrador') returning id into o;
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id) values (o, 'Cambio de aceite y filtro', m1);

  -- OT 2: diagnóstico (completo, con daños y testigos)
  insert into public.taller_fichas_ingreso (vehiculo_id, tipo, kilometraje, combustible, testigos, danos, observaciones, created_by_nombre)
  values (v[2], 'completo', 112400, 25, '{check_engine,frenos}',
    '[{"vista":"izquierda","x":32,"y":55,"tipo":"rayon","nota":"Rayón puerta trasera"},{"vista":"superior","x":50,"y":15,"tipo":"golpe","nota":"Abolladura capó"}]',
    'Cliente indica ruido metálico al frenar', 'Administrador') returning id into f;
  insert into public.taller_ordenes (vehiculo_id, cliente_id, ficha_id, tipo_ingreso, estado, problema, kilometraje, created_by_nombre)
  values (v[2], c[2], f, 'completo', 'diagnostico', 'Ruido al frenar y luz de check engine', 112400, 'Administrador') returning id into o;
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id, estado) values (o, 'Diagnóstico sistema de frenos', m2, 'en_curso');
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id) values (o, 'Escanear códigos de falla', m1);

  -- OT 3: reparación (completo)
  insert into public.taller_fichas_ingreso (vehiculo_id, tipo, kilometraje, combustible, testigos, created_by_nombre)
  values (v[3], 'completo', 41000, 75, '{abs}', 'Administrador') returning id into f;
  insert into public.taller_ordenes (vehiculo_id, cliente_id, ficha_id, tipo_ingreso, estado, problema, diagnostico, mano_obra, kilometraje, created_by_nombre)
  values (v[3], c[3], f, 'completo', 'reparacion', 'Vibración al frenar', 'Discos alabeados y pastillas al límite', 45000, 41000, 'Administrador') returning id into o;
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id, estado) values (o, 'Cambio de pastillas delanteras', m1, 'en_curso');
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id) values (o, 'Purga de líquido de frenos', m2);
  insert into public.taller_orden_items (orden_id, producto_id, cantidad, precio_unitario) values
    (o, p_pastillas, 1, 32000), (o, p_dot4, 0.5, 8900);

  -- OT 4: reparación (rápido)
  insert into public.taller_fichas_ingreso (vehiculo_id, tipo, kilometraje, combustible, testigos, created_by_nombre)
  values (v[4], 'rapido', 67350, 50, '{aceite}', 'Administrador') returning id into f;
  insert into public.taller_ordenes (vehiculo_id, cliente_id, ficha_id, tipo_ingreso, estado, problema, mano_obra, kilometraje, created_by_nombre)
  values (v[4], c[4], f, 'rapido', 'reparacion', 'Mantención + testigo de aceite', 25000, 67350, 'Administrador') returning id into o;
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id, estado, realizada_at) values (o, 'Cambio de aceite 5W30', m2, 'realizada', now() - interval '2 hours');
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id) values (o, 'Revisar sensor de presión de aceite', m1);
  insert into public.taller_orden_items (orden_id, producto_id, cantidad, precio_unitario) values
    (o, p_5w30, 4, 9900), (o, p_faceite, 1, 5900);

  -- OT 5: terminada
  insert into public.taller_fichas_ingreso (vehiculo_id, tipo, kilometraje, combustible, testigos, created_by_nombre)
  values (v[5], 'rapido', 98700, 100, '{}', 'Administrador') returning id into f;
  insert into public.taller_ordenes (vehiculo_id, cliente_id, ficha_id, tipo_ingreso, estado, problema, mano_obra, kilometraje, created_by_nombre, created_at)
  values (v[5], c[5], f, 'rapido', 'terminada', 'Mantención 100.000 km', 20000, 98700, 'Administrador', now() - interval '1 day') returning id into o;
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id, estado, realizada_at) values
    (o, 'Cambio de aceite 10W40 y filtro', m1, 'realizada', now() - interval '20 hours'),
    (o, 'Completar refrigerante', m2, 'realizada', now() - interval '19 hours');
  insert into public.taller_orden_items (orden_id, producto_id, cantidad, precio_unitario) values
    (o, p_10w40, 4, 7500), (o, p_faceite, 1, 5900), (o, p_refrig, 1, 6500);

  -- OT 6: entregada (visita anterior del vehículo 1)
  insert into public.taller_fichas_ingreso (vehiculo_id, tipo, kilometraje, combustible, testigos, created_by_nombre, created_at)
  values (v[1], 'completo', 48000, 50, '{}', 'Administrador', now() - interval '120 days') returning id into f;
  insert into public.taller_ordenes (vehiculo_id, cliente_id, ficha_id, tipo_ingreso, estado, problema, diagnostico, mano_obra, kilometraje, created_by_nombre, created_at, entregada_at)
  values (v[1], c[1], f, 'completo', 'entregada', 'Falla de encendido', 'Bujías gastadas', 30000, 48000, 'Administrador', now() - interval '120 days', now() - interval '118 days') returning id into o;
  insert into public.taller_tareas (orden_id, descripcion, mecanico_id, estado, realizada_at) values
    (o, 'Cambio de bujías', m1, 'realizada', now() - interval '119 days'),
    (o, 'Cambio de filtro de aire', m1, 'realizada', now() - interval '119 days');
  insert into public.taller_orden_items (orden_id, producto_id, cantidad, precio_unitario) values
    (o, p_bujia, 4, 12500), (o, p_faire, 1, 9900);
end $$;
