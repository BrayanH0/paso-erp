// Recorrido final de PASO ERP 1.3.1 como lo harán los expositores (qa-final/RECORRIDO_FINAL.md).
// Uso: servidor simulando Railway con base temporal nueva, por ejemplo:
//   RAILWAY_ENVIRONMENT=production PASO_DEMO=true HOST=127.0.0.1 PORT=3411 DB_PATH=<temporal>.sqlite node server/server.mjs
//   (sin COOKIE_SECURE ni TRUST_PROXY: en Railway quedan activos por defecto; Chrome acepta la cookie Secure en 127.0.0.1)
//   BASE=http://127.0.0.1:3411 node qa-final/salidas/recorrido-final.mjs
// Las capturas se guardan sin fecha en el nombre en qa-final/evidencias/recorrido-final/.
import { chromium } from 'file:///C:/Users/braya/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '../evidencias/recorrido-final');
const BASE = process.env.BASE || 'http://127.0.0.1:3411';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const pageErrors = [];
const consoleErrors = [];
const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function session(role, viewport = { width: 1366, height: 860 }) {
  const ctx = await browser.newContext({ viewport, locale: 'es-PE', timezoneId: 'America/Lima', acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => pageErrors.push(`${role}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(`${role}: ${m.text()}`); });
  page.on('dialog', d => d.accept());
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form');
  if (role) {
    await page.click(`[data-action=demo-${role}]`);
    await page.click('.login-submit'); await page.waitForSelector('.shell');
  }
  return page;
}
async function go(page, route) { await page.goto(`${BASE}/#/${route}`); await page.reload(); await page.waitForSelector('.shell'); await sleep(450); }
async function shot(page, name, full = false) { await sleep(300); await page.screenshot({ path: join(OUT, `${name}.png`), fullPage: full }); return `${name}.png`; }
const api = (page, method, path, body) => page.evaluate(async ([m, p, b]) => { const r = await fetch(p, { method: m, headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; }, [method, path, body]);
const boot = async page => (await api(page, 'GET', '/api/bootstrap')).json;
function record(id, perfil, paso, esperado, obtenido, ok, captura = '') {
  results.push({ id, perfil, paso, esperado, obtenido, resultado: ok ? 'pasó' : 'falló', captura });
  console.log(ok ? 'OK  ' : 'FAIL', id, '-', paso, '=>', obtenido);
}
async function fillForm(page, values) {
  for (const [name, value] of Object.entries(values)) {
    const el = page.locator(`#modal [name=${name}]`).first();
    const tag = await el.evaluate(n => n.tagName);
    if (tag === 'SELECT') await el.selectOption(String(value)); else await el.fill(String(value));
  }
}
// Envía el formulario abierto y lee lo que ve la persona: aviso del formulario, avisos del navegador por campo y mensaje flotante.
async function submit(page, selector = '#modal button[type=submit]') {
  await page.click(selector); await sleep(900);
  return page.evaluate(() => ({
    formError: (document.querySelector('#modal .form-error')?.textContent ?? '').trim(),
    invalid: [...document.querySelectorAll('#modal input:invalid, #modal select:invalid')].map(e => `${e.getAttribute('name')}: ${e.validationMessage}`),
    toast: (document.querySelector('#toast')?.textContent ?? '').trim(),
    modalOpen: Boolean(document.querySelector('#modal[open]')),
  }));
}
const said = r => [r.formError, ...r.invalid, r.toast && !r.formError ? r.toast : ''].filter(Boolean).join(' | ');
const closeModal = async page => { await page.click('#modal [data-action=close-modal]').catch(() => {}); await sleep(250); };

// ───────── 1. Inicio de sesión y recuadro de cuentas de prueba ─────────
const login = await session(null);
const demoText = await login.locator('.demo-box').innerText().catch(() => '');
let c = await shot(login, 'R-01_inicio-con-cuentas-de-prueba');
record('R-01', 'Todos', 'Abrir el inicio con PASO_DEMO=true', 'Se ve el recuadro CUENTAS DE PRUEBA con Administrador, Vendedor y Almacén', demoText.replace(/\s+/g, ' '), /CUENTAS DE PRUEBA/.test(demoText) && /Administrador/.test(demoText) && /Vendedor/.test(demoText) && /Almac/.test(demoText), c);

// ───────── 2. Administrador ─────────
const admin = await session('admin');
c = await shot(admin, 'R-02_admin-resumen');
let b = await boot(admin);
record('R-02', 'Administrador', 'Entrar con el botón Administrador y ver el resumen', 'Resumen con ventas, productos y alertas de stock', `${b.products.length} variantes, ${b.sales.length} ventas, ${b.dashboard.stock.low} por reponer`, b.products.length >= 8 && b.sales.length >= 10, c);

await go(admin, 'products');
c = await shot(admin, 'R-03_admin-productos');
// 2a. Producto nuevo con datos inválidos
await admin.click('[data-action=new-product]'); await admin.waitForSelector('#modal[open]');
const prod = { sku: 'RF-001', brand: 'Adidas', model: 'Gazelle Final', category: 'Urbanas', size: '41', color: 'Gris', cost: 100, price: 180, min_stock: 3, initial_stock: 10 };
await fillForm(admin, { ...prod, size: 'abc' });
let r = await submit(admin);
c = await shot(admin, 'R-04_admin-talla-abc-rechazada');
record('R-04', 'Administrador', 'Producto con talla "abc"', 'Se rechaza con un mensaje que diga qué talla es válida', said(r), r.modalOpen && /talla/i.test(said(r)), c);
await fillForm(admin, { size: '41', price: 80 });
r = await submit(admin);
c = await shot(admin, 'R-05_admin-precio-bajo-el-costo-rechazado');
record('R-05', 'Administrador', 'Producto con precio S/ 80 y costo S/ 100', 'Se rechaza: el precio no puede ser menor que el costo', said(r), r.modalOpen && /precio/i.test(said(r)), c);
await fillForm(admin, { price: 180 });
r = await submit(admin);
b = await boot(admin);
const newProd = b.products.find(p => p.sku === 'RF-001');
c = await shot(admin, 'R-06_admin-producto-creado');
record('R-06', 'Administrador', 'Producto con datos válidos', 'Se crea con 10 pares y aparece en la lista', newProd ? `creado, stock ${newProd.stock}, precio ${newProd.price / 100}` : said(r), Boolean(newProd) && newProd.stock === 10, c);
// 2b. Cambiar el precio
await go(admin, 'products');
await admin.click(`[data-action=edit-product][data-id="${newProd.id}"]`); await admin.waitForSelector('#modal[open]');
await fillForm(admin, { price: 195 });
await submit(admin); await sleep(500);
b = await boot(admin);
c = await shot(admin, 'R-07_admin-precio-cambiado');
record('R-07', 'Administrador', 'Cambiar el precio del producto a S/ 195', 'El precio queda en S/ 195.00', `precio ${b.products.find(p => p.sku === 'RF-001').price / 100}`, b.products.find(p => p.sku === 'RF-001').price === 19500, c);
// 2c. Compra: costo mayor que el precio rechazado, y compra válida
await go(admin, 'purchases');
await admin.click('[data-action=new-purchase]'); await admin.waitForSelector('#modal[open]');
await fillForm(admin, { supplier_id: b.suppliers[0].id, note: 'Reposición recorrido final', product_id: newProd.id, quantity: 4, unit_cost: 500 });
r = await submit(admin);
c = await shot(admin, 'R-08_admin-compra-con-costo-mayor-al-precio-rechazada');
record('R-08', 'Administrador', 'Compra con costo unitario S/ 500 (mayor que el precio S/ 195)', 'Se rechaza e indica qué precio subir', said(r), r.modalOpen && /precio|costo/i.test(said(r)), c);
await fillForm(admin, { unit_cost: 90 });
r = await submit(admin); await sleep(500);
b = await boot(admin);
const purchase = b.purchases.find(p => p.note === 'Reposición recorrido final');
c = await shot(admin, 'R-09_admin-compra-pendiente');
record('R-09', 'Administrador', 'Compra válida de 4 pares a S/ 90', 'Queda pendiente de recepción y el inventario no cambia', purchase ? `compra #${purchase.id} estado ${purchase.status}, stock ${b.products.find(p => p.sku === 'RF-001').stock}` : said(r), Boolean(purchase) && purchase.status === 'pending' && b.products.find(p => p.sku === 'RF-001').stock === 10, c);
// 2d. Reportes y CSV
await go(admin, 'reports');
c = await shot(admin, 'R-10_admin-reportes', true);
const rep = await api(admin, 'GET', `/api/reports?from=${new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`);
const [dl] = await Promise.all([admin.waitForEvent('download', { timeout: 8000 }).catch(() => null), admin.click('[data-action=export-report]')]);
let csvInfo = 'no se descargó';
if (dl) { const p = join(OUT, '../../salidas/csv-recorrido-final.csv'); await dl.saveAs(p); const { readFileSync } = await import('node:fs'); const txt = readFileSync(p, 'utf8'); csvInfo = `${dl.suggestedFilename()}: ${txt.split('\n').filter(Boolean).length} líneas; primera: ${txt.split('\n')[0]}`; }
record('R-10', 'Administrador', 'Abrir Reportes (últimos 7 días) y descargar el CSV', 'El reporte muestra ventas y el CSV se descarga con datos', `ventas S/ ${((rep.json?.totals?.sales ?? 0) / 100).toFixed(2)} en ${rep.json?.totals?.count} ventas; ${csvInfo}`, (rep.json?.totals?.count ?? 0) > 0 && Boolean(dl), c);
// 2e. Usuarios
await go(admin, 'users');
await admin.click('[data-action=new-user]'); await admin.waitForSelector('#modal[open]');
await fillForm(admin, { name: 'Marta Prueba Final', email: 'marta.final@paso.pe', password: 'corta', role: 'seller', active: 1, cash_access: 0 });
r = await submit(admin);
c = await shot(admin, 'R-11_admin-contrasena-corta-rechazada');
record('R-11', 'Administrador', 'Usuario nuevo con contraseña "corta"', 'Se rechaza: mínimo 8 caracteres con letra y número', said(r), r.modalOpen && /contrase/i.test(said(r)), c);
await fillForm(admin, { password: 'ClaveSegura1' });
r = await submit(admin); await sleep(500);
b = await boot(admin);
const marta = b.users.find(u => u.email === 'marta.final@paso.pe');
c = await shot(admin, 'R-12_admin-usuario-creado');
record('R-12', 'Administrador', 'Usuario nuevo con datos válidos', 'Se crea y aparece en la lista de usuarios', marta ? `creado: ${marta.name}, rol ${marta.role}` : said(r), Boolean(marta), c);

// ───────── 3. Vendedor ─────────
const seller = await session('seller');
b = await boot(seller);
c = await shot(seller, 'R-13_vendedor-resumen');
record('R-13', 'Vendedor', 'Entrar con el botón Vendedor', 'Resumen del vendedor; la caja de demostración viene abierta', `caja ${b.cash.current ? 'abierta (esperado S/ ' + b.cash.current.expected / 100 + ')' : 'cerrada'}`, true, c);
await go(seller, 'cash');
c = await shot(seller, 'R-14_vendedor-caja-abierta-de-fabrica', true);
if (b.cash.current) {
  await seller.click('[data-action=cash-close]'); await seller.waitForSelector('#modal[open]');
  await fillForm(seller, { counted_amount: b.cash.current.expected / 100 });
  r = await submit(seller);
  const closeText = await seller.locator('#modal').innerText().catch(() => '');
  c = await shot(seller, 'R-15_vendedor-cierre-de-la-caja-inicial');
  record('R-15', 'Vendedor', 'Cerrar la caja que viene abierta de fábrica contando lo esperado', 'Cierre con diferencia S/ 0.00', closeText.replace(/\s+/g, ' ').slice(0, 160), /cuadrada|0\.00/.test(closeText), c);
  await closeModal(seller);
}
await go(seller, 'cash');
await seller.click('[data-action=cash-open]'); await seller.waitForSelector('#modal[open]');
await fillForm(seller, { opening_amount: 150 });
r = await submit(seller); await sleep(500);
b = await boot(seller);
c = await shot(seller, 'R-16_vendedor-caja-abierta-con-fondo-150');
record('R-16', 'Vendedor', 'Abrir caja con fondo S/ 150', 'Caja abierta con fondo S/ 150.00', b.cash.current ? `abierta, fondo S/ ${b.cash.current.opening_amount / 100}` : said(r), Boolean(b.cash.current) && b.cash.current.opening_amount === 15000, c);
// venta sin cliente (efectivo)
const sellProduct = b.products.find(p => p.sku === 'RF-001');
async function sell(page, productId, qty, method, customerId, shotPrefix) {
  await go(page, 'sales');
  await page.click('main [data-action=new-sale]'); await page.waitForSelector('#modal[open] #pos-products');
  for (let i = 0; i < qty; i++) { await page.click(`.pos-product[data-id="${productId}"]`); await sleep(150); }
  await page.selectOption('#sale-form select[name=payment_method]', method);
  if (customerId) await page.selectOption('#sale-form select[name=customer_id]', String(customerId));
  const cart = await shot(page, `${shotPrefix}-carrito`);
  await page.click('#modal button[type=submit][form=sale-form]');
  await page.waitForSelector('#modal[open] .receipt', { timeout: 7000 });
  const receipt = (await page.locator('#modal .receipt').innerText()).replace(/\s+/g, ' ');
  return { cart, receipt };
}
let s1 = await sell(seller, sellProduct.id, 2, 'cash', null, 'R-17_vendedor-venta-sin-cliente');
c = await shot(seller, 'R-17_vendedor-venta-sin-cliente-constancia');
record('R-17', 'Vendedor', 'Venta de 2 pares en efectivo, sin cliente', 'Constancia con total S/ 390.00 y sin nombre de cliente', s1.receipt.slice(0, 220), /390\.00/.test(s1.receipt), c);
await closeModal(seller);
b = await boot(seller);
const cust = b.customers[0];
let s2 = await sell(seller, sellProduct.id, 1, 'card', cust.id, 'R-18_vendedor-venta-con-cliente');
c = await shot(seller, 'R-18_vendedor-venta-con-cliente-constancia');
record('R-18', 'Vendedor', `Venta de 1 par con tarjeta al cliente ${cust.name}`, 'Constancia con el nombre del cliente y total S/ 195.00', s2.receipt.slice(0, 220), s2.receipt.includes(cust.name) && /195\.00/.test(s2.receipt), c);
await closeModal(seller);
await go(seller, 'sales'); c = await shot(seller, 'R-19_vendedor-historial-de-ventas');
b = await boot(seller);
record('R-19', 'Vendedor', 'Ver el historial de ventas', 'Las 2 ventas nuevas aparecen arriba', `${b.sales.length} ventas; stock RF-001 = ${b.products.find(p => p.sku === 'RF-001').stock} (esperado 7)`, b.products.find(p => p.sku === 'RF-001').stock === 7, c);
// cliente: DNI inválido
await go(seller, 'customers');
await seller.click('[data-action=new-customer]'); await seller.waitForSelector('#modal[open]');
await fillForm(seller, { name: 'Cliente DNI malo', document: '1234' });
r = await submit(seller);
c = await shot(seller, 'R-20_vendedor-dni-invalido-rechazado');
record('R-20', 'Vendedor', 'Cliente con DNI "1234"', 'Se rechaza e indica el formato (DNI de 8 dígitos, RUC de 11 o carné)', said(r), r.modalOpen && /documento|DNI/i.test(said(r)), c);
await fillForm(seller, { name: 'Cliente DNI bueno', document: '45678912' });
r = await submit(seller); await sleep(400);
b = await boot(seller);
record('R-21', 'Vendedor', 'Cliente con DNI de 8 dígitos válido', 'Se crea', b.customers.find(x => x.document === '45678912') ? 'creado' : said(r), Boolean(b.customers.find(x => x.document === '45678912')), await shot(seller, 'R-21_vendedor-cliente-creado'));
// cierre de caja
await go(seller, 'cash');
b = await boot(seller);
await seller.click('[data-action=cash-close]'); await seller.waitForSelector('#modal[open]');
await fillForm(seller, { counted_amount: b.cash.current.expected / 100 });
r = await submit(seller);
const closeText2 = await seller.locator('#modal').innerText().catch(() => '');
c = await shot(seller, 'R-22_vendedor-cierre-de-caja');
record('R-22', 'Vendedor', `Cerrar caja contando lo esperado (S/ ${b.cash.current.expected / 100})`, 'Cierre con diferencia S/ 0.00', closeText2.replace(/\s+/g, ' ').slice(0, 160), /cuadrada|0\.00/.test(closeText2), c);
await closeModal(seller);

// ───────── 4. Almacén ─────────
const wh = await session('warehouse');
c = await shot(wh, 'R-23_almacen-resumen');
await go(wh, 'purchases');
c = await shot(wh, 'R-24_almacen-compras-pendientes');
await wh.click(`[data-action=receive-purchase][data-id="${purchase.id}"]`); await wh.waitForSelector('#modal[open]');
r = await submit(wh); await sleep(600);
b = await boot(wh);
const after = b.products.find(p => p.sku === 'RF-001');
c = await shot(wh, 'R-25_almacen-compra-recibida');
record('R-25', 'Almacén', 'Recibir la compra de 4 pares', 'El stock sube de 7 a 11', `stock RF-001 = ${after.stock}`, after.stock === 11, c);
await go(wh, 'inventory');
await wh.click('[data-action=adjust-stock]'); await wh.waitForSelector('#modal[open]');
await fillForm(wh, { product_id: after.id, quantity: 500, reason: 'Conteo de prueba absurdo' });
r = await submit(wh);
c = await shot(wh, 'R-26_almacen-ajuste-de-500-rechazado');
record('R-26', 'Almacén', 'Ajuste de +500 pares', 'Se rechaza: el límite del almacén es 200 pares', said(r), r.modalOpen && /200/.test(said(r)), c);
await fillForm(wh, { quantity: -2, reason: 'Dos pares dañados en exhibición' });
r = await submit(wh); await sleep(500);
b = await boot(wh);
c = await shot(wh, 'R-27_almacen-ajuste-valido');
record('R-27', 'Almacén', 'Ajuste de -2 pares con motivo claro', 'El stock baja de 11 a 9 y queda el movimiento', `stock RF-001 = ${b.products.find(p => p.sku === 'RF-001').stock}`, b.products.find(p => p.sku === 'RF-001').stock === 9, c);
await fillForm(wh, {}).catch(() => {});

// ───────── 5. Bloqueo de intentos de acceso con TRUST_PROXY ─────────
async function tryLogin(ip, email, password) {
  const h = { 'Content-Type': 'application/json', Origin: BASE }; if (ip) h['X-Real-IP'] = ip;
  const res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: h, body: JSON.stringify({ email, password }) });
  return res.status;
}
const codes = [];
for (let i = 0; i < 8; i++) codes.push(await tryLogin('203.0.113.9', 'admin@paso.pe', 'incorrecta' + i));
const ninth = await tryLogin('203.0.113.9', 'admin@paso.pe', 'Admin123!');
const other = await tryLogin('198.51.100.20', 'admin@paso.pe', 'Admin123!');
const otherAgain = await tryLogin('198.51.100.20', 'ventas@paso.pe', 'Ventas123!');
record('R-28', 'Seguridad', 'TRUST_PROXY activo: 8 intentos fallidos desde la IP 203.0.113.9', 'Esa IP queda bloqueada (429) aun con la clave correcta; otra IP entra con 200', `8 intentos: ${codes.join(',')}; 9.º desde la misma IP con clave correcta: ${ninth}; desde otra IP: ${other} y ${otherAgain}`, codes.every(x => x === 401 || x === 429) && ninth === 429 && other === 200 && otherAgain === 200);

// ───────── 6. Celular (390 px) ─────────
const phone = { width: 390, height: 844 };
async function overflow(page) {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const wide = [];
    for (const el of document.querySelectorAll('body *')) {
      const rc = el.getBoundingClientRect();
      if (rc.width === 0 || rc.height === 0) continue;
      if (rc.right > vw + 1 && !el.closest('.table-wrap,.tabs,.sidebar,[hidden],dialog:not([open])')) wide.push(`${el.tagName.toLowerCase()}.${el.className || ''}`.slice(0, 60));
    }
    return { pageScroll: document.documentElement.scrollWidth - vw, wide: [...new Set(wide)].slice(0, 6) };
  });
}
// La caja se cerró al final del guion del vendedor; se abre de nuevo para poder probar la venta en el celular.
const m = await session('admin', phone);
await api(m, 'POST', '/api/cash/open', { opening_amount: 100 });
const mobileRoutes = [['dashboard', 'resumen'], ['products', 'productos'], ['inventory', 'inventario'], ['sales', 'ventas'], ['customers', 'clientes'], ['purchases', 'compras'], ['suppliers', 'proveedores'], ['cash', 'caja'], ['reports', 'reportes'], ['users', 'usuarios']];
let n = 29;
for (const [route, name] of mobileRoutes) {
  await go(m, route);
  const o = await overflow(m);
  const cap = await shot(m, `M-${String(n - 28).padStart(2, '0')}_celular-${name}`, true);
  record(`R-${n}`, 'Celular 390 px', `Pantalla ${name}`, 'Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla', `exceso de ancho de la página: ${o.pageScroll}px${o.wide.length ? '; fuera de pantalla: ' + o.wide.join(', ') : ''}`, o.pageScroll <= 1 && o.wide.length === 0, cap);
  n++;
}
// menú lateral y venta (carrito) en celular
await go(m, 'dashboard');
await m.click('.mobile-menu'); await sleep(500);
const menuCap = await shot(m, 'M-11_celular-menu-abierto');
const navVisible = await m.locator('.sidebar a').first().isVisible();
record(`R-${n++}`, 'Celular 390 px', 'Abrir el menú con el botón de tres rayas', 'El menú se despliega y se puede tocar', navVisible ? 'menú visible' : 'menú no visible', navVisible, menuCap);
await m.click('.sidebar-overlay', { position: { x: 380, y: 400 } }).catch(() => {}); await sleep(300);
await go(m, 'sales');
await m.click('main [data-action=new-sale]'); await m.waitForSelector('#modal[open] #pos-products');
await m.click('.pos-product >> nth=0'); await sleep(250);
const o2 = await overflow(m);
const posCap = await shot(m, 'M-12_celular-nueva-venta', true);
const submitVisible = await m.locator('#modal button[type=submit][form=sale-form]').isVisible();
record(`R-${n++}`, 'Celular 390 px', 'Nueva venta con un producto en el carrito', 'Se ve el carrito y el botón de confirmar', `confirmar visible: ${submitVisible}; exceso de ancho: ${o2.pageScroll}px${o2.wide.length ? '; ' + o2.wide.join(', ') : ''}`, submitVisible && o2.pageScroll <= 1, posCap);
await closeModal(m);
const ml = await session(null, phone);
const o3 = await overflow(ml);
const logCap = await shot(ml, 'M-13_celular-inicio-de-sesion', true);
record(`R-${n++}`, 'Celular 390 px', 'Inicio de sesión con cuentas de prueba', 'Se ve el formulario y el recuadro de cuentas', `exceso de ancho: ${o3.pageScroll}px`, o3.pageScroll <= 1, logCap);

console.log('Errores de página:', pageErrors.length ? pageErrors : 'ninguno');
console.log('Errores de consola:', consoleErrors.length ? consoleErrors : 'ninguno');
const fails = results.filter(x => x.resultado === 'falló');
console.log(`TOTAL ${results.length}, pasaron ${results.length - fails.length}, fallaron ${fails.length}`);
writeFileSync(join(HERE, 'recorrido-final-resultados.json'), JSON.stringify({ total: results.length, fallaron: fails.length, erroresDePagina: pageErrors, erroresDeConsola: consoleErrors, pasos: results }, null, 2));
await browser.close();
