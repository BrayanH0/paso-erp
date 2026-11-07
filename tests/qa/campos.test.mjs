// QA · Matriz de validación de campos por API (capa a). Cada caso: formulario, campo, regla, entrada y resultado esperado.
// "ok" = el servidor debe aceptar (2xx). "no" = debe rechazar con 400/403/404/409/413/415 y un mensaje.
// Ejecutar: node --test tests/qa/campos.test.mjs   (resultados en qa/resultados/campos-api.json)
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, saveResults, uniq } from './helpers.mjs';

const S = (n, c = 'a') => c.repeat(n);
const results = [];
let srv, admin, seller, warehouse, productId, saleProductId;

const product = (over = {}) => {
  const u = uniq();
  return {
    sku: `QA-${u}`,
    brand: 'QA Marca',
    model: `Modelo ${u}`,
    category: 'Running',
    size: '40',
    color: 'Negro',
    cost: 100,
    price: 150,
    min_stock: 2,
    initial_stock: 5,
    ...over,
  };
};
const without = (obj, key) => {
  const copy = { ...obj };
  delete copy[key];
  return copy;
};
const cashNow = async () => (await srv.request('/bootstrap', { cookie: admin })).body.cash?.current;
async function ensureClosed() {
  const c = await cashNow();
  if (c) await srv.request('/cash/close', { cookie: admin, body: { counted_amount: c.expected / 100 } });
}
async function ensureOpen() {
  if (!(await cashNow())) await srv.request('/cash/open', { cookie: admin, body: { opening_amount: 500 } });
}

// [formulario, campo, regla, entrada (texto para el informe), esperado, acción]
const cases = [];
const add = (form, field, rule, input, expect, run) => cases.push({ form, field, rule, input, expect, run });

// ---------- Productos ----------
const P = (field, rule, input, expect, over, raw) =>
  add('Productos', field, rule, input, expect, () =>
    raw
      ? srv.request('/products', { cookie: admin, raw: raw(product()) })
      : srv.request('/products', { cookie: admin, body: typeof over === 'function' ? over() : product(over) }),
  );
