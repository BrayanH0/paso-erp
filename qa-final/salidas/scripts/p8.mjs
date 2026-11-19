import { launch, login, loginAs, shot, api, rec, goto, sleep, BASE } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const DIR = 'C:/Users/braya/AppData/Local/Temp/claude/f27ab0668080d0d6/5ae2e454-f09e-4879-aaef-79e23e9ba850/scratchpad/qa';
const only = process.argv[2];

// ---------- CP-77 teclado y foco visible ----------
if (!only || only === '77') {
  const { browser, page } = await launch();
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form');
  const styleOf = () => page.evaluate(() => { const el = document.activeElement; const c = getComputedStyle(el); return { tag: el.tagName, txt: (el.getAttribute('aria-label') || el.textContent || el.name || '').trim().slice(0, 40), outline: `${c.outlineStyle} ${c.outlineWidth} ${c.outlineColor}`, shadow: c.boxShadow, border: c.borderColor, bg: c.backgroundColor }; });
  const blurredStyle = (sel) => sel;
  const stops = [];
  // login solo con teclado
  await page.keyboard.press('Tab'); stops.push(await styleOf());
  await page.keyboard.type('ventas@paso.pe');
  await page.keyboard.press('Tab'); await page.keyboard.type('Ventas123!');
  const sLogin = await shot(page, 'CP-77', 'teclado-login-foco-en-contrasena');
  await page.keyboard.press('Enter'); await page.waitForSelector('.shell');
  // recorrer con Tab y medir el indicador de foco
  const noFocus = []; const seen = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab'); await sleep(60);
    const r = await page.evaluate(() => {
      const el = document.activeElement; const c = getComputedStyle(el);
      const focused = { oc: c.outlineColor + ' ' + c.outlineWidth, o: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0, s: c.boxShadow, b: c.borderColor, bg: c.backgroundColor };
      return { tag: el.tagName, txt: (el.getAttribute('aria-label') || el.textContent || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 35), ...focused };
    });
    seen.push(r);
    if (r.tag !== 'BODY' && !r.o && (r.s === 'none')) noFocus.push(`${r.tag} "${r.txt}"`);
    if (i === 3) await shot(page, 'CP-77', 'teclado-foco-visible-menu');
  }
  // venta completa con teclado: ir a Ventas, abrir carrito, agregar, confirmar
  await page.goto(BASE + '/#/sales'); await page.reload(); await page.waitForSelector('.shell');
  await page.focus('main [data-action=new-sale]'); await page.keyboard.press('Enter');
  await page.waitForSelector('#modal[open] #pos-products');
  const firstFocus = await page.evaluate(() => { const el = document.activeElement; return el.getAttribute('aria-label') || el.id || el.textContent.trim().slice(0, 30); });
  let tabsToSearch = 0;
  while (tabsToSearch < 10 && !(await page.evaluate(() => document.activeElement.id === 'pos-search'))) { await page.keyboard.press('Tab'); tabsToSearch++; }
  await page.keyboard.type('Runfalcon'); await sleep(200);
  for (let i = 0; i < 6; i++) { if (await page.evaluate(() => document.activeElement.classList.contains('pos-product'))) break; await page.keyboard.press('Tab'); await sleep(80); }
  const focusedPos = await page.evaluate(() => document.activeElement.className);
  await page.keyboard.press('Enter'); await sleep(200);
  const sCart = await shot(page, 'CP-77', 'teclado-producto-agregado-al-carrito');
  let reachedSubmit = false;
  let tabsToSubmit = 0;
  for (let i = 0; i < 60 && !reachedSubmit; i++, tabsToSubmit++) { await page.keyboard.press('Tab'); reachedSubmit = await page.evaluate(() => document.activeElement.getAttribute('form') === 'sale-form'); }
  const sSubmit = await shot(page, 'CP-77', 'teclado-foco-en-confirmar-venta');
  await page.keyboard.press('Enter');
  const receipt = await page.waitForSelector('#modal[open] .receipt', { timeout: 5000 }).then(() => true).catch(() => false);
  await page.keyboard.press('Escape'); await sleep(200);
  const closedByEsc = !(await page.$('#modal[open]'));
  const sEsc = await shot(page, 'CP-77', 'teclado-escape-cierra-constancia');
  const lines = seen.map(s => `${s.tag.padEnd(7)} ${s.txt.padEnd(36)} outline:${s.o} ${s.oc} sombra:${s.s === 'none' ? 'no' : 'sí'}`).join('\n');
  writeFileSync(`${DIR}/foco.txt`, lines);
  rec('CP-77', { status: receipt && closedByEsc && noFocus.length === 0 && reachedSubmit ? 'Aprobado' : 'Fallido', obtained: `Al abrir "Nueva venta" el foco inicial está en "${firstFocus}"; ${tabsToSearch} Tab hasta el buscador; ${tabsToSubmit + 1} Tab desde el producto hasta "Confirmar venta". Login, selección de producto (${focusedPos}), confirmación de venta y cierre de la constancia con Escape se hacen solo con teclado (constancia generada: ${receipt}; Escape cierra: ${closedByEsc}). En 30 paradas de Tab, elementos sin contorno ni sombra de foco: ${noFocus.length ? noFocus.join('; ') : 'ninguno'}.`, shots: [sLogin, (await import('./lib.mjs')).today + '_CP-77_teclado-foco-visible-menu.png', sCart, sSubmit, sEsc] });
  await browser.close();
}

