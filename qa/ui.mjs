// QA · Pruebas de interfaz con Playwright (capa b de la matriz, E2E por rol, XSS, CSV, accesibilidad,
// teclado, navegadores y vista de celular). No usa dependencias del proyecto: Playwright se instala aparte.
//
// Preparación (una vez, fuera del repositorio):
//   npm i --prefix <carpeta> playwright@1.48.2 @axe-core/playwright@4.10.1
//   npx --prefix <carpeta> playwright install chromium firefox webkit
// Ejecución:
//   PW_DIR=<carpeta>/node_modules node qa/ui.mjs
// Usa una base temporal en la carpeta temporal del sistema. Resultados: qa/resultados/ui.json; capturas en evidencias/.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_ACCOUNTS } from '../server/database.mjs';

if (!process.env.PW_DIR) throw new Error('Define PW_DIR con la carpeta node_modules donde instalaste Playwright.');
const require = createRequire(join(process.env.PW_DIR, 'noop.js'));
const { chromium, firefox, webkit } = require('playwright');
const AxeBuilder = require('@axe-core/playwright').default;

const root = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.QA_PORT || 3199);
const BASE = `http://127.0.0.1:${PORT}`;
const DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const evid = join(root, 'evidencias');
const out = { fields: [], e2e: [], xss: [], csv: [], axe: [], keyboard: [], browsers: [], mobile: [], labels: [], consoleErrors: [] };
const acc = role => DEMO_ACCOUNTS.find(a => a.role === role);
const shot = async (page, name) => {
  const file = `${DATE}_qa_${name}.png`;
  await page.screenshot({ path: join(evid, file), fullPage: false });
  return `evidencias/${file}`;
};

// ---------- servidor con base temporal ----------
const dir = mkdtempSync(join(tmpdir(), 'paso-qa-ui-'));
const server = spawn(process.execPath, ['server/server.mjs'], {
  cwd: root,
  env: { ...process.env, DB_PATH: join(dir, 'erp.sqlite'), PORT: String(PORT), HOST: '127.0.0.1' },
  stdio: 'ignore',
});
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(`${BASE}/api/health`)).ok) break;
  } catch {}
  await new Promise(r => setTimeout(r, 250));
}

