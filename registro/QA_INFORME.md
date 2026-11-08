# Informe de QA · auditoría 1

| Dato | Valor |
| --- | --- |
| Fecha | 07/11/2026 (Lima) |
| Rama | `qa/auditoria-1`, creada desde `main` en `01511c9` |
| Ejecutado por | Claude Code (agente) por encargo de Brayan Huamani |
| Entorno | Windows 11, Node v24.18.0 (el proyecto pide ≥ 22.14), Playwright 1.48.2: Chromium 130, Firefox 131, WebKit 18 |
| Datos | Solo bases temporales (`:memory:` o carpeta temporal del sistema) con la siembra del modo demo. No se usó `data/erp.sqlite`. |
| Cambios al sistema | Ninguno. No se tocaron `server/`, `public/` ni las pruebas existentes. |

## Cómo volver a ejecutar

```bash
# Pruebas de API, integración, seguridad, concurrencia, rendimiento y aceptación (sin dependencias)
node --test tests/qa/*.test.mjs

# Interfaz con Playwright, instalado FUERA del proyecto (no se agregó nada a package.json)
npm i --prefix <carpeta> playwright@1.48.2 @axe-core/playwright@4.10.1
npx --prefix <carpeta> playwright install chromium firefox webkit
PW_DIR=<carpeta>/node_modules node qa/ui.mjs     # levanta su propio servidor con base temporal en el puerto 3199

# Tabla de la matriz a partir de los resultados
node qa/tablas.mjs > qa/resultados/tablas.md
```

`npm test` sigue ejecutando solo `tests/*.test.mjs` (40 pruebas). Las pruebas de `tests/qa/` quedan aparte a propósito: 2 de ellas fallan porque documentan el defecto QA-01, abierto. Los resultados en bruto están en `qa/resultados/*.json`. En esta auditoría, Playwright se instaló en la carpeta temporal de la sesión.

## Resumen

| Bloque | Casos | Correctos | Fallan |
| --- | --- | --- | --- |
| Suite existente (`npm test`) | 40 | 40 | 0 |
| Prueba de entrega (`npm run test:entrega`) | 6 | 6 | 0 |
| Ataque (`scripts/ataque.mjs`, servidor con base temporal) | 84 | 81 | 3 ya conocidos (CP-16) |
| Unitarias de `validation.mjs` | 17 | 17 | 0 |
| Matriz de campos por API | 197 | 196 | 1 (QA-01) |
| Integración | 10 | 9 | 1 (QA-01) |
| Seguridad (roles por API, sesiones, origen, cabeceras) | 68 | 68 | 0 |
| Concurrencia | 7 | 7 | 0 |
| Rendimiento (5,000 ventas) | 3 | 3 | 0 |
| Aceptación RF01–RF12 | 12 | 12 | 0 |
| Matriz de campos en la interfaz | 44 | 31 | 12 diferencias navegador/servidor y 1 defecto (QA-01) |
| E2E por rol | 22 | 22 | 0 |
| XSS en vistas | 9 | 9 | 0 |
| CSV (inyección de fórmulas) | 2 | 2 | 0 |
| Teclado | 2 | 2 | 0 |
| Accesibilidad axe-core (WCAG 2.1 AA) | 14 pantallas | 14 sin violaciones | 0 |
| Navegadores (Chromium, Firefox, WebKit) | 3 | 3 | 0 |
| Vista de celular 390×844 | 20 | 20 | 0 |
| **Casos nuevos de esta auditoría** | **430** | **415** | **15** |

**Defectos: 7.** Críticos: 0. Altos: 0. Medios: 1 (QA-01). Bajos: 6 (QA-02 a QA-07).

Las 12 diferencias entre navegador y servidor se agrupan en los defectos QA-02, QA-03 y QA-04. En ninguna se guardó un dato inválido: el servidor siempre rechazó con un mensaje y la interfaz lo mostró.

## Defectos

| ID | Severidad | Resumen | Pasos para reproducir | Esperado | Obtenido | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| QA-01 | Media | Una compra acepta un costo unitario sobre el tope de S/ 20,000, y al recibirla el costo promedio puede quedar por encima del precio de venta. | 1. Como admin, crear un producto con costo S/ 1, precio S/ 2 y 1 par. 2. Nueva compra de 9 pares a S/ 500 (o 1 par a S/ 20,000.01). 3. Recibirla como almacén. | Rechazar el costo sobre S/ 20,000 (CC-04), o al menos advertir cuando el costo supere el precio. | API e interfaz aceptan (201). Tras recibir, en la prueba de integración el costo queda en S/ 450.10 con precio S/ 2.00: el margen de cada venta sale negativo y no hay aviso. | `evidencias/2026-11-07_qa_compra_costo_sobre_tope.png`; `tests/qa/campos.test.mjs` (Compras · unit_cost · 20000.01); `tests/qa/integracion.test.mjs` ("una compra no puede dejar el costo por encima del precio…") |
| QA-02 | Baja | Los `maxlength` de la interfaz no coinciden con los del servidor. | Nuevo producto: modelo de 101 caracteres, o talla "40.555". Nuevo proveedor: contacto de 101 caracteres. | El navegador no deja escribir más de lo que acepta el servidor. | Talla: el input admite 8 y el servidor 4. Modelo: 120 frente a 100. Contacto: 120 frente a 100. El servidor rechaza al guardar. | `evidencias/2026-11-07_qa_productos-size-40-555.png`, `…_productos-model-…png`, `…_proveedores-contact-…png` |
| QA-03 | Baja | Los topes numéricos no están en los inputs. | Nuevo producto con precio S/ 20,000.01; abrir caja con S/ 10,000.01. | `max` igual al tope del servidor (20000 y 10000). | Los inputs usan el `max` por defecto (10,000,000). El navegador no bloquea; el servidor rechaza. | `…_productos-price-20000-01.png`, `…_apertura-de-caja-opening-amount-10000-01.png` |
| QA-04 | Baja | Los formatos (talla, SKU, color, DNI/RUC, teléfono, correo) no tienen `pattern` en la interfaz. | Escribir "abc" en talla, "NK AF1" en SKU, "Rojo1" en color, "1234567" en documento de cliente, "12345678" en RUC de proveedor, "123456" en teléfono, "a@b" en correo. | El navegador avisa antes de enviar. | Todos se envían y el servidor los rechaza con un mensaje claro. En el correo, `type=email` acepta `a@b`, que el servidor considera inválido. | `…_productos-size-abc.png`, `…_productos-sku-nk-af1.png`, `…_productos-color-rojo1.png`, `…_clientes-document-1234567.png`, `…_proveedores-document-12345678.png`, `…_clientes-phone-123456.png`, `…_clientes-email-a-b.png` |
| QA-05 | Baja | El mensaje de talla larga es confuso. | Nuevo producto con talla "40.555". | "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)". | "Talla: ingresa un texto de 1 a 4 caracteres." El usuario no sabe que se trata de una talla numérica. | `evidencias/2026-11-07_qa_productos-size-40-555.png` |
| QA-06 | Baja | El mensaje de duplicado es genérico y mezcla contextos. | Crear un producto con un SKU existente, o un usuario con `admin@paso.pe`. | "Ya existe un producto con ese SKU" / "Ya existe un usuario con ese correo". | Los dos casos dicen "Ya existe un registro con ese SKU o correo. Revisa los datos." (409). | `qa/resultados/campos-api.json` y la matriz (Productos · sku · SKU existente; Usuarios · email) |
| QA-07 | Baja | La etiqueta de "Valor de inventario" dice "Stock actual valorizado al último costo", pero desde A1 el costo es un promedio ponderado. | Abrir Reportes. | "…al costo promedio". | Texto en `public/app.js` (vista de reportes, línea 460). La prueba de integración confirma que el valor es stock × costo promedio. | `tests/qa/integracion.test.mjs` ("el reporte valoriza el inventario con el costo vigente") |

