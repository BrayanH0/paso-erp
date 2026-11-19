// CP-48, segunda ejecución: un solo medio de pago (Efectivo), fijado antes de la primera captura.
import { launch, loginAs, shot, api, goto, search, toastText, sleep, limaNow } from './lib.mjs';
import { writeFileSync } from 'node:fs';
const { browser, context, page: admin } = await launch();
const sCtx = await browser.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-PE', timezoneId: 'America/Lima' });
const sp = await sCtx.newPage();
await loginAs(admin, 'admin'); await loginAs(sp, 'seller');
const B = async p => (await api(p, 'CP-48', 'GET', '/api/bootstrap')).json;
const money = c => `S/ ${(c / 100).toFixed(2)}`;
const log = [];
const step = (m) => { const l = `${limaNow()} · ${m}`; log.push(l); console.log(l); };

let b = await B(admin);
const nk = b.products.find(p => p.sku === 'NK-DNK-39-R');
const cash0 = b.cash.current.expected, stock0 = nk.stock, sales0 = b.sales.length;
step(`Estado inicial: Nike Dunk Low 39 precio ${money(nk.price)}, stock ${stock0}; caja abierta, efectivo esperado ${money(cash0)}.`);
await goto(admin, 'cash');
const s0 = await shot(admin, 'CP-48', 'paso0-caja-antes-de-la-venta');

// 1. Vendedor arma el carrito y elige Efectivo ANTES de la primera captura
await goto(sp, 'sales');
await sp.click('main [data-action=new-sale]'); await sp.waitForSelector('#modal[open] #pos-products');
await sp.fill('#pos-search', 'Dunk'); await sleep(150);
await sp.click(`.pos-product[data-id="${nk.id}"]`); await sleep(150);
await sp.selectOption('#sale-form select[name=payment_method]', 'cash');
const pay1 = await sp.$eval('#sale-form select[name=payment_method]', s => s.options[s.selectedIndex].text);
const tot1 = (await sp.textContent('.cart-total strong')).trim();
const s1 = await shot(sp, 'CP-48', 'paso1-carrito-efectivo-449');
step(`Paso 1: carrito con 1 × Dunk Low, medio de pago "${pay1}", "Total a cobrar ${tot1}".`);

// 2. Administrador cambia el precio desde la interfaz (otro navegador)
await goto(admin, 'products'); await search(admin, 'NK-DNK');
await admin.click(`[data-action=edit-product][data-id="${nk.id}"]`);
await admin.fill('#modal input[name=price]', '489.00');
const s2 = await shot(admin, 'CP-48', 'paso2-administrador-cambia-precio-489');
await admin.click('#modal button[type=submit]'); const t2 = await toastText(admin);
await search(admin, 'NK-DNK');
const s2b = await shot(admin, 'CP-48', 'paso2-producto-guardado-489');
const nk2 = (await B(admin)).products.find(p => p.id === nk.id);
step(`Paso 2: el administrador guarda el precio ${money(nk2.price)} ("${t2}").`);

// 3. El carrito del vendedor, sin tocarlo, justo antes de confirmar
const pay3 = await sp.$eval('#sale-form select[name=payment_method]', s => s.options[s.selectedIndex].text);
const tot3 = (await sp.textContent('.cart-total strong')).trim();
const s3 = await shot(sp, 'CP-48', 'paso3-carrito-sin-cambios-antes-de-confirmar');
step(`Paso 3: el carrito sigue mostrando "${pay3}" y "Total a cobrar ${tot3}". No hay aviso en pantalla.`);

// 4. Confirmar
await sp.click('#modal button[type=submit][form=sale-form]');
const gotReceipt = await sp.waitForSelector('#modal[open] .receipt', { timeout: 6000 }).then(() => true).catch(() => false);
const formError = (await sp.textContent('#sale-form .form-error').catch(() => '') || '').trim();
const s4 = await shot(sp, 'CP-48', 'paso4-constancia-final');
const receipt = gotReceipt ? (await sp.textContent('.receipt')).replace(/\s+/g, ' ') : '';
step(`Paso 4: confirmar → constancia: ${gotReceipt}; error en formulario: "${formError}".`);

// 5. Verificación en datos y en caja
b = await B(admin);
const sale = b.sales[0];
const det = (await api(admin, 'CP-48', 'GET', `/api/sales/${sale.id}`)).json;
const nk3 = b.products.find(p => p.id === nk.id);
await goto(admin, 'cash');
const s5 = await shot(admin, 'CP-48', 'paso5-caja-despues-de-la-venta');
step(`Paso 5: ventas ${sales0} → ${b.sales.length}; V-${String(sale.id).padStart(4, '0')} ${det.payment_method} ${money(det.total)} (p. unit. ${money(det.items[0].unit_price)}); stock ${stock0} → ${nk3.stock}; efectivo esperado ${money(cash0)} → ${money(b.cash.current.expected)} (+${money(b.cash.current.expected - cash0)}).`);
const out = { gotReceipt, pay1, tot1, pay3, tot3, receiptHasCash: receipt.includes('Efectivo'), receiptTotal: receipt.match(/Total pagado\s*S\/\s*[\d.,]+/)?.[0], sale: { id: sale.id, payment: det.payment_method, total: det.total }, cash0, cash1: b.cash.current.expected, stock0, stock1: nk3.stock, shots: [s0, s1, s2, s2b, s3, s4, s5], log };
writeFileSync('C:/Users/braya/AppData/Local/Temp/claude/f27ab0668080d0d6/5ae2e454-f09e-4879-aaef-79e23e9ba850/scratchpad/qa/cp48-ejecucion2.json', JSON.stringify(out, null, 2));
await browser.close();
