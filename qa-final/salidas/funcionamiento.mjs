// Capturas de funcionamiento de PASO ERP 1.3.1 (sección 22.3 del informe).
// Uso: servidor en modo web con base temporal, por ejemplo:
//   RAILWAY_ENVIRONMENT=local PORT=3240 DB_PATH=<temporal>.sqlite node server/server.mjs
//   BASE=http://127.0.0.1:3240 node qa-final/salidas/funcionamiento.mjs
// Las capturas se guardan sin fecha en el nombre en qa-final/evidencias/funcionamiento/.
import { chromium } from 'file:///C:/Users/braya/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../evidencias/funcionamiento');
const BASE = process.env.BASE || 'http://127.0.0.1:3240';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const accounts = { admin: ['admin@paso.pe', 'Admin123!'], seller: ['ventas@paso.pe', 'Ventas123!'], warehouse: ['almacen@paso.pe', 'Almacen123!'] };
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
async function session(role) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-PE', timezoneId: 'America/Lima' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${role}: ${e.message}`));
  page.on('dialog', d => d.accept());
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form');
  if (role) {
    await page.fill('input[name=email]', accounts[role][0]); await page.fill('input[name=password]', accounts[role][1]);
    await page.click('.login-submit'); await page.waitForSelector('.shell');
  }
  return page;
}
async function go(page, route) { await page.goto(`${BASE}/#/${route}`); await page.reload(); await page.waitForSelector('.shell'); await sleep(500); }
async function shot(page, name) { await sleep(300); await page.screenshot({ path: join(OUT, `${name}.png`) }); console.log('SHOT', name); }
const api = (page, method, path, body) => page.evaluate(async ([m, p, b]) => { const r = await fetch(p, { method: m, headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; }, [method, path, body]);

const login = await session(null);
await shot(login, 'F-01_inicio-de-sesion');

const admin = await session('admin');
await shot(admin, 'F-02_resumen-administrador');
await go(admin, 'products'); await shot(admin, 'F-03_productos-por-variante');
await go(admin, 'inventory'); await shot(admin, 'F-04_inventario-por-talla-y-color');
await go(admin, 'suppliers'); await shot(admin, 'F-05_proveedores');

const boot = (await api(admin, 'GET', '/api/bootstrap')).json;
const product = boot.products.find(p => p.active) ?? boot.products[0];
const buy = await api(admin, 'POST', '/api/purchases', { supplier_id: boot.suppliers[0].id, items: [{ product_id: product.id, quantity: 3, unit_cost: product.cost / 100 }], note: 'Reposición de temporada' });
console.log('Compra pendiente', buy.status);
await go(admin, 'purchases'); await shot(admin, 'F-06_compra-pendiente');
await admin.click(`[data-action=receive-purchase][data-id="${buy.json.id}"]`); await admin.waitForSelector('#modal[open]');
await shot(admin, 'F-07_recepcion-de-mercaderia');
await admin.click('#modal button[type=submit]'); await sleep(900);
await go(admin, 'customers'); await shot(admin, 'F-08_clientes');

if (!boot.cash?.current) console.log('Apertura de caja', (await api(admin, 'POST', '/api/cash/open', { opening_amount: 100 })).status);
const seller = await session('seller');
await shot(seller, 'F-09_resumen-vendedor');
await go(seller, 'sales');
await seller.click('main [data-action=new-sale]'); await seller.waitForSelector('#modal[open] #pos-products');
await seller.click(`.pos-product[data-id="${product.id}"]`); await sleep(200);
await seller.selectOption('#sale-form select[name=payment_method]', 'cash');
await shot(seller, 'F-10_nueva-venta-carrito');
await seller.click('#modal button[type=submit][form=sale-form]');
await seller.waitForSelector('#modal[open] .receipt', { timeout: 6000 });
await shot(seller, 'F-11_constancia-interna');
await seller.click('#modal [data-action=close-modal]'); await sleep(300);
await go(seller, 'sales'); await shot(seller, 'F-12_historial-de-ventas');

await go(admin, 'cash'); await shot(admin, 'F-13_caja');
await go(admin, 'reports'); await shot(admin, 'F-14_reportes');
await go(admin, 'users'); await shot(admin, 'F-15_usuarios-y-roles');

const warehouse = await session('warehouse');
await shot(warehouse, 'F-16_resumen-almacen');

console.log('Errores de página:', errors.length ? errors : 'ninguno');
await browser.close();
