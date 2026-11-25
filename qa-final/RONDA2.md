# Ronda 2 de QA · Remediación de DEF-01 a DEF-05

**Primera ejecución:** 19/11/2026 (hora de Lima), en la rama `remediacion/qa-final` creada desde `v1.3.0-final`.
**Repetición:** 25/11/2026, sobre la versión **1.3.1** (esa rama con el ajuste para Railway), antes de integrarla en `main`. Los 10 casos dieron el mismo resultado. Las capturas de esta carpeta son las de la repetición.
**Responsable:** QA del proyecto (Brayan Huamani).
**Entorno:** Windows 11 · Node.js 24.18.0 · Google Chrome automatizado con Playwright · servidor local con una base temporal nueva (`DB_PATH`). No se usó `data/erp.sqlite` ni la versión publicada en la web.
**Plan aplicado:** [REMEDIACION.md](REMEDIACION.md).

## Resumen

1. Se aplicaron las 5 correcciones del plan (versión 1.3.1).
2. Los **5 casos que fallaron en la ronda 1 ahora se aprueban** (CP-36, CP-48, CP-73, CP-74, CP-78), junto con 5 casos relacionados (CP-33, CP-34, CP-37, CP-71, CP-82).
3. Pruebas automáticas: `npm run check` correcto, `npm test` **29 de 29** (las 23 originales y 6 nuevas) y `npm run test:entrega` correcto.
4. Las 4 pruebas nuevas **fallan sin las correcciones** (3 de 4; la cuarta comprueba que una venta normal siga funcionando y debe pasar siempre). Eso confirma que detectan los defectos.
5. Con el resultado de la última ejecución de cada caso, las métricas quedan en **100 % de casos aprobados y 100 % de casos críticos**: se cumplen las 4 metas de la semana 11.
6. Apareció una observación nueva (OBS-06), que no es defecto.

## Cambios aplicados

| Defecto | Cambio | Archivo |
| --- | --- | --- |
| DEF-01 | El navegador envía `expected_total` (el total que ve el vendedor). Si el servidor calcula otro, responde 409 sin registrar nada; la pantalla muestra el aviso, actualiza el carrito y el vendedor confirma de nuevo. Sin `expected_total`, el servidor se comporta como antes. | `server/domain.mjs` (`createSale`), `public/app.js` |
| DEF-02 | `csvCell` ya no antepone `'` a los números válidos (`-20.00`); el texto sigue protegido contra fórmulas. | `public/app.js` |
| DEF-03 | Se oscurecieron 43 colores de texto de la hoja de estilos (incluida la variable `--muted`) y el punto verde del logotipo, hasta alcanzar ≥ 4,5:1 sobre su fondo real (≥ 3:1 en el punto del logotipo, que se mide como elemento gráfico). No se cambiaron fondos, bordes ni la distribución. | `public/styles.css`, `public/app.js` (logotipo) |
| DEF-04 | `receivePurchase` rechaza (400) la recepción si alguna variante de la compra está desactivada, antes de modificar nada. Decisión de negocio usada: **rechazar**. Pendiente de confirmar por el equipo. | `server/domain.mjs` |
| DEF-05 | Los CSV de ventas y de caja exportan la fecha y hora de Lima (`DD/MM/AAAA HH:mm`) en la columna "Fecha (Lima)". | `public/app.js` |
| Pruebas | 4 pruebas automáticas nuevas para DEF-01 y DEF-04. | `tests/remediacion.test.mjs` |

## Casos repetidos

