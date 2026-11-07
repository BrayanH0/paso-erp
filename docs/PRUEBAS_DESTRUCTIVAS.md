# Pruebas destructivas · PASO ERP v1.2.0

Fecha: 05/11/2026 · Base evaluada: `PASO-ERP` v1.2.0 (recibida en ZIP, 38/38 hashes íntegros)
Entorno: copia aislada, Node 22.22, base SQLite temporal. La base habitual no se tocó.

## Resumen

| Tipo de prueba | Casos | Resistió | Falló |
|---|---|---|---|
| API (validaciones, roles, negocio, seguridad) | 80 | 51 | 29 |
| Navegador: inyección de código en pantalla | 6 pantallas | 6 | 0 |
| Accesibilidad WCAG 2.1 A/AA (axe-core 4.10) | 6 pantallas | 0 | 6 |
| Teclado y zoom al 200% | 2 | 2 | 0 |

Las pruebas automáticas propias del proyecto siguen pasando: 20 de 20 en `npm test` y la prueba de entrega completa.

Dos casos marcados como fallo en la API se reclasificaron después de la revisión: el nombre que empieza con `=` sí queda neutralizado al exportar el CSV (`csvCell` antepone un apóstrofo), y el nombre con `<script>` se muestra como texto en pantalla, sin ejecutarse.

## Hallazgos por severidad

### Críticos

| ID | Hallazgo | Evidencia | Dónde corregir |
|---|---|---|---|
| C1 | **Cuentas de prueba con contraseñas públicas.** Se crean al iniciar y la pantalla de login las muestra en botones. Si el sistema se publica así, cualquiera entra como administrador. | `README.md`, login, `server/database.mjs` | Crear el admin desde una variable de entorno, quitar los botones del login fuera del modo demo y obligar a cambiar la contraseña la primera vez. |
| C2 | **Editar un producto reescribe el historial.** Al cambiar el modelo o la talla de un producto ya vendido, las constancias antiguas y los reportes muestran los datos nuevos. Prueba: la constancia pasó de "talla 40" a "MODELO CAMBIADO talla 99". | `saleDetail` y reportes hacen JOIN con `products` | Guardar en `sale_items` (y en `purchase_items`) una copia de SKU, marca, modelo, talla y color al momento de la operación. Requiere una migración. |
| C3 | **No se puede anular una venta ni una compra.** Un error al vender solo se corrige a mano (ajuste de inventario más egreso de caja), y una compra mal registrada queda pendiente para siempre. | `POST /api/sales/:id/cancel` y `/api/purchases/:id/cancel` responden 404 | Agregar la anulación con motivo obligatorio, solo para el administrador. Debe revertir stock y caja y dejar el registro marcado, sin borrarlo. |

### Altos

