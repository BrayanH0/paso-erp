import { launch, login, loginAs, shot, api, apiShot, rec, goto, search, toastText, formErr, BASE, sleep, today } from './lib.mjs';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
const DB = 'C:/Users/braya/AppData/Local/Temp/claude/f27ab0668080d0d6/5ae2e454-f09e-4879-aaef-79e23e9ba850/scratchpad/qa/qa.sqlite';
const CSV = 'C:/Users/braya/Downloads/PASO-ERP-repo/qa-final/salidas/csv'; mkdirSync(CSV, { recursive: true });
const { browser, context, page } = await launch({ acceptDownloads: true });
const wCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const wp = await wCtx.newPage();
await loginAs(page, 'admin'); await loginAs(wp, 'warehouse');
const B = async (p, cp) => (await api(p, cp, 'GET', '/api/bootstrap')).json;
const money = c => `S/ ${(c / 100).toFixed(2)}`;
let b = await B(page, 'CP-64');
const camp = b.products.find(p => p.sku === 'PASO-CAMPUS-40-AZUL');

// CP-64 ajuste final del ejercicio y trazabilidad de Campus
await goto(wp, 'inventory'); await search(wp, 'Campus');
const s64a = await shot(wp, 'CP-64', 'campus-antes-ajuste-6');
await wp.click('[data-action=adjust-stock]');
await wp.selectOption('#modal select[name=product_id]', String(camp.id));
await wp.fill('#modal input[name=quantity]', '-1');
await wp.fill('#modal input[name=reason]', 'Par deteriorado');
await wp.click('#modal button[type=submit]'); await toastText(wp);
await search(wp, 'Campus');
const s64b = await shot(wp, 'CP-64', 'campus-despues-ajuste-5');
await wp.click('[data-action=tab][data-tab=movements]'); await search(wp, 'Campus');
const s64c = await shot(wp, 'CP-64', 'kardex-campus');
b = await B(page, 'CP-64');
const mvC = b.stockMovements.filter(m => m.product_id === camp.id).reverse();
const campF = b.products.find(p => p.id === camp.id);
const seq = mvC.map(m => `${m.type} ${m.quantity > 0 ? '+' : ''}${m.quantity}`).join(', ');
rec('CP-64', { status: seq === 'initial +5, purchase +3, sale -2, adjustment -1' && campF.stock === 5 ? 'Aprobado' : 'Fallido', obtained: `Movimientos de Campus en orden: ${seq}. Suma = ${mvC.reduce((s, m) => s + m.quantity, 0)}; stock actual ${campF.stock}.`, shots: [s64a, s64b, s64c] });

// CP-65 stock = suma de movimientos para TODAS las variantes (lectura directa de la base temporal)
const db = new DatabaseSync(DB, { readOnly: true });
const rows65 = db.prepare('SELECT p.sku,p.stock,COALESCE(SUM(m.quantity),0) AS kardex FROM products p LEFT JOIN stock_movements m ON m.product_id=p.id GROUP BY p.id ORDER BY p.id').all();
const bad65 = rows65.filter(r => r.stock !== r.kardex);
const s65 = await apiShot(context, 'CP-65', 'stock-igual-a-movimientos', 'Stock de cada variante frente a la suma de sus movimientos (consulta de solo lectura a la base temporal)', [['SELECT sku, stock, SUM(stock_movements.quantity)', { status: 200, json: rows65.map(r => `${r.sku}: stock ${r.stock} | movimientos ${r.kardex}${r.stock === r.kardex ? '' : '  ← DIFERENCIA'}`) }]]);
rec('CP-65', { status: bad65.length === 0 ? 'Aprobado' : 'Fallido', obtained: `${rows65.length} variantes revisadas; diferencias: ${bad65.length}.`, shots: [s65] });

// RF12 Reportes de hoy
await goto(page, 'reports');
await page.fill('main input[name=from]', today); await page.fill('main input[name=to]', today);
await page.click('main form[data-form=report-range] button[type=submit]'); await sleep(800);
const s66a = await shot(page, 'CP-66', 'reporte-hoy-mas-vendidos', { full: true });
const r = (await api(page, 'CP-66', 'GET', `/api/reports?from=${today}&to=${today}`)).json;
const topC = r.top.find(t => t.id === camp.id);
const rowTxt = await page.$$eval('main table tbody tr', rs => rs.map(x => x.textContent.replace(/\s+/g, ' ')).find(t => t.includes('Campus')) || '');
rec('CP-66', { status: topC?.quantity === 2 && topC.revenue === 30000 && topC.margin === 12000 ? 'Aprobado' : 'Fallido', obtained: `Fila de Más vendidos: "${rowTxt.trim()}". API: ${topC?.quantity} pares, ventas ${money(topC?.revenue)}, margen ${money(topC?.margin)} (esperado 2 × (150 − 90) = S/ 120.00).`, shots: [s66a] });

