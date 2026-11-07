// QA · Aceptación: un caso por requisito RF01 a RF12 con el criterio de docs/REQUISITOS.md.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, uniq, saveResults } from './helpers.mjs';

let srv, admin, seller, warehouse;
const outcome = {};
const boot = async (c = admin) => (await srv.request('/bootstrap', { cookie: c })).body;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const rf = (id, title, fn) =>
  it(`${id} · ${title}`, async () => {
    try {
      await fn();
      outcome[id] = 'Cumple';
    } catch (e) {
      outcome[id] = `No cumple: ${e.message}`;
      throw e;
    }
  });

describe('QA aceptación RF01 a RF12', () => {
  beforeEach(async () => {
    srv = await startServer();
    admin = await srv.login('admin');
    seller = await srv.login('seller');
    warehouse = await srv.login('warehouse');
  });
  afterEach(() => srv.close());
  process.on('exit', () => saveResults('aceptacion', outcome));

  rf('RF01', 'login válido, inválido rechazado, logout revoca y 401/403 del backend', async () => {
    assert.equal((await srv.request('/auth/login', { body: { email: 'admin@paso.pe', password: 'Mala12345' } })).status, 401);
    assert.equal((await srv.request('/auth/me', { cookie: seller })).status, 200);
    assert.equal((await srv.request('/reports', { cookie: seller })).status, 403);
    await srv.request('/auth/logout', { cookie: seller, body: {} });
    assert.equal((await srv.request('/auth/me', { cookie: seller })).status, 401);
  });

  rf('RF02', 'crear, editar y desactivar; protege al admin actual y al último admin', async () => {
    const u = await srv.request('/users', { cookie: admin, body: { name: 'Nuevo QA', email: 'nuevo.qa@paso.pe', password: 'Nuevo1234', role: 'seller', active: 1 } });
    assert.equal(u.status, 201);
    assert.equal((await srv.request(`/users/${u.body.id}`, { cookie: admin, method: 'PUT', body: { name: 'Nuevo QA 2', email: 'nuevo.qa@paso.pe', role: 'warehouse', active: 0 } })).status, 200);
    assert.equal((await srv.request('/users/1', { cookie: admin, method: 'PUT', body: { name: 'Admin', email: 'admin@paso.pe', role: 'admin', active: 0 } })).status, 400);
    assert.equal((await srv.request('/users/1', { cookie: admin, method: 'PUT', body: { name: 'Admin', email: 'admin@paso.pe', role: 'seller', active: 1 } })).status, 400);
  });

  rf('RF03', 'variante con SKU único, costo, precio, categoría y estado', async () => {
    const body = { sku: `RF3-${uniq()}`, brand: 'Puma', model: 'Suede RF3', category: 'Lifestyle', size: '39.5', color: 'Gris', cost: 120, price: 250, min_stock: 2, initial_stock: 0 };
    const r = await srv.request('/products', { cookie: admin, body });
    assert.equal(r.status, 201);
    assert.equal((await srv.request('/products', { cookie: admin, body: { ...body, size: '40' } })).status, 409, 'SKU repetido');
    assert.equal((await srv.request(`/products/${r.body.id}`, { cookie: admin, method: 'PUT', body: { ...body, active: 0 } })).status, 200);
    assert.equal((await boot()).products.find(p => p.id === r.body.id).active, 0);
  });

  rf('RF04', 'existencias con mínimo y alerta de stock bajo', async () => {
    const b = await boot(seller);
    assert.ok(b.products.every(p => Number.isInteger(p.stock) && Number.isInteger(p.min_stock)));
    assert.ok(b.dashboard.stock.low >= 1, 'la siembra tiene variantes en su mínimo');
  });

  rf('RF05', 'ajuste positivo/negativo con motivo, sin stock negativo', async () => {
    assert.equal((await srv.request('/inventory/adjustments', { cookie: warehouse, body: { product_id: 1, quantity: 2, reason: 'Conteo físico' } })).status, 201);
    assert.equal((await srv.request('/inventory/adjustments', { cookie: warehouse, body: { product_id: 1, quantity: -1, reason: 'Par dañado' } })).status, 201);
    assert.equal((await srv.request('/inventory/adjustments', { cookie: warehouse, body: { product_id: 1, quantity: -199, reason: 'Merma total' } })).status, 400);
    const m = (await boot()).stockMovements.find(x => x.reason === 'Par dañado');
    assert.ok(m.user_id, 'el ajuste conserva el usuario');
  });

  rf('RF06', 'proveedores y compras con cantidades y costos', async () => {
    const s = await srv.request('/suppliers', { cookie: admin, body: { name: 'Proveedor RF06', document: '20555555555' } });
    assert.equal(s.status, 201);
    const p = await srv.request('/purchases', { cookie: admin, body: { supplier_id: s.body.id, items: [{ product_id: 2, quantity: 3, unit_cost: 99.9 }] } });
    assert.equal(p.status, 201);
    assert.equal((await srv.request(`/purchases/${p.body.id}`, { cookie: admin })).body.total, 29970);
  });

  rf('RF07', 'recepción única: pendiente → recibida, suma stock y crea movimiento', async () => {
    const before = (await boot()).products.find(p => p.id === 3).stock;
    assert.equal((await srv.request('/purchases/1/receive', { cookie: warehouse, body: {} })).status, 201);
    assert.equal((await srv.request('/purchases/1/receive', { cookie: warehouse, body: {} })).status, 409);
    const b = await boot();
    assert.equal(b.products.find(p => p.id === 3).stock, before + 10);
    assert.ok(b.stockMovements.some(m => m.purchase_id === 1 && m.type === 'purchase'));
    assert.equal(b.purchases.find(p => p.id === 1).status, 'received');
  });

  rf('RF08', 'venta con cliente y medio de pago; total calculado en servidor', async () => {
    const r = await srv.request('/sales', { cookie: seller, body: { customer_id: 1, items: [{ product_id: 1, quantity: 1, unit_price: 1 }], payment_method: 'transfer', request_id: `rf8-${uniq()}` } });
    assert.equal(r.status, 201);
    assert.equal(r.body.total, (await boot()).products.find(p => p.id === 1).price);
  });

  rf('RF09', 'sin stock falla completa; mismo ID no duplica', async () => {
    const stock = (await boot()).products.find(p => p.id === 2).stock;
    assert.equal((await srv.request('/sales', { cookie: seller, body: { items: [{ product_id: 1, quantity: 1 }, { product_id: 2, quantity: stock + 1 }], payment_method: 'cash', request_id: `rf9-${uniq()}` } })).status, 400);
    const body = { items: [{ product_id: 2, quantity: 1 }], payment_method: 'cash', request_id: `rf9-${uniq()}` };
    const a = await srv.request('/sales', { cookie: seller, body });
    const b = await srv.request('/sales', { cookie: seller, body });
    assert.equal(a.body.id, b.body.id);
    assert.equal(b.body.repeated, true);
  });

  rf('RF10', 'constancia consultable con detalle', async () => {
    const r = await srv.request('/sales', { cookie: seller, body: { items: [{ product_id: 4, quantity: 1 }], payment_method: 'card', request_id: `rf10-${uniq()}` } });
    const d = (await srv.request(`/sales/${r.body.id}`, { cookie: seller })).body;
    assert.equal(d.id, r.body.id);
    assert.ok(d.items.length === 1 && d.items[0].sku);
  });

  rf('RF11', 'fondo + efectivo + ingresos − egresos = esperado; guarda contado y diferencia; permiso de caja', async () => {
    const c0 = (await boot()).cash.current;
    await srv.request('/cash/movements', { cookie: seller, body: { type: 'income', amount: 10, reason: 'Sencillo extra' } });
    await srv.request('/cash/movements', { cookie: seller, body: { type: 'expense', amount: 4, reason: 'Bolsas de papel' } });
    const c1 = (await boot()).cash.current;
    assert.equal(c1.expected, c0.expected + 600);
    const close = await srv.request('/cash/close', { cookie: seller, body: { counted_amount: c1.expected / 100 - 1, note: 'Faltó un sol de vuelto' } });
    assert.equal(close.body.difference, -100);
    assert.equal((await srv.request('/cash/open', { cookie: warehouse, body: { opening_amount: 1 } })).status, 403);
  });

  rf('RF12', 'reportes por fechas de Lima, más vendidos y CSV (CSV se verifica en la interfaz)', async () => {
    const r = await srv.request(`/reports?from=${today()}&to=${today()}`, { cookie: admin });
    assert.equal(r.status, 200);
    for (const k of ['sales', 'top', 'daily', 'payments', 'stock', 'movements']) assert.ok(Array.isArray(r.body[k]), k);
    assert.ok(r.body.sales.every(s => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(s.created_at)) === today()));
  });
});
