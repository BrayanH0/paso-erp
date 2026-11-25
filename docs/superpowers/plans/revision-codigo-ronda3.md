# Correcciones de la revisión de código del PR #4 (puntos A a M): plan de implementación

> **Para quien ejecute:** usar superpowers:subagent-driven-development o superpowers:executing-plans. Cada paso con casilla `- [ ]`.

**Objetivo:** corregir lo que puede fallar en la demostración del proyecto académico (puntos C, E, F, G, H, I, J, K, M y la parte trivial de B), y documentar como riesgo aceptado o limitación lo que el coordinador decidió no tocar (A, D, L).

**Arquitectura:** cambios pequeños y separados, cada uno con su prueba que falla primero. Un archivo nuevo, `server/env.mjs`, reúne la lectura de variables de entorno y de la IP del cliente. Los topes que faltan pasan a `LIMITS` (`server/validation.mjs`), que ya entrega `/api/limits` a la pantalla.

**Tecnología:** Node 22, `node:test`, SQLite (`node:sqlite`), JS sin dependencias. Pruebas con bases `:memory:`.

## Restricciones globales
- Rama `remediacion/qa-final`, PR #4. Sin merge. No tocar Railway ni `data/erp.sqlite`. No subir `.env`, bases ni contraseñas.
- No romper DEF-01 a DEF-06, H-04 a H-15 ni los 83 casos. Hoy: 58 pruebas automáticas, matriz 96/96, regresión 83/83.
- TDD: la prueba se escribe primero y se ve fallar.
- Archivos nuevos sin fecha en el nombre. Mensajes en español simple.
- Todo se registra en `qa-final/RONDA3.md`, `registro/INCIDENCIAS.md`, `registro/CAMBIOS.md`, `registro/IA.md` y `CHANGELOG.md`.
- Si una corrección obliga a cambiar una prueba o un script de QA, se cambia solo el dato de entrada, no el resultado esperado, y se registra como hallazgo SCR.

## Lo que NO se hace (se documenta)

| Punto | Decisión del coordinador | Dónde se documenta |
|---|---|---|
| A | Las cuentas de prueba se siguen creando con contraseñas conocidas (proyecto académico; en producción real irían por variables secretas). | RONDA3.md (riesgo aceptado) e INCIDENCIAS (`CR-A`, Aceptada) |
| D | Los datos de bases anteriores no se migran; Railway arranca con base nueva. Las validaciones estrictas se siguen aplicando al editar (decisión D4 de CC-10). | RONDA3.md e INCIDENCIAS (`CR-D`, Aceptada) |
| L | `boot()` sigue pidiendo `/api/config`, `/api/limits` y `/auth/me` en serie. | RONDA3.md (omitido) |

## Hallazgos del plan que debes conocer
1. **Punto C, `X-Real-IP`.** Verifiqué la página de Railway: dice solo que `X-Real-IP` sirve "for identifying client's remote IP". **No dice** si el borde de Railway sobrescribe un valor enviado por el cliente, ni qué pasa si la cabecera falta. Tampoco menciona `X-Forwarded-For`. Por eso: la cabecera solo se usa con `TRUST_PROXY=true`, se acepta únicamente si es una dirección IP válida, y si falta o no es válida se usa la IP de la conexión (como hoy). Queda anotado como riesgo residual: si Railway no sobrescribiera la cabecera, alguien podría rotar su valor para esquivar el bloqueo. Fuera de Railway no se activa.
2. **Punto E, quién recibe.** `receivePurchase` lo pueden ejecutar el administrador y el almacén. El mensaje cambia solo para quien no es administrador.
3. **Punto H, nombres de archivos.** Se actualizan las versiones que describen la entrega actual. Las secciones históricas (por ejemplo "Entrega local 1.3.0 — 15 de noviembre" en `AVANCE.md`) no se reescriben; se agrega una sección nueva de 1.3.1.

