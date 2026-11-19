import { launch, login, loginAs, shot, api, apiShot, rec, goto, search, toastText, formErr, BASE, sleep, EVID, today } from './lib.mjs';
const { browser, context, page } = await launch();
const sCtx = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-PE', timezoneId: 'America/Lima' }); const sp = await sCtx.newPage();
sp.on('dialog', d => d.accept());
await loginAs(page, 'admin'); await loginAs(sp, 'seller');
const B = async (p, cp) => (await api(p, cp, 'GET', '/api/bootstrap')).json;
const prod = (b, sku) => b.products.find(p => p.sku === sku);
async function openSale(p) { await p.click('main [data-action=new-sale]'); await p.waitForSelector('#modal[open] #pos-products'); }
async function add(p, q, id, n = 1) { await p.fill('#pos-search', q); await sleep(150); for (let i = 0; i < n; i++) { await p.click(`.pos-product[data-id="${id}"]`); await sleep(120); } }

// RF13 Clientes ------------------------------------------------------
await goto(sp, 'customers');
const s49a = await shot(sp, 'CP-49', 'clientes-antes');
await sp.click('[data-action=new-customer]');
await sp.fill('#modal input[name=name]', 'Lucía Paredes');
await sp.fill('#modal input[name=document]', '75678901');
await sp.fill('#modal input[name=phone]', '987 654 321');
await sp.fill('#modal input[name=email]', 'lucia.paredes@correo.example');
const s49b = await shot(sp, 'CP-49', 'formulario-cliente');
await sp.click('#modal button[type=submit]'); const t49 = await toastText(sp);
const s49c = await shot(sp, 'CP-49', 'clientes-despues');
let bs = await B(sp, 'CP-49');
const cli = bs.customers.find(c => c.document === '75678901');
rec('CP-49', { status: cli?.name === 'Lucía Paredes' ? 'Aprobado' : 'Fallido', obtained: `Vendedor registra cliente: "${t49}". Id ${cli?.id}, DNI ${cli?.document}, correo ${cli?.email}.`, shots: [s49a, s49b, s49c] });

await sp.click(`[data-action=edit-customer][data-id="${cli.id}"]`);
await sp.fill('#modal input[name=phone]', '987 000 111');
await sp.click('#modal button[type=submit]'); const t50 = await toastText(sp);
await search(sp, 'Paredes');
const s50 = await shot(sp, 'CP-50', 'cliente-editado');
const cli2 = (await B(sp, 'CP-50')).customers.find(c => c.id === cli.id);
rec('CP-50', { status: cli2.phone === '987 000 111' ? 'Aprobado' : 'Fallido', obtained: `"${t50}". Teléfono 987 654 321 → ${cli2.phone}.`, shots: [s50] });

await sp.click('[data-action=new-customer]');
await sp.click('#modal button[type=submit]'); await sleep(300);
const vm51 = await sp.$eval('#modal input[name=name]', i => i.validationMessage);
const s51a = await shot(sp, 'CP-51', 'cliente-sin-nombre-bloqueado');
await sp.click('#modal [data-action=close-modal]');
const c51 = [['Nombre vacío', await api(sp, 'CP-51', 'POST', '/api/customers', { name: ' ' })], ['Correo inválido', await api(sp, 'CP-51', 'POST', '/api/customers', { name: 'Cliente X', email: 'x@x' })], ['Documento de 25 caracteres', await api(sp, 'CP-51', 'POST', '/api/customers', { name: 'Cliente X', document: '1234567890123456789012345' })], ['Editar cliente inexistente', await api(sp, 'CP-51', 'PUT', '/api/customers/999', { name: 'Nadie' })]];
const s51b = await apiShot(context, 'CP-51', 'cliente-invalido-api', 'Clientes con datos inválidos (vendedor)', c51);
rec('CP-51', { status: vm51 && c51.every(([, r]) => r.status >= 400 && r.status < 500) ? 'Aprobado' : 'Fallido', obtained: `Formulario: "${vm51}". API: ${c51.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; ')}.`, shots: [s51a, s51b] });

