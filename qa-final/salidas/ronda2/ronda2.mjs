// Ronda 2 de QA sobre la copia de remediación (rama local remediacion/qa-final).
// Repite los casos de los defectos DEF-01 a DEF-05 y sus casos relacionados en el navegador.
// Uso: BASE=http://127.0.0.1:3220 node ronda2.mjs  (servidor con DB_PATH temporal)
import { chromium } from 'file:///C:/Users/braya/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs';
import { mkdirSync, writeFileSync, readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const EVID = join(HERE, '../../evidencias');
const CSV = join(HERE, 'csv');
const LOG = join(HERE, 'registro-api-ronda2.jsonl');
const BASE = process.env.BASE || 'http://127.0.0.1:3220';
mkdirSync(CSV, { recursive: true });
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const limaNow = () => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'medium' }).format(new Date());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const money = c => `S/ ${(c / 100).toFixed(2)}`;
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const results = {};
const rec = (cp, data) => { results[cp] = { ...data, at: limaNow() }; console.log('REC', cp, data.status, '-', data.obtained); };

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const newPage = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-PE', timezoneId: 'America/Lima', ...opts });
  const page = await ctx.newPage(); page.on('pageerror', e => console.log('PAGEERROR', e.message)); page.on('dialog', d => d.accept());
  return { ctx, page };
};
async function shot(page, cp, desc, full = false) {
  const name = `${today}_${cp}_R2_${desc}.png`; await sleep(250);
  await page.screenshot({ path: join(EVID, name), fullPage: full }); console.log('SHOT', name); return name;
}
async function loginAs(page, role) {
  const acc = { admin: ['admin@paso.pe', 'Admin123!'], seller: ['ventas@paso.pe', 'Ventas123!'], warehouse: ['almacen@paso.pe', 'Almacen123!'] }[role];
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form');
  await page.fill('input[name=email]', acc[0]); await page.fill('input[name=password]', acc[1]);
  await page.click('.login-submit'); await page.waitForSelector('.shell');
}
async function api(page, cp, method, path, body) {
  const r = await page.evaluate(async ([method, path, body]) => {
    const res = await fetch(path, { method, headers: body !== undefined ? { 'Content-Type': 'application/json' } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
    let json; try { json = await res.json(); } catch { json = null; } return { status: res.status, json };
  }, [method, path, body]);
  appendFileSync(LOG, JSON.stringify({ cp, at: limaNow(), method, path, body, status: r.status, response: r.json }) + '\n');
  return r;
}
const B = async (page, cp = 'consulta') => (await api(page, cp, 'GET', '/api/bootstrap')).json;
async function goto(page, route) { await page.goto(`${BASE}/#/${route}`); await page.reload(); await page.waitForSelector('.shell'); await sleep(400); }
async function textShot(page, cp, desc, title, html) {
  const v = await page.context().newPage();
  await v.setContent(`<meta charset=utf-8><style>body{font:14px/1.45 Segoe UI,Arial;margin:24px;color:#1b2b24}pre{background:#f4f6f4;padding:10px;white-space:pre-wrap}mark{background:#d9f2c7}h2{font-size:18px}</style><h2>${esc(title)}</h2>${html}`);
  const n = await shot(v, cp, desc, true); await v.close(); return n;
}

const { page: admin } = await newPage({ acceptDownloads: true });
const { page: seller } = await newPage();
await loginAs(admin, 'admin'); await loginAs(seller, 'seller');

// ---------- DEF-01 · CP-48: cambio de precio con el carrito abierto ----------
{
  const steps = []; const step = m => { steps.push(`${limaNow()} · ${m}`); console.log(m); };
  let b = await B(admin, 'CP-48');
  const nk = b.products.find(p => p.sku === 'NK-DNK-39-R');
  const cash0 = b.cash.current.expected, stock0 = nk.stock, sales0 = b.sales.length;
  step(`Estado inicial: ${nk.model} ${nk.size} precio ${money(nk.price)}, stock ${stock0}, efectivo esperado ${money(cash0)}.`);
  await goto(seller, 'sales');
  await seller.click('main [data-action=new-sale]'); await seller.waitForSelector('#modal[open] #pos-products');
  await seller.fill('#pos-search', 'Dunk'); await sleep(150);
  await seller.click(`.pos-product[data-id="${nk.id}"]`); await sleep(150);
  await seller.selectOption('#sale-form select[name=payment_method]', 'cash');
  const tot1 = (await seller.textContent('.cart-total strong')).trim();
  const s1 = await shot(seller, 'CP-48', 'paso1-carrito-efectivo');
  step(`Paso 1: carrito con 1 par, Efectivo, "Total a cobrar ${tot1}".`);
  const newPrice = (nk.price + 4000) / 100;
  const r2 = await api(admin, 'CP-48', 'PUT', `/api/products/${nk.id}`, { ...nk, cost: nk.cost / 100, price: newPrice });
  await goto(admin, 'products');
  const s2 = await shot(admin, 'CP-48', 'paso2-administrador-cambia-precio');
  step(`Paso 2: el administrador cambia el precio a ${money(newPrice * 100)} (HTTP ${r2.status}).`);
  const tot3 = (await seller.textContent('.cart-total strong')).trim();
  await seller.click('#modal button[type=submit][form=sale-form]'); await sleep(1200);
  const receipt1 = !!(await seller.$('#modal[open] .receipt'));
  const err = ((await seller.textContent('#sale-form .form-error').catch(() => '')) || '').trim();
  const tot4 = (await seller.textContent('.cart-total strong').catch(() => '')).trim();
  const s3 = await shot(seller, 'CP-48', 'paso3-aviso-precio-cambiado');
  b = await B(admin, 'CP-48');
  const blocked = !receipt1 && /precio/i.test(err) && b.sales.length === sales0 && b.cash.current.expected === cash0;
  step(`Paso 3: al confirmar (el carrito mostraba ${tot3}) → constancia: ${receipt1}; aviso: "${err}"; total del carrito ahora: ${tot4}; ventas ${sales0} → ${b.sales.length}; efectivo ${money(cash0)} → ${money(b.cash.current.expected)}.`);
  await seller.click('#modal button[type=submit][form=sale-form]');
  const receipt2 = await seller.waitForSelector('#modal[open] .receipt', { timeout: 6000 }).then(() => true).catch(() => false);
  const receiptText = receipt2 ? (await seller.textContent('.receipt')).replace(/\s+/g, ' ') : '';
  const s4 = await shot(seller, 'CP-48', 'paso4-constancia-con-total-confirmado');
  b = await B(admin, 'CP-48');
  const matches = receipt2 && receiptText.includes(tot4.replace(/\s+/g, ' ')) && b.cash.current.expected - cash0 === newPrice * 100;
  step(`Paso 4: el vendedor confirma de nuevo con el total visible ${tot4} → constancia: ${receipt2}; efectivo esperado +${money(b.cash.current.expected - cash0)}.`);
  writeFileSync(join(HERE, 'cp48-ronda2.txt'), steps.join('\n'));
  rec('CP-48', { status: blocked && matches && tot4 !== tot1 ? 'Aprobado' : 'Fallido', obtained: `Con el carrito en ${tot1}, el precio cambió. Al confirmar, la venta no se registró y apareció: "${err}". El carrito se actualizó a ${tot4}. Al confirmar de nuevo se registró por ${tot4} y la caja subió exactamente ese importe.`, shots: [s1, s2, s3, s4] });
}

// ---------- Regresión de venta · CP-37: venta normal en efectivo ----------
{
  let b = await B(admin, 'CP-37');
  const p = b.products.find(x => x.active && x.stock >= 2 && x.sku !== 'NK-DNK-39-R');
  const cash0 = b.cash.current.expected, stock0 = p.stock;
  await goto(seller, 'sales');
  await seller.click('main [data-action=new-sale]'); await seller.waitForSelector('#modal[open] #pos-products');
  await seller.fill('#pos-search', p.sku); await sleep(150);
  await seller.click(`.pos-product[data-id="${p.id}"]`); await seller.click(`.pos-product[data-id="${p.id}"]`); await sleep(150);
  await seller.selectOption('#sale-form select[name=payment_method]', 'cash');
  const tot = (await seller.textContent('.cart-total strong')).trim();
  await seller.click('#modal button[type=submit][form=sale-form]');
  const ok = await seller.waitForSelector('#modal[open] .receipt', { timeout: 6000 }).then(() => true).catch(() => false);
  const s = await shot(seller, 'CP-37', 'venta-normal-sin-aviso');
  b = await B(admin, 'CP-37'); const p2 = b.products.find(x => x.id === p.id);
  const good = ok && p2.stock === stock0 - 2 && b.cash.current.expected - cash0 === p.price * 2;
  rec('CP-37', { status: good ? 'Aprobado' : 'Fallido', obtained: `Venta de 2 pares de ${p.model} por ${tot} sin aviso; stock ${stock0} → ${p2.stock}; efectivo +${money(b.cash.current.expected - cash0)}.`, shots: [s] });
}

// ---------- DEF-04 · CP-36 y regresión CP-33/CP-34: recepción ----------
{
  const b = await B(admin, 'CP-36');
  const p = b.products.find(x => x.active && x.sku !== 'NK-DNK-39-R');
  const stock0 = p.stock;
  const buy = await api(admin, 'CP-36', 'POST', '/api/purchases', { supplier_id: b.suppliers[0].id, items: [{ product_id: p.id, quantity: 4, unit_cost: p.cost / 100 }], note: 'Ronda 2 DEF-04' });
  const off = await api(admin, 'CP-36', 'PUT', `/api/products/${p.id}`, { ...p, cost: p.cost / 100, price: p.price / 100, active: 0 });
  const recv = await api(admin, 'CP-36', 'POST', `/api/purchases/${buy.json.id}/receive`, {});
  const after = (await B(admin, 'CP-36')).products.find(x => x.id === p.id);
  const s36 = await textShot(admin, 'CP-36', 'recepcion-de-variante-inactiva-rechazada', 'CP-36 · Ronda 2 · Recepción de una variante desactivada después de comprarla',
    `<pre>POST /api/purchases → HTTP ${buy.status} (compra C-${String(buy.json.id).padStart(4, '0')}, 4 pares de ${esc(p.model)})\nPUT /api/products/${p.id} (desactivar) → HTTP ${off.status}\nPOST /api/purchases/${buy.json.id}/receive → <mark>HTTP ${recv.status}</mark>\n${esc(JSON.stringify(recv.json))}\nStock: ${stock0} → ${after.stock}</pre>`);
  rec('CP-36', { status: recv.status === 400 && after.stock === stock0 ? 'Aprobado' : 'Fallido', obtained: `La recepción se rechazó con HTTP ${recv.status}: "${recv.json?.error}". El stock quedó en ${after.stock} y la compra sigue pendiente.`, shots: [s36] });
  await api(admin, 'CP-34', 'PUT', `/api/products/${p.id}`, { ...p, cost: p.cost / 100, price: p.price / 100, active: 1 });
  await goto(admin, 'purchases');
  await admin.click(`[data-action=receive-purchase][data-id="${buy.json.id}"]`); await admin.waitForSelector('#modal[open]');
  await admin.click('#modal button[type=submit]'); await sleep(900);
  const toast = ((await admin.textContent('#toast').catch(() => '')) || '').trim();
  const s33 = await shot(admin, 'CP-33', 'recepcion-tras-reactivar');
  const p3 = (await B(admin, 'CP-33')).products.find(x => x.id === p.id);
  rec('CP-33', { status: p3.stock === stock0 + 4 ? 'Aprobado' : 'Fallido', obtained: `Tras reactivar la variante, la recepción desde la interfaz funcionó ("${toast}"); stock ${stock0} → ${p3.stock}.`, shots: [s33] });
  const again = await api(admin, 'CP-34', 'POST', `/api/purchases/${buy.json.id}/receive`, {});
  rec('CP-34', { status: again.status === 409 ? 'Aprobado' : 'Fallido', obtained: `Segunda recepción de la misma compra → HTTP ${again.status}: "${again.json?.error}".` });
}

// ---------- DEF-02, DEF-05 y CP-82 · exportación CSV ----------
{
  const b = await B(admin, 'CP-73');
  await api(admin, 'CP-73', 'POST', '/api/cash/movements', { type: 'expense', amount: 20, reason: 'Movilidad de mercadería' });
  const c = await api(admin, 'CP-82', 'POST', '/api/customers', { name: '=HIPERVINCULO("http://ejemplo.test";"clic")' });
  const p = b.products.find(x => x.active && x.stock > 0 && x.sku !== 'NK-DNK-39-R');
  await api(admin, 'CP-82', 'POST', '/api/sales', { items: [{ product_id: p.id, quantity: 1 }], customer_id: c.json.id, payment_method: 'transfer', request_id: `ronda2-cp82-${Date.now()}` });
  await goto(admin, 'reports');
  await admin.fill('main input[name=from]', today); await admin.fill('main input[name=to]', today);
  await admin.click('main form[data-form=report-range] button[type=submit]'); await sleep(900);
  const [ds] = await Promise.all([admin.waitForEvent('download'), admin.click('main [data-action=export-sales]')]);
  const salesPath = join(CSV, `R2_${ds.suggestedFilename()}`); await ds.saveAs(salesPath);
  await admin.click('main [data-action=tab][data-tab=cash-report]'); await sleep(500);
  const [dc] = await Promise.all([admin.waitForEvent('download'), admin.click('main [data-action=export-report]')]);
  const cashPath = join(CSV, `R2_${dc.suggestedFilename()}`); await dc.saveAs(cashPath);
  const cash = readFileSync(cashPath, 'utf8').replace(/^\uFEFF/, '').split('\r\n');
  const sales = readFileSync(salesPath, 'utf8').replace(/^\uFEFF/, '').split('\r\n');
  const egreso = cash.find(l => l.includes('Egreso') && l.includes('Movilidad'));
  const importe = egreso?.split(';')[4];
  const s73 = await textShot(admin, 'CP-73', 'csv-caja-egreso-numerico', `CP-73 · Ronda 2 · ${dc.suggestedFilename()} (archivo descargado, sin editar)`, `<pre>${cash.slice(0, 6).map(l => l === egreso ? `<mark>${esc(l)}</mark>` : esc(l)).join('\n')}</pre>`);
  rec('CP-73', { status: importe === '"-20.00"' ? 'Aprobado' : 'Fallido', obtained: `El egreso de S/ 20.00 se exporta como ${importe} (número negativo, sin apóstrofo).`, shots: [s73] });
  const header = sales[0].split(';')[1]; const fecha = sales[1]?.split(';')[1];
  const okDate = header === '"Fecha (Lima)"' && /^"\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}"$/.test(fecha) && cash[0].split(';')[0] === '"Fecha (Lima)"';
  const s74 = await textShot(admin, 'CP-74', 'csv-fechas-en-hora-de-lima', `CP-74 · Ronda 2 · ${ds.suggestedFilename()}`, `<pre>${esc(sales.slice(0, 4).join('\n'))}</pre><p>Encabezado del CSV de caja: ${esc(cash[0].split(';')[0])}</p>`);
  rec('CP-74', { status: okDate ? 'Aprobado' : 'Fallido', obtained: `Encabezado ${header}; ejemplo ${fecha}. El CSV de caja usa el mismo formato.`, shots: [s74] });
  const line = sales.find(l => l.includes('HIPERVINCULO'));
  const s82 = await textShot(admin, 'CP-82', 'csv-formula-sigue-neutralizada', 'CP-82 · Ronda 2 · Cliente cuyo nombre empieza con "="', `<pre>${esc(line ?? '(no encontrada)')}</pre>`);
  rec('CP-82', { status: line?.includes(`"'=HIPERVINCULO`) ? 'Aprobado' : 'Fallido', obtained: `La celda del cliente se exporta como ${line?.split(';')[2]}: la protección contra fórmulas sigue activa para el texto.`, shots: [s82] });
  const csvRows = { ventas: sales.length - 1, caja: cash.length - 1 };
  for (const t of ['all', 'stock', 'low']) {
    await admin.click(`main [data-action=tab][data-tab=${t}]`); await sleep(400);
    const [d] = await Promise.all([admin.waitForEvent('download'), admin.click('main [data-action=export-report]')]);
    const pth = join(CSV, `R2_${d.suggestedFilename()}`); await d.saveAs(pth); csvRows[t] = readFileSync(pth, 'utf8').split('\r\n').length - 1;
  }
  rec('CP-71', { status: Object.values(csvRows).every(n => n >= 1) ? 'Aprobado' : 'Fallido', obtained: `Las cinco vistas se exportaron: ${Object.entries(csvRows).map(([k, n]) => `${k} ${n} filas`).join(', ')}.` });
}

// ---------- DEF-03 · CP-78: contraste ----------
{
  const measure = (page) => page.evaluate(() => {
    const parse = s => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
    const lum = ({ r, g, b }) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
    const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    function bgOf(el) { const stack = []; let n = el; while (n && n.nodeType === 1) { const c = getComputedStyle(n); if (c.backgroundImage !== 'none' && !c.backgroundImage.includes('url')) return { gradient: true }; const b = parse(c.backgroundColor); if (b && b.a > 0) { stack.push(b); if (b.a >= 1) break; } n = n.parentElement; } let base = { r: 255, g: 255, b: 255, a: 1 }; for (const b of stack.reverse()) base = blend(b, base); return base; }
    const out = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const t = walker.currentNode; const txt = t.textContent.trim(); if (!txt) continue; const el = t.parentElement; const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue; const c = getComputedStyle(el); if (c.visibility === 'hidden' || c.display === 'none' || parseFloat(c.opacity) === 0) continue;
      if (el.closest('dialog:not([open])')) continue;
      const bg = bgOf(el); if (bg.gradient) continue;
      const fg = blend(parse(c.color), bg);
      const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const size = parseFloat(c.fontSize), bold = Number(c.fontWeight) >= 700; const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
      out.push({ txt: txt.slice(0, 45), ratio: Math.round(ratio * 100) / 100, need, ok: ratio >= need, color: c.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})` });
    }
    return out;
  });
  const { page } = await newPage();
  const screens = {};
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form'); screens.Login = await measure(page);
  await loginAs(page, 'admin');
  for (const r of ['dashboard', 'inventory', 'sales', 'cash', 'reports', 'users']) { await goto(page, r); screens[r] = await measure(page); }
  await goto(page, 'sales'); await page.click('main [data-action=new-sale]'); await page.waitForSelector('#modal[open] #pos-products'); screens['Modal nueva venta'] = await measure(page);
  const all = Object.entries(screens).flatMap(([s, list]) => list.map(x => ({ ...x, s })));
  const fails = all.filter(x => !x.ok);
  writeFileSync(join(HERE, 'medicion-contraste-ronda2.json'), JSON.stringify({ total: all.length, fails: fails.length, detalle: fails }, null, 2));
  await page.keyboard.press('Escape'); await goto(page, 'dashboard');
  const sDash = await shot(page, 'CP-78', 'resumen-con-nuevos-colores');
  await goto(page, 'inventory');
  const sInv = await shot(page, 'CP-78', 'inventario-con-nuevos-colores');
  const sTab = await textShot(page, 'CP-78', 'resultado-medicion', 'CP-78 · Ronda 2 · Medición de contraste (8 pantallas)', `<p>Textos medidos: <strong>${all.length}</strong>. Por debajo del mínimo: <mark><strong>${fails.length}</strong></mark> (ronda 1: 501 de 1 220).</p><pre>${esc(fails.slice(0, 20).map(f => `${f.s} · "${f.txt}" ${f.ratio}:1 (mínimo ${f.need})`).join('\n') || 'Sin textos por debajo del mínimo.')}</pre>`);
  rec('CP-78', { status: fails.length === 0 ? 'Aprobado' : 'Fallido', obtained: `${fails.length} de ${all.length} textos por debajo del mínimo (ronda 1: 501 de 1 220).`, shots: [sDash, sInv, sTab] });
}

writeFileSync(join(HERE, 'resultados-ronda2.json'), JSON.stringify(results, null, 2));
await browser.close();
