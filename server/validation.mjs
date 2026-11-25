export class AppError extends Error {
  constructor(message, status = 400, code) { super(message); this.status = status; if (code) this.code = code; }
}
export function textValue(value, label, { max = 160, optional = false } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new AppError(`${label}: ingresa un texto de 1 a ${max} caracteres.`);
  return value.trim();
}
export function intValue(value, label, min = 0, max = 1000000) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max) throw new AppError(`${label}: debe ser un entero entre ${min} y ${max}.`);
  return value;
}
// Topes de negocio aprobados por el equipo (CC-10). Importes en soles. El servidor los entrega a la pantalla en /api/limits.
export const LIMITS = Object.freeze({
  priceMax: 20000, costMax: 20000, purchaseUnitCostMax: 20000, cashCountedMax: 10000000,
  cashOpeningMax: 10000, cashMoveMax: Object.freeze({ seller: 2000, admin: 20000 }),
  adjustMax: Object.freeze({ warehouse: 200, admin: 2000 }), initialStockMax: 2000,
  reportMaxDays: 1096, reasonMin: 5, sizeMin: 15, sizeMax: 50, phoneMin: 7, phoneMax: 15, passwordMin: 8, reportYears: 3,
  text: Object.freeze({ sku: 40, brand: 60, model: 100, color: 40, name: 120, userName: 100, contact: 100, email: 120, reason: 250, note: 250, document: 20, phone: 30 }),
});
export function moneyValue(value, label = 'Importe', allowZero = false, max = LIMITS.priceMax) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < (allowZero ? 0 : 0.01) || value > max || Math.abs(value * 100 - Math.round(value * 100)) > 0.00001) throw new AppError(`${label}: ingresa un importe válido, ${allowZero ? 'de 0' : 'desde 0.01'} hasta S/ ${max} y con hasta dos decimales.`);
  return Math.round(value * 100);
}
export function enumValue(value, allowed, label) {
  if (!allowed.includes(value)) throw new AppError(`${label}: selecciona una opción válida.`);
  return value;
}
export function emailValue(value, optional = false) {
  const email = textValue(value, 'Correo', { max: LIMITS.text.email, optional }).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('Ingresa un correo electrónico válido.');
  return email;
}
export function dateRange(search) {
  const to = search.get('to') || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const from = search.get('from') || new Date(Date.parse(`${today}T17:00:00Z`) - 29 * 86400000).toISOString().slice(0, 10);
  for (const value of [from,to]) if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) !== value) throw new AppError('El rango de fechas no es válido.');
  if (from > to) throw new AppError('La fecha inicial debe ser anterior o igual a la final.');
  if ((Date.parse(to) - Date.parse(from)) / 86400000 > LIMITS.reportMaxDays) throw new AppError(`El rango de fechas no puede superar ${LIMITS.reportYears} años.`);
  return { from, to, start: `${from}T05:00:00.000Z`, end: new Date(Date.parse(`${to}T05:00:00Z`) + 86400000).toISOString() };
}

// ---- Validaciones de formato de la ronda 3 (H-06 a H-13) ----
export function reasonValue(value, label = 'Motivo') {
  const text = textValue(value, label, { max: LIMITS.text.reason });
  if (text.replace(/[^\p{L}\p{N}]/gu, '').length < LIMITS.reasonMin) throw new AppError(`${label}: describe el motivo con al menos ${LIMITS.reasonMin} letras o números.`);
  return text;
}
export function skuValue(value) {
  const sku = textValue(value, 'SKU', { max: LIMITS.text.sku }).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(sku)) throw new AppError('SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios.');
  return sku;
}
export function sizeValue(value) {
  const size = typeof value === 'string' ? value.trim() : '';
  const n = Number(size);
  if (!/^\d{2}(\.5)?$/.test(size) || n < LIMITS.sizeMin || n > LIMITS.sizeMax) throw new AppError(`Talla: ingresa una talla entre ${LIMITS.sizeMin} y ${LIMITS.sizeMax} (se permiten medias tallas, ej. 40.5).`);
  return size;
}
export function colorValue(value) {
  const color = textValue(value, 'Color', { max: LIMITS.text.color });
  if (!/^[\p{L}][\p{L} /-]*$/u.test(color)) throw new AppError('Color: usa solo letras, espacios, "/" o "-" (ej. Blanco/Negro).');
  return color;
}
export function personNameValue(value, label = 'Nombre', max = LIMITS.text.name) {
  const name = textValue(value, label, { max });
  if (!/\p{L}/u.test(name)) throw new AppError(`${label}: debe contener letras, no solo números.`);
  return name;
}
// Mismo criterio para clientes y proveedores (decisión del equipo): DNI de 8 dígitos, RUC de 11 que empieza en 10, 15, 17 o 20, o carné de extranjería (9 a 12 caracteres).
export function documentValue(value) {
  const doc = textValue(value, 'Documento', { max: LIMITS.text.document, optional: true }).toUpperCase();
  if (!doc) return '';
  if (/^\d{8}$/.test(doc) || /^(10|15|17|20)\d{9}$/.test(doc) || /^\d{9}$/.test(doc) || (/^[A-Z0-9]{9,12}$/.test(doc) && /[A-Z]/.test(doc))) return doc;
  throw new AppError('Documento: DNI de 8 dígitos, RUC de 11 dígitos (empieza con 10, 15, 17 o 20) o carné de extranjería de 9 a 12 caracteres.');
}
export function phoneValue(value) {
  const phone = textValue(value, 'Teléfono', { max: LIMITS.text.phone, optional: true });
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d\s()-]+$/.test(phone) || digits.length < LIMITS.phoneMin || digits.length > LIMITS.phoneMax) throw new AppError(`Teléfono: ingresa de ${LIMITS.phoneMin} a ${LIMITS.phoneMax} dígitos (se permiten +, espacios y guiones).`);
  return phone;
}
export function passwordValue(value) {
  if (typeof value !== 'string' || value.length < LIMITS.passwordMin || value.length > 128) throw new AppError(`La contraseña debe tener entre ${LIMITS.passwordMin} y 128 caracteres.`);
  if (!/\p{L}/u.test(value) || !/\d/.test(value)) throw new AppError('La contraseña debe incluir al menos una letra y un número.');
  return value;
}