## Matriz de validación de campos

La capa API y la de interfaz se probaron por separado. Las filas "solo UI" son las de Playwright: el campo se llenó escribiendo carácter por carácter, como un usuario. Estados:
- **OK:** comportamiento correcto.
- **DIFERENCIA:** la regla se puede expresar en HTML, pero solo la aplica el servidor.
- **DEFECTO:** se guardó un valor inválido o se rechazó uno válido.

| Formulario | Campo | Regla esperada | Entrada | Resultado API | Resultado UI | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| Productos | (todos) | Producto válido de referencia | valores válidos | 201 | — | OK |
| Productos | sku | Obligatorio | vacío | 400 "SKU: ingresa un texto de 1 a 40 caracteres." | — | OK |
| Productos | sku | Obligatorio | solo espacios | 400 "SKU: ingresa un texto de 1 a 40 caracteres." | — | OK |
| Productos | sku | Obligatorio | null | 400 "SKU: ingresa un texto de 1 a 40 caracteres." | — | OK |
| Productos | sku | Obligatorio | campo ausente | 400 "SKU: ingresa un texto de 1 a 40 caracteres." | — | OK |
| Productos | sku | Sin espacios | "NK AF1" | 400 "SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios." | — | OK |
| Productos | sku | Solo letras/números/.-_ | <script> | 400 "SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios." | — | OK |
| Productos | sku | Solo letras/números/.-_ | ' OR 1=1 -- | 400 "SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios." | — | OK |
| Productos | sku | Solo letras/números/.-_ | emoji 👟 | 400 "SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios." | — | OK |
| Productos | sku | Máximo 40 | 40 caracteres | 201 | — | OK |
| Productos | sku | Máximo 40 | 41 caracteres | 400 "SKU: ingresa un texto de 1 a 40 caracteres." | — | OK |
| Productos | sku | Único | SKU existente | 409 "Ya existe un registro con ese SKU o correo. Revisa los datos." | — | OK |
| Productos | brand | Obligatoria | vacía | 400 "Marca: ingresa un texto de 1 a 60 caracteres." | — | OK |
| Productos | brand | Máximo 60 | 60 caracteres | 201 | — | OK |
| Productos | brand | Máximo 60 | 61 caracteres | 400 "Marca: ingresa un texto de 1 a 60 caracteres." | — | OK |
| Productos | brand | Texto libre (se guarda tal cual) | <script>alert(1)</script> | 201 | — | OK |
| Productos | brand | Tipo texto | número 123 | 400 "Marca: ingresa un texto de 1 a 60 caracteres." | — | OK |
| Productos | model | Máximo 100 | 100 caracteres | 201 | — | OK |
| Productos | model | Máximo 100 | 101 caracteres | 400 "Modelo: ingresa un texto de 1 a 100 caracteres." | — | OK |
| Productos | model | Máximo 100 | 10,000 caracteres | 400 "Modelo: ingresa un texto de 1 a 100 caracteres." | — | OK |
| Productos | category | Lista cerrada | "Otra" | 400 "Categoría: selecciona una opción válida." | — | OK |
| Productos | category | Lista cerrada | vacía | 400 "Categoría: selecciona una opción válida." | — | OK |
| Productos | size | Talla 15 a 50 | "15" (mínimo) | 201 | — | OK |
| Productos | size | Talla 15 a 50 | "50" (máximo) | 201 | — | OK |
| Productos | size | Talla 15 a 50 | "14.5" (debajo) | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | size | Talla 15 a 50 | "50.5" (encima) | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | size | Medias tallas | "40.5" | 201 | — | OK |
| Productos | size | Medias tallas | "40.3" | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | size | Numérica | "abc" | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | size | Numérica | "-5" | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | size | Numérica | "0" | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | size | Formato | "1e1" | 400 "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | — | OK |
| Productos | color | Letras, espacio, / y - | "Blanco/Negro" | 201 | — | OK |
| Productos | color | Letras, espacio, / y - | "Rojo1" | 400 "Color: usa solo letras, espacios, "/" o "-" (ej. Blanco/Negro)." | — | OK |
| Productos | color | Letras, espacio, / y - | emoji 🔥 | 400 "Color: usa solo letras, espacios, "/" o "-" (ej. Blanco/Negro)." | — | OK |
| Productos | color | Máximo 40 | 41 letras | 400 "Color: ingresa un texto de 1 a 40 caracteres." | — | OK |
| Productos | cost | Costo ≥ 0 (0 permitido, CC-04) | 0 | 201 | — | OK |
| Productos | cost | Costo ≥ 0 | -1 | 400 "Costo: ingresa un importe válido con hasta dos decimales." | Navegador bloquea: "El valor debe ser mayor de o igual a 0" | OK |
| Productos | cost | Hasta 2 decimales | 0.001 | 400 "Costo: ingresa un importe válido con hasta dos decimales." | — | OK |
| Productos | cost | Tipo número | "100" (texto) | 400 "Costo: ingresa un importe válido con hasta dos decimales." | — | OK |
| Productos | cost | Máximo S/ 20,000 | 20000 (con precio 20000) | 201 | — | OK |
| Productos | cost | Máximo S/ 20,000 | 20000.01 (nota A4) | 400 "Precio: el máximo permitido es S/ 20,000.00." | — | OK |
| Productos | cost | Número finito | 1e400 (Infinity) | 400 "Costo: ingresa un importe válido con hasta dos decimales." | — | OK |
| Productos | cost | Número finito | NaN (null en JSON) | 400 "Costo: ingresa un importe válido con hasta dos decimales." | — | OK |
| Productos | price | Precio ≥ costo | precio = costo | 201 | — | OK |
| Productos | price | Precio ≥ costo | precio = costo − 0.01 | 400 "El precio de venta no puede ser menor que el costo." | — | OK |
| Productos | price | Precio > 0 | 0 | 400 "Precio: ingresa un importe válido con hasta dos decimales." | — | OK |
| Productos | price | Precio > 0 | 0.01 con costo 0 | 201 | — | OK |
| Productos | price | Máximo S/ 20,000 | 20000 | 201 | — | OK |
| Productos | price | Máximo S/ 20,000 | 20000.01 | 400 "Precio: el máximo permitido es S/ 20,000.00." | Muestra: "Precio: el máximo permitido es S/ 20,000.00." | DIFERENCIA |
| Productos | price | Máximo S/ 20,000 | 1e5 | 400 "Precio: el máximo permitido es S/ 20,000.00." | — | OK |
| Productos | price | Hasta 2 decimales | 150.005 | 400 "Precio: ingresa un importe válido con hasta dos decimales." | — | OK |
| Productos | min_stock | Entero 0 a 10,000 | 0 | 201 | — | OK |
| Productos | min_stock | Entero 0 a 10,000 | 10000 | 201 | — | OK |
| Productos | min_stock | Entero 0 a 10,000 | 10001 | 400 "Stock mínimo: debe ser un entero entre 0 y 10000." | — | OK |
| Productos | min_stock | Entero 0 a 10,000 | -1 | 400 "Stock mínimo: debe ser un entero entre 0 y 10000." | — | OK |
| Productos | min_stock | Entero | 0.5 | 400 "Stock mínimo: debe ser un entero entre 0 y 10000." | Navegador bloquea: "Ingresa un valor válido. Los dos valores válidos más aproximados son 0 y 1." | OK |
| Productos | initial_stock | Entero 0 a 100,000 | 100000 | 201 | — | OK |
| Productos | initial_stock | Entero 0 a 100,000 | 100001 | 400 "Stock inicial: debe ser un entero entre 0 y 100000." | Navegador bloquea: "El valor debe ser menor de o igual a 100000" | OK |
| Productos | initial_stock | Entero 0 a 100,000 | -1 | 400 "Stock inicial: debe ser un entero entre 0 y 100000." | — | OK |
| Productos | initial_stock | Opcional | ausente | 201 | — | OK |
| Productos | variante | Única (marca+modelo+talla+color) | misma variante, otro SKU | 409 "Esa variante ya existe con el SKU QA-MW70SVTF3. Edita ese producto." | — | OK |
| Productos | variante | Única sin importar mayúsculas | marca/modelo/color en mayúsculas | 409 "Esa variante ya existe con el SKU QA-MW70SVTF3. Edita ese producto." | — | OK |
| Ajuste de inventario | quantity | Almacén hasta 200 pares | 200 | 201 | — | OK |
| Ajuste de inventario | quantity | Almacén hasta 200 pares | 201 | 400 "Un ajuste de almacén no puede superar 200 pares. Para cantidades mayores registra una compra o pide a un admin" | Muestra: "Un ajuste de almacén no puede superar 200 pares. Para cantidades mayores registra una compra o pide a un admin" | OK |
| Ajuste de inventario | quantity | Almacén hasta 200 pares | -200 | 201 | — | OK |
| Ajuste de inventario | quantity | Almacén hasta 200 pares | -201 | 400 "Un ajuste de almacén no puede superar 200 pares. Para cantidades mayores registra una compra o pide a un admin" | — | OK |
| Ajuste de inventario | quantity | Distinta de cero | 0 | 400 "La cantidad debe ser distinta de cero." | Muestra: "La cantidad debe ser distinta de cero." | OK |
| Ajuste de inventario | quantity | Entero | 0.5 | 400 "Cantidad: debe ser un entero entre -100000 y 100000." | — | OK |
| Ajuste de inventario | quantity | Tipo número | "5" (texto) | 400 "Cantidad: debe ser un entero entre -100000 y 100000." | — | OK |
| Ajuste de inventario | quantity | Sin stock negativo | -9999 (admin) | 400 "El ajuste dejaría el inventario con stock negativo." | — | OK |
| Ajuste de inventario | quantity | Admin sin tope de 200 | 201 (admin) | 201 | — | OK |
| Ajuste de inventario | reason | Motivo ≥ 5 letras o números | "abcde" | 201 | — | OK |
| Ajuste de inventario | reason | Motivo ≥ 5 letras o números | "abcd" | 400 "Motivo: describe el motivo con al menos 5 letras o números." | — | OK |
| Ajuste de inventario | reason | Obligatorio | vacío | 400 "Motivo: ingresa un texto de 1 a 250 caracteres." | — | OK |
| Ajuste de inventario | reason | Obligatorio | solo espacios | 400 "Motivo: ingresa un texto de 1 a 250 caracteres." | — | OK |
| Ajuste de inventario | reason | Máximo 250 | 250 caracteres | 201 | — | OK |
| Ajuste de inventario | reason | Máximo 250 | 251 caracteres | 400 "Motivo: ingresa un texto de 1 a 250 caracteres." | — | OK |
| Ajuste de inventario | reason | Texto libre | <img src=x onerror=alert(1)> | 201 | — | OK |
| Ajuste de inventario | product_id | Producto existente | 999999 | 404 "El registro no existe." | — | OK |
| Ajuste de inventario | product_id | Entero | "1" (texto) | 400 "Producto: debe ser un entero entre 1 y 1000000." | — | OK |
| Ajuste de inventario | (rol) | Vendedor no ajusta | vendedor | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Clientes | name | Obligatorio | vacío | 400 "Nombre: ingresa un texto de 1 a 120 caracteres." | — | OK |
| Clientes | name | Debe tener letras | "12345" | 400 "Nombre: debe contener letras." | — | OK |
| Clientes | name | Máximo 120 | 120 caracteres | 201 | — | OK |
| Clientes | name | Máximo 120 | 121 caracteres | 400 "Nombre: ingresa un texto de 1 a 120 caracteres." | — | OK |
| Clientes | name | Texto libre | <script>alert(1)</script> | 201 | — | OK |
| Clientes | name | Texto libre (CSV con apóstrofo) | =HYPERLINK("x") | 201 | — | OK |
| Clientes | name | Texto libre | O'Brien "Ñandú" | 201 | — | OK |
| Clientes | document | DNI de 8 dígitos | "12345678" | 201 | — | OK |
| Clientes | document | DNI de 8 dígitos | "1234567" (7) | 400 "Documento: DNI de 8 dígitos, RUC de 11 dígitos o carné de extranjería de 9 a 12 caracteres." | — | OK |
| Clientes | document | Formato DNI/RUC/CE | "ABCDEFGH" | 400 "Documento: DNI de 8 dígitos, RUC de 11 dígitos o carné de extranjería de 9 a 12 caracteres." | — | OK |
| Clientes | document | RUC de 11 | "20123456781" | 201 | — | OK |
| Clientes | document | RUC prefijo 10/15/17/20 | "30123456789" | 400 "Documento: DNI de 8 dígitos, RUC de 11 dígitos o carné de extranjería de 9 a 12 caracteres." | — | OK |
| Clientes | document | CE de 9 a 12 | "CE1234567" | 201 | — | OK |
| Clientes | document | Único | DNI de la siembra 70123456 | 409 "Ya existe un registro con el documento 70123456: Mariana Flores." | — | OK |
| Clientes | document | Opcional | vacío | 201 | — | OK |
| Clientes | phone | 7 a 15 dígitos | "1234567" | 201 | — | OK |
| Clientes | phone | 7 a 15 dígitos | "123456" | 400 "Teléfono: ingresa de 7 a 15 dígitos (se permiten +, espacios y guiones)." | — | OK |
| Clientes | phone | 7 a 15 dígitos | 15 dígitos | 201 | — | OK |
| Clientes | phone | 7 a 15 dígitos | 16 dígitos | 400 "Teléfono: ingresa de 7 a 15 dígitos (se permiten +, espacios y guiones)." | — | OK |
| Clientes | phone | Solo dígitos, +, espacio, ()- | "99a111222" | 400 "Teléfono: ingresa de 7 a 15 dígitos (se permiten +, espacios y guiones)." | — | OK |
| Clientes | email | Formato correo | "a@b" | 400 "Ingresa un correo electrónico válido." | — | OK |
| Clientes | email | Formato correo | "cliente@correo.pe" | 201 | — | OK |
| Clientes | (rol) | Almacén no crea clientes | almacén | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Proveedores | document | RUC 11 con prefijo | "20123456782" | 201 | — | OK |
| Proveedores | document | RUC prefijo 10/15/17/20 | "30123456789" | 400 "RUC: debe tener 11 dígitos y empezar con 10, 15, 17 o 20." | — | OK |
| Proveedores | document | Solo RUC | DNI "12345678" | 400 "RUC: debe tener 11 dígitos y empezar con 10, 15, 17 o 20." | — | OK |
| Proveedores | document | Único | RUC de la siembra 20111111111 | 409 "Ya existe un registro con el documento 20111111111: Distribuidora Urban Sport." | — | OK |
| Proveedores | contact | Máximo 100 | 100 caracteres | 201 | — | OK |
| Proveedores | contact | Máximo 100 | 101 caracteres | 400 "Contacto: ingresa un texto de 1 a 100 caracteres." | — | OK |
| Proveedores | (rol) | Vendedor no crea proveedores | vendedor | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Usuarios | (todos) | Usuario válido de referencia | valores válidos | 201 | — | OK |
| Usuarios | email | Único | admin@paso.pe | 409 "Ya existe un registro con ese SKU o correo. Revisa los datos." | — | OK |
| Usuarios | email | Único sin mayúsculas | ADMIN@PASO.PE | 409 "Ya existe un registro con ese SKU o correo. Revisa los datos." | — | OK |
| Usuarios | email | Formato correo | "usuario" | 400 "Ingresa un correo electrónico válido." | — | OK |
| Usuarios | password | 8 a 128, letra y número | "abcdefg1" (8) | 201 | — | OK |
| Usuarios | password | 8 a 128, letra y número | "abcdef1" (7) | 400 "La contraseña debe tener entre 8 y 128 caracteres." | — | OK |
| Usuarios | password | Letra y número | "12345678" | 400 "La contraseña debe incluir al menos una letra y un número." | — | OK |
| Usuarios | password | Letra y número | "abcdefgh" | 400 "La contraseña debe incluir al menos una letra y un número." | — | OK |
| Usuarios | password | 8 a 128 | 128 caracteres | 201 | — | OK |
| Usuarios | password | 8 a 128 | 129 caracteres | 400 "La contraseña debe tener entre 8 y 128 caracteres." | — | OK |
| Usuarios | password | Obligatoria al crear | ausente | 400 "La contraseña debe tener entre 8 y 128 caracteres." | — | OK |
| Usuarios | name | Máximo 100 | 100 caracteres | 201 | — | OK |
| Usuarios | name | Máximo 100 | 101 caracteres | 400 "Nombre: ingresa un texto de 1 a 100 caracteres." | — | OK |
| Usuarios | role | Lista cerrada | "superadmin" | 400 "Rol: selecciona una opción válida." | — | OK |
| Usuarios | active | 0 o 1 | 2 | 400 "Estado: debe ser un entero entre 0 y 1." | — | OK |
| Usuarios | can_cash | 0 o 1 | "1" (texto) | 400 "Permiso de caja: debe ser un entero entre 0 y 1." | — | OK |
| Compras | (todos) | Compra válida de referencia | valores válidos | 201 | — | OK |
| Compras | supplier_id | Proveedor existente | 999999 | 404 "El registro no existe." | — | OK |
| Compras | supplier_id | Obligatorio | 0 | 400 "Proveedor: debe ser un entero entre 1 y 1000000." | — | OK |
| Compras | items | 1 a 100 líneas | lista vacía | 400 "Agrega entre 1 y 100 productos." | — | OK |
| Compras | items | 1 a 100 líneas | 101 líneas | 400 "Agrega entre 1 y 100 productos." | — | OK |
| Compras | items | Sin líneas repetidas | mismo producto 2 veces | 400 "Combina las cantidades de un mismo producto en una sola línea." | — | OK |
| Compras | quantity | Entero 1 a 10,000 | 0 | 400 "Cantidad: debe ser un entero entre 1 y 10000." | — | OK |
| Compras | quantity | Entero 1 a 10,000 | 10000 | 201 | — | OK |
| Compras | quantity | Entero 1 a 10,000 | 10001 | 400 "Cantidad: debe ser un entero entre 1 y 10000." | — | OK |
| Compras | unit_cost | Importe > 0 | 0 | 400 "Costo unitario: ingresa un importe válido con hasta dos decimales." | — | OK |
| Compras | unit_cost | Hasta 2 decimales | 0.001 | 400 "Costo unitario: ingresa un importe válido con hasta dos decimales." | — | OK |
| Compras | unit_cost | Tope de costo S/ 20,000 (CC-04) | 20000.01 | 201 | Aceptado (201) | DEFECTO |
| Compras | note | Máximo 250 | 251 caracteres | 400 "Observación: ingresa un texto de 1 a 250 caracteres." | — | OK |
| Compras | product_id | Producto existente | 999999 | 404 "El registro no existe." | — | OK |
| Ventas | (todos) | Venta válida de referencia | valores válidos | 201 | — | OK |
| Ventas | quantity | Entero ≥ 1 | 0 | 400 "Cantidad: debe ser un entero entre 1 y 10000." | — | OK |
| Ventas | quantity | Entero | 1.5 | 400 "Cantidad: debe ser un entero entre 1 y 10000." | — | OK |
| Ventas | quantity | No más que el stock | 9999 | 400 "Stock insuficiente para Modelo MW70SVT81, talla 40. Disponible: 99." | — | OK |
| Ventas | payment_method | cash/card/transfer | "bitcoin" | 400 "Medio de pago: selecciona una opción válida." | — | OK |
| Ventas | customer_id | Cliente existente | 999999 | 404 "El registro no existe." | — | OK |
| Ventas | request_id | Obligatorio | vacío | 400 "Identificador de operación: ingresa un texto de 1 a 80 caracteres." | — | OK |
| Ventas | request_id | Máximo 80 | 81 caracteres | 400 "Identificador de operación: ingresa un texto de 1 a 80 caracteres." | — | OK |
| Ventas | unit_price | El precio lo pone el servidor | precio falso 0.01 en el cuerpo | 201 | — | OK |
| Ventas | (rol) | Almacén no vende | almacén | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Movimiento de caja | amount | Vendedor hasta S/ 2,000 | 2000 | 201 | — | OK |
| Movimiento de caja | amount | Vendedor hasta S/ 2,000 | 2000.01 | 400 "El importe supera el máximo por movimiento para tu rol (S/ 2,000.00). Pide a un administrador que lo registre." | Muestra: "El importe supera el máximo por movimiento para tu rol (S/ 2,000.00). Pide a un administrador que lo registre." | OK |
| Movimiento de caja | amount | Admin sin ese tope | 2000.01 (admin) | 201 | — | OK |
| Movimiento de caja | amount | Importe > 0 | 0 | 400 "Importe: ingresa un importe válido con hasta dos decimales." | Navegador bloquea: "El valor debe ser mayor de o igual a 0.01" | OK |
| Movimiento de caja | amount | Importe > 0 | -5 | 400 "Importe: ingresa un importe válido con hasta dos decimales." | — | OK |
| Movimiento de caja | amount | Hasta 2 decimales | 0.001 | 400 "Importe: ingresa un importe válido con hasta dos decimales." | Navegador bloquea: "El valor debe ser mayor de o igual a 0.01" | OK |
| Movimiento de caja | amount | Egreso ≤ efectivo en caja | egreso de S/ 9,999,999 | 400 "El egreso supera el efectivo disponible en caja." | — | OK |
| Movimiento de caja | type | income/expense | "robo" | 400 "Tipo de movimiento: selecciona una opción válida." | — | OK |
| Movimiento de caja | reason | Motivo ≥ 5 | "abcd" | 400 "Motivo: describe el motivo con al menos 5 letras o números." | — | OK |
| Movimiento de caja | (rol) | Almacén no opera caja | almacén | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Cierre de caja | counted_amount | Importe ≥ 0 | -1 | 400 "Efectivo contado: ingresa un importe válido con hasta dos decimales." | — | OK |
| Cierre de caja | counted_amount | Tipo número | "100" (texto) | 400 "Efectivo contado: ingresa un importe válido con hasta dos decimales." | — | OK |
| Cierre de caja | note | Obligatoria si hay diferencia | diferencia sin nota | 400 "Explicación de la diferencia: ingresa un texto de 1 a 250 caracteres." | — | OK |
| Cierre de caja | note | Nota ≥ 5 | diferencia con nota "abcd" | 400 "Explicación de la diferencia: describe el motivo con al menos 5 letras o números." | — | OK |
| Cierre de caja | note | Opcional si cuadra | cierre exacto sin nota | 201 | — | OK |
| Apertura de caja | opening_amount | Fondo 0 a S/ 10,000 | 10000.01 | 400 "Fondo inicial: el máximo es S/ 10,000.00." | Muestra: "Fondo inicial: el máximo es S/ 10,000.00." | DIFERENCIA |
| Apertura de caja | opening_amount | Fondo ≥ 0 | -1 | 400 "Fondo inicial: ingresa un importe válido con hasta dos decimales." | Navegador bloquea: "El valor debe ser mayor de o igual a 0" | OK |
| Apertura de caja | opening_amount | Tipo número | "5" (texto) | 400 "Fondo inicial: ingresa un importe válido con hasta dos decimales." | — | OK |
| Apertura de caja | opening_amount | Fondo 0 a S/ 10,000 | 10000 | 201 | — | OK |
| Cierre de caja | note | Nota ≥ 5 con diferencia | diferencia con nota "abcde" | 201 | — | OK |
| Apertura de caja | opening_amount | Fondo 0 a S/ 10,000 | 0 | 201 | — | OK |
| Apertura de caja | opening_amount | Una sola caja abierta | segunda apertura | 409 "Ya hay una caja abierta." | — | OK |
| Anulación de venta | reason | Motivo ≥ 5 | "abcd" | 400 "Motivo de anulación: describe el motivo con al menos 5 letras o números." | — | OK |
| Anulación de venta | (rol) | Solo admin | vendedor | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Anulación de venta | reason | Motivo ≥ 5 | "abcde" | 201 | — | OK |
| Anulación de venta | (estado) | No se anula dos veces | segunda anulación | 409 "Esta venta ya fue anulada." | — | OK |
| Anulación de venta | (estado) | Solo ventas de la caja abierta | venta V-0001 de un día cerrado | 409 "Solo se pueden anular ventas de la caja abierta. Una venta de una caja cerrada requiere un proceso de devoluci" | — | OK |
| Anulación de compra | reason | Motivo ≥ 5 | "abcd" | 400 "Motivo de anulación: describe el motivo con al menos 5 letras o números." | — | OK |
| Anulación de compra | (rol) | Solo admin | almacén | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| Anulación de compra | reason | Motivo ≥ 5 | "Pedido duplicado" | 201 | — | OK |
| Anulación de compra | (estado) | No se anula dos veces | segunda anulación | 409 "Esta compra ya fue anulada." | — | OK |
| Anulación de compra | (estado) | Anulada no se recibe | recibir compra anulada | 409 "Esta compra fue anulada y no puede recibirse." | — | OK |
| Filtro de reportes | from / to | Fechas válidas | desde = hasta | 200 | — | OK |
| Filtro de reportes | from / to | Fecha real | 2026-02-30 | 400 "El rango de fechas no es válido." | — | OK |
| Filtro de reportes | from / to | Formato AAAA-MM-DD | 01/11/2026 | 400 "El rango de fechas no es válido." | — | OK |
| Filtro de reportes | from / to | Desde ≤ hasta | desde > hasta | 400 "La fecha inicial debe ser anterior o igual a la final." | — | OK |
| Filtro de reportes | from / to | Rango ≤ 3 años | 1,096 días | 200 | — | OK |
| Filtro de reportes | from / to | Rango ≤ 3 años | 1,097 días | 400 "El rango de fechas no puede superar 3 años." | — | OK |
| Filtro de reportes | from / to | Texto tipo SQL | 2026-01-01' OR '1'='1 | 400 "El rango de fechas no es válido." | — | OK |
| Filtro de reportes | from / to | Opcionales | sin parámetros (últimos 30 días) | 200 | — | OK |
| Filtro de reportes | (rol) | Solo admin | vendedor | 403 "Tu rol no tiene permiso para esta acción." | — | OK |
| HTTP | Content-Type | Solo application/json | text/plain | 415 "Envía los datos en formato JSON." | — | OK |
| HTTP | cuerpo | Máximo 64 KB | cuerpo de 70 KB | 413 "La solicitud es demasiado grande." | — | OK |
| HTTP | cuerpo | JSON válido | JSON roto | 400 "El JSON de la solicitud no es válido." | — | OK |
| HTTP | cuerpo | Objeto JSON | arreglo [] | 400 "El JSON de la solicitud no es válido." | — | OK |
| Productos | (todos) | (solo UI; valor válido) | válido | — | Aceptado (201) | OK |
| Productos | size | (solo UI; regla del servidor) | 14.5 | — | Muestra: "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | OK |
| Productos | size | (solo UI; regla del servidor) | 50.5 | — | Muestra: "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | OK |
| Productos | size | (solo UI; regla expresable en HTML) | abc | — | Muestra: "Talla: ingresa una talla entre 15 y 50 (se permiten medias tallas, ej. 40.5)." | DIFERENCIA |
| Productos | size | (solo UI; regla expresable en HTML) | 40.555 | — | Muestra: "Talla: ingresa un texto de 1 a 4 caracteres." | DIFERENCIA |
| Productos | sku | (solo UI; regla expresable en HTML) | NK AF1 | — | Muestra: "SKU: usa solo letras, números, guion, punto o guion bajo, sin espacios." | DIFERENCIA |
| Productos | color | (solo UI; regla expresable en HTML) | Rojo1 | — | Muestra: "Color: usa solo letras, espacios, "/" o "-" (ej. Blanco/Negro)." | DIFERENCIA |
| Productos | model | (solo UI; regla expresable en HTML) | mmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmm… | — | Muestra: "Modelo: ingresa un texto de 1 a 100 caracteres." | DIFERENCIA |
| Productos | price | (solo UI; regla del servidor) | 99 | — | Muestra: "El precio de venta no puede ser menor que el costo." | OK |
| Productos | price | (solo UI; regla expresable en HTML) | 0.001 | — | Navegador bloquea: "El valor debe ser mayor de o igual a 0.01" | OK |
| Ajuste de inventario | (todos) | (solo UI; valor válido) | válido | — | Aceptado (201) | OK |
| Ajuste de inventario | quantity | (solo UI; regla expresable en HTML) | 1.5 | — | Navegador bloquea: "Ingresa un valor válido. Los dos valores válidos más aproximados son 1 y 2." | OK |
| Ajuste de inventario | reason | (solo UI; regla del servidor) | abcd | — | Muestra: "Motivo: describe el motivo con al menos 5 letras o números." | OK |
| Clientes | (todos) | (solo UI; valor válido) | válido | — | Aceptado (201) | OK |
| Clientes | name | (solo UI; regla del servidor) | 12345 | — | Muestra: "Nombre: debe contener letras." | OK |
| Clientes | document | (solo UI; regla expresable en HTML) | 1234567 | — | Muestra: "Documento: DNI de 8 dígitos, RUC de 11 dígitos o carné de extranjería de 9 a 12 caracteres." | DIFERENCIA |
| Clientes | phone | (solo UI; regla expresable en HTML) | 123456 | — | Muestra: "Teléfono: ingresa de 7 a 15 dígitos (se permiten +, espacios y guiones)." | DIFERENCIA |
| Clientes | email | (solo UI; regla expresable en HTML) | a@b | — | Muestra: "Ingresa un correo electrónico válido." | DIFERENCIA |
| Proveedores | document | (solo UI; regla expresable en HTML) | 12345678 | — | Muestra: "RUC: debe tener 11 dígitos y empezar con 10, 15, 17 o 20." | DIFERENCIA |
| Proveedores | contact | (solo UI; regla expresable en HTML) | ccccccccccccccccccccccccccccccccccccc… | — | Muestra: "Contacto: ingresa un texto de 1 a 100 caracteres." | DIFERENCIA |
| Usuarios | (todos) | (solo UI; valor válido) | válido | — | Aceptado (201) | OK |
| Usuarios | password | (solo UI; regla del servidor) | 12345678 | — | Muestra: "La contraseña debe incluir al menos una letra y un número." | OK |
| Usuarios | password | (solo UI; regla expresable en HTML) | abc1 | — | Navegador bloquea: "Alarga el texto a 8 o más caracteres (actualmente, usas 4 caracteres)." | OK |
| Usuarios | email | (solo UI; regla del servidor) | admin@paso.pe (duplicado) | — | Muestra: "Ya existe un registro con ese SKU o correo. Revisa los datos." | OK |
| Movimiento de caja | (todos) | (solo UI; valor válido) | válido | — | Aceptado (201) | OK |
| Movimiento de caja | reason | (solo UI; regla del servidor) | abcd | — | Muestra: "Motivo: describe el motivo con al menos 5 letras o números." | OK |
| Cierre de caja | note | (solo UI; regla del servidor) | (vacía, con diferencia) | — | Muestra: "Explicación de la diferencia: ingresa un texto de 1 a 250 caracteres." | OK |
| Cierre de caja | note | (solo UI; regla del servidor) | abcd | — | Muestra: "Explicación de la diferencia: describe el motivo con al menos 5 letras o números." | OK |
| Cierre de caja | (todos) | (solo UI; valor válido) | válido con nota | — | Aceptado (201) | OK |
| Apertura de caja | (todos) | (solo UI; valor válido) | válido | — | Aceptado (201) | OK |
| Compras | unit_cost | (solo UI; valor válido) | (costo autocompletado) | — | Aceptado (201) | OK |
| Filtro de reportes | from / to | (solo UI; regla del servidor) | desde 05/11 > hasta 01/11 | — | Muestra: "La fecha inicial debe ser anterior o igual a la final." | OK |

