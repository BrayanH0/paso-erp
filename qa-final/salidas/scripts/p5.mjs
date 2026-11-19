import { launch, login, loginAs, shot, api, apiShot, rec, goto, toastText, formErr, BASE, sleep } from './lib.mjs';
import { DatabaseSync } from 'node:sqlite';
const DB = 'C:/Users/braya/AppData/Local/Temp/claude/f27ab0668080d0d6/5ae2e454-f09e-4879-aaef-79e23e9ba850/scratchpad/qa/qa.sqlite';
const { browser, context, page } = await launch();
const mk = async () => { const c = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-PE', timezoneId: 'America/Lima' }); const p = await c.newPage(); p.on('dialog', d => d.accept()); return p; };
const sp = await mk(), rp = await mk();
await loginAs(page, 'admin'); await loginAs(sp, 'seller');
await login(rp, 'rosa@paso.pe', 'RosaVentas1'); await rp.waitForSelector('.shell');
const B = async (p, cp) => (await api(p, cp, 'GET', '/api/bootstrap')).json;
const money = c => `S/ ${(c / 100).toFixed(2)}`;
async function cashForm(p, action, fields) {
  await p.click(`main [data-action=${action}]`); await p.waitForSelector('#modal[open] form');
  for (const [k, v] of Object.entries(fields)) { const sel = `#modal [name=${k}]`; if (await p.$eval(sel, e => e.tagName) === 'SELECT') await p.selectOption(sel, v); else await p.fill(sel, v); }
}

// CP-53 ingreso
let b = await B(sp, 'CP-53'); const e0 = b.cash.current.expected;
await goto(sp, 'cash'); const s53a = await shot(sp, 'CP-53', 'caja-antes-ingreso');
await cashForm(sp, 'cash-move', { type: 'income', amount: '50', reason: 'Sencillo adicional para vuelto' });
const s53b = await shot(sp, 'CP-53', 'formulario-ingreso');
await sp.click('#modal button[type=submit]'); const t53 = await toastText(sp);
const s53c = await shot(sp, 'CP-53', 'caja-despues-ingreso-mas-50');
b = await B(sp, 'CP-53'); const e1 = b.cash.current.expected;
rec('CP-53', { status: e1 - e0 === 5000 ? 'Aprobado' : 'Fallido', obtained: `"${t53}". Efectivo esperado ${money(e0)} → ${money(e1)}.`, shots: [s53a, s53b, s53c] });

// CP-54 egreso
await cashForm(sp, 'cash-move', { type: 'expense', amount: '20', reason: 'Movilidad de mercadería' });
await sp.click('#modal button[type=submit]'); const t54 = await toastText(sp);
const s54 = await shot(sp, 'CP-54', 'caja-despues-egreso-menos-20');
b = await B(sp, 'CP-54'); const e2 = b.cash.current.expected;
rec('CP-54', { status: e1 - e2 === 2000 ? 'Aprobado' : 'Fallido', obtained: `"${t54}". Efectivo esperado ${money(e1)} → ${money(e2)}.`, shots: [s54] });

// CP-55 egreso mayor al efectivo disponible
await cashForm(sp, 'cash-move', { type: 'expense', amount: String((e2 + 1) / 100), reason: 'Retiro excesivo' });
await sp.click('#modal button[type=submit]'); const e55 = await formErr(sp);
const s55 = await shot(sp, 'CP-55', 'egreso-excesivo-rechazado');
await sp.click('#modal [data-action=close-modal]');
const e3 = (await B(sp, 'CP-55')).cash.current.expected;
rec('CP-55', { status: e55.includes('supera') && e3 === e2 ? 'Aprobado' : 'Fallido', obtained: `Egreso de ${money(e2 + 100)} con ${money(e2)} disponibles: "${e55}". Esperado sin cambio (${money(e3)}).`, shots: [s55] });

// CP-56 importes y motivos inválidos
const c56 = [['Importe 0', await api(sp, 'CP-56', 'POST', '/api/cash/movements', { type: 'income', amount: 0, reason: 'x' })],
  ['Importe negativo', await api(sp, 'CP-56', 'POST', '/api/cash/movements', { type: 'income', amount: -10, reason: 'x' })],
  ['Importe con 3 decimales', await api(sp, 'CP-56', 'POST', '/api/cash/movements', { type: 'income', amount: 1.005, reason: 'x' })],
  ['Motivo vacío', await api(sp, 'CP-56', 'POST', '/api/cash/movements', { type: 'expense', amount: 1, reason: '' })],
  ['Tipo "sale" manual', await api(sp, 'CP-56', 'POST', '/api/cash/movements', { type: 'sale', amount: 1, reason: 'Venta falsa' })],
  ['Abrir caja ya abierta', await api(sp, 'CP-56', 'POST', '/api/cash/open', { opening_amount: 100 })]];
const s56 = await apiShot(context, 'CP-56', 'movimientos-caja-invalidos', 'Movimientos de caja inválidos (vendedor autorizado)', c56);
rec('CP-56', { status: c56.every(([, r]) => r.status >= 400 && r.status < 500) ? 'Aprobado' : 'Fallido', obtained: c56.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; '), shots: [s56] });

// CP-57 cierre cuadrado y comprobación de la fórmula
b = await B(page, 'CP-57');
const cur = b.cash.current;
const mv = b.cash.movements;
const sumSales = mv.filter(m => m.type === 'sale').reduce((s, m) => s + m.amount, 0), inc = mv.filter(m => m.type === 'income').reduce((s, m) => s + m.amount, 0), exp = mv.filter(m => m.type === 'expense').reduce((s, m) => s + m.amount, 0);
const cashSalesTable = b.sales.filter(s => s.payment_method === 'cash').filter(s => true);
const formula = cur.opening_amount + sumSales + inc - exp;
await goto(sp, 'cash');
const s57a = await shot(sp, 'CP-57', 'caja-antes-cierre');
await cashForm(sp, 'cash-close', { counted_amount: (cur.expected / 100).toFixed(2) });
const s57b = await shot(sp, 'CP-57', 'formulario-cierre');
await sp.click('#modal button[type=submit]'); await sp.waitForSelector('#modal[open] .close-result');
const r57 = (await sp.textContent('.close-result')).replace(/\s+/g, ' ');
const s57c = await shot(sp, 'CP-57', 'cierre-diferencia-cero');
await sp.click('#modal [data-action=close-modal]');
const s57d = await shot(sp, 'CP-57', 'historial-cierre', { full: true });
const closed = (await B(page, 'CP-57')).cash.history.find(h => h.id === cur.id);
rec('CP-57', { status: formula === cur.expected && closed.difference === 0 && closed.expected_amount === cur.expected ? 'Aprobado' : 'Fallido', obtained: `Fondo ${money(cur.opening_amount)} + ventas en efectivo ${money(sumSales)} + ingresos ${money(inc)} − egresos ${money(exp)} = ${money(formula)}; el sistema muestra ${money(cur.expected)}. Cierre: "${r57.trim()}". Historial: esperado ${money(closed.expected_amount)}, contado ${money(closed.counted_amount)}, diferencia ${money(closed.difference)}.`, shots: [s57a, s57b, s57c, s57d], session: cur.id });

// CP-58 vender con la caja cerrada
await goto(sp, 'sales'); await sp.click('main [data-action=new-sale]'); await sleep(800);
const t58a = await toastText(sp); const route58 = (await sp.textContent('.breadcrumb')).replace(/\s+/g, ' ').trim();
const s58a = await shot(sp, 'CP-58', 'vendedor-con-permiso-redirigido-a-caja');
await goto(rp, 'sales'); await rp.click('main [data-action=new-sale]'); await sleep(600);
const t58b = await toastText(rp);
const s58b = await shot(rp, 'CP-58', 'vendedor-sin-permiso-aviso');
const run = (await B(page, 'CP-58')).products.find(p => p.sku === 'AD-RUN-41-G');
const r58 = await api(sp, 'CP-58', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: 1 }], payment_method: 'cash', request_id: 'qa-caja-cerrada' });
const s58c = await apiShot(context, 'CP-58', 'venta-caja-cerrada-api', 'Venta con la caja cerrada', [['POST /api/sales', r58]]);
rec('CP-58', { status: r58.status === 400 && t58a.includes('caja') && t58b.includes('Avisa') ? 'Aprobado' : 'Fallido', obtained: `Vendedor autorizado: "${t58a}" y se abre "${route58}". Vendedora sin permiso: "${t58b}". API: HTTP ${r58.status} "${r58.json.error}".`, shots: [s58a, s58b, s58c] });

