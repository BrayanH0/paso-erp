# Registro de uso de IA

| Fecha | Herramienta | Persona responsable | Uso | Revisión humana | Decisión |
| --- | --- | --- | --- | --- | --- |
| 29–30/10/2026 | Codex (OpenAI) | César | Desarrollo de la versión 1.0 a 1.2.0: código, pruebas y guías, a partir de `TareaSemana4.docx`. | Revisión de pantallas y recorrido en navegador según `docs/AVANCE.md`. | Se aceptó como base del proyecto (decisión del equipo, 06/11/2026). |
| 05/11/2026 | Claude (Anthropic) | Brayan Huamani | Revisión de las entregas de las semanas 3 a 11 y del ZIP; pruebas destructivas (80 casos de API, accesibilidad, navegador). | Brayan revisó el informe `docs/PRUEBAS_DESTRUCTIVAS.md` y priorizó los hallazgos. | Corregir hallazgos críticos y altos antes de publicar. |
| 07/11/2026 | Claude (Anthropic) | Brayan Huamani | Creación del repositorio, limpieza de guías, correcciones de los hallazgos con sus pruebas y registros de seguimiento. | Pendiente: revisión de Brayan en Claude Code y de un integrante en el rol de QA (ver `CASOS_PRUEBA.md`). | Cambios entregados en commits separados; quedan como propuesta hasta esa revisión. |
| 07/11/2026 | Claude Code (Anthropic) | Brayan Huamani | Auditoría de los cambios anteriores sin modificar el repositorio: reprodujo pruebas, migración y ataque, y comparó el código con los registros. | Brayan leyó el informe y lo pasó para corregir. | Se corrigieron R1 a R4 con pruebas y se documentaron R5 a R7 y P1. |
| 07/11/2026 | Claude Code (Anthropic) | Brayan Huamani | Segunda auditoría, sobre `e6b1f92`. | Brayan pasó el informe para corregir. | Se corrigieron R8 y R9 con pruebas, R10 con un aviso, y P2 quedó anotado. R6 sigue como decisión del equipo. |
| 17/11/2026 | Claude Code (Anthropic) | Brayan Huamani (QA) | Ronda 1 de QA sobre la versión final: 85 casos en navegador y API con Playwright, capturas, checklist y métricas (`qa-final/`). | Brayan pidió repetir CP-48 por una evidencia inconsistente; la repetición confirmó DEF-01. | Se registraron 5 defectos (DEF-01 a DEF-05), sin corregir en esa ronda. |
| 19/11/2026 | Claude Code (Anthropic) | Brayan Huamani (QA) | Plan de remediación, corrección de DEF-01 a DEF-05 en una copia temporal, 4 pruebas automáticas nuevas y ronda 2 de QA. | Brayan decidió mantener las correcciones fuera del proyecto hasta la decisión del equipo. Las pruebas nuevas fallan sin las correcciones. | Correcciones verificadas (`qa-final/RONDA2.md`). |
| 25/11/2026 | Claude Code (Anthropic) | Brayan Huamani (QA) | Versión 1.3.1: integración de las correcciones, preparación para Railway, repetición de la ronda 2 y documentación para el informe. | Brayan definió el alcance (repositorio propio, capturas sin fecha, sin probar en la web hasta autorizarlo). | Pull request a `main` con CI. |
| 25/11/2026 | Claude Code (Anthropic) | Brayan Huamani (QA) | Ronda 3 de QA: matriz de 61 validaciones (más 35 filas nuevas), corrección de H-04 a H-15 con pruebas que fallan primero, repetición de la regresión de 83 casos y documentación. | Brayan aprobó el plan antes de cambiar código, decidió D1 a D5 y precisó que los proveedores aceptan DNI, RUC o carné. Brayan pasará `/code-review high 4` antes de cualquier merge. | Se aceptó. Los scripts de QA solo cambiaron datos de entrada cuando hizo falta (hallazgos SCR en `qa-final/RONDA3.md`). |

Reglas vigentes:

- No se ingresan a la IA datos personales reales de clientes ni credenciales reales.
- Todo lo que la IA marca como "verificado" debe tener una prueba automática o una evidencia en `evidencias/`. La validación final la hace una persona.
- La persona que hace el commit responde por su contenido.
