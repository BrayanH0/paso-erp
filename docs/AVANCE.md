# Estado del proyecto

## Instalador de Windows y manual de usuario — 15 de noviembre de 2026 (Lima)

- Se preparó `PASO-ERP-1.3.0-instalar-Windows.zip` con el asistente `Instalar-PASO-ERP.exe`, el código fuente editable y los MSI oficiales de Node.js 24.22.3 LTS para x64 y ARM64. La comprobación de Node, npm y SQLite se hace antes de terminar la instalación. Si falta una versión compatible, el asistente ejecuta el MSI correspondiente con los archivos incluidos.
- Se verificaron el SHA-256 del ZIP, los dos hashes oficiales de Node y el manifiesto de los archivos instalados. El ejecutable instaló PASO en una ruta nueva con espacios. Al repetirlo sobre esa ubicación, rechazó el destino y el archivo de prueba se conservó.
- Desde la instalación de prueba pasaron el diagnóstico, la sintaxis, las **23 pruebas** y la integración con reinicio. La PC de prueba ya tenía Node compatible. La instalación del MSI en una PC sin Node queda por comprobar.
- Se preparó un manual PDF separado de 16 páginas. Las capturas se obtuvieron en Chrome con una base aislada y un ejercicio de 5 pares iniciales, compra y recepción de 3, venta de 2 en efectivo, cierre de caja y ajuste de 1. También se verificaron una constancia PDF y la descarga CSV.

## Versión 1.3.1 — 25 de noviembre de 2026 (Lima)

- Corrección de los defectos DEF-01 a DEF-06 de la ronda 1 de QA (aviso si cambia el precio, CSV, contraste, recepción de variantes desactivadas, fechas de Lima y cuentas de prueba solo en modo demo). Ver `qa-final/RONDA2.md`.
- Despliegue en Railway: el servidor escucha en `0.0.0.0` en Railway, la base SQLite va en un volumen y el bloqueo de intentos de acceso usa la IP real con `TRUST_PROXY=true`. Ver `docs/DESPLIEGUE_RAILWAY.md`.
- Ronda 3 de QA (H-04 a H-15): validaciones de talla, SKU, color, precio y costo, topes de caja e inventario, documentos, teléfonos y contraseñas, con los mismos límites en la pantalla (`/api/limits`). Ver `qa-final/RONDA3.md` y CC-10.
- Revisión de código del PR #4 (puntos A a M, CC-11): aviso de recepción según el rol, código `PRICE_CHANGED`, duplicados sin distinguir mayúsculas ni tildes, patrón de talla y avisos de formulario. Los riesgos aceptados están en `qa-final/RONDA3.md`.
- Pruebas: `npm test`, matriz de validaciones y regresión de 83 casos en `qa-final/`.
- Las instrucciones de instalación local y los archivos `PASO-ERP-1.3.0-…zip` siguen siendo los de la entrega del 15 de noviembre (sección siguiente); la versión 1.3.1 aún no tiene instalador propio.

## Entrega local 1.3.0 — 15 de noviembre de 2026 (Lima)

- La constancia y el historial conservan los datos guardados al confirmar una venta. Los cambios de cliente, vendedor o variante se aplican a las siguientes operaciones.
- En bases anteriores, SQLite inicializa los datos de las constancias con la información disponible al actualizar. Conserva cantidades, precios, costos e importes ya registrados. La migración se ejecuta una vez.
- La vista de impresión solo muestra la constancia abierta y aplica reglas para mantener juntas las filas y el total.
- La entrega editable `PASO-ERP-1.3.0-fuente.zip` incluye la autorización de caja por vendedor, las pruebas, las guías y el documento de alcance original. El archivo SHA-256 permite verificar el ZIP.
- Comprobado en Windows con Node.js 22.14.0: integridad del ZIP, diagnóstico, sintaxis, **23 pruebas aprobadas** y prueba de arranque y reinicio con una base temporal desde la copia extraída. La prueba de entrega conserva la constancia al editar la variante y volver a iniciar el proceso.