## Aceptación por requisito

| Requisito | Criterio comprobado | Resultado |
| --- | --- | --- |
| RF01 | Login válido; 401 con credenciales malas; logout revoca; 403 para otro rol; sesión vencida 401 | Cumple |
| RF02 | Crear, editar y desactivar usuario; no desactivarse ni quitarse el rol de admin | Cumple. La protección del "último administrador" solo se probó en el caso del propio usuario, que con un solo admin es el mismo escenario. |
| RF03 | Variante con SKU único (409 si se repite), costo, precio, categoría y estado | Cumple |
| RF04 | Stock y mínimo por variante; alerta de stock bajo | Cumple |
| RF05 | Ajustes positivos y negativos con motivo y usuario; sin stock negativo | Cumple |
| RF06 | Proveedor y compra con cantidades y costos | Cumple (con QA-01 en el costo) |
| RF07 | Pendiente → recibida; suma stock; crea movimiento; segunda recepción 409 | Cumple |
| RF08 | Medio de pago, cliente y total calculado en el servidor (ignora un precio falso) | Cumple |
| RF09 | Una línea sin stock anula toda la venta; el mismo `request_id` no duplica | Cumple |
| RF10 | Constancia consultable, con "sin valor de comprobante tributario" | Cumple (E2E en los 3 navegadores) |
| RF11 | Fondo + efectivo + ingresos − egresos = esperado; contado y diferencia; permiso de caja | Cumple |
| RF12 | Fechas de Lima, más vendidos, caja y CSV | Cumple |

