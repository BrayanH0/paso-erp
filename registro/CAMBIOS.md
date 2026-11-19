# Control de cambios

| ID | Fecha | Solicitado por | Cambio | Motivo | Impacto | Decisión | Aprobado por |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CC-01 | 06/11/2026 | Equipo | Mantener la base 1.2.0 y mejorarla en lugar de reescribir | Ya cumple RF01–RF12 y pasa sus pruebas | Ninguno en alcance; ahorra semanas de desarrollo | Aprobado | Brayan Huamani |
| CC-02 | 06/11/2026 | Equipo | Retirar de las guías las referencias a un sistema externo y a rutas de la PC original | Ese material no está disponible para el resto del equipo | Solo documentación | Aprobado | Brayan Huamani |
| CC-03 | 06/11/2026 | Equipo | Mantener SQLite como base de datos | Suficiente para una sola tienda; cambiar costaría días | Hosting debe tener disco persistente | Aprobado | Equipo |
| CC-04 | 07/11/2026 | Equipo | Reglas de negocio nuevas: precio ≥ costo (costo 0 permitido para muestras y regalos), precio máximo S/ 20,000, costo de producto y costo unitario de compra hasta S/ 20,000 (QA-01), movimiento de caja del vendedor hasta S/ 2,000, apertura de caja hasta S/ 10,000, ajuste de almacén hasta 200 pares, vendedores nuevos sin permiso de caja, reportes de hasta 3 años, anulación solo dentro de la caja abierta | Corregir hallazgos A5, A6, M3, B2 y C3 | Cambia el comportamiento: 4 pruebas originales se ajustaron (ver `docs/PRUEBAS.md`) | Propuesto | Pendiente: Brayan Huamani |
| CC-05 | 07/11/2026 | Equipo | Modo demo y admin por variables de entorno en producción | Hallazgo C1 | Para publicar hay que definir `ADMIN_EMAIL` y `ADMIN_PASSWORD` | Propuesto | Pendiente: Brayan Huamani |
| CC-06 | 07/11/2026 | Revisión con Claude Code | Tipo propio para anulaciones en caja e inventario, y guardar `cancelled` en `purchases.status` (hoy se calcula en el listado y el detalle) | R6 y tercera revisión | Migración que reconstruye `purchases`, `cash_movements` y `stock_movements` | Propuesto | Pendiente: equipo |
| CC-07 | 19/11/2026 | Equipo | Adoptar la versión final de César (15/11/2026) como versión del proyecto, en lugar de la versión de avance 1.3.0 | Es la versión entregada con instalador de Windows; se desarrolló en paralelo desde la base 1.2.0 | Se dejan fuera la anulación de ventas y compras y las pruebas de la versión de avance; el QA se repitió sobre la versión final (`qa-final/`) | Aprobado | Equipo |

Los montos de CC-04 son una propuesta técnica. Conviene confirmarlos con el representante de la tienda antes de publicar; cambiarlos es editar las constantes al inicio de `server/domain.mjs`.

