# Calidad y pruebas · material para el informe final

**Para quién:** el compañero que consolida el informe final de PASO ERP.
**Qué es:** el contenido de la sección **XVII. Gestión de calidad y pruebas** listo para pasar al informe, las capturas para **22.3** y la lista de lo que hay que **corregir en el informe** para que coincida con el proyecto real.
**Versión del sistema:** PASO ERP **1.3.1** (versión final de César con las correcciones de QA). **Responsable de QA:** Huamaní Ostos.
**Detalle completo:** carpeta `qa-final/` de este repositorio (85 casos, capturas, registros y scripts).

> Las capturas se nombran sin fecha. Algunas muestran la fecha dentro de la pantalla porque el sistema la imprime (constancias, caja, CSV); se marcan con ⚠ en las tablas de figuras.

---

## Parte A · Sección XVII. Gestión de calidad y pruebas

### A.1 Criterios de calidad

La calidad de PASO ERP se controló con las metas del plan de calidad (tarea de la semana 7) y los indicadores de la semana 11. Un incremento se acepta cuando todos sus requisitos fueron probados, se cumplen las metas y no quedan defectos críticos abiertos.

| Criterio | Meta | Cómo se mide |
| --- | --- | --- |
| Casos de prueba aprobados | ≥ 95 % | Casos aprobados / casos ejecutados |
| Casos críticos aprobados (ventas, stock, caja, permisos) | 100 % | Casos críticos aprobados / casos críticos ejecutados |
| Defectos críticos abiertos | 0 | Defectos de severidad crítica sin cerrar |
| Cobertura de requisitos | 100 % | Requisitos RF01–RF17 con al menos un caso ejecutado |
| Contraste de textos (accesibilidad) | ≥ 4,5:1 | Medición automática en 8 pantallas |
| Pruebas automáticas | 100 % aprobadas | `npm test` y `npm run test:entrega` en cada cambio (GitHub Actions) |

Severidad de los defectos: **crítica** (impide vender, cobrar, recibir o controlar el acceso, o pierde datos), **alta** (resultado incorrecto en una operación esencial sin alternativa), **media** (resultado incorrecto con impacto acotado o con alternativa) y **baja** (inconsistencia que no altera importes, stock ni accesos).

### A.2 Proceso aplicado

1. **Ronda 1:** se definieron 85 casos a partir de RF01–RF17, los criterios CA01–CA27 y los requisitos no funcionales. Se ejecutaron 83 en el navegador y contra la API; 2 no se pudieron ejecutar (impresión en papel y lector de pantalla).
2. **Registro de defectos:** 5 defectos (3 medios y 2 bajos), ninguno crítico ni alto.
3. **Corrección:** plan de remediación y corrección de los 5 defectos, cada uno con su prueba automática o caso de regresión.
4. **Ronda 2:** se repitieron los casos fallidos y sus casos relacionados, y la regresión automática completa.
5. **Preparación para la web:** al revisar el inicio de sesión para publicarlo en Railway se encontró y corrigió DEF-06 (seguridad).

### A.3 Casos de prueba representativos

Selección de 17 de los 85 casos (más DEF-06): al menos uno por módulo, los críticos y todos los que fallaron en la ronda 1. Columna "Criterio": código del apartado 9.6 (CA) o 9.3 (RNF) del informe.

