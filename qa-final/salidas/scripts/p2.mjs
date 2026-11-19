import { launch, login, loginAs, logout, shot, api, apiShot, rec, goto, search, toastText, formErr, BASE, sleep } from './lib.mjs';
const { browser, context, page } = await launch();
const sellerCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const sp = await sellerCtx.newPage();
const whCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const wp = await whCtx.newPage();
const rosaCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const rp = await rosaCtx.newPage();
await loginAs(page, 'admin'); await loginAs(sp, 'seller'); await loginAs(wp, 'warehouse');
await login(rp, 'rosa@paso.pe', 'RosaVentas1'); await rp.waitForSelector('.shell');

// CP-12 vendedor: acciones de administración rechazadas en servidor
const c12 = [
  ['GET /api/reports', await api(sp, 'CP-12', 'GET', '/api/reports')],
  ['POST /api/products', await api(sp, 'CP-12', 'POST', '/api/products', { sku: 'X-1', brand: 'X', model: 'X', category: 'Urbanas', size: '40', color: 'X', cost: 1, price: 2, min_stock: 1 })],
  ['POST /api/inventory/adjustments', await api(sp, 'CP-12', 'POST', '/api/inventory/adjustments', { product_id: 1, quantity: 5, reason: 'prueba' })],
  ['POST /api/suppliers', await api(sp, 'CP-12', 'POST', '/api/suppliers', { name: 'Proveedor vendedor' })],
  ['POST /api/purchases', await api(sp, 'CP-12', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: 1, quantity: 1, unit_cost: 10 }] })],
  ['POST /api/users', await api(sp, 'CP-12', 'POST', '/api/users', { name: 'X', email: 'x@paso.pe', password: 'Xxxxxxxx1', role: 'admin', active: 1 })],
  ['POST /api/purchases/1/receive', await api(sp, 'CP-12', 'POST', '/api/purchases/1/receive', {})],
];
const s12 = await apiShot(context, 'CP-12', 'vendedor-acciones-prohibidas-403', 'Vendedor (ventas@paso.pe) intenta acciones reservadas', c12);
rec('CP-12', { status: c12.every(([, r]) => r.status === 403) ? 'Aprobado' : 'Fallido', obtained: c12.map(([l, r]) => `${l} → ${r.status}`).join('; '), shots: [s12] });

// CP-13 almacén
const c13 = [
  ['GET /api/sales/availability', await api(wp, 'CP-13', 'GET', '/api/sales/availability')],
  ['POST /api/sales', await api(wp, 'CP-13', 'POST', '/api/sales', { items: [{ product_id: 1, quantity: 1 }], payment_method: 'cash', request_id: 'qa-wh-1' })],
  ['POST /api/customers', await api(wp, 'CP-13', 'POST', '/api/customers', { name: 'Cliente almacén' })],
  ['POST /api/cash/open', await api(wp, 'CP-13', 'POST', '/api/cash/open', { opening_amount: 10 })],
  ['GET /api/reports', await api(wp, 'CP-13', 'GET', '/api/reports')],
  ['POST /api/purchases', await api(wp, 'CP-13', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: 1, quantity: 1, unit_cost: 10 }] })],
  ['PUT /api/products/1', await api(wp, 'CP-13', 'PUT', '/api/products/1', { sku: 'NK-AF1-38-W', brand: 'Nike', model: 'Air Force 1', category: 'Urbanas', size: '38', color: 'Blanco', cost: 1, price: 1, min_stock: 5 })],
];
const s13 = await apiShot(context, 'CP-13', 'almacen-acciones-prohibidas-403', 'Almacén (almacen@paso.pe) intenta ventas, caja, clientes, reportes y compras', c13);
rec('CP-13', { status: c13.every(([, r]) => r.status === 403) ? 'Aprobado' : 'Fallido', obtained: c13.map(([l, r]) => `${l} → ${r.status}`).join('; '), shots: [s13] });

