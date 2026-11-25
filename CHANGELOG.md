# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones según [SemVer](https://semver.org/lang/es/).

## [1.3.1]

Corrección de los defectos de la ronda 1 de QA y preparación para publicar en la web.

### Documentación
- El README presenta la web (Railway) como producto y la ejecución local como entorno de desarrollo y pruebas; la entrega local 1.3.0 (ZIP, instalador, guía rápida) pasa a `docs/historico/` (CC-13).
- `docs/REQUISITOS.md` pasa a RF01 a RF17, iguales a los del informe del curso, y los casos de `qa-final/` se reetiquetan sin cambiar resultados; la cobertura queda en 17 de 17 (CC-14).

### Corregido
- Carrito, inventario, productos, recepción y ajuste dicen "1 par" y "N pares"; el tope de ajuste de inventario muestra el mensaje propio de PASO en lugar del texto del navegador (H-F2).
- DEF-01: si el precio cambia con el carrito abierto, la venta no se registra y se muestra el total nuevo para confirmar de nuevo.
- DEF-02: los egresos se exportan como número en el CSV de caja.
- DEF-03: contraste de textos de al menos 4,5:1.
- DEF-04: no se recibe mercadería de una variante desactivada.
- DEF-05: los CSV exportan la fecha y hora de Lima.

### Seguridad
- DEF-06: las cuentas de prueba solo se muestran en modo demo (`PASO_DEMO`). Activo en una PC local y apagado en Railway; `public/app.js` ya no contiene contraseñas.

### Agregado
- Despliegue en Railway (`docs/DESPLIEGUE_RAILWAY.md`). En Railway el servidor escucha en `0.0.0.0`; en una PC local sigue escuchando solo en `127.0.0.1`.
- 6 pruebas automáticas nuevas (`tests/remediacion.test.mjs`).

### Validaciones de la ronda 3 de QA (H-04 a H-15, CC-10)
- Producto: talla de 15 a 50 con medias tallas; SKU sin espacios; color con letras; no se repite marca, modelo, talla y color con otro SKU; precio igual o mayor que el costo; precio, costo y costo de compra hasta S/ 20 000; stock inicial hasta 2 000.
- Compras: se rechaza una compra cuyo costo unitario supera el precio de venta vigente (también al recibirla).
- Inventario y caja: ajuste hasta 200 pares (almacén) o 2 000 (administrador); fondo de apertura hasta S/ 10 000; movimiento manual hasta S/ 2 000 (vendedor) o S/ 20 000 (administrador); motivo de al menos 5 caracteres.
- Clientes y proveedores: documento opcional pero válido (DNI, RUC o carné) y sin repetirse; teléfono de 7 a 15 dígitos; nombre con letras.
- Usuarios: contraseña de 8 o más con letra y número; nombre con letras.
- Reportes: rango máximo de 3 años.
- Mensajes: un SKU, correo o documento repetido dice qué campo falla; una variante inactiva ya no se informa como "stock insuficiente".
- Pantalla: los campos usan los mismos límites que el servidor (`/api/limits`) y el aviso nombra el campo que falla.
- Limitación conocida: no se aplica la regla de SUNAT de DNI obligatorio en boletas mayores a S/ 700 (PASO emite una constancia interna).
- Pruebas automáticas nuevas: `tests/validaciones.test.mjs`, `tests/validaciones-api.test.mjs`, `tests/validaciones-pantalla.test.mjs`.

### Revisión de código del PR #4 (CC-11)
- Login: con `TRUST_PROXY=true` el bloqueo de intentos usa la IP real del visitante (`X-Real-IP`). `PASO_DEMO` acepta `1` y `true`.
- Compras: el aviso de recepción no muestra el costo a quien no es administrador.
- Venta: el cambio de precio responde con el código `PRICE_CHANGED` y la pantalla ya no busca texto en el error.
- Duplicados de variante y de documento sin distinguir mayúsculas ni tildes.
- Pantalla: patrón de talla de 15 a 50, aviso según el tipo de error y textos de ayuda desde los límites del servidor.
- Documentación en 1.3.1; `docs/DESPLIEGUE_RAILWAY.md` con las variables de la demostración (`DB_PATH`, `COOKIE_SECURE`, `TRUST_PROXY`, `PASO_DEMO`).
- Riesgos aceptados: cuentas de prueba con contraseñas conocidas (proyecto académico), datos de bases anteriores sin migrar, y `X-Real-IP` sin garantía de la documentación de Railway.

### Revisión de código, segunda pasada
- En Railway (`RAILWAY_ENVIRONMENT` definido), `TRUST_PROXY` y `COOKIE_SECURE` quedan activos por defecto; `false` o `0` explícitos los apagan. Fuera de Railway no cambia nada.
- Una cabecera `Origin` mal formada (por ejemplo `null`) responde 403 "Origen no permitido." en lugar de 500.
- Omitidos como menores: `expected_total` opcional, búsqueda de duplicados en JS y tamaño del PR.

### Pruebas
- `npm test`: 29/29. Ronda 2 de QA en `qa-final/RONDA2.md`: 83/83 casos aprobados.
- Ronda 3 de QA (`qa-final/RONDA3.md`): `npm test` 77/77 (48 nuevas); matriz de validaciones 96/96 (antes 50/96); regresión 83/83 casos.

## [1.3.0-final] · 15/11/2026

Versión final del proyecto, entregada por César. Se desarrolló a partir de la base 1.2.0, en paralelo con la versión de avance 1.3.0 de este repositorio, por lo que no incluye sus cambios. Es la versión que se entrega y la que se probó en `qa-final/`.