### Validación manual confirmada por el usuario

- Probó en el navegador el PDF de la constancia y confirmó que funciona.
- Confirmó que los permisos funcionan y que el administrador no puede quitarse su propio acceso.

### Pendientes de cierre

- Verificar en la PC del destinatario y recoger la aceptación del responsable de la tienda. Queda pendiente el informe final del curso.

## Permiso de caja y trazabilidad — 15 de noviembre de 2026 (Lima)

- Se revisaron RF01–RF12 en `TareaSemana4.docx`. El ERP ya cubría los módulos previstos. Se completó la autorización individual de vendedores exigida por RF11.
- En **Usuarios y roles**, el administrador puede conceder o retirar el permiso de caja de cada vendedor. El servidor restringe saldos, historial y operaciones de caja. Cualquier vendedor puede registrar ventas cuando la caja del día está abierta. Un cambio de permiso cierra las sesiones del usuario afectado.
- Los vendedores existentes conservan su autorización al actualizar SQLite. Los vendedores nuevos empiezan sin acceso a caja salvo asignación expresa. La cuenta de prueba de vendedor conserva el acceso.
- Se confirmó en `D:\Desarrollo Web Delvet\SISTEMA-DE-VENTAS.V4` la referencia de rutas por módulo, guardas y separación de permisos entre venta y caja. Se registraron los archivos consultados en [CONTEXTO.md](CONTEXTO.md).
- Se vinculó cada paquete de desarrollo de la EDT con sus RF y casos de prueba en [REQUISITOS.md](REQUISITOS.md). El flujo de autorización quedó en [MANUAL.md](MANUAL.md).

### Comprobaciones realizadas

- `npm run check` correcto. `npm test`: **22 aprobadas, 0 fallos** en Windows con Node.js 22.14.0. Incluye asignación y retiro de permisos, acceso bloqueado, venta en efectivo con caja abierta y migración de una base anterior.
- `npm run test:entrega` correcto desde el código de trabajo. Probó tres roles, venta, compra, recepción, inventario, caja, reportes y persistencia tras reiniciar. Las pruebas usaron bases aisladas.
- JavaScript con DOM simulado: se verificaron el selector de permiso, la restricción de la ruta de caja y la apertura del carrito según la disponibilidad de caja.

### Pendientes identificados en esa revisión

- Recorrer en un navegador el alta de vendedor y el cambio de permiso. El intento automatizado con Chrome sin interfaz quedó interrumpido por un error gráfico del entorno.
- Completar una impresión física o guardar la constancia en PDF desde el diálogo del navegador.
- Comprobar la instalación en la PC del destinatario y validar la asignación de permisos con la persona responsable de la tienda.
- Consolidar las evidencias de aceptación y el informe final del curso. Los casos técnicos y su trazabilidad ya están documentados.

## Código fuente y consola — 30 de octubre de 2026 (Lima)

Versión **1.2.0**. El usuario pidió una entrega editable para colaborar y ejecutar por comandos de consola.

- Se retiraron los lanzadores de Windows de la raíz y de la lista de distribución.
- Inicio normal: `npm start`. Desarrollo con reinicio: `npm run dev`. Diagnóstico: `npm run diagnostico`.
- Guías de instalación y HTML actualizadas para usar la terminal.
- Nueva guía `docs/DESARROLLO.md` con mapa del código, edición, pruebas, bases de experimentación y colaboración.
- Código de interfaz y servidor legible; `.editorconfig` para edición consistente. Se conservan las cuentas de prueba y la presentación neutral de las pantallas.
- Archivo de entrega: `PASO-ERP-1.2.0-fuente.zip`.
- Verificado: sintaxis correcta, **20 pruebas aprobadas, 0 fallos**, y prueba de entrega con operaciones/reinicio/persistencia correcta.
- Guía HTML actualizada con siete enlaces internos comprobados y acceso a la documentación de edición. La interfaz conserva la presentación de la tienda y las cuentas de prueba.

