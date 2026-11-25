# Validaciones de la ronda 3 (H-04 a H-15): plan de implementación

> **Para quien ejecute:** usar superpowers:subagent-driven-development o superpowers:executing-plans. Cada paso con casilla `- [ ]`.

**Objetivo:** que PASO ERP 1.3.1 rechace los datos absurdos o peligrosos que hoy acepta (H-06 a H-14) y mejore mensajes y pantalla (H-04, H-05, H-15), con las reglas de negocio ya decididas.

**Arquitectura:** los validadores nuevos viven en `server/validation.mjs` (un solo lugar). `server/domain.mjs` los llama. Los topes se declaran en un objeto `LIMITS` que el servidor también entrega en `/api/config`; la pantalla lee de ahí sus `maxlength`, `min` y `max`, así no pueden diferir (H-15).

**Tecnología:** Node 22, `node:test`, SQLite (`node:sqlite`), JS sin dependencias. Pruebas con base `:memory:` (nunca `data/erp.sqlite`).

## Restricciones globales
- Rama `remediacion/qa-final`, PR #4. No hacer merge. No tocar Railway. No tocar `data/erp.sqlite`. No subir `.env`, bases ni contraseñas.
- No romper DEF-01 a DEF-06, ni las 29 pruebas actuales ni los 83 casos.
- El seed (`server/database.mjs`) debe cumplir las reglas nuevas. Ya revisado: sus precios, costos, documentos (DNI de 8, RUC de 11 que empieza en 20) y teléfonos cumplen.
- Archivos nuevos sin fecha en el nombre. Mensajes en español simple, siempre con el nombre del campo.
- TDD: primero la prueba, ver que falla, luego el código.
- Fuera de alcance: DNI obligatorio en boletas mayores a S/ 700 (SUNAT). Solo se anota como limitación conocida.

## Decisiones que necesito de ti (todo lo demás sigue las reglas ya decididas)

| # | Tema | Problema encontrado en el código | Propuesta (recomendada primero) |
|---|------|----------------------------------|----------------------------------|
| D1 | **Costo al recibir una compra** | `receivePurchase` hace `UPDATE products SET cost=unit_cost`. Hoy una compra de S/ 200 sobre una zapatilla de precio S/ 150 deja costo > precio, y rompe la regla "precio ≥ costo". | **A (recomendada):** al registrar la compra se rechaza si el costo unitario es mayor que el precio de venta vigente ("Sube primero el precio de venta de X a S/ …"). Al recibir se vuelve a comprobar (el precio pudo bajar) y, si ahora falla, no se recibe y el mensaje dice qué precio corregir. **B:** recibir igual y dejar el costo anterior (el costo real no se registra: distorsiona el margen). **C:** recibir y subir el precio automáticamente (decide el sistema por el dueño: no lo recomiendo). |
| D2 | **Tope del administrador en ajustes** | La regla dice "el administrador puede más, con un tope razonable". | **2 000 pares por ajuste** (almacén: 200). |
| D3 | **Stock inicial al crear un producto** | Hoy acepta hasta 100 000 y no está en las reglas. Es la misma puerta que el ajuste. | **Tope de 2 000** (igual al del administrador). |
| D4 | **Datos viejos que no cumplen** | Un producto o cliente ya guardado con datos inválidos (ej. talla "abc") no se corrige solo. | No migrar. Al editarlo, el sistema pedirá corregirlo. Railway arranca con base nueva, así que no afecta la web. Solo se documenta. |
| D5 | **Carné de extranjería** | No hay formato legal fijo en las reglas. | De 9 a 12 caracteres, letras y números (o 9 dígitos), como en la versión de avance. |

Las demás reglas (tablas por rol, topes de S/ 20 000, S/ 10 000, S/ 2 000, 3 años, etc.) se aplican tal como las indicaste. No encontré contradicciones. Un detalle: costo 0 sigue permitido (muestras y regalos, como en CC-04); precio sigue siendo mayor que 0.

## Estructura de archivos

