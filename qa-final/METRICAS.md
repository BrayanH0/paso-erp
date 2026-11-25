# Métricas de calidad · PASO ERP 1.3.0

> **Ronda 2:** los 5 defectos se corrigieron en la versión 1.3.1 y se verificaron. Ver [RONDA2.md](RONDA2.md). Este archivo conserva el resultado de la ronda 1 tal como se obtuvo.

**Calculadas el:** 17/11/2026 (hora de Lima), con los resultados reales de [CASOS_PRUEBA.md](CASOS_PRUEBA.md) y [DEFECTOS.md](DEFECTOS.md).
**Recalculadas el:** 17/11/2026, 17:17, después de repetir CP-48. La segunda ejecución usó una base temporal nueva y un solo medio de pago (Efectivo), y el defecto DEF-01 se reprodujo. CP-48 sigue Fallido y **ninguna métrica cambia**. Cada caso se cuenta una sola vez, con el resultado de su última ejecución.
**Metas:** tarea de la semana 11, "Determinación de las métricas de calidad del proyecto".

## Datos de partida

| Dato | Valor |
| --- | --- |
| Casos definidos | 85 |
| Casos ejecutados | 83 (2 no ejecutados: CP-84 impresión física, CP-85 lector de pantalla) |
| Aprobados | 78 |
| Fallidos | 5: CP-36, CP-48, CP-73, CP-74, CP-78 |
| Casos críticos ejecutados (ventas, stock, caja, permisos) | 53 |
| Casos críticos aprobados | 51 (fallan CP-36 de stock y CP-48 de ventas) |
| Defectos registrados | 5: 0 críticos, 0 altos, 3 medios, 2 bajos |
| Requisitos funcionales | 17 (RF01–RF17 del informe, ver CC-14; antes se contaban 13) |

Se considera **crítico** todo caso que verifica ventas, stock, caja o permisos (columna "Crítico" de CASOS_PRUEBA.md). Los casos de reportes, accesibilidad y presentación no son críticos.

## Las cuatro métricas

| # | Métrica | Fórmula | Cálculo | Resultado | Meta | ¿Cumple? |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Casos de prueba aprobados | aprobados / ejecutados × 100 | 78 / 83 × 100 | **93,98 %** | ≥ 95 % | **No** |
| 2 | Casos críticos aprobados | críticos aprobados / críticos ejecutados × 100 | 51 / 53 × 100 | **96,23 %** | 100 % | **No** |
| 3 | Defectos críticos abiertos | n.º de defectos de severidad crítica sin cerrar | 0 | **0** | 0 | **Sí** |
| 4 | Cobertura de requisitos | requisitos con al menos un caso ejecutado / total × 100 | 17 / 17 × 100 | **100 %** | 100 % | **Sí** |

**Resultado: 2 de 4 metas cumplidas.** Por la regla de la semana 11, la entrega no queda aprobada mientras los casos aprobados estén por debajo del 95 % o fallen casos críticos. Hay que corregir y repetir las pruebas.

Si se corrigen los cinco defectos y sus casos pasan al repetirlos, los resultados serían 83/83 (100 %) y 53/53 (100 %). Esto es una proyección, no un resultado obtenido.

## Cobertura por requisito

| Requisito | Casos ejecutados | Aprobados | Fallidos |
| --- | --- | --- | --- |
| RF01 Acceso y sesión | 11 | 11 | — |
| RF02 Usuarios y roles | 5 | 5 | — |
| RF03 Catálogo de productos | 5 | 5 | — |
| RF04 Consulta de existencias | 2 | 2 | — |
| RF05 Ajustes y movimientos | 5 | 5 | — |
| RF06 Registro de compras | 3 | 3 | — |
| RF07 Recepción | 4 | 3 | CP-36 |
| RF08 Registro e historial de ventas | 6 | 5 | CP-48 |
| RF09 Validación de stock en ventas | 5 | 5 | — |
| RF10 Constancia | 2 | 2 | — |
| RF11 Cierre de caja | 6 | 6 | — |
| RF12 Reportes y exportación | 9 | 7 | CP-73, CP-74 |
| RF13 Clientes | 4 | 4 | — |
| RF14 Resumen | 1 | 1 | — |
| RF15 Proveedores | 2 | 2 | — |
| RF16 Apertura de caja | 1 | 1 | — |
| RF17 Movimientos de caja | 4 | 4 | — |
| Transversales (recarga, persistencia, móvil) | 3 | 3 | — |
| Accesibilidad (5 medidas) | 5 | 4 | CP-78 |
| **Total** | **83** | **78** | **5** |

Cada caso se cuenta en un solo requisito. CP-14 y CP-61 están en RF11 y además verifican permisos. Los 17 requisitos tienen al menos un caso ejecutado; RF14 y RF16 tienen un solo caso cada uno y RF15 tiene dos, y el resumen por perfil de almacén (CA23) no tiene un caso propio. Con la numeración anterior (13 requisitos) eran RF06 con 5 casos, RF09 con 4, RF11 con 12 y RF12 con 10; el total y los resultados no cambian.

## Medidas de accesibilidad comprometidas (semana 7)

| Medida | Caso | Resultado |
| --- | --- | --- |
| Uso solo con teclado y foco visible | CP-77 | Cumple. El foco se ve en todos los elementos, aunque el contorno tiene contraste 2,25:1 (DEF-03). |
| Contraste mínimo 4,5:1 | CP-78 | **No cumple.** 501 de 1 220 textos están por debajo. |
| Zoom al 200 % sin perder funciones | CP-79 | Cumple |
| Campos con etiqueta | CP-80 | Cumple: 45 de 45 campos. |
| Mensajes de error comprensibles | CP-81 | Cumple |

## Indicador adicional: tasa de retrabajo (semana 11)

| Fórmula | Cálculo | Resultado | Meta | ¿Cumple? |
| --- | --- | --- | --- | --- |
| elementos devueltos a desarrollo / elementos revisados × 100 | 4 / 18 × 100 | **22,2 %** (con 13 requisitos era 4 / 14 = 28,6 %) | ≤ 10 % | **No** |

Se revisaron 18 elementos: los 17 requisitos y la accesibilidad. Se devuelven 4: RF07 (DEF-04), RF08 (DEF-01), RF12 (DEF-02 y DEF-05, contado una vez) y accesibilidad (DEF-03).

## Otras métricas del plan de calidad (semana 7, sección 1.2)

| Métrica | Cálculo | Resultado |
| --- | --- | --- |
| Exactitud del inventario | Casos de stock aprobados / casos de stock ejecutados | 14 / 15 = 93,3 %. Falla CP-36. Aun así, el stock coincide con los movimientos en 15 de 15 variantes (CP-65). |
| Exactitud de ventas y caja | Casos de ventas y caja aprobados / casos de ventas y caja ejecutados | 21 / 22 = 95,5 %. Falla CP-48: en efectivo registra S/ 489.00 cuando el carrito mostraba S/ 449.00, y la caja espera S/ 489.00 (ejecución 2). Casos: CP-37 a CP-48, CP-53 a CP-60, CP-62 y CP-63. |
| Control de acceso | Intentos no autorizados bloqueados / intentos probados | 100 %: 17 de 17 peticiones a la API (CP-12 a CP-14), 2 de 2 rutas (CP-15) y 1 de 1 origen externo (CP-17). |