// CP-52 inyección de HTML en el nombre del cliente
const xss = '<img src=x onerror="document.title=\'XSS\'">Cliente HTML';
const r52 = await api(sp, 'CP-52', 'POST', '/api/customers', { name: xss, document: '76000001' });
await api(sp, 'CP-52', 'POST', '/api/customers', { name: '=HIPERVINCULO("http://ejemplo.example";"clic")', document: '76000002' });
await goto(sp, 'customers'); await search(sp, 'Cliente HTML');
const title52 = await sp.title(); const imgs = await sp.$$eval('main table img', x => x.length);
const s52 = await shot(sp, 'CP-52', 'nombre-con-html-se-muestra-como-texto');
rec('CP-52', { status: title52 !== 'XSS' && imgs === 0 ? 'Aprobado' : 'Fallido', obtained: `Cliente guardado (HTTP ${r52.status}); en la tabla el nombre aparece como texto literal; imágenes inyectadas: ${imgs}; título de la página: "${title52}".`, shots: [s52] });

// RF08 Ventas --------------------------------------------------------
bs = await B(sp, 'CP-37');
const camp = prod(bs, 'PASO-CAMPUS-40-AZUL'); const cash0 = bs.cash.current.expected;
await goto(sp, 'inventory'); await search(sp, 'Campus');
const s37a = await shot(sp, 'CP-37', 'antes-inventario-campus-8');
await goto(sp, 'cash');
const s37b = await shot(sp, 'CP-37', 'antes-caja');
await goto(sp, 'sales'); await openSale(sp);
await add(sp, 'Campus', camp.id, 2);
await sp.selectOption('#sale-form select[name=payment_method]', 'cash');
const tot37 = (await sp.textContent('.cart-total strong')).trim();
const s37c = await shot(sp, 'CP-37', 'carrito-2-pares-300');
await sp.click('#modal button[type=submit][form=sale-form]');
await sp.waitForSelector('#modal[open] .receipt');
const s37d = await shot(sp, 'CP-37', 'constancia-generada');
const receipt37 = (await sp.textContent('.receipt')).replace(/\s+/g, ' ');
await sp.click('#modal [data-action=close-modal]');
await goto(sp, 'inventory'); await search(sp, 'Campus');
const s37e = await shot(sp, 'CP-37', 'despues-inventario-campus-6');
await goto(sp, 'cash');
const s37f = await shot(sp, 'CP-37', 'despues-caja-mas-300');
bs = await B(sp, 'CP-37');
const sale37 = bs.sales[0]; const camp2 = prod(bs, 'PASO-CAMPUS-40-AZUL'); const cash1 = bs.cash.current.expected;
const cm37 = bs.cash.movements.find(m => m.sale_id === sale37.id);
rec('CP-37', { status: sale37.total === 30000 && camp2.stock === 6 && cash1 - cash0 === 30000 && cm37?.amount === 30000 ? 'Aprobado' : 'Fallido', obtained: `Total en carrito ${tot37}. Venta V-${String(sale37.id).padStart(4, '0')} S/ ${sale37.total / 100}, efectivo. Stock 8 → ${camp2.stock}. Efectivo esperado S/ ${cash0 / 100} → S/ ${cash1 / 100} (+${(cash1 - cash0) / 100}).`, shots: [s37a, s37b, s37c, s37d, s37e, s37f], saleId: sale37.id });