## Otros resultados

**Integración:**
- Una venta descuenta stock, crea el movimiento y suma a la caja (solo si es en efectivo).
- La compra recibida promedia el costo.
- La anulación revierte stock y caja, y desaparece de los totales del reporte y del panel.
- Ventas = suma diaria = suma por medio de pago = ingresos de más vendidos.

**Seguridad:**
- Matriz de 19 rutas × 3 roles por la API: 57/57 según `docs/REQUISITOS.md`.
- Sin sesión, con una cookie inventada o alterada, tras logout, con la sesión vencida o con el usuario desactivado: 401.
- Un vendedor sin `can_cash` recibe 403 en caja. El vendedor no ve costos ni compras; almacén no ve importes.
- Una mutación desde otro origen recibe 403. Hay `Content-Security-Policy` y `nosniff`, y la cookie es `HttpOnly` con `SameSite`.

**XSS:**
- Se guardaron `<img src=x onerror=…>` en cliente, proveedor, contacto, marca, modelo, motivo de caja, motivo de ajuste y nombre de usuario.
- Se recorrieron 8 vistas y el modal de venta: no se ejecutó nada y no se inyectó ninguna imagen.

**CSV:** al exportar ventas y más vendidos no quedó ninguna celda que empiece con `=`, `+`, `-` o `@`. El cliente `=HYPERLINK(…)` sale como `'=HYPERLINK(…)`.