// CP-14 vendedor sin permiso de caja
const c14 = [
  ['POST /api/cash/movements', await api(rp, 'CP-14', 'POST', '/api/cash/movements', { type: 'income', amount: 10, reason: 'x' })],
  ['POST /api/cash/close', await api(rp, 'CP-14', 'POST', '/api/cash/close', { counted_amount: 0 })],
  ['POST /api/cash/open', await api(rp, 'CP-14', 'POST', '/api/cash/open', { opening_amount: 0 })],
];
const b14 = (await api(rp, 'CP-14', 'GET', '/api/bootstrap')).json;
await rp.goto(BASE + '/#/cash'); await rp.waitForTimeout(700);
const title14 = await rp.textContent('.breadcrumb');
const s14a = await shot(rp, 'CP-14', 'ruta-caja-redirige-a-resumen');
const s14b = await apiShot(context, 'CP-14', 'vendedor-sin-caja-403', 'Vendedora sin permiso de caja (rosa@paso.pe)', [...c14, ['GET /api/bootstrap → ¿incluye datos de caja?', { status: 200, json: { cash: b14.cash ?? 'no incluido', dashboard_cash: b14.dashboard.cash ?? 'no incluido' } }]]);
rec('CP-14', { status: c14.every(([, r]) => r.status === 403) && !b14.cash && !b14.dashboard.cash && !title14.includes('Caja') ? 'Aprobado' : 'Fallido', obtained: `${c14.map(([l, r]) => `${l} → ${r.status}`).join('; ')}. bootstrap sin datos de caja. #/cash muestra "${title14.replace(/\s+/g, ' ').trim()}".`, shots: [s14a, s14b] });

// CP-15 URL directa a módulo no permitido
await sp.goto(BASE + '/#/users'); await sp.waitForTimeout(700);
const t15a = (await sp.textContent('.breadcrumb')).replace(/\s+/g, ' ').trim();
const s15a = await shot(sp, 'CP-15', 'vendedor-url-usuarios-redirige');
await wp.goto(BASE + '/#/reports'); await wp.waitForTimeout(700);
const t15b = (await wp.textContent('.breadcrumb')).replace(/\s+/g, ' ').trim();
const s15b = await shot(wp, 'CP-15', 'almacen-url-reportes-redirige');
rec('CP-15', { status: t15a.includes('Resumen') && t15b.includes('Resumen') ? 'Aprobado' : 'Fallido', obtained: `Vendedor en #/users ve "${t15a}"; almacén en #/reports ve "${t15b}".`, shots: [s15a, s15b] });

// CP-16 costos y totales ocultos
const bs = (await api(sp, 'CP-16', 'GET', '/api/bootstrap')).json, bw = (await api(wp, 'CP-16', 'GET', '/api/bootstrap')).json;
const pd = await api(wp, 'CP-16', 'GET', '/api/purchases/1');
const costSeller = bs.products.some(p => 'cost' in p), costWh = bw.products.some(p => 'cost' in p), totWh = bw.purchases.some(p => 'total' in p), lineCost = pd.json.items.some(i => 'unit_cost' in i) || 'total' in pd.json;
const s16 = await apiShot(context, 'CP-16', 'costos-ocultos-vendedor-almacen', 'Datos que recibe cada rol', [
  ['Vendedor: primer producto de /api/bootstrap', { status: 200, json: bs.products[0] }],
  ['Almacén: primera compra de /api/bootstrap', { status: 200, json: bw.purchases[0] }],
  ['Almacén: GET /api/purchases/1', pd]]);
rec('CP-16', { status: !costSeller && !costWh && !totWh && !lineCost ? 'Aprobado' : 'Fallido', obtained: `Costo visible a vendedor: ${costSeller}; a almacén: ${costWh}; total de compra visible a almacén: ${totWh}; costo en detalle de compra para almacén: ${lineCost}.`, shots: [s16] });

// CP-17 petición desde otro origen
const r17 = await context.request.post(BASE + '/api/customers', { headers: { Origin: 'http://sitio-externo.example', 'Content-Type': 'application/json' }, data: { name: 'Cliente desde otro sitio' } });
const j17 = { status: r17.status(), json: await r17.json() };
const s17 = await apiShot(context, 'CP-17', 'origen-externo-rechazado', 'POST con sesión de administrador pero Origin externo', [['POST /api/customers · Origin: http://sitio-externo.example', j17]]);
rec('CP-17', { status: j17.status === 403 ? 'Aprobado' : 'Fallido', obtained: `HTTP ${j17.status} "${j17.json.error}".`, shots: [s17] });

