# Hallazgos del recorrido end-to-end · versión 1.3.1 (25/11/2026)

Tipos: **SIS** = posible falla o mejora del sistema (va al plan) · **SCR** = problema del script de prueba (no del sistema) · **OBS** = observación sin defecto confirmado.

| ID | Tipo | Caso | Qué pasó | Evidencia comprobada | Estado |
| --- | --- | --- | --- | --- | --- |
| H-01 | SCR | CP-10 | El script p1 iniciaba sesión como almacén y luego esperaba el formulario de login, que ya no aparece con sesión abierta. | Log p1: espera `#login-form`; el sistema muestra el panel, que es lo correcto. Se quitó la línea en la copia y CP-10/CP-11 pasaron. | Resuelto en la copia del script |
| H-02 | SCR | CP-48 | El script p4 esperaba la constancia directamente (comportamiento anterior a DEF-01). | Ahora el sistema avisa y no registra; CP-48 aprobado con el script de la ronda 2 sobre 1.3.1. | Sin acción sobre el sistema |
| H-03 | SCR | CP-71, CP-74 | Los scripts p6/p6b convertían la fecha del CSV suponiendo UTC (ISO); ahora es "DD/MM/AAAA HH:mm" (DEF-05). | CSV real: `"25/11/2026 10:27"`. CP-71 y CP-74 aprobados con el script de la ronda 2. | Sin acción sobre el sistema |
| H-04 | OBS | CP-07, CP-19 | Un correo o SKU repetido responde el mismo mensaje genérico: "Ya existe un registro con ese SKU o correo". | Mensajes reales en CP-07 y CP-19. El rechazo funciona; el texto no dice cuál campo está repetido. | Para el plan (mejora de mensaje) |
| H-05 | OBS | CP-45 | Vender una variante inactiva por API responde "Stock insuficiente… Disponible: 0", aunque la causa es que está inactiva. | Mensaje real en CP-45. La venta se rechaza correctamente; el mensaje es engañoso. | Para el plan (mejora de mensaje) |
| H-06 | SIS | Producto · Talla | Acepta "abc", "-5" y "0". | HTTP 201 en los tres (matriz de validaciones). En la versión de avance era M1 (corregido allí, no en la final). | Para el plan |
| H-07 | SIS | Producto · SKU y Color | SKU con espacios ("NK AF 1"); color solo con números ("123") o con emoji. | HTTP 201. Era B1 en la versión de avance. | Para el plan |
| H-08 | SIS | Producto · Variante | Se puede crear la misma marca, modelo, talla y color con otro SKU: el stock de un mismo par queda partido en dos registros. | HTTP 201. Era A2 en la versión de avance. | Para el plan |
| H-09 | SIS | Producto · Precio y costo | Precio menor que el costo (costo 100, precio 50) y precio o costo de compra de S/ 9 999 999. | HTTP 201. Eran M3 y CC-04 (propuesta de topes) en la versión de avance. Requiere decisión de negocio. | Para el plan |
| H-10 | SIS | Ajuste de inventario | Almacén puede sumar 100 000 pares en un ajuste; el motivo acepta una sola letra ("x"). | HTTP 201. Era A6 en la versión de avance. | Para el plan |
| H-11 | SIS | Clientes y proveedores | Documento sin formato (letras, DNI de 5 dígitos, RUC de 5), documento repetido, teléfono con letras o de 3 dígitos, nombre solo con números. | HTTP 201. Era M2 en la versión de avance. | Para el plan |
| H-12 | SIS | Usuarios · Contraseña | Acepta "12345678" y una contraseña de 8 espacios; nombre solo con números. | HTTP 201. Era M5 en la versión de avance. En la web pública es un riesgo de seguridad. | Para el plan |
| H-13 | SIS | Caja · Movimientos | Ingreso de S/ 9 999 999; motivo de una letra. | HTTP 201. Era A5 en la versión de avance. | Para el plan |
| H-14 | SIS | Reportes · Rango | Acepta un rango de 50 años (2000–2050). | HTTP 200. Era B2 en la versión de avance. Impacto bajo (rendimiento). | Para el plan |
| H-15 | OBS | Producto · Modelo; Proveedor · Contacto | La pantalla deja escribir 120 caracteres y el servidor acepta 100: el error aparece recién al guardar. | El servidor rechaza 101 caracteres con mensaje claro. Era QA-02 en la versión de avance. | Para el plan (mejora) |
| H-16 | — | Fechas de operaciones | No hay campos de fecha en ventas, compras, caja ni ajustes; enviar `created_at` de 2020 por la API se ignora y se guarda la fecha actual. Los únicos campos de fecha son los filtros de Reportes, que validan fecha real y desde ≤ hasta. | Venta y compra guardadas con 2026-11-25 aunque se envió 2020-01-01. | Correcto, sin acción |

## Resumen del recorrido

- Regresión completa sobre 1.3.1: CP-01 a CP-83 aprobados (80 con los scripts de la ronda 1 y 3 con los de la ronda 2), con los perfiles administrador, vendedor con y sin permiso de caja, y almacén.
- Matriz de validaciones: 61 comprobaciones contra el servidor; 36 correctas y 25 a revisar (H-06 a H-14).
- Ninguna funcionalidad se perdió con la remediación. Los hallazgos H-06 a H-15 ya existían en la versión final de César (no los introdujo la remediación): son validaciones que la versión de avance corrigió el 07/11 y que la versión final no incluye (CC-07).
