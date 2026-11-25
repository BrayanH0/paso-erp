// Ronda 3 de QA (H-04 a H-15): reglas de negocio por la API, con base temporal en memoria (nunca data/erp.sqlite).
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';

describe('Reglas de negocio por la API (ronda 3)', () => {
  let db, server, base;
  async function request(path, { body, cookie, method } = {}) {
    const response = await fetch(`${base}/api${path}`, { method: method || (body === undefined ? 'GET' : 'POST'), headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const accounts = { admin: ['admin@paso.pe', 'Admin123!'], seller: ['ventas@paso.pe', 'Ventas123!'], warehouse: ['almacen@paso.pe', 'Almacen123!'] };
  async function login(role = 'admin') {
    const r = await request('/auth/login', { body: { email: accounts[role][0], password: accounts[role][1] } });
    assert.equal(r.status, 200);
    return r.cookie;
  }
  let n = 0;
  const product = (over = {}) => ({ sku: `T-${++n}`, brand: 'Marca', model: `Modelo ${n}`, category: 'Urbanas', size: '40', color: 'Negro', cost: 100, price: 150, min_stock: 2, initial_stock: 5, ...over });
  const err = (r, status, texto) => { assert.equal(r.status, status, JSON.stringify(r.body)); if (texto) assert.match(r.body.error, texto); };
  beforeEach(async () => { db = openDatabase(':memory:'); server = createApp(db); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`; });
  afterEach(async () => { await new Promise(resolve => server.close(resolve)); db.close(); });

  describe('Productos (H-06 a H-09)', () => {
    it('H-06: la talla debe ser de 15 a 50 con medias tallas', async () => {
      const cookie = await login();
      for (const size of ['abc', '-5', '0', '14.5', '50.5']) err(await request('/products', { cookie, body: product({ size }) }), 400, /Talla/);
      for (const size of ['15', '40.5', '50']) err(await request('/products', { cookie, body: product({ size }) }), 201);
    });
    it('H-07: SKU sin espacios y color con letras', async () => {
      const cookie = await login();
      err(await request('/products', { cookie, body: product({ sku: 'NK AF 1' }) }), 400, /SKU/);
      for (const color of ['123', '🔥']) err(await request('/products', { cookie, body: product({ color }) }), 400, /Color/);
      err(await request('/products', { cookie, body: product({ color: 'Blanco/Negro' }) }), 201);
    });
    it('H-08: no se repite marca, modelo, talla y color con otro SKU', async () => {
      const cookie = await login();
      const first = product({ brand: 'Nike', model: 'Pegasus', size: '41', color: 'Verde' });
      const created = await request('/products', { cookie, body: first });
      err(created, 201);
      err(await request('/products', { cookie, body: { ...first, sku: 'OTRO-SKU' } }), 409, /Ya existe esa variante.*SKU T-\d+/);
      err(await request('/products', { cookie, body: { ...first, sku: 'OTRO-SKU2', brand: ' nike ', color: 'VERDE' } }), 409, /Ya existe esa variante/);
      // Editar la misma variante sin cambiar su par no choca consigo misma.
      err(await request(`/products/${created.body.id}`, { cookie, method: 'PUT', body: { ...first, price: 160 } }), 200);
      // Cambiar la talla a la de otra variante existente sí choca.
      const other = await request('/products', { cookie, body: { ...first, sku: 'OTRO-3', size: '42' } });
      err(other, 201);
      err(await request(`/products/${other.body.id}`, { cookie, method: 'PUT', body: { ...first, sku: 'OTRO-3', size: '41' } }), 409, /Ya existe esa variante/);
    });
    it('H-09: precio igual o mayor que el costo y topes de S/ 20 000', async () => {
      const cookie = await login();
      err(await request('/products', { cookie, body: product({ cost: 100, price: 50 }) }), 400, /Precio.*costo/);
      err(await request('/products', { cookie, body: product({ cost: 100, price: 100 }) }), 201);
      err(await request('/products', { cookie, body: product({ cost: 0, price: 20 }) }), 201);
      err(await request('/products', { cookie, body: product({ cost: 20000, price: 20000 }) }), 201);
      err(await request('/products', { cookie, body: product({ cost: 10, price: 20000.01 }) }), 400, /Precio/);
      err(await request('/products', { cookie, body: product({ cost: 20000.01, price: 20000 }) }), 400, /Costo/);
      err(await request('/products', { cookie, body: product({ price: 9999999 }) }), 400, /Precio/);
      // Bajar el precio de un producto existente por debajo de su costo también se rechaza.
      const made = product({ cost: 100, price: 150 });
      const id = (await request('/products', { cookie, body: made })).body.id;
      err(await request(`/products/${id}`, { cookie, method: 'PUT', body: { ...made, price: 90 } }), 400, /Precio.*costo/);
    });
    it('D3: el stock inicial tiene tope de 2 000 pares', async () => {
      const cookie = await login();
      err(await request('/products', { cookie, body: product({ initial_stock: 2001 }) }), 400, /Stock inicial/);
      err(await request('/products', { cookie, body: product({ initial_stock: 2000 }) }), 201);
    });
    it('D1: una compra no puede tener costo mayor que el precio de venta; tampoco al recibirla', async () => {
      const admin = await login(), warehouse = await login('warehouse');
      const made = await request('/products', { cookie: admin, body: product({ cost: 100, price: 150 }) });
      err(made, 201);
      const buy = unit_cost => request('/purchases', { cookie: admin, body: { supplier_id: 1, items: [{ product_id: made.body.id, quantity: 2, unit_cost }] } });
      err(await buy(200), 400, /Costo unitario.*precio de venta.*S\/ 150\.00/);
      err(await buy(20000.01), 400, /Costo unitario/);
      const ok = await buy(140);
      err(ok, 201);
      // El precio baja antes de recibir: ya no se puede recibir sin corregirlo.
      db.prepare('UPDATE products SET price=12000 WHERE id=?').run(made.body.id);
      const before = db.prepare('SELECT stock,cost FROM products WHERE id=?').get(made.body.id);
      err(await request(`/purchases/${ok.body.id}/receive`, { cookie: warehouse, body: {} }), 400, /precio de venta/);
      assert.deepEqual(db.prepare('SELECT stock,cost FROM products WHERE id=?').get(made.body.id), before);
      assert.equal(db.prepare('SELECT status FROM purchases WHERE id=?').get(ok.body.id).status, 'pending');
      db.prepare('UPDATE products SET price=15000 WHERE id=?').run(made.body.id);
      err(await request(`/purchases/${ok.body.id}/receive`, { cookie: warehouse, body: {} }), 201);
      assert.equal(db.prepare('SELECT cost FROM products WHERE id=?').get(made.body.id).cost, 14000);
    });
  });

  describe('Inventario y caja (H-10, H-13)', () => {
    it('H-10: el almacén ajusta hasta 200 pares, el administrador hasta 2 000, y el motivo pide 5 caracteres', async () => {
      const admin = await login(), warehouse = await login('warehouse');
      const adjust = (cookie, quantity, reason = 'Conteo físico') => request('/inventory/adjustments', { cookie, body: { product_id: 1, quantity, reason } });
      err(await adjust(warehouse, 201), 400, /Cantidad.*200/);
      err(await adjust(warehouse, -201), 400, /Cantidad.*200/);
      err(await adjust(warehouse, 100000), 400, /Cantidad/);
      err(await adjust(warehouse, 200), 201);
      err(await adjust(admin, 2001), 400, /Cantidad.*2000/);
      err(await adjust(admin, 2000), 201);
      err(await adjust(warehouse, 1, 'x'), 400, /Motivo/);
      err(await adjust(warehouse, 1, 'ab c'), 400, /Motivo/);
      err(await adjust(warehouse, 1, 'Merma'), 201);
    });
    it('H-13: fondo de apertura hasta S/ 10 000', async () => {
      const admin = await login();
      err(await request('/cash/close', { cookie: admin, body: { counted_amount: 0 } }), 201);
      err(await request('/cash/open', { cookie: admin, body: { opening_amount: 10000.01 } }), 400, /Fondo inicial/);
      err(await request('/cash/open', { cookie: admin, body: { opening_amount: 10000 } }), 201);
    });
    it('H-13: ingreso o egreso manual hasta S/ 2 000 el vendedor y S/ 20 000 el administrador, con motivo de 5 caracteres', async () => {
      const admin = await login(), seller = await login('seller');
      const move = (cookie, amount, reason = 'Aporte de fondo', type = 'income') => request('/cash/movements', { cookie, body: { type, amount, reason } });
      err(await move(seller, 2000.01), 400, /Importe.*2000/);
      err(await move(seller, 9999999), 400, /Importe/);
      err(await move(seller, 2000), 201);
      err(await move(admin, 20000.01), 400, /Importe.*20000/);
      err(await move(admin, 20000), 201);
      err(await move(admin, 5, 'x'), 400, /Motivo/);
      err(await move(admin, 5, 'Taxi', 'expense'), 400, /Motivo/);
      err(await move(admin, 2001, 'Pago de flete', 'expense'), 201);
      err(await move(seller, 2000.01, 'Pago de flete', 'expense'), 400, /Importe/);
    });
  });

  describe('Clientes, proveedores y usuarios (H-11, H-12)', () => {
    const customer = (over = {}) => ({ name: 'Cliente Prueba', document: '', phone: '', email: '', ...over });
    it('H-11: cliente con nombre con letras, documento válido y no repetido, teléfono de 7 a 15 dígitos', async () => {
      const cookie = await login();
      err(await request('/customers', { cookie, body: customer({ name: '12345' }) }), 400, /Nombre/);
      for (const document of ['ABCDEFGH', '12345', '30123456789']) err(await request('/customers', { cookie, body: customer({ document }) }), 400, /Documento/);
      for (const phone of ['abc', '123', '1234567890123456']) err(await request('/customers', { cookie, body: customer({ phone }) }), 400, /Teléfono/);
      err(await request('/customers', { cookie, body: customer({ name: 'Solo nombre' }) }), 201);
      const first = await request('/customers', { cookie, body: customer({ document: '41234567', phone: '999 888 777' }) });
      err(first, 201);
      err(await request('/customers', { cookie, body: customer({ name: 'Otra persona', document: '41234567' }) }), 409, /Documento.*Cliente Prueba/);
      // Editar al mismo cliente con su propio documento está permitido.
      err(await request(`/customers/${first.body.id}`, { cookie, method: 'PUT', body: customer({ name: 'Cliente Editado', document: '41234567' }) }), 200);
      // Un cliente puede tener RUC.
      err(await request('/customers', { cookie, body: customer({ name: 'Empresa SAC', document: '20123456789' }) }), 201);
    });
    it('H-11: proveedor acepta DNI, RUC o carné; no repite documento entre proveedores; el contacto tiene 100 como máximo', async () => {
      const cookie = await login();
      const supplier = (over = {}) => ({ name: 'Proveedor Nuevo', document: '', contact: '', phone: '', email: '', ...over });
      for (const document of ['12345', '30123456789', 'ABCDEFGH']) err(await request('/suppliers', { cookie, body: supplier({ document }) }), 400, /Documento/);
      err(await request('/suppliers', { cookie, body: supplier({ document: '45678912' }) }), 201);
      err(await request('/suppliers', { cookie, body: supplier({ name: 'Otro', document: '45678912' }) }), 409, /Documento.*Proveedor Nuevo/);
      err(await request('/suppliers', { cookie, body: supplier({ name: 'Con RUC', document: '20999999991' }) }), 201);
      err(await request('/suppliers', { cookie, body: supplier({ name: 'Con carné', document: 'CE1234567' }) }), 201);
      err(await request('/suppliers', { cookie, body: supplier({ name: 'Largo', contact: 'C'.repeat(101) }) }), 400, /Contacto/);
      err(await request('/suppliers', { cookie, body: supplier({ name: '98765' }) }), 400, /Nombre/);
      // El mismo número en un cliente no cuenta como repetido: son listas separadas.
      err(await request('/customers', { cookie, body: customer({ document: '45678912' }) }), 201);
    });
    it('H-12: contraseña de 8 o más con letra y número; nombre de usuario no solo números', async () => {
      const cookie = await login();
      const user = (over = {}) => ({ name: 'Usuario Prueba', email: `u${++n}@paso.pe`, password: 'Clave1234', role: 'seller', active: 1, ...over });
      for (const password of ['12345678', '        ', 'abcdefgh', 'Clave12']) err(await request('/users', { cookie, body: user({ password }) }), 400, /contraseña/);
      err(await request('/users', { cookie, body: user({ name: '123456' }) }), 400, /Nombre/);
      const made = await request('/users', { cookie, body: user() });
      err(made, 201);
      // Al editar, la contraseña vacía conserva la anterior; una débil se rechaza.
      err(await request(`/users/${made.body.id}`, { cookie, method: 'PUT', body: user({ email: db.prepare('SELECT email FROM users WHERE id=?').get(made.body.id).email, password: '12345678' }) }), 400, /contraseña/);
    });
  });

  describe('Reportes (H-14)', () => {
    it('H-14: el rango máximo es de 3 años', async () => {
      const cookie = await login();
      for (const path of ['/reports', '/dashboard', '/bootstrap']) {
        err(await request(`${path}?from=2000-01-01&to=2050-12-31`, { cookie }), 400, /3 años/);
        err(await request(`${path}?from=2023-11-24&to=2026-11-25`, { cookie }), 400, /3 años/);
        err(await request(`${path}?from=2023-11-25&to=2026-11-25`, { cookie }), 200);
      }
    });
  });

  describe('Mensajes (H-04, H-05)', () => {
    it('H-04: un SKU o correo repetido dice qué campo falla', async () => {
      const cookie = await login();
      const sku = db.prepare('SELECT sku FROM products WHERE id=1').get().sku;
      err(await request('/products', { cookie, body: product({ sku }) }), 409, /^SKU: ya existe en otra variante \(NK-AF1-38-W\)/);
      err(await request('/users', { cookie, body: { name: 'Otro Admin', email: 'ADMIN@paso.pe', password: 'Clave1234', role: 'seller', active: 1 } }), 409, /^Correo: ya está registrado por otro usuario/);
      // Al editar otro usuario con ese correo también.
      const made = await request('/users', { cookie, body: { name: 'Otro Vendedor', email: 'nuevo@paso.pe', password: 'Clave1234', role: 'seller', active: 1 } });
      err(await request(`/users/${made.body.id}`, { cookie, method: 'PUT', body: { name: 'Otro Vendedor', email: 'admin@paso.pe', role: 'seller', active: 1 } }), 409, /^Correo: ya está registrado/);
    });
    it('H-05: vender una variante inactiva dice que está inactiva, no que falta stock', async () => {
      const seller = await login('seller');
      const sale = id => request('/sales', { cookie: seller, body: { items: [{ product_id: id, quantity: 1 }], payment_method: 'cash', request_id: randomUUID() } });
      db.prepare('UPDATE products SET active=0 WHERE id=1').run();
      const inactive = await sale(1);
      err(inactive, 400, /inactiva/);
      assert.doesNotMatch(inactive.body.error, /Stock insuficiente/);
      db.prepare('UPDATE products SET stock=0 WHERE id=2').run();
      err(await sale(2), 400, /Stock insuficiente.*Disponible: 0/);
    });
  });
});