// CP-59 apertura de caja
await goto(page, 'cash');
const s59a = await shot(page, 'CP-59', 'caja-cerrada-antes-apertura');
await cashForm(page, 'cash-open', { opening_amount: '150' });
await page.click('#modal button[type=submit]'); const t59 = await toastText(page);
const s59b = await shot(page, 'CP-59', 'caja-abierta-fondo-150');
const r59 = await api(page, 'CP-59', 'POST', '/api/cash/open', { opening_amount: 50 });
const r59b = await api(page, 'CP-59', 'POST', '/api/cash/open', { opening_amount: -1 });
const c59 = (await B(page, 'CP-59')).cash.current;
const s59c = await apiShot(context, 'CP-59', 'segunda-apertura-rechazada', 'Abrir una segunda caja / fondo negativo', [['POST /api/cash/open con caja abierta', r59], ['POST /api/cash/open fondo −1', r59b]]);
rec('CP-59', { status: c59.opening_amount === 15000 && c59.expected === 15000 && r59.status === 409 && r59b.status === 400 ? 'Aprobado' : 'Fallido', obtained: `"${t59}". Caja id ${c59.id}: fondo ${money(c59.opening_amount)}, esperado ${money(c59.expected)}. Segunda apertura: HTTP ${r59.status} "${r59.json.error}"; fondo negativo: HTTP ${r59b.status}.`, shots: [s59a, s59b, s59c] });