| Código | Criterio | Caso | Entrada | Resultado esperado | Resultado obtenido | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| CP-01 | CA01 | Inicio de sesión válido | Cuenta de administrador con contraseña correcta | Ingresa al Resumen general y la cabecera muestra el nombre y rol del administrador. | Ingresa al Resumen general; cabecera muestra "César AdministradorAdministrador". | Aprobado |
| CP-12 | RNF01 | Vendedor: acciones de administración bloqueadas en servidor | 7 peticiones del vendedor a funciones de administración (reportes, productos, ajustes, proveedores, compras, usuarios, recepción) | Todas responden HTTP 403. | GET /api/reports → 403; POST /api/products → 403; POST /api/inventory/adjustments → 403; POST /api/suppliers → 403; POST /api/purchases → 403; POST /api/users → 403; POST /api/purchases/1/receive → 403 | Aprobado |
| CP-30 | CA11 | Compra pendiente no cambia el stock | 3 pares × S/ 90.00 · nota "Reposición Campus" | Total S/ 270.00, estado Por recibir; Campus sigue con 5 pares. | Total mostrado S/ 270.00; "Compra registrada. Pendiente de recepción.". Compra C-0002: total S/ 270, estado pending. Stock Campus 5 → 5. | Aprobado |
| CP-33 | CA12 | Recepción de compra por almacén | C-0002 | Estado recibida; Campus pasa a 8; movimiento +3 "Recepción C-0002"; costo actualizado a S/ 90. | "Mercadería recibida. Inventario actualizado.". Stock Campus 5 → 8; estado received; movimiento +3 "Recepción C-0002"; costo S/ 90. | Aprobado |
| CP-34 | CA13 | Segunda recepción de la misma compra | — | No hay botón; la API responde 409; el stock sigue en 8. | Botón "Recibir" visible: false. API: HTTP 409 "Esta compra ya fue recibida.". Stock se mantiene en 8. | Aprobado |
| CP-36 | RF07 (riesgo adicional) | Recepción de una variante desactivada después de comprarla (riesgo adicional) | 4 pares × S/ 50 | La recepción se rechaza o advierte, igual que el alta de compras rechaza variantes inactivas (CP-32). | HTTP 400: "La variante Chuck Taylor, talla 37, Crema, está desactivada. Reactívala antes de recibir la compra." Stock sin cambio y compra pendiente. (Ronda 1: fallido, DEF-04) | Aprobado tras corrección |
| CP-37 | CA14 | Venta en efectivo de 2 pares (vendedor) | 2 × Campus académico · Efectivo | Total S/ 300.00; constancia generada; stock 8 → 6; efectivo esperado +S/ 300.00. | Total en carrito S/ 300.00. Venta V-0033 S/ 300, efectivo. Stock 8 → 6. Efectivo esperado S/ 988 → S/ 1288 (+300). | Aprobado |
| CP-38 | CA19 | Venta con tarjeta a cliente registrado | Samba OG 39 · Tarjeta · Lucía Paredes | La venta se registra con el cliente; el stock baja 1; el efectivo esperado no cambia. | V-0034 tarjeta S/ 429, cliente Lucía Paredes. Stock Samba 39 13 → 12. Efectivo esperado S/ 1288 → S/ 1288. | Aprobado |
| CP-41 | CA15 · RNF06 | Venta con una línea sin stock: reversión completa | request_id qa-sin-stock-1 | HTTP 400; no se registra venta; ningún stock ni la caja cambian. | HTTP 400 "Stock insuficiente para Chuck Taylor, talla 37. Disponible: 3.". Ventas 35→35; stock Campus 6→6; efectivo sin cambio. | Aprobado |
| CP-42 | CA17 | Reintento con el mismo identificador | request_id qa-idem-001 · Puma Suede ×1 tarjeta | Una sola venta; el reintento devuelve la misma; el ID con otro contenido da 409; el stock baja solo 1. | 1.ª: HTTP 201 id 36; 2.ª: HTTP 201 mismo id, repeated=true; con otra cantidad: HTTP 409 "Este identificador ya corresponde a otra venta.". Stock Puma bajó solo 1 par. | Aprobado |
| CP-48 | RF08 (riesgo adicional) | Cambio de precio con el carrito abierto (riesgo adicional) | Nike Dunk Low 39 ×1 · Cliente general · Medio de pago: Efectivo (elegido en el paso 1, sin cambios después) · Precio nuevo: S/ 489.00 | Antes de registrar, el sistema avisa que el precio cambió y muestra el nuevo total, o rechaza la venta para que el vendedor la revise. No se registra un importe distinto del que el vendedor ve en pantalla. | El carrito mostraba S/ 449.00 y el precio cambió a S/ 489.00. Al confirmar, la venta **no se registró** (ventas y caja sin cambios) y apareció: "El precio de uno o más productos cambió. Nuevo total: S/ 489.00. Revisa el carrito y confirma de nuevo." El carrito pasó a S/ 489.00. Al confirmar otra vez se registró por S/ 489.00 y el efectivo esperado subió exactamente S/ 489.00. Efectivo en todo el flujo. (Ronda 1: fallido, DEF-01) | Aprobado tras corrección |
| CP-49 | CA22 | Alta de cliente (vendedor) | Lucía Paredes · 75678901 · 987 654 321 · lucia.paredes@correo.example | Cliente guardado y visible en la lista. | Vendedor registra cliente: "Cliente guardado.". Id 6, DNI 75678901, correo lucia.paredes@correo.example. | Aprobado |
| CP-57 | CA19 · CA20 | Cierre cuadrado y fórmula del esperado | Contado = esperado (S/ 1 318.00) | La fórmula coincide con el esperado; diferencia S/ 0.00 guardada en el historial. | Fondo S/ 200.00 + ventas en efectivo S/ 1088.00 + ingresos S/ 50.00 − egresos S/ 20.00 = S/ 1318.00; el sistema muestra S/ 1318.00. Cierre: "Tu caja está cuadrada.Esperado: S/ 1,318.00Contado: S/ 1,318.00Diferencia: S/ 0.00". Historial: esperado S/ 1318.00, contado S/ 1318.00, diferencia S/ 0.00. | Aprobado |
| CP-73 | CA21 | Importe de egresos en el CSV de caja | CSV de caja exportado desde Reportes, con un egreso de S/ 20.00 | El egreso se exporta como número negativo (-20.00), sumable igual que los ingresos. | El egreso de S/ 20.00 se exporta como `"-20.00"`, sin apóstrofo. (Ronda 1: fallido, DEF-02) | Aprobado tras corrección |
| CP-74 | CA21 · RNF05 | Fechas del CSV en hora de Lima | CSV de ventas y de caja exportados desde Reportes | Las fechas se exportan en hora de Lima, como en pantalla y en el filtro del reporte. | Columna "Fecha (Lima)", por ejemplo `25/11/2026 09:43`, en los CSV de ventas y de caja. (Ronda 1: fallido, DEF-05) | Aprobado tras corrección |
| CP-76 | RNF03 | Persistencia tras reiniciar el servidor | DB_PATH temporal | Los 12 indicadores son idénticos; la sesión sigue válida; no se vuelven a sembrar datos. | Se detuvo el proceso del servidor y se volvió a iniciar sobre la misma base temporal. La sesión del navegador sigue válida (true). 12 indicadores comparados; diferencias: ninguna (ventas 39, stock Campus 5, esperado de caja S/ 200). No se volvieron a sembrar datos. | Aprobado |
| CP-78 | RNF04 (accesibilidad) | Contraste mínimo 4,5:1 | 1 220 textos | Todos los textos alcanzan 4,5:1 (3:1 si son grandes). | **0 de 1 166** textos por debajo del mínimo en las mismas 8 pantallas (ronda 1: 501 de 1 220). La cantidad de textos medidos cambia porque los datos de la base son otros. (Ronda 1: fallido, DEF-03) | Aprobado tras corrección |
| DEF-06 | RNF01 | Cuentas de prueba en el inicio de sesión de la web | Abrir la página de inicio en modo web (Railway) | No se muestran cuentas ni contraseñas de prueba | En modo web no aparece el recuadro de cuentas de prueba y app.js no contiene contraseñas; en una PC local sí aparece | Aprobado tras corrección |

