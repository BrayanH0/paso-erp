import { launch, login, loginAs, shot, api, apiShot, rec, goto, search, toastText, formErr, BASE, sleep } from './lib.mjs';
const { browser, context, page } = await launch();
const whCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } }); const wp = await whCtx.newPage();
await loginAs(page, 'admin'); await loginAs(wp, 'warehouse');
const B = async (p, cp) => (await api(p, cp, 'GET', '/api/bootstrap')).json;
let b = await B(page, 'CP-28');
const camp = b.products.find(p => p.sku === 'PASO-CAMPUS-40-AZUL');

// CP-28 alta de proveedor
await goto(page, 'suppliers');
const s28a = await shot(page, 'CP-28', 'proveedores-antes');
await page.click('[data-action=new-supplier]');
await page.fill('#modal input[name=name]', 'Calzados del Norte SAC');
await page.fill('#modal input[name=document]', '20444444441');
await page.fill('#modal input[name=phone]', '999 888 777');
await page.fill('#modal input[name=email]', 'compras@calzadosnorte.example');
await page.fill('#modal input[name=contact]', 'Julia Paredes');
await page.click('#modal button[type=submit]'); const t28 = await toastText(page);
const s28b = await shot(page, 'CP-28', 'proveedores-despues');
b = await B(page, 'CP-28');
const sup = b.suppliers.find(s => s.name === 'Calzados del Norte SAC');
await page.click(`[data-action=edit-supplier][data-id="${sup.id}"]`);
await page.fill('#modal input[name=phone]', '999 888 000');
await page.click('#modal button[type=submit]'); await toastText(page);
const sup2 = (await B(page, 'CP-28')).suppliers.find(s => s.id === sup.id);
const s28c = await shot(page, 'CP-28', 'proveedor-editado');
rec('CP-28', { status: sup && sup2.phone === '999 888 000' ? 'Aprobado' : 'Fallido', obtained: `"${t28}". Proveedor id ${sup?.id} con RUC ${sup?.document}; edición de teléfono 999 888 777 → ${sup2.phone}.`, shots: [s28a, s28b, s28c] });

// CP-29 proveedor inválido
await page.click('[data-action=new-supplier]');
await page.fill('#modal input[name=name]', 'Proveedor correo malo');
await page.fill('#modal input[name=email]', 'correo-sin-arroba');
await page.click('#modal button[type=submit]'); await sleep(300);
const vm29 = await page.$eval('#modal input[name=email]', i => i.validationMessage);
const s29a = await shot(page, 'CP-29', 'correo-invalido-bloqueado');
await page.click('#modal [data-action=close-modal]');
const c29 = [['Nombre vacío', await api(page, 'CP-29', 'POST', '/api/suppliers', { name: '' }), '{"name":""}'],
  ['Correo inválido', await api(page, 'CP-29', 'POST', '/api/suppliers', { name: 'Prov', email: 'correo-sin-arroba' }), '{"email":"correo-sin-arroba"}']];
const s29b = await apiShot(context, 'CP-29', 'proveedor-invalido-api', 'Alta de proveedor con datos inválidos', c29);
rec('CP-29', { status: vm29 && c29.every(([, r]) => r.status === 400) ? 'Aprobado' : 'Fallido', obtained: `Formulario: "${vm29}". API: ${c29.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; ')}.`, shots: [s29a, s29b] });

// CP-30 compra pendiente de Campus: 3 × S/ 90
await goto(page, 'inventory'); await search(page, 'Campus');
const s30a = await shot(page, 'CP-30', 'inventario-antes-campus-5');
await goto(page, 'purchases');
await page.click('[data-action=new-purchase]');
await page.selectOption('#modal select[name=supplier_id]', String(sup.id));
await page.fill('#modal input[name=note]', 'Reposición Campus');
await page.selectOption('#modal select[name=product_id]', String(camp.id));
await page.fill('#modal input[name=quantity]', '3');
await page.fill('#modal input[name=unit_cost]', '90');
await sleep(200);
const total30 = (await page.textContent('#purchase-total')).trim();
const s30b = await shot(page, 'CP-30', 'formulario-compra-total-270');
await page.click('#modal button[type=submit]'); const t30 = await toastText(page);
const s30c = await shot(page, 'CP-30', 'compra-por-recibir');
b = await B(page, 'CP-30');
const pur = b.purchases.find(p => p.supplier_id === sup.id);
const campAfter = b.products.find(p => p.id === camp.id);
await goto(page, 'inventory'); await search(page, 'Campus');
const s30d = await shot(page, 'CP-30', 'inventario-despues-sigue-5');
rec('CP-30', { status: pur?.total === 27000 && pur.status === 'pending' && campAfter.stock === 5 ? 'Aprobado' : 'Fallido', obtained: `Total mostrado ${total30}; "${t30}". Compra C-${String(pur?.id).padStart(4, '0')}: total S/ ${pur?.total / 100}, estado ${pur?.status}. Stock Campus ${camp.stock} → ${campAfter.stock}.`, shots: [s30a, s30b, s30c, s30d], purchaseId: pur?.id });

