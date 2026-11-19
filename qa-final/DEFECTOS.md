# Registro de defectos · PASO ERP 1.3.0

> **Ronda 2 (19/11/2026):** los defectos se corrigieron y se volvieron a probar en una copia temporal, todavía no en el proyecto real. Ver [RONDA2.md](RONDA2.md). Este archivo conserva el resultado de la ronda 1 tal como se obtuvo.

**Fecha de detección:** 17/11/2026 (hora de Lima) · **Detectado por:** QA del proyecto · **Versión:** 1.3.0 (15/11/2026)

Según los límites de esta revisión, QA registra los defectos y no los corrige. Todos quedan **abiertos** y asignados al desarrollador responsable. Cuando se corrija cada uno, hay que volver a ejecutar el caso indicado en "Nueva prueba" y las pruebas de integración (`npm test` y CP-37 a CP-72).

## Criterio de severidad

| Severidad | Criterio (tarea de la semana 11) |
| --- | --- |
| Crítica | Impide una operación esencial (vender, cobrar, recibir, controlar acceso) o provoca pérdida de información. |
| Alta | Produce un resultado incorrecto en una operación esencial y no hay alternativa dentro del sistema. |
| Media | Produce un resultado incorrecto o una barrera con impacto acotado, o hay una alternativa. |
| Baja | Inconsistencia menor que no altera importes, stock ni accesos. |

## Resumen

| ID | Severidad | Módulo | Síntoma | Caso | Estado |
| --- | --- | --- | --- | --- | --- |
| DEF-01 | Media | Ventas (RF08) | El precio que cambia con el carrito abierto se cobra sin aviso. | CP-48 | Abierto |
| DEF-02 | Media | Reportes (RF12) | En el CSV de caja, los egresos se exportan como texto (`'-20.00`). | CP-73 | Abierto |
| DEF-03 | Media | Interfaz (accesibilidad) | 501 de 1 220 textos medidos no alcanzan el contraste 4,5:1. | CP-78 | Abierto |
| DEF-04 | Baja | Compras (RF07) | Se recibe mercadería para una variante inactiva. | CP-36 | Abierto |
| DEF-05 | Baja | Reportes (RF12) | Las fechas de los CSV están en UTC, no en hora de Lima. | CP-74 | Abierto |

**Defectos críticos o altos: 0.** Ningún defecto impide vender, cobrar, recibir mercadería ni controlar el acceso, y ninguno provoca pérdida de datos.

---

## DEF-01 · El precio que cambia con el carrito abierto se cobra sin aviso

