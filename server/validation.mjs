export class AppError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function textValue(value, label, { max = 160, optional = false } = {}) {
  if (optional && (value === undefined || value === null || value === '')) return '';
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw new AppError(`${label}: ingresa un texto de 1 a ${max} caracteres.`);
  return value.trim();
}
export function intValue(value, label, min = 0, max = 1000000) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < min || value > max)
    throw new AppError(`${label}: debe ser un entero entre ${min} y ${max}.`);
  return value;
}
export function moneyValue(value, label = 'Importe', allowZero = false) {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < (allowZero ? 0 : 0.01) ||
    value > 10000000 ||
    Math.abs(value * 100 - Math.round(value * 100)) > 0.00001
  )
    throw new AppError(`${label}: ingresa un importe válido con hasta dos decimales.`);
  return Math.round(value * 100);
}
export function enumValue(value, allowed, label) {
  if (!allowed.includes(value)) throw new AppError(`${label}: selecciona una opción válida.`);
  return value;
}
export function emailValue(value, optional = false) {
  const email = textValue(value, 'Correo', { max: 120, optional }).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new AppError('Ingresa un correo electrónico válido.');
  return email;
}
export function dateRange(search) {
  const to =
    search.get('to') ||
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const from =
    search.get('from') ||
    new Date(Date.parse(`${today}T17:00:00Z`) - 29 * 86400000).toISOString().slice(0, 10);
  for (const value of [from, to])
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(Date.parse(value)) ||
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value
    )
      throw new AppError('El rango de fechas no es válido.');
  if (from > to) throw new AppError('La fecha inicial debe ser anterior o igual a la final.');
  if ((Date.parse(to) - Date.parse(from)) / 86400000 > 1096)
    throw new AppError('El rango de fechas no puede superar 3 años.');
  return {
    from,
    to,
    start: `${from}T05:00:00.000Z`,
    end: new Date(Date.parse(`${to}T05:00:00Z`) + 86400000).toISOString(),
  };
}

// ---- Validaciones de formato (hallazgos M1, M2, M5, B1 de las pruebas destructivas) ----
export function reasonValue(value, label = 'Motivo') {
  const text = textValue(value, label, { max: 250 });
  if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 5)
    throw new AppError(`${label}: describe el motivo con al menos 5 letras o números.`);
  return text;
}
export function skuValue(value) {
  const sku = textValue(value, 'SKU', { max: 40 }).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(sku))
    throw new AppError('SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios.');
  return sku;
}
export function sizeValue(value) {
  // QA-05: se valida el formato antes que la longitud, para que el mensaje hable de tallas.
  const size = typeof value === 'string' ? value.trim() : '';
  const n = Number(size);
  if (!/^\d{2}(\.5)?$/.test(size) || n < 15 || n > 50)
    throw new AppError(
      'Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5).',
    );
  return size;
}
export function colorValue(value) {
  const color = textValue(value, 'Color', { max: 40 });
  if (!/^[\p{L}][\p{L} /-]*$/u.test(color))
    throw new AppError('Color: usa solo letras, espacios, "/" o "-" (ej. Blanco/Negro).');
  return color;
}
export function personNameValue(value, label = 'Nombre', max = 120) {
  const name = textValue(value, label, { max });
  if (!/\p{L}/u.test(name)) throw new AppError(`${label}: debe contener letras.`);
  return name;
}
export function documentValue(value, kind) {
  const doc = textValue(value, 'Documento', { max: 20, optional: true }).toUpperCase();
  if (!doc) return '';
  if (kind === 'suppliers') {
    if (!/^(10|15|17|20)\d{9}$/.test(doc))
      throw new AppError('RUC: debe tener 11 dígitos y empezar con 10, 15, 17 o 20.');
    return doc;
  }
  if (
    /^\d{8}$/.test(doc) ||
    /^(10|15|17|20)\d{9}$/.test(doc) ||
    (/^[A-Z0-9]{9,12}$/.test(doc) && /[A-Z]/.test(doc)) ||
    /^\d{9}$/.test(doc)
  )
    return doc;
  throw new AppError(
    'Documento: DNI de 8 dígitos, RUC de 11 dígitos o carné de extranjería de 9 a 12 caracteres.',
  );
}
export function phoneValue(value) {
  const phone = textValue(value, 'Teléfono', { max: 30, optional: true });
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[\d\s()-]+$/.test(phone) || digits.length < 7 || digits.length > 15)
    throw new AppError('Teléfono: ingresa de 7 a 15 dígitos (se permiten +, espacios y guiones).');
  return phone;
}
export function passwordValue(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128)
    throw new AppError('La contraseña debe tener entre 8 y 128 caracteres.');
  if (!/\p{L}/u.test(value) || !/\d/.test(value))
    throw new AppError('La contraseña debe incluir al menos una letra y un número.');
  return value;
}