P('(todos)', 'Producto válido de referencia', 'valores válidos', 'ok', {});
P('sku', 'Obligatorio', 'vacío', 'no', { sku: '' });
P('sku', 'Obligatorio', 'solo espacios', 'no', { sku: '   ' });
P('sku', 'Obligatorio', 'null', 'no', { sku: null });
P('sku', 'Obligatorio', 'campo ausente', 'no', () => without(product(), 'sku'));
P('sku', 'Sin espacios', '"NK AF1"', 'no', { sku: 'NK AF1' });
P('sku', 'Solo letras/números/.-_', '<script>', 'no', { sku: '<script>' });
P('sku', 'Solo letras/números/.-_', "' OR 1=1 --", 'no', { sku: "' OR 1=1 --" });
P('sku', 'Solo letras/números/.-_', 'emoji 👟', 'no', { sku: 'NK👟' });
P('sku', 'Máximo 40', '40 caracteres', 'ok', () => product({ sku: `Q${uniq()}`.padEnd(40, 'X') }));
P('sku', 'Máximo 40', '41 caracteres', 'no', { sku: S(41, 'X') });
P('sku', 'Único', 'SKU existente', 'no', () => product({ sku: 'QA-DUP-SKU' }));
P('brand', 'Obligatoria', 'vacía', 'no', { brand: '' });
P('brand', 'Máximo 60', '60 caracteres', 'ok', { brand: S(60) });
P('brand', 'Máximo 60', '61 caracteres', 'no', { brand: S(61) });
P('brand', 'Texto libre (se guarda tal cual)', '<script>alert(1)</script>', 'ok', { brand: '<script>alert(1)</script>' });
P('brand', 'Tipo texto', 'número 123', 'no', { brand: 123 });
P('model', 'Máximo 100', '100 caracteres', 'ok', () => product({ model: `${uniq()}`.padEnd(100, 'm') }));
P('model', 'Máximo 100', '101 caracteres', 'no', { model: S(101) });
P('model', 'Máximo 100', '10,000 caracteres', 'no', { model: S(10000) });
P('category', 'Lista cerrada', '"Otra"', 'no', { category: 'Otra' });
P('category', 'Lista cerrada', 'vacía', 'no', { category: '' });
P('size', 'Talla 15 a 50', '"15" (mínimo)', 'ok', { size: '15' });
P('size', 'Talla 15 a 50', '"50" (máximo)', 'ok', { size: '50' });
P('size', 'Talla 15 a 50', '"14.5" (debajo)', 'no', { size: '14.5' });
P('size', 'Talla 15 a 50', '"50.5" (encima)', 'no', { size: '50.5' });
P('size', 'Medias tallas', '"40.5"', 'ok', { size: '40.5' });
P('size', 'Medias tallas', '"40.3"', 'no', { size: '40.3' });
P('size', 'Numérica', '"abc"', 'no', { size: 'abc' });
P('size', 'Numérica', '"-5"', 'no', { size: '-5' });
P('size', 'Numérica', '"0"', 'no', { size: '0' });
P('size', 'Formato', '"1e1"', 'no', { size: '1e1' });
P('color', 'Letras, espacio, / y -', '"Blanco/Negro"', 'ok', { color: 'Blanco/Negro' });
P('color', 'Letras, espacio, / y -', '"Rojo1"', 'no', { color: 'Rojo1' });
P('color', 'Letras, espacio, / y -', 'emoji 🔥', 'no', { color: '🔥' });
P('color', 'Máximo 40', '41 letras', 'no', { color: S(41) });
P('cost', 'Costo ≥ 0 (0 permitido, CC-04)', '0', 'ok', { cost: 0, price: 10 });
P('cost', 'Costo ≥ 0', '-1', 'no', { cost: -1 });
P('cost', 'Hasta 2 decimales', '0.001', 'no', { cost: 0.001 });
P('cost', 'Tipo número', '"100" (texto)', 'no', { cost: '100' });
P('cost', 'Máximo S/ 20,000', '20000 (con precio 20000)', 'ok', { cost: 20000, price: 20000 });
P('cost', 'Máximo S/ 20,000', '20000.01', 'no', { cost: 20000.01, price: 20000.01 });
P('cost', 'Número finito', '1e400 (Infinity)', 'no', null, b => JSON.stringify(b).replace('"cost":100', '"cost":1e400'));
P('cost', 'Número finito', 'NaN (null en JSON)', 'no', { cost: NaN });
P('price', 'Precio ≥ costo', 'precio = costo', 'ok', { cost: 100, price: 100 });
P('price', 'Precio ≥ costo', 'precio = costo − 0.01', 'no', { cost: 100, price: 99.99 });
P('price', 'Precio > 0', '0', 'no', { cost: 0, price: 0 });
P('price', 'Precio > 0', '0.01 con costo 0', 'ok', { cost: 0, price: 0.01 });
P('price', 'Máximo S/ 20,000', '20000', 'ok', { price: 20000 });
P('price', 'Máximo S/ 20,000', '20000.01', 'no', { price: 20000.01 });
P('price', 'Máximo S/ 20,000', '1e5', 'no', { price: 1e5 });
P('price', 'Hasta 2 decimales', '150.005', 'no', { price: 150.005 });
P('min_stock', 'Entero 0 a 10,000', '0', 'ok', { min_stock: 0 });
P('min_stock', 'Entero 0 a 10,000', '10000', 'ok', { min_stock: 10000 });
P('min_stock', 'Entero 0 a 10,000', '10001', 'no', { min_stock: 10001 });
P('min_stock', 'Entero 0 a 10,000', '-1', 'no', { min_stock: -1 });
P('min_stock', 'Entero', '0.5', 'no', { min_stock: 0.5 });
P('initial_stock', 'Entero 0 a 100,000', '100000', 'ok', { initial_stock: 100000 });
P('initial_stock', 'Entero 0 a 100,000', '100001', 'no', { initial_stock: 100001 });
P('initial_stock', 'Entero 0 a 100,000', '-1', 'no', { initial_stock: -1 });
P('initial_stock', 'Opcional', 'ausente', 'ok', () => without(product(), 'initial_stock'));
P('variante', 'Única (marca+modelo+talla+color)', 'misma variante, otro SKU', 'no', () =>
  product({ model: 'Variante QA Duplicada' }),
);
P('variante', 'Única sin importar mayúsculas', 'marca/modelo/color en mayúsculas', 'no', () =>
  product({ brand: 'QA MARCA', model: 'VARIANTE QA DUPLICADA', color: 'NEGRO' }),
);

