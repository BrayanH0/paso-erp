# Ronda 3 de QA · validaciones de PASO ERP 1.3.1

Recorrido end-to-end del 25/11/2026 y corrección de los hallazgos H-04 a H-15. Las reglas de negocio las aprobó el equipo (CC-10 en `registro/CAMBIOS.md`). La matriz de validaciones se ejecutó contra el servidor real con una base temporal; no se tocó `data/erp.sqlite`.

Tipos: **SIS** = falla o mejora del sistema · **SCR** = problema del script de prueba (no del sistema) · **OBS** = observación sin defecto confirmado.

## Resumen

| Medida | Antes | Después |
| --- | --- | --- |
| Matriz original: 61 validaciones | 36 correctas, 25 por revisar | **61 de 61 correctas** |
| Matriz ampliada (61 + 35 filas nuevas: topes por rol, par repetido, compra con costo mayor al precio, etc.) | 50 correctas, 46 por revisar | **96 de 96 correctas** |
| Casos de la regresión (CP-01 a CP-83) | 83 de 83 | **83 de 83** (CP-84 y CP-85 siguen sin poder ejecutarse: papel y lector de pantalla) |
| Pruebas automáticas (`npm test`) | 29 de 29 | **77 de 77** (48 nuevas) |
| `npm run check` y `npm run test:entrega` | Correctos | Correctos |

## Hallazgos

