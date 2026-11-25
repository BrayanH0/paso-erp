# Registros del proyecto

Estos archivos son la evidencia de seguimiento y control que alimenta el informe final. Se actualizan **en el mismo commit** que el cambio que registran, para que la fecha de Git respalde la fecha anotada.

| Archivo | Qué registra | Sección del informe |
| --- | --- | --- |
| `SPRINTS.md` | Objetivo, tareas, horas estimadas y reales de cada sprint | Cronograma, valor ganado (EV, PV, AC) |
| `INCIDENCIAS.md` | Defectos encontrados: síntoma, causa, solución, prueba que lo cubre | Monitoreo y control, calidad |
| `CAMBIOS.md` | Solicitudes de cambio: motivo, impacto, decisión y quién aprobó | Control de cambios |
| `CASOS_PRUEBA.md` | Casos con entrada, resultado esperado y resultado obtenido | Gestión de calidad, casos de prueba |
| `IA.md` | Uso de herramientas de IA: para qué, qué revisó una persona, qué se decidió | Uso responsable de la IA |

Reglas:

- Fechas en formato `DD/MM/AAAA` y hora de Lima.
- No marcar nada como verificado sin la prueba o la evidencia que lo respalde. Si algo no se pudo verificar, se escribe así.
- Las horas reales son las que de verdad se trabajaron. Si no se midieron, se deja la celda vacía con una nota, no se inventa un número.
- Las capturas van en `evidencias/` (versión de avance) o en `qa-final/evidencias/` (versión final) con el nombre `descripcion.png` o `CP-XX_descripcion.png`, sin fecha. La fecha de cada caso se anota en su registro.