| ID | Requisito | Defecto | Resultado esperado | Resultado obtenido | Ronda 1 | Ronda 2 | Captura |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CP-48 | RF08 | DEF-01 | Si el precio cambia con el carrito abierto, avisar antes de registrar | El carrito mostraba S/ 449.00 y el precio cambió a S/ 489.00. Al confirmar, la venta **no se registró** (ventas y caja sin cambios) y apareció: "El precio de uno o más productos cambió. Nuevo total: S/ 489.00. Revisa el carrito y confirma de nuevo." El carrito pasó a S/ 489.00. Al confirmar otra vez se registró por S/ 489.00 y el efectivo esperado subió exactamente S/ 489.00. Efectivo en todo el flujo. | Fallido | **Aprobado** | [paso1](evidencias/CP-48_R2_paso1-carrito-efectivo.png), [paso2](evidencias/CP-48_R2_paso2-administrador-cambia-precio.png), [paso3](evidencias/CP-48_R2_paso3-aviso-precio-cambiado.png), [paso4](evidencias/CP-48_R2_paso4-constancia-con-total-confirmado.png) |
| CP-37 | RF08 | Regresión DEF-01 | Una venta normal se registra sin aviso | Venta de 2 pares de Chuck Taylor por S/ 538.00, sin aviso; stock 3 → 1; efectivo +S/ 538.00. | Aprobado | **Aprobado** | [venta](evidencias/CP-37_R2_venta-normal-sin-aviso.png) |
| CP-36 | RF07 | DEF-04 | Rechazar la recepción de una variante desactivada | HTTP 400: "La variante Chuck Taylor, talla 37, Crema, está desactivada. Reactívala antes de recibir la compra." Stock sin cambio y compra pendiente. | Fallido | **Aprobado** | [respuesta](evidencias/CP-36_R2_recepcion-de-variante-inactiva-rechazada.png) |
| CP-33 | RF07 | Regresión DEF-04 | Recepción normal desde la interfaz | Tras reactivar la variante, "Mercadería recibida. Inventario actualizado."; stock 1 → 5. | Aprobado | **Aprobado** | [recepción](evidencias/CP-33_R2_recepcion-tras-reactivar.png) |
| CP-34 | RF07 | Regresión DEF-04 | No se recibe dos veces | HTTP 409: "Esta compra ya fue recibida." | Aprobado | **Aprobado** | — (registro de API) |
| CP-73 | RF12 | DEF-02 | Egreso numérico en el CSV de caja | El egreso de S/ 20.00 se exporta como `"-20.00"`, sin apóstrofo. | Fallido | **Aprobado** | [CSV](evidencias/CP-73_R2_csv-caja-egreso-numerico.png) |
| CP-82 | RF12 | Regresión DEF-02 | El texto que empieza con `=` sigue protegido | El cliente `=HIPERVINCULO(...)` se exporta con apóstrofo inicial. | Aprobado | **Aprobado** | [CSV](evidencias/CP-82_R2_csv-formula-sigue-neutralizada.png) |
| CP-74 | RF12 | DEF-05 | Fechas del CSV en hora de Lima | Columna "Fecha (Lima)", por ejemplo `25/11/2026 09:43`, en los CSV de ventas y de caja. | Fallido | **Aprobado** | [CSV](evidencias/CP-74_R2_csv-fechas-en-hora-de-lima.png) |
| CP-71 | RF12 | Regresión DEF-02/05 | Las cinco vistas se exportan | Ventas 8 filas, caja 5, más vendidos 7, existencias 12 y stock mínimo 3. | Aprobado | **Aprobado** | — (archivos en [salidas/ronda2/csv/](salidas/ronda2/csv/)) |
| CP-78 | Accesibilidad | DEF-03 | Contraste ≥ 4,5:1 en todos los textos | **0 de 1 166** textos por debajo del mínimo en las mismas 8 pantallas (ronda 1: 501 de 1 220). La cantidad de textos medidos cambia porque los datos de la base son otros. | Fallido | **Aprobado** | [resumen](evidencias/CP-78_R2_resumen-con-nuevos-colores.png), [inventario](evidencias/CP-78_R2_inventario-con-nuevos-colores.png), [medición](evidencias/CP-78_R2_resultado-medicion.png) |

Pasos detallados de CP-48 en [salidas/ronda2/cp48-ronda2.txt](salidas/ronda2/cp48-ronda2.txt). Todas las peticiones a la API quedaron en [salidas/ronda2/registro-api-ronda2.jsonl](salidas/ronda2/registro-api-ronda2.jsonl). El script de la ronda es [salidas/ronda2/ronda2.mjs](salidas/ronda2/ronda2.mjs).

## Pruebas automáticas

| Comando | Resultado | Salida |
| --- | --- | --- |
| `npm run check` | Correcto | [npm-run-check.txt](salidas/ronda2/npm-run-check.txt) |
| `npm test` | 29 de 29 (23 originales + 6 de `tests/remediacion.test.mjs`: 4 de DEF-01/DEF-04 y 2 de DEF-06) | [npm-test.txt](salidas/ronda2/npm-test.txt) |
| `npm run test:entrega` | Correcto: servidor real, reinicio y persistencia | [npm-test-entrega.txt](salidas/ronda2/npm-test-entrega.txt) |
| Pruebas nuevas sin las correcciones del servidor | 3 de 4 fallan, como se esperaba | Comprobado retirando temporalmente los cambios de `server/domain.mjs` |

## Métricas: ronda 1 frente a ronda 2

Cada caso se cuenta una vez, con el resultado de su última ejecución.

| # | Métrica | Meta | Ronda 1 | Ronda 2 | ¿Cumple? |
| --- | --- | --- | --- | --- | --- |
| 1 | Casos de prueba aprobados | ≥ 95 % | 78 / 83 = 93,98 % | 83 / 83 = **100 %** | Sí |
| 2 | Casos críticos aprobados | 100 % | 51 / 53 = 96,23 % | 53 / 53 = **100 %** | Sí |
| 3 | Defectos críticos abiertos | 0 | 0 | **0** | Sí |
| 4 | Cobertura de requisitos | 100 % | 17 / 17 | 17 / 17 = **100 %** | Sí |

**Resultado: 4 de 4 metas cumplidas en la versión 1.3.1.**

Nota (CC-14): la cobertura se recalculó sobre RF01 a RF17, los requisitos del informe; antes se contaban 13 (RF01 a RF13 del repositorio). Todos tienen al menos un caso ejecutado y no cambió ningún resultado.