// ---------- API auxiliar para preparar datos ----------
const cookies = {};
async function api(path, body, role = 'admin', method) {
  if (!cookies[role]) {
    const r = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: acc(role).email, password: acc(role).password }) });
    cookies[role] = r.headers.get('set-cookie').split(';')[0];
  }
  const r = await fetch(`${BASE}/api${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { Cookie: cookies[role], ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}

// ---------- ayudantes de interfaz ----------
async function login(page, role) {
  page.setDefaultTimeout(8000);
  await page.goto(BASE);
  await page.fill('#login-form [name=email]', acc(role).email);
  await page.fill('#login-form [name=password]', acc(role).password);
  await page.click('#login-form button[type=submit]');
  await page.waitForSelector('#page-view', { timeout: 10000 });
}
async function go(page, route) {
  await page.evaluate(r => (location.hash = `/${r}`), route);
  await page.waitForTimeout(400);
}
async function openAction(page, action) {
  await page.locator(`[data-action="${action}"]`).first().click();
  await page.waitForSelector('#modal[open]');
}
async function setField(page, name, value) {
  const loc = page.locator(`#modal [name="${name}"]`).first();
  if ((await loc.evaluate(e => e.tagName)) === 'SELECT') {
    if (value === ':first') {
      const v = await loc.evaluate(e => [...e.options].find(o => o.value)?.value);
      await loc.selectOption(v);
    } else await loc.selectOption(String(value));
  } else {
    await loc.fill('');
    await loc.pressSequentially(String(value)); // como un usuario: activa maxlength, min, step y type
  }
}
async function submitModal(page, formSelector = '#modal form') {
  const form = page.locator(formSelector).first();
  const validity = await form.evaluate(f => {
    const bad = [...f.elements].find(e => e.willValidate && !e.checkValidity());
    return { valid: f.checkValidity(), field: bad?.name || '', message: bad?.validationMessage || '', typed: bad ? bad.value : '' };
  });
  const respPromise = page.waitForResponse(r => r.url().includes('/api/') && r.request().method() !== 'GET', { timeout: 2500 }).catch(() => null);
  await page.locator('#modal button[type=submit]').last().click();
  const resp = validity.valid ? await respPromise : null;
  await page.waitForTimeout(500);
  const open = await page.locator('#modal[open]').count();
  const error = open ? ((await page.locator('#modal .form-error').first().textContent().catch(() => '')) || '').trim() : '';
  const toast = ((await page.locator('#toast').textContent().catch(() => '')) || '').trim();
  return { ...validity, status: resp?.status() ?? null, open: !!open, error, toast };
}
async function closeModal(page) {
  if (await page.locator('#modal[open]').count()) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
}
async function unlabeled(page, where) {
  const list = await page.evaluate(() =>
    [...document.querySelectorAll('#modal input, #modal select, #modal textarea, #page-view input, #page-view select')]
      .filter(e => e.type !== 'hidden')
      .filter(e => !e.labels?.length && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby'))
      .map(e => e.name || e.id || e.outerHTML.slice(0, 60)),
  );
  if (list.length) out.labels.push({ where, inputs: list });
}

// ---------- capa b: matriz de campos en la interfaz ----------
// where: 'nav' = la regla se puede expresar en HTML y el navegador debería bloquear;
//        'srv' = solo el servidor puede decidirla; 'ok' = valor válido.
const uniq = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const productBase = () => ({ sku: `UI-${uniq()}`, brand: 'QA UI', model: `Modelo ${uniq()}`, category: 'Running', size: '40', color: 'Negro', cost: '100', price: '150', min_stock: '1', initial_stock: '0' });
const fieldCases = [
  // [formulario, rol, ruta, acción, base, campo, entrada, where]
  ['Productos', 'admin', 'products', 'new-product', productBase, null, 'válido', 'ok'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'size', '14.5', 'srv'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'size', '50.5', 'srv'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'size', 'abc', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'size', '40.555', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'sku', 'NK AF1', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'color', 'Rojo1', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'model', 'm'.repeat(101), 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'cost', '-1', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'price', '99', 'srv'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'price', '0.001', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'price', '20000.01', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'min_stock', '0.5', 'nav'],
  ['Productos', 'admin', 'products', 'new-product', productBase, 'initial_stock', '100001', 'nav'],
  ['Ajuste de inventario', 'warehouse', 'inventory', 'adjust-stock', () => ({ product_id: ':first', quantity: '1', reason: 'Conteo físico' }), null, 'válido', 'ok'],
  ['Ajuste de inventario', 'warehouse', 'inventory', 'adjust-stock', () => ({ product_id: ':first', quantity: '1', reason: 'Conteo físico' }), 'quantity', '201', 'srv'],
  ['Ajuste de inventario', 'warehouse', 'inventory', 'adjust-stock', () => ({ product_id: ':first', quantity: '1', reason: 'Conteo físico' }), 'quantity', '0', 'srv'],
  ['Ajuste de inventario', 'warehouse', 'inventory', 'adjust-stock', () => ({ product_id: ':first', quantity: '1', reason: 'Conteo físico' }), 'quantity', '1.5', 'nav'],
  ['Ajuste de inventario', 'warehouse', 'inventory', 'adjust-stock', () => ({ product_id: ':first', quantity: '1', reason: 'Conteo físico' }), 'reason', 'abcd', 'srv'],
  ['Clientes', 'seller', 'customers', 'new-customer', () => ({ name: `Cliente ${uniq()}` }), null, 'válido', 'ok'],
  ['Clientes', 'seller', 'customers', 'new-customer', () => ({ name: `Cliente ${uniq()}` }), 'name', '12345', 'srv'],
  ['Clientes', 'seller', 'customers', 'new-customer', () => ({ name: `Cliente ${uniq()}` }), 'document', '1234567', 'nav'],
  ['Clientes', 'seller', 'customers', 'new-customer', () => ({ name: `Cliente ${uniq()}` }), 'phone', '123456', 'nav'],
  ['Clientes', 'seller', 'customers', 'new-customer', () => ({ name: `Cliente ${uniq()}` }), 'email', 'a@b', 'nav'],
  ['Proveedores', 'admin', 'suppliers', 'new-supplier', () => ({ name: `Proveedor ${uniq()}` }), 'document', '12345678', 'nav'],
  ['Proveedores', 'admin', 'suppliers', 'new-supplier', () => ({ name: `Proveedor ${uniq()}` }), 'contact', 'c'.repeat(101), 'nav'],
  ['Usuarios', 'admin', 'users', 'new-user', () => ({ name: 'Usuario UI', email: `ui${uniq().toLowerCase()}@paso.pe`, password: 'Prueba123' }), null, 'válido', 'ok'],
  ['Usuarios', 'admin', 'users', 'new-user', () => ({ name: 'Usuario UI', email: `ui${uniq().toLowerCase()}@paso.pe`, password: 'Prueba123' }), 'password', '12345678', 'srv'],
  ['Usuarios', 'admin', 'users', 'new-user', () => ({ name: 'Usuario UI', email: `ui${uniq().toLowerCase()}@paso.pe`, password: 'Prueba123' }), 'password', 'abc1', 'nav'],
  ['Usuarios', 'admin', 'users', 'new-user', () => ({ name: 'Usuario UI', email: 'admin@paso.pe', password: 'Prueba123' }), 'email', 'admin@paso.pe (duplicado)', 'srv'],
  ['Movimiento de caja', 'seller', 'cash', 'cash-move', () => ({ type: 'income', amount: '10', reason: 'Aporte de fondo' }), null, 'válido', 'ok'],
  ['Movimiento de caja', 'seller', 'cash', 'cash-move', () => ({ type: 'income', amount: '10', reason: 'Aporte de fondo' }), 'amount', '2000.01', 'srv'],
  ['Movimiento de caja', 'seller', 'cash', 'cash-move', () => ({ type: 'income', amount: '10', reason: 'Aporte de fondo' }), 'amount', '0', 'nav'],
  ['Movimiento de caja', 'seller', 'cash', 'cash-move', () => ({ type: 'income', amount: '10', reason: 'Aporte de fondo' }), 'amount', '0.001', 'nav'],
  ['Movimiento de caja', 'seller', 'cash', 'cash-move', () => ({ type: 'income', amount: '10', reason: 'Aporte de fondo' }), 'reason', 'abcd', 'srv'],
  ['Cierre de caja', 'seller', 'cash', 'cash-close', () => ({ counted_amount: '0.01' }), 'note', '(vacía, con diferencia)', 'srv'],
  ['Cierre de caja', 'seller', 'cash', 'cash-close', () => ({ counted_amount: '0.01', note: 'abcd' }), 'note', 'abcd', 'srv'],
  ['Cierre de caja', 'seller', 'cash', 'cash-close', () => ({ counted_amount: '0.01', note: 'Faltante de prueba' }), null, 'válido con nota', 'ok'],
  ['Apertura de caja', 'seller', 'cash', 'cash-open', () => ({ opening_amount: '100' }), 'opening_amount', '10000.01', 'nav'],
  ['Apertura de caja', 'seller', 'cash', 'cash-open', () => ({ opening_amount: '100' }), 'opening_amount', '-1', 'nav'],
  ['Apertura de caja', 'seller', 'cash', 'cash-open', () => ({ opening_amount: '100' }), null, 'válido', 'ok'],
];

async function runFieldCases(browser) {
  const ctx = await browser.newContext();
  const pages = {};
  for (const [form, role, route, action, base, field, input, where] of fieldCases) {
    if (!pages[role]) {
      pages[role] = await ctx.newPage();
      pages[role].on('pageerror', e => out.consoleErrors.push({ role, error: e.message }));
      // Cada rol necesita su propio contexto para tener su propia cookie.
    }
    const page = pages[role];
    if (!page.url().startsWith(BASE) || !(await page.locator('#page-view').count())) {
      const c = await browser.newContext();
      const p = await c.newPage();
      pages[role] = p;
      await login(p, role);
    }
    const p = pages[role];
    await go(p, route);
    await openAction(p, action);
    await unlabeled(p, `${form} (${action})`);
    const values = base();
    if (field && !input.startsWith('(')) values[field] = input.replace(/ \(duplicado\)$/, '');
    for (const [k, v] of Object.entries(values)) await setField(p, k, v);
    // Si maxlength no deja escribir todo el texto, el navegador ya bloqueó la entrada inválida: lo que queda
    // es un valor recortado (ej. "40.555" → "40.5") que el servidor puede aceptar. Cuenta como bloqueo.
    let truncated = null;
    if (field && !input.startsWith('(')) {
      const typed = await p.locator(`#modal [name="${field}"]`).first().evaluate(e => ({ value: e.value, max: e.maxLength }));
      if (typed.max > 0 && typed.value.length < values[field].length) truncated = typed;
    }
    const r = await submitModal(p);
    if (truncated) r.message = `maxlength ${truncated.max}: el navegador recorta la entrada a "${truncated.value.length > 20 ? `${truncated.value.slice(0, 20)}…` : truncated.value}"`;
    const blocked = !r.valid || !!truncated;
    const rejected = blocked || !!r.error || (r.status && r.status >= 400);
    // Tras cerrar la caja se abre a propósito un modal con el resultado; basta con que el servidor acepte.
    const resultModal = action === 'cash-close' && r.open && /Cierre de caja registrado/.test(await p.locator('#modal[open]').innerText());
    let estado;
    if (truncated) estado = 'OK';
    else if (where === 'ok') estado = !rejected && (!r.open || resultModal) ? 'OK' : 'DEFECTO';
    else if (!rejected) estado = 'DEFECTO';
    else if (where === 'nav' && !blocked) estado = 'DIFERENCIA';
    else estado = 'OK';
    const rec = { form, role, field: field || '(todos)', input, where, blocked, browserMessage: r.message, status: r.status, serverMessage: r.error || (r.status >= 400 ? r.toast : ''), estado };
    if (estado !== 'OK') rec.evidence = await shot(p, `${form}_${field || 'valido'}_${input}`.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 60));
    out.fields.push(rec);
    await closeModal(p);
  }
  // Compras: costo por defecto y costo sobre el tope (QA-01)
  const p = pages.admin || (await (async () => { const c = await browser.newContext(); const x = await c.newPage(); await login(x, 'admin'); return x; })());
  // Al elegir la variante, el costo se autocompleta con el del producto: el 0 inicial no llega a enviarse.
  for (const [input, where] of [['(costo autocompletado)', 'ok'], ['20000.01', 'srv']]) {
    await go(p, 'purchases');
    await openAction(p, 'new-purchase');
    await setField(p, 'supplier_id', ':first');
    await setField(p, 'product_id', ':first');
    if (!input.startsWith('(')) await setField(p, 'unit_cost', input);
    const r = await submitModal(p);
    const rejected = !r.valid || !!r.error;
    const good = where === 'ok' ? !rejected : rejected;
    const rec = { form: 'Compras', role: 'admin', field: 'unit_cost', input, where, blocked: !r.valid, browserMessage: r.message, status: r.status, serverMessage: r.error, estado: good ? 'OK' : 'DEFECTO' };
    out.fields.push(rec);
    await closeModal(p);
    if (!good) {
      await go(p, 'purchases');
      rec.evidence = await shot(p, 'compra_costo_sobre_tope');
    }
  }
  // Reportes: desde > hasta
  await go(p, 'reports');
  await p.fill('form[data-form="report-range"] [name=from]', '2026-11-05');
  await p.fill('form[data-form="report-range"] [name=to]', '2026-11-01');
  await p.click('form[data-form="report-range"] button[type=submit]');
  await p.waitForTimeout(600);
  const toast = ((await p.locator('#toast').textContent()) || '').trim();
  out.fields.push({ form: 'Filtro de reportes', role: 'admin', field: 'from / to', input: 'desde 05/11 > hasta 01/11', where: 'srv', blocked: false, serverMessage: toast, estado: /anterior|fecha/i.test(toast) ? 'OK' : 'DEFECTO' });
  await ctx.close();
}

