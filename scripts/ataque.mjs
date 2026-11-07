// Pruebas destructivas contra PASO ERP (copia aislada, base temporal)
import { DEMO_ACCOUNTS } from '../server/database.mjs';
const A = Object.fromEntries(DEMO_ACCOUNTS.map(a => [a.role, a]));
const BASE = process.env.BASE || 'http://127.0.0.1:3188';
const results = [];
const jar = {};

async function call(who, method, path, body, extra = {}) {
  const headers = { ...(extra.headers || {}) };
  if (jar[who]) headers.cookie = `paso_session=${jar[who]}`;
  let payload;
  if (body !== undefined) {
    if (extra.raw !== undefined) payload = extra.raw;
    else {
      payload = JSON.stringify(body);
      headers['content-type'] = headers['content-type'] || 'application/json';
    }
  } else if (extra.raw !== undefined) payload = extra.raw;
  const res = await fetch(BASE + path, { method, headers, body: payload, redirect: 'manual' });
  const set = res.headers.get('set-cookie');
  if (set) {
    const m = /paso_session=([a-f0-9]*)/.exec(set);
    if (m) jar[who] = m[1];
  }
  let data;
  const text = await res.text();
  try {
    data = JSON.parse(text);
  } catch {
    data = text.slice(0, 200);
  }
  return { status: res.status, data, headers: res.headers };
}
// esperado: 'rechaza' (4xx) o 'acepta' (2xx). Registramos si el sistema se comporta como debería.
function check(area, caso, r, debeRechazar, nota = '') {
  const rechazo = r.status >= 400;
  const ok = debeRechazar ? rechazo : !rechazo;
  results.push({
    area,
    caso,
    status: r.status,
    ok,
    debeRechazar,
    msg: typeof r.data === 'object' ? r.data.error || '' : '',
    nota,
  });
}
const login = (who, email, password) => call(who, 'POST', '/api/auth/login', { email, password });

// ---------------------------------------------------------------- AUTENTICACIÓN
await login('admin', A.admin.email, A.admin.password);
await login('seller', A.seller.email, A.seller.password);
await login('wh', A.warehouse.email, A.warehouse.password);

check(
  'Auth',
  "SQL injection en correo: ' OR 1=1 --",
  await login('x', "' OR 1=1 --@a.com", 'x'),
  true,
);
check(
  'Auth',
  'Correo en mayúsculas ADMIN@PASO.PE (debe funcionar)',
  await login('x2', A.admin.email.toUpperCase(), A.admin.password),
  false,
);
check(
  'Auth',
  'Contraseña de 129 caracteres',
  await login('x', 'admin@paso.pe', 'a'.repeat(129)),
  true,
);
check(
  'Auth',
  'Body que no es JSON',
  await call(
    'x',
    'POST',
    '/api/auth/login',
    {},
    { raw: 'email=a', headers: { 'content-type': 'application/x-www-form-urlencoded' } },
  ),
  true,
);
check(
  'Auth',
  'Body JSON de 70 KB',
  await call(
    'x',
    'POST',
    '/api/auth/login',
    {},
    {
      raw: JSON.stringify({ email: 'a@a.com', password: 'x'.repeat(70000) }),
      headers: { 'content-type': 'application/json' },
    },
  ),
  true,
);
check(
  'Auth',
  'Prototype pollution {"__proto__":{"role":"admin"}}',
  await call(
    'x',
    'POST',
    '/api/auth/login',
    {},
    {
      raw: '{"__proto__":{"role":"admin"},"email":"a@a.com","password":"x"}',
      headers: { 'content-type': 'application/json' },
    },
  ),
  true,
);
check(
  'Auth',
  'Cookie de sesión falsificada',
  await call('fake', 'GET', '/api/bootstrap', undefined, {
    headers: { cookie: 'paso_session=' + 'a'.repeat(64) },
  }),
  true,
);
check(
  'Auth',
  'POST desde otro origen (CSRF)',
  await call(
    'admin',
    'POST',
    '/api/cash/movements',
    { type: 'income', amount: 1, reason: 'x' },
    { headers: { origin: 'http://evil.com' } },
  ),
  true,
);
check(
  'Auth',
  'Ruta de archivo con ../ (path traversal)',
  await call('x', 'GET', '/..%2fserver%2fauth.mjs'),
  true,
);
check('Auth', 'Leer schema.sql desde la web', await call('x', 'GET', '/server/schema.sql'), true);

