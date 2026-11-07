# Contexto y decisiones del proyecto

## Origen del proyecto

| Etapa | Fecha | Responsable | Detalle |
| --- | --- | --- | --- |
| Versión 1.0 a 1.2.0 | 29 y 30/10/2026 | Integrante del equipo (César), con el agente Codex | ERP completo con RF01–RF12, pruebas y guías. Entregado en ZIP. |
| Continuación independiente | Desde 07/11/2026 | Brayan Huamani, con el agente Claude | Repositorio Git, correcciones de las pruebas destructivas, registros de seguimiento. |

La base 1.2.0 se conserva intacta en el primer commit con la etiqueta `v1.2.0-base`. Todo cambio posterior queda en el historial de Git, en `CHANGELOG.md` y en `registro/`.

El pedido original fue crear un ERP sencillo para una tienda de zapatillas como proyecto académico del curso Administración de Proyectos de Software, con login obligatorio y guías Markdown para continuar sin empezar de cero. La estructura de módulos se inspiró en un sistema de ventas previo de un integrante del equipo; no se reutilizó su código, sus datos ni sus credenciales, y ese sistema no forma parte de este repositorio.

## Fuentes

- `TareaSemana4.docx`: alcance, RF01–RF12 y paquetes de trabajo de la EDT. Se conserva intacto.
- `docs/PRUEBAS_DESTRUCTIVAS.md`: hallazgos del 05/11/2026 que guían la continuación.

## Decisiones vigentes (07/11/2026)

- Se mantiene la base 1.2.0 y se mejora; no se reescribe.
- Nombre comercial: **Paso Sneakers** (sistema **PASO**).
- Base de datos: SQLite nativo de Node. Suficiente para una tienda con pocos usuarios simultáneos. PostgreSQL queda como mejora futura si hubiera varias sucursales.
- Los módulos finales (RF13 de clientes y la terminología de la semana 11) se deciden más adelante con el equipo.

Tecnología elegida: HTML/CSS/JavaScript modular y Node.js con SQLite nativo. Facilita que el equipo académico lo ejecute con un solo comando y entienda el código. El usuario no exigió conservar Angular ni PostgreSQL. Un cambio de stack es una ampliación técnica que debe evaluarse si el docente lo exige.

Nombre de demostración: **PASO**, tienda **Paso Sneakers**. Es una propuesta inicial y se puede cambiar. Estilo visual: verde oscuro, fondos claros y acentos salvia; ilustraciones SVG locales, sin recursos remotos obligatorios.

## Alcance acordado por el documento

Una sola tienda, una caja abierta a la vez y moneda PEN. Usuarios administrador, vendedor y almacén. Productos definidos por SKU, marca, modelo, categoría, talla, color, precio, costo y stock mínimo.

Excluye aplicación móvil independiente, comercio electrónico, múltiples sucursales, pasarelas, facturación electrónica, contabilidad integral, cambios y devoluciones automatizados, migración masiva y soporte permanente.

El documento académico menciona equipo, EDT, RACI y gestión del proyecto. Esos entregables pertenecen a la documentación del curso; no significan que el ERP deba incluir un gestor de proyectos o un tablero de tareas.

## Cómo retomar

1. Leer `AGENTS.md`, esta guía y `docs/AVANCE.md`.
2. Comprobar si el servidor de `127.0.0.1:3100` ya está activo antes de abrir otro.
3. Consultar `server/schema.sql` y el módulo afectado antes de editar.
4. Mantener reglas y permisos en backend aunque se oculten botones en la interfaz.
5. Ejecutar las verificaciones y registrar resultados reales en `AVANCE.md`.