// ---------- E2E por rol ----------
async function e2e(browser) {
  const step = (role, name, ok, detail = '') => out.e2e.push({ role, name, ok, detail });
  // Vendedor: venta en efectivo, constancia, movimiento y cierre
  {
    const c = await browser.newContext({ acceptDownloads: true });
    const p = await c.newPage();
    p.on('pageerror', e => out.consoleErrors.push({ role: 'seller', error: e.message }));
    await login(p, 'seller');
    const nav = await p.locator('nav, .sidebar').first().innerText().catch(() => '');
    step('seller', 'el menú no muestra Reportes, Usuarios ni Proveedores', !/Reportes|Usuarios|Proveedores/.test(nav), nav.replace(/\s+/g, ' ').slice(0, 160));
    await go(p, 'reports');
    step('seller', 'entrar a #/reports por URL no muestra reportes', !(await p.locator('form[data-form="report-range"]').count()));
    await go(p, 'cash');
    if (!(await api('/bootstrap', null, 'seller')).body.cash?.current) {
      await openAction(p, 'cash-open');
      await setField(p, 'opening_amount', '100');
      await submitModal(p);
    }
    await go(p, 'sales');
    await openAction(p, 'new-sale');
    await p.locator('#modal [data-action="add-cart"]').first().click();
    await p.locator('#modal [name=payment_method]').selectOption('cash');
    await p.locator('#modal button[type=submit]').last().click();
    await p.waitForTimeout(800);
    const receipt = (await p.locator('#modal[open]').innerText().catch(() => '')) || '';
    step('seller', 'confirmar venta muestra la constancia sin valor tributario', /sin valor (de comprobante )?tributario/i.test(receipt) && /V-\d{4}/.test(receipt), receipt.replace(/\s+/g, ' ').slice(0, 120));
    await closeModal(p);
    await go(p, 'cash');
    await openAction(p, 'cash-move');
    await setField(p, 'type', 'income');
    await setField(p, 'amount', '15');
    await setField(p, 'reason', 'Sencillo para vuelto');
    step('seller', 'registrar ingreso de caja', !(await submitModal(p)).open);
    const expected = (await api('/bootstrap', null, 'seller')).body.cash.current.expected;
    await openAction(p, 'cash-close');
    await setField(p, 'counted_amount', (expected / 100).toFixed(2));
    const close = await submitModal(p);
    const after = close.open ? (await p.locator('#modal[open]').innerText()).replace(/\s+/g, ' ').slice(0, 160) : '';
    step('seller', 'cerrar caja cuadrada sin nota', !close.error && (await api('/bootstrap', null, 'admin')).body.cash?.current == null, close.error || `modal tras cerrar: ${after}`);
    await closeModal(p);
    await p.locator('[data-action="logout"]').first().click();
    await p.waitForSelector('#login-form');
    await p.goBack().catch(() => {});
    await p.waitForTimeout(400);
    step('seller', 'tras cerrar sesión, volver atrás no muestra datos', !(await p.locator('#page-view').count()));
    await c.close();
  }
  // Almacén: recibir compra y ajustar
  {
    const pur = await api('/purchases', { supplier_id: 1, items: [{ product_id: 2, quantity: 2, unit_cost: 80 }] });
    const c = await browser.newContext();
    const p = await c.newPage();
    p.on('pageerror', e => out.consoleErrors.push({ role: 'warehouse', error: e.message }));
    await login(p, 'warehouse');
    await go(p, 'purchases');
    await p.locator(`[data-action="receive-purchase"][data-id="${pur.body.id}"]`).click();
    await p.waitForSelector('#modal[open]');
    const r = await submitModal(p);
    step('warehouse', 'recibir compra desde la interfaz', !r.open, r.error);
    const after = (await api(`/purchases/${pur.body.id}`, null, 'warehouse')).body.status;
    step('warehouse', 'la compra queda recibida', after === 'received', after);
    step('warehouse', 'almacén no ve importes de compra', !(await p.locator('#page-view').innerText()).includes('Importe'));
    await c.close();
  }
  // Administrador: recorre todas las vistas, anula una venta y exporta CSV
  {
    const c = await browser.newContext({ acceptDownloads: true });
    const p = await c.newPage();
    p.on('pageerror', e => out.consoleErrors.push({ role: 'admin', error: e.message }));
    await login(p, 'admin');
    for (const route of ['dashboard', 'products', 'inventory', 'sales', 'customers', 'suppliers', 'purchases', 'cash', 'reports', 'users', 'help']) {
      await go(p, route);
      step('admin', `vista ${route} carga`, (await p.locator('#page-view').innerText()).length > 20);
    }
    if (!(await api('/bootstrap').then(r => r.body.cash?.current))) await api('/cash/open', { opening_amount: 100 });
    const sale = await api('/sales', { items: [{ product_id: 1, quantity: 1 }], payment_method: 'cash', request_id: `ui-${uniq()}` });
    await p.reload(); // la venta se creó por la API: la página debe volver a pedir los datos
    await p.waitForSelector('#page-view');
    await go(p, 'sales');
    await p.locator(`[data-action="receipt"][data-id="${sale.body.id}"]`).first().click();
    await p.waitForSelector('#modal[open]');
    await p.locator('#modal [data-action="void-sale"]').click();
    await p.waitForSelector('#modal [name=reason]');
    await setField(p, 'reason', 'abcd');
    const short = await submitModal(p);
    step('admin', 'anular con motivo de 4 letras muestra el mensaje del servidor', /5 letras/.test(short.error), short.error);
    await setField(p, 'reason', 'Error de registro');
    const ok = await submitModal(p);
    step('admin', 'anular venta con motivo válido', !ok.open, ok.error);
    await c.close();
  }
}

