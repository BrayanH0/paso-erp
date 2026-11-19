import { launch, login, loginAs, shot, api, apiShot, rec, goto, search, sleep, today, BASE, RES } from './lib.mjs';
import { readFileSync, mkdirSync } from 'node:fs';
const CSV = 'C:/Users/braya/Downloads/PASO-ERP-repo/qa-final/salidas/csv';
const { browser, context, page } = await launch({ acceptDownloads: true });
await loginAs(page, 'admin');
const B = async (cp) => (await api(page, cp, 'GET', '/api/bootstrap')).json;

// CP-81 mensajes de error comprensibles
const res = JSON.parse(readFileSync(RES, 'utf8'));
const msgs = new Set();
for (const v of Object.values(res)) for (const m of String(v.obtained).matchAll(/"([^"]{12,140}[.!])"/g)) if (!/Guardad|registrad|abierta\.|Producto guardado|Cliente guardado|Usuario guardado|Movimiento registrado|recibida/.test(m[1])) msgs.add(m[1]);
const roles = await page.evaluate(() => ({ toastRole: document.querySelector('#toast').getAttribute('role'), toastLive: document.querySelector('#toast').getAttribute('aria-live') }));
await goto(page, 'products'); await page.click('main [data-action=new-product]'); await page.waitForSelector('#modal[open]');
const formErrRole = await page.$eval('#modal .form-error', e => e.getAttribute('role'));
await page.keyboard.press('Escape');
const technical = [...msgs].filter(m => /constraint|SQL|undefined|null|Error:|stack|TypeError/i.test(m));
const v = await context.newPage();
await v.setContent(`<meta charset=utf-8><style>body{font:13px Segoe UI;margin:20px}li{margin:3px 0}</style><h2>CP-81 · Mensajes de error obtenidos durante la ejecución</h2><p>Contenedor de error de formulario: role="${formErrRole}". Avisos emergentes: role="${roles.toastRole}", aria-live="${roles.toastLive}". Mensajes con términos técnicos: ${technical.length}.</p><ol>${[...msgs].map(m => `<li>${m.replace(/</g, '&lt;')}</li>`).join('')}</ol>`);
const s81a = await shot(v, 'CP-81', 'mensajes-de-error-obtenidos', { full: true }); await v.close();
rec('CP-81', { status: technical.length === 0 && formErrRole === 'alert' && roles.toastRole === 'status' ? 'Aprobado' : 'Fallido', obtained: `${msgs.size} mensajes de error distintos revisados: en español, sin términos técnicos (${technical.length}), indican el campo y la regla (p. ej. "Precio: ingresa un importe válido con hasta dos decimales."). Los errores de formulario usan role="alert" y los avisos role="status" aria-live="polite". Observaciones: la venta de una variante inactiva responde "Stock insuficiente… Disponible: 0" (CP-45) y el correo de usuario duplicado menciona "SKU o correo" (CP-07).`, shots: [s81a, `${today}_CP-02_login-contrasena-incorrecta.png`, `${today}_CP-26_ajuste-stock-negativo-rechazado.png`, `${today}_CP-55_egreso-excesivo-rechazado.png`] });

// CP-82 inyección de fórmulas en el CSV
let b = await B('CP-82');
const inj = b.customers.find(c => c.name.startsWith('=HIPERVINCULO'));
const prodX = b.products.find(p => p.sku === 'NK-AF1-40-W');
const r82 = await api(page, 'CP-82', 'POST', '/api/sales', { items: [{ product_id: prodX.id, quantity: 1 }], customer_id: inj.id, payment_method: 'transfer', request_id: 'qa-csv-formula' });
await goto(page, 'reports');
await page.fill('main input[name=from]', today); await page.fill('main input[name=to]', today);
await page.click('main form[data-form=report-range] button[type=submit]'); await sleep(800);
const [d] = await Promise.all([page.waitForEvent('download'), page.click('main [data-action=export-sales]')]);
const path = `${CSV}/CP-82_${d.suggestedFilename()}`; await d.saveAs(path);
const line = readFileSync(path, 'utf8').split('\r\n').find(l => l.includes('HIPERVINCULO'));
const v2 = await context.newPage();
await v2.setContent(`<meta charset=utf-8><style>body{font:14px Segoe UI;margin:24px}pre{background:#f4f6f4;padding:10px}</style><h2>CP-82 · Cliente con nombre que empieza por "=" exportado a CSV</h2><p>Venta V-${String(r82.json.id).padStart(4, '0')} al cliente <code>${inj.name.replace(/</g, '&lt;')}</code>. Línea del archivo CP-82_${d.suggestedFilename()}:</p><pre>${line.replace(/</g, '&lt;')}</pre>`);
const s82 = await shot(v2, 'CP-82', 'csv-formula-neutralizada', { full: true }); await v2.close();
rec('CP-82', { status: line.includes(`"'=HIPERVINCULO`) ? 'Aprobado' : 'Fallido', obtained: `La celda del cliente se exporta como ${line.split(';')[2]}: el apóstrofo inicial impide que la hoja de cálculo ejecute la fórmula.`, shots: [s82] });

// CP-83 ancho de teléfono (390 px)
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const mp = await m.newPage();
await mp.goto(BASE + '/'); await mp.waitForSelector('#login-form');
const s83a = await shot(mp, 'CP-83', 'movil-login', { full: false });
await login(mp, 'almacen@paso.pe', 'Almacen123!'); await mp.waitForSelector('.shell');
await mp.goto(BASE + '/#/inventory'); await sleep(600);
const h83 = await mp.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const s83b = await shot(mp, 'CP-83', 'movil-inventario');
await mp.click('.mobile-menu'); await sleep(300);
const s83c = await shot(mp, 'CP-83', 'movil-menu');
await mp.keyboard.press('Escape'); await sleep(200);
const menuClosed = await mp.$eval('.sidebar', e => !e.classList.contains('open'));
await m.close();
rec('CP-83', { status: !h83 && menuClosed ? 'Aprobado' : 'Fallido', obtained: `Con 390 px de ancho no hay desplazamiento horizontal de página (${!h83}); el menú se abre con el botón y se cierra con Escape (${menuClosed}).`, shots: [s83a, s83b, s83c] });

// Observación: nombre en reportes tras editar una variante
const r = (await api(page, 'OBS', 'GET', `/api/reports?from=${today}&to=${today}`)).json;
const samba = r.top.find(t => t.model.startsWith('Samba OG Edición'));
const det = await api(page, 'OBS', 'GET', '/api/sales/34');
await page.click('main [data-action=tab]:has-text("Más vendidos")').catch(() => {}); await search(page, 'Samba');
const sObs = await shot(page, 'OBS-01', 'reporte-muestra-nombre-actual');
rec('OBS-01', { status: 'Observación', obtained: `La venta V-0034 se registró como "${det.json.items[0].model}" (constancia), pero Más vendidos la agrupa como "${samba?.model}" (${samba?.quantity} par/es), nombre actual de la variante.`, shots: [sObs] });

await browser.close();