| Archivo | Responsabilidad | Acción |
|---|---|---|
| `server/validation.mjs` | `LIMITS` y validadores: `reasonValue`, `skuValue`, `sizeValue`, `colorValue`, `personNameValue`, `documentValue`, `phoneValue`, `passwordValue`; `moneyValue` con tope; `dateRange` con 3 años | Modificar |
| `server/domain.mjs` | Usa los validadores; duplicados con mensaje por campo; par duplicado; precio ≥ costo; topes por rol; regla D1 | Modificar |
| `server/app.mjs` | `/api/config` entrega `limits` | Modificar |
| `public/app.js` | Campos leen `state.config.limits`; mensaje con el nombre del campo | Modificar |
| `tests/validaciones.test.mjs` | Pruebas de cada regla (unitarias y por API) | Crear |
| `qa-final/RONDA3.md` | Hallazgos, resultados antes y después | Crear (copia de HALLAZGOS) |
| `qa-final/salidas/ronda3/` | `validaciones.mjs` (matriz), `antes.json`, `despues.json` | Crear |
| `registro/INCIDENCIAS.md`, `CAMBIOS.md`, `IA.md`, `CHANGELOG.md`, `qa-final/PARA_EL_INFORME.md`, `docs/…` | Documentación | Modificar |

Constantes (`LIMITS`, en soles salvo que se indique):
```js
export const LIMITS = Object.freeze({
  priceMax: 20000, costMax: 20000, purchaseUnitCostMax: 20000,
  cashOpeningMax: 10000, cashMoveMax: { seller: 2000, admin: 20000 },
  adjustMax: { warehouse: 200, admin: 2000 }, initialStockMax: 2000,
  reasonMin: 5, sizeMin: 15, sizeMax: 50, phoneMin: 7, phoneMax: 15,
  passwordMin: 8, reportYears: 3,
  text: { sku: 40, brand: 60, model: 100, color: 40, name: 120, contact: 100, email: 120, reason: 250, note: 250, userName: 100 },
});
```

---

### Tarea 0: Preparar el terreno y medir el "antes"

**Archivos:** crear `qa-final/RONDA3.md`, `qa-final/salidas/ronda3/validaciones.mjs`, `antes.json`.

- [ ] Copiar `HALLAZGOS.md` (carpeta temporal `scratchpad\r3`) a `qa-final/RONDA3.md`; copiar `validaciones.mjs` a `qa-final/salidas/ronda3/`.
- [ ] Ajustar la matriz para que cada fila sea comprobable con la regla nueva (sin cambiar lo que ya prueba):
  - La fila "DNI repetido" necesita antes una creación válida del mismo DNI (hoy no existe, por eso no sirve para probar duplicados). Agregar `Cliente · Documento · DNI válido (control)` → aceptar.
  - Agregar filas por rol que hoy faltan: vendedor con ingreso de S/ 2 000,01 (rechazar) y de S/ 2 000 (aceptar); administrador con S/ 20 000,01 (rechazar); fondo de apertura S/ 10 000,01; ajuste almacén 201 (rechazar) y 200 (aceptar); ajuste administrador 2 001 (rechazar); par duplicado; precio < costo; talla 14,5 y 50,5; RUC que empieza con 30; teléfono de 16 dígitos; compra con costo mayor al precio (D1); rango de 3 años y un día. Total esperado: 61 originales + las nuevas (el informe citará "61 originales").
- [ ] Levantar el servidor con base temporal (`PASO_DEMO=true`, otro puerto, `DB_PATH` en la carpeta temporal), correr la matriz y guardar `antes.json`. Esperado: las 25 filas "REVISAR" originales (H-06 a H-14).
- [ ] Ejecutar `npm run check && npm test` para fijar la línea base (29/29).
- [ ] Commit: `docs(qa): ronda 3, hallazgos y matriz de validaciones (estado antes)`.

### Tarea 1: Validadores nuevos (base de todo)

**Archivos:** modificar `server/validation.mjs`; crear `tests/validaciones.test.mjs`.

**Interfaces producidas:** `LIMITS`; `moneyValue(value,label,allowZero=false,max=LIMITS.priceMax)` devuelve céntimos; `reasonValue(v,label)`; `skuValue(v)`; `sizeValue(v)`; `colorValue(v)`; `personNameValue(v,label,max)`; `documentValue(v)` (igual para clientes y proveedores); `phoneValue(v)`; `passwordValue(v)`.