## Estructura de archivos

| Archivo | Responsabilidad | Acción |
|---|---|---|
| `server/env.mjs` | `envFlag(valor)` y `clientAddress(req, trustProxy)` | Crear |
| `server/server.mjs` | Usa `envFlag` para `PASO_DEMO`; lee `TRUST_PROXY` | Modificar |
| `server/app.mjs` | Bloqueo de login con `clientAddress`; envía `code` en errores; usa `LIMITS.text.email` | Modificar |
| `server/validation.mjs` | `AppError` con `code`; `LIMITS.reportMaxDays`; correo con `LIMITS.text.email`; comentario corregido | Modificar |
| `server/domain.mjs` | Mensaje por rol (E); código `PRICE_CHANGED` (F); comparación normalizada (G); nota con `LIMITS.text.note` (K) | Modificar |
| `public/app.js` | Usa `error.code` (F); patrón de talla (I); aviso del formulario (J); textos de ayuda desde `limit()` (K) | Modificar |
| `tests/ronda4.test.mjs` | Pruebas de B, C, E, F, G, I, J, K, H | Crear |
| `tests/erp.test.mjs` | Prueba de reportes con rango calculado (M) | Modificar |
| `docs/DESPLIEGUE_RAILWAY.md` | Variable `TRUST_PROXY` | Modificar |
| `README.md`, `docs/DESARROLLO.md`, `ENTREGA.md`, `INSTALACION_OTRA_PC.md`, `AVANCE.md` | Versión 1.3.1; sección de remediación y Railway en AVANCE | Modificar |
| `qa-final/RONDA3.md`, `registro/*`, `CHANGELOG.md` | Registro | Modificar |

---

### Tarea 1: Bloqueo de login detrás del proxy y `PASO_DEMO` (puntos C y B)

**Interfaces producidas:** `envFlag(value) → boolean` (acepta `1` y `true`, sin distinguir mayúsculas ni espacios); `clientAddress(req, trustProxy) → string`; `createApp(db, {secureCookie, demo, trustProxy})`.

- [ ] **Prueba que falla** (`tests/ronda4.test.mjs`, helpers `request`/`login` como en `tests/validaciones-api.test.mjs`; el servidor se arranca con `createApp(db, {trustProxy})`):
```js
import { envFlag, clientAddress } from '../server/env.mjs';
it('B: PASO_DEMO acepta 1 y true sin distinguir mayúsculas', () => {
  for (const v of ['1', 'true', 'TRUE', ' True ']) assert.equal(envFlag(v), true);
  for (const v of ['0', 'false', '', undefined, 'si']) assert.equal(envFlag(v), false);
});
it('C: clientAddress usa X-Real-IP solo con TRUST_PROXY y si es una IP válida', () => {
  const req = ip => ({ headers: { 'x-real-ip': ip }, socket: { remoteAddress: '10.0.0.1' } });
  assert.equal(clientAddress(req('203.0.113.7'), true), '203.0.113.7');
  assert.equal(clientAddress(req('203.0.113.7'), false), '10.0.0.1');
  assert.equal(clientAddress(req('no-es-ip'), true), '10.0.0.1');
  assert.equal(clientAddress({ headers: {}, socket: { remoteAddress: '10.0.0.1' } }, true), '10.0.0.1');
});
it('C: con TRUST_PROXY, 8 fallos de una IP no bloquean a otra IP', async () => {
  // servidor con {trustProxy:true}; 8 logins fallidos de admin con X-Real-IP 203.0.113.1 → el noveno da 429
  // login correcto de admin con X-Real-IP 203.0.113.2 → 200
});
it('C: sin TRUST_PROXY la cabecera se ignora (todo sigue como hoy)', async () => {
  // servidor con {trustProxy:false}; 8 fallos con X-Real-IP .1; login correcto con X-Real-IP .2 → 429
});
```
- [ ] Ver que falla (`node --test tests/ronda4.test.mjs`): el módulo no existe.
- [ ] **Implementar** `server/env.mjs`:
```js
import { isIP } from 'node:net';
export const envFlag = value => ['1', 'true'].includes(String(value ?? '').trim().toLowerCase());
export function clientAddress(req, trustProxy = false) {
  if (trustProxy) { const real = String(req.headers['x-real-ip'] ?? '').trim(); if (isIP(real)) return real; }
  return req.socket.remoteAddress;
}
```
  En `server/server.mjs`: `const demo = process.env.PASO_DEMO ? envFlag(process.env.PASO_DEMO) : !process.env.RAILWAY_ENVIRONMENT;` y `trustProxy: envFlag(process.env.TRUST_PROXY)`. En `server/app.mjs`: `createApp(db,{secureCookie=false,demo=false,trustProxy=false})` y `const address = clientAddress(req,trustProxy)` en las claves `key` e `ipKey`.
