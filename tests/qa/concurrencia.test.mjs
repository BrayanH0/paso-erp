// QA · Concurrencia: solicitudes simultáneas contra el mismo servidor.
// Límite: node:sqlite es síncrono y corre en un solo proceso, así que las transacciones se serializan.
// Estas pruebas verifican que el resultado final sea correcto, no el paralelismo real entre procesos.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, uniq } from './helpers.mjs';

let srv, admin, seller, warehouse;
const boot = async () => (await srv.request('/bootstrap', { cookie: admin })).body;
const stockOf = async id => (await boot()).products.find(p => p.id === id).stock;
async function newProduct(initial_stock) {
  const u = uniq();
  return (
    await srv.request('/products', {
      cookie: admin,
      body: { sku: `CC-${u}`, brand: 'QA', model: `Conc ${u}`, category: 'Running', size: '42', color: 'Rojo', cost: 100, price: 200, min_stock: 0, initial_stock },
    })
  ).body.id;
}

describe('QA concurrencia', () => {
  beforeEach(async () => {
    srv = await startServer();
    admin = await srv.login('admin');
    seller = await srv.login('seller');
    warehouse = await srv.login('warehouse');
  });
  afterEach(() => srv.close());

  it('dos ventas simultáneas del último par: solo una se confirma', async () => {
    const id = await newProduct(1);
    const sale = () => srv.request('/sales', { cookie: seller, body: { items: [{ product_id: id, quantity: 1 }], payment_method: 'cash', request_id: `cc-${uniq()}` } });
    const rs = await Promise.all([sale(), sale()]);
    assert.deepEqual(rs.map(r => r.status).sort(), [201, 400]);
    assert.equal(await stockOf(id), 0);
  });

  it('doble clic en Confirmar venta (mismo request_id): una sola venta', async () => {
    const id = await newProduct(5);
    const before = (await boot()).sales.length;
    const body = { items: [{ product_id: id, quantity: 1 }], payment_method: 'cash', request_id: `cc-${uniq()}` };
    const rs = await Promise.all([1, 2, 3].map(() => srv.request('/sales', { cookie: seller, body })));
    assert.ok(rs.every(r => r.status < 300));
    assert.equal(new Set(rs.map(r => r.body.id)).size, 1);
    assert.equal((await boot()).sales.length, before + 1);
    assert.equal(await stockOf(id), 4);
  });

  it('doble clic en Recibir: el stock sube una sola vez', async () => {
    const id = await newProduct(0);
    const p = await srv.request('/purchases', { cookie: admin, body: { supplier_id: 1, items: [{ product_id: id, quantity: 4, unit_cost: 50 }] } });
    const rs = await Promise.all([1, 2].map(() => srv.request(`/purchases/${p.body.id}/receive`, { cookie: warehouse, body: {} })));
    assert.deepEqual(rs.map(r => r.status).sort(), [201, 409]);
    assert.equal(await stockOf(id), 4);
  });

  it('doble clic en Anular venta: stock y caja se revierten una sola vez', async () => {
    const id = await newProduct(3);
    const cash0 = (await boot()).cash.current.expected;
    const s = await srv.request('/sales', { cookie: seller, body: { items: [{ product_id: id, quantity: 2 }], payment_method: 'cash', request_id: `cc-${uniq()}` } });
    const rs = await Promise.all([1, 2].map(() => srv.request(`/sales/${s.body.id}/void`, { cookie: admin, body: { reason: 'Error de registro' } })));
    assert.deepEqual(rs.map(r => r.status).sort(), [201, 409]);
    assert.equal(await stockOf(id), 3);
    assert.equal((await boot()).cash.current.expected, cash0);
  });

  it('doble clic en Anular compra: una sola anulación', async () => {
    const id = await newProduct(0);
    const p = await srv.request('/purchases', { cookie: admin, body: { supplier_id: 1, items: [{ product_id: id, quantity: 1, unit_cost: 50 }] } });
    const rs = await Promise.all([1, 2].map(() => srv.request(`/purchases/${p.body.id}/cancel`, { cookie: admin, body: { reason: 'Pedido duplicado' } })));
    assert.deepEqual(rs.map(r => r.status).sort(), [201, 409]);
  });

  it('recibir y anular la misma compra a la vez: no queda recibida y anulada', async () => {
    const id = await newProduct(0);
    const p = await srv.request('/purchases', { cookie: admin, body: { supplier_id: 1, items: [{ product_id: id, quantity: 2, unit_cost: 50 }] } });
    await Promise.all([
      srv.request(`/purchases/${p.body.id}/receive`, { cookie: warehouse, body: {} }),
      srv.request(`/purchases/${p.body.id}/cancel`, { cookie: admin, body: { reason: 'Pedido duplicado' } }),
    ]);
    const d = (await srv.request(`/purchases/${p.body.id}`, { cookie: admin })).body;
    const stock = await stockOf(id);
    assert.ok((d.status === 'received' && stock === 2) || (d.status === 'cancelled' && stock === 0), `${d.status} con stock ${stock}`);
  });

  it('dos clientes simultáneos con el mismo DNI: solo se guarda uno', async () => {
    const make = () => srv.request('/customers', { cookie: seller, body: { name: 'Cliente Doble', document: '45678912' } });
    const rs = await Promise.all([make(), make(), make()]);
    const customers = (await boot()).customers.filter(c => c.document === '45678912');
    assert.equal(customers.length, 1, `se guardaron ${customers.length}; estados ${rs.map(r => r.status)}`);
  });
});
