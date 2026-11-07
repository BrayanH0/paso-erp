import { createHash } from 'node:crypto';
import { transaction, now, businessDate } from './database.mjs';
import {
  AppError,
  textValue,
  intValue,
  moneyValue,
  enumValue,
  emailValue,
  reasonValue,
  skuValue,
  sizeValue,
  colorValue,
  personNameValue,
  documentValue,
  phoneValue,
  passwordValue,
} from './validation.mjs';
import { hashPassword, roles } from './auth.mjs';

const MAX_PRICE = 2000000; // céntimos: S/ 20,000.00
const MAX_OPENING = 1000000; // céntimos: S/ 10,000.00
// Límites que el frontend repite en FORM_RULES (public/app.js); tests/qa-correcciones.test.mjs los compara.
export const LIMITS = Object.freeze({ price: MAX_PRICE, opening: MAX_OPENING, model: 100, contact: 100 });
const ADJUST_LIMIT = { admin: 100000, warehouse: 200 };
const CASH_MOVE_LIMIT = { admin: 1000000000, seller: 200000 }; // céntimos: sin tope práctico / S/ 2,000.00

export function requireRole(user, ...allowed) {
  if (!allowed.includes(user.role))
    throw new AppError('Tu rol no tiene permiso para esta acción.', 403);
}
const row = (db, table, id) => {
  const record = db
    .prepare(`SELECT * FROM ${table} WHERE id=?`)
    .get(intValue(Number(id), 'Identificador', 1));
  if (!record) throw new AppError('El registro no existe.', 404);
  return record;
};
export function cashStatus(db) {
  const session = db
    .prepare(
      'SELECT c.*,u.name AS opened_by_name FROM cash_sessions c JOIN users u ON u.id=c.opened_by WHERE c.closed_at IS NULL',
    )
    .get();
  if (!session) return null;
  const totals = db
    .prepare(
      "SELECT COALESCE(SUM(CASE WHEN type IN ('sale','income') THEN amount ELSE 0 END),0) AS income,COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense FROM cash_movements WHERE session_id=?",
    )
    .get(session.id);
  return {
    ...session,
    ...totals,
    expected: session.opening_amount + totals.income - totals.expense,
  };
}
export function listProducts(db, user) {
  const products = db.prepare('SELECT * FROM products ORDER BY active DESC,id DESC').all();
  return products.map(p => {
    if (user.role !== 'admin') {
      delete p.cost;
    }
    return p;
  });
}
export function saveProduct(db, user, body, id) {
  requireRole(user, 'admin');
  const values = [
    skuValue(body.sku),
    textValue(body.brand, 'Marca', { max: 60 }),
    textValue(body.model, 'Modelo', { max: LIMITS.model }),
    enumValue(
      body.category,
      ['Urbanas', 'Running', 'Lifestyle', 'Basketball', 'Training'],
      'Categoría',
    ),
    sizeValue(body.size),
    colorValue(body.color),
    moneyValue(body.cost, 'Costo', true),
    moneyValue(body.price, 'Precio'),
    intValue(body.min_stock, 'Stock mínimo', 0, 10000),
  ];
  // M3: tope realista y sin vender a pérdida. El costo 0 se permite (muestras o regalos), ver CC-04.
  if (values[7] > MAX_PRICE) throw new AppError('Precio: el máximo permitido es S/ 20,000.00.');
  if (values[6] > MAX_PRICE) throw new AppError('Costo: el máximo permitido es S/ 20,000.00.');
  // QA-01: un producto con precio bajo el costo (por el costo promedio de una compra) se puede desactivar.
  const deactivating = id && body.active !== undefined && intValue(body.active, 'Estado', 0, 1) === 0;
  if (values[7] < values[6] && !deactivating)
    throw new AppError('El precio de venta no puede ser menor que el costo.');
  const initial = id ? 0 : intValue(body.initial_stock ?? 0, 'Stock inicial', 0, 100000);
  return transaction(db, () => {
    // QA-06: mensaje propio para un SKU repetido (la columna ya es UNIQUE sin distinguir mayúsculas).
    if (db.prepare('SELECT 1 FROM products WHERE sku=? AND id<>?').get(values[0], id ? Number(id) : 0))
      throw new AppError(`Ya existe un producto con el SKU ${values[0]}.`, 409);
    // A2: una sola variante por marca + modelo + talla + color.
    const twin = db
      .prepare(
        'SELECT sku FROM products WHERE lower(brand)=lower(?) AND lower(model)=lower(?) AND size=? AND lower(color)=lower(?) AND id<>?',
      )
      .get(values[1], values[2], values[4], values[5], id ? Number(id) : 0);
    if (twin)
      throw new AppError(`Esa variante ya existe con el SKU ${twin.sku}. Edita ese producto.`, 409);
    if (id) {
      const product = row(db, 'products', id);
      const active =
        body.active === undefined ? product.active : intValue(body.active, 'Estado', 0, 1);
      db.prepare(
        'UPDATE products SET sku=?,brand=?,model=?,category=?,size=?,color=?,cost=?,price=?,min_stock=?,active=? WHERE id=?',
      ).run(...values, active, product.id);
      return { id: product.id };
    }
    const productId = Number(
      db
        .prepare(
          'INSERT INTO products(sku,brand,model,category,size,color,cost,price,min_stock,stock,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        )
        .run(...values, initial, now()).lastInsertRowid,
    );
    if (initial)
      db.prepare(
        "INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,created_at) VALUES(?,?,'initial',?,'Stock inicial del producto',?)",
      ).run(productId, user.id, initial, now());
    return { id: productId };
  });
}
export function adjustStock(db, user, body) {
  requireRole(user, 'admin', 'warehouse');
  const productId = intValue(body.product_id, 'Producto', 1);
  const quantity = intValue(body.quantity, 'Cantidad', -100000, 100000);
  if (!quantity) throw new AppError('La cantidad debe ser distinta de cero.');
  if (Math.abs(quantity) > ADJUST_LIMIT[user.role])
    throw new AppError(
      `Un ajuste de ${user.role === 'admin' ? 'administrador' : 'almacén'} no puede superar ${ADJUST_LIMIT[user.role]} pares. Para cantidades mayores registra una compra o pide a un administrador.`,
    );
  const reason = reasonValue(body.reason);
  return transaction(db, () => {
    const product = row(db, 'products', productId);
    if (!product.active) throw new AppError('El producto está inactivo.');
    if (product.stock + quantity < 0)
      throw new AppError('El ajuste dejaría el inventario con stock negativo.');
    db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(quantity, productId);
    db.prepare(
      "INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,created_at) VALUES(?,?,'adjustment',?,?,?)",
    ).run(productId, user.id, quantity, reason, now());
    return { stock: product.stock + quantity };
  });
}
export function saveContact(db, user, kind, body, id) {
  if (kind === 'suppliers') requireRole(user, 'admin');
  else requireRole(user, 'admin', 'seller');
  const values = [
    personNameValue(body.name),
    documentValue(body.document, kind),
    phoneValue(body.phone),
    emailValue(body.email, true),
  ];
  if (kind === 'suppliers')
    values.push(textValue(body.contact, 'Contacto', { max: LIMITS.contact, optional: true }));
  if (values[1]) {
    const same = db
      .prepare(`SELECT name FROM ${kind} WHERE document=? AND id<>?`)
      .get(values[1], id ? Number(id) : 0);
    if (same)
      throw new AppError(`Ya existe un registro con el documento ${values[1]}: ${same.name}.`, 409);
  }
  const fields =
    kind === 'suppliers' ? 'name,document,phone,email,contact' : 'name,document,phone,email';
  if (id) {
    row(db, kind, id);
    db.prepare(
      `UPDATE ${kind} SET ${fields
        .split(',')
        .map(f => `${f}=?`)
        .join(',')} WHERE id=?`,
    ).run(...values, Number(id));
    return { id: Number(id) };
  }
  return {
    id: Number(
      db
        .prepare(
          `INSERT INTO ${kind}(${fields},created_at) VALUES(${values.map(() => '?').join(',')},?)`,
        )
        .run(...values, now()).lastInsertRowid,
    ),
  };
}
function parseItems(body, type) {
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 100)
    throw new AppError('Agrega entre 1 y 100 productos.');
  const seen = new Set();
  return body.items.map(item => {
    const productId = intValue(item.product_id, 'Producto', 1);
    if (seen.has(productId))
      throw new AppError('Combina las cantidades de un mismo producto en una sola línea.');
    seen.add(productId);
    return {
      product_id: productId,
      quantity: intValue(item.quantity, 'Cantidad', 1, 10000),
      ...(type === 'purchase' ? { unit_cost: moneyValue(item.unit_cost, 'Costo unitario') } : {}),
    };
  });
}
export function createPurchase(db, user, body) {
  requireRole(user, 'admin');
  const supplierId = intValue(body.supplier_id, 'Proveedor', 1);
  const items = parseItems(body, 'purchase');
  // QA-01: el costo unitario de compra respeta el mismo tope que el costo del producto (CC-04).
  if (items.some(i => i.unit_cost > MAX_PRICE))
    throw new AppError('Costo unitario: el máximo permitido es S/ 20,000.00.');
  const note = textValue(body.note, 'Observación', { max: 250, optional: true });
  return transaction(db, () => {
    row(db, 'suppliers', supplierId);
    for (const item of items)
      if (!row(db, 'products', item.product_id).active)
        throw new AppError('La compra contiene un producto inactivo.');
    const total = items.reduce((s, i) => s + i.quantity * i.unit_cost, 0);
    if (!Number.isSafeInteger(total) || total > 1000000000)
      throw new AppError('El importe de la compra excede el límite permitido.');
    const id = Number(
      db
        .prepare(
          'INSERT INTO purchases(supplier_id,user_id,total,note,created_at) VALUES(?,?,?,?,?)',
        )
        .run(supplierId, user.id, total, note, now()).lastInsertRowid,
    );
    for (const i of items)
      db.prepare(
        'INSERT INTO purchase_items(purchase_id,product_id,quantity,unit_cost,sku,brand,model,size,color) SELECT ?,?,?,?,sku,brand,model,size,color FROM products WHERE id=?',
      ).run(id, i.product_id, i.quantity, i.unit_cost, i.product_id);
    return { id };
  });
}
export function receivePurchase(db, user, id) {
  requireRole(user, 'admin', 'warehouse');
  return transaction(db, () => {
    const p = row(db, 'purchases', id);
    if (p.status !== 'pending') throw new AppError('Esta compra ya fue recibida.', 409);
    if (db.prepare('SELECT 1 FROM purchase_cancellations WHERE purchase_id=?').get(p.id))
      throw new AppError('Esta compra fue anulada y no puede recibirse.', 409);
    const items = db.prepare('SELECT * FROM purchase_items WHERE purchase_id=?').all(p.id);
    // M4: no sumar stock a productos desactivados después de registrar la compra.
    for (const item of items)
      if (!row(db, 'products', item.product_id).active)
        throw new AppError(
          `El producto ${item.sku || item.product_id} está inactivo. Reactívalo o anula la compra.`,
        );
    const warnings = [];
    for (const item of items) {
      // A1: costo promedio ponderado en lugar de reemplazar el costo anterior.
      const product = row(db, 'products', item.product_id);
      const cost = Math.round(
        (product.stock * product.cost + item.quantity * item.unit_cost) /
          (product.stock + item.quantity),
      );
      // QA-01: la recepción no se bloquea, pero avisa si la variante quedaría vendiéndose a pérdida.
      if (cost > product.price)
        warnings.push(
          `${product.sku}: el costo promedio (S/ ${(cost / 100).toFixed(2)}) supera el precio de venta (S/ ${(product.price / 100).toFixed(2)}). Revisa el precio en Productos.`,
        );
      db.prepare('UPDATE products SET stock=stock+?,cost=? WHERE id=?').run(
        item.quantity,
        cost,
        item.product_id,
      );
      db.prepare(
        "INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,purchase_id,created_at) VALUES(?,?,'purchase',?,?,?,?)",
      ).run(
        item.product_id,
        user.id,
        item.quantity,
        `Recepción C-${String(p.id).padStart(4, '0')}`,
        p.id,
        now(),
      );
    }
    db.prepare("UPDATE purchases SET status='received',received_at=? WHERE id=?").run(now(), p.id);
    return { id: p.id, warnings };
  });
}
export function purchaseDetail(db, user, id) {
  requireRole(user, 'admin', 'warehouse');
  const purchase = row(db, 'purchases', id);
  purchase.supplier_name = row(db, 'suppliers', purchase.supplier_id).name;
  purchase.items = db
    .prepare(
      'SELECT i.product_id,i.quantity,i.unit_cost,COALESCE(i.sku,p.sku) AS sku,COALESCE(i.brand,p.brand) AS brand,COALESCE(i.model,p.model) AS model,COALESCE(i.size,p.size) AS size,COALESCE(i.color,p.color) AS color FROM purchase_items i JOIN products p ON p.id=i.product_id WHERE i.purchase_id=?',
    )
    .all(purchase.id);
  const cancel = db
    .prepare(
      'SELECT c.reason,c.created_at,u.name AS user_name FROM purchase_cancellations c JOIN users u ON u.id=c.user_id WHERE c.purchase_id=?',
    )
    .get(purchase.id);
  purchase.cancellation = cancel || null;
  if (cancel) purchase.status = 'cancelled'; // R8: mismo estado que el listado
  if (user.role !== 'admin') {
    delete purchase.total;
    for (const item of purchase.items) delete item.unit_cost;
  }
  return purchase;
}
export function createSale(db, user, body) {
  requireRole(user, 'admin', 'seller');
  const items = parseItems(body, 'sale');
  const payment = enumValue(body.payment_method, ['cash', 'card', 'transfer'], 'Medio de pago');
  const customerId = body.customer_id ? intValue(body.customer_id, 'Cliente', 1) : null;
  const requestId = textValue(body.request_id, 'Identificador de operación', { max: 80 });
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        items: items.slice().sort((a, b) => a.product_id - b.product_id),
        payment,
        customerId,
      }),
    )
    .digest('hex');
  return transaction(db, () => {
    const existing = db.prepare('SELECT * FROM sales WHERE request_id=?').get(requestId);
    if (existing) {
      if (existing.user_id !== user.id || existing.request_hash !== fingerprint)
        throw new AppError('Este identificador ya corresponde a otra venta.', 409);
      return { id: existing.id, total: existing.total, repeated: true };
    }
    const cash = cashStatus(db);
    if (!cash) throw new AppError('Abre la caja antes de registrar una venta.');
    if (businessDate(new Date(cash.opened_at)) !== businessDate())
      throw new AppError('La caja pertenece a otra fecha. Ciérrala y abre la caja de hoy.');
    if (customerId) row(db, 'customers', customerId);
    let total = 0;
    const lines = items.map(item => {
      const p = row(db, 'products', item.product_id);
      if (!p.active || p.stock < item.quantity)
        throw new AppError(
          `Stock insuficiente para ${p.model}, talla ${p.size}. Disponible: ${p.active ? p.stock : 0}.`,
        );
      total += p.price * item.quantity;
      return { ...item, unit_price: p.price, unit_cost: p.cost, product: p };
    });
    if (!Number.isSafeInteger(total) || total <= 0 || total > 1000000000)
      throw new AppError('El total de la venta no es válido.');
    const at = now();
    const id = Number(
      db
        .prepare(
          'INSERT INTO sales(customer_id,user_id,cash_session_id,payment_method,total,request_id,request_hash,created_at) VALUES(?,?,?,?,?,?,?,?)',
        )
        .run(customerId, user.id, cash.id, payment, total, requestId, fingerprint, at)
        .lastInsertRowid,
    );
    for (const i of lines) {
      db.prepare(
        'INSERT INTO sale_items(sale_id,product_id,quantity,unit_price,unit_cost,sku,brand,model,size,color) VALUES(?,?,?,?,?,?,?,?,?,?)',
      ).run(
        id,
        i.product_id,
        i.quantity,
        i.unit_price,
        i.unit_cost,
        i.product.sku,
        i.product.brand,
        i.product.model,
        i.product.size,
        i.product.color,
      );
      db.prepare('UPDATE products SET stock=stock-? WHERE id=?').run(i.quantity, i.product_id);
      db.prepare(
        "INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,sale_id,created_at) VALUES(?,?,'sale',?,?,?,?)",
      ).run(i.product_id, user.id, -i.quantity, `Venta V-${String(id).padStart(4, '0')}`, id, at);
    }
    if (payment === 'cash')
      db.prepare(
        "INSERT INTO cash_movements(session_id,user_id,type,amount,reason,sale_id,created_at) VALUES(?,?,'sale',?,?,?,?)",
      ).run(cash.id, user.id, total, `Venta V-${String(id).padStart(4, '0')}`, id, at);
    return { id, total };
  });
}
export function saleDetail(db, user, id) {
  requireRole(user, 'admin', 'seller');
  row(db, 'sales', id);
  const sale = db
    .prepare(
      "SELECT s.*,COALESCE(c.name,'Cliente general') AS customer_name,COALESCE(c.document,'') AS customer_document,u.name AS seller_name FROM sales s LEFT JOIN customers c ON c.id=s.customer_id JOIN users u ON u.id=s.user_id WHERE s.id=?",
    )
    .get(Number(id));
  delete sale.request_hash;
  delete sale.request_id;
  // C2: se muestran los datos guardados al vender; el catálogo actual solo se usa en ventas antiguas sin copia.
  sale.items = db
    .prepare(
      'SELECT si.quantity,si.unit_price,COALESCE(si.sku,p.sku) AS sku,COALESCE(si.brand,p.brand) AS brand,COALESCE(si.model,p.model) AS model,COALESCE(si.size,p.size) AS size,COALESCE(si.color,p.color) AS color FROM sale_items si JOIN products p ON p.id=si.product_id WHERE si.sale_id=?',
    )
    .all(Number(id));
  sale.void =
    db
      .prepare(
        'SELECT v.reason,v.created_at,u.name AS user_name FROM sale_voids v JOIN users u ON u.id=v.user_id WHERE v.sale_id=?',
      )
      .get(Number(id)) || null;
  return sale;
}

