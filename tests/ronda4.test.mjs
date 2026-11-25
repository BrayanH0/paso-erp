// Correcciones de la revisión de código del PR #4 (puntos B, C, E, F, G, H, I, J, K de qa-final/RONDA3.md).
import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';
import { envFlag, clientAddress } from '../server/env.mjs';

const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');

describe('Revisión de código del PR #4', () => {
  let db, server, base;
  async function start(options) { db = openDatabase(':memory:'); server = createApp(db, options); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`; }
  afterEach(async () => { if (server) await new Promise(resolve => server.close(resolve)); db?.close(); server = null; });
  async function request(path, { body, cookie, method, headers = {} } = {}) {
    const response = await fetch(`${base}/api${path}`, { method: method || (body === undefined ? 'GET' : 'POST'), headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const accounts = { admin: ['admin@paso.pe', 'Admin123!'], seller: ['ventas@paso.pe', 'Ventas123!'], warehouse: ['almacen@paso.pe', 'Almacen123!'] };
  async function login(role = 'admin', headers = {}) {
    const r = await request('/auth/login', { body: { email: accounts[role][0], password: accounts[role][1] }, headers });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.cookie;
  }
  const err = (r, status, texto) => { assert.equal(r.status, status, JSON.stringify(r.body)); if (texto) assert.match(r.body.error, texto); };
  let n = 0;
  const product = (over = {}) => ({ sku: `R4-${++n}`, brand: 'Marca', model: `Modelo ${n}`, category: 'Urbanas', size: '40', color: 'Negro', cost: 100, price: 150, min_stock: 2, initial_stock: 5, ...over });

  describe('B y C: PASO_DEMO y bloqueo de login detrás del proxy', () => {
    it('B: PASO_DEMO acepta 1 y true sin distinguir mayúsculas', () => {
      for (const v of ['1', 'true', 'TRUE', ' True ']) assert.equal(envFlag(v), true);
      for (const v of ['0', 'false', '', undefined, 'si']) assert.equal(envFlag(v), false);
    });
    it('C: clientAddress usa X-Real-IP solo con TRUST_PROXY y si es una IP válida', () => {
      const req = ip => ({ headers: { 'x-real-ip': ip }, socket: { remoteAddress: '10.0.0.1' } });
      assert.equal(clientAddress(req('203.0.113.7'), true), '203.0.113.7');
      assert.equal(clientAddress(req('203.0.113.7'), false), '10.0.0.1');
      assert.equal(clientAddress(req('no-es-ip'), true), '10.0.0.1');
      assert.equal(clientAddress({ headers: {}, socket: { remoteAddress: '10.0.0.1' } }, true), '10.0.0.1');
    });
    const failMany = async ip => { for (let i = 0; i < 8; i++) err(await request('/auth/login', { body: { email: 'admin@paso.pe', password: 'incorrecta' }, headers: { 'X-Real-IP': ip } }), 401); };
    it('C: con TRUST_PROXY, 8 fallos de una IP no bloquean a otra IP', async () => {
      await start({ trustProxy: true });
      await failMany('203.0.113.1');
      err(await request('/auth/login', { body: { email: 'admin@paso.pe', password: accounts.admin[1] }, headers: { 'X-Real-IP': '203.0.113.1' } }), 429);
      await login('admin', { 'X-Real-IP': '203.0.113.2' });
    });
    it('C: sin TRUST_PROXY la cabecera se ignora (todo sigue como hoy)', async () => {
      await start({ trustProxy: false });
      await failMany('203.0.113.1');
      err(await request('/auth/login', { body: { email: 'admin@paso.pe', password: accounts.admin[1] }, headers: { 'X-Real-IP': '203.0.113.2' } }), 429);
    });
  });
});
