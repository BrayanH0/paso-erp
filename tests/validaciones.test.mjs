// Ronda 3 de QA (H-04 a H-15): reglas de negocio de validación. Cada regla tiene su prueba.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as v from '../server/validation.mjs';

const rechaza = (fn, texto) => assert.throws(fn, e => e instanceof v.AppError && e.message.includes(texto));

describe('Validadores (unitarias)', () => {
  it('talla: de 15 a 50, con medias tallas', () => {
    for (const ok of ['15', '40', '40.5', '50']) assert.equal(v.sizeValue(ok), ok);
    for (const mal of ['abc', '-5', '0', '14.5', '50.5', '40.3', '4 0', '']) rechaza(() => v.sizeValue(mal), 'Talla');
  });
  it('SKU: sin espacios', () => {
    assert.equal(v.skuValue('nk-af1.38'), 'NK-AF1.38');
    rechaza(() => v.skuValue('NK AF 1'), 'SKU');
  });
  it('color: con letras', () => {
    assert.equal(v.colorValue('Blanco/Negro'), 'Blanco/Negro');
    for (const mal of ['123', '🔥', 'Rojo1']) rechaza(() => v.colorValue(mal), 'Color');
  });
  it('nombre: no solo números', () => {
    assert.equal(v.personNameValue('Ana 2', 'Nombre'), 'Ana 2');
    rechaza(() => v.personNameValue('12345', 'Nombre'), 'Nombre');
  });
  it('documento: DNI, RUC o carné, igual para clientes y proveedores', () => {
    assert.equal(v.documentValue(''), '');
    assert.equal(v.documentValue('70123456'), '70123456');
    assert.equal(v.documentValue('20111111111'), '20111111111');
    assert.equal(v.documentValue('ab1234567'), 'AB1234567');
    for (const mal of ['ABCDEFGH', '12345', '30111111111', '7012345']) rechaza(() => v.documentValue(mal), 'Documento');
  });
  it('teléfono: de 7 a 15 dígitos', () => {
    assert.equal(v.phoneValue('999 111 201'), '999 111 201');
    assert.equal(v.phoneValue(''), '');
    for (const mal of ['abc', '123', '1234567890123456']) rechaza(() => v.phoneValue(mal), 'Teléfono');
  });
  it('contraseña: 8 o más, con letra y número', () => {
    assert.equal(v.passwordValue('Clave1234'), 'Clave1234');
    assert.equal(v.passwordValue(' Prueba con espacios 1 '), ' Prueba con espacios 1 ');
    for (const mal of ['12345678', '        ', 'abcdefgh', 'Clave12']) rechaza(() => v.passwordValue(mal), 'contraseña');
  });
  it('motivo: al menos 5 caracteres', () => {
    assert.equal(v.reasonValue('Merma'), 'Merma');
    rechaza(() => v.reasonValue('x'), 'Motivo');
    rechaza(() => v.reasonValue('  ab  '), 'Motivo');
  });
  it('importe: con tope', () => {
    assert.equal(v.moneyValue(20000, 'Precio'), 2000000);
    rechaza(() => v.moneyValue(20000.01, 'Precio'), 'Precio');
    rechaza(() => v.moneyValue(9999999, 'Precio'), 'Precio');
    assert.equal(v.moneyValue(2000, 'Importe', false, 2000), 200000);
    rechaza(() => v.moneyValue(2000.01, 'Importe', false, 2000), 'Importe');
  });
  it('reportes: rango máximo de 3 años', () => {
    assert.ok(v.dateRange(new URLSearchParams('from=2023-11-25&to=2026-11-25')));
    rechaza(() => v.dateRange(new URLSearchParams('from=2023-11-24&to=2026-11-25')), '3 años');
    rechaza(() => v.dateRange(new URLSearchParams('from=2000-01-01&to=2050-12-31')), '3 años');
  });
});