// C3: anulación de una venta de la caja abierta. Revierte stock y efectivo y conserva el registro.
export function voidSale(db, user, id, body) {
  requireRole(user, 'admin');
  const reason = reasonValue(body.reason, 'Motivo de anulación');
  return transaction(db, () => {
    const sale = row(db, 'sales', id);
    if (db.prepare('SELECT 1 FROM sale_voids WHERE sale_id=?').get(sale.id))
      throw new AppError('Esta venta ya fue anulada.', 409);
    const cash = cashStatus(db);
    if (!cash || cash.id !== sale.cash_session_id)
      throw new AppError(
        'Solo se pueden anular ventas de la caja abierta. Una venta de una caja cerrada requiere un proceso de devolución, fuera del alcance actual.',
        409,
      );
    if (sale.payment_method === 'cash' && sale.total > cash.expected)
      throw new AppError('No hay efectivo suficiente en caja para devolver esta venta.', 409);
    const at = now();
    const code = `V-${String(sale.id).padStart(4, '0')}`;
    for (const item of db.prepare('SELECT * FROM sale_items WHERE sale_id=?').all(sale.id)) {
      db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(
        item.quantity,
        item.product_id,
      );
      db.prepare(
        "INSERT INTO stock_movements(product_id,user_id,type,quantity,reason,sale_id,created_at) VALUES(?,?,'adjustment',?,?,?,?)",
      ).run(item.product_id, user.id, item.quantity, `Anulación ${code}: ${reason}`, sale.id, at);
    }
    if (sale.payment_method === 'cash')
      db.prepare(
        "INSERT INTO cash_movements(session_id,user_id,type,amount,reason,created_at) VALUES(?,?,'expense',?,?,?)",
      ).run(cash.id, user.id, sale.total, `Anulación ${code}: ${reason}`, at);
    db.prepare('INSERT INTO sale_voids(sale_id,user_id,reason,created_at) VALUES(?,?,?,?)').run(
      sale.id,
      user.id,
      reason,
      at,
    );
    return { id: sale.id };
  });
}