// CP-67 los totales del reporte cuadran con las ventas registradas
const range = { start: `${today}T05:00:00.000Z`, end: new Date(Date.parse(`${today}T05:00:00Z`) + 86400000).toISOString() };
const dbSales = db.prepare('SELECT COUNT(*) n, SUM(total) t FROM sales WHERE created_at>=? AND created_at<?').get(range.start, range.end);
const dbItems = db.prepare('SELECT SUM(i.quantity) u, SUM(i.quantity*i.unit_price) rev, SUM(i.quantity*(i.unit_price-i.unit_cost)) mg FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.created_at>=? AND s.created_at<?').get(range.start, range.end);
const payTot = r.payments.reduce((s, p) => s + p.total, 0), payCnt = r.payments.reduce((s, p) => s + p.count, 0);
const topRev = r.top.reduce((s, t) => s + t.revenue, 0), dailyTot = r.daily.reduce((s, d) => s + d.total, 0);
const kpis = (await page.$$eval('main .stat', s => s.map(x => x.textContent.replace(/\s+/g, ' ').trim())));
const checks67 = { 'totals.sales = Σ ventas (BD)': [r.totals.sales, dbSales.t], 'totals.count = n.º ventas (BD)': [r.totals.count, dbSales.n], 'Σ por medio de pago': [payTot, dbSales.t], 'n.º por medio de pago': [payCnt, dbSales.n], 'Σ ingresos de Más vendidos': [topRev, dbSales.t], 'Σ ventas diarias': [dailyTot, dbSales.t], 'pares vendidos': [r.totals.units, dbItems.u], 'margen bruto': [r.totals.margin, dbItems.mg] };
const ok67 = Object.values(checks67).every(([a, c]) => a === c);
const s67 = await apiShot(context, 'CP-67', 'reporte-cuadra-con-ventas', `Reporte del ${today} frente a la base de datos`, [['Comparación [reporte, base de datos]', { status: 200, json: checks67 }], ['Indicadores mostrados en pantalla', { status: 200, json: kpis }]]);
rec('CP-67', { status: ok67 ? 'Aprobado' : 'Fallido', obtained: `${dbSales.n} ventas por ${money(dbSales.t)} hoy. ${Object.entries(checks67).map(([k, [a, c]]) => `${k}: ${a === c ? 'coincide' : `NO (${a} vs ${c})`}`).join('; ')}.`, shots: [s66a, s67] });

// CP-68 movimientos de caja del reporte
await page.click('main [data-action=tab]:has-text("Movimientos de caja")'); await sleep(400);
const s68 = await shot(page, 'CP-68', 'reporte-movimientos-de-caja', { full: true });
const dbCash = db.prepare('SELECT type, COUNT(*) n, SUM(amount) t FROM cash_movements WHERE created_at>=? AND created_at<? GROUP BY type').all(range.start, range.end);
const repCash = ['sale', 'income', 'expense'].map(t => ({ type: t, n: r.movements.filter(m => m.type === t).length, t: r.movements.filter(m => m.type === t).reduce((s, m) => s + m.amount, 0) }));
const dbCashSales = db.prepare("SELECT SUM(total) t FROM sales WHERE payment_method='cash' AND created_at>=? AND created_at<?").get(range.start, range.end).t;
const ok68 = repCash.every(x => { const d = dbCash.find(y => y.type === x.type) || { n: 0, t: 0 }; return d.n === x.n && (d.t || 0) === x.t; }) && repCash[0].t === dbCashSales;
rec('CP-68', { status: ok68 ? 'Aprobado' : 'Fallido', obtained: `Reporte: ${repCash.map(x => `${x.type} ${x.n} mov. ${money(x.t)}`).join('; ')}. Base: ${dbCash.map(x => `${x.type} ${x.n} mov. ${money(x.t)}`).join('; ')}. Ventas en efectivo del día: ${money(dbCashSales)}.`, shots: [s68] });

// CP-69 stock actual y stock mínimo del reporte
await page.click('main [data-action=tab]:has-text("Stock actual")'); await sleep(300);
const rowsStock = await page.$$eval('main table tbody tr', x => x.length);
const s69a = await shot(page, 'CP-69', 'reporte-stock-actual', { full: true });
await page.click('main [data-action=tab]:has-text("Stock mínimo")'); await sleep(300);
const rowsLow = await page.$$eval('main table tbody tr', x => x.length);
const s69b = await shot(page, 'CP-69', 'reporte-stock-minimo', { full: true });
const act = db.prepare('SELECT COUNT(*) n, SUM(stock) s, SUM(CASE WHEN stock<=min_stock THEN 1 ELSE 0 END) low FROM products WHERE active=1').get();
rec('CP-69', { status: rowsStock === act.n && rowsLow === act.low && r.totals.stock === act.s ? 'Aprobado' : 'Fallido', obtained: `Stock actual: ${rowsStock} filas (activas en BD: ${act.n}); total de pares ${r.totals.stock} (BD ${act.s}). Stock mínimo: ${rowsLow} filas (BD ${act.low}).`, shots: [s69a, s69b] });