| Campo | Detalle |
| --- | --- |
| Fecha | 17/11/2026 |
| Severidad | Media. Solo ocurre si alguien edita el precio mientras otro usuario tiene el carrito abierto, y la constancia muestra el importe real de inmediato. Si el equipo considera que el descuadre de caja descrito en "Impacto" afecta una operación esencial, puede subirla a Alta; las métricas no cambian, porque no llega a Crítica. |
| Módulo | Ventas, punto de venta (RF08) |
| Caso | CP-48 (repetido el 17/11/2026 a las 17:17; ver "Historial") |
| Síntoma | El carrito calcula el total con los precios que cargó al abrir la pantalla. El servidor calcula la venta con el precio vigente al confirmar, como exige RF08. Si el precio cambia en ese intervalo, el vendedor ve y confirma "Total a cobrar S/ 449.00", pero la venta se registra por **S/ 489.00**, sin ningún aviso. La diferencia recién aparece en la constancia, con la venta ya registrada. |
| Pasos para reproducir | 1. Base temporal nueva, caja del día abierta. 2. Vendedor: Ventas → Nueva venta, agregar Nike Dunk Low 39 (S/ 449.00) y elegir **Efectivo**. 3. Administrador, en otro navegador: Productos → editar Dunk Low → precio 489.00 → Guardar. 4. Vendedor, sin tocar el carrito: Confirmar venta. 5. Administrador: revisar Caja. |
| Datos de entrada | Nike Dunk Low 39 ×1 · Cliente general · Efectivo (el mismo medio en todo el flujo) · precio nuevo S/ 489.00 |
| Resultado esperado | Antes de registrar, el sistema avisa que el precio cambió y muestra el nuevo total, o rechaza la venta para que el vendedor revise. |
| Resultado obtenido | El carrito mostraba Efectivo y S/ 449.00 antes y después del cambio de precio. Al confirmar no hubo aviso. Se registró la venta V-0033 de la base nueva, en efectivo, por S/ 489.00. El efectivo esperado de caja pasó de S/ 988.00 a S/ 1 477.00 (+S/ 489.00). |
| Impacto | Se registra un importe distinto del que el vendedor vio en pantalla. En efectivo, la caja espera S/ 489.00. Si el vendedor cobró los S/ 449.00 que mostraba el carrito, el cierre tendrá un faltante de S/ 40.00 que no se debe a un error del cajero. Esto último es una consecuencia deducida: en la prueba no se cerró la caja. |
| Captura | Ejecución 2, mismo flujo: [paso0 caja antes](evidencias/2026-11-17_CP-48_paso0-caja-antes-de-la-venta.png), [paso1 carrito Efectivo S/ 449](evidencias/2026-11-17_CP-48_paso1-carrito-efectivo-449.png), [paso2 cambio de precio](evidencias/2026-11-17_CP-48_paso2-administrador-cambia-precio-489.png), [paso2 precio guardado](evidencias/2026-11-17_CP-48_paso2-producto-guardado-489.png), [paso3 carrito sin cambios](evidencias/2026-11-17_CP-48_paso3-carrito-sin-cambios-antes-de-confirmar.png), [paso4 constancia S/ 489](evidencias/2026-11-17_CP-48_paso4-constancia-final.png), [paso5 caja después](evidencias/2026-11-17_CP-48_paso5-caja-despues-de-la-venta.png) |
| Historial | **Ejecución 1** (17/11/2026, 16:50). El script tomó la captura del carrito con el medio por defecto (Efectivo). Después, sin dejarlo registrado, cambió el medio de pago a Tarjeta antes de confirmar. Las dos capturas eran de la misma venta (V-0038, tarjeta, S/ 489.00), pero no coincidían en el medio de pago y el cambio de precio no tenía captura. Se conservan como [carrito…_ejecucion1](evidencias/2026-11-17_CP-48_carrito-muestra-precio-anterior_ejecucion1.png) y [constancia…_ejecucion1](evidencias/2026-11-17_CP-48_constancia-cobra-precio-nuevo_ejecucion1.png). **Ejecución 2** (17/11/2026, 17:17). Se hizo con un solo medio de pago y el defecto se reprodujo. |
| Tratamiento propuesto | Enviar con la venta el total que vio el vendedor. Si no coincide con el del servidor, responder 409 con el nuevo total para que la interfaz lo muestre y pida confirmar. |
| Nueva prueba | CP-48, CP-37, CP-42, CP-43 |
| Estado | Abierto |

## DEF-02 · En el CSV de caja, los egresos se exportan como texto

| Campo | Detalle |
| --- | --- |
| Fecha | 17/11/2026 |
| Severidad | Media |
| Módulo | Reportes, exportación "Movimientos de caja" (RF12) |
| Caso | CP-73 |
| Síntoma | La protección contra fórmulas del CSV antepone un apóstrofo a todo valor que empieza por `-`. Por eso el egreso sale como `"'-20.00"`, mientras ingresos y ventas salen como números (`"249.00"`). En una hoja de cálculo, el egreso queda como texto y no se resta al sumar la columna. |
| Pasos para reproducir | 1. Registrar un egreso de caja. 2. Reportes → período que lo incluya → Movimientos de caja → Exportar vista. 3. Abrir el CSV. |
| Resultado esperado | `"-20.00"`, numérico. |
| Resultado obtenido | `"2026-11-17T21:51:22.863Z";"7";"Egreso";"Movilidad de mercadería";"'-20.00";"Lucía Torres"` |
| Impacto | Un cuadre de caja hecho con el CSV sobrestima el efectivo en la suma de los egresos. |
| Captura | [csv-caja-egreso-como-texto](evidencias/2026-11-17_CP-73_csv-caja-egreso-como-texto.png). Archivo: [salidas/csv/paso-caja-2026-11-17-2026-11-17.csv](salidas/csv/paso-caja-2026-11-17-2026-11-17.csv) |
| Tratamiento propuesto | En `csvCell` (public/app.js), no neutralizar los valores que son números válidos (por ejemplo, `/^-?\d+(\.\d+)?$/`). Mantener la protección para el texto (CP-82). |
| Nueva prueba | CP-73, CP-82, CP-71 |
| Estado | Abierto |

