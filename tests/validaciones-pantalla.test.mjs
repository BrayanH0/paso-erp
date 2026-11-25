// H-15: la pantalla debe usar los mismos límites que el servidor (se leen de /api/limits, una sola fuente).
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';
import { LIMITS } from '../server/validation.mjs';

const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');

describe('Pantalla con los mismos límites que el servidor (H-15)', () => {
  let db, server, base;
  beforeEach(async () => { db = openDatabase(':memory:'); server = createApp(db); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`; });
  afterEach(async () => { await new Promise(resolve => server.close(resolve)); db.close(); });

  it('el servidor entrega sus límites sin iniciar sesión y son los que valida', async () => {
    const response = await fetch(`${base}/api/limits`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(LIMITS)));
    assert.equal(LIMITS.text.model, 100);
    assert.equal(LIMITS.text.contact, 100);
  });
  it('/api/config sigue sin cuentas ni límites (DEF-06 intacto)', async () => {
    assert.deepEqual(await (await fetch(`${base}/api/config`)).json(), { demo: false, accounts: [] });
  });
  it('app.js lee los límites del servidor y ya no trae topes propios que contradigan las reglas', () => {
    assert.match(appJs, /fetch\('\/api\/limits'\)/);
    for (const viejo of ['max:100000', 'max:-100000', 'max:10000000', 'max="10000000"', "'text',{maxLength:8}"]) assert.ok(!appJs.includes(viejo), `app.js todavía contiene ${viejo}`);
    // El límite de Modelo y el de Contacto salen de limits.text, no del valor por defecto de 120.
    assert.match(appJs, /field\('Modelo','model',p\.model,'text',\{maxLength:limit\('text','model'\)\}\)/);
    assert.match(appJs, /field\('Persona de contacto','contact',c\.contact,'text',\{optional:true,maxLength:limit\('text','contact'\)\}\)/);
  });
  it('los formularios avisan qué campo falla en lugar del globo genérico del navegador', () => {
    assert.match(appJs, /addEventListener\('invalid'/);
  });
});