**Concurrencia:**
- Dos ventas del último par: una 201 y otra 400; el stock queda en 0.
- Triple clic con el mismo `request_id`: una sola venta.
- Doble Recibir, doble Anular venta y doble Anular compra: una 201 y otra 409, sin doble efecto.
- Recibir y anular a la vez: queda en un solo estado coherente.

**Rendimiento** (5,000 ventas, base en archivo temporal; promedio de 3 intentos):

| Consulta | Tiempo |
| --- | --- |
| Reporte de 3 años | ≈ 1.08 s |
| Panel | ≈ 50 ms |
| Carga inicial (`bootstrap`) | ≈ 100 ms; envía 212 ventas (59 KB) |

**Accesibilidad:**
- axe-core 4.10 con WCAG 2.1 AA: 0 violaciones en login, las 11 vistas del admin y los modales de nuevo producto y nueva venta.
- Ningún input visible sin etiqueta.
- Teclado: login completo con Tab, escritura y Enter; un modal se abre con Enter, el foco entra en él y se cierra con Escape; el foco visible se mantiene al volver.

**Compatibilidad:**
- Chromium 130, Firefox 131 y WebKit 18: venta completa con constancia y sin errores de JavaScript.
- 390×844: ninguna vista con desplazamiento horizontal para los 3 roles, y el menú se abre.

