# Casos de prueba

Los casos automáticos están en `tests/erp.test.mjs` (se ejecutan con `npm test`) y los de ataque en `scripts/ataque.mjs`. Esta tabla registra los casos ejecutados con su resultado real. Los casos manuales los firma quien los ejecutó.

| ID | Requisito / hallazgo | Caso | Entrada | Resultado esperado | Resultado obtenido | Tipo | Ejecutado por | Fecha |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CP-01 | C1 | Login en modo producción | `NODE_ENV=production` sin `PASO_DEMO` | No se crean cuentas demo; el login no las muestra | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-02 | C2 | Editar producto vendido y abrir la constancia | Cambiar modelo y talla | La constancia conserva los datos originales | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-03 | C3 | Anular venta de la caja abierta | Motivo "Error de registro" | Stock y efectivo vuelven; la venta queda marcada | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-04 | C3 | Anular compra pendiente y luego recibirla | Motivo "Pedido duplicado" | Se anula; recibirla responde 409 | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-05 | A1 | Recibir 1 par a S/ 10 con 10 pares a S/ 100 | Compra de 1 unidad | Costo S/ 91.82 | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-06 | A2 | Crear la misma variante con otro SKU | Nike, mismo modelo, talla y color | 409 | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-07 | A3 | Auditoría de contraste | axe-core 4.10.2, WCAG 2.1 AA, 12 pantallas | 0 elementos con problemas | 0 en las 12 | Manual asistido | Claude (agente) | 07/11/2026 |
| CP-08 | A4 | 8 fallos desde una IP y entrada desde otra | `TRUST_PROXY=true`, `X-Forwarded-For` | Primera IP 429; segunda 200 | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-09 | A5 | Vendedor registra S/ 9,999,999; cierre con diferencia sin nota | Montos y nota vacía | 400 en ambos | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-10 | A6 | Almacén ajusta 100,000 pares con motivo "x" | Ajuste | 400 | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-11 | M1–M5, B1–B3 | Validaciones de formato | Talla "abc", DNI "123", clave "12345678", rango de 100 años, `application/json-falso` | 400 en todos | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-12 | RF01–RF12 (numeración de la versión de avance; desde CC-14 los requisitos son RF01–RF17) | Suite original | `npm test` (20 casos) | Todo pasa | 20/20 | Automático | Claude (agente) | 07/11/2026 |
| CP-13 | Entrega | Prueba de distribución | `npm run test:entrega` | 6 comprobaciones OK | 6/6 | Automático | Claude (agente) | 07/11/2026 |
| CP-14 | Migración | Abrir una base creada con v1.2.0 | Base con 32 ventas | Conserva datos, `user_version` 4, reapertura sin cambios | Correcto | Manual asistido | Claude (agente) | 07/11/2026 |
| CP-15 | Interfaz | Flujos nuevos en navegador (Chromium) | Anular venta y compra, talla inválida, permiso de caja, cierre con nota, vendedor sin botón anular | Mensajes claros y sin errores de JavaScript | Correcto, capturas en `evidencias/` | Manual asistido | Claude (agente) | 07/11/2026 |
| CP-16 | Seguridad | Pruebas destructivas `scripts/ataque.mjs` | 84 casos de API | Se comporta como debe | 81/84; los 3 restantes revisados: CC-04 (costo 0), A4 parcial y falso positivo de CSV | Automático | Claude (agente) | 07/11/2026 |
| CP-17 | R1 | Anular compra y ver el panel de almacén | Compra pendiente de la siembra | El contador baja de 1 a 0 y la pestaña queda vacía | Correcto | Automático y navegador | Claude (agente) | 07/11/2026 |
| CP-18 | R2 | Base con variante duplicada, limpiar y reabrir | Duplicado insertado por SQL | Índice ausente con duplicado; presente al reabrir sin él | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-19 | R3 | Editar vendedor sin enviar `can_cash` | PUT con nombre, correo, rol y estado | Conserva `can_cash = 1` | Correcto | Automático | Claude (agente) | 07/11/2026 |
| CP-20 | R4 | Buscar contraseñas de prueba en `app.js` y pedir `/api/config` | Modo demo y `PASO_DEMO=false` | Ninguna en el código; cuentas solo en modo demo | Correcto; botones demo siguen llenando el login | Automático y navegador | Claude (agente) | 07/11/2026 |
| CP-21 | Revisión | Auditoría independiente con Claude Code | Prompt de verificación sin modificar el repo | Reproduce pruebas y registros | Confirmó 33/33, 6/6, 13/13 fallan en la base, 81/84 del ataque; encontró R1 a R7 | Revisión asistida | Brayan Huamani con Claude Code | 07/11/2026 |
| CP-22 | R8 | Detalle de una compra anulada | GET `/api/purchases/:id` | `status = cancelled` y motivo | Correcto (antes: `pending`) | Automático | Claude (agente) | 07/11/2026 |
| CP-23 | R9 | Iniciar sesión con cada cuenta de `/api/config` | 3 cuentas demo | Las 3 entran | Correcto; botones del login verificados en navegador | Automático y navegador | Claude (agente) | 07/11/2026 |
| CP-24 | Regresión | Suite, entrega y ataque tras R8 a R10 | `npm test`, `test:entrega`, `ataque.mjs` | Sin retrocesos | 40/40, 6/6, 81/84 (los mismos 3 de CP-16) | Automático | Claude (agente) | 07/11/2026 |
| CP-25 | Revisión | Segunda auditoría con Claude Code sobre `e6b1f92` | Mismo prompt | Confirma R1 a R4 | Confirmó R1 a R4, 38/38 y 81/84; encontró R8 a R10 y P2 | Revisión asistida | Brayan Huamani con Claude Code | 07/11/2026 |
| CP-26 | Revisión | Tercera auditoría con Claude Code sobre `e462faf` | Mismo prompt con `git pull` | Confirma R8 a R10 | Confirmó todo: 40/40, 6/6, 81/84; R8 falla en `e6b1f92`. Sugirió R11 y CC-06 | Revisión asistida | Brayan Huamani con Claude Code | 07/11/2026 |
| CP-27 | QA-01 a QA-07, A5-b | Pruebas de las correcciones | `npm test` con `tests/qa-correcciones.test.mjs` | Pasan y fallaban en 01511c9 | 49/49 (9 nuevas) | Automático | Claude (agente) | 07/11/2026 |
| CP-28 | Regresión de la auditoría | Suite de QA de `qa/auditoria-1` contra el código de `fix/qa-1` | `node --test tests/qa/*.test.mjs` | Sin retrocesos | 314/314 (antes 312/314) | Automático | Claude (agente) | 07/11/2026 |
| CP-29 | QA-01 | Recepción con costo sobre el precio, marca en Productos y desactivación | Compra 9 × S/ 500 sobre un producto de costo S/ 1 y precio S/ 2 | Aviso al recibir, "Precio bajo costo" y se puede desactivar | Correcto; capturas `fix_qa01_*.png` | Navegador (Playwright) | Claude (agente) | 07/11/2026 |
| CP-30 | QA-02 a QA-04 | pattern y max en el navegador | Talla 14.5/50.5/abc, SKU con espacio, color con número, precio 20000.01, correo a@b, teléfono 123456, DNI de 7 | Bloqueados; los válidos pasan | Correcto en Chromium 130, Firefox 131 y WebKit 18 | Navegador (Playwright) | Claude (agente) | 07/11/2026 |
| CP-31 | Manual | Búsqueda, alertas, Hoy/7/30 días e imprimir constancia | Recorrido con admin | Totales iguales a la API, filtro de stock bajo, `window.print()` y vista de impresión sin menú | Correcto; captura `fix_constancia_impresion.png` | Navegador (Playwright) | Claude (agente) | 07/11/2026 |

Los casos los ejecutó el agente de IA. Falta la validación de una persona en el rol de QA: repetir CP-03, CP-04, CP-09 y CP-15 a mano y firmar en la columna "Ejecutado por".

Sobre CP-16: el caso "Nombre que empieza con =" se marca como aceptado porque la API guarda el texto tal cual, pero el exportador CSV (`csvCell` en `public/app.js`) le antepone un apóstrofo, así que Excel no lo ejecuta como fórmula.