// CP-60 vendedora sin permiso vende en efectivo con la caja abierta
await goto(rp, 'sales'); await rp.click('main [data-action=new-sale]'); await rp.waitForSelector('#modal[open] #pos-products');
await rp.fill('#pos-search', 'Runfalcon'); await sleep(150); await rp.click(`.pos-product[data-id="${run.id}"]`);
await rp.selectOption('#sale-form select[name=payment_method]', 'cash');
await rp.click('#modal button[type=submit][form=sale-form]'); await rp.waitForSelector('#modal[open] .receipt');
const s60a = await shot(rp, 'CP-60', 'venta-de-vendedora-sin-permiso');
await rp.click('#modal [data-action=close-modal]');
b = await B(page, 'CP-60');
await goto(page, 'cash'); const s60b = await shot(page, 'CP-60', 'caja-registra-la-venta');
rec('CP-60', { status: b.sales[0].seller_name === 'Rosa Quispe' && b.cash.current.expected === 15000 + run.price ? 'Aprobado' : 'Fallido', obtained: `V-${String(b.sales[0].id).padStart(4, '0')} atendida por ${b.sales[0].seller_name}, ${money(b.sales[0].total)} en efectivo. Esperado de caja ${money(15000)} → ${money(b.cash.current.expected)}.`, shots: [s60a, s60b] });