// ---------- Ajuste de inventario ----------
const A = (field, rule, input, expect, body, who = () => warehouse) =>
  add('Ajuste de inventario', field, rule, input, expect, () =>
    srv.request('/inventory/adjustments', { cookie: who(), body: { product_id: productId, quantity: 1, reason: 'Conteo físico', ...body() } }),
  );
A('quantity', 'Almacén hasta 200 pares', '200', 'ok', () => ({ quantity: 200 }));
A('quantity', 'Almacén hasta 200 pares', '201', 'no', () => ({ quantity: 201 }));
A('quantity', 'Almacén hasta 200 pares', '-200', 'ok', () => ({ quantity: -200 }));
A('quantity', 'Almacén hasta 200 pares', '-201', 'no', () => ({ quantity: -201 }));
A('quantity', 'Distinta de cero', '0', 'no', () => ({ quantity: 0 }));
A('quantity', 'Entero', '0.5', 'no', () => ({ quantity: 0.5 }));
A('quantity', 'Tipo número', '"5" (texto)', 'no', () => ({ quantity: '5' }));
A('quantity', 'Sin stock negativo', '-9999 (admin)', 'no', () => ({ quantity: -9999 }), () => admin);
A('quantity', 'Admin sin tope de 200', '201 (admin)', 'ok', () => ({ quantity: 201 }), () => admin);
A('reason', 'Motivo ≥ 5 letras o números', '"abcde"', 'ok', () => ({ reason: 'abcde' }));
A('reason', 'Motivo ≥ 5 letras o números', '"abcd"', 'no', () => ({ reason: 'abcd' }));
A('reason', 'Obligatorio', 'vacío', 'no', () => ({ reason: '' }));
A('reason', 'Obligatorio', 'solo espacios', 'no', () => ({ reason: '     ' }));
A('reason', 'Máximo 250', '250 caracteres', 'ok', () => ({ reason: S(250) }));
A('reason', 'Máximo 250', '251 caracteres', 'no', () => ({ reason: S(251) }));
A('reason', 'Texto libre', '<img src=x onerror=alert(1)>', 'ok', () => ({ reason: '<img src=x onerror=alert(1)>' }));
A('product_id', 'Producto existente', '999999', 'no', () => ({ product_id: 999999 }));
A('product_id', 'Entero', '"1" (texto)', 'no', () => ({ product_id: '1' }));
A('(rol)', 'Vendedor no ajusta', 'vendedor', 'no', () => ({}), () => seller);

// ---------- Clientes y proveedores ----------
const C = (kind, field, rule, input, expect, body, who = () => (kind === 'customers' ? seller : admin)) =>
  add(kind === 'customers' ? 'Clientes' : 'Proveedores', field, rule, input, expect, () =>
    srv.request(`/${kind}`, { cookie: who(), body: { name: `Contacto ${uniq()}`, ...body() } }),
  );
