# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones según [SemVer](https://semver.org/lang/es/).

## [Sin publicar]

### Cambiado
- Código de `public/`, `server/`, `tests/` y `scripts/` formateado con Prettier 3.3.3. `styles.css` pasa de 8 a 2,406 líneas legibles. En `app.js` quedan 10 líneas largas porque son plantillas HTML dentro de texto (hallazgo B4, parcial).
- Guías sin referencias a un sistema externo ni a rutas de la PC original (CC-02).
- `docs/CONTEXTO.md` documenta el origen del proyecto y la continuación independiente.
- `AGENTS.md` incorpora el método de trabajo con commits, pruebas y registros.

### Agregado
- Pipeline de GitHub Actions: sintaxis, pruebas y prueba de entrega en cada push y pull request.
- Plantilla de pull request con la Definition of Done.
- Configuración de Prettier (`.prettierrc.json`).
- Carpeta `registro/` con sprints, incidencias, cambios, casos de prueba y uso de IA.
- `docs/PRUEBAS_DESTRUCTIVAS.md` y `scripts/ataque.mjs` (80 casos de ataque a la API).

## [1.2.0-base] · 30/10/2026
Versión recibida en ZIP, sin modificaciones. Historial previo en `docs/AVANCE.md`.