// ---------- XSS ----------
async function xss(browser) {
  const marker = n => `<img src=x onerror="window.__xss=${n}">`;
  await api('/customers', { name: `Cliente ${marker(1)}` }, 'seller');
  await api('/suppliers', { name: `Proveedor ${marker(2)}`, contact: marker(3) });
  await api('/products', { sku: `XSS-${uniq()}`, brand: `Marca ${marker(4)}`, model: `Modelo ${marker(5)}`, category: 'Running', size: '41', color: 'Negro', cost: 1, price: 2, min_stock: 0, initial_stock: 3 });
  if (!(await api('/bootstrap').then(r => r.body.cash?.current))) await api('/cash/open', { opening_amount: 100 });
  await api('/cash/movements', { type: 'income', amount: 1, reason: `Motivo ${marker(6)}` });
  await api('/inventory/adjustments', { product_id: 1, quantity: 1, reason: `Ajuste ${marker(7)}` });
  await api('/users', { name: `Usuario ${marker(8)}`, email: `xss${uniq().toLowerCase()}@paso.pe`, password: 'Prueba123', role: 'seller', active: 1 });
  const c = await browser.newContext();
  const p = await c.newPage();
  await login(p, 'admin');
  for (const route of ['dashboard', 'products', 'inventory', 'customers', 'suppliers', 'cash', 'reports', 'users']) {
    await go(p, route);
    await p.waitForTimeout(300);
    const fired = await p.evaluate(() => window.__xss);
    const injected = await p.locator('#page-view img[src="x"]').count();
    out.xss.push({ route, ejecutado: fired ?? null, imgInyectadas: injected, ok: !fired && !injected });
  }
  await go(p, 'sales');
  await openAction(p, 'new-sale');
  out.xss.push({ route: 'nueva venta (selector de cliente y catálogo)', ejecutado: (await p.evaluate(() => window.__xss)) ?? null, imgInyectadas: await p.locator('#modal img[src="x"]').count(), ok: !(await p.evaluate(() => window.__xss)) });
  await c.close();
}