| ID | Tipo | Caso | Qué pasaba (antes) | Cómo queda (después) | Prueba que lo cubre | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| H-01 | SCR | CP-10 | El script p1 esperaba el formulario de login con la sesión ya abierta. | Sin cambio en el sistema; se usa la copia corregida del script (p1b). | Regresión (p1b) | Resuelto en el script |
| H-02 | SCR | CP-48 | El script p4 esperaba la constancia directamente (antes de DEF-01). | Sin cambio en el sistema; CP-48 se comprueba con el script de la ronda 2. | `ronda2.mjs` (CP-48) | Sin acción sobre el sistema |
| H-03 | SCR | CP-71, CP-74 | Los scripts p6/p6b suponían fecha UTC; ahora el CSV trae "DD/MM/AAAA HH:mm" (DEF-05). | Sin cambio en el sistema; CP-71 y CP-74 se comprueban con el script de la ronda 2. | `ronda2.mjs` (CP-71, CP-74) | Sin acción sobre el sistema |
| H-04 | OBS | CP-07, CP-19 | Un correo o SKU repetido respondía "Ya existe un registro con ese SKU o correo". | "SKU: ya existe en otra variante (…)", "Correo: ya está registrado por otro usuario", "Documento: ya está registrado en el cliente «…»". | `tests/validaciones-api.test.mjs` (H-04, H-11) | **Corregido** |
| H-05 | OBS | CP-45 | Vender una variante inactiva respondía "Stock insuficiente… Disponible: 0". | "…la variante está inactiva y no se puede vender". Sin stock sigue diciendo "Stock insuficiente". | `tests/validaciones-api.test.mjs` (H-05) | **Corregido** |
| H-06 | SIS | Producto · Talla | Aceptaba "abc", "-5" y "0". | Talla de 15 a 50, con medias tallas (40.5). | `tests/validaciones.test.mjs`, `validaciones-api.test.mjs` (H-06) | **Corregido** |
| H-07 | SIS | Producto · SKU y color | SKU con espacios; color "123" o con emoji. | SKU sin espacios; color solo con letras, espacios, "/" o "-". | `validaciones.test.mjs`, `validaciones-api.test.mjs` (H-07) | **Corregido** |
| H-08 | SIS | Producto · Variante | Misma marca, modelo, talla y color con otro SKU: el stock quedaba partido. | Se rechaza (409) y dice qué SKU ya la tiene; editar no choca consigo misma. | `validaciones-api.test.mjs` (H-08) | **Corregido** |
| H-09 | SIS | Producto · Precio y costo | Precio menor que el costo; S/ 9 999 999 en precio, costo y costo de compra. | Precio ≥ costo (costo 0 permitido); precio, costo y costo unitario de compra hasta S/ 20 000. **D1:** una compra se rechaza si su costo supera el precio de venta vigente; se vuelve a comprobar al recibirla. | `validaciones-api.test.mjs` (H-09, D1, D3) | **Corregido** |
| H-10 | SIS | Ajuste de inventario | El almacén sumaba 100 000 pares; el motivo aceptaba "x". | Almacén hasta 200 pares, administrador hasta 2 000; motivo de al menos 5 caracteres. | `validaciones-api.test.mjs` (H-10) | **Corregido** |
| H-11 | SIS | Clientes y proveedores | Documento con letras o de 5 dígitos, repetido; teléfono "abc" o de 3 dígitos; nombre solo números. | Documento opcional pero válido (DNI 8, RUC 11 que empieza en 10, 15, 17 o 20, o carné de 9 a 12) y sin repetirse, igual para clientes y proveedores; teléfono de 7 a 15 dígitos; nombre con letras. | `validaciones.test.mjs`, `validaciones-api.test.mjs` (H-11) | **Corregido** |
| H-12 | SIS | Usuarios | Aceptaba "12345678" y ocho espacios; nombre solo números. | Contraseña de 8 o más con al menos una letra y un número; nombre con letras. | `validaciones.test.mjs`, `validaciones-api.test.mjs` (H-12) | **Corregido** |
| H-13 | SIS | Caja | Ingreso de S/ 9 999 999; motivo "x"; fondo sin tope. | Fondo hasta S/ 10 000; movimiento manual hasta S/ 2 000 (vendedor) o S/ 20 000 (administrador); motivo de al menos 5 caracteres. | `validaciones-api.test.mjs` (H-13) | **Corregido** |
| H-14 | SIS | Reportes · Rango | Aceptaba un rango de 50 años. | Máximo 3 años (reportes, resumen y carga inicial). | `validaciones.test.mjs`, `validaciones-api.test.mjs` (H-14) | **Corregido** |
| H-15 | OBS | Producto · Modelo; Proveedor · Contacto | La pantalla dejaba escribir 120 caracteres y el servidor aceptaba 100. | La pantalla toma los límites del servidor (`/api/limits`): Modelo y Contacto cortan en 100. El aviso dice qué campo falla. | `tests/validaciones-pantalla.test.mjs` y revisión en navegador | **Corregido** |
| H-16 | — | Fechas de operaciones | No hay campos de fecha en ventas, compras, caja ni ajustes; `created_at` por la API se ignora. | Sin cambio. | Matriz (2 filas) | Correcto, sin acción |
| H-17 | SCR | CP-07 | El script comprobaba el texto "Ya existe…", que H-04 mejoró. El resultado esperado (el correo duplicado se rechaza) no cambió. | Solo se cambió el texto comprobado: "Correo: ya está registrado…". Aprobado. | `salidas/ronda3/scr-cp07-cp19.mjs` | Resuelto en el script |
| H-18 | SCR | CP-19 | Igual que H-17, con el texto del SKU repetido. | Solo se cambió el texto comprobado: "SKU: ya existe…". Aprobado. | `salidas/ronda3/scr-cp07-cp19.mjs` | Resuelto en el script |

## Decisiones D1 a D5 (aprobadas por el equipo)

- **D1:** una compra se rechaza si el costo unitario es mayor que el precio de venta vigente; al recibirla se vuelve a comprobar (el precio pudo bajar). El mensaje dice qué precio subir.
- **D2:** tope de 2 000 pares por ajuste para el administrador (almacén, 200).
- **D3:** el stock inicial de un producto nuevo llega hasta 2 000 pares.
- **D4:** los datos antiguos que no cumplan no se migran; el sistema pedirá corregirlos al editarlos. Railway arranca con base nueva.
- **D5:** carné de extranjería de 9 a 12 caracteres (letras y números) o 9 dígitos. Los proveedores aceptan DNI, RUC o carné igual que los clientes.

## Cómo se verificó