// CP-70 rangos de fecha inválidos
await page.fill('main input[name=from]', today); await page.fill('main input[name=to]', '2026-11-01');
await page.click('main form[data-form=report-range] button[type=submit]'); await sleep(500);
const e70 = (await page.textContent('main form[data-form=report-range] .form-error').catch(() => '')).trim() || await toastText(page);
const s70a = await shot(page, 'CP-70', 'rango-invertido-rechazado');
const c70 = [['from > to', await api(page, 'CP-70', 'GET', `/api/reports?from=${today}&to=2026-11-01`)], ['30 de febrero', await api(page, 'CP-70', 'GET', '/api/reports?from=2026-02-30&to=2026-03-01')], ['Formato dd/mm/aaaa', await api(page, 'CP-70', 'GET', '/api/reports?from=17/11/2026&to=17/11/2026')]];
const s70b = await apiShot(context, 'CP-70', 'fechas-invalidas-api', 'Reportes con fechas inválidas', c70);
rec('CP-70', { status: e70.includes('fecha inicial') && c70.every(([, x]) => x.status === 400) ? 'Aprobado' : 'Fallido', obtained: `Interfaz: "${e70}". API: ${c70.map(([l, x]) => `${l} → ${x.status} "${x.json.error}"`).join('; ')}.`, shots: [s70a, s70b] });

// CP-71 exportaciones CSV
await goto(page, 'reports');
await page.fill('main input[name=from]', today); await page.fill('main input[name=to]', today);
await page.click('main form[data-form=report-range] button[type=submit]'); await sleep(800);
async function dl(click) { const [d] = await Promise.all([page.waitForEvent('download'), click()]); const path = `${CSV}/${d.suggestedFilename()}`; await d.saveAs(path); return { name: d.suggestedFilename(), text: readFileSync(path, 'utf8') }; }
const files = [];
files.push(await dl(() => page.click('main [data-action=export-sales]')));
for (const t of ['Más vendidos', 'Stock actual', 'Stock mínimo', 'Movimientos de caja']) { await page.click(`main [data-action=tab]:has-text("${t}")`); await sleep(250); files.push(await dl(() => page.click('main [data-action=export-report]'))); }
const sales = files[0].text, cash = files[4].text;
const rows = t => t.replace(/^\uFEFF/, '').trim().split('\r\n');
const salesRows = rows(sales).length - 1;
const sumCsv = rows(sales).slice(1).reduce((s, l) => s + Number(l.split(';').at(-1).replace(/"/g, '').replace(/^'/, '')), 0);
const expenseLine = rows(cash).find(l => l.includes('Egreso')) || '';
const injLine = rows(sales).find(l => l.includes('HIPERVINCULO')) || '(no hay ventas a ese cliente en el período)';
const firstSale = rows(sales)[1];
const lima = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(firstSale.split(';')[1].replace(/"/g, '')));
const view = await context.newPage();
await view.setContent(`<meta charset=utf-8><style>body{font:13px Segoe UI;margin:20px}pre{background:#f4f6f4;padding:8px;white-space:pre-wrap}</style><h2>CP-71 · Contenido de los CSV descargados desde Reportes (${today})</h2>${files.map(f => `<h3>${f.name}</h3><pre>${f.text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).split('\r\n').slice(0, 7).join('\n')}</pre>`).join('')}`);
const s71 = await shot(view, 'CP-71', 'csv-descargados', { full: true }); await view.close();
const ok71 = files.length === 5 && files.every(f => f.text.startsWith('\uFEFF') && f.text.includes(';')) && salesRows === r.totals.count && Math.round(sumCsv * 100) === r.totals.sales;
rec('CP-71', { status: ok71 ? 'Aprobado' : 'Fallido', obtained: `Se descargan 5 archivos (${files.map(f => f.name).join(', ')}), con BOM UTF-8 y separador ";". Ventas CSV: ${salesRows} filas, suma ${sumCsv.toFixed(2)} = total del reporte. Línea de egreso en CSV de caja: ${expenseLine}. Primera venta: fecha ${firstSale.split(';')[1]} (en Lima: ${lima}).`, shots: [s71], expenseLine, firstSale });

// CP-72 el Resumen general coincide con el reporte
await goto(page, 'dashboard');
await page.selectOption('#period-select', '1').catch(() => {}); await sleep(800);
const s72 = await shot(page, 'CP-72', 'resumen-hoy');
const d = (await api(page, 'CP-72', 'GET', `/api/dashboard?from=${today}&to=${today}`)).json;
rec('CP-72', { status: d.totals.total === r.totals.sales && d.totals.count === r.totals.count && d.stock.total === act.s && d.stock.low === act.low ? 'Aprobado' : 'Fallido', obtained: `Resumen de hoy: ${money(d.totals.total)} en ${d.totals.count} ventas (reporte: ${money(r.totals.sales)} / ${r.totals.count}); pares ${d.stock.total}; por reponer ${d.stock.low}.`, shots: [s72] });
db.close();
await browser.close();