### Agregado
- Instalador de Windows (`scripts/InstaladorWindows.cs`, `scripts/crear-instalador.ps1`) con comprobación de Node.js, npm y SQLite (`docs/INSTALADOR_WINDOWS.md`).
- Permiso de caja individual por vendedor, asignado por el administrador (RF11).
- La constancia y el historial conservan los datos de la venta aunque luego se editen el cliente, el vendedor o la variante.

### No incluido respecto de la versión de avance 1.3.0
- Anulación de ventas y compras, y las pruebas de regresión de los hallazgos C1–B4 de esa versión.

### Pruebas
- `npm test`: 23/23. QA del 17/11/2026 en `qa-final/`: 83 casos ejecutados, 78 aprobados (93,98 %), 5 defectos abiertos (DEF-01 a DEF-05).

## [1.3.0] · 07/11/2026 (versión de avance)

### Seguridad
- Modo demo: fuera de él no se crean cuentas de prueba y el login no las muestra. En producción el administrador se crea con `ADMIN_EMAIL` y `ADMIN_PASSWORD` (C1).
- `TRUST_PROXY` para contar los intentos de login por la IP real detrás de un proxy (A4, parcial).
- Contraseñas con al menos una letra y un número (M5). `Content-Type` exacto (B3).

### Agregado
- Anulación de ventas (solo admin, dentro de la caja abierta, devuelve stock y efectivo) y de compras pendientes, con motivo obligatorio (C3).
- Permiso "Opera la caja" por usuario, según RF11 (A5).
- Nota obligatoria al cerrar la caja con diferencia (A5).
- Migraciones con `PRAGMA user_version` (4 migraciones). Una base de v1.2.0 se actualiza al abrirla.
- `GET /api/config`, `POST /api/sales/:id/void`, `POST /api/purchases/:id/cancel`.
- `tests/hallazgos.test.mjs`: 13 pruebas de regresión, una por hallazgo.

### Corregido
- Las constancias y reportes ya no cambian al editar un producto vendido (C2).
- Costo promedio ponderado al recibir compras (A1).
- Variantes duplicadas rechazadas (A2).
- Contraste WCAG AA en todas las pantallas (A3, revisado a mano con axe-core).
- Una compra anulada ya no cuenta como pendiente (R1).
- El índice de variantes únicas se reintenta al abrir la base (R2).
- Editar un usuario sin enviar el permiso de caja ya no se lo quita (R3).
- Las contraseñas de prueba salieron de `public/app.js`; llegan desde `/api/config` solo en modo demo (R4). Corrección: en el commit `e6b1f92` fallaban 4 de las 5 pruebas nuevas, no 5; la quinta es de control.
- El detalle de una compra anulada también devuelve `cancelled` (R8).
- Las cuentas de prueba se definen una sola vez, en `DEMO_ACCOUNTS` (R9).
- Aviso en consola al arrancar en modo demo (R10).
- Los scripts de ataque y de entrega toman las cuentas de `DEMO_ACCOUNTS` (R11).
- Topes en caja y ajustes de inventario, motivo mínimo (A5, A6).
- Validación de talla, documento, teléfono, SKU, color, nombre, precio y rango de reportes (M1 a M4, B1, B2).
- Recibir una compra de un producto desactivado se rechaza (M4).
- Una compra con costo unitario mayor a S/ 20,000 se rechaza. Si al recibirla el costo promedio supera el precio, la recepción avisa sin bloquearse; Productos marca "Precio bajo costo" y ese producto se puede desactivar (QA-01).
- Los formularios aplican los mismos límites y formatos que el servidor: maxlength, max y pattern con title, definidos en `FORM_RULES` y comprobados contra el servidor por una prueba (QA-02 a QA-04).
- El mensaje de una talla con formato inválido habla de tallas y no de longitud de texto (QA-05).
- Mensajes de duplicado propios: "Ya existe un producto con el SKU …" y "Ya existe un usuario con el correo …" (QA-06).
- Reportes indica que el inventario se valoriza al costo promedio (QA-07).
- Se puede editar un administrador inactivo sin que lo bloquee la regla del último administrador (A5-b).
- Las tablas y el carrito de venta con desplazamiento se recorren con el teclado y tienen nombre accesible (QA-08, WCAG 2.1 AA).
### Cambiado
- `docs/REQUISITOS.md` describe el permiso de caja del vendedor (DOC-1). `registro/CAMBIOS.md`: CC-06 dentro de la tabla y CC-04 con el tope de costo (DOC-2, DOC-3).
- Código de `public/`, `server/`, `tests/` y `scripts/` formateado con Prettier 3.3.3. `styles.css` pasa de 8 a unas 2,400 líneas legibles. En `app.js` quedan 42 líneas de más de 200 caracteres porque son plantillas HTML dentro de texto (hallazgo B4, parcial).
- Guías sin referencias a un sistema externo ni a rutas de la PC original (CC-02).
- `docs/CONTEXTO.md` documenta el origen del proyecto y la continuación independiente.
- `AGENTS.md` incorpora el método de trabajo con commits, pruebas y registros.

### Agregado (organización)
- Pipeline de GitHub Actions: sintaxis, pruebas y prueba de entrega en cada push y pull request.
- Plantilla de pull request con la Definition of Done.
- Configuración de Prettier (`.prettierrc.json`).
- Carpeta `registro/` con sprints, incidencias, cambios, casos de prueba y uso de IA.
- `docs/PRUEBAS_DESTRUCTIVAS.md` y `scripts/ataque.mjs` (84 casos de ataque a la API).

## [1.2.0-base] · 30/10/2026
Versión recibida en ZIP, sin modificaciones. Historial previo en `docs/AVANCE.md`.