1. **Matriz de validaciones:** `salidas/ronda3/validaciones.mjs` (61 filas originales y 35 nuevas). Resultado "antes" en `salidas/ronda3/antes.json` y "después" en `despues.json`. Cada fila indica si el servidor debía aceptar o rechazar. Las filas de control (datos válidos) deben aceptarse, para comprobar que las reglas no bloquean lo correcto.
2. **Regresión de los 83 casos:** se repitieron los scripts de la ronda 1 (80 casos) y de la ronda 2 (10 casos, entre ellos CP-48, CP-71 y CP-74) sobre una base temporal nueva y un servidor con el código actual. Resultados en `salidas/ronda3/regresion-ronda1-resultados.json` y `regresion-ronda2-resultados.json`: 83 de 83 casos aprobados. OBS-01 sigue siendo la misma observación de antes.
3. **Pruebas automáticas:** `salidas/ronda3/npm-test.txt` (77 de 77), `npm-run-check.txt` y `npm-test-entrega.txt`.
4. **Pantalla:** capturas en `evidencias/ronda3/` (talla "abc" con aviso por campo y motivo corto en caja). El campo Modelo corta en 100 caracteres.

### Cambios hechos a las pruebas y scripts

Regla del equipo: si algo falla por usar datos que ahora son inválidos, se corrige solo el dato de entrada y el resultado esperado no cambia.

- `tests/erp.test.mjs`, prueba de reportes: usaba un rango de 100 años como "todo el historial"; ahora usa 2024-01-01 a 2026-12-31 (regla de 3 años). Prueba de contraseñas con espacios: la contraseña ` Prueba con espacios! ` no tenía número; ahora es ` Prueba con espacios 1! `. En ambas el resultado esperado es el mismo.
- Scripts: ver H-17 y H-18.
- Los scripts p1, p4 y p6 siguen terminando con error en los mismos puntos que el 25/11 (H-01, H-02, H-03: problemas del script, no del sistema); esos casos se cubren con p1b y con `ronda2.mjs`.

## Revisión de código del PR #4 (puntos A a M)

Después de la ronda 3 se hizo una revisión de código del PR #4 completo (`/code-review high 4` y `/code-review ultra 4`). Quedaron 12 puntos únicos más uno nuevo (M). El coordinador decidió qué se corrige y qué se acepta, porque es un proyecto académico para demostrar en clase y no se rediseña la seguridad.

| Punto | Problema | Decisión | Estado | Prueba |
| --- | --- | --- | --- | --- |
| A | Con el modo demo apagado, la base nueva crea igual las cuentas de prueba con contraseñas conocidas (README). | **Riesgo aceptado.** En una publicación real irían por variables secretas. En clase se usa `PASO_DEMO=true`. | Aceptada | — |
| B | `PASO_DEMO=1` o `TRUE` apagaba el modo demo sin avisar. | Se aceptan `1` y `true` sin distinguir mayúsculas. El valor por defecto fuera de Railway no se cambia (solo se despliega en Railway). | Cerrada | `tests/ronda4.test.mjs` (B) |
| C | El bloqueo de login usaba la IP del proxy de Railway: 8 intentos fallidos bloqueaban a todos. | Con `TRUST_PROXY=true` se usa `X-Real-IP` (solo si es una IP válida; si falta, la IP de la conexión). Sin `TRUST_PROXY` todo sigue igual. **Riesgo residual aceptado:** la documentación de Railway no aclara si reemplaza un `X-Real-IP` enviado por el visitante. | Cerrada | `tests/ronda4.test.mjs` (C, 3 pruebas) |
| D | Las validaciones estrictas se aplican al editar datos de una base anterior. | **Sin cambio.** Los datos de bases anteriores no se migran; Railway arranca con base nueva (D4 de CC-10). | Aceptada | — |
| E | Al recibir una compra con costo mayor que el precio, el almacén veía el costo (oculto para su rol). | Se mantiene el bloqueo. Para quien no es administrador el mensaje no muestra el costo y pide que el administrador actualice el precio. | Cerrada | `tests/ronda4.test.mjs` (E) |
| F | La recuperación de DEF-01 dependía del texto del error. | Código estable `PRICE_CHANGED`; el refresco del carrito tiene su propio `try/catch`. | Cerrada | `tests/ronda4.test.mjs` (F) |
| G | El duplicado de variante y de documento no detectaba mayúsculas ni tildes. | Comparación normalizada en JS (`toLocaleLowerCase('es')`). | Cerrada | `tests/ronda4.test.mjs` (G, 2 pruebas) |
| H | La documentación seguía en 1.3.0 y `AVANCE.md` no registraba la remediación. | Versión 1.3.1 en README, DESARROLLO, ENTREGA e INSTALACION_OTRA_PC; sección nueva en AVANCE. Los nombres de archivo `PASO-ERP-1.3.0-…zip` no se renombraron (son los de la entrega del 15/11; se reportaron al equipo). | Cerrada | `tests/ronda4.test.mjs` (H) |
| I | El patrón de talla de la pantalla aceptaba 10–14 y 51–99. | Patrón de 15 a 50 con medias tallas, comprobado contra el servidor para las tallas de 0 a 99. | Cerrada | `tests/ronda4.test.mjs` (I) y revisión en navegador |
| J | El aviso del formulario mostraba la regla del campo aunque el problema fuera un campo vacío. | La regla solo se muestra si falla el formato; un campo vacío usa el aviso del navegador. | Cerrada | `tests/ronda4.test.mjs` (J) y revisión en navegador |
| K | Límites escritos a mano (observación 250, correo 120, textos de ayuda, 1096 días). | Salen de `LIMITS`; el comentario nombra `/api/limits`. | Cerrada | `tests/ronda4.test.mjs` (K, 2 pruebas) |
| L | `boot()` pide `/api/config`, `/api/limits` y `/auth/me` en serie. | **Omitido** por decisión del coordinador. | Omitida | — |
| M | La prueba de reportes usaba el rango fijo 2024-01-01 a 2026-12-31 y desde 2027 pasaría vacía. | El rango se calcula desde la fecha actual y la prueba exige que haya ventas. Se comprobó que falla con un rango sin ventas. | Cerrada | `tests/erp.test.mjs` (reportes) |