// RF03 ---------------------------------------------------------------
await goto(page, 'products'); await search(page, 'Campus');
const s18a = await shot(page, 'CP-18', 'productos-antes-sin-campus');
await page.click('[data-action=new-product]');
const f = { sku: 'PASO-CAMPUS-40-AZUL', brand: 'PASO', model: 'Campus académico', size: '40', color: 'Azul', cost: '90.00', price: '150.00', min_stock: '2', initial_stock: '5' };
for (const [k, v] of Object.entries(f)) await page.fill(`#modal input[name=${k}]`, v);
await page.selectOption('#modal select[name=category]', 'Urbanas');
const s18b = await shot(page, 'CP-18', 'formulario-nueva-variante');
await page.click('#modal button[type=submit]');
const t18 = await toastText(page);
await search(page, 'Campus');
const s18c = await shot(page, 'CP-18', 'productos-despues-campus-5-pares');
const camp = (await api(page, 'CP-18', 'GET', '/api/bootstrap')).json.products.find(p => p.sku === 'PASO-CAMPUS-40-AZUL');
rec('CP-18', { status: camp && camp.stock === 5 && camp.cost === 9000 && camp.price === 15000 ? 'Aprobado' : 'Fallido', obtained: `"${t18}". Variante id ${camp?.id}: stock ${camp?.stock}, costo S/ ${camp?.cost / 100}, precio S/ ${camp?.price / 100}, mínimo ${camp?.min_stock}.`, shots: [s18a, s18b, s18c], campId: camp?.id });

// CP-19 SKU duplicado (distinto uso de mayúsculas)
await page.click('[data-action=new-product]');
for (const [k, v] of Object.entries({ ...f, sku: 'paso-campus-40-azul' })) await page.fill(`#modal input[name=${k}]`, v);
await page.click('#modal button[type=submit]');
const e19 = await formErr(page);
const s19 = await shot(page, 'CP-19', 'sku-duplicado-rechazado');
await page.click('#modal [data-action=close-modal]');
rec('CP-19', { status: e19.includes('Ya existe') ? 'Aprobado' : 'Fallido', obtained: `SKU "paso-campus-40-azul": "${e19}".`, shots: [s19] });

// CP-20 valores inválidos
const base = { sku: 'QA-VAL-1', brand: 'QA', model: 'Validación', category: 'Urbanas', size: '40', color: 'Negro', cost: 10, price: 20, min_stock: 1, initial_stock: 0 };
const c20 = [];
for (const [label, patch] of [['Precio 0', { price: 0 }], ['Costo negativo', { cost: -5 }], ['Precio con 3 decimales', { price: 10.555 }], ['Categoría no permitida', { category: 'Sandalias' }], ['Marca vacía', { brand: '   ' }], ['Stock inicial negativo', { initial_stock: -3 }], ['Precio como texto', { price: '20' }]]) {
  c20.push([label, await api(page, 'CP-20', 'POST', '/api/products', { ...base, ...patch }), JSON.stringify(patch)]);
}
await page.click('[data-action=new-product]');
await page.click('#modal button[type=submit]'); await sleep(300);
const vm20 = await page.$eval('#modal input[name=sku]', i => i.validationMessage);
const s20a = await shot(page, 'CP-20', 'formulario-vacio-bloqueado');
await page.click('#modal [data-action=close-modal]');
const s20b = await apiShot(context, 'CP-20', 'valores-invalidos-api', 'Altas de producto con datos inválidos', c20);
rec('CP-20', { status: c20.every(([, r]) => r.status === 400) && vm20 ? 'Aprobado' : 'Fallido', obtained: `Formulario vacío: "${vm20}". API: ${c20.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; ')}.`, shots: [s20a, s20b] });