// Bloqueo por intentos: ¿un atacante puede bloquear la cuenta del admin legítimo?
for (let i = 0; i < 8; i++) await login('lock', 'ventas@paso.pe', 'mala' + i);
const tras = await login('seller2', A.seller.email, A.seller.password);
check(
  'Auth',
  'Tras 8 intentos fallidos, el dueño legítimo con la clave correcta queda bloqueado 15 min',
  tras,
  false,
  'Si queda bloqueado, cualquiera puede dejar sin acceso a un usuario conociendo solo su correo',
);

// ---------------------------------------------------------------- ROLES Y FUGAS DE DATOS
check(
  'Roles',
  'Vendedor crea producto',
  await call('seller', 'POST', '/api/products', {
    sku: 'H1',
    brand: 'x',
    model: 'x',
    category: 'Urbanas',
    size: '40',
    color: 'x',
    cost: 1,
    price: 2,
    min_stock: 1,
  }),
  true,
);
check('Roles', 'Vendedor consulta reportes', await call('seller', 'GET', '/api/reports'), true);
check('Roles', 'Almacén consulta una venta', await call('wh', 'GET', '/api/sales/1'), true);
check(
  'Roles',
  'Vendedor consulta una compra',
  await call('seller', 'GET', '/api/purchases/1'),
  true,
);
check(
  'Roles',
  'Vendedor crea usuario administrador',
  await call('seller', 'POST', '/api/users', {
    name: 'h',
    email: 'h@h.com',
    role: 'admin',
    password: '12345678',
  }),
  true,
);
check(
  'Roles',
  'Almacén abre caja',
  await call('wh', 'POST', '/api/cash/open', { opening_amount: 1 }),
  true,
);
const bsSeller = await call('seller', 'GET', '/api/bootstrap');
const fuga = JSON.stringify(bsSeller.data);
results.push({
  area: 'Roles',
  caso: 'Vendedor no recibe costos ni hashes de contraseñas en /api/bootstrap',
  status: bsSeller.status,
  ok: !/"cost"\s*:/.test(fuga) && !/password_hash/.test(fuga),
  debeRechazar: false,
  msg: '',
  nota: /"cost"\s*:/.test(fuga) ? 'FUGA: aparece "cost"' : '',
});
const bsWh = JSON.stringify((await call('wh', 'GET', '/api/bootstrap')).data);
results.push({
  area: 'Roles',
  caso: 'Almacén no recibe ventas ni caja en /api/bootstrap',
  status: 200,
  ok: !/"payment_method"/.test(bsWh),
  debeRechazar: false,
  msg: '',
  nota: /"payment_method"/.test(bsWh) ? 'FUGA: ve ventas' : '',
});

