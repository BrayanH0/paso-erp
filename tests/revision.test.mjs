// Defectos encontrados en la revisión de Claude Code (07/11/2026). Ver registro/INCIDENCIAS.md (R1 a R4).
// Cada prueba falla en el commit 333ed67 y pasa con la corrección.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';

describe('Revisión de Claude Code', () => {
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

  it('R1: una compra anulada no figura como pendiente', async () => {
    const admin = await login();
    const pending = (await request('/bootstrap', { cookie: admin })).body.purchases.find(
      p => p.status === 'pending',
    );
    assert.ok(pending, 'la siembra incluye una compra pendiente');
    assert.equal(
      (
        await request(`/purchases/${pending.id}/cancel`, {
          cookie: admin,
          body: { reason: 'Pedido duplicado' },
        })
      ).status,
      201,
    );
    const after = (await request('/bootstrap', { cookie: admin })).body.purchases.find(
      p => p.id === pending.id,
    );
    assert.equal(after.status, 'cancelled');
  });

  it('R3: editar un vendedor sin enviar can_cash conserva su permiso', async () => {
    const admin = await login();
    const seller = (await request('/bootstrap', { cookie: admin })).body.users.find(
      u => u.role === 'seller',
    );
    assert.equal(seller.can_cash, 1);
    const r = await request(`/users/${seller.id}`, {
      cookie: admin,
      method: 'PUT',
      body: { name: seller.name, email: seller.email, role: 'seller', active: 1 },
    });
    assert.equal(r.status, 200);
    const again = (await request('/bootstrap', { cookie: admin })).body.users.find(
      u => u.id === seller.id,
    );
    assert.equal(again.can_cash, 1);
  });

  it('R4: las contraseñas de prueba no están en el código del navegador', async () => {
    const js = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
    for (const secret of ['Admin123!', 'Ventas123!', 'Almacen123!'])
      assert.ok(!js.includes(secret), secret);
    const config = (await request('/config')).body;
    assert.equal(config.demo, true);
    assert.equal(config.accounts.length, 3);
  });

  it('R8: el detalle de una compra anulada también dice cancelled', async () => {
    const admin = await login();
    const pending = (await request('/bootstrap', { cookie: admin })).body.purchases.find(
      p => p.status === 'pending',
    );
    await request(`/purchases/${pending.id}/cancel`, {
      cookie: admin,
      body: { reason: 'Pedido duplicado' },
    });
    const detail = (await request(`/purchases/${pending.id}`, { cookie: admin })).body;
    assert.equal(detail.status, 'cancelled');
    assert.equal(detail.cancellation.reason, 'Pedido duplicado');
  });

  it('R9: cada cuenta que entrega /api/config puede iniciar sesión', async () => {
    const { accounts } = (await request('/config')).body;
    for (const a of accounts) await login(a.email, a.password);
  });

  it('R4: fuera del modo demo /api/config no entrega cuentas', async () => {
    const previous = process.env.PASO_DEMO;
    process.env.PASO_DEMO = 'false';
    try {
      const config = (await request('/config')).body;
      assert.equal(config.demo, false);
      assert.equal(config.accounts, undefined);
    } finally {
      if (previous === undefined) delete process.env.PASO_DEMO;
      else process.env.PASO_DEMO = previous;
    }
  });
});

describe('R2: índice de variantes únicas', () => {
  it('se crea al reabrir la base cuando ya no hay duplicados', () => {
    const dir = mkdtempSync(join(tmpdir(), 'paso-r2-'));
    const path = join(dir, 'erp.sqlite');
    const exists = d =>
      Boolean(
        d.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='unique_variant'").get(),
      );
    try {
      let d = openDatabase(path);
      // Simula una base anterior con un duplicado: sin índice y con una variante repetida.
      d.exec('DROP INDEX unique_variant');
      d.exec(
        "INSERT INTO products(sku,brand,model,category,size,color,cost,price,stock,min_stock,active,created_at) SELECT 'DUP-X',brand,model,category,size,color,cost,price,0,min_stock,1,created_at FROM products WHERE id=1",
      );
      d.close();
      d = openDatabase(path);
      assert.equal(exists(d), false, 'con duplicados no se puede crear');
      d.exec("DELETE FROM products WHERE sku='DUP-X'");
      d.close();
      d = openDatabase(path);
      assert.equal(exists(d), true, 'sin duplicados se crea al reabrir');
      d.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