C('customers', 'name', 'Obligatorio', 'vacío', 'no', () => ({ name: '' }));
C('customers', 'name', 'Debe tener letras', '"12345"', 'no', () => ({ name: '12345' }));
C('customers', 'name', 'Máximo 120', '120 caracteres', 'ok', () => ({ name: S(120) }));
C('customers', 'name', 'Máximo 120', '121 caracteres', 'no', () => ({ name: S(121) }));
C('customers', 'name', 'Texto libre', '<script>alert(1)</script>', 'ok', () => ({ name: '<script>alert(1)</script>' }));
C('customers', 'name', 'Texto libre (CSV con apóstrofo)', '=HYPERLINK("x")', 'ok', () => ({ name: '=HYPERLINK("http://x")' }));
C('customers', 'name', "Texto libre", "O'Brien \"Ñandú\"", 'ok', () => ({ name: `O'Brien "Ñandú"` }));
C('customers', 'document', 'DNI de 8 dígitos', '"12345678"', 'ok', () => ({ document: String(10000000 + Math.floor(Math.random() * 8999999)) }));
C('customers', 'document', 'DNI de 8 dígitos', '"1234567" (7)', 'no', () => ({ document: '1234567' }));
C('customers', 'document', 'Formato DNI/RUC/CE', '"ABCDEFGH"', 'no', () => ({ document: 'ABCDEFGH' }));
C('customers', 'document', 'RUC de 11', '"20123456781"', 'ok', () => ({ document: '20123456781' }));
C('customers', 'document', 'RUC prefijo 10/15/17/20', '"30123456789"', 'no', () => ({ document: '30123456789' }));
C('customers', 'document', 'CE de 9 a 12', '"CE1234567"', 'ok', () => ({ document: 'CE1234567' }));
C('customers', 'document', 'Único', 'DNI de la siembra 70123456', 'no', () => ({ document: '70123456' }));
C('customers', 'document', 'Opcional', 'vacío', 'ok', () => ({ document: '' }));
C('customers', 'phone', '7 a 15 dígitos', '"1234567"', 'ok', () => ({ phone: '1234567' }));
C('customers', 'phone', '7 a 15 dígitos', '"123456"', 'no', () => ({ phone: '123456' }));
C('customers', 'phone', '7 a 15 dígitos', '15 dígitos', 'ok', () => ({ phone: '123456789012345' }));
C('customers', 'phone', '7 a 15 dígitos', '16 dígitos', 'no', () => ({ phone: '1234567890123456' }));
C('customers', 'phone', 'Solo dígitos, +, espacio, ()-', '"99a111222"', 'no', () => ({ phone: '99a111222' }));
C('customers', 'email', 'Formato correo', '"a@b"', 'no', () => ({ email: 'a@b' }));
C('customers', 'email', 'Formato correo', '"cliente@correo.pe"', 'ok', () => ({ email: 'cliente@correo.pe' }));
C('customers', '(rol)', 'Almacén no crea clientes', 'almacén', 'no', () => ({}), () => warehouse);
C('suppliers', 'document', 'RUC 11 con prefijo', '"20123456782"', 'ok', () => ({ document: '20123456782' }));
C('suppliers', 'document', 'RUC prefijo 10/15/17/20', '"30123456789"', 'no', () => ({ document: '30123456789' }));
C('suppliers', 'document', 'Solo RUC', 'DNI "12345678"', 'no', () => ({ document: '12345678' }));
C('suppliers', 'document', 'Único', 'RUC de la siembra 20111111111', 'no', () => ({ document: '20111111111' }));
C('suppliers', 'contact', 'Máximo 100', '100 caracteres', 'ok', () => ({ contact: S(100) }));
C('suppliers', 'contact', 'Máximo 100', '101 caracteres', 'no', () => ({ contact: S(101) }));
C('suppliers', '(rol)', 'Vendedor no crea proveedores', 'vendedor', 'no', () => ({}), () => seller);

// ---------- Usuarios ----------
const U = (field, rule, input, expect, body) =>
  add('Usuarios', field, rule, input, expect, () =>
    srv.request('/users', {
      cookie: admin,
      body: { name: 'Usuario QA', email: `qa${uniq().toLowerCase()}@paso.pe`, password: 'Prueba123', role: 'seller', active: 1, can_cash: 0, ...body() },
    }),
  );