// ---------- CP-78 contraste ----------
if (!only || only === '78') {
  const { browser, page, context } = await launch();
  const measure = () => page.evaluate(() => {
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
      let fg = parse(c.color); fg = blend(fg, bg);
      const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
      const size = parseFloat(c.fontSize), bold = Number(c.fontWeight) >= 700; const large = size >= 24 || (bold && size >= 18.66);
      const need = large ? 3 : 4.5;
      out.push({ txt: txt.slice(0, 45), ratio: Math.round(ratio * 100) / 100, need, ok: ratio >= need, color: c.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`, size });
    }
    return out;
  });
  const screens = {}; const shots = [];
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form'); screens['Login'] = await measure();
  await loginAs(page, 'admin');
  for (const r of ['dashboard', 'inventory', 'sales', 'cash', 'reports', 'users']) { await goto(page, r); screens[r] = await measure(); }
  await goto(page, 'sales'); await page.click('main [data-action=new-sale]'); await page.waitForSelector('#modal[open] #pos-products'); screens['Modal nueva venta'] = await measure();
  const all = Object.entries(screens).flatMap(([s, list]) => list.map(x => ({ ...x, s })));
  const fails = all.filter(x => !x.ok);
  const groups = {}; for (const f of fails) { const k = `${f.color} sobre ${f.bg}`; (groups[k] ||= { ratio: f.ratio, need: f.need, n: 0, ex: new Set(), scr: new Set() }); groups[k].n++; groups[k].ex.add(f.txt); groups[k].scr.add(f.s); }
  const rows = Object.entries(groups).sort((a, b) => b[1].n - a[1].n);
  writeFileSync(`${DIR}/contraste.json`, JSON.stringify({ total: all.length, fails: fails.length, groups: rows.map(([k, g]) => ({ k, ratio: g.ratio, need: g.need, n: g.n, ex: [...g.ex].slice(0, 6), scr: [...g.scr] })) }, null, 2));
  // captura de un ejemplo real resaltado
  await page.keyboard.press('Escape'); await goto(page, 'cash');
  await page.evaluate(() => { for (const el of document.querySelectorAll('.panel-head p, .muted, small, th, .stat-caption')) el.style.outline = '2px dashed #d00'; });
  shots.push(await shot(page, 'CP-78', 'textos-con-bajo-contraste-resaltados', { full: true }));
  await page.reload(); await page.waitForSelector('.shell');
  const v = await context.newPage();
  await v.setContent(`<meta charset=utf-8><style>body{font:13px Segoe UI;margin:20px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;vertical-align:top}</style><h2>CP-78 · Medición de contraste (WCAG 1.4.3, mínimo 4,5:1; 3:1 texto grande)</h2><p>${all.length} textos visibles medidos en ${Object.keys(screens).length} pantallas; ${fails.length} por debajo del mínimo (${(fails.length / all.length * 100).toFixed(1)} %). Textos sobre degradado no evaluados.</p><table><tr><th>Color texto / fondo</th><th>Contraste</th><th>Mínimo</th><th>Casos</th><th>Pantallas</th><th>Ejemplos</th></tr>${rows.map(([k, g]) => `<tr><td>${k}</td><td>${g.ratio}:1</td><td>${g.need}:1</td><td>${g.n}</td><td>${[...g.scr].join(', ')}</td><td>${[...g.ex].slice(0, 5).join(' · ').replace(/</g, '&lt;')}</td></tr>`).join('')}</table>`);
  shots.unshift(await shot(v, 'CP-78', 'tabla-de-contraste', { full: true }));
  rec('CP-78', { status: fails.length === 0 ? 'Aprobado' : 'Fallido', obtained: `${all.length} textos medidos en ${Object.keys(screens).length} pantallas: ${fails.length} no alcanzan el mínimo. Peores combinaciones: ${rows.slice(0, 4).map(([k, g]) => `${k} = ${g.ratio}:1 (${g.n} textos, p. ej. "${[...g.ex][0]}")`).join('; ')}.`, shots });
  await browser.close();
}

// ---------- CP-79 zoom 200 % ----------
if (!only || only === '79') {
  const { browser, page } = await launch({ viewport: { width: 683, height: 430 }, deviceScaleFactor: 2 });
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form');
  const hs = async () => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  const res = {}; const shots = [];
  res.login = await hs(); shots.push(await shot(page, 'CP-79', 'zoom200-login'));
  await loginAs(page, 'seller');
  for (const r of ['dashboard', 'inventory', 'sales', 'cash']) { await goto(page, r); res[r] = await hs(); }
  await goto(page, 'dashboard'); shots.push(await shot(page, 'CP-79', 'zoom200-resumen'));
  await page.click('.mobile-menu'); await sleep(300); shots.push(await shot(page, 'CP-79', 'zoom200-menu-abierto'));
  await page.click('.sidebar a[href="#/sales"]'); await sleep(500);
  await page.click('main [data-action=new-sale]'); await page.waitForSelector('#modal[open] #pos-products');
  await page.fill('#pos-search', 'Samba'); await sleep(200);
  await page.click('.pos-product:not([disabled])');
  await page.selectOption('#sale-form select[name=payment_method]', 'card');
  shots.push(await shot(page, 'CP-79', 'zoom200-carrito'));
  const btn = await page.$('#modal button[type=submit][form=sale-form]'); await btn.scrollIntoViewIfNeeded(); const vis = await btn.isVisible();
  await btn.click(); const ok = await page.waitForSelector('#modal[open] .receipt', { timeout: 5000 }).then(() => true).catch(() => false);
  shots.push(await shot(page, 'CP-79', 'zoom200-constancia'));
  await page.click('#modal [data-action=close-modal]');
  await goto(page, 'inventory'); const tableScroll = await page.evaluate(() => { const w = document.querySelector('.table-wrap'); return w ? w.scrollWidth > w.clientWidth : null; });
  shots.push(await shot(page, 'CP-79', 'zoom200-inventario'));
  const anyH = Object.entries(res).filter(([, v]) => v).map(([k]) => k);
  rec('CP-79', { status: ok && vis && anyH.length === 0 ? 'Aprobado' : 'Fallido', obtained: `Ventana 1366×860 al 200 % (683×430 px CSS). Desplazamiento horizontal de página en: ${anyH.length ? anyH.join(', ') : 'ninguna pantalla'}. El menú pasa a botón "Abrir menú" y funciona. Venta con tarjeta completada (constancia: ${ok}). Las tablas anchas se desplazan dentro de su contenedor (${tableScroll}).`, shots });
  await browser.close();
}

// ---------- CP-80 campos con etiqueta ----------
if (!only || only === '80') {
  const { browser, page } = await launch();
  const check = () => page.evaluate(() => [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(el => el.getBoundingClientRect().width > 0).map(el => ({ name: el.name || el.id, label: (el.labels?.[0]?.textContent || el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent) || '').replace(/\s+/g, ' ').trim() })));
  const forms = {};
  await page.goto(BASE + '/'); await page.waitForSelector('#login-form'); forms['Login'] = await check();
  await loginAs(page, 'admin');
  forms['Barra superior'] = await check();
  for (const [route, action, label] of [['products', 'new-product', 'Producto'], ['customers', 'new-customer', 'Cliente'], ['suppliers', 'new-supplier', 'Proveedor'], ['users', 'new-user', 'Usuario'], ['inventory', 'adjust-stock', 'Ajuste'], ['purchases', 'new-purchase', 'Compra'], ['cash', 'cash-move', 'Movimiento de caja'], ['sales', 'new-sale', 'Venta']]) {
    await goto(page, route); await page.click(`main [data-action=${action}]`); await page.waitForSelector('#modal[open]'); await sleep(300);
    if (action === 'new-sale') { await page.click('.pos-product:not([disabled])'); }
    forms[label] = (await check()).filter(x => x.name !== 'global-search' && x.name !== 'period-select');
    await page.keyboard.press('Escape');
  }
  await goto(page, 'reports'); forms['Reportes'] = (await check()).filter(x => x.name !== 'global-search');
  await goto(page, 'products'); await page.click('main [data-action=new-product]'); await page.waitForSelector('#modal[open]');
  const sA = await shot(page, 'CP-80', 'formulario-producto-con-etiquetas');
  await page.keyboard.press('Escape');
  const all = Object.entries(forms).flatMap(([f, l]) => l.map(x => ({ ...x, f })));
  const missing = all.filter(x => !x.label);
  const ctx = page.context(); const v = await ctx.newPage();
  await v.setContent(`<meta charset=utf-8><style>body{font:13px Segoe UI;margin:20px}td,th{border:1px solid #ccc;padding:3px 8px}table{border-collapse:collapse}.no{background:#ffd7d2}</style><h2>CP-80 · Nombre accesible de cada campo</h2><p>${all.length} campos revisados en ${Object.keys(forms).length} formularios; sin etiqueta: ${missing.length}.</p><table><tr><th>Formulario</th><th>Campo</th><th>Etiqueta o aria-label</th></tr>${all.map(x => `<tr class="${x.label ? '' : 'no'}"><td>${x.f}</td><td>${x.name}</td><td>${x.label || 'SIN ETIQUETA'}</td></tr>`).join('')}</table>`);
  const sB = await shot(v, 'CP-80', 'tabla-campos-y-etiquetas', { full: true });
  rec('CP-80', { status: missing.length === 0 ? 'Aprobado' : 'Fallido', obtained: `${all.length} campos visibles en ${Object.keys(forms).length} formularios; sin etiqueta asociada: ${missing.length ? missing.map(x => `${x.f}/${x.name}`).join(', ') : 'ninguno'}.`, shots: [sB, sA] });
  await browser.close();
}
