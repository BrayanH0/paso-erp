// QA · Seguridad: permisos por rol en la API, sesiones, origen y cabeceras.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, saveResults } from './helpers.mjs';

let srv, cookies;
const results = [];
// Ruta, método y roles permitidos según la matriz de acceso de docs/REQUISITOS.md.
const routes = [
  ['POST', '/products', ['admin']],
  ['PUT', '/products/1', ['admin']],
  ['POST', '/inventory/adjustments', ['admin', 'warehouse']],
  ['POST', '/customers', ['admin', 'seller']],
  ['PUT', '/customers/1', ['admin', 'seller']],
  ['POST', '/suppliers', ['admin']],
  ['PUT', '/suppliers/1', ['admin']],
  ['POST', '/purchases', ['admin']],
  ['POST', '/purchases/1/receive', ['admin', 'warehouse']],
  ['POST', '/purchases/1/cancel', ['admin']],
  ['GET', '/purchases/1', ['admin', 'warehouse']],
  ['POST', '/sales', ['admin', 'seller']],
  ['POST', '/sales/1/void', ['admin']],
  ['POST', '/cash/open', ['admin', 'seller']],
  ['POST', '/cash/movements', ['admin', 'seller']],
  ['POST', '/cash/close', ['admin', 'seller']],
  ['GET', '/reports', ['admin']],
  ['POST', '/users', ['admin']],
  ['PUT', '/users/2', ['admin']],
];