// CP-31 compra con varias líneas
const asics = b.products.find(p => p.sku === 'AS-GEL-42-B'), nb = b.products.find(p => p.sku === 'NB-550-42-G');
await goto(page, 'purchases');
await page.click('[data-action=new-purchase]');
await page.selectOption('#modal select[name=supplier_id]', '2');
await page.selectOption('#modal .purchase-line:nth-child(1) select', String(asics.id));
await page.fill('#modal .purchase-line:nth-child(1) input[name=quantity]', '2');
await page.fill('#modal .purchase-line:nth-child(1) input[name=unit_cost]', '230');
await page.click('#modal [data-action=add-purchase-line]');
await page.selectOption('#modal .purchase-line:nth-child(2) select', String(nb.id));
await page.fill('#modal .purchase-line:nth-child(2) input[name=quantity]', '4');
await page.fill('#modal .purchase-line:nth-child(2) input[name=unit_cost]', '285.50');
await sleep(200);
const total31 = (await page.textContent('#purchase-total')).trim();
const s31a = await shot(page, 'CP-31', 'compra-dos-lineas');
await page.click('#modal button[type=submit]'); await toastText(page);
b = await B(page, 'CP-31');
const pur2 = b.purchases.find(p => p.supplier_id === 2 && p.status === 'pending');
const s31b = await shot(page, 'CP-31', 'compra-dos-lineas-registrada');
rec('CP-31', { status: pur2?.total === 160200 && pur2.quantity === 6 ? 'Aprobado' : 'Fallido', obtained: `Total en pantalla ${total31}; guardado S/ ${pur2?.total / 100} (esperado 2×230 + 4×285.50 = 1 602.00), ${pur2?.quantity} pares.`, shots: [s31a, s31b], purchase2: pur2?.id });

// CP-32 compras inválidas
await page.click('[data-action=new-purchase]');
await page.click('#modal button[type=submit]'); await sleep(300);
const vm32 = await page.$eval('#modal select[name=supplier_id]', i => i.validationMessage);
const s32a = await shot(page, 'CP-32', 'compra-sin-proveedor-bloqueada');
await page.click('#modal [data-action=close-modal]');
const inact = b.products.find(p => p.sku === 'QA-INACT-41');
const c32 = [
  ['Costo unitario 0', await api(page, 'CP-32', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: camp.id, quantity: 1, unit_cost: 0 }] }), 'unit_cost: 0'],
  ['Sin líneas', await api(page, 'CP-32', 'POST', '/api/purchases', { supplier_id: 1, items: [] }), 'items: []'],
  ['Misma variante en dos líneas', await api(page, 'CP-32', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: camp.id, quantity: 1, unit_cost: 9 }, { product_id: camp.id, quantity: 2, unit_cost: 9 }] })],
  ['Variante inactiva', await api(page, 'CP-32', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: inact.id, quantity: 1, unit_cost: 9 }] })],
  ['Proveedor inexistente', await api(page, 'CP-32', 'POST', '/api/purchases', { supplier_id: 999, items: [{ product_id: camp.id, quantity: 1, unit_cost: 9 }] })],
  ['Cantidad 0', await api(page, 'CP-32', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: camp.id, quantity: 0, unit_cost: 9 }] })]];
const s32b = await apiShot(context, 'CP-32', 'compras-invalidas-api', 'Compras con datos inválidos (administrador)', c32);
rec('CP-32', { status: vm32 && c32.every(([, r]) => r.status >= 400 && r.status < 500) ? 'Aprobado' : 'Fallido', obtained: `Formulario sin proveedor: "${vm32}". API: ${c32.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; ')}.`, shots: [s32a, s32b] });