- [ ] **Prueba que falla** (`tests/validaciones.test.mjs`, parte unitaria):
```js
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as v from '../server/validation.mjs';
const rechaza = (fn, texto) => assert.throws(fn, e => e instanceof v.AppError && e.message.includes(texto));
describe('Validadores', () => {
  it('talla: 15 a 50 con medias tallas', () => {
    for (const ok of ['15','40','40.5','50']) assert.equal(v.sizeValue(ok), ok);
    for (const mal of ['abc','-5','0','14.5','50.5','40.3','4 0','']) rechaza(() => v.sizeValue(mal), 'Talla');
  });
  it('SKU sin espacios', () => { assert.equal(v.skuValue('nk-af1.38'), 'NK-AF1.38'); rechaza(() => v.skuValue('NK AF 1'), 'SKU'); });
  it('color con letras', () => { assert.equal(v.colorValue('Blanco/Negro'), 'Blanco/Negro'); for (const mal of ['123','🔥','Rojo1']) rechaza(() => v.colorValue(mal), 'Color'); });
  it('nombre no solo números', () => { assert.equal(v.personNameValue('Ana 2','Nombre'), 'Ana 2'); rechaza(() => v.personNameValue('12345','Nombre'), 'Nombre'); });
  it('documento por tipo', () => {
    assert.equal(v.documentValue('', 'customers'), '');
    assert.equal(v.documentValue('70123456', 'customers'), '70123456');
    assert.equal(v.documentValue('20111111111', 'suppliers'), '20111111111');
    for (const mal of ['ABCDEFGH','12345','30111111111x']) rechaza(() => v.documentValue(mal, 'customers'), 'Documento');
    rechaza(() => v.documentValue('30111111111', 'suppliers'), 'RUC');
    rechaza(() => v.documentValue('70123456', 'suppliers'), 'RUC');
  });
  it('teléfono de 7 a 15 dígitos', () => {
    assert.equal(v.phoneValue('999 111 201'), '999 111 201'); assert.equal(v.phoneValue(''), '');
    for (const mal of ['abc','123','1234567890123456']) rechaza(() => v.phoneValue(mal), 'Teléfono');
  });
  it('contraseña', () => {
    assert.equal(v.passwordValue('Clave1234'), 'Clave1234');
    for (const mal of ['12345678','        ','abcdefgh','Clave12']) rechaza(() => v.passwordValue(mal), 'contraseña');
  });
  it('motivo de al menos 5 caracteres', () => { assert.equal(v.reasonValue('Merma'), 'Merma'); rechaza(() => v.reasonValue('x'), 'Motivo'); rechaza(() => v.reasonValue('  ab  '), 'Motivo'); });
  it('importe con tope', () => {
    assert.equal(v.moneyValue(20000, 'Precio'), 2000000);
    rechaza(() => v.moneyValue(20000.01, 'Precio'), 'Precio');
    rechaza(() => v.moneyValue(9999999, 'Precio'), 'Precio');
    assert.equal(v.moneyValue(2000, 'Importe', false, 2000), 200000);
  });
  it('rango de reportes de 3 años', () => {
    assert.ok(v.dateRange(new URLSearchParams('from=2024-01-01&to=2026-12-31')));
    rechaza(() => v.dateRange(new URLSearchParams('from=2000-01-01&to=2050-12-31')), '3 años');
  });
});
```
- [ ] Correr `node --test tests/validaciones.test.mjs`. Esperado: falla (funciones no existen).
- [ ] Implementar en `server/validation.mjs` (reglas, mensaje con el campo):
  - `sizeValue`: `/^\d{2}(\.5)?$/` y 15 ≤ n ≤ 50, mensaje `Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5).`
  - `skuValue`: `textValue` máx 40, mayúsculas, `/^[A-Z0-9][A-Z0-9._-]*$/`, mensaje `SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios.`
  - `colorValue`: `/^[\p{L}][\p{L} /-]*$/u`.
  - `personNameValue`: debe tener al menos una letra (`\p{L}`).
  - `documentValue(value)`: igual para clientes y proveedores (decisión del equipo): DNI `\d{8}`, RUC `/^(10|15|17|20)\d{9}$/`, o carné (D5) `[A-Z0-9]{9,12}` con letra, o 9 dígitos.
  - `phoneValue`: caracteres `+ espacios ( ) -` y 7 a 15 dígitos.
  - `passwordValue`: 8 a 128, al menos una letra y un número; `'        '` falla por no tener letra ni número.
  - `reasonValue`: `textValue` máx 250 y al menos 5 letras o números (`/[^\p{L}\p{N}]/gu` quitado, longitud ≥ 5).
  - `moneyValue(..., max = LIMITS.priceMax)`: reemplaza el `10000000` fijo; mensaje `X: ingresa un importe válido (hasta S/ {max}) con hasta dos decimales.`
  - `dateRange`: si `(to - from)/86400000 > 1096` → `El rango de fechas no puede superar 3 años.`