### A.4 Métricas

| Métrica | Meta | Ronda 1 | Ronda 2 (versión 1.3.1) | Ronda 3 (validaciones) | ¿Cumple? |
| --- | --- | --- | --- | --- | --- |
| Casos aprobados | ≥ 95 % | 78 / 83 = 93,98 % | 83 / 83 = 100 % | 83 / 83 = 100 % | Sí |
| Casos críticos aprobados | 100 % | 51 / 53 = 96,23 % | 53 / 53 = 100 % | 53 / 53 = 100 % | Sí |
| Defectos críticos abiertos | 0 | 0 | 0 | 0 | Sí |
| Cobertura de requisitos | 100 % | 17 / 17 | 17 / 17 | 17 / 17 | Sí |
| Textos bajo el contraste mínimo | 0 | 501 de 1 220 | 0 de 1 166 | 0 de 1 166 | Sí |
| Pruebas automáticas | 100 % | 23 / 23 | 29 / 29 | 77 / 77 | Sí |
| Validaciones de entrada que el servidor rechaza como manda la regla | 100 % | — | 36 / 61 = 59,02 % (25 por revisar, H-06 a H-14) | 61 / 61 = 100 % (matriz ampliada: 96 / 96) | Sí |

Nota: cada caso se cuenta una vez, con el resultado de su última ejecución. En la ronda 2 se repitieron en el navegador los 5 casos fallidos y 5 relacionados; la regresión del resto se apoya en las 29 pruebas automáticas y en la prueba de entrega (servidor real, reinicio y persistencia). En la ronda 3 (`qa-final/RONDA3.md`) se corrigieron los hallazgos H-04 a H-15 con 48 pruebas automáticas nuevas (77 en total, con la revisión de código del PR #4), se repitió la matriz de validaciones y se volvió a ejecutar la regresión de los 83 casos: 83 / 83. Las filas de la ronda 2 de la tabla anterior no cambian: la ronda 3 no abrió defectos nuevos.

### A.5 Lista de verificación (checklist de la semana 7)

| N.º | Verificación | Resultado | Evidencia |
| --- | --- | --- | --- |
| 1 | ¿El entregable corresponde al alcance y a la EDT aprobada? | Cumple | Los paquetes 1.4.1 a 1.4.7 existen y funcionan (CP-01 a CP-72). |
| 2 | ¿Los requisitos cuentan con criterios de aceptación claros? | Cumple | RF01–RF17 con criterio de aceptación, iguales a los del informe (CC-14); RF13 (Clientes) se agregó al documento de requisitos. |
| 3 | ¿Las compras y ventas actualizan correctamente el inventario por modelo, talla y color? | Cumple | Compra pendiente sin cambio (CP-30); recepción una sola vez (CP-33, CP-34); venta descuenta (CP-37); stock igual a la suma de movimientos en 15 de 15 variantes (CP-65). |
| 4 | ¿Los totales de ventas, movimientos de caja y reportes son consistentes? | Cumple | Fórmula del efectivo esperado (CP-57); tarjeta y transferencia no alteran el efectivo (CP-38); el reporte coincide con la base de datos (CP-67). |
| 5 | ¿Los permisos restringen las funciones según el rol? | Cumple | 17 de 17 peticiones prohibidas rechazadas con 403 (CP-12 a CP-14). |
| 6 | ¿Se validan los campos obligatorios con mensajes comprensibles? | Cumple | Formularios y servidor validan tipo, rango y obligatoriedad (CP-08, CP-20, CP-44, CP-51, CP-81); la ronda 3 añadió reglas de negocio (talla, topes, documento, contraseña) y avisos que nombran el campo (H-04 a H-15). |
| 7 | ¿Se ejecutaron las pruebas previstas y se registraron sus resultados? | Cumple | 83 casos con resultado y captura; 77 de 77 pruebas automáticas. |
| 8 | ¿Los errores detectados fueron corregidos y comprobados nuevamente? | Cumple | DEF-01 a DEF-06 corregidos y verificados en la ronda 2. |
| 9 | ¿Los manuales y documentos corresponden a la versión entregada? | Cumple | Documentación y pantalla indican 1.3.1; guía de despliegue en Railway. |
| 10 | ¿Se registró la conformidad del responsable de aceptar el entregable? | **Pendiente** | Falta el acta de aceptación del representante de Paso Sneakers. |

Resultado: **9 de 10** (ronda 1: 7 de 10). El punto 10 se completa con el acta de aceptación.

### A.6 Defectos y tratamiento

| ID | Severidad | Defecto | Causa | Tratamiento | Verificación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| DEF-01 | Media | Si el precio cambia con el carrito abierto, la venta se registra con el precio nuevo sin avisar. | El carrito calcula con los precios cargados al abrirse y el servidor no comparaba ambos totales. | El servidor compara el total que vio el vendedor; si cambió, no registra la venta y muestra el total nuevo para confirmar de nuevo. | CP-48 y CP-37 aprobados; 3 pruebas automáticas. | Cerrado |
| DEF-02 | Media | El CSV de caja exporta los egresos como texto (`'-20.00`). | La protección contra fórmulas afectaba también a los números negativos. | Los números se exportan como números; el texto sigue protegido. | CP-73, CP-82 y CP-71 aprobados. | Cerrado |
| DEF-03 | Media | 501 de 1 220 textos con contraste menor a 4,5:1. | Colores de texto demasiado claros. | Se oscurecieron 43 colores de texto sin cambiar el diseño. | CP-78: 0 de 1 166 textos bajo el mínimo. | Cerrado |
| DEF-04 | Baja | Se recibía mercadería de una variante desactivada. | La recepción no comprobaba si la variante seguía activa. | La recepción se rechaza indicando la variante desactivada. | CP-36, CP-33 y CP-34 aprobados; 1 prueba automática. | Cerrado |
| DEF-05 | Baja | Las fechas de los CSV estaban en hora UTC. | Se exportaba la marca de tiempo sin convertir. | Columna "Fecha (Lima)" en formato DD/MM/AAAA HH:mm. | CP-74 aprobado. | Cerrado |
| DEF-06 | Alta (en la web) | El inicio de sesión ofrecía las cuentas de prueba con sus contraseñas. | La versión no distinguía la instalación local de la publicación web. | Las cuentas solo se muestran en modo demo (PC local); en Railway se ocultan. | 2 pruebas automáticas; revisión en ambos modos. | Cerrado |

Observación OBS-06 (no es defecto): tras el aviso de DEF-01, la tarjeta del catálogo sigue mostrando el precio anterior hasta volver a buscar; el total cobrado es correcto. Queda como mejora.

### A.6 bis Ronda 3: validaciones de entrada (H-04 a H-15)

En una recorrida end-to-end del 25/11/2026 pasaron los 83 casos, pero una matriz de 61 validaciones encontró 25 entradas que el servidor aceptaba y no debía: tallas "abc", precios de S/ 9 999 999, precio menor que el costo, ajustes de +100 000 pares, contraseñas "12345678", DNI con letras. Tras aprobar las reglas de negocio (CC-10) se corrigieron con pruebas que fallan primero. Resultado: 61 / 61 validaciones como manda la regla (matriz ampliada, 96 / 96), 77 / 77 pruebas automáticas y 83 / 83 casos en la regresión. Detalle por hallazgo (antes, después y prueba) en `qa-final/RONDA3.md`.

Limitación conocida: PASO emite una constancia interna, no comprobantes SUNAT; no se exige DNI en ventas mayores a S/ 700.

### A.7 Evidencias de validación (figuras)

Numeración sugerida a partir de la Figura 12 (ajustar si cambia la numeración del informe). Archivos en `qa-final/evidencias/`.

| Figura | Título | Archivo(s) | Fecha visible |
| --- | --- | --- | --- |
| 12 | DEF-01 antes: el carrito muestra S/ 449.00 aunque el precio ya cambió | `CP-48_paso3-carrito-sin-cambios-antes-de-confirmar.png` | No |
| 13 | DEF-01 después: el sistema avisa del nuevo total y no registra la venta | `CP-48_R2_paso3-aviso-precio-cambiado.png` | No |
| 14 | DEF-04 después: se rechaza la recepción de una variante desactivada | `CP-36_R2_recepcion-de-variante-inactiva-rechazada.png` | No |
| 15 | DEF-03 después: 0 textos por debajo del contraste mínimo | `CP-78_R2_resultado-medicion.png` | No |
| 16 | DEF-02 después: el egreso se exporta como número en el CSV de caja | `CP-73_R2_csv-caja-egreso-numerico.png` | ⚠ Sí (contenido del CSV) |
| 17 | DEF-06: inicio de sesión local (con cuentas de prueba) y web (sin ellas) | `DEF-06_R2_inicio-local-con-cuentas-de-prueba.png`, `DEF-06_R2_inicio-web-sin-cuentas-de-prueba.png` | No |
| 18 | Permisos: el vendedor recibe 403 en funciones de administración | `CP-12_vendedor-acciones-prohibidas-403.png` | ⚠ Sí (encabezado) |
| 19 | Pruebas automáticas: 77 de 77 aprobadas | captura de GitHub Actions en verde, o `salidas/ronda3/npm-test.txt` | No |

Evidencia pendiente: **acta de aceptación** firmada por el representante de Paso Sneakers.

### A.8 Pendiente para cerrar la sección

1. Verificación corta en la versión publicada en Railway: acceso por HTTPS desde otro equipo (RNF11), datos que se conservan tras reiniciar (RNF03), una venta y permisos por rol.
2. Acta de aceptación (punto 10 del checklist).

---

## Parte B · Capturas para 22.3 (funcionamiento del proyecto)

Versión 1.3.1 en modo web, con datos de demostración. Archivos en `qa-final/evidencias/funcionamiento/`.

| Archivo | Pantalla | Fecha visible |
| --- | --- | --- |
| `F-01_inicio-de-sesion.png` | Inicio de sesión | No |
| `F-02_resumen-administrador.png` | Resumen general del administrador | ⚠ Sí |
| `F-03_productos-por-variante.png` | Catálogo de productos por variante | No |
| `F-04_inventario-por-talla-y-color.png` | Inventario por talla y color | No |
| `F-05_proveedores.png` | Proveedores | No |
| `F-06_compra-pendiente.png` | Compra registrada como pendiente | ⚠ Posible |
| `F-07_recepcion-de-mercaderia.png` | Confirmación de recepción | No |
| `F-08_clientes.png` | Clientes | No |
| `F-09_resumen-vendedor.png` | Resumen del vendedor | ⚠ Sí |
| `F-10_nueva-venta-carrito.png` | Nueva venta con carrito y medio de pago | No |
| `F-11_constancia-interna.png` | Constancia interna de venta | ⚠ Sí |
| `F-12_historial-de-ventas.png` | Historial de ventas | ⚠ Sí |
| `F-13_caja.png` | Caja con efectivo esperado y movimientos | ⚠ Sí |
| `F-14_reportes.png` | Reportes por período | ⚠ Sí |
| `F-15_usuarios-y-roles.png` | Usuarios y roles | No |
| `F-16_resumen-almacen.png` | Resumen del perfil almacén | ⚠ Posible |

Vigencia de las capturas (recorrido final del 25/11/2026, `qa-final/RECORRIDO_FINAL.md`): se volvieron a generar las 16 con el mismo script (`qa-final/salidas/funcionamiento.mjs`) sobre una base nueva y se compararon con las que están en la carpeta, punto por punto. Las 16 son iguales salvo por horas y números de registro (menos de 0,6 % de los puntos en F-06, F-11, F-12 y F-13; las demás, 0 %). La interfaz de esas pantallas no cambió con las rondas 3 y 4 (cambiaron los avisos de los formularios, que no aparecen en F-01 a F-16), por eso **no se reemplazaron** y siguen vigentes para la sección 22.3. Las capturas del recorrido final (avisos de los formularios y pantalla de celular) están en `qa-final/evidencias/recorrido-final/`.

---

## Parte C · Qué corregir en el informe

Comparación del informe (`Informe_PASO_ERP_Grupo5.docx`) con el proyecto real. Cada fila indica dónde está, qué dice, qué debería decir y por qué.

| # | Sección | Dice ahora | Debería decir | Motivo |
| --- | --- | --- | --- | --- |
| 1 | 6.1, 9.1, RNF11, 10.1 (A24), EDT 1.6.1.1, Gantt (A24), XXI, R06, 25.1 y nota del XV | Despliegue o alojamiento en **Azure** | Publicación en **Railway (plan gratuito)** con volumen para la base SQLite | Decisión del equipo por costo (CC-08). Guía en `docs/DESPLIEGUE_RAILWAY.md`. |
| 2 | 13.3 Recursos tecnológicos | Alojamiento en Azure: S/ 120,00 | Alojamiento en Railway (plan gratuito): S/ 0,00 | Plan gratuito de US$ 1 de uso al mes, sin tarjeta. |
| 3 | 13.4 Presupuesto y 4.4 (fila Económico) | Costo directo S/ 24 602,00; contingencia S/ 1 968,16; BAC S/ 26 570,16; reserva S/ 492,04; total S/ 27 062,20 | Costo directo **S/ 24 482,00**; contingencia (8 %) **S/ 1 958,56**; BAC **S/ 26 440,56**; reserva (2 %) **S/ 489,64**; total **S/ 26 930,20** | Consecuencia de la fila 2. |
| 4 | XV Valor ganado | BAC de 1.6 = 2 758,00; BAC total 26 570,16 | BAC de 1.6 = **2 638,00**; BAC total **26 440,56** (PV, EV, AC, SPI y CPI no cambian) | Consecuencia de la fila 2; el corte ya excluía Azure. |
| 5 | 13.1, 13.2, XVIII (RACI), Gantt (A19, A20, A22, A23) | Tester QA: **Lagos Sedano**; Programador frontend: **Huamaní Ostos** | Intercambiar los nombres: Tester QA **Huamaní Ostos**; Programador frontend **Lagos Sedano** | El QA lo realizó Huamaní Ostos. Si se intercambian solo los nombres y se mantienen roles y tarifas, el presupuesto no cambia. |
| 6 | XII y 10.2, Gantt (A20–A22) | Pruebas del 02 al 12/11; validación del 13 al 16/11 | Alinear con los registros del repositorio (ronda 1, corrección y ronda 2) o explicar la diferencia | `qa-final/` y `registro/` registran las fechas en que se hicieron (17/11, 19/11 y 25/11). |
| 7 | 7.1–7.4 y 10.2 (sprints) | Sprints S1–S3; noviembre como "Calidad e implementación" sin sprint | Sprint 4 (02–13/11, calidad) y Sprint 5 (16–27/11, implementación) | Scrum trabaja con sprints continuos; coherencia con la tarea de la semana 14. |
| 8 | 6.2 y XII (hitos) | 6 hitos en 6.2 y "cinco hitos" en XII; "Validación con usuarios" frente a "Aceptación del sistema"; hito el 16/11 | Mismo número y nombre de hitos en ambos lugares; revisar el hito del 16/11 | La sección 4.4 indica que el 16/11 fue no laborable en Lima. |
| 9 | 7.4 y XIX (comunicaciones) | "Tablero" y "repositorio" sin especificar | Repositorio GitHub con integración continua (GitHub Actions: `npm run check`, `npm test`, `npm run test:entrega`) y versiones publicadas | Es la evidencia real de control de versiones y de calidad. |
| 10 | 14.3 Incidencias y cambios | I-01, I-02 y C-01 | Agregar CC-08 (Azure → Railway), CC-09 (versión 1.3.1 con correcciones de QA) y, si se desea, I-03 (la ronda 1 encontró 5 defectos y obligó a una ronda 2) | Control de cambios real (`registro/CAMBIOS.md`). |
| 11 | XXIV Uso de IA | Codex "apoyó" la recepción; Claude "diseñó casos de prueba" | Codex generó la base del sistema (v1.0–1.2.0) y el equipo la revisó; Claude Code ejecutó las pruebas, registró los defectos, propuso y aplicó las correcciones con sus pruebas y preparó el despliegue, bajo revisión de QA | Transparencia: `registro/IA.md` registra ese uso. |
| 12 | XX Riesgos | Sin riesgos de la publicación | Añadir la exposición de cuentas de prueba en la web (DEF-06, mitigado) y el agotamiento del crédito gratuito | Riesgos reales de la publicación en Railway. |
| 13 | 22.1–22.3 | Sin enlaces ni capturas | Usar las capturas de la Parte B y el enlace de Railway cuando esté publicado | Pendiente del informe. |
| 14 | Portada, VI y XII | Sustentación y cierre el 27/11 | Confirmar la fecha real de la sustentación | Dato a confirmar por el equipo. |
| 15 | Referencias | 5 entradas con "Consultar fuente"; "Universidad Privada del Norte (s. f.-c)" citada en 7.1 pero ausente | Completar URL y fecha de consulta; agregar la referencia de UPN o quitar la cita | Formato APA. |
| 16 | XXIV (formato) | El primer párrafo tiene estilo de título | Cambiarlo a texto normal y actualizar el índice | Aparece en el índice como subtítulo. |
| 17 | Estructura | Falta la sección ANEXOS y la Figura 8 está pendiente | Agregar ANEXOS (acta de aceptación, enlace al repositorio) e insertar la Figura 8 | La plantilla del curso incluye ANEXOS. |
| 18 | VI, VIII y XVIII | "Propietario", "Encargado" y "Representante de Paso Sneakers" sin nombre | Asignar nombres (caso simulado) y aclararlo | La clase 14 pide nombre y apellido para cada interesado. |
