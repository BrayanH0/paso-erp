# PASO · ERP para una tienda de zapatillas

**PASO es una aplicación web**, versión 1.3.1: se publica en internet con Railway y se usa desde el navegador, sin instalar nada. Es un ERP para una sola tienda: inicio de sesión, tres roles, productos por talla y color, inventario, clientes, proveedores, compras y recepción, ventas, constancias internas, caja y reportes CSV. Se hizo como proyecto académico a partir del alcance de `TareaSemana4.docx` y tomó como referencia funcional Delvet V4; los proyectos Delvet no fueron modificados ni se copiaron sus datos o credenciales.

## Usar PASO en la web

- **Enlace de la aplicación:** <https://paso-erp.up.railway.app> <!-- ENLACE-WEB -->
- **Publicarla en Railway:** paso a paso, variables y comprobaciones en [docs/DESPLIEGUE_RAILWAY.md](docs/DESPLIEGUE_RAILWAY.md).
- Un servicio Node.js entrega las pantallas y la API; la base SQLite vive en un volumen de Railway.

### Cuentas de la demostración

Con la demostración activa (`PASO_DEMO=true`), el inicio de sesión muestra el recuadro **Cuentas de prueba**: sus botones completan los datos y luego se pulsa **Entrar a mi tienda**.

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | `admin@paso.pe` | `Admin123!` |
| Vendedor | `ventas@paso.pe` | `Ventas123!` |
| Almacén | `almacen@paso.pe` | `Almacen123!` |

Son cuentas ficticias para presentar el sistema. Los botones usan estas contraseñas, así que **se cambian después de la exposición**, junto con apagar `PASO_DEMO` (ver la guía de despliegue). Sin `PASO_DEMO`, el recuadro no aparece.

## Ejecutar en tu PC (desarrollo y pruebas)

Ejecutarlo en una PC es el **entorno de desarrollo y pruebas**: ahí se programó y se hizo todo el QA (`qa-final/`). No es la forma de publicar el producto.

Requisito: **Node.js 22.14 o superior con `node:sqlite`**. No requiere instalar paquetes, PostgreSQL, Redis ni un servicio de base de datos. Abre la carpeta completa en tu editor, una terminal PowerShell **dentro de la carpeta donde está `package.json`**, y ejecuta:

```powershell
npm run diagnostico
npm start
```

Abrir **http://127.0.0.1:3100**. Mantener la terminal abierta; `Ctrl+C` detiene el servidor. La base SQLite se crea automáticamente en el primer inicio, en `data/erp.sqlite`. En una PC el recuadro de cuentas de prueba aparece solo, con las cuentas de la tabla anterior.

`npm run diagnostico` comprueba Node, SQLite, archivos, permisos y puerto. Si el puerto está ocupado, usa otra terminal dentro del proyecto:

```powershell
$env:PORT = '3101'
npm start
```

Si PowerShell bloquea `npm.ps1`, puedes iniciar directamente con `node server/server.mjs`, sin cambiar la política de ejecución. La advertencia `ExperimentalWarning: SQLite` de Node no impide ejecutar el proyecto. Para modificar el sistema en equipo, consulta [la guía de desarrollo](docs/DESARROLLO.md).

## Qué puedes demostrar

- Autenticación real con contraseñas derivadas mediante scrypt y sesión en cookie HttpOnly.
- Administrador: catálogo, usuarios, proveedores y todas las operaciones.
- Vendedor: catálogo, consulta de stock, clientes y ventas. El administrador asigna el permiso de caja desde Usuarios y roles. La cuenta de prueba de vendedor lo tiene habilitado.
- Almacén: catálogo, consulta y ajustes de stock, recepción de compras.
- Compra pendiente → recepción → entrada de inventario, una única vez.
- Venta → validación y descuento de stock → constancia → ingreso en caja si el pago es en efectivo.
- Las constancias muestran los datos de cliente, vendedor y variante guardados al confirmar la venta.
- Apertura → ingresos/egresos → cierre con comparación de contado y esperado.
- Reportes por fechas de Lima: ventas, productos vendidos, margen bruto, existencias, mínimos y movimientos de caja.

Se incluyen 12 variantes, 5 clientes, 3 proveedores, un historial ficticio de ventas, cajas anteriores y una compra pendiente. Los datos iniciales se cargan una sola vez. La caja de demostración queda abierta el día de creación; en los siguientes días hay que cerrarla y abrir una nueva.

## Documentación

| Archivo | Para qué sirve |
| --- | --- |
| `docs/DESPLIEGUE_RAILWAY.md` | Publicar en Railway: variables, volumen y comprobaciones. |
| `docs/FUNCIONALIDADES.md` | Recorrido por los módulos con ejercicio y resultados esperados. |
| `docs/historico/` | Entrega local 1.3.0 del 15/11/2026 (ZIP, instalador de Windows, guía rápida), reemplazada por la publicación web (CC-08). |
| `docs/DESARROLLO.md` | Cómo editar, ejecutar y verificar cambios en equipo. |
| `AGENTS.md` | Instrucciones para que Codex continúe el proyecto. |
| `docs/CONTEXTO.md` | Origen, decisiones y alcance académico. |
| `docs/REQUISITOS.md` | RF01–RF17 (los del informe) y criterios de aceptación. |
| `docs/ARQUITECTURA.md` | Componentes, modelo de datos, permisos y reglas. |
| `docs/MANUAL.md` | Uso paso a paso y guion de sustentación. |
| `docs/PRUEBAS.md` | Validación automática y comprobación manual. |
| `docs/AVANCE.md` | Estado de lo implementado y verificado. |

## Desarrollo y comprobaciones

```powershell
npm run dev
npm run check
npm test
npm run diagnostico
npm run test:entrega
```

`dev` reinicia el servidor cuando cambia el backend. Para ver cambios del frontend, recarga el navegador. `check` comprueba la sintaxis; `test` ejecuta pruebas de integración con bases aisladas que no alteran los datos de demostración.

`diagnostico` comprueba el entorno local. `test:entrega` arranca el servidor real con una base temporal, prueba roles, venta, compra, caja y persistencia tras reiniciar. Todos los comandos deben ejecutarse desde la carpeta del proyecto. No se necesita `npm install` porque no existen dependencias externas.

## Datos y límites

- Importes guardados en céntimos enteros; moneda PEN. Las pantallas muestran soles.
- Persistencia en `data/erp.sqlite`; no se usa localStorage como base de datos.
- Para respaldar, detener el servidor y copiar la carpeta `data/`. No borrar ni reemplazar la base para actualizar el código.
- En una PC, el servidor escucha solo en `127.0.0.1` (desarrollo y pruebas). En Railway escucha en `0.0.0.0` y la publicación se hace según `docs/DESPLIEGUE_RAILWAY.md`.
- Constancias sin valor tributario. No incluye SUNAT, comercio electrónico, múltiples tiendas, contabilidad integral, devoluciones automatizadas ni recuperación por correo.
- Las compras gestionan abastecimiento y recepción. No implementan pagos a proveedores ni cuentas por pagar; un gasto efectivo se registra expresamente en caja.
