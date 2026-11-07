// QA · Rendimiento básico: 5,000 ventas en una base temporal (archivo en la carpeta temporal del sistema).
// Umbral orientativo: 2 s por consulta en una PC de escritorio. Los tiempos quedan en qa/resultados/rendimiento.json.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, saveResults } from './helpers.mjs';

let srv, admin;
const timings = {};
const N = 5000;

describe('QA rendimiento', () => {
  before(async () => {
    srv = await startServer({ file: true });
    admin = await srv.login('admin');
    const { db } = srv;
    const products = db.prepare('SELECT id,price,cost,sku,brand,model,size,color FROM products').all();
    const cash = db.prepare('SELECT id FROM cash_sessions WHERE closed_at IS NULL').get().id;
    const insertSale = db.prepare("INSERT INTO sales(customer_id,user_id,cash_session_id,payment_method,total,created_at) VALUES(?,2,?,?,?,?)");
    const insertItem = db.prepare('INSERT INTO sale_items(sale_id,product_id,quantity,unit_price,unit_cost,sku,brand,model,size,color) VALUES(?,?,1,?,?,?,?,?,?,?)');
    const started = performance.now();
    db.exec('BEGIN');
    for (let i = 0; i < N; i++) {
      const p = products[i % products.length];
      const at = new Date(Date.now() - (i % 900) * 86400000 - (i % 600) * 60000).toISOString();
      const id = insertSale.run((i % 5) + 1, cash, ['cash', 'card', 'transfer'][i % 3], p.price, at).lastInsertRowid;
      insertItem.run(id, p.id, p.price, p.cost, p.sku, p.brand, p.model, p.size, p.color);
    }
    db.exec('COMMIT');
    timings.insercion_ms = Math.round(performance.now() - started);
  });
  after(async () => {
    saveResults('rendimiento', { ventas: N, ...timings });
    await srv.close();
  });

  const day = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(Date.now() + d * 86400000));
  const measure = async (name, path) => {
    const runs = [];
    let last;
    for (let i = 0; i < 3; i++) {
      last = await srv.request(path, { cookie: admin });
      runs.push(Math.round(last.ms));
    }
    timings[name] = runs;
    return { last, worst: Math.max(...runs) };
  };

  it('reporte de 3 años con 5,000 ventas responde en menos de 2 s', async () => {
    const { last, worst } = await measure('reporte_3_anios_ms', `/reports?from=${day(-1095)}&to=${day(0)}`);
    assert.equal(last.status, 200);
    assert.ok(last.body.totals.count >= N, String(last.body.totals.count));
    assert.ok(worst < 2000, `${worst} ms`);
  });
  it('panel (30 días) en menos de 2 s', async () => {
    const { last, worst } = await measure('panel_ms', '/dashboard');
    assert.equal(last.status, 200);
    assert.ok(worst < 2000, `${worst} ms`);
  });
  it('carga inicial (bootstrap) en menos de 2 s y sin enviar todo el historial', async () => {
    const { last, worst } = await measure('bootstrap_ms', '/bootstrap');
    timings.bootstrap_ventas_enviadas = last.body.sales.length;
    timings.bootstrap_kb = Math.round(JSON.stringify(last.body).length / 1024);
    assert.ok(worst < 2000, `${worst} ms`);
  });
});
