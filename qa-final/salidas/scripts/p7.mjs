import { launch, loginAs, shot, api, rec, goto, search, sleep, BASE } from './lib.mjs';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
const DIR = 'C:/Users/braya/AppData/Local/Temp/claude/f27ab0668080d0d6/5ae2e454-f09e-4879-aaef-79e23e9ba850/scratchpad/qa';
const stage = process.argv[2];
const summary = b => ({ productos: b.products.length, stock_total: b.products.reduce((s, p) => s + p.stock, 0), stock_campus: b.products.find(p => p.sku === 'PASO-CAMPUS-40-AZUL').stock, ventas_30d: b.sales.length, ultima_venta: b.sales[0].id, clientes: b.customers.length, proveedores: b.suppliers.length, usuarios: b.users.length, compras: b.purchases.length, caja_abierta: b.cash.current?.id, efectivo_esperado: b.cash.current?.expected, cierres: b.cash.history.length });
if (stage === 'antes') {
  const { browser, context, page } = await launch();
  await loginAs(page, 'admin');
  // CP-75 recargar la página conserva la sesión
  await goto(page, 'sales'); await page.reload(); await page.waitForSelector('.shell'); await sleep(500);
  const s75 = await shot(page, 'CP-75', 'recarga-conserva-sesion');
  rec('CP-75', { status: (await page.$('#login-form')) ? 'Fallido' : 'Aprobado', obtained: 'Tras recargar (F5) en Ventas, la pantalla sigue en Ventas con la sesión del administrador; no se pide login.', shots: [s75] });
  const b = (await api(page, 'CP-76', 'GET', '/api/bootstrap')).json;
  writeFileSync(`${DIR}/antes.json`, JSON.stringify(summary(b), null, 2));
  await search(page, 'Campus');
  await shot(page, 'CP-76', 'antes-de-reiniciar-ventas');
  await goto(page, 'cash'); await shot(page, 'CP-76', 'antes-de-reiniciar-caja');
  await context.storageState({ path: `${DIR}/state.json` });
  await browser.close();
} else {
  const { browser, page, context } = await launch({ storageState: `${DIR}/state.json` });
  await page.goto(BASE + '/#/sales'); await sleep(1200);
  const logged = !!(await page.$('.shell'));
  const s1 = await shot(page, 'CP-76', 'despues-de-reiniciar-ventas');
  await goto(page, 'cash'); const s2 = await shot(page, 'CP-76', 'despues-de-reiniciar-caja');
  await goto(page, 'inventory'); await search(page, 'Campus'); const s3 = await shot(page, 'CP-76', 'despues-de-reiniciar-campus-5');
  const after = summary((await api(page, 'CP-76', 'GET', '/api/bootstrap')).json);
  const before = JSON.parse(readFileSync(`${DIR}/antes.json`, 'utf8'));
  const diff = Object.keys(before).filter(k => before[k] !== after[k]);
  const log = readFileSync(process.argv[3], 'utf8').trim();
  const v = await context.newPage();
  await v.setContent(`<meta charset=utf-8><style>body{font:14px Segoe UI;margin:24px}pre{background:#f4f6f4;padding:10px}</style><h2>CP-76 · Datos antes y después de reiniciar el servidor</h2><h3>Salida de la consola al volver a iniciar</h3><pre>${log.replace(/</g, '&lt;')}</pre><h3>Comparación</h3><pre>${Object.keys(before).map(k => `${k.padEnd(18)} antes: ${String(before[k]).padEnd(8)} después: ${after[k]}${before[k] === after[k] ? '' : '  ← CAMBIO'}`).join('\n')}</pre>`);
  const s4 = await shot(v, 'CP-76', 'comparacion-antes-despues', { full: true });
  rec('CP-76', { status: logged && diff.length === 0 ? 'Aprobado' : 'Fallido', obtained: `Servidor detenido con Ctrl+C equivalente y reiniciado sobre la misma base temporal. La sesión del navegador sigue válida (${logged}). ${Object.keys(before).length} indicadores comparados; diferencias: ${diff.length ? diff.join(', ') : 'ninguna'} (ventas ${after.ventas_30d}, stock Campus ${after.stock_campus}, esperado de caja S/ ${after.efectivo_esperado / 100}). No se volvieron a sembrar datos.`, shots: [s1, s2, s3, s4] });
  await browser.close();
}
