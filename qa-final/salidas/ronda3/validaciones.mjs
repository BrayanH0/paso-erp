// Matriz de validaciones de PASO ERP 1.3.1 contra el servidor real (base temporal).
// Cada fila: formulario, campo, valor enviado, qué se esperaría de una tienda real, respuesta obtenida.
import { writeFileSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:3250';
const OUT = process.argv[2];
const rows = [];
async function login(email, password) {
  const r = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE }, body: JSON.stringify({ email, password }) });
  return r.headers.get('set-cookie').split(';')[0];
}
async function call(cookie, method, path, body) {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { Cookie: cookie, Origin: BASE, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  let json = null; try { json = await r.json(); } catch {}
  return { status: r.status, json };
}
const admin = await login('admin@paso.pe', 'Admin123!');
const almacen = await login('almacen@paso.pe', 'Almacen123!');
const boot = (await call(admin, 'GET', '/bootstrap')).json;
const base = boot.products.find(p => p.active);
const baseProduct = { sku: 'VAL-001', brand: 'Marca', model: 'Modelo', category: 'Urbanas', size: '40', color: 'Negro', cost: 100, price: 150, min_stock: 2, initial_stock: 5, active: 1 };
let n = 0;
// esperado: 'rechazar' o 'aceptar'
async function test(form, field, label, method, path, body, esperado, cookie = admin) {
  const r = await call(cookie, method, path, body);
  const acepto = r.status < 400;
  const ok = esperado === 'rechazar' ? !acepto : acepto;
  rows.push({ form, field, label, esperado, status: r.status, mensaje: r.json?.error ?? '', resultado: ok ? 'OK' : 'REVISAR' });
  return r;
}
const sku = () => `VAL-${++n}`;
const P = over => ({ ...baseProduct, sku: sku(), ...over });

// Productos
await test('Producto', 'SKU', 'vacío', 'POST', '/products', P({ sku: '' }), 'rechazar');
await test('Producto', 'SKU', 'con espacios "NK AF 1"', 'POST', '/products', P({ sku: 'NK AF 1' }), 'rechazar');
await test('Producto', 'SKU', '41 caracteres', 'POST', '/products', P({ sku: 'X'.repeat(41) }), 'rechazar');
await test('Producto', 'Marca', 'solo espacios', 'POST', '/products', P({ brand: '   ' }), 'rechazar');
await test('Producto', 'Modelo', '101 caracteres (pantalla permite 120)', 'POST', '/products', P({ model: 'M'.repeat(101) }), 'rechazar');
await test('Producto', 'Talla', '"abc"', 'POST', '/products', P({ size: 'abc' }), 'rechazar');
await test('Producto', 'Talla', '"-5"', 'POST', '/products', P({ size: '-5' }), 'rechazar');
await test('Producto', 'Talla', '"0"', 'POST', '/products', P({ size: '0' }), 'rechazar');
await test('Producto', 'Talla', '"40.5" (media talla válida)', 'POST', '/products', P({ size: '40.5' }), 'aceptar');
await test('Producto', 'Color', 'solo números "123"', 'POST', '/products', P({ color: '123' }), 'rechazar');
await test('Producto', 'Color', 'emoji "🔥"', 'POST', '/products', P({ color: '🔥' }), 'rechazar');
await test('Producto', 'Categoría', 'fuera de la lista', 'POST', '/products', P({ category: 'Sandalias' }), 'rechazar');
await test('Producto', 'Precio', '0', 'POST', '/products', P({ price: 0 }), 'rechazar');
await test('Producto', 'Precio', 'negativo', 'POST', '/products', P({ price: -10 }), 'rechazar');
await test('Producto', 'Precio', '3 decimales 10.555', 'POST', '/products', P({ price: 10.555 }), 'rechazar');
await test('Producto', 'Precio', 'menor que el costo (costo 100, precio 50)', 'POST', '/products', P({ cost: 100, price: 50 }), 'rechazar');
await test('Producto', 'Precio', 'S/ 9 999 999', 'POST', '/products', P({ price: 9999999 }), 'rechazar');
await test('Producto', 'Precio', 'texto "150"', 'POST', '/products', P({ price: '150' }), 'rechazar');
await test('Producto', 'Costo', 'negativo', 'POST', '/products', P({ cost: -1 }), 'rechazar');
await test('Producto', 'Stock inicial', 'negativo', 'POST', '/products', P({ initial_stock: -1 }), 'rechazar');
await test('Producto', 'Stock inicial', 'decimal 2.5', 'POST', '/products', P({ initial_stock: 2.5 }), 'rechazar');
await test('Producto', 'Stock mínimo', 'negativo', 'POST', '/products', P({ min_stock: -1 }), 'rechazar');
await test('Producto', 'Variante repetida', 'misma marca, modelo, talla y color con otro SKU', 'POST', '/products', { ...baseProduct, sku: sku(), brand: base.brand, model: base.model, size: base.size, color: base.color }, 'rechazar');
await test('Producto', 'Control', 'producto válido', 'POST', '/products', P({}), 'aceptar');

// Ajustes de inventario
await test('Ajuste', 'Cantidad', '0', 'POST', '/inventory/adjustments', { product_id: base.id, quantity: 0, reason: 'Conteo' }, 'rechazar', almacen);
await test('Ajuste', 'Cantidad', 'decimal 1.5', 'POST', '/inventory/adjustments', { product_id: base.id, quantity: 1.5, reason: 'Conteo' }, 'rechazar', almacen);
await test('Ajuste', 'Cantidad', '+100 000 pares (almacén)', 'POST', '/inventory/adjustments', { product_id: base.id, quantity: 100000, reason: 'Conteo de prueba' }, 'rechazar', almacen);
await test('Ajuste', 'Motivo', 'una letra "x"', 'POST', '/inventory/adjustments', { product_id: base.id, quantity: 1, reason: 'x' }, 'rechazar', almacen);
await test('Ajuste', 'Motivo', 'vacío', 'POST', '/inventory/adjustments', { product_id: base.id, quantity: 1, reason: '' }, 'rechazar', almacen);

// Clientes y proveedores
const C = over => ({ name: 'Cliente Prueba', document: '12345678', phone: '987654321', email: 'cliente@correo.pe', ...over });
await test('Cliente', 'Nombre', 'vacío', 'POST', '/customers', C({ name: '' }), 'rechazar');
await test('Cliente', 'Nombre', 'solo números "12345"', 'POST', '/customers', C({ name: '12345' }), 'rechazar');
await test('Cliente', 'Documento', 'letras "ABCDEFGH"', 'POST', '/customers', C({ document: 'ABCDEFGH' }), 'rechazar');
await test('Cliente', 'Documento', 'DNI de 5 dígitos', 'POST', '/customers', C({ document: '12345' }), 'rechazar');
await test('Cliente', 'Documento', 'DNI válido (control para la fila siguiente)', 'POST', '/customers', C({ document: '12345678', email: '' }), 'aceptar');
await test('Cliente', 'Documento', 'DNI repetido', 'POST', '/customers', C({ document: '12345678', email: 'otro@correo.pe' }), 'rechazar');
await test('Cliente', 'Teléfono', 'letras "abc"', 'POST', '/customers', C({ phone: 'abc', document: '' }), 'rechazar');
await test('Cliente', 'Teléfono', '3 dígitos', 'POST', '/customers', C({ phone: '123', document: '' }), 'rechazar');
await test('Cliente', 'Correo', 'sin arroba', 'POST', '/customers', C({ email: 'correo.pe', document: '' }), 'rechazar');
await test('Cliente', 'Correo', '"a@b" sin dominio', 'POST', '/customers', C({ email: 'a@b', document: '' }), 'rechazar');
await test('Cliente', 'Control', 'solo nombre (opcionales vacíos)', 'POST', '/customers', { name: 'Cliente Simple' }, 'aceptar');
await test('Proveedor', 'RUC', '5 dígitos', 'POST', '/suppliers', { name: 'Proveedor X', document: '12345', contact: 'Ana', phone: '987654321', email: '' }, 'rechazar');
await test('Proveedor', 'Contacto', '101 caracteres (pantalla permite 120)', 'POST', '/suppliers', { name: 'Proveedor Y', contact: 'C'.repeat(101) }, 'rechazar');

// Usuarios
const U = over => ({ name: 'Usuario Prueba', email: `u${++n}@paso.pe`, password: 'Clave1234', role: 'seller', active: 1, cash_access: 0, ...over });
await test('Usuario', 'Contraseña', 'solo números "12345678"', 'POST', '/users', U({ password: '12345678' }), 'rechazar');
await test('Usuario', 'Contraseña', 'solo espacios (8)', 'POST', '/users', U({ password: '        ' }), 'rechazar');
await test('Usuario', 'Contraseña', '7 caracteres', 'POST', '/users', U({ password: 'Clave12' }), 'rechazar');
await test('Usuario', 'Nombre', 'solo números', 'POST', '/users', U({ name: '123456' }), 'rechazar');
await test('Usuario', 'Rol', 'inexistente "root"', 'POST', '/users', U({ role: 'root' }), 'rechazar');
await test('Usuario', 'Control', 'usuario válido', 'POST', '/users', U({}), 'aceptar');

// Compras
const sup = boot.suppliers[0].id;
await test('Compra', 'Proveedor', 'vacío', 'POST', '/purchases', { items: [{ product_id: base.id, quantity: 1, unit_cost: 10 }] }, 'rechazar');
await test('Compra', 'Cantidad', '0', 'POST', '/purchases', { supplier_id: sup, items: [{ product_id: base.id, quantity: 0, unit_cost: 10 }] }, 'rechazar');
await test('Compra', 'Costo unitario', 'S/ 9 999 999', 'POST', '/purchases', { supplier_id: sup, items: [{ product_id: base.id, quantity: 1, unit_cost: 9999999 }] }, 'rechazar');
await test('Compra', 'Observación', '251 caracteres', 'POST', '/purchases', { supplier_id: sup, note: 'n'.repeat(251), items: [{ product_id: base.id, quantity: 1, unit_cost: 10 }] }, 'rechazar');

// Caja
const cash = (await call(admin, 'GET', '/bootstrap')).json.cash;
if (!cash?.current) await call(admin, 'POST', '/cash/open', { opening_amount: 100 });
await test('Caja', 'Fondo inicial', 'segunda apertura', 'POST', '/cash/open', { opening_amount: 100 }, 'rechazar');
await test('Caja', 'Importe', 'ingreso de S/ 9 999 999', 'POST', '/cash/movements', { type: 'income', amount: 9999999, reason: 'Ingreso de prueba' }, 'rechazar');
await test('Caja', 'Motivo', 'una letra "x"', 'POST', '/cash/movements', { type: 'income', amount: 10, reason: 'x' }, 'rechazar');
await test('Caja', 'Importe', '0', 'POST', '/cash/movements', { type: 'income', amount: 0, reason: 'Ingreso' }, 'rechazar');
await test('Caja', 'Tipo', 'inexistente', 'POST', '/cash/movements', { type: 'gift', amount: 10, reason: 'Ingreso' }, 'rechazar');

// Fechas
const antes = (await call(admin, 'GET', '/bootstrap')).json.sales.length;
const forzada = await call(admin, 'POST', '/sales', { items: [{ product_id: base.id, quantity: 1 }], payment_method: 'card', request_id: `val-fecha-${Date.now()}`, created_at: '2020-01-01T10:00:00.000Z', date: '2020-01-01' });
const venta = forzada.json?.id ? (await call(admin, 'GET', `/sales/${forzada.json.id}`)).json : null;
const fechaGuardada = venta?.created_at ?? venta?.sale?.created_at ?? '';
rows.push({ form: 'Venta', field: 'Fecha', label: 'enviar created_at = 01/01/2020 por la API', esperado: 'ignorar y usar la fecha actual', status: forzada.status, mensaje: `fecha guardada: ${fechaGuardada}`, resultado: fechaGuardada && !fechaGuardada.startsWith('2020') ? 'OK' : 'REVISAR' });
const compraF = await call(admin, 'POST', '/purchases', { supplier_id: sup, created_at: '2020-01-01T10:00:00.000Z', items: [{ product_id: base.id, quantity: 1, unit_cost: 10 }] });
const compra = compraF.json?.id ? (await call(admin, 'GET', `/purchases/${compraF.json.id}`)).json : null;
const fechaCompra = compra?.created_at ?? compra?.purchase?.created_at ?? '';
rows.push({ form: 'Compra', field: 'Fecha', label: 'enviar created_at = 01/01/2020 por la API', esperado: 'ignorar y usar la fecha actual', status: compraF.status, mensaje: `fecha guardada: ${fechaCompra}`, resultado: fechaCompra && !fechaCompra.startsWith('2020') ? 'OK' : 'REVISAR' });
await test('Reportes', 'Rango', 'desde > hasta', 'GET', '/reports?from=2026-11-25&to=2026-11-01', undefined, 'rechazar');
await test('Reportes', 'Rango', 'fecha inexistente 2026-02-30', 'GET', '/reports?from=2026-02-30&to=2026-03-01', undefined, 'rechazar');
await test('Reportes', 'Rango', '50 años (2000–2050)', 'GET', '/reports?from=2000-01-01&to=2050-12-31', undefined, 'rechazar');


// ---- Filas nuevas de la ronda 3 (reglas de negocio decididas el 25/11/2026) ----
const seller = await login('ventas@paso.pe', 'Ventas123!');
const ajuste = (q, reason = 'Conteo de prueba') => ({ product_id: base.id, quantity: q, reason });
await test('Ajuste', 'Cantidad', '+201 pares (almacén, tope 200)', 'POST', '/inventory/adjustments', ajuste(201), 'rechazar', almacen);
await test('Ajuste', 'Cantidad', '+200 pares (almacén, tope exacto)', 'POST', '/inventory/adjustments', ajuste(200), 'aceptar', almacen);
await test('Ajuste', 'Cantidad', '+2001 pares (administrador, tope 2000)', 'POST', '/inventory/adjustments', ajuste(2001), 'rechazar', admin);
await test('Ajuste', 'Cantidad', '+2000 pares (administrador, tope exacto)', 'POST', '/inventory/adjustments', ajuste(2000), 'aceptar', admin);
await test('Producto', 'Talla', '"14.5" (menor que 15)', 'POST', '/products', P({ size: '14.5' }), 'rechazar');
await test('Producto', 'Talla', '"50.5" (mayor que 50)', 'POST', '/products', P({ size: '50.5' }), 'rechazar');
await test('Producto', 'Precio', 'menor que el costo (costo 100, precio 50)', 'POST', '/products', P({ cost: 100, price: 50 }), 'rechazar');
await test('Producto', 'Precio', 'igual al costo (permitido)', 'POST', '/products', P({ cost: 100, price: 100, model: 'Precio igual al costo' }), 'aceptar');
await test('Producto', 'Precio', 'S/ 20 000,01 (tope 20 000)', 'POST', '/products', P({ price: 20000.01, cost: 0 }), 'rechazar');
await test('Producto', 'Costo', 'S/ 20 000,01 (tope 20 000)', 'POST', '/products', P({ cost: 20000.01, price: 20000 }), 'rechazar');
await test('Producto', 'Stock inicial', '2001 pares (tope 2000)', 'POST', '/products', P({ initial_stock: 2001 }), 'rechazar');
const par = { brand: 'ParDup', model: 'Modelo Par', size: '41', color: 'Verde' };
await test('Producto', 'Variante', 'primera variante del par (control)', 'POST', '/products', P(par), 'aceptar');
await test('Producto', 'Variante', 'misma marca, modelo, talla y color con otro SKU', 'POST', '/products', P(par), 'rechazar');
await test('Producto', 'SKU', 'repetido (mensaje debe nombrar el SKU)', 'POST', '/products', P({ sku: base.sku, brand: 'Otra', model: 'Otro' }), 'rechazar');
const pc = await test('Producto', 'Control', 'producto para probar compras (costo 100, precio 150)', 'POST', '/products', P({ brand: 'CompraD1', model: 'Modelo D1' }), 'aceptar');
await test('Compra', 'Costo unitario', 'mayor que el precio vigente (D1)', 'POST', '/purchases', { supplier_id: sup, items: [{ product_id: pc.json.id, quantity: 1, unit_cost: 200 }] }, 'rechazar');
await test('Compra', 'Costo unitario', 'menor o igual al precio vigente (D1)', 'POST', '/purchases', { supplier_id: sup, items: [{ product_id: pc.json.id, quantity: 1, unit_cost: 150 }] }, 'aceptar');
await test('Compra', 'Costo unitario', 'S/ 20 000,01 (tope 20 000)', 'POST', '/purchases', { supplier_id: sup, items: [{ product_id: base.id, quantity: 1, unit_cost: 20000.01 }] }, 'rechazar');
await test('Cliente', 'Documento', 'RUC que empieza con 30', 'POST', '/customers', C({ document: '30123456789', email: '' }), 'rechazar');
await test('Cliente', 'Teléfono', '16 dígitos', 'POST', '/customers', C({ phone: '1234567890123456', document: '' }), 'rechazar');
await test('Proveedor', 'Documento', 'RUC que empieza con 30', 'POST', '/suppliers', { name: 'Proveedor Z', document: '30123456789' }, 'rechazar');
await test('Proveedor', 'Documento', 'DNI válido de 8 dígitos (permitido)', 'POST', '/suppliers', { name: 'Proveedor Persona', document: '45678912' }, 'aceptar');
await test('Proveedor', 'Documento', 'DNI repetido entre proveedores', 'POST', '/suppliers', { name: 'Proveedor Persona Dos', document: '45678912' }, 'rechazar');
await test('Proveedor', 'Documento', 'RUC válido que empieza con 20 (control)', 'POST', '/suppliers', { name: 'Proveedor Ruc', document: '20999999991' }, 'aceptar');
await test('Usuario', 'Contraseña', 'solo letras "abcdefgh"', 'POST', '/users', U({ password: 'abcdefgh' }), 'rechazar');
await test('Usuario', 'Correo', 'repetido (mensaje debe nombrar el correo)', 'POST', '/users', U({ email: 'admin@paso.pe' }), 'rechazar');
await test('Caja', 'Importe', 'vendedor S/ 2 000,01 (tope 2 000)', 'POST', '/cash/movements', { type: 'income', amount: 2000.01, reason: 'Ingreso de prueba' }, 'rechazar', seller);
await test('Caja', 'Importe', 'vendedor S/ 2 000 (tope exacto)', 'POST', '/cash/movements', { type: 'income', amount: 2000, reason: 'Ingreso de prueba' }, 'aceptar', seller);
await test('Caja', 'Importe', 'administrador S/ 20 000,01 (tope 20 000)', 'POST', '/cash/movements', { type: 'income', amount: 20000.01, reason: 'Ingreso de prueba' }, 'rechazar', admin);
await test('Caja', 'Importe', 'administrador S/ 20 000 (tope exacto)', 'POST', '/cash/movements', { type: 'income', amount: 20000, reason: 'Ingreso de prueba' }, 'aceptar', admin);
await test('Reportes', 'Rango', '3 años y un día', 'GET', '/reports?from=2023-11-24&to=2026-11-25', undefined, 'rechazar');
await test('Reportes', 'Rango', '3 años exactos (permitido)', 'GET', '/reports?from=2023-11-25&to=2026-11-25', undefined, 'aceptar');
// Fondo de apertura (se cierra la caja para poder abrir otra; queda abierta al final)
await call(admin, 'POST', '/cash/close', { counted_amount: 0 });
await test('Caja', 'Fondo inicial', 'S/ 10 000,01 (tope 10 000)', 'POST', '/cash/open', { opening_amount: 10000.01 }, 'rechazar');
await test('Caja', 'Fondo inicial', 'S/ 10 000 (tope exacto)', 'POST', '/cash/open', { opening_amount: 10000 }, 'aceptar');

writeFileSync(OUT, JSON.stringify(rows, null, 1));
const revisar = rows.filter(r => r.resultado === 'REVISAR');
console.log(`Total ${rows.length} · OK ${rows.length - revisar.length} · REVISAR ${revisar.length}`);
for (const r of revisar) console.log(`REVISAR | ${r.form} · ${r.field} · ${r.label} → HTTP ${r.status} ${r.mensaje}`);
