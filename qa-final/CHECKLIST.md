# Lista de verificación de calidad · PASO ERP 1.3.0

> **Ronda 2 (19/11/2026):** los defectos se corrigieron y se volvieron a probar en una copia temporal, todavía no en el proyecto real. Ver [RONDA2.md](RONDA2.md). Este archivo conserva el resultado de la ronda 1 tal como se obtuvo.

**Fuente:** tarea de la semana 7, sección 1.3 "Lista de verificación de calidad".
**Aplicada el:** 17/11/2026 (hora de Lima) · **Por:** QA del proyecto · **Versión:** 1.3.0 (15/11/2026)

| N.º | Verificación | Resultado | Evidencia y observaciones |
| --- | --- | --- | --- |
| 1 | ¿El entregable corresponde al alcance y a la EDT aprobada? | **Cumple** | Los módulos de los paquetes 1.4.1 a 1.4.7 de la EDT (`docs/REQUISITOS.md`) existen y funcionan: usuarios y accesos, productos e inventario, compras y proveedores, ventas, caja, reportes e integración. CP-01 a CP-72 los recorren. El menú por rol coincide con la matriz de acceso (CP-11). No se encontraron funciones fuera del alcance (SUNAT, pagos reales, multiempresa). |
| 2 | ¿Los requisitos cuentan con criterios de aceptación claros? | **No cumple** | RF01 a RF12 tienen criterio de aceptación en `docs/REQUISITOS.md`. El módulo **Clientes (RF13) no figura** en la tabla de requisitos ni tiene criterio propio (OBS-05). Además, RF12 no indica el formato ni la zona horaria del CSV (origen de DEF-05) y RF08 no define qué ocurre si el precio cambia durante la venta (DEF-01). |
| 3 | ¿Las compras y ventas actualizan correctamente el inventario por modelo, talla y color? | **Cumple** | La compra pendiente no cambia el stock (CP-30). La recepción suma por variante (CP-33, CP-35) y no se repite (CP-34). Cada venta descuenta la variante vendida (CP-37 a CP-39) y una venta fallida no descuenta nada (CP-41). Trazabilidad de Campus: +5, +3, −2, −1 = 5 (CP-64). En las 15 variantes, el stock coincide con la suma de movimientos (CP-65). Observación: se puede recibir mercadería de una variante inactiva (DEF-04, baja). |
| 4 | ¿Los totales de ventas, movimientos de caja y reportes son consistentes? | **Cumple** | Fondo + ventas en efectivo + ingresos − egresos = esperado (CP-57). La tarjeta y la transferencia no alteran el efectivo (CP-38, CP-39). El reporte coincide con la base en 8 indicadores (CP-67) y en los movimientos de caja (CP-68). El Resumen coincide con el reporte (CP-72) y el CSV de ventas suma lo mismo (CP-71). Observación: fuera del sistema, el CSV de caja exporta los egresos como texto (DEF-02). Dentro del sistema, los totales cuadran. |
| 5 | ¿Los permisos restringen las funciones según el rol del usuario? | **Cumple** | 17 peticiones prohibidas a la API respondieron 403 (CP-12, CP-13, CP-14). Las rutas no permitidas redirigen (CP-15). Costos y totales de compra quedan ocultos (CP-16). Se bloquea el origen externo (CP-17). El administrador no puede quitarse acceso (CP-09). El permiso de caja por vendedor funciona y revoca la sesión (CP-61). |
| 6 | ¿Se validan los campos obligatorios y se muestran mensajes comprensibles ante datos incorrectos? | **Cumple** | Los formularios bloquean los campos vacíos (CP-08, CP-20, CP-27, CP-29, CP-32, CP-51). El servidor valida tipo, rango y decimales aunque se salte el formulario (CP-20, CP-44, CP-56). Se revisaron 44 mensajes: en español y sin términos técnicos (CP-81). Hay dos mensajes poco precisos, de impacto menor (OBS-02, OBS-03). |
| 7 | ¿Se ejecutaron las pruebas previstas y se registraron sus resultados? | **Cumple** | `npm run check` correcto y `npm test` con 23 de 23 aprobadas ([salidas/](salidas/)). Se ejecutaron 83 casos manuales y automatizados en navegador, con resultado y captura ([CASOS_PRUEBA.md](CASOS_PRUEBA.md)). Quedaron 2 casos no ejecutados, con su motivo: la impresión física (CP-84) y el lector de pantalla (CP-85). |
| 8 | ¿Los errores detectados fueron corregidos y comprobados nuevamente? | **No cumple** | Los 5 defectos de [DEFECTOS.md](DEFECTOS.md) están abiertos. Esta revisión no incluía corregir. Cada defecto indica qué casos repetir después de la corrección. |
| 9 | ¿Los manuales y documentos corresponden a la versión entregada del sistema? | **Cumple** | README, interfaz (barra lateral "v1.3.0") y `docs/AVANCE.md` indican 1.3.0. El ejercicio de `docs/FUNCIONALIDADES.md` se reprodujo con los mismos resultados: compra S/ 270.00, stock 5 → 8 → 6 → 5, venta S/ 300.00 y margen S/ 120.00 (CP-30, CP-33, CP-37, CP-64, CP-66). `docs/PRUEBAS.md` describe 23 pruebas automáticas y `npm test` ejecuta 23. Las cuentas de prueba del README funcionan (CP-11). |
| 10 | ¿Se registró la conformidad del responsable de revisar y aceptar el entregable? | **No cumple** | `docs/AVANCE.md` (sección "Pendientes de cierre") indica que falta "recoger la aceptación del responsable de la tienda". No se encontró un acta de conformidad firmada. |

## Resultado

**7 de 10 verificaciones cumplen.** No cumplen la 2 (falta el criterio de RF13), la 8 (defectos abiertos) y la 10 (falta la conformidad). Ninguna verificación se marcó "No aplica". Antes de la aceptación final hay que:

1. Agregar RF13 y su criterio a `docs/REQUISITOS.md`.
2. Corregir los defectos y repetir los casos indicados.
3. Registrar la conformidad del responsable de la tienda.