- [ ] `docs/DESPLIEGUE_RAILWAY.md`: fila `TRUST_PROXY` = `true` ("el bloqueo de intentos usa la IP real del visitante, que Railway entrega en `X-Real-IP`; sin esto, todos los visitantes comparten la IP del proxy y 8 intentos fallidos bloquean a todos") y nota del riesgo residual del punto 1 de arriba.
- [ ] Pruebas verdes; `npm test` verde. Commit: `fix(login): bloqueo por IP real detrás del proxy y PASO_DEMO=1/TRUE (C, B)`.

### Tarea 2: Mensaje de recepción según el rol (punto E)

- [ ] **Prueba que falla:** comprar S/ 140 de un producto de precio S/ 150, bajar el precio a S/ 120 por base de datos y recibir: el almacén recibe 400 con `/precio de venta está por debajo del costo/` y `/administrador/`, y el texto **no** contiene `140.00`; el administrador recibe 400 con el mensaje actual (con `S/ 140.00`). En ambos casos el stock y el estado de la compra no cambian (el bloqueo se mantiene).
- [ ] **Implementar** en `server/domain.mjs`: `checkCostBelowPrice(product, unitCost, role)`. Si `role !== 'admin'`: `${product.model}, talla ${product.size}: el precio de venta está por debajo del costo de esta compra. Pide al administrador que actualice el precio de venta y vuelve a intentar.` Si es administrador, el mensaje actual. `createPurchase` pasa `user.role`; `receivePurchase` también.
- [ ] Verde. Commit: `fix(compras): el aviso de recepción no muestra el costo a quien no es administrador (E)`.

### Tarea 3: Código estable para el cambio de precio (punto F)

- [ ] **Pruebas que fallan:** (a) el 409 de `createSale` con `expected_total` distinto trae `body.code === 'PRICE_CHANGED'` (se agrega a la prueba de DEF-01 de `tests/remediacion.test.mjs` solo como aserción nueva, sin cambiar las existentes); (b) prueba estática: `public/app.js` no contiene `/precio/.test` y contiene `PRICE_CHANGED`.
- [ ] **Implementar:** `AppError(message, status = 400, code)` guarda `this.code = code`. En `server/app.mjs`, `json({error:error.message, ...(error.code ? {code:error.code} : {})}, error.status)`. En `createSale`, el 409 del precio lleva `'PRICE_CHANGED'`. En `public/app.js`, `api()` agrega `code: result.code` al error y el recuperador queda:
```js
catch(error) {
  if(error.code==='PRICE_CHANGED') { try { state.data=await api(`/bootstrap?${periodQuery()}`);renderCart(); } catch {} }
  throw error;
}
```
  Así el mensaje original del precio sobrevive aunque falle el refresco.
- [ ] Verde (incluye las pruebas DEF-01 existentes). Commit: `fix(venta): código PRICE_CHANGED en lugar de buscar texto en el error (F)`.

### Tarea 4: Duplicados sin distinguir mayúsculas ni tildes (punto G)