// ---------- CSV ----------
async function csv(browser) {
  const cust = await api('/customers', { name: '=HYPERLINK("http://example.com","clic")' }, 'seller');
  if (!(await api('/bootstrap').then(r => r.body.cash?.current))) await api('/cash/open', { opening_amount: 100 });
  await api('/sales', { customer_id: cust.body.id, items: [{ product_id: 2, quantity: 1 }], payment_method: 'card', request_id: `csv-${uniq()}` }, 'seller');
  await api('/cash/movements', { type: 'income', amount: 1, reason: '+cmd|calc!A1 prueba' });
  const c = await browser.newContext({ acceptDownloads: true });
  const p = await c.newPage();
  await login(p, 'admin');
  await go(p, 'reports');
  for (const action of ['export-sales', 'export-report']) {
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 5000 }).catch(() => null), p.locator(`[data-action="${action}"]`).first().click()]);
    if (!dl) {
      out.csv.push({ action, ok: false, detail: 'no se descargó archivo' });
      continue;
    }
    const text = readFileSync(await dl.path(), 'utf8');
    const dangerous = text.split(/\r?\n/).flatMap(l => l.split(/(?<="),(?=")|,(?=")|(?<="),/)).map(x => x.replace(/^"|"$/g, '')).filter(x => /^[=+\-@]/.test(x) && !/^-?\d/.test(x));
    out.csv.push({ action, file: dl.suggestedFilename(), bytes: text.length, celdasPeligrosas: dangerous.slice(0, 5), contieneHyperlinkProtegido: text.includes(`"'=HYPERLINK`), ok: dangerous.length === 0 });
  }
  await c.close();
}