- [ ] Correr la prueba. Esperado: pasa. Correr `npm test`: algunas pruebas viejas pueden depender de `moneyValue` con tope 10 000 000 (solo `closeCash` y similares); revisar y fijar el `max` explícito donde la regla no cambia (efectivo contado: se mantiene 10 000 000).
- [ ] Commit: `feat(validacion): validadores y topes de negocio de la ronda 3`.

### Tarea 2: Productos: talla, SKU, color, par duplicado, precio y costo (H-06, H-07, H-08, H-09, D1)

**Archivos:** modificar `server/domain.mjs` (`saveProduct`, `createPurchase`, `receivePurchase`); ampliar `tests/validaciones.test.mjs` (parte API, con el mismo `request()/login()` de `tests/remediacion.test.mjs`).

- [ ] **Pruebas que fallan** (API, admin):
  - H-06: talla `abc`, `-5`, `0` → 400; `40.5` → 201.
  - H-07: SKU `NK AF 1` → 400; color `123` y `🔥` → 400.
  - H-08: crear Nike/Air Force 1/38/Blanco con SKU nuevo (ya existe en seed) → 409 con mensaje `Ya existe esa variante (marca, modelo, talla y color) con el SKU NK-AF1-38-W.`; comparar sin distinguir mayúsculas y espacios; editar un producto sin cambiar su par → 200 (no se choca consigo mismo).
  - H-09: costo 100 y precio 50 → 400 `Precio: debe ser igual o mayor que el costo (S/ 100.00).`; precio = costo → 201; precio 20 000,01 → 400; costo 20 000,01 → 400; costo unitario de compra 20 000,01 → 400.
  - D1 (opción A): comprar con costo unitario mayor que el precio vigente → 400 con el precio a corregir; compra válida, luego bajar el precio por debajo del costo comprado y recibir → 400 y el stock no cambia; compra válida y recepción normal → 200 y `cost` actualizado (la prueba existente de recepción debe seguir pasando).
- [ ] Ver que fallan (`node --test tests/validaciones.test.mjs`).
- [ ] Implementar en `saveProduct`: usar `skuValue`, `sizeValue`, `colorValue`, `textValue(model, max 100)`, `moneyValue(cost,…,true,LIMITS.costMax)`, `moneyValue(price,…,false,LIMITS.priceMax)`; luego `if (price < cost) throw`; `initial_stock` con tope `LIMITS.initialStockMax` (D3); antes de insertar/actualizar, buscar par duplicado:
```js
const dup = db.prepare(`SELECT sku FROM products WHERE lower(trim(brand))=lower(?) AND lower(trim(model))=lower(?) AND lower(trim(size))=lower(?) AND lower(trim(color))=lower(?) AND id IS NOT ?`).get(brand, model, size, color, id ? Number(id) : null);
if (dup) throw new AppError(`Ya existe esa variante (marca, modelo, talla y color) con el SKU ${dup.sku}.`, 409);
```
  En `createPurchase`: `unit_cost` con tope `LIMITS.purchaseUnitCostMax` (en `parseItems`) y, dentro de la transacción, `if (item.unit_cost > product.price) throw` (D1-A). En `receivePurchase`: repetir la comprobación contra el precio actual antes de mover stock.
- [ ] Pruebas verdes; `npm test` completo verde.
- [ ] Commit: `fix(productos): talla, SKU, color, variante repetida, precio y costo (H-06 a H-09)`.

### Tarea 3: Ajuste de inventario y caja (H-10, H-13)

**Archivos:** `server/domain.mjs` (`adjustStock`, `openCash`, `moveCash`); `tests/validaciones.test.mjs`.

- [ ] **Pruebas que fallan:**
  - Almacén: ajuste +201 → 400 (mensaje con el máximo 200); +200 → 201; administrador +2 001 → 400, +2 000 → 201; motivo `x` → 400; motivo `Merma` → 201.
  - Apertura: S/ 10 000,01 → 400; S/ 10 000 → 201.
  - Movimiento: vendedor con permiso de caja S/ 2 000,01 → 400, S/ 2 000 → 201; administrador S/ 20 000,01 → 400, S/ 20 000 → 201; motivo `x` → 400.
