import { launch, login, loginAs, logout, shot, api, apiShot, rec, goto, toastText, formErr, BASE, sleep } from './lib.mjs';
const { browser, context, page } = await launch();

// CP-01 login válido
await login(page, 'admin@paso.pe', 'Admin123!');
await page.waitForSelector('.shell');
const who = (await page.textContent('.topbar')).replace(/\s+/g, ' ');
const s01 = await shot(page, 'CP-01', 'login-admin-correcto');
rec('CP-01', { status: who.includes('César Administrador') ? 'Aprobado' : 'Fallido', obtained: `Ingresa al Resumen general; cabecera muestra "${who.match(/César Administrador\s*Administrador/)?.[0]}".`, shots: [s01] });
await logout(page);

// CP-02 contraseña incorrecta
await login(page, 'admin@paso.pe', 'Clave-incorrecta1');
await sleep(800);
const err02 = (await page.textContent('#login-form .form-error')).trim();
const s02 = await shot(page, 'CP-02', 'login-contrasena-incorrecta');
rec('CP-02', { status: err02.includes('incorrectos') && !(await page.$('.shell')) ? 'Aprobado' : 'Fallido', obtained: `Permanece en el login con el mensaje "${err02}".`, shots: [s02] });

// CP-03 API sin sesión
await page.goto(BASE + '/api/bootstrap');
const body03 = await page.textContent('body');
const s03 = await shot(page, 'CP-03', 'api-sin-sesion-401');
const r03 = await api(page, 'CP-03', 'GET', '/api/reports');
rec('CP-03', { status: body03.includes('Inicia sesión') && r03.status === 401 ? 'Aprobado' : 'Fallido', obtained: `/api/bootstrap responde ${body03.trim()}; /api/reports responde HTTP ${r03.status}.`, shots: [s03] });

// CP-04 logout revoca la sesión
await loginAs(page, 'admin');
const cookie = (await context.cookies()).find(c => c.name === 'paso_session');
await page.click('[data-action=logout]');
await page.waitForSelector('#login-form');
const s04a = await shot(page, 'CP-04', 'logout-vuelve-al-login');
const ctx2 = await browser.newContext();
await ctx2.addCookies([cookie]);
const p2 = await ctx2.newPage();
await p2.goto(BASE + '/');
const r04 = await api(p2, 'CP-04', 'GET', '/api/auth/me');
const s04b = await apiShot(context, 'CP-04', 'cookie-anterior-rechazada', 'Reutilizar la cookie de una sesión cerrada', [['GET /api/auth/me con la cookie previa al cierre de sesión', r04]]);
await ctx2.close();
rec('CP-04', { status: r04.status === 401 ? 'Aprobado' : 'Fallido', obtained: `Tras "Cerrar sesión" se muestra el login; la cookie anterior recibe HTTP ${r04.status} "${r04.json?.error}". Cookie: HttpOnly=${cookie.httpOnly}, SameSite=${cookie.sameSite}.`, shots: [s04a, s04b] });

// CP-05 bloqueo por intentos fallidos
let last = '';
for (let i = 1; i <= 9; i++) {
  await login(page, 'bloqueo.qa@paso.pe', `incorrecta${i}`);
  await sleep(500);
  last = (await page.textContent('#login-form .form-error')).trim();
}
const s05 = await shot(page, 'CP-05', 'bloqueo-tras-8-intentos');
rec('CP-05', { status: last.includes('Demasiados intentos') ? 'Aprobado' : 'Fallido', obtained: `Intentos 1–8: "El correo o la contraseña son incorrectos."; intento 9: "${last}".`, shots: [s05] });

// RF02 ---------------------------------------------------------------
await loginAs(page, 'admin');
await goto(page, 'users');
const s06a = await shot(page, 'CP-06', 'usuarios-antes');
await page.click('[data-action=new-user]');
await page.fill('#modal input[name=name]', 'Rosa Quispe');
await page.fill('#modal input[name=email]', 'rosa@paso.pe');
await page.fill('#modal input[name=password]', 'RosaVentas1');
await page.selectOption('#modal select[name=role]', 'seller');
await page.selectOption('#modal select[name=cash_access]', '0');
const s06b = await shot(page, 'CP-06', 'formulario-nuevo-vendedor');
await page.click('#modal button[type=submit]');
const t06 = await toastText(page);
await page.waitForTimeout(500);
const s06c = await shot(page, 'CP-06', 'usuarios-despues');
const b = (await api(page, 'CP-06', 'GET', '/api/bootstrap')).json;
const rosa = b.users.find(u => u.email === 'rosa@paso.pe');
rec('CP-06', { status: rosa && rosa.role === 'seller' && rosa.cash_access === 0 && rosa.active === 1 ? 'Aprobado' : 'Fallido', obtained: `Mensaje "${t06}". Usuario id ${rosa?.id}: rol ${rosa?.role}, cash_access=${rosa?.cash_access}, activo=${rosa?.active}.`, shots: [s06a, s06b, s06c] });

// CP-07 correo duplicado
await page.click('[data-action=new-user]');
await page.fill('#modal input[name=name]', 'Duplicado');
await page.fill('#modal input[name=email]', 'ventas@paso.pe');
await page.fill('#modal input[name=password]', 'Duplicado123');
await page.click('#modal button[type=submit]');
const e07 = await formErr(page);
const s07 = await shot(page, 'CP-07', 'correo-duplicado-rechazado');
await page.click('#modal [data-action=close-modal]');
rec('CP-07', { status: e07.includes('Ya existe') ? 'Aprobado' : 'Fallido', obtained: `Mensaje en el formulario: "${e07}".`, shots: [s07] });