Límite de esta medición: en la ronda 2 se repitieron en el navegador los 5 casos fallidos y 5 relacionados. Los otros 73 casos no se repitieron uno por uno; la regresión se apoya en las 27 pruebas automáticas y en la prueba de entrega, que recorren ventas, compras, inventario, caja, reportes, permisos y persistencia. Los casos no ejecutados de la ronda 1 (CP-84 impresión física y CP-85 lector de pantalla) siguen sin ejecutar.

## Checklist de la semana 7: cambios

| N.º | Pregunta | Ronda 1 | Ronda 2 | Motivo |
| --- | --- | --- | --- | --- |
| 8 | ¿Los errores detectados fueron corregidos y comprobados nuevamente? | No cumple | **Cumple** | Los 5 defectos se corrigieron en la versión 1.3.1 y sus casos se aprobaron al repetirlos. |
| 2 | ¿Los requisitos cuentan con criterios de aceptación claros? | No cumple | **Cumple** | RF13 (Clientes) y su criterio de aceptación se agregaron a `docs/REQUISITOS.md` (OBS-05 resuelta). |
| 10 | ¿Se registró la conformidad del responsable? | No cumple | No cumple | Falta el acta de aceptación del representante de la tienda. |

Los demás puntos no cambian: **9 de 10 cumplen** (ronda 1: 7 de 10). Solo falta el punto 10.

## Tratamiento de los defectos

| Defecto | Severidad | Tratamiento | Verificación | Estado |
| --- | --- | --- | --- | --- |
| DEF-01 | Media | Aviso y nueva confirmación cuando el precio cambia (ver cambios) | CP-48 y CP-37 aprobados; 3 pruebas automáticas nuevas | Cerrado |
| DEF-02 | Media | Los números negativos se exportan como números | CP-73, CP-82 y CP-71 aprobados | Cerrado |
| DEF-03 | Media | Colores de texto más oscuros, mismo diseño | CP-78: 0 textos por debajo del mínimo | Cerrado |
| DEF-04 | Baja | Se rechaza la recepción de variantes desactivadas | CP-36, CP-33 y CP-34 aprobados; 1 prueba automática nueva | Cerrado (regla "rechazar", CC-09) |
| DEF-05 | Baja | Fechas del CSV en hora de Lima | CP-74 y CP-71 aprobados | Cerrado |

## Defecto nuevo: DEF-06

Al preparar la publicación en la web (CC-08) se revisó la pantalla de inicio en el contexto de un sitio público.

| Campo | Detalle |
| --- | --- |
| ID | DEF-06 |
| Severidad | **Alta** en la web publicada (permite entrar como administrador sin conocer la contraseña); sin efecto en una instalación local |
| Módulo | Acceso y sesión (RF01, RNF01) |
| Síntoma | El inicio de sesión muestra el recuadro "CUENTAS DE PRUEBA" con botones que completan correo y contraseña del administrador, el vendedor y almacén. Las contraseñas están escritas en `public/app.js`, que cualquiera puede descargar. |
| Causa | La versión final no distingue entre instalación local y publicación en la web (en la versión de avance era el hallazgo C1). |
| Corrección | Modo demo: las cuentas se entregan desde `GET /api/config` solo si el modo demo está activo. Activo en una PC local; apagado en Railway salvo `PASO_DEMO=true`. `public/app.js` ya no contiene contraseñas. |
| Verificación | 2 pruebas automáticas nuevas (fallan sin la corrección y pasan con ella). En el navegador: local con botones e inicio de sesión de prueba correcto; modo Railway sin recuadro. |
| Evidencia | [local](evidencias/DEF-06_R2_inicio-local-con-cuentas-de-prueba.png), [web](evidencias/DEF-06_R2_inicio-web-sin-cuentas-de-prueba.png) |
| Estado | Cerrado |

Después de publicar hay que cambiar igualmente las contraseñas de las tres cuentas desde Usuarios (`docs/DESPLIEGUE_RAILWAY.md`), porque figuran en el README.

## Observación nueva

| ID | Observación | Evidencia |
| --- | --- | --- |
| OBS-06 | Después del aviso de DEF-01, el carrito se actualiza a S/ 489.00, pero la tarjeta del producto en el catálogo de la izquierda sigue mostrando S/ 449.00 hasta que se vuelve a buscar o se cierra la ventana. No afecta el importe cobrado: el total del carrito y la constancia muestran el precio vigente. Mejora sugerida: redibujar también el catálogo al actualizar los precios. | [paso3](evidencias/CP-48_R2_paso3-aviso-precio-cambiado.png) |

## Pendiente

1. Verificación corta en la versión publicada en Railway (acceso por HTTPS, datos que se conservan, una venta y permisos), cuando el equipo la autorice.
2. Acta de aceptación del representante de la tienda (punto 10 del checklist).
3. OBS-06 queda como mejora sugerida, no aplicada.
