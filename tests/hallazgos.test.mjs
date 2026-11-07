// Pruebas de regresión de los hallazgos de docs/PRUEBAS_DESTRUCTIVAS.md (05/11/2026).
// Cada bloque falla con la versión 1.2.0-base y pasa con la corrección.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';

describe('Hallazgos de las pruebas destructivas', () => {
  let db, server, base;
  async function request(path, { body, cookie, method, headers = {} } = {}) {
    const response = await fetch(`${base}/api${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      ...(body !== undefined
        ? { body: typeof body === 'string' ? body : JSON.stringify(body) }
        : {}),
    });
    let data = {};
    try {
      data = await response.json();
    } catch {}
    return {
      status: response.status,
      body: data,
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }
  const creds = {
    admin: ['admin@paso.pe', 'Admin123!'],
    seller: ['ventas@paso.pe', 'Ventas123!'],
    warehouse: ['almacen@paso.pe', 'Almacen123!'],
  };
  async function login(role = 'admin') {
    const r = await request('/auth/login', {
      body: { email: creds[role][0], password: creds[role][1] },
    });
    assert.equal(r.status, 200);
    return r.cookie;
  }
  const product = (o = {}) => ({
    sku: `T-${randomUUID().slice(0, 8)}`,
    brand: 'Marca',
    model: `Modelo ${randomUUID().slice(0, 6)}`,
    category: 'Urbanas',
    size: '40',
    color: 'Negro',
    cost: 50,
    price: 100,
    min_stock: 1,
    initial_stock: 10,
    ...o,
  });
  const sale = (productId, o = {}) => ({
    items: [{ product_id: productId, quantity: 1 }],
    payment_method: 'cash',
    request_id: randomUUID(),
    ...o,
  });

  beforeEach(async () => {
    db = openDatabase(':memory:');
    server = createApp(db);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterEach(async () => {
    await new Promise(resolve => server.close(resolve));
    db.close();
  });

  it('C1: informa el modo demo y en producción exige un administrador propio', async () => {
    const config = await request('/config');
    assert.equal(config.status, 200);
    assert.equal(config.body.demo, true);
    const saved = { ...process.env };
    try {
      process.env.PASO_DEMO = 'false';
      delete process.env.ADMIN_EMAIL;
      delete process.env.ADMIN_PASSWORD;
      assert.throws(() => openDatabase(':memory:'), /ADMIN_EMAIL y ADMIN_PASSWORD/);
      process.env.ADMIN_EMAIL = 'dueno@tienda.pe';
      process.env.ADMIN_PASSWORD = 'ClaveSegura2026';
      const prod = openDatabase(':memory:');
      assert.equal(prod.prepare('SELECT COUNT(*) AS n FROM users').get().n, 1);
      assert.equal(
        prod.prepare("SELECT COUNT(*) AS n FROM users WHERE email='admin@paso.pe'").get().n,
        0,
      );
      assert.equal(prod.prepare('SELECT COUNT(*) AS n FROM products').get().n, 0);
      prod.close();
    } finally {
      for (const k of ['PASO_DEMO', 'ADMIN_EMAIL', 'ADMIN_PASSWORD']) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });

  it('C2: editar un producto vendido no altera la constancia ni el reporte', async () => {
    const admin = await login();
    const id = (
      await request('/products', {
        cookie: admin,
        body: product({ model: 'Original', size: '41' }),
      })
    ).body.id;
    const venta = await request('/sales', { cookie: admin, body: sale(id) });
    assert.equal(venta.status, 201);
    const p = db.prepare('SELECT * FROM products WHERE id=?').get(id);
    const edit = await request(`/products/${id}`, {
      cookie: admin,
      method: 'PUT',
      body: { ...p, cost: p.cost / 100, price: p.price / 100, model: 'Cambiado', size: '44' },
    });
    assert.equal(edit.status, 200);
    const detalle = (await request(`/sales/${venta.body.id}`, { cookie: admin })).body.items[0];
    assert.equal(detalle.model, 'Original');
    assert.equal(detalle.size, '41');
    const reporte = (await request('/reports', { cookie: admin })).body.top.find(t => t.id === id);
    assert.equal(reporte.model, 'Original');
  });

  it('C3: anula una venta de la caja abierta y revierte stock y efectivo', async () => {
    const admin = await login();
    const id = (await request('/products', { cookie: admin, body: product() })).body.id;
    const antes = (await request('/bootstrap', { cookie: admin })).body.cash.current.expected;
    const venta = (await request('/sales', { cookie: admin, body: sale(id) })).body;
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock, 9);
    // Motivo insuficiente y rol sin permiso.
    assert.equal(
      (await request(`/sales/${venta.id}/void`, { cookie: admin, body: { reason: 'x' } })).status,
      400,
    );
    const seller = await login('seller');
    assert.equal(
      (
        await request(`/sales/${venta.id}/void`, {
          cookie: seller,
          body: { reason: 'Error de talla' },
        })
      ).status,
      403,
    );
    const ok = await request(`/sales/${venta.id}/void`, {
      cookie: admin,
      body: { reason: 'Error de talla' },
    });
    assert.equal(ok.status, 201);
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock, 10);
    assert.equal(
      (await request('/bootstrap', { cookie: admin })).body.cash.current.expected,
      antes,
    );
    assert.equal(
      (
        await request(`/sales/${venta.id}/void`, {
          cookie: admin,
          body: { reason: 'Error de talla' },
        })
      ).status,
      409,
    );
    const detalle = (await request(`/sales/${venta.id}`, { cookie: admin })).body;
    assert.equal(detalle.void.reason, 'Error de talla');
    const reporte = (await request('/reports', { cookie: admin })).body;
    assert.equal(
      reporte.totals.sales,
      reporte.payments.reduce((s, i) => s + i.total, 0),
    );
    assert.equal(reporte.totals.voided, 1);
    // El stock sigue cuadrando con los movimientos.
    const mov = db
      .prepare('SELECT SUM(quantity) AS n FROM stock_movements WHERE product_id=?')
      .get(id).n;
    assert.equal(mov, 10);
  });

  it('C3: anula una compra pendiente y luego no permite recibirla', async () => {
    const admin = await login();
    const compra = (
      await request('/purchases', {
        cookie: admin,
        body: { supplier_id: 1, items: [{ product_id: 1, quantity: 3, unit_cost: 200 }] },
      })
    ).body.id;
    assert.equal(
      (
        await request(`/purchases/${compra}/cancel`, {
          cookie: admin,
          body: { reason: 'Proveedor sin stock' },
        })
      ).status,
      201,
    );
    assert.equal(
      (await request(`/purchases/${compra}/receive`, { cookie: admin, body: {} })).status,
      409,
    );
    const lista = (await request('/bootstrap', { cookie: admin })).body.purchases.find(
      p => p.id === compra,
    );
    assert.equal(lista.cancel_reason, 'Proveedor sin stock');
  });

  it('A1: al recibir mercadería el costo se promedia', async () => {
    const admin = await login();
    const id = (
      await request('/products', { cookie: admin, body: product({ cost: 100, price: 150 }) })
    ).body.id;
    const compra = (
      await request('/purchases', {
        cookie: admin,
        body: { supplier_id: 1, items: [{ product_id: id, quantity: 1, unit_cost: 10 }] },
      })
    ).body.id;
    await request(`/purchases/${compra}/receive`, { cookie: admin, body: {} });
    assert.equal(
      db.prepare('SELECT cost FROM products WHERE id=?').get(id).cost,
      Math.round((10 * 10000 + 1000) / 11),
    );
  });

  it('A2: rechaza la misma variante con otro SKU', async () => {
    const admin = await login();
    const body = product({ brand: 'Adidas', model: 'Samba Test', size: '41', color: 'Blanco' });
    assert.equal((await request('/products', { cookie: admin, body })).status, 201);
    const dup = await request('/products', {
      cookie: admin,
      body: { ...body, sku: 'OTRO-SKU', color: 'blanco' },
    });
    assert.equal(dup.status, 409);
    assert.match(dup.body.error, /ya existe/);
  });

  it('A4: con TRUST_PROXY los intentos fallidos se cuentan por la IP real', async () => {
    await new Promise(resolve => server.close(resolve));
    server = createApp(db, { trustProxy: true });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
    for (let i = 0; i < 8; i++)
      await request('/auth/login', {
        body: { email: 'ventas@paso.pe', password: `mala${i}` },
        headers: { 'X-Forwarded-For': '203.0.113.9' },
      });
    const atacante = await request('/auth/login', {
      body: { email: 'ventas@paso.pe', password: 'Ventas123!' },
      headers: { 'X-Forwarded-For': '203.0.113.9' },
    });
    assert.equal(atacante.status, 429);
    const legitimo = await request('/auth/login', {
      body: { email: 'ventas@paso.pe', password: 'Ventas123!' },
      headers: { 'X-Forwarded-For': '198.51.100.20' },
    });
    assert.equal(legitimo.status, 200);
  });

  it('A5: controla quién opera la caja, el tope por movimiento y la nota de cierre', async () => {
    const admin = await login();
    const seller = await login('seller');
    assert.equal(
      (
        await request('/cash/movements', {
          cookie: seller,
          body: { type: 'income', amount: 9999999, reason: 'Aporte grande' },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request('/cash/movements', {
          cookie: seller,
          body: { type: 'income', amount: 10, reason: 'x' },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request('/cash/movements', {
          cookie: seller,
          body: { type: 'income', amount: 10, reason: 'Sencillo para vuelto' },
        })
      ).status,
      201,
    );
    // Un vendedor nuevo no opera caja hasta que el administrador lo autoriza.
    const nuevo = await request('/users', {
      cookie: admin,
      body: {
        name: 'Vendedor Nuevo',
        email: 'nuevo@paso.pe',
        role: 'seller',
        password: 'Nuevo2026x',
      },
    });
    assert.equal(nuevo.status, 201);
    const n = (
      await request('/auth/login', { body: { email: 'nuevo@paso.pe', password: 'Nuevo2026x' } })
    ).cookie;
    assert.equal(
      (
        await request('/cash/movements', {
          cookie: n,
          body: { type: 'income', amount: 10, reason: 'Intento sin permiso' },
        })
      ).status,
      403,
    );
    // Caja abierta por otro usuario: un vendedor autorizado distinto no puede cerrarla.
    await request(`/users/${nuevo.body.id}`, {
      cookie: admin,
      method: 'PUT',
      body: {
        name: 'Vendedor Nuevo',
        email: 'nuevo@paso.pe',
        role: 'seller',
        active: 1,
        can_cash: 1,
      },
    });
    const n2 = (
      await request('/auth/login', { body: { email: 'nuevo@paso.pe', password: 'Nuevo2026x' } })
    ).cookie;
    const expected = (await request('/bootstrap', { cookie: admin })).body.cash.current.expected;
    assert.equal(
      (await request('/cash/close', { cookie: n2, body: { counted_amount: expected / 100 } }))
        .status,
      403,
    );
    // Con diferencia, el cierre exige una explicación.
    assert.equal(
      (
        await request('/cash/close', {
          cookie: admin,
          body: { counted_amount: expected / 100 - 5 },
        })
      ).status,
      400,
    );
    const cierre = await request('/cash/close', {
      cookie: admin,
      body: { counted_amount: expected / 100 - 5, note: 'Faltante por billete falso' },
    });
    assert.equal(cierre.status, 201);
    assert.equal(
      db.prepare('SELECT close_note FROM cash_sessions WHERE id=?').get(cierre.body.id).close_note,
      'Faltante por billete falso',
    );
  });

  it('A6: limita los ajustes de almacén y exige un motivo real', async () => {
    const wh = await login('warehouse');
    assert.equal(
      (
        await request('/inventory/adjustments', {
          cookie: wh,
          body: { product_id: 1, quantity: 100000, reason: 'Conteo físico' },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request('/inventory/adjustments', {
          cookie: wh,
          body: { product_id: 1, quantity: 2, reason: 'x' },
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await request('/inventory/adjustments', {
          cookie: wh,
          body: { product_id: 1, quantity: 2, reason: 'Conteo físico' },
        })
      ).status,
      201,
    );
  });

  it('M1, M3, M4 y B1: valida talla, color, SKU, precio y productos inactivos', async () => {
    const admin = await login();
    for (const o of [
      { size: 'abc' },
      { size: '-5' },
      { size: '0' },
      { color: '😀###' },
      { sku: 'AB CD' },
      { cost: 200, price: 100 },
      { price: 9999999 },
    ])
      assert.equal(
        (await request('/products', { cookie: admin, body: product(o) })).status,
        400,
        JSON.stringify(o),
      );
    assert.equal(
      (
        await request('/products', {
          cookie: admin,
          body: product({ size: '40.5', color: 'Blanco/Negro' }),
        })
      ).status,
      201,
    );
    // M4
    const id = (await request('/products', { cookie: admin, body: product() })).body.id;
    const compra = (
      await request('/purchases', {
        cookie: admin,
        body: { supplier_id: 1, items: [{ product_id: id, quantity: 2, unit_cost: 40 }] },
      })
    ).body.id;
    const p = db.prepare('SELECT * FROM products WHERE id=?').get(id);
    await request(`/products/${id}`, {
      cookie: admin,
      method: 'PUT',
      body: { ...p, cost: p.cost / 100, price: p.price / 100, active: 0 },
    });
    assert.equal(
      (await request(`/purchases/${compra}/receive`, { cookie: admin, body: {} })).status,
      400,
    );
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=?').get(id).stock, 10);
  });

  it('M2: valida DNI, RUC, teléfono, nombre y documentos duplicados', async () => {
    const admin = await login();
    for (const body of [
      { name: 'Juan', document: 'ABCDEFGH' },
      { name: 'Juan', document: '123' },
      { name: 'Juan', phone: 'llámame' },
      { name: '12345' },
    ])
      assert.equal(
        (await request('/customers', { cookie: admin, body })).status,
        400,
        JSON.stringify(body),
      );
    assert.equal(
      (await request('/suppliers', { cookie: admin, body: { name: 'Prov', document: '12345' } }))
        .status,
      400,
    );
    assert.equal(
      (
        await request('/customers', {
          cookie: admin,
          body: { name: 'Ana Ruiz', document: '45678912', phone: '+51 999 888 777' },
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await request('/customers', {
          cookie: admin,
          body: { name: 'Otra Persona', document: '45678912' },
        })
      ).status,
      409,
    );
  });

  it('M5: exige contraseñas con letras y números', async () => {
    const admin = await login();
    for (const password of ['12345678', '        ', 'solamenteletras'])
      assert.equal(
        (
          await request('/users', {
            cookie: admin,
            body: { name: 'Débil', email: `d${Math.random()}@paso.pe`, role: 'seller', password },
          })
        ).status,
        400,
        password,
      );
  });

  it('B2 y B3: limita el rango de reportes y el Content-Type', async () => {
    const admin = await login();
    assert.equal(
      (await request('/reports?from=0001-01-01&to=9999-12-31', { cookie: admin })).status,
      400,
    );
    const r = await request('/customers', {
      cookie: admin,
      body: JSON.stringify({ name: 'Tipo Falso' }),
      headers: { 'Content-Type': 'application/json-falso' },
    });
    assert.equal(r.status, 415);
    const ok = await request('/customers', {
      cookie: admin,
      body: JSON.stringify({ name: 'Tipo Correcto' }),
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
    assert.equal(ok.status, 201);
  });
});