// C3: anulación de una compra pendiente.
export function cancelPurchase(db, user, id, body) {
  requireRole(user, 'admin');
  const reason = reasonValue(body.reason, 'Motivo de anulación');
  return transaction(db, () => {
    const purchase = row(db, 'purchases', id);
    if (purchase.status !== 'pending')
      throw new AppError('Solo se pueden anular compras pendientes de recepción.', 409);
    if (db.prepare('SELECT 1 FROM purchase_cancellations WHERE purchase_id=?').get(purchase.id))
      throw new AppError('Esta compra ya fue anulada.', 409);
    db.prepare(
      'INSERT INTO purchase_cancellations(purchase_id,user_id,reason,created_at) VALUES(?,?,?,?)',
    ).run(purchase.id, user.id, reason, now());
    return { id: purchase.id };
  });
}

// A5 / RF11: el administrador siempre puede operar caja; un vendedor solo si está autorizado.
function requireCash(user) {
  requireRole(user, 'admin', 'seller');
  if (user.role === 'seller' && !user.can_cash)
    throw new AppError('Tu usuario no está autorizado para operar la caja.', 403);
}
export function openCash(db, user, body) {
  requireCash(user);
  const amount = moneyValue(body.opening_amount, 'Fondo inicial', true);
  if (amount > MAX_OPENING) throw new AppError('Fondo inicial: el máximo es S/ 10,000.00.');
  return transaction(db, () => {
    if (cashStatus(db)) throw new AppError('Ya hay una caja abierta.', 409);
    const id = Number(
      db
        .prepare('INSERT INTO cash_sessions(opened_by,opened_at,opening_amount) VALUES(?,?,?)')
        .run(user.id, now(), amount).lastInsertRowid,
    );
    return { id };
  });
}
export function moveCash(db, user, body) {
  requireCash(user);
  const type = enumValue(body.type, ['income', 'expense'], 'Tipo de movimiento');
  const amount = moneyValue(body.amount);
  if (amount > CASH_MOVE_LIMIT[user.role])
    throw new AppError(
      'El importe supera el máximo por movimiento para tu rol (S/ 2,000.00). Pide a un administrador que lo registre.',
    );
  const reason = reasonValue(body.reason);
  return transaction(db, () => {
    const cash = cashStatus(db);
    if (!cash) throw new AppError('Primero abre la caja.');
    if (businessDate(new Date(cash.opened_at)) !== businessDate())
      throw new AppError('Cierra la caja anterior y abre la caja de hoy.');
    if (type === 'expense' && amount > cash.expected)
      throw new AppError('El egreso supera el efectivo disponible en caja.');
    return {
      id: Number(
        db
          .prepare(
            'INSERT INTO cash_movements(session_id,user_id,type,amount,reason,created_at) VALUES(?,?,?,?,?,?)',
          )
          .run(cash.id, user.id, type, amount, reason, now()).lastInsertRowid,
      ),
    };
  });
}
export function closeCash(db, user, body) {
  requireCash(user);
  const counted = moneyValue(body.counted_amount, 'Efectivo contado', true);
  return transaction(db, () => {
    const cash = cashStatus(db);
    if (!cash) throw new AppError('No hay una caja abierta.');
    if (user.role !== 'admin' && cash.opened_by !== user.id)
      throw new AppError('Solo quien abrió la caja o un administrador puede cerrarla.', 403);
    const difference = counted - cash.expected;
    const note = difference
      ? reasonValue(body.note, 'Explicación de la diferencia')
      : textValue(body.note, 'Nota', { max: 250, optional: true });
    db.prepare(
      'UPDATE cash_sessions SET closed_by=?,closed_at=?,counted_amount=?,expected_amount=?,difference=?,close_note=? WHERE id=?',
    ).run(user.id, now(), counted, cash.expected, difference, note, cash.id);
    return { id: cash.id, expected: cash.expected, counted, difference };
  });
}
export function saveUser(db, user, body, id) {
  requireRole(user, 'admin');
  const name = personNameValue(body.name, 'Nombre', 100);
  const email = emailValue(body.email);
  const role = enumValue(body.role, Object.keys(roles), 'Rol');
  const active = intValue(body.active ?? 1, 'Estado', 0, 1);
  // Por defecto un vendedor nuevo NO opera caja; el administrador lo autoriza expresamente.
  // Al editar sin enviar can_cash se conserva el valor actual (revisión R3).
  const canCashInput =
    body.can_cash ??
    (id ? db.prepare('SELECT can_cash FROM users WHERE id=?').get(id)?.can_cash : undefined) ??
    (role === 'seller' ? 0 : 1);
  const canCash = intValue(canCashInput, 'Permiso de caja', 0, 1);
  let passwordHash;
  if (!id || body.password) passwordHash = hashPassword(passwordValue(body.password));
  return transaction(db, () => {
    // QA-06: mensaje propio para un correo repetido (la columna ya es UNIQUE sin distinguir mayúsculas).
    if (db.prepare('SELECT 1 FROM users WHERE email=? AND id<>?').get(email, id ? Number(id) : 0))
      throw new AppError(`Ya existe un usuario con el correo ${email}.`, 409);
    if (id) {
      const old = row(db, 'users', id);
      if (old.id === user.id && (!active || role !== 'admin'))
        throw new AppError('No puedes desactivar tu cuenta ni quitarte el rol de administrador.');
      // A5-b: solo cuenta si el usuario era un administrador ACTIVO; editar uno inactivo no reduce los activos.
      if (
        old.role === 'admin' &&
        old.active === 1 &&
        (!active || role !== 'admin') &&
        db.prepare("SELECT count(*) AS n FROM users WHERE role='admin' AND active=1").get().n <= 1
      )
        throw new AppError('Debe existir al menos un administrador activo.');
      db.prepare(
        'UPDATE users SET name=?,email=?,role=?,active=?,password_hash=?,can_cash=? WHERE id=?',
      ).run(name, email, role, active, passwordHash ?? old.password_hash, canCash, old.id);
      if (passwordHash || old.role !== role || !active || old.can_cash !== canCash)
        db.prepare('DELETE FROM sessions WHERE user_id=?').run(old.id);
      return { id: old.id };
    }
    return {
      id: Number(
        db
          .prepare(
            'INSERT INTO users(name,email,password_hash,role,active,can_cash,created_at) VALUES(?,?,?,?,?,?,?)',
          )
          .run(name, email, passwordHash, role, active, canCash, now()).lastInsertRowid,
      ),
    };
  });
}
