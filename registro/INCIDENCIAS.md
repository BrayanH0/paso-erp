# Incidencias

Origen de los hallazgos IDs C*, A*, M* y B*: `docs/PRUEBAS_DESTRUCTIVAS.md` (05/11/2026).

| ID | Fecha detección | Severidad | Síntoma | Causa | Solución | Prueba que lo cubre | Estado | Fecha cierre |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C1 | 05/11/2026 | Crítica | Las cuentas de prueba y sus contraseñas se crean siempre y el login las muestra. | La siembra de demostración corre en cualquier entorno. | Modo demo (`PASO_DEMO`/`NODE_ENV`). En producción solo se crea el admin de `ADMIN_EMAIL`/`ADMIN_PASSWORD`; el login oculta las cuentas fuera del modo demo. No se implementó el cambio obligatorio de contraseña en el primer ingreso. | `hallazgos.test.mjs` C1 | Cerrada (cambio de clave al primer ingreso pendiente) | 07/11/2026 |
| C2 | 05/11/2026 | Crítica | Editar un producto vendido cambia las constancias y reportes antiguos. | Detalle y reportes leían marca, modelo y talla desde `products`. | Copia de SKU, marca, modelo, talla y color en `sale_items` y `purchase_items` (migración 1) y lecturas con esa copia. | C2 | Cerrada | 07/11/2026 |
| C3 | 05/11/2026 | Crítica | No existe anulación de ventas ni de compras. | Función no implementada. | `POST /api/sales/:id/void` y `/api/purchases/:id/cancel`: solo admin, motivo obligatorio, devuelve stock y efectivo, registra en `sale_voids`/`purchase_cancellations` sin borrar. Solo se anulan ventas de la caja abierta. | C3 venta, C3 compra | Cerrada | 07/11/2026 |
| A1 | 05/11/2026 | Alta | Al recibir una compra el costo se reemplaza. | `receivePurchase` asignaba el último costo. | Costo promedio ponderado. | A1 | Cerrada | 07/11/2026 |
| A2 | 05/11/2026 | Alta | Se acepta la misma variante con otro SKU. | Sin restricción de unicidad. | Validación en `saveProduct` (409) e índice único `unique_variant` (migración 4, solo si la base no tiene duplicados). | A2 | Cerrada | 07/11/2026 |
| A3 | 05/11/2026 | Alta | Contraste bajo WCAG AA en todas las pantallas. | Grises demasiado claros. | Se oscurecieron 75 colores de texto. axe-core 4.10.2: 0 elementos con problemas en login y 11 vistas. | Auditoría axe (manual, ver CASOS_PRUEBA) | Cerrada | 07/11/2026 |
| A4 | 05/11/2026 | Alta | Detrás de un proxy, el bloqueo de login afecta a toda la tienda. | Se usaba la IP del socket, que es la del proxy. | `TRUST_PROXY=true` lee la IP real de `X-Forwarded-For`. Queda pendiente: desde la misma IP, 8 fallos sobre un correo bloquean a su dueño 15 minutos, y los intentos viven en memoria. | A4 | Parcial | — |
| A5 | 05/11/2026 | Alta | Caja sin control: montos ilimitados, motivo de 1 letra, cierre por cualquiera, sin permiso de caja. | Reglas no implementadas. | Permiso `can_cash` por usuario (RF11), tope por movimiento (vendedor S/ 2,000), motivo mínimo, apertura máxima S/ 10,000, cierre solo por quien abrió o admin, nota obligatoria si hay diferencia. | A5 | Cerrada | 07/11/2026 |
| A6 | 05/11/2026 | Alta | Almacén puede ajustar 100,000 pares con motivo "x". | Sin topes. | Tope por ajuste (almacén 200 pares) y motivo mínimo. No se implementó la aprobación del administrador sobre el tope. | A6 | Cerrada (aprobación pendiente) | 07/11/2026 |
| M1 | 05/11/2026 | Media | La talla acepta "abc", "-5" y "0". | Validación de texto libre. | Talla de 15 a 50 con medias tallas. | M1/M3/M4/B1 | Cerrada | 07/11/2026 |
| M2 | 05/11/2026 | Media | DNI, RUC y teléfono sin formato; documento repetido. | Sin validación. | DNI 8 dígitos, RUC 11 (10/15/17/20), CE, teléfono 7 a 15 dígitos; documento único (409). | M2 | Cerrada | 07/11/2026 |
| M3 | 05/11/2026 | Media | Precio menor al costo y precio de S/ 9,999,999. | Sin reglas. | Precio ≥ costo y tope S/ 20,000 (CC-04). Costo 0 permitido. | M1/M3/M4/B1 | Cerrada | 07/11/2026 |
| M4 | 05/11/2026 | Media | Recibir compra de un producto desactivado suma stock. | Sin validación. | `receivePurchase` rechaza productos inactivos. | M1/M3/M4/B1 | Cerrada | 07/11/2026 |
| M5 | 05/11/2026 | Media | Contraseñas "12345678" y de solo espacios. | Solo se validaba la longitud. | 8 a 128 caracteres con al menos una letra y un número. | M5 | Cerrada | 07/11/2026 |
| B1 | 05/11/2026 | Baja | SKU con espacios, color con emoji, nombre solo números. | Sin formato. | Validadores de SKU, color y nombre. | M1/M3/M4/B1 | Cerrada | 07/11/2026 |
| B2 | 05/11/2026 | Baja | Reportes sin límite de rango. | Sin validación. | Rango máximo de 3 años (1,096 días). | B2/B3 | Cerrada | 07/11/2026 |
| B3 | 05/11/2026 | Baja | Acepta `application/json-falso`. | Expresión regular por prefijo. | Expresión exacta `application/json` con parámetros opcionales. | B2/B3 | Cerrada | 07/11/2026 |
| B4 | 05/11/2026 | Baja | Frontend compactado, difícil de revisar. | Código minificado. | Prettier 3.3.3. Quedan 10 líneas largas en `app.js` por plantillas HTML. | `npm run check` | Parcial | — |
| I-01 | 07/11/2026 | Baja | `scripts/ataque.mjs` se detenía con TypeError al crear productos. | Su ayudante creaba siempre la misma variante y el sistema ahora rechaza duplicados (A2). | El ayudante genera un modelo único por producto. No es una falla del sistema. | Ataque: 84 casos | Cerrada | 07/11/2026 |

Notas:

- "Cerrada" significa que existe una prueba automática que falla en la base `v1.2.0-base` y pasa en la versión actual. Se comprobó ejecutando las 13 pruebas de `tests/hallazgos.test.mjs` sobre una copia de la base: fallaron las 13.
- Lo que la tabla marca como pendiente queda como trabajo del Sprint 2.