describe('QA seguridad', () => {
  before(async () => {
    srv = await startServer();
    cookies = { admin: await srv.login('admin'), seller: await srv.login('seller'), warehouse: await srv.login('warehouse') };
  });
  after(async () => {
    saveResults('seguridad-roles', results);
    await srv.close();
  });

  for (const [method, path, allowed] of routes)
    for (const role of ['admin', 'seller', 'warehouse'])
      it(`${role} · ${method} ${path} → ${allowed.includes(role) ? 'permitido' : '403'}`, async () => {
        // Cuerpo vacío: un rol permitido recibe 400 por validación; uno no permitido debe recibir 403.
        const r = await srv.request(path, { cookie: cookies[role], method, ...(method === 'GET' ? {} : { body: {} }) });
        const pass = allowed.includes(role) ? r.status !== 403 && r.status !== 401 : r.status === 403;
        results.push({ role, method, path, allowed: allowed.includes(role), status: r.status, pass });
        assert.ok(pass, `${r.status} ${JSON.stringify(r.body)}`);
      });

  it('sin sesión: toda ruta de datos responde 401', async () => {
    for (const p of ['/bootstrap', '/dashboard', '/reports', '/sales/1', '/auth/me'])
      assert.equal((await srv.request(p)).status, 401, p);
    assert.equal((await srv.request('/products', { body: {} })).status, 401);
  });

  it('cookie inventada o alterada: 401', async () => {
    assert.equal((await srv.request('/bootstrap', { cookie: 'paso_session=abc123' })).status, 401);
    const [k, v] = cookies.seller.split('=');
    assert.equal((await srv.request('/bootstrap', { cookie: `${k}=${v.slice(0, -2)}xx` })).status, 401);
  });

  it('logout revoca la sesión en el servidor', async () => {
    const c = await srv.login('seller');
    assert.equal((await srv.request('/auth/logout', { cookie: c, body: {} })).status < 300, true);
    assert.equal((await srv.request('/bootstrap', { cookie: c })).status, 401);
  });

  it('una sesión vencida (más de 8 horas) responde 401', async () => {
    const c = await srv.login('warehouse');
    srv.db.prepare('UPDATE sessions SET expires_at=? WHERE user_id=3').run('2000-01-01T00:00:00.000Z');
    assert.equal((await srv.request('/bootstrap', { cookie: c })).status, 401);
    cookies.warehouse = await srv.login('warehouse');
  });

  it('desactivar un usuario corta su sesión abierta', async () => {
    const u = await srv.request('/users', { cookie: cookies.admin, body: { name: 'Temporal QA', email: 'temporal.qa@paso.pe', password: 'Temporal123', role: 'seller', active: 1 } });
    const login = await srv.request('/auth/login', { body: { email: 'temporal.qa@paso.pe', password: 'Temporal123' } });
    await srv.request(`/users/${u.body.id}`, { cookie: cookies.admin, method: 'PUT', body: { name: 'Temporal QA', email: 'temporal.qa@paso.pe', role: 'seller', active: 0 } });
    assert.equal((await srv.request('/bootstrap', { cookie: login.cookie })).status, 401);
  });

  it('vendedor sin permiso de caja no abre, mueve ni cierra caja', async () => {
    await srv.request('/users', { cookie: cookies.admin, body: { name: 'Sin Caja', email: 'sincaja.qa@paso.pe', password: 'SinCaja123', role: 'seller', active: 1, can_cash: 0 } });
    const c = (await srv.request('/auth/login', { body: { email: 'sincaja.qa@paso.pe', password: 'SinCaja123' } })).cookie;
    for (const p of ['/cash/open', '/cash/movements', '/cash/close'])
      assert.equal((await srv.request(p, { cookie: c, body: {} })).status, 403, p);
  });

  it('el vendedor no recibe costos ni compras; almacén no recibe importes de compra', async () => {
    const s = (await srv.request('/bootstrap', { cookie: cookies.seller })).body;
    assert.ok(s.products.every(p => !('cost' in p)), 'costos visibles al vendedor');
    assert.ok(!s.purchases, 'compras visibles al vendedor');
    const w = (await srv.request('/bootstrap', { cookie: cookies.warehouse })).body;
    assert.ok(w.purchases.every(p => !('total' in p)), 'importe de compra visible a almacén');
    const d = (await srv.request('/purchases/1', { cookie: cookies.warehouse })).body;
    assert.ok(d.items.every(i => !('unit_cost' in i)), 'costo unitario visible a almacén');
  });

  it('una mutación desde otro origen se rechaza (CSRF)', async () => {
    const r = await srv.request('/customers', { cookie: cookies.admin, body: { name: 'Origen Externo' }, headers: { Origin: 'https://evil.example' } });
    assert.equal(r.status, 403);
  });

  it('cabeceras de seguridad en la página y cookie HttpOnly', async () => {
    const page = await fetch(`${srv.base}/`);
    const h = Object.fromEntries(page.headers);
    results.push({ headers: h });
    assert.ok(h['content-security-policy'], 'falta Content-Security-Policy');
    assert.equal(h['x-content-type-options'], 'nosniff');
    const login = await fetch(`${srv.base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@paso.pe', password: 'Admin123!' }),
    });
    const sc = login.headers.get('set-cookie');
    assert.match(sc, /HttpOnly/i);
    assert.match(sc, /SameSite=(Strict|Lax)/i);
  });

  it('la API guarda el texto tal cual (el escape es responsabilidad de la interfaz)', async () => {
    const r = await srv.request('/customers', { cookie: cookies.seller, body: { name: '<script>alert(1)</script>' } });
    assert.equal(r.status, 201);
    const c = (await srv.request('/bootstrap', { cookie: cookies.seller })).body.customers.find(x => x.id === r.body.id);
    assert.equal(c.name, '<script>alert(1)</script>');
  });

  it('login: 401 para credenciales malas, 400 para formato, correo sin distinguir mayúsculas', async () => {
    assert.equal((await srv.request('/auth/login', { body: { email: 'admin@paso.pe', password: 'mala1234' } })).status, 401);
    assert.equal((await srv.request('/auth/login', { body: { email: 'nadie@paso.pe', password: 'Admin123!' } })).status, 401);
    assert.equal((await srv.request('/auth/login', { body: { email: '', password: 'x' } })).status, 400);
    assert.equal((await srv.request('/auth/login', { body: { email: 'admin@paso.pe' } })).status, 400);
    assert.equal((await srv.request('/auth/login', { body: { email: 'admin@paso.pe', password: 'a'.repeat(129) } })).status, 400);
    assert.equal((await srv.request('/auth/login', { body: { email: '  ADMIN@PASO.PE ', password: 'Admin123!' } })).status, 200);
  });
});