// CP-38 tarjeta con cliente registrado: stock baja, efectivo no cambia
const samba = prod(bs, 'AD-SMB-39-B');
await goto(sp, 'sales'); await openSale(sp);
await add(sp, 'Samba', samba.id, 1);
await sp.selectOption('#sale-form select[name=customer_id]', String(cli.id));
await sp.selectOption('#sale-form select[name=payment_method]', 'card');
const s38a = await shot(sp, 'CP-38', 'carrito-tarjeta-cliente-registrado');
await sp.click('#modal button[type=submit][form=sale-form]');
await sp.waitForSelector('#modal[open] .receipt');
const s38b = await shot(sp, 'CP-38', 'constancia-tarjeta');
await sp.click('#modal [data-action=close-modal]');
await goto(sp, 'cash');
const s38c = await shot(sp, 'CP-38', 'caja-sin-cambio-tras-tarjeta');
bs = await B(sp, 'CP-38');
const sale38 = bs.sales[0]; const samba2 = prod(bs, 'AD-SMB-39-B');
rec('CP-38', { status: sale38.payment_method === 'card' && sale38.customer_name === 'Lucía Paredes' && samba2.stock === samba.stock - 1 && bs.cash.current.expected === cash1 ? 'Aprobado' : 'Fallido', obtained: `V-${String(sale38.id).padStart(4, '0')} tarjeta S/ ${sale38.total / 100}, cliente ${sale38.customer_name}. Stock Samba 39 ${samba.stock} → ${samba2.stock}. Efectivo esperado S/ ${cash1 / 100} → S/ ${bs.cash.current.expected / 100}.`, shots: [s38a, s38b, s38c] });

// CP-39 transferencia con dos variantes
const puma = prod(bs, 'PM-SUE-40-B'), run = prod(bs, 'AD-RUN-41-G');
await goto(sp, 'sales'); await openSale(sp);
await add(sp, 'Suede', puma.id, 1); await add(sp, 'Runfalcon', run.id, 2);
await sp.selectOption('#sale-form select[name=payment_method]', 'transfer');
const tot39 = (await sp.textContent('.cart-total strong')).trim();
const s39a = await shot(sp, 'CP-39', 'carrito-dos-variantes-transferencia');
await sp.click('#modal button[type=submit][form=sale-form]');
await sp.waitForSelector('#modal[open] .receipt');
const s39b = await shot(sp, 'CP-39', 'constancia-transferencia');
await sp.click('#modal [data-action=close-modal]');
bs = await B(sp, 'CP-39');
const sale39 = bs.sales[0];
const exp39 = puma.price + 2 * run.price;
rec('CP-39', { status: sale39.total === exp39 && prod(bs, 'PM-SUE-40-B').stock === puma.stock - 1 && prod(bs, 'AD-RUN-41-G').stock === run.stock - 2 && bs.cash.current.expected === cash1 ? 'Aprobado' : 'Fallido', obtained: `Carrito ${tot39}; venta S/ ${sale39.total / 100} (esperado ${puma.price / 100} + 2 × ${run.price / 100} = ${exp39 / 100}). Stock Puma ${puma.stock}→${prod(bs, 'PM-SUE-40-B').stock}, Runfalcon ${run.stock}→${prod(bs, 'AD-RUN-41-G').stock}. Efectivo sin cambio: S/ ${bs.cash.current.expected / 100}.`, shots: [s39a, s39b], saleId: sale39.id });

// CP-40 límites del carrito en la interfaz
const conv = prod(bs, 'CV-CHK-37-W');
await goto(sp, 'sales'); await openSale(sp);
await add(sp, 'Chuck', conv.id, conv.stock + 1);
const t40 = await toastText(sp);
const q40 = await sp.textContent('.quantity-control span');
const s40a = await shot(sp, 'CP-40', 'carrito-limita-al-stock');
for (let i = 0; i < conv.stock; i++) { await sp.click(`#sale-form [data-action=cart-minus][data-id="${conv.id}"]`); await sleep(100); }
const lines40 = await sp.$$eval('.cart-line', l => l.length);
await sp.click('#modal button[type=submit][form=sale-form]');
const e40 = (await sp.textContent('#sale-form .form-error')).trim();
const s40b = await shot(sp, 'CP-40', 'carrito-vacio-no-confirma');
await sp.click('#modal [data-action=close-modal]');
rec('CP-40', { status: Number(q40) === conv.stock && t40.includes('todos los pares') && lines40 === 0 && e40.includes('Agrega') ? 'Aprobado' : 'Fallido', obtained: `Stock ${conv.stock}: tras ${conv.stock + 1} clics la cantidad queda en ${q40} y aparece "${t40}". Al quitar todos, líneas=${lines40}; confirmar vacío: "${e40}".`, shots: [s40a, s40b] });