U('(todos)', 'Usuario válido de referencia', 'valores válidos', 'ok', () => ({}));
U('email', 'Único', 'admin@paso.pe', 'no', () => ({ email: 'admin@paso.pe' }));
U('email', 'Único sin mayúsculas', 'ADMIN@PASO.PE', 'no', () => ({ email: 'ADMIN@PASO.PE' }));
U('email', 'Formato correo', '"usuario"', 'no', () => ({ email: 'usuario' }));
U('password', '8 a 128, letra y número', '"abcdefg1" (8)', 'ok', () => ({ password: 'abcdefg1' }));
U('password', '8 a 128, letra y número', '"abcdef1" (7)', 'no', () => ({ password: 'abcdef1' }));
U('password', 'Letra y número', '"12345678"', 'no', () => ({ password: '12345678' }));
U('password', 'Letra y número', '"abcdefgh"', 'no', () => ({ password: 'abcdefgh' }));
U('password', '8 a 128', '128 caracteres', 'ok', () => ({ password: S(127) + '1' }));
U('password', '8 a 128', '129 caracteres', 'no', () => ({ password: S(128) + '1' }));
U('password', 'Obligatoria al crear', 'ausente', 'no', () => ({ password: undefined }));
U('name', 'Máximo 100', '100 caracteres', 'ok', () => ({ name: S(100) }));
U('name', 'Máximo 100', '101 caracteres', 'no', () => ({ name: S(101) }));
U('role', 'Lista cerrada', '"superadmin"', 'no', () => ({ role: 'superadmin' }));
U('active', '0 o 1', '2', 'no', () => ({ active: 2 }));
U('can_cash', '0 o 1', '"1" (texto)', 'no', () => ({ can_cash: '1' }));

// ---------- Compras ----------
const B = (field, rule, input, expect, body) =>
  add('Compras', field, rule, input, expect, () =>
    srv.request('/purchases', { cookie: admin, body: { supplier_id: 1, note: '', items: [{ product_id: productId, quantity: 2, unit_cost: 90 }], ...body() } }),
  );
B('(todos)', 'Compra válida de referencia', 'valores válidos', 'ok', () => ({}));
B('supplier_id', 'Proveedor existente', '999999', 'no', () => ({ supplier_id: 999999 }));
B('supplier_id', 'Obligatorio', '0', 'no', () => ({ supplier_id: 0 }));
B('items', '1 a 100 líneas', 'lista vacía', 'no', () => ({ items: [] }));
B('items', '1 a 100 líneas', '101 líneas', 'no', () => ({ items: Array.from({ length: 101 }, (_, i) => ({ product_id: i + 1, quantity: 1, unit_cost: 1 })) }));
B('items', 'Sin líneas repetidas', 'mismo producto 2 veces', 'no', () => ({ items: [{ product_id: productId, quantity: 1, unit_cost: 1 }, { product_id: productId, quantity: 1, unit_cost: 1 }] }));
B('quantity', 'Entero 1 a 10,000', '0', 'no', () => ({ items: [{ product_id: productId, quantity: 0, unit_cost: 1 }] }));
B('quantity', 'Entero 1 a 10,000', '10000', 'ok', () => ({ items: [{ product_id: productId, quantity: 10000, unit_cost: 1 }] }));
B('quantity', 'Entero 1 a 10,000', '10001', 'no', () => ({ items: [{ product_id: productId, quantity: 10001, unit_cost: 1 }] }));
B('unit_cost', 'Importe > 0', '0', 'no', () => ({ items: [{ product_id: productId, quantity: 1, unit_cost: 0 }] }));
B('unit_cost', 'Hasta 2 decimales', '0.001', 'no', () => ({ items: [{ product_id: productId, quantity: 1, unit_cost: 0.001 }] }));
B('unit_cost', 'Tope de costo S/ 20,000 (CC-04)', '20000.01', 'no', () => ({ items: [{ product_id: productId, quantity: 1, unit_cost: 20000.01 }] }));
B('note', 'Máximo 250', '251 caracteres', 'no', () => ({ note: S(251) }));
B('product_id', 'Producto existente', '999999', 'no', () => ({ items: [{ product_id: 999999, quantity: 1, unit_cost: 1 }] }));