Resultado tras las correcciones: `npm test` 71 de 71, matriz de validaciones 96 de 96 y regresión de los 83 casos (ver `salidas/ronda3/`). Los nombres de archivo de entrega (`PASO-ERP-<versión>-fuente.zip`, `PASO-ERP-<versión>-instalar-Windows.zip`) los arman `scripts/crear-entrega.ps1` y `scripts/crear-instalador.ps1` a partir de la versión de `package.json`: la próxima vez que se generen saldrán con 1.3.1 sin cambiar nada.

### Revisión de código, segunda pasada

| Punto | Problema | Decisión | Estado | Prueba |
| --- | --- | --- | --- | --- |
| CR-N | En Railway, olvidar `TRUST_PROXY` o `COOKIE_SECURE` dejaba el bloqueo de login global y la cookie sin HTTPS. | Con `RAILWAY_ENVIRONMENT` definido quedan activas por defecto; `false` o `0` explícitos las apagan. Fuera de Railway todo igual. | Cerrada | `tests/ronda5.test.mjs` |
| CR-O | Un `Origin` mal formado (por ejemplo `null`) respondía 500. | Responde 403 "Origen no permitido." | Cerrada | `tests/ronda5.test.mjs` |
| CR-P | `expected_total` es opcional en la venta. | **Omitido (menor).** La pantalla siempre lo envía. | Aceptada | — |
| CR-Q | Los duplicados se buscan en JS sobre todas las filas. | **Omitido (menor).** Irrelevante con el tamaño de una tienda. | Aceptada | — |
| CR-R | El PR #4 es grande. | **Omitido (menor).** | Aceptada | — |

Riesgos que el coordinador ya había aceptado y siguen sin cambio: contraseñas de las cuentas de prueba (A), modo demo fuera de Railway (B), datos de bases anteriores (D) y recepción de compras por el almacén (E).

Resultado: `npm test` 77 de 77, matriz de validaciones 96 de 96 y regresión de los 83 casos (ver `salidas/ronda3/`).

## Limitaciones conocidas

- **SUNAT:** no se exige DNI en ventas mayores a S/ 700. PASO emite una constancia interna, no comprobantes SUNAT (LIM-01 en `registro/INCIDENCIAS.md`).
- **Datos antiguos (D4):** un producto o contacto guardado antes de estas reglas y que no las cumpla se rechazará al editarlo hasta corregirlo.
- CP-84 (impresión en papel) y CP-85 (lector de pantalla) siguen sin ejecutarse.
- **Revisión de código:** riesgos aceptados A (cuentas de prueba con contraseñas conocidas), C (`X-Real-IP` no garantizado por la documentación de Railway) y D (datos de bases anteriores); L omitido.