- [ ] **Pruebas que fallan:** crear Adidas / Águila / 40 / Negro (SKU A1) y luego Adidas / ÁGUILA / 40 / negro (SKU A2) → 409; `Ñandú` contra `ñandú` → 409; un cliente con documento guardado en minúsculas en la base (`ab1234567`, insertado a mano) y otro nuevo `AB1234567` → 409 `Documento: ya está registrado`.
- [ ] **Implementar** en `server/domain.mjs`: `const norm = text => String(text ?? '').trim().toLocaleLowerCase('es');`. La búsqueda de variante gemela lee `SELECT id,sku,brand,model,size,color FROM products` y compara `norm()` en JS (tienda pequeña; se excluye el propio `id`). La del documento lee `SELECT id,name,document FROM <tabla>` y compara `norm()`.
- [ ] Verde. Commit: `fix(duplicados): variante y documento sin distinguir mayúsculas ni tildes (G)`.

### Tarea 5: Talla y aviso del formulario en pantalla (puntos I y J)

- [ ] **Pruebas que fallan** (`tests/ronda4.test.mjs`): (I) se extrae `pattern:'…'` del campo Talla de `public/app.js`, se arma `new RegExp('^(?:' + patron + ')$')` y para cada texto de `'0'` a `'99'` y de `'0.5'` a `'99.5'` se comprueba que el patrón acepta exactamente lo que `sizeValue` acepta; (J) `public/app.js` contiene `patternMismatch`.
- [ ] **Implementar:** patrón de talla `(1[5-9]|[2-4][0-9])([.]5)?|50`. En el listener `invalid`: `const detail = input.validity.patternMismatch ? input.title : input.validationMessage; formError(\`${name}: ${detail}\`, form)`, de modo que un campo vacío diga lo del navegador ("Completa este campo") y no la regla del `title`.
- [ ] **Comprobación en navegador** (base temporal, puerto distinto del 3210): talla `14`, `51`, `abc` muestran el aviso de talla; talla vacía muestra "Talla: Completa este campo"; `15`, `40.5`, `50` se aceptan. Captura en `qa-final/evidencias/ronda3/` (sin fecha en el nombre).
- [ ] Verde. Commit: `fix(pantalla): patrón de talla de 15 a 50 y aviso según el tipo de error (I, J)`.

### Tarea 6: Límites escritos a mano (punto K)

- [ ] **Prueba que falla:** prueba estática que busca en `server/*.mjs` las cadenas `max: 120`, `max:120`, `max:250`, `max: 250` y `1096` fuera de la definición de `LIMITS`, y en `public/app.js` los textos fijos `Al menos 5 caracteres` y `De 15 a 50`; también que el comentario de `validation.mjs` nombre `/api/limits`.
- [ ] **Implementar:** `LIMITS.reportMaxDays = 1096` y `dateRange` lo usa; `emailValue` y el login (`app.mjs`) usan `LIMITS.text.email`; la observación de la compra usa `LIMITS.text.note`; el comentario dice `/api/limits`. En `app.js`, los textos de ayuda se arman con `limit('reasonMin')`, `limit('sizeMin')` y `limit('sizeMax')`.
- [ ] Verde (y la prueba de `/api/limits` de `validaciones-pantalla.test.mjs` sigue igual). Commit: `refactor(limites): topes y textos de ayuda salen de LIMITS (K)`.

### Tarea 7: Versión 1.3.1 en la documentación (punto H)