// ---------- Accesibilidad ----------
async function accessibility(browser) {
  const c = await browser.newContext();
  const p = await c.newPage();
  await p.goto(BASE);
  await p.waitForSelector('#login-form');
  const audit = async where => {
    const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    out.axe.push({ where, violations: r.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, ejemplo: v.nodes[0]?.target?.join(' ') })) });
  };
  await audit('login');
  // Teclado: iniciar sesión solo con Tab, escritura y Enter
  await p.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => {});
  const order = [];
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press('Tab');
    order.push(await p.evaluate(() => document.activeElement?.name || document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent?.trim().slice(0, 30)));
  }
  await p.focus('#login-form [name=email]');
  await p.keyboard.type(acc('admin').email);
  await p.keyboard.press('Tab');
  await p.keyboard.type(acc('admin').password);
  await p.keyboard.press('Enter');
  const logged = await p.waitForSelector('#page-view', { timeout: 5000 }).then(() => true).catch(() => false);
  out.keyboard.push({ caso: 'login solo con teclado', ok: logged, ordenTab: order });
  // Abrir y cerrar un modal con teclado; foco visible
  await go(p, 'products');
  await p.locator('[data-action="new-product"]').first().focus();
  await p.keyboard.press('Enter');
  const opened = await p.waitForSelector('#modal[open]', { timeout: 3000 }).then(() => true).catch(() => false);
  const focusInModal = await p.evaluate(() => !!document.activeElement?.closest('#modal'));
  await audit('modal nuevo producto');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(200);
  const closed = !(await p.locator('#modal[open]').count());
  const focusVisible = await p.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return 'foco en body';
    const s = getComputedStyle(el);
    return s.outlineStyle !== 'none' || s.boxShadow !== 'none' ? 'visible' : 'sin indicador';
  });
  out.keyboard.push({ caso: 'abrir modal con Enter, foco dentro y cerrar con Escape', ok: opened && focusInModal && closed, opened, focusInModal, closed, focoTrasCerrar: focusVisible });
  for (const route of ['dashboard', 'products', 'inventory', 'sales', 'customers', 'suppliers', 'purchases', 'cash', 'reports', 'users', 'help']) {
    await go(p, route);
    await audit(route);
    await unlabeled(p, `vista ${route}`);
  }
  await go(p, 'sales');
  await openAction(p, 'new-sale');
  await audit('modal nueva venta');
  await unlabeled(p, 'modal nueva venta');
  await c.close();
}