Esta sección reemplaza las instrucciones de arranque de las entregas históricas que aparecen debajo. Los datos locales se conservan.

## Presentación de la interfaz — 30 de octubre de 2026 (Lima)

Versión **1.1.1**. A pedido del usuario, las pantallas presentan la tienda sin referencias al origen académico, proyecto, demostración o datos ficticios. Se conservan las cuentas de prueba y el autocompletado de acceso.

- Login, barra lateral, pies de página, metadatos, ayuda y constancias con textos propios de la tienda.
- Guía HTML con presentación neutral.
- Los movimientos iniciales nuevos usan conceptos de inventario y mercadería. Las instalaciones existentes reciben esas mismas descripciones al consultar la API, sin modificar registros, cantidades, importes ni motivos personalizados.
- El contexto de trabajo, requisitos y documento original se conservan para continuar el desarrollo.
- Distribución actual: `PASO-ERP-1.1.1.zip`.
- Verificación: sintaxis correcta, **20 pruebas aprobadas, 0 fallos**, y prueba real de entrega/reinicio correcta.
- Navegador: login y autocompletado, panel, ayuda, inventario/movimientos, caja, reportes y constancia revisados sin referencias al origen académico. Las cuentas de prueba permanecen visibles.

## Distribución para otra PC — 30 de octubre de 2026 (Lima)

Versión **1.1.0**. El usuario pidió continuar y preparar un ZIP completo para enviar a un amigo, con guías para instalar y probar funcionalidades.

### Preparado

- [x] Instalación sin dependencias de las rutas de la PC original.
- [x] `LEEME_PRIMERO.md`, `docs/INSTALACION_OTRA_PC.md` y `docs/FUNCIONALIDADES.md` con recorrido y resultados esperados.
- [x] `GUIA_RAPIDA.html`: guía visual autónoma, se abre en el navegador sin arrancar el servidor.
- [x] Lanzadores `INICIAR.cmd` y `VERIFICAR.cmd` con mensajes de Node ausente, incompatibilidad, archivos, escritura y puerto.
- [x] Diagnóstico `npm run diagnostico` y prueba de servidor real `npm run test:entrega`.
- [x] Empaquetador `scripts/crear-entrega.ps1` con lista permitida, manifiesto SHA-256 y hash del contenedor.
- [x] Base de la PC original conservada; la distribución genera datos ficticios en destino.

### Verificación de origen

- [x] Diagnóstico y sintaxis correctos con Node.js 22.14.0.
- [x] **19 pruebas de integración aprobadas, 0 fallos**.
- [x] Servidor iniciado desde otra carpeta con espacios y base temporal; tres roles, recursos, venta, constancia, compra, recepción, ajuste, caja, reportes y reinicio con persistencia verificados.

### Verificación de la distribución

- [x] Se generó un ZIP candidato y se extrajo a una carpeta nueva con espacios y paréntesis, simulando la ubicación de otra PC.
- [x] **39 entradas del ZIP** y **38 hashes de archivos** comprobados; el manifiesto es la entrada adicional. No contenía bases SQLite, sesiones, `.env` reales ni carpetas de dependencias.
- [x] `VERIFICAR.cmd` ejecutado desde la copia extraída: diagnóstico y sintaxis correctos.
- [x] Desde esa copia: **19 pruebas aprobadas, 0 fallos**, más la prueba real de entrega completa y reinicio con persistencia.
- [x] Guía HTML con sus seis enlaces de navegación internos comprobados; guías de instalación, funciones y manual incluidas.

El ZIP final conserva los mismos archivos de ejecución verificados y actualiza esta documentación con los resultados. Se entrega con su manifiesto interno y hash SHA-256 externo en `entrega/`.

No se ha ejecutado en el equipo físico del destinatario ni se instaló Node por él. Las pruebas fueron en Windows con Node.js 22.14.0; otros sistemas y versiones deben comprobarse con el diagnóstico incluido.