// ---------------------------------------------------------------- PRODUCTOS
const P = o => ({
  sku: 'T-' + Math.random().toString(36).slice(2, 8),
  brand: 'Nike',
  // Modelo único: desde v1.3.0 el sistema rechaza variantes duplicadas.
  model: 'Prueba ' + Math.random().toString(36).slice(2, 8),
  category: 'Urbanas',
  size: '40',
  color: 'Negro',
  cost: 50,
  price: 100,
  min_stock: 2,
  initial_stock: 5,
  ...o,
});
check(
  'Productos',
  'Talla con letras "abc"',
  await call('admin', 'POST', '/api/products', P({ size: 'abc' })),
  true,
  'Una talla debería ser numérica (ej. 35 a 46)',
);
check(
  'Productos',
  'Talla negativa "-5"',
  await call('admin', 'POST', '/api/products', P({ size: '-5' })),
  true,
);
check(
  'Productos',
  'Talla "0"',
  await call('admin', 'POST', '/api/products', P({ size: '0' })),
  true,
);
check(
  'Productos',
  'Color con emoji y símbolos "😀###"',
  await call('admin', 'POST', '/api/products', P({ color: '😀###' })),
  true,
);
check(
  'Productos',
  'Precio de venta menor que el costo (vende a pérdida)',
  await call('admin', 'POST', '/api/products', P({ cost: 200, price: 100 })),
  true,
  'Al menos debería advertir',
);
check(
  'Productos',
  'Costo 0',
  await call('admin', 'POST', '/api/products', P({ cost: 0 })),
  true,
  'Puede ser válido, pero distorsiona el margen',
);
check(
  'Productos',
  'Precio con 3 decimales 10.555',
  await call('admin', 'POST', '/api/products', P({ price: 10.555 })),
  true,
);
check(
  'Productos',
  'Precio como texto "100"',
  await call('admin', 'POST', '/api/products', P({ price: '100' })),
  true,
);
check(
  'Productos',
  'Precio de S/ 9,999,999',
  await call('admin', 'POST', '/api/products', P({ price: 9999999 })),
  true,
  'Absurdo para una zapatilla; falta un tope realista',
);
check(
  'Productos',
  'Stock inicial negativo',
  await call('admin', 'POST', '/api/products', P({ initial_stock: -1 })),
  true,
);
check(
  'Productos',
  'Stock mínimo decimal 1.5',
  await call('admin', 'POST', '/api/products', P({ min_stock: 1.5 })),
  true,
);
check(
  'Productos',
  'Categoría inventada',
  await call('admin', 'POST', '/api/products', P({ category: 'Hackeo' })),
  true,
);
check(
  'Productos',
  'SKU con espacios "AB CD"',
  await call('admin', 'POST', '/api/products', P({ sku: 'AB CD' })),
  true,
);
check(
  'Productos',
  'SKU de 41 caracteres',
  await call('admin', 'POST', '/api/products', P({ sku: 'X'.repeat(41) })),
  true,
);
check(
  'Productos',
  'Marca solo con espacios',
  await call('admin', 'POST', '/api/products', P({ brand: '    ' })),
  true,
);
const dup1 = await call(
  'admin',
  'POST',
  '/api/products',
  P({ sku: 'DUPA-1', brand: 'Adidas', model: 'Samba', size: '41', color: 'Blanco' }),
);
const dup2 = await call(
  'admin',
  'POST',
  '/api/products',
  P({ sku: 'DUPA-2', brand: 'Adidas', model: 'Samba', size: '41', color: 'Blanco' }),
);
check(
  'Productos',
  'Misma variante (marca+modelo+talla+color) con otro SKU',
  dup2,
  true,
  'Se crean dos registros del mismo producto y el stock se parte en dos',
);
check(
  'Productos',
  'SKU repetido en minúsculas',
  await call('admin', 'POST', '/api/products', P({ sku: 'dupa-1' })),
  true,
);
const xss = await call(
  'admin',
  'POST',
  '/api/products',
  P({ sku: 'XSS-1', model: '<img src=x onerror=alert(1)>' }),
);
check(
  'Productos',
  'Modelo con código HTML/JS (se guarda; luego se revisa si se ejecuta en pantalla)',
  xss,
  false,
);

// ---------------------------------------------------------------- CLIENTES Y PROVEEDORES
check(
  'Contactos',
  'DNI con letras "ABCDEFGH"',
  await call('admin', 'POST', '/api/customers', { name: 'Juan', document: 'ABCDEFGH' }),
  true,
  'DNI = 8 dígitos, RUC = 11 dígitos',
);
check(
  'Contactos',
  'DNI de 3 dígitos "123"',
  await call('admin', 'POST', '/api/customers', { name: 'Juan', document: '123' }),
  true,
);
check(
  'Contactos',
  'Teléfono con letras "llámame"',
  await call('admin', 'POST', '/api/customers', { name: 'Juan', phone: 'llámame' }),
  true,
);
check(
  'Contactos',
  'Nombre solo con números "12345"',
  await call('admin', 'POST', '/api/customers', { name: '12345' }),
  true,
);
const c1 = await call('admin', 'POST', '/api/customers', {
  name: 'Ana Ruiz',
  document: '45678912',
});
check(
  'Contactos',
  'Cliente con el mismo DNI que otro ya registrado',
  await call('admin', 'POST', '/api/customers', { name: 'Otra Persona', document: '45678912' }),
  true,
  'Duplica clientes y parte su historial',
);
check(
  'Contactos',
  'Proveedor con RUC de 5 dígitos',
  await call('admin', 'POST', '/api/suppliers', { name: 'Prov', document: '12345' }),
  true,
);
const csv = await call('admin', 'POST', '/api/customers', {
  name: '=HYPERLINK("http://evil.com","Clic")',
  document: '',
});
check(
  'Contactos',
  'Nombre que empieza con "=" (inyección de fórmulas al exportar a Excel)',
  csv,
  true,
  'Se revisa también el exportador CSV',
);
check(
  'Contactos',
  'Vendedor edita los datos de un proveedor',
  await call('seller', 'PUT', '/api/suppliers/1', { name: 'Cambiado' }),
  true,
);

