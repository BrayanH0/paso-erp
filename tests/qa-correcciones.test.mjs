// Correcciones de la auditoría de QA (registro/QA_INFORME.md en la rama qa/auditoria-1). Ver registro/INCIDENCIAS.md.
// Cada prueba falla en 01511c9 y pasa con la corrección.
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openDatabase } from '../server/database.mjs';
import { createApp } from '../server/app.mjs';
import * as domain from '../server/domain.mjs';
import * as v from '../server/validation.mjs';

// Lee el objeto FORM_RULES de public/app.js (el frontend no puede importar módulos del servidor).
// Se normalizan los finales de línea: en Windows, Git puede dejar el archivo con CRLF.
const appSource = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function formRules() {
  const start = appSource.indexOf('const FORM_RULES = ');
  const end = appSource.indexOf('// fin FORM_RULES');
  assert.ok(start >= 0 && end > start, 'public/app.js debe definir FORM_RULES');
  const text = appSource.slice(start + 'const FORM_RULES = '.length, end).trim().replace(/;$/, '');
  return new Function(`return ${text}`)();
}
// El navegador compila pattern con la bandera v y lo ancla a todo el valor.
const html = pattern => new RegExp(`^(?:${pattern})$`, 'v');
const accepts = fn => value => {
  try {
    fn(value);
    return true;
  } catch {
    return false;
  }
};

