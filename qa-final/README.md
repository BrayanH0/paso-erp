# QA final · PASO ERP 1.3.0

> **Ronda 2:** los 5 defectos se corrigieron en la versión 1.3.1 y se verificaron. Ver [RONDA2.md](RONDA2.md). Este archivo conserva el resultado de la ronda 1 tal como se obtuvo.

Revisión de calidad de la versión 1.3.0 (15/11/2026), ejecutada el **17/11/2026 entre las 16:39 y las 16:59 (hora de Lima)**. No se modificó el código del sistema ni `data/erp.sqlite`.

## Resumen

1. Se definieron **85 casos** y se ejecutaron **83**: **78 aprobados y 5 fallidos** (93,98 %, meta ≥ 95 %: no se cumple).
2. `npm run check` es correcto y `npm test` aprueba **23 de 23** pruebas automáticas.
3. Los 17 requisitos (RF01–RF17, numeración del informe, CC-14) tienen al menos un caso ejecutado: cobertura **100 %**. En la ronda 1 se contaban 13.
4. Casos críticos (ventas, stock, caja, permisos): **51 de 53** aprobados (96,23 %, meta 100 %: no se cumple).
5. **No hay defectos críticos ni altos.** Hay 3 medios y 2 bajos, todos abiertos.
6. Defectos medios: un precio que cambia con el carrito abierto se cobra sin aviso (DEF-01); el CSV de caja exporta los egresos como texto (DEF-02); el 41 % de los textos medidos no alcanza el contraste 4,5:1 (DEF-03).
7. Defectos bajos: se recibe mercadería de una variante inactiva (DEF-04); las fechas del CSV están en UTC (DEF-05).
8. El flujo producto → compra → recepción → venta → caja → reporte cuadra en todos los puntos: el stock coincide con el kardex en 15 de 15 variantes y caja y reportes coinciden con la base. Los datos persisten tras reiniciar el servidor.
9. Accesibilidad: cumplen teclado y foco, zoom al 200 %, etiquetas y mensajes de error; no cumple el contraste.
10. **No se pudo probar** la impresión en papel (no hay impresora) ni el uso con un lector de pantalla real (CP-84, CP-85). Tampoco la instalación en una PC sin Node, que estaba fuera del alcance.

**Lista de verificación de la semana 7:** cumplen 7 de 10. No cumplen: falta el criterio de RF13, hay defectos abiertos y falta la conformidad del responsable.

## Contenido

| Archivo | Qué contiene |
| --- | --- |
| [PARA_EL_INFORME.md](PARA_EL_INFORME.md) | **Material para el informe final:** sección XVII lista para pasar, capturas para 22.3 y lo que hay que corregir en el informe |
| [RONDA2.md](RONDA2.md) | Ronda 2: verificación de las correcciones (versión 1.3.1) y DEF-06 |
| [RECORRIDO_FINAL.md](RECORRIDO_FINAL.md) | Recorrido final antes de desplegar en Railway: simulación de Railway, guion de la demo con los 3 perfiles, bloqueo de login, celular y veredicto |
| [evidencias/funcionamiento/](evidencias/funcionamiento/) | 16 capturas de funcionamiento por módulo y perfil (versión 1.3.1) |
| [CASOS_PRUEBA.md](CASOS_PRUEBA.md) | 85 casos con requisito, precondición, pasos, datos, resultado esperado y obtenido, estado y captura |
| [DEFECTOS.md](DEFECTOS.md) | 5 defectos y 5 observaciones, con severidad, pasos, captura y tratamiento propuesto |
| [CHECKLIST.md](CHECKLIST.md) | Las 10 verificaciones de la semana 7, con evidencia |
| [METRICAS.md](METRICAS.md) | Métricas calculadas frente a sus metas |
| [evidencias/](evidencias/) | 176 archivos: capturas `CP-XX_descripcion.png` y el PDF de la constancia. Las dos de la primera ejecución de CP-48 llevan el sufijo `_ejecucion1` |
| [salidas/npm-run-check.txt](salidas/npm-run-check.txt) | Salida completa de `npm run check` |
| [salidas/npm-test.txt](salidas/npm-test.txt) | Salida completa de `npm test` |
| [salidas/registro-api.jsonl](salidas/registro-api.jsonl) | Las 146 peticiones HTTP enviadas por QA, con su respuesta |
| [salidas/csv/](salidas/csv/) | CSV descargados desde Reportes, sin editar |
| [salidas/medicion-contraste.json](salidas/medicion-contraste.json) | Medición de contraste por color (CP-78) |
| [salidas/recorrido-foco-teclado.txt](salidas/recorrido-foco-teclado.txt) | Recorrido con Tab e indicador de foco (CP-77) |
| [salidas/scripts/](salidas/scripts/) | Scripts de Playwright usados en la ejecución |

## Cómo se ejecutó

- El servidor del proyecto se inició con `DB_PATH` apuntando a una base temporal fuera del proyecto y `PORT=3210`. La base se creó con los datos iniciales del sistema.
- Las pruebas de pantalla se hicieron en Google Chrome, controlado con Playwright. Las pruebas negativas y de permisos se enviaron también directamente a la API, porque la interfaz oculta botones que el servidor igual debe rechazar.
- Los casos se ejecutaron en orden sobre la misma base, siguiendo el ejercicio de `docs/FUNCIONALIDADES.md`.
- Para simular una caja abierta el día anterior (CP-63) se cambió la fecha de apertura en la **base temporal**. No se tocó ninguna otra base.
- Los scripts tienen rutas de la PC donde se ejecutaron. Para repetirlos en otra PC hay que ajustar `BASE`, `EVID` y la ruta de la base en `lib.mjs`.

## Uso en el informe final

Para la sección "Gestión de calidad y pruebas":

- **Criterios de calidad:** METRICAS.md.
- **Casos de prueba:** el índice de CASOS_PRUEBA.md y algunos casos detallados, por ejemplo CP-37, CP-57, CP-64 y CP-48.
- **Checklist:** CHECKLIST.md.
- **Defectos y tratamiento:** la tabla resumen de DEFECTOS.md.
- **Capturas:** las de evidencias/ con el mismo número de caso.

Para mostrar que una prueba es real, conviene usar las capturas "antes" y "después" de CP-37 y CP-33.