// ---------------------------------------------------------------- CAJA
check(
  'Caja',
  'Abrir una segunda caja',
  await call('admin', 'POST', '/api/cash/open', { opening_amount: 100 }),
  true,
);
check(
  'Caja',
  'Ingreso negativo -50',
  await call('admin', 'POST', '/api/cash/movements', { type: 'income', amount: -50, reason: 'x' }),
  true,
);
check(
  'Caja',
  'Egreso mayor al efectivo disponible',
  await call('admin', 'POST', '/api/cash/movements', {
    type: 'expense',
    amount: 9999999,
    reason: 'robo',
  }),
  true,
);
check(
  'Caja',
  'Ingreso de S/ 9,999,999 sin ninguna aprobación',
  await call('seller', 'POST', '/api/cash/movements', {
    type: 'income',
    amount: 9999999,
    reason: 'x',
  }),
  true,
  'Un vendedor puede inflar la caja; falta tope o aprobación',
);
check(
  'Caja',
  'Motivo de una sola letra "x"',
  await call('seller', 'POST', '/api/cash/movements', { type: 'income', amount: 1, reason: 'x' }),
  true,
  'El motivo no exige contenido real',
);

// ---------------------------------------------------------------- VENTAS
const prods = (await call('admin', 'GET', '/api/bootstrap')).data.products;
const pr = prods.find(p => p.active && p.stock >= 3);
const rid = () => 'r-' + Math.random().toString(36).slice(2);
const S = o => ({
  items: [{ product_id: pr.id, quantity: 1 }],
  payment_method: 'cash',
  request_id: rid(),
  ...o,
});
check(
  'Ventas',
  'Cantidad 0',
  await call('seller', 'POST', '/api/sales', S({ items: [{ product_id: pr.id, quantity: 0 }] })),
  true,
);
check(
  'Ventas',
  'Cantidad negativa -2 (intentar sumar stock)',
  await call('seller', 'POST', '/api/sales', S({ items: [{ product_id: pr.id, quantity: -2 }] })),
  true,
);
check(
  'Ventas',
  'Cantidad decimal 1.5',
  await call('seller', 'POST', '/api/sales', S({ items: [{ product_id: pr.id, quantity: 1.5 }] })),
  true,
);
check(
  'Ventas',
  'Mismo producto en dos líneas',
  await call(
    'seller',
    'POST',
    '/api/sales',
    S({
      items: [
        { product_id: pr.id, quantity: 1 },
        { product_id: pr.id, quantity: 1 },
      ],
    }),
  ),
  true,
);
check(
  'Ventas',
  'Producto que no existe (id 99999)',
  await call('seller', 'POST', '/api/sales', S({ items: [{ product_id: 99999, quantity: 1 }] })),
  true,
);
check(
  'Ventas',
  'Cliente que no existe',
  await call('seller', 'POST', '/api/sales', S({ customer_id: 99999 })),
  true,
);
check(
  'Ventas',
  'Medio de pago "bitcoin"',
  await call('seller', 'POST', '/api/sales', S({ payment_method: 'bitcoin' })),
  true,
);
check(
  'Ventas',
  'Enviar un precio falso de S/ 0.01 en el cuerpo',
  await call(
    'seller',
    'POST',
    '/api/sales',
    S({ items: [{ product_id: pr.id, quantity: 1, unit_price: 0.01 }], total: 0.01 }),
  ),
  false,
  'Debe aceptar pero cobrar el precio real',
);
const ventaFalsa = results.at(-1);
const reuse = rid();
await call('seller', 'POST', '/api/sales', S({ request_id: reuse }));
check(
  'Ventas',
  'Otro usuario reutiliza el mismo request_id',
  await call('admin', 'POST', '/api/sales', S({ request_id: reuse })),
  true,
);

// Venta concurrente del último par
const last = (await call('admin', 'POST', '/api/products', P({ sku: 'ULT-1', initial_stock: 1 })))
  .data.id;
const carrera = await Promise.all(
  Array.from({ length: 15 }, () =>
    call('seller', 'POST', '/api/sales', S({ items: [{ product_id: last, quantity: 1 }] })),
  ),
);
const vendidas = carrera.filter(r => r.status < 300).length;
results.push({
  area: 'Ventas',
  caso: '15 ventas simultáneas del último par en stock',
  status: 0,
  ok: vendidas === 1,
  debeRechazar: false,
  msg: `${vendidas} ventas registradas`,
  nota: '',
});

