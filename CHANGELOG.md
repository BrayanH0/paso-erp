# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones según [SemVer](https://semver.org/lang/es/).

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