// CP-61 conceder y retirar el permiso de caja
const rosaId = b.users.find(u => u.email === 'rosa@paso.pe').id;
await goto(page, 'users');
await page.click(`[data-action=edit-user][data-id="${rosaId}"]`);
await page.selectOption('#modal select[name=cash_access]', '1');
const s61a = await shot(page, 'CP-61', 'conceder-permiso-caja');
await page.click('#modal button[type=submit]'); await toastText(page);
const me61 = await api(rp, 'CP-61', 'GET', '/api/auth/me');
await rp.context().clearCookies();
await login(rp, 'rosa@paso.pe', 'RosaVentas1'); await rp.waitForSelector('.shell');
const menu61 = await rp.$$eval('.sidebar nav a span:first-of-type', a => a.map(x => x.textContent.trim()));
await goto(rp, 'cash'); const s61b = await shot(rp, 'CP-61', 'vendedora-ve-caja-tras-reingresar');
await api(page, 'CP-61', 'PUT', `/api/users/${rosaId}`, { name: 'Rosa Quispe', email: 'rosa@paso.pe', role: 'seller', active: 1, cash_access: 0 });
const me61b = await api(rp, 'CP-61', 'GET', '/api/auth/me');
rec('CP-61', { status: me61.status === 401 && menu61.includes('Caja') && me61b.status === 401 ? 'Aprobado' : 'Fallido', obtained: `Al conceder el permiso la sesión abierta de Rosa recibe HTTP ${me61.status}; al volver a entrar su menú es: ${menu61.join(', ')}. Al retirarlo, su sesión recibe HTTP ${me61b.status}.`, shots: [s61a, s61b] });

// CP-62 cierre con faltante
b = await B(page, 'CP-62'); const exp62 = b.cash.current.expected;
await goto(page, 'cash');
await cashForm(page, 'cash-close', { counted_amount: ((exp62 - 1050) / 100).toFixed(2) });
await page.click('#modal button[type=submit]'); await page.waitForSelector('#modal[open] .close-result');
const r62 = (await page.textContent('.close-result')).replace(/\s+/g, ' ');
const s62 = await shot(page, 'CP-62', 'cierre-con-faltante');
await page.click('#modal [data-action=close-modal]');
const h62 = (await B(page, 'CP-62')).cash.history[0];
rec('CP-62', { status: h62.difference === -1050 ? 'Aprobado' : 'Fallido', obtained: `Esperado ${money(exp62)}, contado ${money(exp62 - 1050)}: "${r62.trim()}". Historial: diferencia ${money(h62.difference)}.`, shots: [s62] });

// CP-63 caja que quedó abierta de un día anterior (simulación sobre la base temporal)
await api(page, 'CP-63', 'POST', '/api/cash/open', { opening_amount: 100 });
const db = new DatabaseSync(DB);
const yesterday = new Date(Date.now() - 86400000).toISOString();
db.prepare('UPDATE cash_sessions SET opened_at=? WHERE closed_at IS NULL').run(yesterday); db.close();
const av = await api(sp, 'CP-63', 'GET', '/api/sales/availability');
const r63a = await api(sp, 'CP-63', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: 1 }], payment_method: 'cash', request_id: 'qa-caja-ayer' });
const r63b = await api(sp, 'CP-63', 'POST', '/api/cash/movements', { type: 'income', amount: 5, reason: 'Ingreso en caja de ayer' });
await goto(sp, 'sales'); await sp.click('main [data-action=new-sale]'); await sleep(800);
const t63 = await toastText(sp);
const s63a = await shot(sp, 'CP-63', 'caja-de-otro-dia-aviso');
const r63c = await api(sp, 'CP-63', 'POST', '/api/cash/close', { counted_amount: 100 });
const r63d = await api(sp, 'CP-63', 'POST', '/api/cash/open', { opening_amount: 200 });
const s63b = await apiShot(context, 'CP-63', 'caja-de-otro-dia-api', 'Caja abierta ayer (opened_at modificado en la base temporal de QA)', [['GET /api/sales/availability', av], ['POST /api/sales', r63a], ['POST /api/cash/movements', r63b], ['POST /api/cash/close (permitido)', r63c], ['POST /api/cash/open (caja de hoy)', r63d]]);
rec('CP-63', { status: av.json.ready === false && r63a.status === 400 && r63b.status === 400 && r63c.status === 201 && r63d.status === 201 ? 'Aprobado' : 'Fallido', obtained: `Disponibilidad: ready=${av.json.ready} "${av.json.message}". Venta: ${r63a.status}; movimiento: ${r63b.status} "${r63b.json.error}"; interfaz: "${t63}". Cerrar la caja antigua: ${r63c.status}; abrir la de hoy con S/ 200: ${r63d.status}.`, shots: [s63a, s63b] });

await browser.close();