## Nota A4 sobre la matriz (07/11/2026)

La fila "Productos · cost · 20000.01" envió también el **precio** en 20000.01, fuera de rango. Por eso el mensaje habla de "Precio": el servidor revisa el precio antes que el costo. Al repetirla con un precio válido (20000 o 150), el mensaje es "Costo: el máximo permitido es S/ 20,000.00.". No hay defecto en el código; la fila probó una combinación distinta de la que indica su nombre. Verificado antes de las correcciones de la rama `fix/qa-1`.

## Nota sobre maxlength en qa/ui.mjs (07/11/2026)

Desde las correcciones de QA-02 (rama `fix/qa-1`), el navegador no deja escribir más allá del límite: "40.555" queda en "40.5" y los textos de 101 caracteres quedan en 100. `qa/ui.mjs` ahora detecta ese recorte y lo cuenta como bloqueo del navegador, en lugar de marcarlo como DEFECTO porque el valor recortado (válido) se guarda. Contra el código de `fix/qa-1`: campos 44/44, E2E 22/22 y axe sin violaciones. Los resultados de `qa/resultados/` siguen siendo los de la auditoría original, sobre `01511c9`.

## Riesgos observados (no son defectos comprobados)

- **`saveContact` no usa transacción y no hay índice único en el documento de clientes y proveedores.** La prueba de dos altas simultáneas con el mismo DNI pasó, pero porque `node:sqlite` serializa todo en un solo proceso. Con más de un proceso sobre la misma base podría guardarse un duplicado. No verificado: el proyecto corre como un solo proceso.
- **El reporte de 3 años devuelve todas las ventas del período en el JSON** (5,000 filas en la prueba). Con más volumen crecerá en tiempo y en tamaño.
- **Todos los POST responden 201**, también el cierre de caja y las anulaciones. No afecta al usuario, pero quien use la API debe saberlo.

## No verificado

- **Concurrencia entre procesos reales:** el servidor es un solo proceso y las transacciones se serializan.
- **Vencimiento real de la sesión a las 8 horas:** se simuló cambiando `expires_at` en la base temporal.
- **Del manual:** la barra de búsqueda, el icono de alertas, los botones Hoy / 7 / 30 días, el modal de impresión y "Guardar PDF". No se recorrieron con Playwright.
- **Axe en los otros roles:** no se pasó en las vistas del vendedor ni del almacén por separado; son las mismas vistas que se auditaron con el admin.
- **Tecnologías de asistencia reales:** lectores de pantalla.
- **Celulares físicos:** se usó la emulación de Chromium.
- **Node 22:** la máquina tiene Node v24.18.0.
- **Cierre del último administrador cuando hay varios:** ver RF02.