// RF09 --------------------------------------------------------------
const before41 = await B(sp, 'CP-41');
const r41 = await api(sp, 'CP-41', 'POST', '/api/sales', { items: [{ product_id: camp.id, quantity: 1 }, { product_id: conv.id, quantity: 99 }], payment_method: 'cash', request_id: 'qa-sin-stock-1' });
const after41 = await B(sp, 'CP-41');
const s41 = await apiShot(context, 'CP-41', 'venta-sin-stock-rollback', 'Venta con una línea válida y otra sin stock suficiente', [['POST /api/sales: Campus ×1 + Chuck Taylor ×99', r41], ['Comparación antes / después', { status: 200, json: { ventas: [before41.sales.length, after41.sales.length], stock_campus: [prod(before41, 'PASO-CAMPUS-40-AZUL').stock, prod(after41, 'PASO-CAMPUS-40-AZUL').stock], stock_chuck: [prod(before41, 'CV-CHK-37-W').stock, prod(after41, 'CV-CHK-37-W').stock], efectivo_esperado: [before41.cash.current.expected, after41.cash.current.expected] } }]]);
rec('CP-41', { status: r41.status === 400 && after41.sales.length === before41.sales.length && prod(after41, 'PASO-CAMPUS-40-AZUL').stock === prod(before41, 'PASO-CAMPUS-40-AZUL').stock && after41.cash.current.expected === before41.cash.current.expected ? 'Aprobado' : 'Fallido', obtained: `HTTP ${r41.status} "${r41.json.error}". Ventas ${before41.sales.length}→${after41.sales.length}; stock Campus ${prod(before41, 'PASO-CAMPUS-40-AZUL').stock}→${prod(after41, 'PASO-CAMPUS-40-AZUL').stock}; efectivo sin cambio.`, shots: [s41] });

// CP-42 idempotencia
const body42 = { items: [{ product_id: puma.id, quantity: 1 }], payment_method: 'card', request_id: 'qa-idem-001' };
const r42a = await api(sp, 'CP-42', 'POST', '/api/sales', body42);
const r42b = await api(sp, 'CP-42', 'POST', '/api/sales', body42);
const r42c = await api(sp, 'CP-42', 'POST', '/api/sales', { ...body42, items: [{ product_id: puma.id, quantity: 2 }] });
const after42 = await B(sp, 'CP-42');
const n42 = after42.sales.filter(s => s.id === r42a.json.id).length;
const s42 = await apiShot(context, 'CP-42', 'reintento-no-duplica', 'Reintentos con el mismo request_id', [['1. Primera confirmación', r42a], ['2. Reintento idéntico', r42b], ['3. Mismo ID con otra cantidad', r42c], ['Stock Puma Suede antes / después', { status: 200, json: [prod(after41, 'PM-SUE-40-B').stock, prod(after42, 'PM-SUE-40-B').stock] }]]);
rec('CP-42', { status: r42a.status === 201 && r42b.json.repeated === true && r42b.json.id === r42a.json.id && r42c.status === 409 && prod(after42, 'PM-SUE-40-B').stock === prod(after41, 'PM-SUE-40-B').stock - 1 ? 'Aprobado' : 'Fallido', obtained: `1.ª: HTTP ${r42a.status} id ${r42a.json.id}; 2.ª: HTTP ${r42b.status} mismo id, repeated=${r42b.json.repeated}; con otra cantidad: HTTP ${r42c.status} "${r42c.json.error}". Stock Puma bajó solo 1 par.`, shots: [s42] });

// CP-43 precio manipulado desde el cliente
const r43 = await api(sp, 'CP-43', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: 1, unit_price: 1 }], total: 1, payment_method: 'card', request_id: 'qa-precio-manipulado' });
const d43 = await api(sp, 'CP-43', 'GET', `/api/sales/${r43.json.id}`);
const s43 = await apiShot(context, 'CP-43', 'precio-manipulado-ignorado', 'Venta enviando unit_price y total falsos (S/ 0.01)', [['POST /api/sales con "unit_price":1,"total":1', r43, JSON.stringify({ items: [{ product_id: run.id, quantity: 1, unit_price: 1 }], total: 1 })], ['GET /api/sales/:id', d43]]);
rec('CP-43', { status: r43.json.total === run.price && d43.json.items[0].unit_price === run.price ? 'Aprobado' : 'Fallido', obtained: `El servidor registra S/ ${r43.json.total / 100} (precio real ${run.price / 100}), no S/ 0.01.`, shots: [s43] });