// ---------- Ventas ----------
const V = (field, rule, input, expect, body, who = () => seller) =>
  add('Ventas', field, rule, input, expect, () =>
    srv.request('/sales', { cookie: who(), body: { items: [{ product_id: saleProductId, quantity: 1 }], payment_method: 'card', request_id: `qa-${uniq()}`, ...body() } }),
  );
V('(todos)', 'Venta válida de referencia', 'valores válidos', 'ok', () => ({}));
V('quantity', 'Entero ≥ 1', '0', 'no', () => ({ items: [{ product_id: saleProductId, quantity: 0 }] }));
V('quantity', 'Entero', '1.5', 'no', () => ({ items: [{ product_id: saleProductId, quantity: 1.5 }] }));
V('quantity', 'No más que el stock', '9999', 'no', () => ({ items: [{ product_id: saleProductId, quantity: 9999 }] }));
V('payment_method', 'cash/card/transfer', '"bitcoin"', 'no', () => ({ payment_method: 'bitcoin' }));
V('customer_id', 'Cliente existente', '999999', 'no', () => ({ customer_id: 999999 }));
V('request_id', 'Obligatorio', 'vacío', 'no', () => ({ request_id: '' }));
V('request_id', 'Máximo 80', '81 caracteres', 'no', () => ({ request_id: S(81) }));
V('unit_price', 'El precio lo pone el servidor', 'precio falso 0.01 en el cuerpo', 'ok', () => ({ items: [{ product_id: saleProductId, quantity: 1, unit_price: 0.01 }] }));
V('(rol)', 'Almacén no vende', 'almacén', 'no', () => ({}), () => warehouse);

// ---------- Caja ----------
const K = (form, path, field, rule, input, expect, body, who = () => admin, prep) =>
  add(form, field, rule, input, expect, async () => {
    if (prep) await prep();
    return srv.request(path, { cookie: who(), body: body() });
  });