- [ ] Implementar: `adjustStock` usa `LIMITS.adjustMax[user.role]` en `intValue` y `reasonValue`; `openCash` usa `moneyValue(...,true,LIMITS.cashOpeningMax)`; `moveCash` usa `moneyValue(body.amount,'Importe',false,LIMITS.cashMoveMax[user.role] ?? LIMITS.cashMoveMax.seller)` y `reasonValue`.
- [ ] Verde, `npm test` verde (revisar las pruebas viejas de caja: usan importes 1, 20, 50 y motivos de 5+ letras, deben seguir pasando).
- [ ] Commit: `fix(inventario,caja): topes por rol y motivo de 5 caracteres (H-10, H-13)`.

### Tarea 4: Clientes, proveedores y usuarios (H-11, H-12)

**Archivos:** `server/domain.mjs` (`saveContact`, `saveUser`); `tests/validaciones.test.mjs`.

- [ ] **Pruebas que fallan:**
  - Cliente: nombre `12345` → 400; documento `ABCDEFGH`, `12345` → 400; DNI válido → 201 y el mismo DNI en otro cliente → 409 `Documento: ya está registrado en el cliente «Nombre».`; editar al mismo cliente con su propio DNI → 200; teléfono `abc` y `123` → 400; solo nombre → 201.
  - Proveedor: documento `12345`, `30111111111` → 400; DNI válido de 8 dígitos → 201; RUC repetido → 409; el mismo número en un cliente no cuenta como repetido (tablas separadas); contacto de 101 → 400.
  - Usuario: contraseña `12345678`, ocho espacios, `abcdefgh`, `Clave12` → 400; `Clave1234` → 201; nombre `123456` → 400; al editar con contraseña vacía se conserva la anterior (prueba existente).
  - Aviso: la prueba existente de contraseña con espacios (`' Prueba con espacios! '`, tiene letras y no es solo espacios) debe seguir pasando.
- [ ] Implementar: `saveContact` usa `personNameValue`, `documentValue(body.document, kind)`, `phoneValue`; verificar documento repetido con `SELECT id,name FROM <tabla> WHERE document=? AND id IS NOT ?` (solo si hay documento); `saveUser` usa `personNameValue(…,'Nombre',100)` y `passwordValue`.
- [ ] Verde, `npm test` verde.
- [ ] Commit: `fix(contactos,usuarios): documento, teléfono, nombre y contraseña (H-11, H-12)`.

### Tarea 5: Reportes (H-14)

- [ ] **Prueba:** `GET /api/reports?from=2000-01-01&to=2050-12-31` → 400 con "3 años"; `from=2024-01-01&to=2026-11-25` → 200; también `/api/dashboard` y `/api/bootstrap` (usan el mismo `dateRange`).
- [ ] Ya implementado en la Tarea 1 (`dateRange`). Solo confirmar con prueba por API. Commit: `fix(reportes): rango máximo de 3 años (H-14)`.

### Tarea 6: Mensajes que dicen qué campo falla (H-04, H-05)

**Archivos:** `server/domain.mjs`, `server/app.mjs`.

- [ ] **Pruebas que fallan:** SKU repetido → 409 `SKU: ya existe en otra variante (NK-AF1-38-W).`; correo de usuario repetido → 409 `Correo: ya está registrado por otro usuario.`; venta de variante inactiva → 400 `…está inactiva y no se puede vender.` (distinto de "Stock insuficiente"); stock insuficiente conserva su mensaje.
- [ ] Implementar: comprobar el SKU y el correo antes del `INSERT/UPDATE` (mensaje por campo). Dejar el mensaje genérico del `catch` de `app.mjs` solo para carreras raras. En `createSale`, separar `!p.active` de `p.stock < quantity`.
- [ ] Verde. Commit: `fix(mensajes): duplicados e inactivos dicen qué campo falla (H-04, H-05)`.

### Tarea 7: Pantalla con los mismos límites (H-15)

**Archivos:** `server/app.mjs` (`/api/config` agrega `limits: LIMITS`), `public/app.js`.