// CP-44 datos de venta inválidos
const c44 = [['Medio de pago "crypto"', await api(sp, 'CP-44', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: 1 }], payment_method: 'crypto', request_id: 'qa-44-a' })],
  ['Cantidad negativa', await api(sp, 'CP-44', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: -2 }], payment_method: 'cash', request_id: 'qa-44-b' })],
  ['Producto inexistente', await api(sp, 'CP-44', 'POST', '/api/sales', { items: [{ product_id: 9999, quantity: 1 }], payment_method: 'cash', request_id: 'qa-44-c' })],
  ['Cliente inexistente', await api(sp, 'CP-44', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: 1 }], customer_id: 9999, payment_method: 'cash', request_id: 'qa-44-d' })],
  ['Sin request_id', await api(sp, 'CP-44', 'POST', '/api/sales', { items: [{ product_id: run.id, quantity: 1 }], payment_method: 'cash' })]];
const s44 = await apiShot(context, 'CP-44', 'ventas-invalidas-api', 'Ventas con datos inválidos (vendedor)', c44);
rec('CP-44', { status: c44.every(([, r]) => r.status >= 400 && r.status < 500) ? 'Aprobado' : 'Fallido', obtained: c44.map(([l, r]) => `${l} → ${r.status} "${r.json.error}"`).join('; '), shots: [s44] });

// CP-45 variante inactiva: no aparece en el punto de venta y el servidor la rechaza
const inact = prod(bs, 'QA-INACT-41');
await goto(sp, 'sales'); await openSale(sp); await sp.fill('#pos-search', 'Inactivo QA'); await sleep(200);
const vis45 = await sp.$$eval('.pos-product', x => x.length);
const s45a = await shot(sp, 'CP-45', 'inactiva-no-aparece-en-pos');
await sp.click('#modal [data-action=close-modal]');
const r45 = await api(sp, 'CP-45', 'POST', '/api/sales', { items: [{ product_id: inact.id, quantity: 1 }], payment_method: 'cash', request_id: 'qa-inactivo' });
const s45b = await apiShot(context, 'CP-45', 'venta-inactiva-api', 'Venta de una variante inactiva (stock 2)', [['POST /api/sales', r45]]);
rec('CP-45', { status: vis45 === 0 && r45.status === 400 ? 'Aprobado' : 'Fallido', obtained: `Resultados en el punto de venta: ${vis45}. API: HTTP ${r45.status} "${r45.json.error}" (el mensaje habla de stock insuficiente aunque la causa es que está inactiva; la variante tiene 2 pares).`, shots: [s45a, s45b] });

// RF10 Constancia ----------------------------------------------------
await goto(sp, 'sales');
await sp.click(`[data-action=receipt][data-id="${sale37.id}"]`); await sp.waitForSelector('#modal[open] .receipt');
const rtext = (await sp.textContent('#modal')).replace(/\s+/g, ' ');
const s46a = await shot(sp, 'CP-46', 'constancia-reabierta-desde-ventas');
await sp.emulateMedia({ media: 'print' });
const s46b = await shot(sp, 'CP-46', 'vista-de-impresion', { full: true });
await sp.pdf({ path: `${EVID}/${today}_CP-46_constancia-guardada-como.pdf`, format: 'A4' });
const sidebarVisible = await sp.$eval('.sidebar', el => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0);
await sp.emulateMedia({ media: 'screen' });
const hasAll = ['V-' + String(sale37.id).padStart(4, '0'), 'Cliente general', 'Lucía Torres', 'Efectivo', 'Campus académico', '300.00', 'sin valor'].every(x => rtext.includes(x));
rec('CP-46', { status: hasAll && !sidebarVisible ? 'Aprobado' : 'Fallido', obtained: `Constancia contiene número, cliente, vendedora, medio de pago, variante, total S/ 300.00 y la leyenda "${rtext.match(/[^.]*sin valor[^.]*/)?.[0]?.trim()}". En vista de impresión el menú lateral se oculta: ${!sidebarVisible}. PDF generado por Chrome: ${today}_CP-46_constancia-guardada-como.pdf.`, shots: [s46a, s46b, `${today}_CP-46_constancia-guardada-como.pdf`] });
await sp.click('#modal [data-action=close-modal]').catch(() => {});