// ---------- Navegadores y celular ----------
async function compat() {
  for (const [name, type] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
    let b;
    try {
      b = await type.launch();
    } catch (e) {
      out.browsers.push({ browser: name, ok: false, detail: `no se pudo iniciar: ${e.message.split('\n')[0]}` });
      continue;
    }
    const errors = [];
    const c = await b.newContext();
    const p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message));
    try {
      await login(p, 'seller');
      for (const r of ['dashboard', 'products', 'inventory', 'sales', 'customers', 'cash', 'help']) await go(p, r);
      if (!(await api('/bootstrap', null, 'seller')).body.cash?.current) await api('/cash/open', { opening_amount: 100 }, 'seller');
      await go(p, 'sales');
      await openAction(p, 'new-sale');
      await p.locator('#modal [data-action="add-cart"]').first().click();
      await p.locator('#modal button[type=submit]').last().click();
      await p.waitForTimeout(800);
      const receipt = /sin valor (de comprobante )?tributario/i.test(await p.locator('#modal[open]').innerText().catch(() => ''));
      out.browsers.push({ browser: name, version: b.version(), ok: receipt && !errors.length, ventaConConstancia: receipt, errores: errors });
    } catch (e) {
      out.browsers.push({ browser: name, ok: false, detail: e.message.split('\n')[0], errores: errors });
      await shot(p, `navegador_${name}`).catch(() => {});
    }
    await b.close();
  }
  const b = await chromium.launch();
  for (const role of ['admin', 'seller', 'warehouse']) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await c.newPage();
    await login(p, role);
    const routes = { admin: ['dashboard', 'products', 'inventory', 'sales', 'customers', 'suppliers', 'purchases', 'cash', 'reports', 'users', 'help'], seller: ['dashboard', 'sales', 'customers', 'cash'], warehouse: ['inventory', 'purchases'] }[role];
    for (const r of routes) {
      await go(p, r);
      const m = await p.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth }));
      const rec = { role, route: r, ...m, ok: m.scroll <= m.width + 1 };
      if (!rec.ok) rec.evidence = await shot(p, `movil_${role}_${r}_desborde`);
      out.mobile.push(rec);
    }
    // Menú en celular
    const menu = p.locator('[data-action="menu"][aria-label="Abrir menú"]').first();
    const visible = (await menu.count()) > 0 && (await menu.isVisible());
    if (visible) await menu.click();
    await p.waitForTimeout(300);
    const closeVisible = await p.locator('[data-action="menu"][aria-label="Cerrar menú"]').first().isVisible().catch(() => false);
    const rec = { role, route: 'abrir el menú en celular', ok: visible && closeVisible, botonVisible: visible, menuAbierto: closeVisible };
    if (!rec.ok) rec.evidence = await shot(p, `movil_${role}_menu`);
    out.mobile.push(rec);
    await c.close();
  }
  await b.close();
}