const MOVE = (f, r, i, e, b, w) => K('Movimiento de caja', '/cash/movements', f, r, i, e, () => ({ type: 'income', amount: 10, reason: 'Aporte de fondo', ...b() }), w, ensureOpen);
MOVE('amount', 'Vendedor hasta S/ 2,000', '2000', 'ok', () => ({ amount: 2000 }), () => seller);
MOVE('amount', 'Vendedor hasta S/ 2,000', '2000.01', 'no', () => ({ amount: 2000.01 }), () => seller);
MOVE('amount', 'Admin sin ese tope', '2000.01 (admin)', 'ok', () => ({ amount: 2000.01 }));
MOVE('amount', 'Importe > 0', '0', 'no', () => ({ amount: 0 }));
MOVE('amount', 'Importe > 0', '-5', 'no', () => ({ amount: -5 }));
MOVE('amount', 'Hasta 2 decimales', '0.001', 'no', () => ({ amount: 0.001 }));
MOVE('amount', 'Egreso ≤ efectivo en caja', 'egreso de S/ 9,999,999', 'no', () => ({ type: 'expense', amount: 9999999 }));
MOVE('type', 'income/expense', '"robo"', 'no', () => ({ type: 'robo' }));
MOVE('reason', 'Motivo ≥ 5', '"abcd"', 'no', () => ({ reason: 'abcd' }));
MOVE('(rol)', 'Almacén no opera caja', 'almacén', 'no', () => ({}), () => warehouse);
const CLOSE = (f, r, i, e, b) => K('Cierre de caja', '/cash/close', f, r, i, e, b, () => admin, ensureOpen);
CLOSE('counted_amount', 'Importe ≥ 0', '-1', 'no', () => ({ counted_amount: -1 }));
CLOSE('counted_amount', 'Tipo número', '"100" (texto)', 'no', () => ({ counted_amount: '100' }));
CLOSE('note', 'Obligatoria si hay diferencia', 'diferencia sin nota', 'no', () => ({ counted_amount: 0.01 }));
CLOSE('note', 'Nota ≥ 5', 'diferencia con nota "abcd"', 'no', () => ({ counted_amount: 0.01, note: 'abcd' }));
add('Cierre de caja', 'note', 'Opcional si cuadra', 'cierre exacto sin nota', 'ok', async () => {
  await ensureOpen();
  return srv.request('/cash/close', { cookie: admin, body: { counted_amount: (await cashNow()).expected / 100 } });
});
const OPEN = (f, r, i, e, b) => K('Apertura de caja', '/cash/open', f, r, i, e, b, () => admin, ensureClosed);
OPEN('opening_amount', 'Fondo 0 a S/ 10,000', '10000.01', 'no', () => ({ opening_amount: 10000.01 }));
OPEN('opening_amount', 'Fondo ≥ 0', '-1', 'no', () => ({ opening_amount: -1 }));
OPEN('opening_amount', 'Tipo número', '"5" (texto)', 'no', () => ({ opening_amount: '5' }));
OPEN('opening_amount', 'Fondo 0 a S/ 10,000', '10000', 'ok', () => ({ opening_amount: 10000 }));
CLOSE('note', 'Nota ≥ 5 con diferencia', 'diferencia con nota "abcde"', 'ok', () => ({ counted_amount: 0.01, note: 'abcde' }));
OPEN('opening_amount', 'Fondo 0 a S/ 10,000', '0', 'ok', () => ({ opening_amount: 0 }));
add('Apertura de caja', 'opening_amount', 'Una sola caja abierta', 'segunda apertura', 'no', () =>
  srv.request('/cash/open', { cookie: admin, body: { opening_amount: 1 } }),
);

// ---------- Anulaciones ----------
let voidSaleId;
add('Anulación de venta', 'reason', 'Motivo ≥ 5', '"abcd"', 'no', async () => {
  const s = await srv.request('/sales', { cookie: seller, body: { items: [{ product_id: saleProductId, quantity: 1 }], payment_method: 'cash', request_id: `qa-${uniq()}` } });
  voidSaleId = s.body.id;
  return srv.request(`/sales/${voidSaleId}/void`, { cookie: admin, body: { reason: 'abcd' } });
});
add('Anulación de venta', '(rol)', 'Solo admin', 'vendedor', 'no', () => srv.request(`/sales/${voidSaleId}/void`, { cookie: seller, body: { reason: 'Error de registro' } }));
add('Anulación de venta', 'reason', 'Motivo ≥ 5', '"abcde"', 'ok', () => srv.request(`/sales/${voidSaleId}/void`, { cookie: admin, body: { reason: 'abcde' } }));
add('Anulación de venta', '(estado)', 'No se anula dos veces', 'segunda anulación', 'no', () => srv.request(`/sales/${voidSaleId}/void`, { cookie: admin, body: { reason: 'Otra vez' } }));
add('Anulación de venta', '(estado)', 'Solo ventas de la caja abierta', 'venta V-0001 de un día cerrado', 'no', () => srv.request('/sales/1/void', { cookie: admin, body: { reason: 'Error de registro' } }));
add('Anulación de compra', 'reason', 'Motivo ≥ 5', '"abcd"', 'no', () => srv.request('/purchases/1/cancel', { cookie: admin, body: { reason: 'abcd' } }));
add('Anulación de compra', '(rol)', 'Solo admin', 'almacén', 'no', () => srv.request('/purchases/1/cancel', { cookie: warehouse, body: { reason: 'Pedido duplicado' } }));
add('Anulación de compra', 'reason', 'Motivo ≥ 5', '"Pedido duplicado"', 'ok', () => srv.request('/purchases/1/cancel', { cookie: admin, body: { reason: 'Pedido duplicado' } }));
add('Anulación de compra', '(estado)', 'No se anula dos veces', 'segunda anulación', 'no', () => srv.request('/purchases/1/cancel', { cookie: admin, body: { reason: 'Pedido duplicado' } }));
add('Anulación de compra', '(estado)', 'Anulada no se recibe', 'recibir compra anulada', 'no', () => srv.request('/purchases/1/receive', { cookie: warehouse, body: {} }));

