# Requisitos y trazabilidad

Fuente: sección 1.4 de `TareaSemana4.docx`. Numeración, nombres y alcance de RF01 a RF17 alineados con la sección 9.2 del informe del curso (CC-14).

Antes de CC-14 este documento tenía RF01 a RF13. Equivalencias: Proveedores, que estaba dentro de RF06, ahora es RF15; Apertura de caja y Movimientos de caja, que estaban dentro de RF11, ahora son RF16 y RF17, y RF11 queda solo en el cierre; RF14 (Resumen) es nuevo como requisito aparte. Los criterios de aceptación se conservaron y se repartieron entre los requisitos que corresponden.

| Código | Funcionalidad | Criterio de aceptación | Módulo / implementación |
| --- | --- | --- | --- |
| RF01 | Acceso y sesión | Iniciar/cerrar sesión y mostrar las opciones del perfil. Credenciales válidas permiten acceso; inválidas se rechazan; logout revoca sesión; backend responde 401/403 cuando corresponde. | Login, `auth.mjs`, `app.mjs` |
| RF02 | Usuarios y roles | Administrador crea, edita, desactiva y asigna roles a cuentas; no puede desactivar su propia cuenta ni quitarse su rol; se protege al último administrador. | Usuarios, `saveUser` |
| RF03 | Catálogo de productos | Se registra/edita cada variante con SKU único, marca, modelo, talla, color, categoría, costo, precio y estado; las variantes se desactivan. | Productos, `saveProduct` |
| RF04 | Consulta de existencias | Se muestran pares disponibles, mínimos y alertas con búsqueda por modelo, SKU, talla y color. | Inventario, `listProducts` |
| RF05 | Ajustes y movimientos | Administrador/almacén registra cantidad positiva o negativa y motivo; no se permite stock negativo; los movimientos se consultan. | Inventario, `adjustStock`, `stock_movements` |
| RF06 | Registro de compras | Administrador registra compras con proveedor, variantes, cantidades y costos. La compra queda pendiente y no cambia el stock hasta la recepción. | Compras, `createPurchase` |
| RF07 | Recepción de mercadería | Compra pasa de pendiente a recibida; suma existencias; crea movimientos; no admite segunda recepción. | Compras, `receivePurchase` |
| RF08 | Registro e historial de ventas | Se selecciona variante/cantidad/cliente y efectivo, tarjeta o transferencia; total se calcula en servidor; el historial se consulta. | Ventas, `createSale` |
| RF09 | Validación de stock en ventas | Sin caja del día abierta o sin stock suficiente falla la venta completa; confirmaciones repetidas con igual ID no duplican operación. | Transacción de `createSale`, `saleAvailability` |
| RF10 | Constancia interna | Venta confirmada genera detalle consultable e imprimible, claramente sin valor tributario. El detalle conserva los datos de la operación. | `saleDetail`, modal de constancia |
| RF11 | Cierre de caja | Administrador y vendedores con permiso individual pueden consultar y cerrar la caja. Fondo + ventas en efectivo + otros ingresos − egresos = esperado; se guarda contado y diferencia. | Caja, Usuarios y roles, `closeCash` |
| RF12 | Reportes y exportación | Fechas inclusivas de Lima filtran ventas, productos más vendidos y caja; existencias/mínimos muestran stock actual; CSV exporta vistas. | Reportes, `queries.mjs` |
| RF13 | Clientes | Administrador y vendedor registran, consultan y editan clientes (nombre obligatorio; documento, teléfono y correo opcionales; el correo debe tener formato válido) y los asocian a una venta; también se puede vender como cliente general. Los clientes no se eliminan. | Clientes, `POST/PUT /api/customers`, modal de venta |
| RF14 | Resumen | Al ingresar se muestran los indicadores y alertas que permite el perfil; los totales del resumen coinciden con los reportes del mismo período; almacén ve existencias y no indicadores comerciales (criterio CA23 del informe). | Resumen general, `dashboard` y `bootstrap` (`queries.mjs`) |
| RF15 | Proveedores | Administrador registra y edita proveedores con su información de contacto (el correo debe tener formato válido) para seleccionarlos al crear una compra. | Proveedores, `saveContact` |
| RF16 | Apertura de caja | Se registra el fondo inicial con el permiso de caja (ver RF11); no puede haber más de una caja abierta (la segunda apertura se rechaza) y el fondo negativo se rechaza. | Caja, `openCash` |
| RF17 | Movimientos de caja | Administrador y vendedores con permiso de caja registran ingresos y egresos de efectivo con motivo; el importe es positivo con hasta 2 decimales; el egreso no puede superar el efectivo esperado; el efectivo esperado se actualiza. | Caja, `moveCash` |

## Matriz de acceso

| Función | Administrador | Vendedor | Almacén |
| --- | --- | --- | --- |
| Login y cierre de sesión | Sí | Sí | Sí |
| Catálogo y consulta de stock | Sí | Sí | Sí |
| Crear/editar productos y costos | Sí | No | No |
| Ajustes y movimientos de inventario | Sí | No | Sí |
| Clientes y ventas | Sí | Sí | No |
| Proveedores y crear compras | Sí | No | No |
| Consultar/recibir compras | Sí | No | Sí |
| Consulta, apertura, movimientos y cierre de caja (RF11, RF16, RF17) | Sí | Con permiso individual | No |
| Reportes y exportaciones | Sí | No | No |
| Administrar usuarios | Sí | No | No |

El administrador puede conceder o retirar el permiso de caja desde **Usuarios y roles**. Un vendedor sin permiso puede vender con la caja del día abierta por alguien autorizado. El sistema registra automáticamente el ingreso por una venta en efectivo.

## Relación con la EDT y las pruebas

| Paquete de la EDT | Requisitos | Casos de [PRUEBAS.md](PRUEBAS.md) |
| --- | --- | --- |
| 1.4.1 Base técnica, usuarios y accesos | RF01–RF02 | 1–4, 13, 16–17, 21–22 |
| 1.4.2 Productos e inventario | RF03–RF05 | 10, 14–15, 20 |
| 1.4.3 Compras y proveedores | RF06–RF07, RF15 | 9, 15 |
| 1.4.4 Ventas | RF08–RF10, RF13 | 5–8, 22–23 y comprobación manual de constancia |
| 1.4.5 Caja | RF11, RF16–RF17 | 11–12, 21–22 |
| 1.4.6 Reportes y resumen | RF12, RF14 | 14, 18 y comprobación manual de CSV |
| 1.4.7 Integración de módulos | RF07–RF12, RF16–RF17 | 5–12, 14, 19, 21 y `npm run test:entrega` |

La asignación de RF13, RF14, RF15, RF16 y RF17 a los paquetes sigue las actividades A14 a A17 del informe. La columna de casos de `PRUEBAS.md` no se renumeró.

## Reglas de aceptación transversales

- Las pantallas no bastan como control de seguridad: toda mutación comprueba el rol en servidor.
- Compra pendiente no aumenta stock; recepción no registra automáticamente un pago a proveedor.
- Todas las ventas requieren una caja del día abierta. Solo efectivo incrementa el saldo de caja.
- Cada ajuste conserva usuario y motivo; no se editan directamente cantidades desde Productos.
- El costo en cada detalle de venta conserva el valor histórico para calcular el margen bruto.
- Productos se desactivan para conservar el historial. No se eliminan ventas ni movimientos históricos desde la interfaz.
- Los datos introducidos persisten al reiniciar el servidor y al recargar la página.