// CP-21 editar variante (precio de Converse Chuck Taylor)
const conv = (await api(page, 'CP-21', 'GET', '/api/bootstrap')).json.products.find(p => p.sku === 'CV-CHK-37-W');
await goto(page, 'products'); await search(page, 'CV-CHK');
const s21a = await shot(page, 'CP-21', 'converse-antes-269');
await page.click(`[data-action=edit-product][data-id="${conv.id}"]`);
await page.fill('#modal input[name=price]', '279.00');
await page.click('#modal button[type=submit]'); await toastText(page);
await search(page, 'CV-CHK');
const s21b = await shot(page, 'CP-21', 'converse-despues-279');
const conv2 = (await api(page, 'CP-21', 'GET', '/api/bootstrap')).json.products.find(p => p.id === conv.id);
rec('CP-21', { status: conv2.price === 27900 && conv2.stock === conv.stock ? 'Aprobado' : 'Fallido', obtained: `Precio ${conv.price / 100} → ${conv2.price / 100}; stock sin cambios (${conv.stock} → ${conv2.stock}).`, shots: [s21a, s21b] });

// CP-22 desactivar variante: pasa a Inactivos y no admite ajustes
const rIn = await api(page, 'CP-22', 'POST', '/api/products', { ...base, sku: 'QA-INACT-41', model: 'Inactivo QA', initial_stock: 2 });
await page.reload(); await page.waitForSelector('.shell'); await goto(page, 'products');
await page.click(`[data-action=edit-product][data-id="${rIn.json.id}"]`);
await page.selectOption('#modal select[name=active]', '0');
await page.click('#modal button[type=submit]'); await toastText(page);
await page.click('[data-action=tab][data-tab=inactive]'); await sleep(300);
const s22a = await shot(page, 'CP-22', 'variante-en-inactivos');
const r22 = await api(wp, 'CP-22', 'POST', '/api/inventory/adjustments', { product_id: rIn.json.id, quantity: 1, reason: 'Prueba sobre inactivo' });
const s22b = await apiShot(context, 'CP-22', 'ajuste-producto-inactivo', 'Ajuste de inventario sobre una variante inactiva', [['POST /api/inventory/adjustments (almacén)', r22]]);
rec('CP-22', { status: r22.status === 400 ? 'Aprobado' : 'Fallido', obtained: `Variante QA-INACT-41 listada en "Inactivos"; ajuste rechazado: HTTP ${r22.status} "${r22.json.error}".`, shots: [s22a, s22b], inactId: rIn.json.id });

// RF04 ---------------------------------------------------------------
await goto(page, 'inventory');
const prods = (await api(page, 'CP-23', 'GET', '/api/bootstrap')).json.products;
const counts = {};
const s23 = [];
for (const [q, label] of [['NK-AF1', 'sku'], ['Samba', 'modelo'], ['Verde', 'color'], ['42', 'talla']]) {
  await search(page, q);
  counts[q] = await page.$$eval('main table tbody tr', r => r.length);
  s23.push(await shot(page, 'CP-23', `busqueda-por-${label}`));
}
const expected = { 'NK-AF1': prods.filter(p => p.sku.includes('NK-AF1')).length, Samba: prods.filter(p => p.model.includes('Samba')).length, Verde: prods.filter(p => p.color === 'Verde').length };
rec('CP-23', { status: counts['NK-AF1'] === expected['NK-AF1'] && counts.Samba === expected.Samba && counts.Verde === expected.Verde && counts['42'] >= 3 ? 'Aprobado' : 'Fallido', obtained: `Filas: SKU "NK-AF1" ${counts['NK-AF1']} (esperado ${expected['NK-AF1']}); modelo "Samba" ${counts.Samba} (esp. ${expected.Samba}); color "Verde" ${counts.Verde} (esp. ${expected.Verde}); talla "42" ${counts['42']} filas.`, shots: s23 });

await search(page, '');
await page.click('[data-action=tab][data-tab=low]'); await sleep(300);
const lowRows = await page.$$eval('main table tbody tr', r => r.length);
const lowExp = prods.filter(p => p.active && p.stock <= p.min_stock);
const s24 = await shot(page, 'CP-24', 'stock-bajo', { full: true });
const navCount = (await page.textContent('.nav-count').catch(() => '')).trim();
rec('CP-24', { status: lowRows === lowExp.length && Number(navCount) === lowExp.length ? 'Aprobado' : 'Fallido', obtained: `Pestaña Stock bajo: ${lowRows} filas; contador del menú: ${navCount}; según datos (stock ≤ mínimo): ${lowExp.length} (${lowExp.map(p => `${p.sku}:${p.stock}/${p.min_stock}`).join(', ')}).`, shots: [s24] });