## Entrega inicial — 29 de octubre de 2026 (Lima)

Proyecto creado en `D:\adm proyectos Cesar`. Se revisó Delvet V4 y se extrajeron los requisitos del documento académico. Se mantuvo intacto el material original.

### Implementado

- [x] Aplicación web local, adaptable y en español, bajo la marca de demostración PASO.
- [x] Login real, logout, sesiones de 8 horas y contraseñas scrypt.
- [x] Roles administrador, vendedor y almacén, con permisos en servidor.
- [x] Mantenimiento de usuarios; activación/desactivación y cambio de rol/contraseña.
- [x] Catálogo por SKU, modelo, talla y color, con precio/costo y mínimos.
- [x] Inventario, alertas y movimientos; ajustes con motivo.
- [x] Clientes y proveedores.
- [x] Compras pendientes y recepción transaccional sin duplicados.
- [x] Ventas con carrito, tres medios de pago y validación de stock.
- [x] Constancias internas consultables e imprimibles.
- [x] Apertura, ingresos/egresos y cierre de caja con diferencia.
- [x] Reportes por período y exportaciones CSV.
- [x] Persistencia SQLite y datos ficticios iniciales.
- [x] Guías `.md`, instrucciones de continuidad y lanzador `INICIAR.cmd`.

### Verificado

- [x] `npm run check`: sintaxis correcta.
- [x] `npm test`: **19 pruebas aprobadas, 0 fallos** en la ejecución final. Incluye regresiones para contraseña exacta y límites de fecha de Lima.
- [x] HTTP local: `/api/health` respondió correctamente.
- [x] Navegador: login administrador, panel y carrito; variante talla 40, dos pares y total S/ 718.00.
- [x] Navegador: venta de prueba V-0033, dos Nike Air Force 1 talla 40, pago por transferencia; constancia generada con total S/ 718.00.
- [x] Navegador: reportes filtrados al 29/10/2026 y vista de stock mínimo; CSV descargado correctamente.
- [x] Navegador: login de almacén y vendedor; menús restringidos por rol.
- [x] Navegador: adaptación a 390 × 844 píxeles, sin desborde horizontal del documento; menú móvil y ventana de recepción de compra legibles. Tamaño restaurado después de la prueba.
- [x] Navegador: formulario de nuevo producto y revisión de la recepción de C-0001 sin confirmarla, preservando la compra pendiente para la exposición.
- [x] Navegador: reporte de enero a octubre con agrupación por intervalos, conservando el total de ventas; sin errores en la consola.

### Límites de la verificación

- No se completó la impresión del sistema operativo ni el guardado de PDF; se comprobó la constancia y su acción de impresión disponible.
- Los flujos de compra completa y cierre de caja se verificaron mediante pruebas HTTP transaccionales; no se recorrieron de nuevo íntegramente desde el navegador.
- No se ha verificado alojamiento externo ni acceso desde otra computadora.

### Continuidad

Consultar esta sección antes de trabajar de nuevo. Los cambios guardados en la base local deben preservarse. Las pruebas automáticas crean sus propias bases.

No se ha publicado en internet. La implementación es local y puede iniciarse con `npm start` o `INICIAR.cmd`. Los accesos y procedimientos se encuentran en `README.md` y `MANUAL.md`.

La sesión y la pestaña usadas para pruebas se cerraron al terminar. El servidor de vista previa se detiene al cerrar la entrega; iniciar el proyecto para volver a utilizarlo.

### Mejoras opcionales fuera de la entrega inicial

- Personalizar nombre/logo de la tienda cuando se confirme el negocio del curso.
- Ajustar campos o tecnología si el docente exige un stack específico.
- Añadir recepción parcial, devoluciones o auditoría ampliada solo si se amplía el alcance.
- Preparar acta, cronograma, EDT/RACI final o informe del curso si se solicitan; no se han generado como nuevos documentos Word en esta entrega.