- [ ] **Prueba que falla:** `package.json` tiene la versión `1.3.1`; la prueba exige que `README.md`, `docs/DESARROLLO.md`, `docs/ENTREGA.md` y `docs/INSTALACION_OTRA_PC.md` contengan esa versión en su línea de versión actual, y que `docs/AVANCE.md` tenga una sección "1.3.1".
- [ ] **Antes de editar:** buscar `1.3.0` en `scripts/` (`crear-entrega.ps1`, `crear-instalador.ps1`, `InstaladorWindows.cs`) para saber qué nombres de archivo se generan con la versión; solo se cambian los textos que describen la entrega actual y se revisa que `npm run test:entrega` siga pasando.
- [ ] **Implementar:** versión 1.3.1 donde describe la entrega actual; en `docs/AVANCE.md`, sección nueva "Versión 1.3.1" con la remediación de la ronda 1 de QA (DEF-01 a DEF-06), el despliegue en Railway, la ronda 3 de validaciones (H-04 a H-15) y esta revisión de código. Las secciones históricas no se tocan.
- [ ] Verde. Commit: `docs: versión 1.3.1 y AVANCE.md al día (H)`.

### Tarea 8: Prueba de reportes con rango calculado (punto M)

- [ ] **Prueba que falla (hoy pasa vacía en 2027):** en `tests/erp.test.mjs`, el rango se calcula a partir de la fecha actual: `to` = hoy + 1 día y `from` = `to` − 1 000 días (cabe en los 1 096 permitidos). Se agrega `assert.ok(r.totals.count > 0)` para que la prueba falle si queda vacía. Comprobar que la aserción realmente detecta el problema: con un rango en el futuro (por ejemplo un `from` de 2030) la prueba debe fallar; se corre una vez así y se vuelve al rango calculado.
- [ ] Verde. Commit: `test: la prueba de reportes calcula su rango desde la fecha actual (M)`.

### Tarea 9: Verificación completa y repetición de pruebas

- [ ] `npm run check`, `npm test` (esperado: 58 más las nuevas), `npm run test:entrega`.
- [ ] Repetir la matriz de validaciones (`qa-final/salidas/ronda3/validaciones.mjs`, esperado 96/96) con base temporal.
- [ ] Repetir la regresión de los 83 casos (scripts de las rondas 1 y 2, base temporal, puerto distinto de 3210) con el mismo procedimiento de la ronda 3. Esperado: 83/83. Cambios por tocar la pantalla (talla, avisos) se registran como SCR solo si cambia el dato de entrada.
- [ ] Guardar salidas en `qa-final/salidas/ronda3/`.
- [ ] Commit: `test(qa): verificación de las correcciones de la revisión de código`.

### Tarea 10: Registro y cierre

- [ ] `qa-final/RONDA3.md`: sección "Revisión de código del PR #4" con los 12 puntos (A a M, sin la K duplicada), su decisión y su prueba; riesgos aceptados (A, D), omitido (L) y riesgo residual de `X-Real-IP`.
- [ ] `registro/INCIDENCIAS.md`: filas `CR-A` a `CR-M` con estado (Cerrada, Aceptada, Omitida). `registro/CAMBIOS.md`: **CC-11** con las decisiones del coordinador. `registro/IA.md`: fila de esta ronda. `CHANGELOG.md`: dentro de 1.3.1. `qa-final/PARA_EL_INFORME.md`: cifras de pruebas actualizadas.
- [ ] Commit: `docs: revisión de código del PR #4 registrada (CC-11)`. Subir a `remediacion/qa-final` y comprobar el CI del PR #4 en verde. Sin merge.

---

## Autorrevisión
- **Cobertura:** B (T1), C (T1), E (T2), F (T3), G (T4), H (T7), I y J (T5), K (T6), M (T8). A, D y L solo se documentan (T10).
- **Marcadores pendientes:** ninguno; lo que falta decidir ya está en "Hallazgos del plan que debes conocer".
- **Nombres consistentes:** `envFlag`, `clientAddress`, `checkCostBelowPrice(product, unitCost, role)`, `PRICE_CHANGED`, `norm`, `LIMITS.reportMaxDays` se usan igual en todas las tareas.
- **Riesgo:** T5 y T6 tocan la pantalla, por eso T9 repite la regresión completa.