// ---------- Reportes ----------
const R = (rule, input, expect, q) => add('Filtro de reportes', 'from / to', rule, input, expect, () => srv.request(`/reports?${q}`, { cookie: admin }));
R('Fechas válidas', 'desde = hasta', 'ok', 'from=2026-11-01&to=2026-11-01');
R('Fecha real', '2026-02-30', 'no', 'from=2026-02-30&to=2026-03-01');
R('Formato AAAA-MM-DD', '01/11/2026', 'no', 'from=01/11/2026&to=2026-11-02');
R('Desde ≤ hasta', 'desde > hasta', 'no', 'from=2026-11-02&to=2026-11-01');
R('Rango ≤ 3 años', '1,096 días', 'ok', 'from=2023-01-01&to=2026-01-01');
R('Rango ≤ 3 años', '1,097 días', 'no', 'from=2022-12-31&to=2026-01-01');
R('Texto tipo SQL', "2026-01-01' OR '1'='1", 'no', `from=${encodeURIComponent("2026-01-01' OR '1'='1")}&to=2026-01-02`);
R('Opcionales', 'sin parámetros (últimos 30 días)', 'ok', '');
add('Filtro de reportes', '(rol)', 'Solo admin', 'vendedor', 'no', () => srv.request('/reports', { cookie: seller }));

// ---------- HTTP ----------
add('HTTP', 'Content-Type', 'Solo application/json', 'text/plain', 'no', () =>
  srv.request('/customers', { cookie: admin, raw: '{"name":"Ana"}', headers: { 'Content-Type': 'text/plain' } }),
);
add('HTTP', 'cuerpo', 'Máximo 64 KB', 'cuerpo de 70 KB', 'no', () => srv.request('/customers', { cookie: admin, body: { name: S(70000) } }));
add('HTTP', 'cuerpo', 'JSON válido', 'JSON roto', 'no', () => srv.request('/customers', { cookie: admin, raw: '{"name":' }));
add('HTTP', 'cuerpo', 'Objeto JSON', 'arreglo []', 'no', () => srv.request('/customers', { cookie: admin, raw: '[]' }));

describe('QA · matriz de validación de campos (API)', () => {
  before(async () => {
    srv = await startServer();
    admin = await srv.login('admin');
    seller = await srv.login('seller');
    warehouse = await srv.login('warehouse');
    const p = await srv.request('/products', { cookie: admin, body: product({ initial_stock: 50 }) });
    productId = p.body.id;
    const sp = await srv.request('/products', { cookie: admin, body: product({ initial_stock: 100 }) });
    saleProductId = sp.body.id;
    await srv.request('/products', { cookie: admin, body: product({ sku: 'QA-DUP-SKU' }) });
    await srv.request('/products', { cookie: admin, body: product({ model: 'Variante QA Duplicada' }) });
  });
  after(async () => {
    saveResults('campos-api', results);
    await srv.close();
  });
  for (const c of cases)
    it(`${c.form} · ${c.field} · ${c.input} → ${c.expect === 'ok' ? 'acepta' : 'rechaza'}`, async () => {
      const r = await c.run();
      const accepted = r.status >= 200 && r.status < 300;
      const pass = c.expect === 'ok' ? accepted : !accepted && r.status < 500;
      results.push({ ...c, run: undefined, status: r.status, message: r.body?.error || '', pass });
      assert.ok(pass, `esperado ${c.expect === 'ok' ? '2xx' : '4xx'}; obtenido ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`);
      if (!accepted) assert.ok(r.body?.error, 'el rechazo debe traer un mensaje');
    });
});