## DEF-03 · Contraste de texto por debajo de 4,5:1

| Campo | Detalle |
| --- | --- |
| Fecha | 17/11/2026 |
| Severidad | Media. Incumple una medida de accesibilidad comprometida en la semana 7. |
| Módulo | Interfaz: estilos generales (public/styles.css) |
| Caso | CP-78 (y CP-77 para el foco) |
| Síntoma | Se midieron 1 220 textos visibles en 8 pantallas y **501 (41 %)** no alcanzan el mínimo. Las combinaciones más frecuentes: <br>• Insignias verdes ("Caja abierta", "Efectivo", "Tu tienda, bajo control"): rgb(91,129,88) sobre rgb(238,245,233) = **3,99:1** (69 textos). <br>• Enlaces no activos del menú lateral ("Productos", "Inventario", "Ventas"…): rgb(123,134,122) sobre blanco = **3,80:1** (63). <br>• Encabezados de tabla ("Producto", "SKU", "Talla / color"): rgb(157,166,143) sobre rgb(250,251,248) = **2,44:1** (35). <br>• Insignia "Tarjeta": **3,63:1** (33). Insignias "Transferencia", "Vendedor", "Almacén": **2,91:1** (24). <br>• Pie de página: **2,19:1** (21). Títulos de sección del menú ("Tu espacio de trabajo", "Administración"): **2,38:1** (14). <br>Además, el contorno de foco (3 px, rgb(139,184,140)) se ve, pero tiene **2,25:1** sobre blanco, por debajo del 3:1 que WCAG 1.4.11 pide para indicadores no textuales. |
| Pasos para reproducir | 1. Abrir cualquier pantalla con la sesión iniciada. 2. Medir el color del texto frente a su fondo con un verificador de contraste (fórmula WCAG 2.x). |
| Resultado esperado | Contraste ≥ 4,5:1 en texto normal y ≥ 3:1 en texto grande e indicadores de foco. |
| Resultado obtenido | 501 textos por debajo del mínimo. Detalle completo en [salidas/medicion-contraste.json](salidas/medicion-contraste.json). |
| Captura | [tabla-de-contraste](evidencias/2026-11-17_CP-78_tabla-de-contraste.png), [textos-con-bajo-contraste-resaltados](evidencias/2026-11-17_CP-78_textos-con-bajo-contraste-resaltados.png), [teclado-foco-visible-menu](evidencias/2026-11-17_CP-77_teclado-foco-visible-menu.png) |
| Tratamiento propuesto | Oscurecer las variables de color de texto secundario, encabezados de tabla, insignias y contorno de foco hasta alcanzar los mínimos. Repetir la medición. |
| Nueva prueba | CP-78, CP-77 |
| Estado | Abierto |

## DEF-04 · Se recibe mercadería para una variante inactiva

