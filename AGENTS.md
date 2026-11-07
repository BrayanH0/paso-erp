# Guía para continuar este proyecto

## Leer primero
1. `README.md`: ejecución y usuarios de demostración.
   Para una instalación recibida en ZIP, empezar por `LEEME_PRIMERO.md` y `docs/INSTALACION_OTRA_PC.md`.
2. `docs/CONTEXTO.md`: origen, decisiones y alcance.
3. `docs/REQUISITOS.md`: RF01–RF12 y criterios de aceptación.
4. `docs/ARQUITECTURA.md`: estructura, reglas de negocio y datos.
5. `docs/AVANCE.md`: estado verificado y siguientes pasos.
6. `registro/README.md` y `docs/PRUEBAS_DESTRUCTIVAS.md`: método de seguimiento y hallazgos abiertos.

## Instrucciones
- Trabajar dentro de la raíz del repositorio. No existen dependencias de otras carpetas ni de otros proyectos; no buscar ni referenciar sistemas externos.
- Es un ERP académico para UNA tienda de zapatillas. Respetar los límites de `TareaSemana4.docx`.
- Mantener login real, roles verificados en servidor y persistencia SQLite. No reemplazarlos por simulaciones en localStorage.
- Interfaz y documentación en español; moneda PEN (S/); fechas de negocio en America/Lima.
- En las pantallas, metadatos, ayuda y constancias no mostrar referencias a proyecto académico, desarrollo, demostración o datos ficticios. Mantener las cuentas de prueba del login: el usuario pidió conservarlas. El contexto académico queda en la documentación de trabajo, no en la interfaz de la tienda.
- Distribuir siempre código fuente editable y documentar el arranque por consola con `npm start` y el desarrollo con `npm run dev`. No volver a agregar lanzadores `.cmd`, `.bat` ni instaladores: el usuario pidió quitarlos para trabajar en equipo.
- No agregar multiempresa, SUNAT, contabilidad integral, pagos externos ni servicios innecesarios.
- Actualizar `docs/AVANCE.md` y la documentación afectada después de cambios relevantes. Registrar comprobaciones reales y sus límites.
- Antes de entregar: `npm run check` y `npm test`. Las pruebas usan bases temporales y no deben tocar la base de demostración.
- No borrar `TareaSemana4.docx`, `data/erp.sqlite` ni información de usuario. El reinicio de datos requiere solicitud expresa.
- Nunca versionar `.env`, bases SQLite, registros de sesiones ni credenciales reales.
- El repositorio oficial es GitHub (`BrayanH0/paso-erp`). Para compartir un ZIP fuera de Git, ejecutar `scripts/crear-entrega.ps1`: usa una lista de archivos permitidos y excluye bases, sesiones, `.env`, salidas anteriores y carpetas temporales. Verificar el ZIP extrayéndolo y ejecutando sus comprobaciones.

## Método de trabajo (desde el 07/11/2026)
- Cada cambio va en un commit con mensaje convencional en español: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`, `style:`.
- Toda corrección de un defecto incluye una prueba en `tests/` que falla antes del cambio y pasa después. No marcar un hallazgo como cerrado sin esa prueba.
- En el mismo commit del cambio, actualizar el registro que corresponda en `registro/` (incidencia, cambio, caso de prueba o uso de IA) y `CHANGELOG.md`.
- Un cambio de alcance (agregar o quitar funcionalidad) se anota primero en `registro/CAMBIOS.md` y espera la aprobación del equipo.
- Los cambios de esquema se hacen con migraciones en `server/database.mjs` que respetan las bases existentes. Nunca resolver un cambio borrando la base.
- Lo que el agente no pudo verificar se escribe como "no verificado", con el motivo.
- Antes de cada commit: `npm run check` y `npm test`. Antes de cerrar un sprint: además `npm run test:entrega` y `node scripts/ataque.mjs` contra un servidor con base temporal.
