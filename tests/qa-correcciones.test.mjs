// Correcciones de la auditoría de QA (registro/QA_INFORME.md en la rama qa/auditoria-1). Ver registro/INCIDENCIAS.md.
// Cada prueba falla en 01511c9 y pasa con la corrección.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';

describe('Correcciones de QA', () => {
  let db, server, base;
  async function request(path, { body, cookie, method } = {}) {
    const response = await fetch(`${base}/api${path}`, {
      method: method || (body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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
  async function login(email = 'admin@paso.pe', password = 'Admin123!') {
    const r = await request('/auth/login', { body: { email, password } });
    assert.equal(r.status, 200);
    return r.cookie;
  }
  const product = (over = {}) => ({
    sku: 'QA-COR-1',
    brand: 'Correccion',
    model: 'Modelo QA',
    category: 'Running',
    size: '40',
    color: 'Negro',
    cost: 1,
    price: 2,
    min_stock: 0,
    initial_stock: 1,
    ...over,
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

  describe('QA-01: costo de compra y costo promedio sobre el precio', () => {
    it('rechaza un costo unitario de compra mayor a S/ 20,000 y acepta el tope exacto', async () => {
      const admin = await login();
      const over = await request('/purchases', {
        cookie: admin,
        body: { supplier_id: 1, items: [{ product_id: 1, quantity: 1, unit_cost: 20000.01 }] },
      });
      assert.equal(over.status, 400);
      assert.match(over.body.error, /Costo unitario/);
      const limit = await request('/purchases', {
        cookie: admin,
        body: { supplier_id: 1, items: [{ product_id: 1, quantity: 1, unit_cost: 20000 }] },
      });
      assert.equal(limit.status, 201);
    });

    it('al recibir, avisa (sin error) si el costo promedio queda sobre el precio', async () => {
      const admin = await login();
      const warehouse = await login('almacen@paso.pe', 'Almacen123!');
      const id = (await request('/products', { cookie: admin, body: product() })).body.id;
      const purchase = await request('/purchases', {
        cookie: admin,
        body: { supplier_id: 1, items: [{ product_id: id, quantity: 9, unit_cost: 500 }] },
      });
      const r = await request(`/purchases/${purchase.body.id}/receive`, {
        cookie: warehouse,
        body: {},
      });
      assert.equal(r.status, 201, 'la recepción no se bloquea');
      assert.equal(r.body.warnings?.length, 1);
      assert.match(r.body.warnings[0], /QA-COR-1/);
      assert.match(r.body.warnings[0], /precio/i);
      const normal = await request('/purchases/1/receive', { cookie: warehouse, body: {} });
      assert.deepEqual(normal.body.warnings, [], 'sin aviso cuando el costo queda bajo el precio');
    });

    it('permite desactivar un producto con precio bajo el costo, pero no guardarlo activo así', async () => {
      const admin = await login();
      const id = (await request('/products', { cookie: admin, body: product() })).body.id;
      db.prepare('UPDATE products SET cost=45010 WHERE id=?').run(id);
      const edit = { ...product(), cost: 450.1, price: 2 };
      delete edit.initial_stock;
      const active = await request(`/products/${id}`, { cookie: admin, method: 'PUT', body: edit });
      assert.equal(active.status, 400);
      const off = await request(`/products/${id}`, {
        cookie: admin,
        method: 'PUT',
        body: { ...edit, active: 0 },
      });
      assert.equal(off.status, 200, JSON.stringify(off.body));
      assert.equal(db.prepare('SELECT active FROM products WHERE id=?').get(id).active, 0);
    });
  });
});
