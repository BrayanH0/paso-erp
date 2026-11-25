import { createHash } from 'node:crypto';
import { transaction, now, businessDate } from './database.mjs';
import { AppError, LIMITS, textValue, intValue, moneyValue, enumValue, emailValue, reasonValue, skuValue, sizeValue, colorValue, personNameValue, documentValue, phoneValue, passwordValue } from './validation.mjs';
import { canManageCash, hashPassword, roles } from './auth.mjs';

// G: comparación sin distinguir mayúsculas ni tildes (lower() de SQLite solo conoce ASCII).
const norm = text => String(text ?? '').trim().toLocaleLowerCase('es');
export function requireRole(user, ...allowed) {
  if (!allowed.includes(user.role)) throw new AppError('Tu rol no tiene permiso para esta acción.',403);
}
function requireCashAccess(user) {
  if (!canManageCash(user)) throw new AppError('Tu cuenta no tiene permiso para gestionar la caja.',403);
}
const row = (db, table, id) => {
  const record = db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(intValue(Number(id),'Identificador',1));
  if (!record) throw new AppError('El registro no existe.',404);
  return record;
};
export function cashStatus(db) {
  const session = db.prepare('SELECT c.*,u.name AS opened_by_name FROM cash_sessions c JOIN users u ON u.id=c.opened_by WHERE c.closed_at IS NULL').get();
  if (!session) return null;
  const totals = db.prepare("SELECT COALESCE(SUM(CASE WHEN type IN ('sale','income') THEN amount ELSE 0 END),0) AS income,COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense FROM cash_movements WHERE session_id=?").get(session.id);
  return { ...session, ...totals, expected: session.opening_amount + totals.income - totals.expense };
}
export function listProducts(db,user) {
  const products = db.prepare('SELECT * FROM products ORDER BY active DESC,id DESC').all();
  return products.map(p => { if (user.role !== 'admin') { delete p.cost; } return p; });
}
export function saveProduct(db,user,body,id) {
  requireRole(user,'admin');
  const values = [skuValue(body.sku),textValue(body.brand,'Marca',{max:LIMITS.text.brand}),textValue(body.model,'Modelo',{max:LIMITS.text.model}),enumValue(body.category,['Urbanas','Running','Lifestyle','Basketball','Training'],'Categoría'),sizeValue(body.size),colorValue(body.color),moneyValue(body.cost,'Costo',true,LIMITS.costMax),moneyValue(body.price,'Precio',false,LIMITS.priceMax),intValue(body.min_stock,'Stock mínimo',0,10000)];
  const [,brand,model,,size,color,cost,price] = values;
  if (price < cost) throw new AppError(`Precio: debe ser igual o mayor que el costo (S/ ${(cost/100).toFixed(2)}).`);
  const initial = id ? 0 : intValue(body.initial_stock ?? 0,'Stock inicial',0,LIMITS.initialStockMax);
  return transaction(db,() => {
    if (db.prepare('SELECT id FROM products WHERE sku=? COLLATE NOCASE AND id IS NOT ?').get(values[0],id ? Number(id) : null)) throw new AppError(`SKU: ya existe en otra variante (${values[0]}). Usa un SKU distinto.`,409);
    // H-08: una misma marca, modelo, talla y color no puede repartirse en dos SKU.
    const same = [brand,model,size,color].map(norm);
    const twin = db.prepare('SELECT id,sku,brand,model,size,color FROM products').all().find(p => p.id !== (id ? Number(id) : null) && [p.brand,p.model,p.size,p.color].map(norm).every((v,k) => v === same[k]));
    if (twin) throw new AppError(`Ya existe esa variante (marca, modelo, talla y color) con el SKU ${twin.sku}. Usa esa variante o cambia la talla o el color.`,409);
    if (id) {
      const product = row(db,'products',id);
      const active = body.active === undefined ? product.active : intValue(body.active,'Estado',0,1);
      db.prepare('UPDATE products SET sku=?,brand=?,model=?,category=?,size=?,color=?,cost=?,price=?,min_stock=?,active=? WHERE id=?').run(...values,active,product.id);
      return { id:product.id };
    }
    const productId = Number(db.prepare('INSERT INTO products(sku,brand,model,category,size,color,cost,price,min_stock,stock,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(...values,initial,now()).lastInsertRowid);
    if (initial) db.prepare("INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,created_at) VALUES(?,?,'initial',?,'Stock inicial del producto',?)").run(productId,user.id,initial,now());
    return { id:productId };
  });
}
export function adjustStock(db,user,body) {
  requireRole(user,'admin','warehouse');
  const productId = intValue(body.product_id,'Producto',1);
  const maxPairs = LIMITS.adjustMax[user.role];
  const quantity = intValue(body.quantity,'Cantidad',-maxPairs,maxPairs);
  if (!quantity) throw new AppError('La cantidad debe ser distinta de cero.');
  const reason = reasonValue(body.reason,'Motivo');
  return transaction(db,() => {
    const product = row(db,'products',productId);
    if (!product.active) throw new AppError('El producto está inactivo.');
    if (product.stock + quantity < 0) throw new AppError('El ajuste dejaría el inventario con stock negativo.');
    db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(quantity,productId);
    db.prepare("INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,created_at) VALUES(?,?,'adjustment',?,?,?)").run(productId,user.id,quantity,reason,now());
    return { stock:product.stock+quantity };
  });
}
export function saveContact(db,user,kind,body,id) {
  if (kind === 'suppliers') requireRole(user,'admin'); else requireRole(user,'admin','seller');
  const values = [personNameValue(body.name,'Nombre',LIMITS.text.name),documentValue(body.document),phoneValue(body.phone),emailValue(body.email,true)];
  if (kind === 'suppliers') values.push(textValue(body.contact,'Contacto',{max:LIMITS.text.contact,optional:true}));
  // H-11: el documento, si se ingresa, no se repite dentro de la misma lista (clientes o proveedores).
  if (values[1]) {
    const twin = db.prepare(`SELECT id,name,document FROM ${kind}`).all().find(c => c.id !== (id ? Number(id) : null) && norm(c.document) === norm(values[1]));
    if (twin) throw new AppError(`Documento: ya está registrado en ${kind === 'suppliers' ? 'el proveedor' : 'el cliente'} «${twin.name}».`,409);
  }
  const fields = kind === 'suppliers' ? 'name,document,phone,email,contact' : 'name,document,phone,email';
  if (id) { row(db,kind,id); db.prepare(`UPDATE ${kind} SET ${fields.split(',').map(f=>`${f}=?`).join(',')} WHERE id=?`).run(...values,Number(id)); return {id:Number(id)}; }
  return { id:Number(db.prepare(`INSERT INTO ${kind}(${fields},created_at) VALUES(${values.map(()=>'?').join(',')},?)`).run(...values,now()).lastInsertRowid) };
}
function parseItems(body, type) {
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100) throw new AppError('Agrega entre 1 y 100 productos.');
  const seen = new Set();
  return body.items.map(item => {
    const productId = intValue(item.product_id,'Producto',1);
    if (seen.has(productId)) throw new AppError('Combina las cantidades de un mismo producto en una sola línea.');
    seen.add(productId);
    return { product_id:productId, quantity:intValue(item.quantity,'Cantidad',1,10000), ...(type==='purchase' ? { unit_cost:moneyValue(item.unit_cost,'Costo unitario',false,LIMITS.purchaseUnitCostMax) } : {}) };
  });
}
// D1: el costo de una compra no puede quedar por encima del precio de venta (regla precio ≥ costo).
function checkCostBelowPrice(product,unitCost,role) {
  if (unitCost <= product.price) return;
  // El costo está oculto para quien no es administrador (CP-16): ese rol no ve el importe y no puede cambiar precios.
  if (role !== 'admin') throw new AppError(`${product.model}, talla ${product.size}: el precio de venta está por debajo del costo de esta compra. Pide al administrador que actualice el precio de venta y vuelve a intentar.`);
  throw new AppError(`Costo unitario: S/ ${(unitCost/100).toFixed(2)} es mayor que el precio de venta vigente de ${product.model}, talla ${product.size} (S/ ${(product.price/100).toFixed(2)}). Sube primero el precio de venta de esa variante.`);
}
export function createPurchase(db,user,body) {
  requireRole(user,'admin');
  const supplierId = intValue(body.supplier_id,'Proveedor',1);
  const items = parseItems(body,'purchase');
  const note = textValue(body.note,'Observación',{max:LIMITS.text.note,optional:true});
  return transaction(db,() => {
    row(db,'suppliers',supplierId);
    for (const item of items) {
      const product = row(db,'products',item.product_id);
      if (!product.active) throw new AppError('La compra contiene un producto inactivo.');
      checkCostBelowPrice(product,item.unit_cost,user.role);
    }
    const total = items.reduce((s,i)=>s+i.quantity*i.unit_cost,0);
    if (!Number.isSafeInteger(total) || total > 1000000000) throw new AppError('El importe de la compra excede el límite permitido.');
    const id = Number(db.prepare('INSERT INTO purchases(supplier_id,user_id,total,note,created_at) VALUES(?,?,?,?,?)').run(supplierId,user.id,total,note,now()).lastInsertRowid);
    for (const i of items) db.prepare('INSERT INTO purchase_items(purchase_id,product_id,quantity,unit_cost) VALUES(?,?,?,?)').run(id,i.product_id,i.quantity,i.unit_cost);
    return {id};
  });
}
export function receivePurchase(db,user,id) {
  requireRole(user,'admin','warehouse');
  return transaction(db,() => {
    const p = row(db,'purchases',id);
    if (p.status !== 'pending') throw new AppError('Esta compra ya fue recibida.',409);
    const items = db.prepare('SELECT * FROM purchase_items WHERE purchase_id=?').all(p.id);
    // DEF-04: no se recibe mercadería de una variante desactivada después de comprarla.
    for (const item of items) {
      const product = db.prepare('SELECT active,model,size,color,price FROM products WHERE id=?').get(item.product_id);
      if (!product?.active) throw new AppError(`La variante ${product?.model ?? ''}, talla ${product?.size ?? ''}, ${product?.color ?? ''}, está desactivada. Reactívala antes de recibir la compra.`);
      checkCostBelowPrice(product,item.unit_cost,user.role);
    }
    for (const item of items) {
      db.prepare('UPDATE products SET stock=stock+?,cost=? WHERE id=?').run(item.quantity,item.unit_cost,item.product_id);
      db.prepare("INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,purchase_id,created_at) VALUES(?,?,'purchase',?,?,?,?)").run(item.product_id,user.id,item.quantity,`Recepción C-${String(p.id).padStart(4,'0')}`,p.id,now());
    }
    db.prepare("UPDATE purchases SET status='received',received_at=? WHERE id=?").run(now(),p.id);
    return {id:p.id};
  });
}
export function purchaseDetail(db,user,id) {
  requireRole(user,'admin','warehouse');
  const purchase = row(db,'purchases',id);
  purchase.supplier_name = row(db,'suppliers',purchase.supplier_id).name;
  purchase.items = db.prepare('SELECT i.product_id,i.quantity,i.unit_cost,p.sku,p.brand,p.model,p.size,p.color FROM purchase_items i JOIN products p ON p.id=i.product_id WHERE i.purchase_id=?').all(purchase.id);
  if(user.role!=='admin') {delete purchase.total;for(const item of purchase.items)delete item.unit_cost;}
  return purchase;
}
function openCashForSale(db) {
  return db.prepare('SELECT id,opened_at FROM cash_sessions WHERE closed_at IS NULL').get();
}
function saleCashMessage(cash) {
  if (!cash) return 'La caja de hoy debe estar abierta para registrar una venta.';
  if (businessDate(new Date(cash.opened_at)) !== businessDate()) return 'La caja pertenece a otra fecha. Debe cerrarse y abrirse la caja de hoy.';
  return '';
}
export function saleAvailability(db,user) {
  requireRole(user,'admin','seller');
  const message = saleCashMessage(openCashForSale(db));
  return {ready:!message,message};
}
export function createSale(db,user,body) {
  requireRole(user,'admin','seller');
  const items = parseItems(body,'sale');
  const payment = enumValue(body.payment_method,['cash','card','transfer'],'Medio de pago');
  const customerId = body.customer_id ? intValue(body.customer_id,'Cliente',1) : null;
  const requestId = textValue(body.request_id,'Identificador de operación',{max:80});
  const fingerprint = createHash('sha256').update(JSON.stringify({items:items.slice().sort((a,b)=>a.product_id-b.product_id),payment,customerId})).digest('hex');
  return transaction(db,() => {
    const existing = db.prepare('SELECT * FROM sales WHERE request_id=?').get(requestId);
    if (existing) {
      if (existing.user_id !== user.id || existing.request_hash !== fingerprint) throw new AppError('Este identificador ya corresponde a otra venta.',409);
      return {id:existing.id,total:existing.total,repeated:true};
    }
    const cash = openCashForSale(db);
    const cashMessage = saleCashMessage(cash);
    if (cashMessage) throw new AppError(cashMessage);
    const customer = customerId ? row(db,'customers',customerId) : null;
    let total = 0;
    const lines = items.map(item => {
      const p = row(db,'products',item.product_id);
      // H-05: una variante inactiva no se vende; el mensaje dice el motivo real.
      if (!p.active) throw new AppError(`${p.model}, talla ${p.size}, ${p.color}: la variante está inactiva y no se puede vender.`);
      if (p.stock < item.quantity) throw new AppError(`Stock insuficiente para ${p.model}, talla ${p.size}. Disponible: ${p.stock}.`);
      total += p.price * item.quantity;
      return {...item,product:p};
    });
    if (!Number.isSafeInteger(total) || total <= 0 || total > 1000000000) throw new AppError('El total de la venta no es válido.');
    // DEF-01: si el navegador informa el total que vio el vendedor y el precio cambió, no se registra la venta.
    if (body.expected_total !== undefined && body.expected_total !== null) {
      const expected = Number(body.expected_total);
      if (!Number.isSafeInteger(expected) || expected < 0) throw new AppError('El total mostrado no es válido.');
      if (expected !== total) throw new AppError(`El precio de uno o más productos cambió. Nuevo total: S/ ${(total/100).toFixed(2)}. Revisa el carrito y confirma de nuevo.`,409,'PRICE_CHANGED');
    }
    const at = now();
    const id = Number(db.prepare(`INSERT INTO sales(customer_id,user_id,cash_session_id,payment_method,total,request_id,request_hash,created_at,customer_name,customer_document,seller_name)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(customerId,user.id,cash.id,payment,total,requestId,fingerprint,at,customer?.name ?? 'Cliente general',customer?.document ?? '',user.name).lastInsertRowid);
    const insertLine = db.prepare(`INSERT INTO sale_items(sale_id,product_id,quantity,unit_price,unit_cost,sku,brand,model,size,color)
      VALUES(?,?,?,?,?,?,?,?,?,?)`);
    for (const i of lines) {
      const { price,cost,sku,brand,model,size,color } = i.product;
      insertLine.run(id,i.product_id,i.quantity,price,cost,sku,brand,model,size,color);
      db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(i.quantity,i.product_id);
      db.prepare("INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,sale_id,created_at) VALUES(?,?,'sale',?,?,?,?)").run(i.product_id,user.id,-i.quantity,`Venta V-${String(id).padStart(4,'0')}`,id,at);
    }
    if (payment === 'cash') db.prepare("INSERT INTO cash_movements(session_id,user_id,type,amount,reason,sale_id,created_at) VALUES(?,?,'sale',?,?,?,?)").run(cash.id,user.id,total,`Venta V-${String(id).padStart(4,'0')}`,id,at);
    return {id,total};
  });
}
export function saleDetail(db,user,id) {
  requireRole(user,'admin','seller');
  const sale = row(db,'sales',id);
  delete sale.request_hash; delete sale.request_id;
  sale.items = db.prepare('SELECT quantity,unit_price,sku,brand,model,size,color FROM sale_items WHERE sale_id=? ORDER BY id').all(sale.id);
  return sale;
}
export function openCash(db,user,body) {
  requireCashAccess(user);
  const amount = moneyValue(body.opening_amount,'Fondo inicial',true,LIMITS.cashOpeningMax);
  return transaction(db,() => {
    if (cashStatus(db)) throw new AppError('Ya hay una caja abierta.',409);
    const id = Number(db.prepare('INSERT INTO cash_sessions(opened_by,opened_at,opening_amount) VALUES(?,?,?)').run(user.id,now(),amount).lastInsertRowid);
    return {id};
  });
}
export function moveCash(db,user,body) {
  requireCashAccess(user);
  const type = enumValue(body.type,['income','expense'],'Tipo de movimiento');
  const amount = moneyValue(body.amount,'Importe',false,user.role === 'admin' ? LIMITS.cashMoveMax.admin : LIMITS.cashMoveMax.seller);
  const reason = reasonValue(body.reason,'Motivo');
  return transaction(db,() => {
    const cash = cashStatus(db);
    if (!cash) throw new AppError('Primero abre la caja.');
    if (businessDate(new Date(cash.opened_at)) !== businessDate()) throw new AppError('Cierra la caja anterior y abre la caja de hoy.');
    if (type === 'expense' && amount > cash.expected) throw new AppError('El egreso supera el efectivo disponible en caja.');
    return {id:Number(db.prepare('INSERT INTO cash_movements(session_id,user_id,type,amount,reason,created_at) VALUES(?,?,?,?,?,?)').run(cash.id,user.id,type,amount,reason,now()).lastInsertRowid)};
  });
}
export function closeCash(db,user,body) {
  requireCashAccess(user);
  const counted = moneyValue(body.counted_amount,'Efectivo contado',true,LIMITS.cashCountedMax);
  return transaction(db,() => {
    const cash = cashStatus(db);
    if (!cash) throw new AppError('No hay una caja abierta.');
    db.prepare('UPDATE cash_sessions SET closed_by=?,closed_at=?,counted_amount=?,expected_amount=?,difference=? WHERE id=?').run(user.id,now(),counted,cash.expected,counted-cash.expected,cash.id);
    return {id:cash.id,expected:cash.expected,counted,difference:counted-cash.expected};
  });
}
export function saveUser(db,user,body,id) {
  requireRole(user,'admin');
  const name = personNameValue(body.name,'Nombre',LIMITS.text.userName);
  const email = emailValue(body.email);
  const role = enumValue(body.role,Object.keys(roles),'Rol');
  const active = intValue(body.active ?? 1,'Estado',0,1);
  const requestedCashAccess = body.cash_access === undefined ? undefined : intValue(body.cash_access,'Permiso de caja',0,1);
  if (requestedCashAccess === 1 && role !== 'seller') throw new AppError('El permiso individual de caja se asigna al rol Vendedor.');
  let passwordHash;
  if (!id || body.password) {
    passwordHash = hashPassword(passwordValue(body.password));
  }
  return transaction(db,() => {
    // H-04: el mensaje dice qué campo está repetido.
    if (db.prepare('SELECT id FROM users WHERE email=? AND id IS NOT ?').get(email,id ? Number(id) : null)) throw new AppError('Correo: ya está registrado por otro usuario.',409);
    if (id) {
      const old = row(db,'users',id);
      if (old.id === user.id && (!active || role !== 'admin')) throw new AppError('No puedes desactivar tu cuenta ni quitarte el rol de administrador.');
      if (old.role === 'admin' && (!active || role !== 'admin') && db.prepare("SELECT count(*) AS n FROM users WHERE role='admin' AND active=1").get().n <= 1) throw new AppError('Debe existir al menos un administrador activo.');
      const cashAccess = role === 'seller' ? requestedCashAccess ?? old.cash_access : 0;
      db.prepare('UPDATE users SET name=?,email=?,role=?,active=?,password_hash=?,cash_access=? WHERE id=?').run(name,email,role,active,passwordHash ?? old.password_hash,cashAccess,old.id);
      if (passwordHash || old.role !== role || old.cash_access !== cashAccess || !active) db.prepare('DELETE FROM sessions WHERE user_id=?').run(old.id);
      return {id:old.id};
    }
    return {id:Number(db.prepare('INSERT INTO users(name,email,password_hash,role,active,created_at,cash_access) VALUES(?,?,?,?,?,?,?)').run(name,email,passwordHash,role,active,now(),requestedCashAccess ?? 0).lastInsertRowid)};
  });
}