// CP-33 recepción por almacén
await goto(wp, 'purchases');
const s33a = await shot(wp, 'CP-33', 'almacen-compras-pendientes');
await wp.click(`[data-action=receive-purchase][data-id="${pur.id}"]`);
await wp.waitForSelector('#modal[open]');
const s33b = await shot(wp, 'CP-33', 'confirmar-recepcion');
await wp.click('#modal button[type=submit]'); const t33 = await toastText(wp);
const s33c = await shot(wp, 'CP-33', 'compra-recibida');
await goto(wp, 'inventory'); await search(wp, 'Campus');
const s33d = await shot(wp, 'CP-33', 'inventario-despues-campus-8');
b = await B(page, 'CP-33');
const c33 = b.products.find(p => p.id === camp.id), p33 = b.purchases.find(p => p.id === pur.id);
const mv33 = b.stockMovements.find(m => m.purchase_id === pur.id);
const btnLeft = await wp.$(`[data-action=receive-purchase][data-id="${pur.id}"]`);
rec('CP-33', { status: c33.stock === 8 && p33.status === 'received' && mv33?.quantity === 3 && c33.cost === 9000 ? 'Aprobado' : 'Fallido', obtained: `"${t33}". Stock Campus 5 → ${c33.stock}; estado ${p33.status}; movimiento +${mv33?.quantity} "${mv33?.reason}"; costo S/ ${c33.cost / 100}.`, shots: [s33a, s33b, s33c, s33d] });

// CP-34 segunda recepción
await goto(wp, 'purchases');
const btn = await wp.$(`[data-action=receive-purchase][data-id="${pur.id}"]`);
const s34a = await shot(wp, 'CP-34', 'sin-boton-recibir');
const r34 = await api(wp, 'CP-34', 'POST', `/api/purchases/${pur.id}/receive`, {});
const c34 = (await B(page, 'CP-34')).products.find(p => p.id === camp.id);
const s34b = await apiShot(context, 'CP-34', 'segunda-recepcion-409', 'Segunda recepción de la misma compra', [[`POST /api/purchases/${pur.id}/receive`, r34]]);
rec('CP-34', { status: !btn && r34.status === 409 && c34.stock === 8 ? 'Aprobado' : 'Fallido', obtained: `Botón "Recibir" visible: ${!!btn}. API: HTTP ${r34.status} "${r34.json.error}". Stock se mantiene en ${c34.stock}.`, shots: [s34a, s34b] });

// CP-35 recepción de la compra con dos líneas (administrador)
await goto(page, 'purchases');
await page.click(`[data-action=receive-purchase][data-id="${pur2.id}"]`); await page.waitForSelector('#modal[open]');
await page.click('#modal button[type=submit]'); await toastText(page);
b = await B(page, 'CP-35');
const a2 = b.products.find(p => p.id === asics.id), n2 = b.products.find(p => p.id === nb.id);
await goto(page, 'inventory'); await search(page, '42');
const s35 = await shot(page, 'CP-35', 'stock-despues-recepcion-dos-lineas');
rec('CP-35', { status: a2.stock === asics.stock + 2 && n2.stock === nb.stock + 4 && n2.cost === 28550 ? 'Aprobado' : 'Fallido', obtained: `Asics Gel-1130 42: ${asics.stock} → ${a2.stock}; New Balance 550 42: ${nb.stock} → ${n2.stock}; costo NB actualizado a S/ ${n2.cost / 100}.`, shots: [s35] });

// CP-36 riesgo: recibir una compra cuya variante se desactivó después de registrarla
const rTmp = await api(page, 'CP-36', 'POST', '/api/products', { sku: 'QA-DESACT-RECEP', brand: 'QA', model: 'Desactivada antes de recibir', category: 'Running', size: '41', color: 'Gris', cost: 50, price: 90, min_stock: 1, initial_stock: 1 });
const rP = await api(page, 'CP-36', 'POST', '/api/purchases', { supplier_id: 1, items: [{ product_id: rTmp.json.id, quantity: 4, unit_cost: 50 }] });
const rD = await api(page, 'CP-36', 'PUT', `/api/products/${rTmp.json.id}`, { sku: 'QA-DESACT-RECEP', brand: 'QA', model: 'Desactivada antes de recibir', category: 'Running', size: '41', color: 'Gris', cost: 50, price: 90, min_stock: 1, active: 0 });
const rR = await api(page, 'CP-36', 'POST', `/api/purchases/${rP.json.id}/receive`, {});
const pTmp = (await B(page, 'CP-36')).products.find(p => p.id === rTmp.json.id);
const s36 = await apiShot(context, 'CP-36', 'recepcion-de-variante-inactiva', 'Compra registrada → variante desactivada → recepción', [['1. POST /api/purchases (4 pares)', rP], ['2. PUT /api/products (active: 0)', rD], ['3. POST /api/purchases/:id/receive', rR], ['4. Estado final de la variante', { status: 200, json: { sku: pTmp.sku, active: pTmp.active, stock: pTmp.stock } }]]);
rec('CP-36', { status: rR.status >= 400 ? 'Aprobado' : 'Fallido', obtained: `La recepción responde HTTP ${rR.status}; la variante inactiva queda con stock ${pTmp.stock} (activo=${pTmp.active}). El alta de compras sí rechaza variantes inactivas (CP-32), pero la recepción no lo comprueba.`, shots: [s36] });

await browser.close();