// Editar un producto ya vendido: ¿cambia la constancia antigua?
const ventaHist = (await call('seller', 'POST', '/api/sales', S())).data.id;
const antes = (await call('admin', 'GET', `/api/sales/${ventaHist}`)).data.items[0];
const prFull = (await call('admin', 'GET', '/api/bootstrap')).data.products.find(
  p => p.id === pr.id,
);
await call('admin', 'PUT', `/api/products/${pr.id}`, {
  ...prFull,
  cost: prFull.cost / 100,
  price: prFull.price / 100,
  model: 'MODELO CAMBIADO',
  size: '99',
});
const despues = (await call('admin', 'GET', `/api/sales/${ventaHist}`)).data.items[0];
results.push({
  area: 'Ventas',
  caso: 'Editar modelo/talla de un producto vendido NO debe alterar constancias pasadas',
  status: 0,
  ok: antes.model === despues.model && antes.size === despues.size,
  debeRechazar: false,
  msg: `antes: ${antes.model} t.${antes.size} → después: ${despues.model} t.${despues.size}`,
  nota: 'Reescribe el historial de ventas',
});

// Producto desactivado con compra pendiente
const inact = (await call('admin', 'POST', '/api/products', P({ sku: 'INAC-1', initial_stock: 0 })))
  .data.id;
const compra = (
  await call('admin', 'POST', '/api/purchases', {
    supplier_id: 1,
    items: [{ product_id: inact, quantity: 10, unit_cost: 50 }],
  })
).data.id;
const pi = (await call('admin', 'GET', '/api/bootstrap')).data.products.find(p => p.id === inact);
await call('admin', 'PUT', `/api/products/${inact}`, {
  ...pi,
  cost: pi.cost / 100,
  price: pi.price / 100,
  active: 0,
});
check(
  'Compras',
  'Recibir una compra de un producto que se desactivó después',
  await call('wh', 'POST', `/api/purchases/${compra}/receive`, {}),
  true,
  'Suma stock a un producto inactivo',
);
check(
  'Compras',
  'Costo unitario de compra 0',
  await call('admin', 'POST', '/api/purchases', {
    supplier_id: 1,
    items: [{ product_id: pr.id, quantity: 1, unit_cost: 0 }],
  }),
  true,
);
check(
  'Compras',
  'Proveedor inexistente',
  await call('admin', 'POST', '/api/purchases', {
    supplier_id: 999,
    items: [{ product_id: pr.id, quantity: 1, unit_cost: 5 }],
  }),
  true,
);
check(
  'Compras',
  'Anular compra pendiente sin motivo',
  await call('admin', 'POST', `/api/purchases/1/cancel`, {}),
  true,
);
check(
  'Compras',
  'Anular compra pendiente con motivo',
  await call('admin', 'POST', `/api/purchases/1/cancel`, { reason: 'Pedido duplicado' }),
  false,
);
check(
  'Compras',
  'Recibir una compra ya anulada',
  await call('admin', 'POST', `/api/purchases/1/receive`, {}),
  true,
);
const ultimaVenta = (await call('admin', 'GET', '/api/bootstrap')).data.sales[0].id;
check(
  'Ventas',
  'Vendedor intenta anular una venta',
  await call('seller', 'POST', `/api/sales/${ultimaVenta}/void`, { reason: 'Error de registro' }),
  true,
);
check(
  'Ventas',
  'Anular venta de la caja abierta con motivo',
  await call('admin', 'POST', `/api/sales/${ultimaVenta}/void`, { reason: 'Error de registro' }),
  false,
);
check(
  'Ventas',
  'Anular dos veces la misma venta',
  await call('admin', 'POST', `/api/sales/${ultimaVenta}/void`, { reason: 'Error de registro' }),
  true,
);

// Costo al recibir: ¿promedia o pisa?
const cp = (
  await call('admin', 'POST', '/api/products', P({ sku: 'COSTO-1', cost: 100, initial_stock: 10 }))
).data.id;
const cc = (
  await call('admin', 'POST', '/api/purchases', {
    supplier_id: 1,
    items: [{ product_id: cp, quantity: 1, unit_cost: 10 }],
  })
).data.id;
await call('admin', 'POST', `/api/purchases/${cc}/receive`, {});
const costoNuevo =
  (await call('admin', 'GET', '/api/bootstrap')).data.products.find(p => p.id === cp).cost / 100;