try {
  mkdirSync(evid, { recursive: true });
  const browser = await chromium.launch();
  await runFieldCases(browser);
  await e2e(browser);
  await xss(browser);
  await csv(browser);
  await accessibility(browser);
  await browser.close();
  await compat();
} catch (e) {
  out.fatal = e.stack;
  console.error(e);
} finally {
  mkdirSync(join(root, 'qa', 'resultados'), { recursive: true });
  writeFileSync(join(root, 'qa', 'resultados', 'ui.json'), JSON.stringify(out, null, 2));
  if (server.exitCode === null)
    await new Promise(resolve => {
      server.once('exit', resolve);
      server.kill();
      setTimeout(resolve, 5000);
    });
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (e) {
    console.warn(`No se pudo borrar ${dir}: ${e.code}`);
  }
  const count = a => `${a.filter(x => x.ok !== false && x.estado !== 'DEFECTO' && x.estado !== 'DIFERENCIA').length}/${a.length}`;
  console.log('campos', count(out.fields), '| e2e', count(out.e2e), '| xss', count(out.xss), '| csv', count(out.csv), '| teclado', count(out.keyboard), '| navegadores', count(out.browsers), '| móvil', count(out.mobile), '| axe', out.axe.reduce((s, a) => s + a.violations.length, 0), 'reglas violadas', '| sin etiqueta', out.labels.length, '| errores JS', out.consoleErrors.length);
}
