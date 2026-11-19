# Plan de remediación · PASO ERP 1.3.0-final

**Fecha:** 19/11/2026 (hora de Lima) · **Base:** `v1.3.0-final` · **Origen:** defectos DEF-01 a DEF-05 de la ronda 1 de QA (17/11/2026).

> **Estado (19/11/2026):** plan aplicado en la copia temporal y verificado en la ronda 2: los 5 defectos quedaron corregidos. Resultados en [RONDA2.md](RONDA2.md). Los cambios **no** se llevaron al proyecto real. En DEF-04 se aplicó la opción "rechazar la recepción", pendiente de confirmar por el equipo.

## Cómo se trabaja

1. Las soluciones se aplican **solo en una copia temporal** (rama local `remediacion/qa-final`), no en el proyecto publicado.
2. En esa copia se ejecuta la **ronda 2 de QA**: los casos fallidos, los casos relacionados de cada defecto y una regresión general (`npm run check`, `npm test`, `npm run test:entrega` y el flujo CP-37 a CP-72).
3. Si la ronda 2 confirma las soluciones, el equipo decide si se llevan al proyecto real mediante un pull request. Si alguna falla, se ajusta en la copia y se vuelve a probar.

## Resumen

| Defecto | Severidad | Causa | Solución propuesta | Archivo | Riesgo del cambio | Casos a repetir |
| --- | --- | --- | --- | --- | --- | --- |
| DEF-01 | Media | El carrito calcula el total con los precios que cargó al abrirse; el servidor cobra el precio vigente al confirmar y no compara ambos | El navegador envía el total que vio el vendedor. Si no coincide con el del servidor, la venta se rechaza (409) sin registrarse y la pantalla muestra el total nuevo para confirmar de nuevo | `server/domain.mjs` (`createSale`), `public/app.js` (envío de la venta) | Medio: toca la operación de venta | CP-48, CP-37, CP-38, CP-39, CP-42, CP-43 |
| DEF-02 | Media | La protección contra fórmulas del CSV antepone `'` a todo valor que empieza con `-`, incluidos los números negativos | No aplicar la protección a valores que son números válidos (`-20.00`); mantenerla para el texto | `public/app.js` (`csvCell`) | Bajo | CP-73, CP-82, CP-71 |
| DEF-03 | Media | Colores de texto secundario, insignias, encabezados de tabla y menú más claros que el mínimo de 4,5:1 | Oscurecer esos colores hasta alcanzar ≥ 4,5:1 (texto) y ≥ 3:1 (foco), sin cambiar el diseño | `public/styles.css` | Bajo: solo colores | CP-78, CP-77 |
| DEF-04 | Baja | `receivePurchase` no vuelve a comprobar si la variante sigue activa al recibir | Rechazar la recepción (400) con un mensaje que indique la variante desactivada, dentro de la misma transacción | `server/domain.mjs` (`receivePurchase`) | Bajo | CP-36, CP-33, CP-34, CP-35 |
| DEF-05 | Baja | El CSV exporta la marca de tiempo ISO en UTC | Exportar la fecha y hora de Lima (`DD/MM/AAAA HH:mm`) y renombrar la columna a "Fecha (Lima)" | `public/app.js` (`exportReport`) | Bajo | CP-74, CP-71 |

## Detalle

### DEF-01 · Precio que cambia con el carrito abierto

- **Regla de negocio que se mantiene:** el servidor cobra siempre el precio vigente (RF08). No se confía en precios enviados por el navegador (CP-43).
- **Cambio:** el navegador agrega `expected_total` (en céntimos) a la venta. Si el servidor calcula otro total, responde 409 con el total vigente y no registra nada. La interfaz muestra "El precio de uno o más productos cambió. Nuevo total: S/ …", actualiza el carrito y el vendedor confirma otra vez.
- **Compatibilidad:** si una petición no trae `expected_total`, se comporta como hoy. Así siguen pasando las 23 pruebas existentes.
- **Prueba automática nueva:** venta con `expected_total` distinto → 409 y ninguna venta, movimiento de stock ni de caja registrado; venta con el total correcto → 201.

### DEF-02 · Egresos como texto en el CSV de caja

- **Cambio:** en `csvCell`, si el valor coincide con `^-?\d+(\.\d+)?$` se exporta tal cual; el resto mantiene la protección.
- **Verificación:** el egreso sale como `"-20.00"` y un texto como `=SUMA(A1)` sigue saliendo como `"'=SUMA(A1)"` (CP-82).

### DEF-03 · Contraste

- **Colores medidos en la ronda 1** (detalle en `salidas/medicion-contraste.json`): insignias verdes 3,99:1, menú lateral 3,80:1, encabezados de tabla 2,44:1, insignia "Tarjeta" 3,63:1, entre otros.
- **Cambio:** reemplazar cada color por el tono más cercano que cumpla el mínimo sobre su fondo real. La versión de avance (`v1.3.0`, hallazgo A3) ya resolvió este problema oscureciendo 75 colores; se usa como referencia, pero los valores se miden de nuevo porque la hoja de estilos de la versión final es otra.
- **Verificación:** repetir la medición en las mismas 8 pantallas. Meta: 0 textos por debajo de 4,5:1.

### DEF-04 · Recepción de una variante inactiva

- **Decisión de negocio:** se rechaza la recepción. Alternativa, si la tienda lo prefiere: avisar y reactivar la variante.
- **Prueba automática nueva:** compra pendiente → desactivar la variante → recibir → 400, la compra sigue pendiente y el stock no cambia.

### DEF-05 · Fechas del CSV en UTC

- **Cambio:** formatear `created_at` con `timeZone: 'America/Lima'` en los CSV de ventas y de caja.
- **Verificación:** una venta de las 21:51 UTC sale como `17/11/2026 16:51`.

## Fuera de este plan

Las observaciones OBS-01 a OBS-05 no son defectos y no se corrigen aquí. OBS-05 (falta RF13 en `REQUISITOS.md`) se resuelve en la documentación de requisitos.

## Al terminar

- Ronda 2 documentada en `qa-final/RONDA2.md`, con las métricas de las dos rondas.
- `DEFECTOS.md` actualizado: tratamiento aplicado, verificación y estado de cada defecto.