| ID | Hallazgo | Evidencia | Dónde corregir |
|---|---|---|---|
| A1 | **El costo se reemplaza en vez de promediarse.** Si hay 10 pares a S/ 100 y se recibe 1 par a S/ 10, el costo queda en S/ 10 en lugar de unos S/ 91.82. El margen bruto de los reportes sale inflado. | `receivePurchase` | Usar costo promedio ponderado: `(stock × costo + cant × costo_nuevo) / (stock + cant)`. |
| A2 | **Variantes duplicadas.** Se acepta la misma marca, modelo, talla y color con otro SKU, y el stock queda partido en dos registros. | Se crearon `DUPA-1` y `DUPA-2` idénticos | Índice único sobre `(brand, model, size, color)` sin distinguir mayúsculas, con migración. |
| A3 | **El contraste incumple WCAG AA en todas las pantallas:** 5 elementos en el login, 78 en el resumen, 69 en ventas, 114 en inventario, 54 en caja y 50 en reportes. Contradice la medida de contraste 4.5:1 prometida en la semana 7. | axe-core, regla `color-contrast` | Oscurecer `--muted` (#869087) y los textos grises claros hasta llegar a 4.5:1. |
| A4 | **El bloqueo de login puede tumbar a toda la tienda.** El límite de 40 intentos se cuenta por IP. Detrás de un hosting con proxy, todos los usuarios llegan con la misma IP, así que 40 intentos fallidos de cualquiera bloquean a todos durante 15 minutos. Además, 8 intentos fallidos sobre un correo bloquean a su dueño aunque luego use la contraseña correcta. | El dueño legítimo recibió 429 | Leer la IP real desde la cabecera del proxy de confianza (`X-Forwarded-For`), usar retraso progresivo en lugar de bloqueo total y guardar los intentos en la base. |
| A5 | **La caja no tiene control.** Un vendedor puede registrar un ingreso de S/ 9,999,999 sin aprobación, un motivo de una sola letra es válido y cualquier vendedor puede cerrar la caja que abrió otra persona. Tampoco existe el permiso de "vendedor autorizado" que pide el RF11. | `moveCash`, `closeCash` | Agregar un permiso `cash` por usuario, un tope por movimiento, un motivo de al menos 5 caracteres y exigir motivo cuando la diferencia al cerrar no sea cero. |
| A6 | **Los ajustes de inventario no tienen control.** El rol almacén puede sumar 100,000 pares con motivo "x". | `adjustStock` | Tope por ajuste, motivo mínimo y aprobación del administrador sobre cierto umbral. |

### Medios

| ID | Hallazgo | Evidencia |
|---|---|---|
| M1 | La talla acepta cualquier texto: se guardaron "abc", "-5" y "0". | Debería ser numérica, de 15 a 50, con medias tallas. |
| M2 | DNI, RUC y teléfono no tienen formato. Se aceptaron "ABCDEFGH", "123" y "llámame", y dos clientes distintos con el mismo DNI. | DNI: 8 dígitos. RUC: 11 dígitos. Teléfono: 9 dígitos. Debe ser único por documento. |
| M3 | Se acepta un precio menor que el costo sin advertencia, un precio de S/ 9,999,999 y un costo 0. | Advertir cuando se vende a pérdida y poner un tope realista. |
| M4 | Una compra de un producto desactivado después de registrarla suma stock al recibirse. | Validar en `receivePurchase` que el producto siga activo. |
| M5 | Se aceptan contraseñas débiles: "12345678" y 8 espacios. | Exigir letras y números, y rechazar contraseñas que sean solo espacios. |

### Bajos

| ID | Hallazgo |
|---|---|
| B1 | El SKU acepta espacios ("AB CD"), el color acepta emoji ("😀###") y el nombre de un cliente puede ser solo números. |
| B2 | Los reportes no limitan el rango de fechas (se aceptó de 0001 a 9999). Hoy responde rápido, pero crecerá con los datos. Conviene un máximo de un año. |
| B3 | El servidor acepta cualquier `Content-Type` que empiece con `application/json`, incluso `application/json-falso`. |
| B4 | El código del frontend está compactado: `app.js` tiene 47 líneas de más de 300 caracteres y `styles.css` es casi una sola línea. Dificulta el trabajo en equipo y la revisión de cambios. |

## Lo que el sistema resistió (51 casos)

- **Ataques:** inyección SQL, código HTML/JS en campos (escapado en pantalla), fórmulas en CSV, CSRF desde otro origen, recorrido de rutas (`../`), contaminación de prototipo, cookie falsificada y cuerpos de 70 KB.
- **Roles:** vendedor y almacén reciben 403 en todo lo que no les corresponde. El vendedor no recibe costos ni hashes de contraseñas.
- **Ventas:** el servidor ignora un precio falso enviado desde el navegador y cobra el real. Con 15 ventas simultáneas del último par, solo se registra una. Rechaza cantidades 0, negativas o decimales, productos y clientes inexistentes, líneas repetidas y medios de pago inventados. La idempotencia funciona.
- **Caja:** impide abrir dos cajas, registrar un egreso mayor al efectivo y montos negativos.
- **Usuarios:** el administrador no puede quitarse su propio rol y no se permiten correos duplicados.
- **Fechas:** rechaza fechas imposibles (30 de febrero) y rangos invertidos.
- **Interfaz:** el orden de Tab en el login es lógico y al 200% de zoom no hay desborde horizontal.

## Orden sugerido para corregir

1. **C1:** obligatorio antes de publicar en cualquier hosting.
2. **C2 y A2:** cambian el esquema de la base, así que conviene hacerlos juntos en una sola migración.
3. **C3, A5 y A6:** controles de negocio. Cierran el RF11 y dan contenido para el registro de cambios.
4. **A1:** un cambio pequeño con mucho impacto en los reportes.
5. **A3:** sirve como evidencia de accesibilidad para el informe (Ley 29973).
6. **M1 a M5 y luego los bajos.**

Cada corrección debería entrar con su prueba en `tests/erp.test.mjs`, para que el fallo no vuelva a aparecer.

## Cómo repetir estas pruebas

```bash
# terminal 1: servidor con base temporal
DB_PATH=/tmp/ataque.sqlite PORT=3188 node server/server.mjs
# terminal 2
BASE=http://127.0.0.1:3188 node ataque.mjs > resultados.json
```

`ataque.mjs` se entrega junto con este informe. Un caso con `"ok": false` es un hallazgo abierto. Después de corregir, debería pasar a `true`.