results.push({
  area: 'Compras',
  caso: 'Recibir 1 par a S/ 10 sobre 10 pares a S/ 100: el costo debería promediarse (~S/ 91.82)',
  status: 0,
  ok: Math.abs(costoNuevo - 91.82) < 1,
  debeRechazar: false,
  msg: `costo resultante: S/ ${costoNuevo}`,
  nota: 'Distorsiona el margen bruto de los reportes',
});

// ---------------------------------------------------------------- INVENTARIO
check(
  'Inventario',
  'Almacén suma 100,000 pares con motivo "x"',
  await call('wh', 'POST', '/api/inventory/adjustments', {
    product_id: pr.id,
    quantity: 100000,
    reason: 'x',
  }),
  true,
  'Ajustes sin tope ni aprobación',
);
check(
  'Inventario',
  'Ajuste con cantidad decimal 2.5',
  await call('wh', 'POST', '/api/inventory/adjustments', {
    product_id: pr.id,
    quantity: 2.5,
    reason: 'conteo',
  }),
  true,
);

// ---------------------------------------------------------------- USUARIOS
check(
  'Usuarios',
  'Contraseña débil "12345678"',
  await call('admin', 'POST', '/api/users', {
    name: 'Débil',
    email: 'debil@paso.pe',
    role: 'seller',
    password: '12345678',
  }),
  true,
  'Sin exigencia de complejidad',
);
check(
  'Usuarios',
  'Contraseña de solo espacios',
  await call('admin', 'POST', '/api/users', {
    name: 'Esp',
    email: 'esp@paso.pe',
    role: 'seller',
    password: '        ',
  }),
  true,
);
check(
  'Usuarios',
  'Nombre de usuario "<script>"',
  await call('admin', 'POST', '/api/users', {
    name: '<script>alert(1)</script>',
    email: 'xs@paso.pe',
    role: 'seller',
    password: 'Segura123!',
  }),
  false,
  'Se guarda; el riesgo depende de que la pantalla lo escape',
);
check(
  'Usuarios',
  'Admin se quita a sí mismo el rol',
  await call('admin', 'PUT', '/api/users/1', {
    name: 'A',
    email: 'admin@paso.pe',
    role: 'seller',
    active: 1,
  }),
  true,
);
check(
  'Usuarios',
  'Correo de usuario ya usado por otro',
  await call('admin', 'POST', '/api/users', {
    name: 'Clon',
    email: 'ventas@paso.pe',
    role: 'seller',
    password: 'Segura123!',
  }),
  true,
);

// ---------------------------------------------------------------- REPORTES Y HTTP
check(
  'Reportes',
  'Fecha imposible 2026-02-30',
  await call('admin', 'GET', '/api/reports?from=2026-02-30&to=2026-03-01'),
  true,
);
check(
  'Reportes',
  'Desde mayor que hasta',
  await call('admin', 'GET', '/api/reports?from=2026-12-01&to=2026-01-01'),
  true,
);
const t0 = Date.now();
const big = await call('admin', 'GET', '/api/reports?from=0001-01-01&to=9999-12-31');
results.push({
  area: 'Reportes',
  caso: 'Rango de fechas de 10,000 años',
  status: big.status,
  ok: big.status >= 400,
  debeRechazar: true,
  msg: `${Date.now() - t0} ms`,
  nota: 'No hay límite de rango',
});
check('HTTP', 'Método DELETE', await call('admin', 'DELETE', '/api/products/1'), true);
check(
  'HTTP',
  'Content-Type "application/json-falso"',
  await call(
    'admin',
    'POST',
    '/api/customers',
    {},
    { raw: JSON.stringify({ name: 'CT' }), headers: { 'content-type': 'application/json-falso' } },
  ),
  true,
  'Acepta tipos que solo empiezan con application/json',
);
check(
  'HTTP',
  'ID enorme en la ruta /api/sales/99999999999999999999',
  await call('admin', 'GET', '/api/sales/99999999999999999999'),
  true,
);

// Sesión: ¿el cambio de contraseña propio cierra la sesión actual?
// Salida
console.log(JSON.stringify({ results, ventaFalsa }, null, 1));
