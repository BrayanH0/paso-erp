import { chromium } from 'file:///C:/Users/braya/AppData/Local/npm-cache/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs';
import { appendFileSync, mkdirSync } from 'node:fs';

export const BASE = process.env.BASE || 'http://127.0.0.1:3210';
export const EVID = 'C:/Users/braya/Downloads/PASO-ERP-repo/qa-final/evidencias';
export const LOG = 'C:/Users/braya/Downloads/PASO-ERP-repo/qa-final/salidas/registro-api.jsonl';
mkdirSync(EVID, { recursive: true });
export const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
export const limaNow = () => new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'medium' }).format(new Date());
export const accounts = {
  admin: ['admin@paso.pe', 'Admin123!'],
  seller: ['ventas@paso.pe', 'Ventas123!'],
  warehouse: ['almacen@paso.pe', 'Almacen123!'],
};

export async function launch(opts = {}) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-PE', timezoneId: 'America/Lima', ...opts });
  const page = await context.newPage();
  page.on('pageerror', err => console.log('PAGEERROR', err.message));
  page.on('dialog', d => d.accept());
  return { browser, context, page };
}
export async function shot(page, cp, desc, opts = {}) {
  const name = `${today}_${cp}_${desc}.png`;
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${EVID}/${name}`, fullPage: opts.full ?? false });
  console.log('SHOT', name);
  return name;
}
export async function login(page, email, password) {
  await page.goto(BASE + '/');
  await page.waitForSelector('#login-form');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', password);
  await page.click('.login-submit');
}
export async function loginAs(page, role) {
  await login(page, ...accounts[role]);
  await page.waitForSelector('.shell');
}
export async function logout(page) {
  await page.evaluate(() => fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }));
  await page.context().clearCookies();
}
// Llamada a la API desde la sesión del navegador; queda en el registro como evidencia.
export async function api(page, cp, method, path, body) {
  const r = await page.evaluate(async ([method, path, body]) => {
    const res = await fetch(path, { method, headers: body !== undefined ? { 'Content-Type': 'application/json' } : {}, body: body !== undefined ? JSON.stringify(body) : undefined });
    let json; try { json = await res.json(); } catch { json = null; }
    return { status: res.status, json };
  }, [method, path, body]);
  appendFileSync(LOG, JSON.stringify({ cp, at: limaNow(), method, path, body, status: r.status, response: r.json }) + '\n');
  return r;
}
export async function boot(page) { return (await api(page, 'consulta', 'GET', '/api/bootstrap')).json; }
export const sleep = ms => new Promise(r => setTimeout(r, ms));
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
export const RES = 'C:/Users/braya/AppData/Local/Temp/claude/f27ab0668080d0d6/5ae2e454-f09e-4879-aaef-79e23e9ba850/scratchpad/qa/results.json';
export function rec(cp, data) {
  const all = existsSync(RES) ? JSON.parse(readFileSync(RES, 'utf8')) : {};
  all[cp] = { ...(all[cp] || {}), ...data, at: limaNow() };
  writeFileSync(RES, JSON.stringify(all, null, 2));
  console.log('REC', cp, data.status, '-', data.obtained);
}
const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// Captura de evidencia para pruebas de API: muestra la petición y la respuesta reales registradas.
export async function apiShot(context, cp, desc, title, entries) {
  const p = await context.newPage();
  const rows = entries.map(([label, r, req]) => `<section><h3>${esc(label)}</h3>${req ? `<pre class=req>${esc(req)}</pre>` : ''}<pre class="${r.status >= 400 ? 'err' : 'ok'}">HTTP ${r.status}\n${esc(JSON.stringify(r.json, null, 2)).slice(0, 1800)}</pre></section>`).join('');
  await p.setContent(`<!doctype html><meta charset=utf-8><style>body{font:14px/1.4 Segoe UI,Arial;margin:24px;color:#1b2b24}h1{font-size:18px}h3{margin:14px 0 4px;font-size:14px}pre{background:#f4f6f4;border-left:4px solid #888;padding:8px 12px;white-space:pre-wrap;margin:0}pre.ok{border-color:#2e7d4f}pre.err{border-color:#b3261e}pre.req{border-color:#555;background:#eef}small{color:#555}</style><h1>${esc(cp)} · ${esc(title)}</h1><small>Evidencia QA: peticiones HTTP reales enviadas a ${BASE} desde la sesión del navegador · ${limaNow()} (Lima)</small>${rows}`);
  const name = await shot(p, cp, desc, { full: true });
  await p.close();
  return name;
}
export async function goto(page, route) { await page.goto(`${BASE}/#/${route}`); await page.reload(); await page.waitForSelector('.shell'); await page.waitForTimeout(400); }
export async function search(page, text) { await page.fill('#global-search', text); await page.waitForTimeout(300); }
export async function toastText(page) { await page.waitForSelector('#toast.visible', { timeout: 5000 }).catch(() => {}); return (await page.textContent('#toast')).trim(); }
export async function formErr(page) { await page.waitForTimeout(500); return (await page.textContent('#modal .form-error').catch(() => '')).trim(); }