- [ ] **Prueba que falla** (en `tests/validaciones.test.mjs`): `/api/config` devuelve `limits` igual a `LIMITS`; y una prueba de coherencia que lee `public/app.js` y exige que no queden `maxLength:120` por defecto en Modelo ni Contacto, ni `max:100000` en cantidad de ajuste ni `max:10000000` en importes (busca las cadenas viejas).
- [ ] Implementar: `field()` toma `maxLength`, `min`, `max` de `state.config.limits` (modelo 100, contacto 100, nombre 120, motivo 250, talla `pattern`, `inputmode`); `adjustmentEditor` usa el tope del rol del usuario; `cashEditor` usa fondo 10 000 y el tope del rol; precio, costo y costo de compra 20 000; talla con `pattern="\d{2}(\.5)?"` y `title` con la regla; teléfono `pattern`; contraseña con hint "mínimo 8, con letra y número".
- [ ] Mensaje por campo en pantalla: un solo listener `invalid` por formulario que escribe en `.form-error` `Campo: motivo` (usa el texto de la etiqueta), para que el aviso diga cuál falla en lugar del globo genérico del navegador.
- [ ] Verificación manual con la skill `run`: levantar con base temporal, abrir cada formulario y comprobar que escribir 101 en Modelo se corta y que talla `abc` muestra "Talla: …". Capturas (nombres sin fecha) en `qa-final/evidencias/ronda3/`.
- [ ] Commit: `fix(pantalla): mismos límites que el servidor y mensajes por campo (H-15)`.

### Tarea 8: Repetir matriz y regresión de 83 casos

- [ ] Servidor temporal, correr la matriz extendida → `despues.json`. Esperado: 0 filas REVISAR. Guardar la salida en `qa-final/salidas/ronda3/`.
- [ ] Repetir la regresión: scripts de ronda 1 (`qa-final/salidas/scripts`) y de ronda 2 (`qa-final/salidas/ronda2/ronda2.mjs`) con el procedimiento de `qa-final/README.md`. Esperado: 83/83. Si algún script usa datos ahora inválidos (ej. un teléfono o precio < costo), se corrige el script (tipo SCR), nunca la regla, y se anota como hallazgo SCR.
- [ ] `npm run check`, `npm test`, `npm run test:entrega` verdes.
- [ ] Commit: `test(qa): matriz de validaciones y regresión de la ronda 3`.

### Tarea 9: Documentación

- [ ] `qa-final/RONDA3.md`: tabla por hallazgo (antes / después / prueba), resultados de la matriz, regresión, limitaciones conocidas (SUNAT, D4).
- [ ] `registro/INCIDENCIAS.md`: H-04 a H-15 con estado. `registro/CAMBIOS.md`: **CC-10** con las reglas aprobadas por el equipo (tabla de topes y D1 a D5). `registro/IA.md`: qué hizo la IA. `CHANGELOG.md`: dentro de 1.3.1 (Corregido, Cambiado). `qa-final/PARA_EL_INFORME.md`: nuevas cifras (pruebas, 61 + nuevas, defectos). Documentar en `docs/` donde se citen los límites (requisitos/manual).
- [ ] Commit: `docs: ronda 3 de QA, CC-10 e incidencias H-04 a H-15`.

### Tarea 10: Subir y vigilar el CI

- [ ] `git push origin remediacion/qa-final`; `gh pr checks 4` hasta verde. No hacer merge.
- [ ] Reporte final: tabla por hallazgo, números de pruebas, pendientes, y el aviso "Listo para que ejecutes /code-review high 4".

---

## Autorrevisión
- **Cobertura:** H-04 (T6), H-05 (T6), H-06 a H-09 (T2), H-10 y H-13 (T3), H-11 y H-12 (T4), H-14 (T1/T5), H-15 (T7). Reglas: precio ≥ costo y topes (T1, T2), caja (T3), ajuste (T3), contactos (T4), talla/SKU/color/par (T2), contraseña y nombre (T4), reportes (T5), pantalla (T7). SUNAT solo documentado (T9).
- **Riesgos conocidos:** (1) D1 cambia el flujo de compras del administrador; (2) `moneyValue` dejó de tener tope fijo de 10 000 000, hay que fijar el `max` explícito en el efectivo contado; (3) los scripts de QA anteriores pueden usar datos hoy inválidos.
- **Nombres consistentes:** `LIMITS`, `moneyValue(value,label,allowZero,max)`, `documentValue(value,kind)` se usan igual en todas las tareas.


## Decisiones aprobadas (25/11/2026)
D1 a D5 como se recomendaron (D1 = opción A). Precisión: los proveedores aceptan DNI, RUC o carné igual que los clientes; sin repetirse dentro de proveedores. Si un script de los 83 casos usa datos hoy inválidos, se corrigen solo sus datos de entrada y se registra como hallazgo SCR en RONDA3.md.