describe('QA-02 a QA-05: los formularios aplican las mismas reglas que el servidor', () => {
  it('QA-02 y QA-03: maxlength y max del HTML coinciden con los límites del servidor', () => {
    const r = formRules();
    assert.equal(r.price * 100, domain.LIMITS.price, 'precio y costo');
    assert.equal(r.opening * 100, domain.LIMITS.opening, 'fondo de caja');
    assert.equal(r.model, domain.LIMITS.model, 'modelo');
    assert.equal(r.contact, domain.LIMITS.contact, 'contacto');
    assert.equal(r.sizeLength, 4, 'talla: "40.5" es lo más largo que acepta el servidor');
    assert.ok(accepts(v.sizeValue)('40.5') && !accepts(v.sizeValue)('40.55'));
    for (const usage of [
      "field('Modelo', 'model', p.model, 'text', { maxLength: FORM_RULES.model",
      "field('Talla', 'size', p.size, 'text', {\n          maxLength: FORM_RULES.sizeLength",
      "field('Persona de contacto', 'contact', c.contact, 'text', {\n              optional: true,\n              maxLength: FORM_RULES.contact",
      "field('Costo unitario (S/)', 'cost', p.cost / 100, 'number', {\n          step: '.01',\n          max: FORM_RULES.price",
      "max: FORM_RULES.price,\n          step: '.01'",
      'max: FORM_RULES.opening',
      'max="${FORM_RULES.price}"',
    ])
      assert.ok(appSource.includes(usage), `public/app.js debe usar: ${usage.split('\n')[0]}`);
  });

  it('QA-04: cada pattern tiene title en español y acepta lo mismo que el servidor', () => {
    const r = formRules();
    const cases = {
      size: [v.sizeValue, ['15', '50', '40.5', '14.5', '50.5', '40.55', 'abc', '4', '-5', '1e1']],
      sku: [v.skuValue, ['NK-AF1.40_B', 'nk1', 'NK AF1', '-NK', 'NK/1', 'Ñ1', '<b>']],
      color: [v.colorValue, ['Blanco/Negro', 'Azul marino', 'Rojo-Vino', 'Rojo1', '🔥', '/Rojo', 'Ñandú']],
      customerDocument: [x => v.documentValue(x, 'customers'), ['12345678', '123456789', '20123456789', 'CE1234567', 'ce1234567', '1234567', 'ABCDEFGH', '30123456789', '1234567890123']],
      supplierDocument: [x => v.documentValue(x, 'suppliers'), ['20123456789', '10123456789', '30123456789', '12345678', '2012345678']],
      phone: [v.phoneValue, ['1234567', '+51 999 111 222', '(01) 234-5678', '123456', '1234567890123456', '99a111222', '+']],
      email: [v.emailValue, ['a@b.pe', 'nombre.apellido@correo.com', 'a@b', 'a b@c.pe', '@c.pe']],
    };
    for (const [key, [validator, samples]] of Object.entries(cases)) {
      const rule = r[key];
      assert.ok(rule?.pattern, `${key}: falta pattern`);
      assert.match(rule.title, /[a-záéíóúñ]{4,}/i, `${key}: falta title en español`);
      const re = html(rule.pattern);
      for (const sample of samples)
        assert.equal(re.test(sample), accepts(validator)(sample), `${key} "${sample}": navegador y servidor no coinciden`);
    }
    for (const usage of ['rule(FORM_RULES.size)', 'rule(FORM_RULES.sku)', 'rule(FORM_RULES.color)', 'rule(FORM_RULES.phone)', 'rule(FORM_RULES.email)'])
      assert.ok(appSource.includes(usage), `public/app.js debe usar ${usage}`);
    assert.ok(appSource.includes("supplier ? FORM_RULES.supplierDocument : FORM_RULES.customerDocument"));
  });

  it('QA-08: las zonas con desplazamiento se alcanzan con el teclado y tienen nombre', () => {
    // axe-core (WCAG 2.1 AA, regla scrollable-region-focusable) las marca cuando un texto largo obliga a desplazarse.
    const tags = appSource.match(/<div class="(table-wrap|cart-lines)"[^>]*>/g) || [];
    assert.equal(tags.length, 12, 'se esperan 11 tablas y el carrito');
    for (const tag of tags) {
      assert.match(tag, /tabindex="0"/, tag);
      assert.match(tag, /role="region"/, tag);
      assert.match(tag, /aria-label="[^"]{5,}"/, tag);
    }
    const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
    assert.match(css, /\.table-wrap:focus-visible/, 'el foco debe verse');
  });

  it('QA-05: una talla con formato inválido recibe el mensaje de talla, no el de longitud', () => {
    for (const size of ['40.555', '123456', 'abcdefghijk'])
      assert.throws(() => v.sizeValue(size), /entre 15 y 50/, size);
  });
});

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

  it('QA-06: el mensaje de duplicado dice si es un SKU de producto o un correo de usuario', async () => {
    const admin = await login();
    const sku = await request('/products', { cookie: admin, body: product({ sku: 'NK-AF1-40-W' }) });
    assert.equal(sku.status, 409);
    assert.match(sku.body.error, /producto/i);
    assert.match(sku.body.error, /NK-AF1-40-W/);
    assert.doesNotMatch(sku.body.error, /correo/i);
    const user = { name: 'Duplicado', email: 'ADMIN@paso.pe', password: 'Prueba123', role: 'seller', active: 1 };
    const created = await request('/users', { cookie: admin, body: user });
    assert.equal(created.status, 409);
    assert.match(created.body.error, /usuario/i);
    assert.match(created.body.error, /admin@paso\.pe/);
    assert.doesNotMatch(created.body.error, /SKU/);
    const edited = await request('/users/2', { cookie: admin, method: 'PUT', body: { ...user, name: 'Lucía Torres' } });
    assert.equal(edited.status, 409);
    assert.match(edited.body.error, /usuario/i);
  });

  it('QA-07: Reportes dice que el inventario se valoriza al costo promedio', () => {
    const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
    assert.ok(!source.includes('último costo'));
    assert.ok(source.includes('valorizado al costo promedio'));
  });

  it('A5-b: se puede editar un administrador inactivo sin chocar con la regla del último administrador', async () => {
    const admin = await login();
    const second = await request('/users', {
      cookie: admin,
      body: { name: 'Admin Dos', email: 'admin2@paso.pe', password: 'Admin2345', role: 'admin', active: 1 },
    });
    const admin2 = await login('admin2@paso.pe', 'Admin2345');
    const first = { name: 'César Administrador', email: 'admin@paso.pe' };
    const put = (cookie, id, body) => request(`/users/${id}`, { cookie, method: 'PUT', body });
    assert.equal((await put(admin2, 1, { ...first, role: 'admin', active: 0 })).status, 200);
    const rename = await put(admin2, 1, { ...first, name: 'César Admin', role: 'admin', active: 0 });
    assert.equal(rename.status, 200, JSON.stringify(rename.body));
    const demote = await put(admin2, 1, { ...first, role: 'seller', active: 0 });
    assert.equal(demote.status, 200, JSON.stringify(demote.body));
    // La protección sigue: el único administrador activo no puede desactivarse ni dejar de ser admin.
    assert.equal((await put(admin2, second.body.id, { name: 'Admin Dos', email: 'admin2@paso.pe', role: 'admin', active: 0 })).status, 400);
    assert.equal(db.prepare("SELECT count(*) AS n FROM users WHERE role='admin' AND active=1").get().n, 1);
  });
});
