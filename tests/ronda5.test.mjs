// Revisión de código, segunda pasada: valores por defecto en Railway y Origin mal formado.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';
import { serverFlags } from '../server/env.mjs';

describe('Valores por defecto en Railway', () => {
  it('con RAILWAY_ENVIRONMENT, TRUST_PROXY y COOKIE_SECURE quedan activos', () => {
    const f = serverFlags({ RAILWAY_ENVIRONMENT: 'production' });
    assert.equal(f.trustProxy, true);
    assert.equal(f.secureCookie, true);
  });
  it('en Railway una variable explícita false o 0 los apaga; true o 1 los mantiene', () => {
    for (const off of ['false', '0', 'FALSE']) {
      const f = serverFlags({ RAILWAY_ENVIRONMENT: 'production', TRUST_PROXY: off, COOKIE_SECURE: off });
      assert.equal(f.trustProxy, false, `TRUST_PROXY=${off}`);
      assert.equal(f.secureCookie, false, `COOKIE_SECURE=${off}`);
    }
    const on = serverFlags({ RAILWAY_ENVIRONMENT: 'production', TRUST_PROXY: '1', COOKIE_SECURE: 'true' });
    assert.equal(on.trustProxy, true);
    assert.equal(on.secureCookie, true);
  });
  it('fuera de Railway todo sigue igual: apagados salvo que se activen', () => {
    assert.deepEqual(serverFlags({}), { demo: true, trustProxy: false, secureCookie: false });
    const f = serverFlags({ TRUST_PROXY: 'true', COOKIE_SECURE: 'true' });
    assert.equal(f.trustProxy, true);
    assert.equal(f.secureCookie, true);
  });
  it('el modo demo conserva su regla: encendido fuera de Railway, apagado en Railway salvo PASO_DEMO', () => {
    assert.equal(serverFlags({}).demo, true);
    assert.equal(serverFlags({ RAILWAY_ENVIRONMENT: 'production' }).demo, false);
    assert.equal(serverFlags({ RAILWAY_ENVIRONMENT: 'production', PASO_DEMO: 'true' }).demo, true);
    assert.equal(serverFlags({ PASO_DEMO: 'false' }).demo, false);
  });
});

describe('Comprobación de Origin', () => {
  // Cada petición usa su propio servidor y base en memoria.
  async function post(origin) {
    const db = openDatabase(':memory:'), server = createApp(db);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ email: 'admin@paso.pe', password: 'Admin123!' }) });
      return { status: response.status, body: await response.json() };
    } finally { await new Promise(resolve => server.close(resolve)); db.close(); }
  }
  it('un Origin que no es una dirección ("null", texto suelto) responde 403, no 500', async () => {
    for (const origin of ['null', 'no es una url', ':::']) {
      const r = await post(origin);
      assert.equal(r.status, 403, `Origin: ${origin}`);
      assert.match(r.body.error, /Origen no permitido/);
    }
  });
  it('un Origin de otro sitio sigue respondiendo 403', async () => {
    const r = await post('https://otro.example');
    assert.equal(r.status, 403);
    assert.match(r.body.error, /Origen de solicitud no permitido/);
  });
});