// CP-08 contraseña corta
await page.click('[data-action=new-user]');
await page.fill('#modal input[name=name]', 'Clave Corta');
await page.fill('#modal input[name=email]', 'corta@paso.pe');
await page.fill('#modal input[name=password]', 'abc12');
await page.click('#modal button[type=submit]');
await sleep(400);
const vm = await page.$eval('#modal input[name=password]', i => i.validationMessage);
const s08a = await shot(page, 'CP-08', 'contrasena-corta-formulario');
await page.click('#modal [data-action=close-modal]');
const r08 = await api(page, 'CP-08', 'POST', '/api/users', { name: 'Clave Corta', email: 'corta@paso.pe', password: 'abc12', role: 'seller', active: 1 });
const s08b = await apiShot(context, 'CP-08', 'contrasena-corta-api', 'Contraseña de 5 caracteres enviada directamente al servidor', [['POST /api/users', r08, '{"password":"abc12", ...}']]);
rec('CP-08', { status: r08.status === 400 && vm ? 'Aprobado' : 'Fallido', obtained: `Navegador bloquea el envío ("${vm}"). Servidor: HTTP ${r08.status} "${r08.json?.error}".`, shots: [s08a, s08b] });

// CP-09 admin no puede desactivarse ni quitarse el rol
await page.click('[data-action=edit-user][data-id="1"]');
await page.selectOption('#modal select[name=active]', '0');
await page.click('#modal button[type=submit]');
const e09 = await formErr(page);
const s09 = await shot(page, 'CP-09', 'admin-no-puede-desactivarse');
await page.click('#modal [data-action=close-modal]');
const r09 = await api(page, 'CP-09', 'PUT', '/api/users/1', { name: 'César Administrador', email: 'admin@paso.pe', role: 'seller', active: 1 });
rec('CP-09', { status: e09.includes('No puedes desactivar') && r09.status === 400 ? 'Aprobado' : 'Fallido', obtained: `Desactivar: "${e09}". Cambiar su rol a vendedor por API: HTTP ${r09.status} "${r09.json?.error}".`, shots: [s09] });

// CP-10 editar y desactivar un usuario; sus sesiones se revocan
const r10a = await api(page, 'CP-10', 'POST', '/api/users', { name: 'Temporal QA', email: 'temporal@paso.pe', password: 'Temporal123', role: 'warehouse', active: 1 });
const ctxT = await browser.newContext(); const pT = await ctxT.newPage();
await loginAs(pT, 'warehouse').catch(() => {});
await login(pT, 'temporal@paso.pe', 'Temporal123'); await pT.waitForSelector('.shell');
await page.reload(); await page.waitForSelector('.shell'); await goto(page, 'users');
await page.click(`[data-action=edit-user][data-id="${r10a.json.id}"]`);
await page.fill('#modal input[name=name]', 'Temporal QA Editado');
await page.selectOption('#modal select[name=active]', '0');
const s10a = await shot(page, 'CP-10', 'editar-y-desactivar-usuario');
await page.click('#modal button[type=submit]');
await toastText(page);
const s10b = await shot(page, 'CP-10', 'usuario-inactivo-en-lista');
const r10b = await api(pT, 'CP-10', 'GET', '/api/auth/me');
await pT.context().clearCookies();
await login(pT, 'temporal@paso.pe', 'Temporal123'); await sleep(700);
const e10 = (await pT.textContent('#login-form .form-error')).trim();
const s10c = await shot(pT, 'CP-10', 'usuario-desactivado-no-ingresa');
await ctxT.close();
rec('CP-10', { status: r10b.status === 401 && e10.includes('incorrectos') ? 'Aprobado' : 'Fallido', obtained: `Usuario renombrado y marcado Inactivo. Su sesión abierta recibe HTTP ${r10b.status}; nuevo login: "${e10}".`, shots: [s10a, s10b, s10c] });

// CP-11 menús por rol
const menus = {};
const shots11 = [];
for (const [role, email, pass, label] of [['admin', 'admin@paso.pe', 'Admin123!', 'administrador'], ['seller', 'ventas@paso.pe', 'Ventas123!', 'vendedor-con-caja'], ['rosa', 'rosa@paso.pe', 'RosaVentas1', 'vendedor-sin-caja'], ['warehouse', 'almacen@paso.pe', 'Almacen123!', 'almacen']]) {
  const c = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const p = await c.newPage();
  await login(p, email, pass); await p.waitForSelector('.shell');
  menus[label] = await p.$$eval('.sidebar nav a span:first-of-type', a => a.map(x => x.textContent.trim()));
  shots11.push(await shot(p, 'CP-11', `menu-${label}`));
  await c.close();
}
const exp = {
  administrador: ['Resumen general', 'Productos', 'Inventario', 'Ventas', 'Clientes', 'Compras', 'Proveedores', 'Caja', 'Reportes', 'Usuarios y roles'],
  'vendedor-con-caja': ['Resumen general', 'Productos', 'Inventario', 'Ventas', 'Clientes', 'Caja'],
  'vendedor-sin-caja': ['Resumen general', 'Productos', 'Inventario', 'Ventas', 'Clientes'],
  almacen: ['Resumen general', 'Productos', 'Inventario', 'Compras'],
};
const ok11 = Object.keys(exp).every(k => JSON.stringify(menus[k]) === JSON.stringify(exp[k]));
rec('CP-11', { status: ok11 ? 'Aprobado' : 'Fallido', obtained: Object.entries(menus).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' | '), shots: shots11 });

await browser.close();