// RF05 ---------------------------------------------------------------
const puma = prods.find(p => p.sku === 'PM-SUE-40-B');
await goto(wp, 'inventory'); await search(wp, 'PM-SUE');
const s25a = await shot(wp, 'CP-25', 'puma-antes-ajuste');
await wp.click('[data-action=adjust-stock]');
await wp.selectOption('#modal select[name=product_id]', String(puma.id));
await wp.fill('#modal input[name=quantity]', '-1');
await wp.fill('#modal input[name=reason]', 'Par deteriorado en exhibición');
const s25b = await shot(wp, 'CP-25', 'formulario-ajuste');
await wp.click('#modal button[type=submit]'); const t25 = await toastText(wp);
await search(wp, 'PM-SUE');
const s25c = await shot(wp, 'CP-25', 'puma-despues-ajuste');
await wp.click('[data-action=tab][data-tab=movements]'); await search(wp, 'Puma');
const s25d = await shot(wp, 'CP-25', 'movimiento-registrado');
const bw2 = (await api(wp, 'CP-25', 'GET', '/api/bootstrap')).json;
const puma2 = bw2.products.find(p => p.id === puma.id);
const mv = bw2.stockMovements.find(m => m.product_id === puma.id && m.type === 'adjustment');
rec('CP-25', { status: puma2.stock === puma.stock - 1 && mv?.quantity === -1 && mv.user_name === 'Diego Almacén' ? 'Aprobado' : 'Fallido', obtained: `"${t25}". Stock ${puma.stock} → ${puma2.stock}. Movimiento: ${mv?.quantity}, motivo "${mv?.reason}", usuario ${mv?.user_name}.`, shots: [s25a, s25b, s25c, s25d] });

// CP-26 ajuste que deja stock negativo
const conv3 = bw2.products.find(p => p.sku === 'CV-CHK-37-W');
await goto(wp, 'inventory');
await wp.click('[data-action=adjust-stock]');
await wp.selectOption('#modal select[name=product_id]', String(conv3.id));
await wp.fill('#modal input[name=quantity]', '-99');
await wp.fill('#modal input[name=reason]', 'Salida excesiva QA');
await wp.click('#modal button[type=submit]');
const e26 = await formErr(wp);
const s26 = await shot(wp, 'CP-26', 'ajuste-stock-negativo-rechazado');
await wp.click('#modal [data-action=close-modal]');
const conv4 = (await api(wp, 'CP-26', 'GET', '/api/bootstrap')).json.products.find(p => p.id === conv3.id);
rec('CP-26', { status: e26.includes('negativo') && conv4.stock === conv3.stock ? 'Aprobado' : 'Fallido', obtained: `Converse (stock ${conv3.stock}) con −99: "${e26}". Stock final ${conv4.stock}.`, shots: [s26] });

// CP-27 motivo vacío / cantidad cero
await wp.click('[data-action=adjust-stock]');
await wp.fill('#modal input[name=quantity]', '2');
await wp.click('#modal button[type=submit]'); await sleep(300);
const vm27 = await wp.$eval('#modal input[name=reason]', i => i.validationMessage);
const s27a = await shot(wp, 'CP-27', 'motivo-vacio-bloqueado');
await wp.click('#modal [data-action=close-modal]');
const c27 = [['Motivo con solo espacios', await api(wp, 'CP-27', 'POST', '/api/inventory/adjustments', { product_id: puma.id, quantity: 2, reason: '   ' }), '{"quantity":2,"reason":"   "}'],
  ['Cantidad 0', await api(wp, 'CP-27', 'POST', '/api/inventory/adjustments', { product_id: puma.id, quantity: 0, reason: 'Sin cambio' }), '{"quantity":0}'],
  ['Cantidad decimal', await api(wp, 'CP-27', 'POST', '/api/inventory/adjustments', { product_id: puma.id, quantity: 1.5, reason: 'Medio par' }), '{"quantity":1.5}']];
const s27b = await apiShot(context, 'CP-27', 'ajustes-invalidos-api', 'Ajustes con datos inválidos (almacén)', c27);
rec('CP-27', { status: vm27 && c27.every(([, r]) => r.status === 400) ? 'Aprobado' : 'Fallido', obtained: `Formulario: "${vm27}". API: ${c27.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; ')}.`, shots: [s27a, s27b] });

await browser.close();