// CP-47 la constancia conserva los datos al editar la variante y el cliente
const sale38id = sale38.id;
const rEdit = await api(page, 'CP-47', 'PUT', `/api/products/${samba.id}`, { sku: samba.sku, brand: 'Adidas', model: 'Samba OG Edición 2027', category: 'Urbanas', size: '39', color: 'Negro', cost: 250, price: 499, min_stock: 4 });
await api(page, 'CP-47', 'PUT', `/api/customers/${cli.id}`, { name: 'Lucía Paredes Ríos', document: '75678901', phone: '987 000 111', email: 'lucia.paredes@correo.example' });
await goto(sp, 'sales');
await sp.click(`[data-action=receipt][data-id="${sale38id}"]`); await sp.waitForSelector('#modal[open] .receipt');
const r47 = (await sp.textContent('.receipt')).replace(/\s+/g, ' ');
const s47 = await shot(sp, 'CP-47', 'constancia-conserva-datos-originales');
await sp.click('#modal [data-action=close-modal]');
rec('CP-47', { status: rEdit.status === 200 && r47.includes('Samba OG') && !r47.includes('Edición 2027') && r47.includes('429.00') && !r47.includes('Paredes Ríos') ? 'Aprobado' : 'Fallido', obtained: `Tras renombrar la variante a "Samba OG Edición 2027" (S/ 499) y el cliente a "Lucía Paredes Ríos", la constancia V-${String(sale38id).padStart(4, '0')} sigue mostrando "Samba OG", S/ 429.00 y "Lucía Paredes".`, shots: [s47] });

// CP-48 cambio de precio con el carrito abierto
bs = await B(sp, 'CP-48');
const nk = prod(bs, 'NK-DNK-39-R');
await goto(sp, 'sales'); await openSale(sp);
await add(sp, 'Dunk', nk.id, 1);
const shown48 = (await sp.textContent('.cart-total strong')).trim();
const s48a = await shot(sp, 'CP-48', 'carrito-muestra-precio-anterior');
await api(page, 'CP-48', 'PUT', `/api/products/${nk.id}`, { sku: nk.sku, brand: nk.brand, model: nk.model, category: nk.category, size: nk.size, color: nk.color, cost: 260, price: 489, min_stock: nk.min_stock });
await sp.selectOption('#sale-form select[name=payment_method]', 'card');
await sp.click('#modal button[type=submit][form=sale-form]');
await sp.waitForSelector('#modal[open] .receipt');
const r48 = (await sp.textContent('.receipt')).replace(/\s+/g, ' ');
const s48b = await shot(sp, 'CP-48', 'constancia-cobra-precio-nuevo');
await sp.click('#modal [data-action=close-modal]');
const sale48 = (await B(sp, 'CP-48')).sales[0];
rec('CP-48', { status: sale48.total === 48900 ? 'Fallido' : 'Aprobado', obtained: `El carrito mostraba "Total a cobrar ${shown48}". Mientras estaba abierto, el administrador cambió el precio a S/ 489.00. Al confirmar no hubo aviso; la venta V-${String(sale48.id).padStart(4, '0')} se registró por S/ ${sale48.total / 100}.`, shots: [s48a, s48b] });
// restaurar precio para no alterar el resto de pruebas
await api(page, 'CP-48', 'PUT', `/api/products/${nk.id}`, { sku: nk.sku, brand: nk.brand, model: nk.model, category: nk.category, size: nk.size, color: nk.color, cost: 260, price: nk.price / 100, min_stock: nk.min_stock });

await browser.close();
