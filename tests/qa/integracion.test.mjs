// QA · Integración entre módulos: ventas ↔ inventario ↔ caja ↔ reportes ↔ panel.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, uniq } from './helpers.mjs';

let srv, admin, seller, warehouse;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const boot = async (c = admin) => (await srv.request('/bootstrap', { cookie: c })).body;
const product = async id => (await boot()).products.find(p => p.id === id);
const report = async () => (await srv.request(`/reports?from=${today()}&to=${today()}`, { cookie: admin })).body;
const newProduct = async (over = {}) => {
  const u = uniq();
  const r = await srv.request('/products', {
    cookie: admin,
    body: { sku: `IT-${u}`, brand: 'QA', model: `Int ${u}`, category: 'Running', size: '41', color: 'Azul', cost: 100, price: 200, min_stock: 1, initial_stock: 10, ...over },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.id;
};
const sell = (id, quantity, payment_method = 'cash', cookie = seller) =>
  srv.request('/sales', { cookie, body: { items: [{ product_id: id, quantity }], payment_method, request_id: `it-${uniq()}` } });

describe('QA integración', () => {
  beforeEach(async () => {
    srv = await startServer();
    admin = await srv.login('admin');
    seller = await srv.login('seller');
    warehouse = await srv.login('warehouse');
  });
  afterEach(() => srv.close());

  it('venta en efectivo: descuenta stock, registra movimiento y suma a la caja', async () => {
    const id = await newProduct();
    const before = (await boot()).cash.current.expected;
    const r = await sell(id, 3);
    assert.equal(r.status, 201);
    assert.equal(r.body.total, 60000);
    assert.equal((await product(id)).stock, 7);
    const b = await boot();
    const mov = b.stockMovements.find(m => m.product_id === id && m.sale_id === r.body.id);
    assert.equal(mov?.quantity, -3);
    assert.equal(b.cash.current.expected, before + 60000);
  });

  it('venta con tarjeta no suma a la caja', async () => {
    const id = await newProduct();
    const before = (await boot()).cash.current.expected;
    assert.equal((await sell(id, 1, 'card')).status, 201);
    assert.equal((await boot()).cash.current.expected, before);
  });

  it('venta con dos líneas y una sin stock falla completa (RF09)', async () => {
    const a = await newProduct();
    const b = await newProduct({ initial_stock: 1 });
    const r = await srv.request('/sales', {
      cookie: seller,
      body: { items: [{ product_id: a, quantity: 1 }, { product_id: b, quantity: 2 }], payment_method: 'cash', request_id: `it-${uniq()}` },
    });
    assert.equal(r.status, 400);
    assert.equal((await product(a)).stock, 10);
    assert.equal((await product(b)).stock, 1);
  });

  it('compra recibida: suma stock y promedia el costo', async () => {
    const id = await newProduct({ cost: 100, price: 300, initial_stock: 10 });
    const p = await srv.request('/purchases', { cookie: admin, body: { supplier_id: 1, items: [{ product_id: id, quantity: 10, unit_cost: 200 }] } });
    assert.equal(p.status, 201);
    assert.equal((await product(id)).stock, 10, 'una compra pendiente no suma stock');
    assert.equal((await srv.request(`/purchases/${p.body.id}/receive`, { cookie: warehouse, body: {} })).status, 201);
    const after = await product(id);
    assert.equal(after.stock, 20);
    assert.equal(after.cost, 15000);
  });

  it('una compra no puede dejar el costo por encima del precio ni del tope de S/ 20,000', async () => {
    const id = await newProduct({ cost: 100, price: 200, initial_stock: 1 });
    const p = await srv.request('/purchases', { cookie: admin, body: { supplier_id: 1, items: [{ product_id: id, quantity: 9, unit_cost: 50000 }] } });
    if (p.status === 201) await srv.request(`/purchases/${p.body.id}/receive`, { cookie: warehouse, body: {} });
    const after = await product(id);
    assert.ok(after.cost <= after.price, `costo ${after.cost / 100} > precio ${after.price / 100}: la tienda vendería a pérdida`);
    assert.ok(after.cost <= 2000000, `costo ${after.cost / 100} supera el tope de S/ 20,000`);
  });

  it('anulación: revierte stock y caja, y desaparece de reportes y del panel', async () => {
    const id = await newProduct();
    const cash0 = (await boot()).cash.current.expected;
    const r0 = await report();
    const d0 = (await srv.request('/dashboard', { cookie: admin })).body;
    const s = await sell(id, 2);
    assert.equal(s.status, 201);
    assert.equal((await srv.request(`/sales/${s.body.id}/void`, { cookie: admin, body: { reason: 'Error de registro' } })).status, 201);
    assert.equal((await product(id)).stock, 10);
    assert.equal((await boot()).cash.current.expected, cash0);
    const r1 = await report();
    assert.equal(r1.totals.sales, r0.totals.sales);
    assert.equal(r1.totals.count, r0.totals.count);
    assert.equal(r1.totals.voided, (r0.totals.voided || 0) + 1);
    assert.ok(!r1.top.some(t => t.id === id), 'el producto anulado no figura en más vendidos');
    const d1 = (await srv.request('/dashboard', { cookie: admin })).body;
    assert.equal(d1.totals.total, d0.totals.total, 'el panel no suma la venta anulada');
    assert.equal(d1.totals.count, d0.totals.count);
    const recent = d1.recent.find(x => x.id === s.body.id);
    assert.ok(!recent || recent.voided, 'si el panel lista la venta anulada, debe marcarla como anulada');
  });

  it('cuadre: ventas = suma diaria = suma por medio de pago = ingresos de más vendidos', async () => {
    const id = await newProduct();
    await sell(id, 1, 'cash');
    await sell(id, 2, 'card');
    await sell(id, 1, 'transfer');
    const r = await report();
    const sum = (a, k) => a.reduce((s, x) => s + x[k], 0);
    assert.equal(r.totals.sales, sum(r.daily, 'total'));
    assert.equal(r.totals.sales, sum(r.payments, 'total'));
    assert.equal(r.totals.sales, sum(r.top, 'revenue'));
    assert.equal(r.totals.units, sum(r.top, 'quantity'));
  });

  it('cuadre de caja: fondo + ventas en efectivo + ingresos − egresos = esperado', async () => {
    const b0 = await boot();
    const c = b0.cash.current;
    const id = await newProduct();
    await sell(id, 1, 'cash');
    await srv.request('/cash/movements', { cookie: seller, body: { type: 'income', amount: 50, reason: 'Aporte de fondo' } });
    await srv.request('/cash/movements', { cookie: seller, body: { type: 'expense', amount: 20, reason: 'Movilidad local' } });
    const after = (await boot()).cash.current;
    assert.equal(after.expected, c.expected + 20000 + 5000 - 2000);
    assert.equal(after.expected, after.opening_amount + after.income - after.expense);
    const close = await srv.request('/cash/close', { cookie: seller, body: { counted_amount: after.expected / 100 } });
    assert.ok(close.status >= 200 && close.status < 300, String(close.status));
    assert.equal(close.body.difference, 0);
  });

  it('editar el producto después de vender no cambia la constancia (C2)', async () => {
    const id = await newProduct();
    const s = await sell(id, 1, 'card');
    const p = await product(id);
    await srv.request(`/products/${id}`, { cookie: admin, method: 'PUT', body: { ...p, model: 'Cambiado QA', cost: p.cost / 100, price: p.price / 100 } });
    const detail = (await srv.request(`/sales/${s.body.id}`, { cookie: admin })).body;
    assert.equal(detail.items[0].model, p.model);
  });

  it('el reporte valoriza el inventario con el costo vigente (promedio)', async () => {
    const r = (await srv.request(`/reports?from=${today()}&to=${today()}`, { cookie: admin })).body;
    const products = (await boot()).products.filter(p => p.active);
    assert.equal(r.totals.value, products.reduce((s, p) => s + p.stock * p.cost, 0));
  });
});
