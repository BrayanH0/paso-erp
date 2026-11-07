// QA · Pruebas unitarias de server/validation.mjs (partición de equivalencia y valores límite).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as v from '../../server/validation.mjs';

const ok = (fn, expected) => assert.deepEqual(fn(), expected);
const bad = fn => assert.throws(fn, v.AppError);

describe('QA unit · textValue', () => {
  it('rechaza vacío, espacios, null, ausente y tipos no texto', () => {
    for (const x of ['', '   ', null, undefined, 5, {}, [], true]) bad(() => v.textValue(x, 'T'));
  });
  it('límite de longitud: max acepta, max+1 rechaza, recorta espacios', () => {
    ok(() => v.textValue('a'.repeat(160), 'T'), 'a'.repeat(160));
    bad(() => v.textValue('a'.repeat(161), 'T'));
    ok(() => v.textValue('  hola  ', 'T'), 'hola');
    bad(() => v.textValue('x'.repeat(10000), 'T'));
  });
  it('opcional: vacío devuelve "" pero solo espacios se rechaza', () => {
    ok(() => v.textValue('', 'T', { optional: true }), '');
    ok(() => v.textValue(null, 'T', { optional: true }), '');
    bad(() => v.textValue('   ', 'T', { optional: true }));
  });
});

describe('QA unit · intValue', () => {
  it('límites y tipos', () => {
    ok(() => v.intValue(0, 'N'), 0);
    ok(() => v.intValue(1000000, 'N'), 1000000);
    bad(() => v.intValue(1000001, 'N'));
    bad(() => v.intValue(-1, 'N'));
    for (const x of ['5', 0.5, NaN, Infinity, -Infinity, 1e20, null, undefined])
      bad(() => v.intValue(x, 'N'));
    ok(() => v.intValue(1e5, 'N'), 100000);
  });
});

describe('QA unit · moneyValue', () => {
  it('céntimos, cero, decimales y extremos', () => {
    ok(() => v.moneyValue(0.01), 1);
    bad(() => v.moneyValue(0));
    ok(() => v.moneyValue(0, 'I', true), 0);
    bad(() => v.moneyValue(-0.01, 'I', true));
    bad(() => v.moneyValue(0.001));
    bad(() => v.moneyValue(0.005));
    ok(() => v.moneyValue(0.29), 29);
    ok(() => v.moneyValue(19.99), 1999);
    ok(() => v.moneyValue(1e5), 10000000);
    ok(() => v.moneyValue(10000000), 1000000000);
    bad(() => v.moneyValue(10000000.01));
    for (const x of ['10', NaN, Infinity, null, undefined, {}]) bad(() => v.moneyValue(x));
  });
});

describe('QA unit · sizeValue (talla 15 a 50, medias tallas)', () => {
  it('acepta límites y medias tallas', () => {
    for (const x of ['15', '50', '40.5', '15.5', '49.5']) ok(() => v.sizeValue(x), x);
  });
  it('rechaza fuera de rango y formatos inválidos', () => {
    for (const x of ['14.5', '50.5', '14', '51', '0', '-5', 'abc', '40.3', '40,5', '4', '040', 40, '1e1', ' ', ''])
      bad(() => v.sizeValue(x));
  });
});

describe('QA unit · documentValue', () => {
  it('cliente: DNI 8, RUC 11, CE y vacío', () => {
    ok(() => v.documentValue('12345678', 'customers'), '12345678');
    ok(() => v.documentValue('20123456789', 'customers'), '20123456789');
    ok(() => v.documentValue('ab1234567', 'customers'), 'AB1234567');
    ok(() => v.documentValue('', 'customers'), '');
    for (const x of ['1234567', '123456789012345', 'ABCDEFGH', '30123456789', '1234 5678', '<script>'])
      bad(() => v.documentValue(x, 'customers'));
  });
  it('proveedor: solo RUC con prefijo 10/15/17/20', () => {
    for (const p of ['10', '15', '17', '20'])
      ok(() => v.documentValue(`${p}123456789`, 'suppliers'), `${p}123456789`);
    for (const x of ['30123456789', '2012345678', '201234567890', '12345678'])
      bad(() => v.documentValue(x, 'suppliers'));
  });
});

describe('QA unit · phone, email, sku, color, nombre, motivo, contraseña', () => {
  it('teléfono de 7 a 15 dígitos', () => {
    ok(() => v.phoneValue('1234567'), '1234567');
    ok(() => v.phoneValue('+51 999 111 222'), '+51 999 111 222');
    bad(() => v.phoneValue('123456'));
    bad(() => v.phoneValue('1234567890123456'));
    bad(() => v.phoneValue('99a111222'));
  });
  it('correo', () => {
    ok(() => v.emailValue('A@B.PE'), 'a@b.pe');
    ok(() => v.emailValue('x'.repeat(115) + '@a.pe'), 'x'.repeat(115) + '@a.pe'); // 120 = máximo
    for (const x of ['a@b', 'a b@c.pe', '@c.pe', 'x'.repeat(116) + '@a.pe']) bad(() => v.emailValue(x));
  });
  it('SKU', () => {
    ok(() => v.skuValue('nk-af1.40_b'), 'NK-AF1.40_B');
    for (const x of ['NK AF1', '-NK', 'NK/1', 'Ñ1', 'A'.repeat(41)]) bad(() => v.skuValue(x));
  });
  it('color', () => {
    ok(() => v.colorValue('Blanco/Negro'), 'Blanco/Negro');
    for (const x of ['Rojo1', '🔥', '/Rojo', '<b>']) bad(() => v.colorValue(x));
  });
  it('nombre debe tener letras', () => {
    ok(() => v.personNameValue('Ana'), 'Ana');
    bad(() => v.personNameValue('12345'));
  });
  it('motivo: 5 letras o números (4 rechaza)', () => {
    ok(() => v.reasonValue('abcde'), 'abcde');
    bad(() => v.reasonValue('abcd'));
    bad(() => v.reasonValue('a.b.c.d!!'));
    ok(() => v.reasonValue('x'.repeat(250)), 'x'.repeat(250));
    bad(() => v.reasonValue('x'.repeat(251)));
  });
  it('contraseña de 8 a 128 con letra y número', () => {
    ok(() => v.passwordValue('abcdefg1'), 'abcdefg1');
    bad(() => v.passwordValue('abcdef1'));
    ok(() => v.passwordValue('a'.repeat(127) + '1'), 'a'.repeat(127) + '1');
    bad(() => v.passwordValue('a'.repeat(128) + '1'));
    for (const x of ['12345678', 'abcdefgh', '        ', null]) bad(() => v.passwordValue(x));
  });
});

describe('QA unit · dateRange', () => {
  const r = q => v.dateRange(new URLSearchParams(q));
  it('fechas válidas, invertidas, imposibles y rango de 3 años', () => {
    assert.equal(r('from=2026-01-01&to=2026-01-01').from, '2026-01-01');
    bad(() => r('from=2026-02-30&to=2026-03-01'));
    bad(() => r('from=2026-03-02&to=2026-03-01'));
    bad(() => r('from=26-01-01&to=2026-01-01'));
    bad(() => r("from=2026-01-01' OR 1=1&to=2026-01-02"));
    assert.equal(r('from=2023-01-01&to=2026-01-01').to, '2026-01-01'); // 1,096 días
    bad(() => r('from=2022-12-31&to=2026-01-01')); // 1,097 días
  });
});