| Campo | Detalle |
| --- | --- |
| Fecha | 17/11/2026 |
| Severidad | Baja |
| Módulo | Compras, recepción (RF07) |
| Caso | CP-36 |
| Síntoma | El alta de compras rechaza variantes inactivas (CP-32), pero la recepción no vuelve a comprobarlo. Si la variante se desactiva entre la compra y la recepción, se suman los pares a una variante que no se puede vender ni ajustar. |
| Pasos para reproducir | 1. Registrar una compra de 4 pares de una variante activa. 2. Desactivar la variante. 3. Recibir la compra. |
| Resultado esperado | La recepción se rechaza o advierte que la variante está inactiva. |
| Resultado obtenido | HTTP 201. La variante inactiva queda con 5 pares; el movimiento y el kardex quedan registrados. |
| Impacto | Stock "atrapado" en una variante inactiva. No se pierden datos: el movimiento existe y el stock coincide con el kardex (CP-65). |
| Captura | [recepcion-de-variante-inactiva](evidencias/2026-11-17_CP-36_recepcion-de-variante-inactiva.png) |
| Tratamiento propuesto | En `receivePurchase`, comprobar `active` de cada línea dentro de la transacción y responder 400 con un mensaje claro. Otra opción, si el negocio lo prefiere: avisar y reactivar la variante. |
| Nueva prueba | CP-36, CP-33, CP-34 |
| Estado | Abierto |

## DEF-05 · Las fechas de los CSV están en UTC

| Campo | Detalle |
| --- | --- |
| Fecha | 17/11/2026 |
| Severidad | Baja |
| Módulo | Reportes, exportación de ventas y de caja (RF12) |
| Caso | CP-74 |
| Síntoma | La columna se titula "Fecha UTC" y contiene marcas ISO en UTC (`2026-11-17T21:51:32.201Z`). Las pantallas, el filtro del reporte y AGENTS.md ("fechas de negocio en America/Lima") usan hora de Lima. Una venta entre las 19:00 y las 23:59 de Lima aparece en el CSV con la fecha del día siguiente. |
| Pasos para reproducir | 1. Reportes → Exportar ventas. 2. Revisar la segunda columna. |
| Resultado esperado | Fecha y hora de Lima, por ejemplo `17/11/2026 16:51`. |
| Resultado obtenido | `2026-11-17T21:51:32.201Z`, que en Lima corresponde a 17/11/2026 16:51. |
| Impacto | Confusión al filtrar o agrupar por día en una hoja de cálculo. El encabezado sí indica UTC. |
| Captura | [csv-fechas-en-utc](evidencias/2026-11-17_CP-74_csv-fechas-en-utc.png) |
| Tratamiento propuesto | Formatear la fecha con `timeZone: 'America/Lima'` al exportar y renombrar la columna a "Fecha (Lima)". |
| Nueva prueba | CP-74, CP-71 |
| Estado | Abierto |

---

## Observaciones (no se cuentan como defectos)

| ID | Observación | Evidencia |
| --- | --- | --- |
| OBS-01 | Más vendidos agrupa por la variante actual: la venta V-0034, registrada como "Samba OG", aparece como "Samba OG Edición 2027" después de renombrar la variante. La constancia conserva el nombre original (CP-47). RF12 no define qué nombre debe usarse. | [reporte-muestra-nombre-actual](evidencias/2026-11-17_OBS-01_reporte-muestra-nombre-actual.png) |
| OBS-02 | Al vender por API una variante inactiva, el mensaje dice "Stock insuficiente… Disponible: 0" aunque la variante tiene 2 pares. En la interfaz no se presenta, porque la variante no aparece en el punto de venta. | CP-45 |
| OBS-03 | El correo de usuario duplicado responde "Ya existe un registro con ese SKU o correo"; en el formulario de usuarios no hay SKU. | CP-07 |
| OBS-04 | Al abrir "Nueva venta", el foco queda en "Cerrar ventana" y hace falta un Tab para llegar al buscador. Es un paso adicional, no una barrera. | CP-77 |
| OBS-05 | `REQUISITOS.md` no tiene una fila ni un criterio de aceptación para el módulo Clientes (RF13). Para estas pruebas se usó el comportamiento de `FUNCIONALIDADES.md`. | CHECKLIST, ítem 2 |
