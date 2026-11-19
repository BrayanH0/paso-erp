# Casos de prueba · PASO ERP 1.3.0

> **Ronda 2 (19/11/2026):** los defectos se corrigieron y se volvieron a probar en una copia temporal, todavía no en el proyecto real. Ver [RONDA2.md](RONDA2.md). Este archivo conserva el resultado de la ronda 1 tal como se obtuvo.

**Ejecución:** 17/11/2026, de 16:39 a 16:59 (hora de Lima); CP-48 se repitió a las 17:17 sobre una base temporal nueva (ver el caso) · **Responsable:** QA del proyecto
**Versión evaluada:** `C:\Users\braya\Downloads\PASO-ERP-repo` (1.3.0, 15/11/2026), sin modificar el código.
**Entorno:** Windows 11 · Node.js 24.18.0 · Google Chrome (automatizado con Playwright) · servidor `npm start` equivalente en el puerto 3210.
**Datos:** base temporal indicada con `DB_PATH`, creada con los datos iniciales del sistema. No se creó ni se modificó `data/erp.sqlite`.

Las capturas están en [evidencias/](evidencias/). Cuando una prueba se hizo directamente contra la API, la captura muestra la petición y la respuesta HTTP reales. Todas las peticiones quedan además en [salidas/registro-api.jsonl](salidas/registro-api.jsonl). Las capturas "antes" y "después" acompañan a los casos que cambian el stock o la caja.

Los casos se ejecutaron en orden y comparten la misma base. El estado de cada caso parte del que dejó el anterior: por ejemplo, Campus pasa de 5 a 8, a 6 y a 5 pares.

## Resumen

| Indicador | Valor |
| --- | --- |
| Casos definidos | 85 |
| Ejecutados | 83 |
| Aprobados | 78 |
| Fallidos | 5 (CP-36, CP-48, CP-73, CP-74, CP-78) |
| No ejecutados | 2 (CP-84, CP-85) |
| Casos críticos ejecutados (ventas, stock, caja, permisos) | 53, aprobados 51 |

## Índice

| ID | Requisito | Crítico | Caso | Estado |
| --- | --- | --- | --- | --- |
| [CP-01](#cp-01) | RF01 | Sí (permisos) | Inicio de sesión válido | Aprobado |
| [CP-02](#cp-02) | RF01 | Sí (permisos) | Contraseña incorrecta | Aprobado |
| [CP-03](#cp-03) | RF01 | Sí (permisos) | API sin sesión | Aprobado |
| [CP-04](#cp-04) | RF01 | Sí (permisos) | Cerrar sesión revoca la cookie | Aprobado |
| [CP-05](#cp-05) | RF01 | Sí (permisos) | Bloqueo por intentos fallidos | Aprobado |
| [CP-06](#cp-06) | RF02 | Sí (permisos) | Crear vendedor sin permiso de caja | Aprobado |
| [CP-07](#cp-07) | RF02 | No | Correo de usuario duplicado | Aprobado |
| [CP-08](#cp-08) | RF02 | No | Contraseña menor a 8 caracteres | Aprobado |
| [CP-09](#cp-09) | RF02 | Sí (permisos) | El administrador no puede desactivarse ni quitarse el rol | Aprobado |
| [CP-10](#cp-10) | RF02 | Sí (permisos) | Editar y desactivar un usuario | Aprobado |
| [CP-11](#cp-11) | RF01 | Sí (permisos) | Menú según rol | Aprobado |
| [CP-12](#cp-12) | RF01 | Sí (permisos) | Vendedor: acciones de administración bloqueadas en servidor | Aprobado |
| [CP-13](#cp-13) | RF01 | Sí (permisos) | Almacén: ventas, caja, clientes y reportes bloqueados en servidor | Aprobado |
| [CP-14](#cp-14) | RF11 | Sí (permisos) | Vendedora sin permiso de caja | Aprobado |
| [CP-15](#cp-15) | RF01 | Sí (permisos) | Acceso por URL directa a un módulo no permitido | Aprobado |
| [CP-16](#cp-16) | RF01 | Sí (permisos) | Costos y totales de compra ocultos | Aprobado |
| [CP-17](#cp-17) | RF01 | Sí (permisos) | Petición desde otro origen | Aprobado |
| [CP-18](#cp-18) | RF03 | Sí (stock) | Crear variante con stock inicial | Aprobado |
| [CP-19](#cp-19) | RF03 | No | SKU duplicado | Aprobado |
| [CP-20](#cp-20) | RF03 | No | Datos de producto inválidos | Aprobado |
| [CP-21](#cp-21) | RF03 | No | Editar precio de una variante | Aprobado |
| [CP-22](#cp-22) | RF03 | Sí (stock) | Desactivar variante | Aprobado |
| [CP-23](#cp-23) | RF04 | Sí (stock) | Buscar existencias por SKU, modelo, color y talla | Aprobado |
| [CP-24](#cp-24) | RF04 | Sí (stock) | Alertas de stock bajo | Aprobado |
| [CP-25](#cp-25) | RF05 | Sí (stock) | Ajuste negativo con motivo (almacén) | Aprobado |
| [CP-26](#cp-26) | RF05 | Sí (stock) | Ajuste que dejaría stock negativo | Aprobado |
| [CP-27](#cp-27) | RF05 | Sí (stock) | Ajuste sin motivo, cantidad 0 o decimal | Aprobado |
| [CP-28](#cp-28) | RF06 | No | Alta y edición de proveedor | Aprobado |
| [CP-29](#cp-29) | RF06 | No | Proveedor con datos inválidos | Aprobado |
| [CP-30](#cp-30) | RF06 | Sí (stock) | Compra pendiente no cambia el stock | Aprobado |
| [CP-31](#cp-31) | RF06 | No | Compra con varias líneas | Aprobado |
| [CP-32](#cp-32) | RF06 | No | Compras inválidas | Aprobado |
| [CP-33](#cp-33) | RF07 | Sí (stock) | Recepción de compra por almacén | Aprobado |
| [CP-34](#cp-34) | RF07 | Sí (stock) | Segunda recepción de la misma compra | Aprobado |
| [CP-35](#cp-35) | RF07 | Sí (stock) | Recepción de compra con dos líneas | Aprobado |
| [CP-36](#cp-36) | RF07 | Sí (stock) | Recepción de una variante desactivada después de comprarla (riesgo adicional) | **Fallido** |
| [CP-37](#cp-37) | RF08 | Sí (ventas) | Venta en efectivo de 2 pares (vendedor) | Aprobado |
| [CP-38](#cp-38) | RF08 | Sí (ventas) | Venta con tarjeta a cliente registrado | Aprobado |
| [CP-39](#cp-39) | RF08 | Sí (ventas) | Venta por transferencia con dos variantes | Aprobado |
| [CP-40](#cp-40) | RF09 | Sí (ventas) | El carrito limita la cantidad al stock | Aprobado |
| [CP-41](#cp-41) | RF09 | Sí (ventas) | Venta con una línea sin stock: reversión completa | Aprobado |
| [CP-42](#cp-42) | RF09 | Sí (ventas) | Reintento con el mismo identificador | Aprobado |
| [CP-43](#cp-43) | RF08 | Sí (ventas) | Precio y total manipulados desde el navegador | Aprobado |
| [CP-44](#cp-44) | RF08 | Sí (ventas) | Datos de venta inválidos | Aprobado |
| [CP-45](#cp-45) | RF09 | Sí (ventas) | Variante inactiva no se puede vender | Aprobado |
| [CP-46](#cp-46) | RF10 | Sí (ventas) | Constancia consultable e imprimible | Aprobado |
| [CP-47](#cp-47) | RF10 | Sí (ventas) | La constancia conserva los datos de la operación | Aprobado |
| [CP-48](#cp-48) | RF08 | Sí (ventas) | Cambio de precio con el carrito abierto (riesgo adicional) | **Fallido** |
| [CP-49](#cp-49) | RF13 | No | Alta de cliente (vendedor) | Aprobado |
| [CP-50](#cp-50) | RF13 | No | Edición de cliente | Aprobado |
| [CP-51](#cp-51) | RF13 | No | Cliente con datos inválidos | Aprobado |
| [CP-52](#cp-52) | RF13 | No | Nombre con código HTML (riesgo adicional) | Aprobado |
| [CP-53](#cp-53) | RF11 | Sí (caja) | Ingreso de efectivo | Aprobado |
| [CP-54](#cp-54) | RF11 | Sí (caja) | Egreso de efectivo | Aprobado |
| [CP-55](#cp-55) | RF11 | Sí (caja) | Egreso mayor al efectivo disponible | Aprobado |
| [CP-56](#cp-56) | RF11 | Sí (caja) | Movimientos de caja inválidos | Aprobado |
| [CP-57](#cp-57) | RF11 | Sí (caja) | Cierre cuadrado y fórmula del esperado | Aprobado |
| [CP-58](#cp-58) | RF11 | Sí (caja) | Vender con la caja cerrada | Aprobado |
| [CP-59](#cp-59) | RF11 | Sí (caja) | Apertura de caja | Aprobado |
| [CP-60](#cp-60) | RF11 | Sí (caja) | Venta en efectivo de vendedora sin permiso de caja | Aprobado |
| [CP-61](#cp-61) | RF11 | Sí (permisos) | Conceder y retirar permiso de caja | Aprobado |
| [CP-62](#cp-62) | RF11 | Sí (caja) | Cierre con faltante | Aprobado |
| [CP-63](#cp-63) | RF11 | Sí (caja) | Caja abierta de un día anterior | Aprobado |
| [CP-64](#cp-64) | RF05 | Sí (stock) | Ajuste final y trazabilidad de Campus | Aprobado |
| [CP-65](#cp-65) | RF05 | Sí (stock) | Stock igual a la suma de movimientos | Aprobado |
| [CP-66](#cp-66) | RF12 | No | Reporte del día: más vendidos y margen | Aprobado |
| [CP-67](#cp-67) | RF12 | No | Totales del reporte frente a la base | Aprobado |
| [CP-68](#cp-68) | RF12 | No | Movimientos de caja del reporte | Aprobado |
| [CP-69](#cp-69) | RF12 | No | Stock actual y stock mínimo del reporte | Aprobado |
| [CP-70](#cp-70) | RF12 | No | Rangos de fecha inválidos | Aprobado |
| [CP-71](#cp-71) | RF12 | No | Exportación CSV de las cinco vistas | Aprobado |
| [CP-72](#cp-72) | RF12 | No | Resumen general frente al reporte | Aprobado |
| [CP-73](#cp-73) | RF12 | No | Importe de egresos en el CSV de caja | **Fallido** |
| [CP-74](#cp-74) | RF12 | No | Fechas del CSV en hora de Lima | **Fallido** |
| [CP-75](#cp-75) | Transversal | No | Recargar la página conserva la sesión | Aprobado |
| [CP-76](#cp-76) | Transversal | Sí (stock) | Persistencia tras reiniciar el servidor | Aprobado |
| [CP-77](#cp-77) | Accesibilidad | No | Uso solo con teclado y foco visible | Aprobado |
| [CP-78](#cp-78) | Accesibilidad | No | Contraste mínimo 4,5:1 | **Fallido** |
| [CP-79](#cp-79) | Accesibilidad | No | Zoom al 200 % | Aprobado |
| [CP-80](#cp-80) | Accesibilidad | No | Campos con etiqueta | Aprobado |
| [CP-81](#cp-81) | Accesibilidad | No | Mensajes de error comprensibles | Aprobado |
| [CP-82](#cp-82) | RF12 | No | Fórmulas en el CSV (riesgo adicional) | Aprobado |
| [CP-83](#cp-83) | Transversal | No | Uso en ancho de teléfono (390 px) | Aprobado |
| [CP-84](#cp-84) | RF10 | Sí (ventas) | Impresión física de la constancia | _No ejecutado_ |
| [CP-85](#cp-85) | Accesibilidad | No | Recorrido con lector de pantalla | _No ejecutado_ |

## Detalle

### CP-01

**Inicio de sesión válido**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Servidor iniciado con base temporal; sin sesión. |
| Pasos | 1. Abrir el login. 2. Escribir correo y contraseña. 3. Pulsar "Entrar a mi tienda". |
| Datos de entrada | admin@paso.pe / Admin123! |
| Resultado esperado | Ingresa al Resumen general y la cabecera muestra el nombre y rol del administrador. |
| Resultado obtenido | Ingresa al Resumen general; cabecera muestra "César AdministradorAdministrador". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-01_login-admin-correcto.png](evidencias/2026-11-17_CP-01_login-admin-correcto.png) |

### CP-02

**Contraseña incorrecta**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sin sesión. |
| Pasos | 1. Escribir correo válido y contraseña errónea. 2. Enviar. |
| Datos de entrada | admin@paso.pe / Clave-incorrecta1 |
| Resultado esperado | Permanece en el login con un mensaje de acceso inválido que no revela cuál dato falló. |
| Resultado obtenido | Permanece en el login con el mensaje "El correo o la contraseña son incorrectos.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-02_login-contrasena-incorrecta.png](evidencias/2026-11-17_CP-02_login-contrasena-incorrecta.png) |

### CP-03

**API sin sesión**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Navegador sin cookie de sesión. |
| Pasos | 1. Abrir /api/bootstrap en el navegador. 2. Pedir /api/reports. |
| Datos de entrada | — |
| Resultado esperado | Ambas rutas responden HTTP 401 "Inicia sesión para continuar." |
| Resultado obtenido | /api/bootstrap responde {"error":"Inicia sesión para continuar."}; /api/reports responde HTTP 401. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-03_api-sin-sesion-401.png](evidencias/2026-11-17_CP-03_api-sin-sesion-401.png) |

### CP-04

**Cerrar sesión revoca la cookie**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de administrador iniciada. |
| Pasos | 1. Guardar la cookie. 2. Pulsar "Cerrar sesión". 3. Reutilizar la cookie en otro navegador. |
| Datos de entrada | Cookie paso_session previa |
| Resultado esperado | Vuelve al login; la cookie anterior recibe 401. La cookie es HttpOnly y SameSite=Strict. |
| Resultado obtenido | Tras "Cerrar sesión" se muestra el login; la cookie anterior recibe HTTP 401 "Inicia sesión para continuar.". Cookie: HttpOnly=true, SameSite=Strict. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-04_logout-vuelve-al-login.png](evidencias/2026-11-17_CP-04_logout-vuelve-al-login.png)<br>[2026-11-17_CP-04_cookie-anterior-rechazada.png](evidencias/2026-11-17_CP-04_cookie-anterior-rechazada.png) |

### CP-05

**Bloqueo por intentos fallidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sin sesión. |
| Pasos | 1. Intentar 9 veces con contraseña errónea para la misma cuenta. |
| Datos de entrada | bloqueo.qa@paso.pe / incorrecta1…9 |
| Resultado esperado | Los 8 primeros intentos se rechazan; el 9.º informa bloqueo temporal de 15 minutos. |
| Resultado obtenido | Intentos 1–8: "El correo o la contraseña son incorrectos."; intento 9: "Demasiados intentos. Espera 15 minutos antes de volver a ingresar.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-05_bloqueo-tras-8-intentos.png](evidencias/2026-11-17_CP-05_bloqueo-tras-8-intentos.png) |

### CP-06

**Crear vendedor sin permiso de caja**

| Campo | Contenido |
| --- | --- |
| Requisito | RF02 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de administrador; módulo Usuarios y roles. |
| Pasos | 1. Pulsar "Nuevo usuario". 2. Completar datos. 3. Guardar. |
| Datos de entrada | Rosa Quispe · rosa@paso.pe · RosaVentas1 · Vendedor · Permiso de caja: Sin acceso |
| Resultado esperado | Mensaje "Usuario guardado."; el usuario aparece activo, con rol vendedor y cash_access=0. |
| Resultado obtenido | Mensaje "Usuario guardado.". Usuario id 4: rol seller, cash_access=0, activo=1. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-06_usuarios-antes.png](evidencias/2026-11-17_CP-06_usuarios-antes.png)<br>[2026-11-17_CP-06_formulario-nuevo-vendedor.png](evidencias/2026-11-17_CP-06_formulario-nuevo-vendedor.png)<br>[2026-11-17_CP-06_usuarios-despues.png](evidencias/2026-11-17_CP-06_usuarios-despues.png) |

### CP-07

**Correo de usuario duplicado**

| Campo | Contenido |
| --- | --- |
| Requisito | RF02 |
| Caso crítico | No |
| Precondición | Existe ventas@paso.pe. |
| Pasos | 1. Nuevo usuario con correo existente. 2. Guardar. |
| Datos de entrada | Duplicado · ventas@paso.pe · Duplicado123 |
| Resultado esperado | Se rechaza con un mensaje indicando que el registro ya existe. |
| Resultado obtenido | Mensaje en el formulario: "Ya existe un registro con ese SKU o correo. Revisa los datos.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-07_correo-duplicado-rechazado.png](evidencias/2026-11-17_CP-07_correo-duplicado-rechazado.png) |

### CP-08

**Contraseña menor a 8 caracteres**

| Campo | Contenido |
| --- | --- |
| Requisito | RF02 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Nuevo usuario con contraseña corta en el formulario. 2. Enviar la misma alta directamente a la API. |
| Datos de entrada | abc12 |
| Resultado esperado | El navegador bloquea el envío y el servidor responde 400 indicando la longitud mínima. |
| Resultado obtenido | Navegador bloquea el envío ("Alarga el texto a 8 o más caracteres (actualmente, usas 5 caracteres)."). Servidor: HTTP 400 "La contraseña debe tener entre 8 y 128 caracteres.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-08_contrasena-corta-formulario.png](evidencias/2026-11-17_CP-08_contrasena-corta-formulario.png)<br>[2026-11-17_CP-08_contrasena-corta-api.png](evidencias/2026-11-17_CP-08_contrasena-corta-api.png) |

### CP-09

**El administrador no puede desactivarse ni quitarse el rol**

| Campo | Contenido |
| --- | --- |
| Requisito | RF02 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de admin@paso.pe. |
| Pasos | 1. Editar su propia cuenta y marcar Inactivo. 2. Por API, cambiar su rol a vendedor. |
| Datos de entrada | Estado: Inactivo; role: seller |
| Resultado esperado | Ambas acciones se rechazan con un mensaje claro. |
| Resultado obtenido | Desactivar: "No puedes desactivar tu cuenta ni quitarte el rol de administrador.". Cambiar su rol a vendedor por API: HTTP 400 "No puedes desactivar tu cuenta ni quitarte el rol de administrador.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-09_admin-no-puede-desactivarse.png](evidencias/2026-11-17_CP-09_admin-no-puede-desactivarse.png) |

### CP-10

**Editar y desactivar un usuario**

| Campo | Contenido |
| --- | --- |
| Requisito | RF02 |
| Caso crítico | Sí (permisos) |
| Precondición | Usuario temporal@paso.pe (almacén) con una sesión abierta en otro navegador. |
| Pasos | 1. Editar su nombre y marcarlo Inactivo. 2. Usar su sesión abierta. 3. Intentar volver a ingresar. |
| Datos de entrada | Temporal QA Editado · Inactivo |
| Resultado esperado | Se guarda el cambio; su sesión abierta recibe 401 y no puede volver a ingresar. |
| Resultado obtenido | Usuario renombrado y marcado Inactivo. Su sesión abierta recibe HTTP 401; nuevo login: "El correo o la contraseña son incorrectos.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-10_editar-y-desactivar-usuario.png](evidencias/2026-11-17_CP-10_editar-y-desactivar-usuario.png)<br>[2026-11-17_CP-10_usuario-inactivo-en-lista.png](evidencias/2026-11-17_CP-10_usuario-inactivo-en-lista.png)<br>[2026-11-17_CP-10_usuario-desactivado-no-ingresa.png](evidencias/2026-11-17_CP-10_usuario-desactivado-no-ingresa.png) |

### CP-11

**Menú según rol**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Cuatro cuentas: administrador, vendedor con caja, vendedora sin caja, almacén. |
| Pasos | 1. Ingresar con cada cuenta. 2. Leer el menú lateral. |
| Datos de entrada | admin, ventas, rosa, almacen |
| Resultado esperado | Cada rol ve exactamente los módulos de la matriz de acceso de REQUISITOS.md. |
| Resultado obtenido | administrador: Resumen general, Productos, Inventario, Ventas, Clientes, Compras, Proveedores, Caja, Reportes, Usuarios y roles \| vendedor-con-caja: Resumen general, Productos, Inventario, Ventas, Clientes, Caja \| vendedor-sin-caja: Resumen general, Productos, Inventario, Ventas, Clientes \| almacen: Resumen general, Productos, Inventario, Compras |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-11_menu-administrador.png](evidencias/2026-11-17_CP-11_menu-administrador.png)<br>[2026-11-17_CP-11_menu-vendedor-con-caja.png](evidencias/2026-11-17_CP-11_menu-vendedor-con-caja.png)<br>[2026-11-17_CP-11_menu-vendedor-sin-caja.png](evidencias/2026-11-17_CP-11_menu-vendedor-sin-caja.png)<br>[2026-11-17_CP-11_menu-almacen.png](evidencias/2026-11-17_CP-11_menu-almacen.png) |

### CP-12

**Vendedor: acciones de administración bloqueadas en servidor**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de ventas@paso.pe. |
| Pasos | 1. Enviar a la API reportes, alta de producto, ajuste, proveedor, compra, usuario y recepción. |
| Datos de entrada | 7 peticiones (ver captura) |
| Resultado esperado | Todas responden HTTP 403. |
| Resultado obtenido | GET /api/reports → 403; POST /api/products → 403; POST /api/inventory/adjustments → 403; POST /api/suppliers → 403; POST /api/purchases → 403; POST /api/users → 403; POST /api/purchases/1/receive → 403 |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-12_vendedor-acciones-prohibidas-403.png](evidencias/2026-11-17_CP-12_vendedor-acciones-prohibidas-403.png) |

### CP-13

**Almacén: ventas, caja, clientes y reportes bloqueados en servidor**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de almacen@paso.pe. |
| Pasos | 1. Enviar a la API disponibilidad de venta, venta, cliente, apertura de caja, reportes, compra y edición de producto. |
| Datos de entrada | 7 peticiones (ver captura) |
| Resultado esperado | Todas responden HTTP 403. |
| Resultado obtenido | GET /api/sales/availability → 403; POST /api/sales → 403; POST /api/customers → 403; POST /api/cash/open → 403; GET /api/reports → 403; POST /api/purchases → 403; PUT /api/products/1 → 403 |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-13_almacen-acciones-prohibidas-403.png](evidencias/2026-11-17_CP-13_almacen-acciones-prohibidas-403.png) |

### CP-14

**Vendedora sin permiso de caja**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de rosa@paso.pe (cash_access=0). |
| Pasos | 1. Enviar movimiento, cierre y apertura de caja a la API. 2. Revisar /api/bootstrap. 3. Abrir #/cash. |
| Datos de entrada | — |
| Resultado esperado | 403 en las tres operaciones; sin datos de caja; la ruta #/cash vuelve al Resumen. |
| Resultado obtenido | POST /api/cash/movements → 403; POST /api/cash/close → 403; POST /api/cash/open → 403. bootstrap sin datos de caja. #/cash muestra "Mi tienda / Resumen general". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-14_ruta-caja-redirige-a-resumen.png](evidencias/2026-11-17_CP-14_ruta-caja-redirige-a-resumen.png)<br>[2026-11-17_CP-14_vendedor-sin-caja-403.png](evidencias/2026-11-17_CP-14_vendedor-sin-caja-403.png) |

### CP-15

**Acceso por URL directa a un módulo no permitido**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesiones de vendedor y almacén. |
| Pasos | 1. Vendedor abre #/users. 2. Almacén abre #/reports. |
| Datos de entrada | — |
| Resultado esperado | Ambos son redirigidos al Resumen general. |
| Resultado obtenido | Vendedor en #/users ve "Mi tienda / Resumen general"; almacén en #/reports ve "Mi tienda / Resumen general". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-15_vendedor-url-usuarios-redirige.png](evidencias/2026-11-17_CP-15_vendedor-url-usuarios-redirige.png)<br>[2026-11-17_CP-15_almacen-url-reportes-redirige.png](evidencias/2026-11-17_CP-15_almacen-url-reportes-redirige.png) |

### CP-16

**Costos y totales de compra ocultos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesiones de vendedor y almacén. |
| Pasos | 1. Revisar productos en /api/bootstrap. 2. Revisar compras y el detalle de una compra como almacén. |
| Datos de entrada | — |
| Resultado esperado | Ni vendedor ni almacén reciben costos; almacén no recibe totales ni costos de compra. |
| Resultado obtenido | Costo visible a vendedor: false; a almacén: false; total de compra visible a almacén: false; costo en detalle de compra para almacén: false. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-16_costos-ocultos-vendedor-almacen.png](evidencias/2026-11-17_CP-16_costos-ocultos-vendedor-almacen.png) |

### CP-17

**Petición desde otro origen**

| Campo | Contenido |
| --- | --- |
| Requisito | RF01 |
| Caso crítico | Sí (permisos) |
| Precondición | Sesión de administrador. |
| Pasos | 1. Enviar POST /api/customers con la cookie válida y cabecera Origin externa. |
| Datos de entrada | Origin: http://sitio-externo.example |
| Resultado esperado | HTTP 403 "Origen de solicitud no permitido." |
| Resultado obtenido | HTTP 403 "Origen de solicitud no permitido.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-17_origen-externo-rechazado.png](evidencias/2026-11-17_CP-17_origen-externo-rechazado.png) |

### CP-18

**Crear variante con stock inicial**

| Campo | Contenido |
| --- | --- |
| Requisito | RF03 |
| Caso crítico | Sí (stock) |
| Precondición | Sesión de administrador; el SKU no existe. |
| Pasos | 1. Productos → Nuevo producto. 2. Completar el formulario. 3. Guardar. 4. Buscar "Campus". |
| Datos de entrada | SKU PASO-CAMPUS-40-AZUL · PASO · Campus académico · Urbanas · 40 · Azul · costo 90.00 · precio 150.00 · mínimo 2 · stock inicial 5 |
| Resultado esperado | La variante aparece con 5 pares, costo S/ 90 y precio S/ 150. |
| Resultado obtenido | "Producto guardado.". Variante id 13: stock 5, costo S/ 90, precio S/ 150, mínimo 2. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-18_productos-antes-sin-campus.png](evidencias/2026-11-17_CP-18_productos-antes-sin-campus.png)<br>[2026-11-17_CP-18_formulario-nueva-variante.png](evidencias/2026-11-17_CP-18_formulario-nueva-variante.png)<br>[2026-11-17_CP-18_productos-despues-campus-5-pares.png](evidencias/2026-11-17_CP-18_productos-despues-campus-5-pares.png) |

### CP-19

**SKU duplicado**

| Campo | Contenido |
| --- | --- |
| Requisito | RF03 |
| Caso crítico | No |
| Precondición | Existe PASO-CAMPUS-40-AZUL. |
| Pasos | 1. Nuevo producto con el mismo SKU en minúsculas. 2. Guardar. |
| Datos de entrada | paso-campus-40-azul |
| Resultado esperado | Se rechaza indicando que el SKU ya existe. |
| Resultado obtenido | SKU "paso-campus-40-azul": "Ya existe un registro con ese SKU o correo. Revisa los datos.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-19_sku-duplicado-rechazado.png](evidencias/2026-11-17_CP-19_sku-duplicado-rechazado.png) |

### CP-20

**Datos de producto inválidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF03 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Enviar el formulario vacío. 2. Enviar a la API siete altas con valores inválidos. |
| Datos de entrada | Precio 0, costo −5, precio 10.555, categoría "Sandalias", marca en blanco, stock inicial −3, precio "20" (texto) |
| Resultado esperado | El formulario no se envía; la API responde 400 con un mensaje por campo en cada caso. |
| Resultado obtenido | Formulario vacío: "Completa este campo". API: Precio 0 → 400 "Precio: ingresa un importe válido con hasta dos decimales."; Costo negativo → 400 "Costo: ingresa un importe válido con hasta dos decimales."; Precio con 3 decimales → 400 "Precio: ingresa un importe válido con hasta dos decimales."; Categoría no permitida → 400 "Categoría: selecciona una opción válida."; Marca vacía → 400 "Marca: ingresa un texto de 1 a 60 caracteres."; Stock inicial negativo → 400 "Stock inicial: debe ser un entero entre 0 y 100000."; Precio como texto → 400 "Precio: ingresa un importe válido con hasta dos decimales.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-20_formulario-vacio-bloqueado.png](evidencias/2026-11-17_CP-20_formulario-vacio-bloqueado.png)<br>[2026-11-17_CP-20_valores-invalidos-api.png](evidencias/2026-11-17_CP-20_valores-invalidos-api.png) |

### CP-21

**Editar precio de una variante**

| Campo | Contenido |
| --- | --- |
| Requisito | RF03 |
| Caso crítico | No |
| Precondición | Converse Chuck Taylor 37 con precio S/ 269. |
| Pasos | 1. Editar la variante. 2. Cambiar el precio. 3. Guardar. |
| Datos de entrada | Precio 279.00 |
| Resultado esperado | El precio cambia a S/ 279; el stock no se modifica desde Productos. |
| Resultado obtenido | Precio 269 → 279; stock sin cambios (3 → 3). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-21_converse-antes-269.png](evidencias/2026-11-17_CP-21_converse-antes-269.png)<br>[2026-11-17_CP-21_converse-despues-279.png](evidencias/2026-11-17_CP-21_converse-despues-279.png) |

### CP-22

**Desactivar variante**

| Campo | Contenido |
| --- | --- |
| Requisito | RF03 |
| Caso crítico | Sí (stock) |
| Precondición | Variante QA-INACT-41 activa con 2 pares. |
| Pasos | 1. Editarla y marcar Inactivo. 2. Ver la pestaña Inactivos. 3. Como almacén, intentar un ajuste. |
| Datos de entrada | Estado: Inactivo; ajuste +1 |
| Resultado esperado | Aparece en Inactivos; el ajuste se rechaza. |
| Resultado obtenido | Variante QA-INACT-41 listada en "Inactivos"; ajuste rechazado: HTTP 400 "El producto está inactivo.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-22_variante-en-inactivos.png](evidencias/2026-11-17_CP-22_variante-en-inactivos.png)<br>[2026-11-17_CP-22_ajuste-producto-inactivo.png](evidencias/2026-11-17_CP-22_ajuste-producto-inactivo.png) |

### CP-23

**Buscar existencias por SKU, modelo, color y talla**

| Campo | Contenido |
| --- | --- |
| Requisito | RF04 |
| Caso crítico | Sí (stock) |
| Precondición | Sesión de administrador; Inventario. |
| Pasos | 1. Escribir cada término en el buscador. 2. Contar filas. |
| Datos de entrada | NK-AF1 · Samba · Verde · 42 |
| Resultado esperado | Se muestran solo las variantes que coinciden; las cantidades coinciden con la base. |
| Resultado obtenido | Filas: SKU "NK-AF1" 3 (esperado 3); modelo "Samba" 2 (esp. 2); color "Verde" 2 (esp. 2); talla "42" 3 filas. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-23_busqueda-por-sku.png](evidencias/2026-11-17_CP-23_busqueda-por-sku.png)<br>[2026-11-17_CP-23_busqueda-por-modelo.png](evidencias/2026-11-17_CP-23_busqueda-por-modelo.png)<br>[2026-11-17_CP-23_busqueda-por-color.png](evidencias/2026-11-17_CP-23_busqueda-por-color.png)<br>[2026-11-17_CP-23_busqueda-por-talla.png](evidencias/2026-11-17_CP-23_busqueda-por-talla.png) |

### CP-24

**Alertas de stock bajo**

| Campo | Contenido |
| --- | --- |
| Requisito | RF04 |
| Caso crítico | Sí (stock) |
| Precondición | Inventario con variantes en o bajo su mínimo. |
| Pasos | 1. Abrir la pestaña Stock bajo. 2. Comparar con el contador del menú y la base. |
| Datos de entrada | — |
| Resultado esperado | Lista y contador muestran las variantes con stock ≤ mínimo. |
| Resultado obtenido | Pestaña Stock bajo: 3 filas; contador del menú: 3; según datos (stock ≤ mínimo): 3 (CV-CHK-37-W:3/4, NB-550-42-G:3/4, NK-AF1-42-W:5/5). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-24_stock-bajo.png](evidencias/2026-11-17_CP-24_stock-bajo.png) |

### CP-25

**Ajuste negativo con motivo (almacén)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF05 |
| Caso crítico | Sí (stock) |
| Precondición | Sesión de almacén; Puma Suede 40 con stock conocido. |
| Pasos | 1. Ajustar inventario. 2. Elegir variante, cantidad y motivo. 3. Registrar. 4. Ver Movimientos. |
| Datos de entrada | −1 · "Par deteriorado en exhibición" |
| Resultado esperado | El stock baja 1; el movimiento guarda cantidad, motivo y usuario. |
| Resultado obtenido | "Ajuste registrado.". Stock 16 → 15. Movimiento: -1, motivo "Par deteriorado en exhibición", usuario Diego Almacén. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-25_puma-antes-ajuste.png](evidencias/2026-11-17_CP-25_puma-antes-ajuste.png)<br>[2026-11-17_CP-25_formulario-ajuste.png](evidencias/2026-11-17_CP-25_formulario-ajuste.png)<br>[2026-11-17_CP-25_puma-despues-ajuste.png](evidencias/2026-11-17_CP-25_puma-despues-ajuste.png)<br>[2026-11-17_CP-25_movimiento-registrado.png](evidencias/2026-11-17_CP-25_movimiento-registrado.png) |

### CP-26

**Ajuste que dejaría stock negativo**

| Campo | Contenido |
| --- | --- |
| Requisito | RF05 |
| Caso crítico | Sí (stock) |
| Precondición | Converse 37 con 3 pares. |
| Pasos | 1. Ajuste de −99 con motivo. 2. Registrar. |
| Datos de entrada | −99 · "Salida excesiva QA" |
| Resultado esperado | Se rechaza; el stock no cambia. |
| Resultado obtenido | Converse (stock 3) con −99: "El ajuste dejaría el inventario con stock negativo.". Stock final 3. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-26_ajuste-stock-negativo-rechazado.png](evidencias/2026-11-17_CP-26_ajuste-stock-negativo-rechazado.png) |

### CP-27

**Ajuste sin motivo, cantidad 0 o decimal**

| Campo | Contenido |
| --- | --- |
| Requisito | RF05 |
| Caso crítico | Sí (stock) |
| Precondición | Sesión de almacén. |
| Pasos | 1. Formulario sin motivo. 2. API con motivo en blanco, cantidad 0 y 1.5. |
| Datos de entrada | Motivo "   " · cantidad 0 · cantidad 1.5 |
| Resultado esperado | El formulario no se envía; la API responde 400 en los tres casos. |
| Resultado obtenido | Formulario: "Completa este campo". API: Motivo con solo espacios → 400 "Motivo: ingresa un texto de 1 a 250 caracteres."; Cantidad 0 → 400 "La cantidad debe ser distinta de cero."; Cantidad decimal → 400 "Cantidad: debe ser un entero entre -100000 y 100000.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-27_motivo-vacio-bloqueado.png](evidencias/2026-11-17_CP-27_motivo-vacio-bloqueado.png)<br>[2026-11-17_CP-27_ajustes-invalidos-api.png](evidencias/2026-11-17_CP-27_ajustes-invalidos-api.png) |

### CP-28

**Alta y edición de proveedor**

| Campo | Contenido |
| --- | --- |
| Requisito | RF06 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Proveedores → Nuevo proveedor. 2. Guardar. 3. Editar el teléfono. |
| Datos de entrada | Calzados del Norte SAC · 20444444441 · 999 888 777 · compras@calzadosnorte.example · Julia Paredes → teléfono 999 888 000 |
| Resultado esperado | Proveedor creado y editado. |
| Resultado obtenido | "Proveedor guardado.". Proveedor id 4 con RUC 20444444441; edición de teléfono 999 888 777 → 999 888 000. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-28_proveedores-antes.png](evidencias/2026-11-17_CP-28_proveedores-antes.png)<br>[2026-11-17_CP-28_proveedores-despues.png](evidencias/2026-11-17_CP-28_proveedores-despues.png)<br>[2026-11-17_CP-28_proveedor-editado.png](evidencias/2026-11-17_CP-28_proveedor-editado.png) |

### CP-29

**Proveedor con datos inválidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF06 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Formulario con correo sin @. 2. API con nombre vacío y correo inválido. |
| Datos de entrada | correo-sin-arroba |
| Resultado esperado | El formulario no se envía; la API responde 400. |
| Resultado obtenido | Formulario: "Incluye un signo "@" en la dirección de correo electrónico. La dirección "correo-sin-arroba" no incluye el signo "@".". API: Nombre vacío → 400 "Nombre: ingresa un texto de 1 a 120 caracteres."; Correo inválido → 400 "Ingresa un correo electrónico válido.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-29_correo-invalido-bloqueado.png](evidencias/2026-11-17_CP-29_correo-invalido-bloqueado.png)<br>[2026-11-17_CP-29_proveedor-invalido-api.png](evidencias/2026-11-17_CP-29_proveedor-invalido-api.png) |

### CP-30

**Compra pendiente no cambia el stock**

| Campo | Contenido |
| --- | --- |
| Requisito | RF06 |
| Caso crítico | Sí (stock) |
| Precondición | Campus con 5 pares; proveedor CP-28. |
| Pasos | 1. Compras → Nueva compra. 2. Elegir proveedor y variante. 3. Guardar. 4. Revisar Inventario. |
| Datos de entrada | 3 pares × S/ 90.00 · nota "Reposición Campus" |
| Resultado esperado | Total S/ 270.00, estado Por recibir; Campus sigue con 5 pares. |
| Resultado obtenido | Total mostrado S/ 270.00; "Compra registrada. Pendiente de recepción.". Compra C-0002: total S/ 270, estado pending. Stock Campus 5 → 5. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-30_inventario-antes-campus-5.png](evidencias/2026-11-17_CP-30_inventario-antes-campus-5.png)<br>[2026-11-17_CP-30_formulario-compra-total-270.png](evidencias/2026-11-17_CP-30_formulario-compra-total-270.png)<br>[2026-11-17_CP-30_compra-por-recibir.png](evidencias/2026-11-17_CP-30_compra-por-recibir.png)<br>[2026-11-17_CP-30_inventario-despues-sigue-5.png](evidencias/2026-11-17_CP-30_inventario-despues-sigue-5.png) |

### CP-31

**Compra con varias líneas**

| Campo | Contenido |
| --- | --- |
| Requisito | RF06 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Nueva compra. 2. Dos líneas. 3. Guardar. |
| Datos de entrada | Asics Gel-1130 42: 2 × 230.00 · New Balance 550 42: 4 × 285.50 |
| Resultado esperado | Total S/ 1 602.00 y 6 pares, igual en pantalla y en la base. |
| Resultado obtenido | Total en pantalla S/ 1,602.00; guardado S/ 1602 (esperado 2×230 + 4×285.50 = 1 602.00), 6 pares. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-31_compra-dos-lineas.png](evidencias/2026-11-17_CP-31_compra-dos-lineas.png)<br>[2026-11-17_CP-31_compra-dos-lineas-registrada.png](evidencias/2026-11-17_CP-31_compra-dos-lineas-registrada.png) |

### CP-32

**Compras inválidas**

| Campo | Contenido |
| --- | --- |
| Requisito | RF06 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Formulario sin proveedor. 2. API: costo 0, sin líneas, variante repetida, variante inactiva, proveedor inexistente, cantidad 0. |
| Datos de entrada | Ver captura |
| Resultado esperado | El formulario no se envía; la API rechaza cada caso con 4xx y mensaje. |
| Resultado obtenido | Formulario sin proveedor: "Selecciona un elemento de la lista". API: Costo unitario 0 → 400 "Costo unitario: ingresa un importe válido con hasta dos decimales."; Sin líneas → 400 "Agrega entre 1 y 100 productos."; Misma variante en dos líneas → 400 "Combina las cantidades de un mismo producto en una sola línea."; Variante inactiva → 400 "La compra contiene un producto inactivo."; Proveedor inexistente → 404 "El registro no existe."; Cantidad 0 → 400 "Cantidad: debe ser un entero entre 1 y 10000.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-32_compra-sin-proveedor-bloqueada.png](evidencias/2026-11-17_CP-32_compra-sin-proveedor-bloqueada.png)<br>[2026-11-17_CP-32_compras-invalidas-api.png](evidencias/2026-11-17_CP-32_compras-invalidas-api.png) |

### CP-33

**Recepción de compra por almacén**

| Campo | Contenido |
| --- | --- |
| Requisito | RF07 |
| Caso crítico | Sí (stock) |
| Precondición | Compra C-0002 pendiente; Campus con 5 pares. |
| Pasos | 1. Como almacén, Compras → Recibir. 2. Confirmar. 3. Revisar Inventario y Movimientos. |
| Datos de entrada | C-0002 |
| Resultado esperado | Estado recibida; Campus pasa a 8; movimiento +3 "Recepción C-0002"; costo actualizado a S/ 90. |
| Resultado obtenido | "Mercadería recibida. Inventario actualizado.". Stock Campus 5 → 8; estado received; movimiento +3 "Recepción C-0002"; costo S/ 90. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-33_almacen-compras-pendientes.png](evidencias/2026-11-17_CP-33_almacen-compras-pendientes.png)<br>[2026-11-17_CP-33_confirmar-recepcion.png](evidencias/2026-11-17_CP-33_confirmar-recepcion.png)<br>[2026-11-17_CP-33_compra-recibida.png](evidencias/2026-11-17_CP-33_compra-recibida.png)<br>[2026-11-17_CP-33_inventario-despues-campus-8.png](evidencias/2026-11-17_CP-33_inventario-despues-campus-8.png) |

### CP-34

**Segunda recepción de la misma compra**

| Campo | Contenido |
| --- | --- |
| Requisito | RF07 |
| Caso crítico | Sí (stock) |
| Precondición | C-0002 recibida. |
| Pasos | 1. Buscar el botón Recibir. 2. Enviar la recepción por API. |
| Datos de entrada | — |
| Resultado esperado | No hay botón; la API responde 409; el stock sigue en 8. |
| Resultado obtenido | Botón "Recibir" visible: false. API: HTTP 409 "Esta compra ya fue recibida.". Stock se mantiene en 8. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-34_sin-boton-recibir.png](evidencias/2026-11-17_CP-34_sin-boton-recibir.png)<br>[2026-11-17_CP-34_segunda-recepcion-409.png](evidencias/2026-11-17_CP-34_segunda-recepcion-409.png) |

### CP-35

**Recepción de compra con dos líneas**

| Campo | Contenido |
| --- | --- |
| Requisito | RF07 |
| Caso crítico | Sí (stock) |
| Precondición | Compra de CP-31 pendiente. |
| Pasos | 1. Como administrador, Recibir y confirmar. |
| Datos de entrada | — |
| Resultado esperado | Asics +2 y New Balance +4; costo de New Balance actualizado a S/ 285.50. |
| Resultado obtenido | Asics Gel-1130 42: 5 → 7; New Balance 550 42: 3 → 7; costo NB actualizado a S/ 285.5. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-35_stock-despues-recepcion-dos-lineas.png](evidencias/2026-11-17_CP-35_stock-despues-recepcion-dos-lineas.png) |

### CP-36

**Recepción de una variante desactivada después de comprarla (riesgo adicional)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF07 |
| Caso crítico | Sí (stock) |
| Precondición | Variante activa QA-DESACT-RECEP con 1 par. |
| Pasos | 1. Registrar compra de 4 pares. 2. Desactivar la variante. 3. Recibir la compra. |
| Datos de entrada | 4 pares × S/ 50 |
| Resultado esperado | La recepción se rechaza o advierte, igual que el alta de compras rechaza variantes inactivas (CP-32). |
| Resultado obtenido | La recepción responde HTTP 201; la variante inactiva queda con stock 5 (activo=0). El alta de compras sí rechaza variantes inactivas (CP-32), pero la recepción no lo comprueba. |
| Estado | **Fallido** |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-36_recepcion-de-variante-inactiva.png](evidencias/2026-11-17_CP-36_recepcion-de-variante-inactiva.png) |

### CP-37

**Venta en efectivo de 2 pares (vendedor)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF08 |
| Caso crítico | Sí (ventas) |
| Precondición | Caja del día abierta; Campus con 8 pares; sesión de ventas@paso.pe. |
| Pasos | 1. Capturar inventario y caja. 2. Nueva venta, buscar Campus, agregar 2. 3. Pago Efectivo, Cliente general. 4. Confirmar. 5. Revisar inventario y caja. |
| Datos de entrada | 2 × Campus académico · Efectivo |
| Resultado esperado | Total S/ 300.00; constancia generada; stock 8 → 6; efectivo esperado +S/ 300.00. |
| Resultado obtenido | Total en carrito S/ 300.00. Venta V-0033 S/ 300, efectivo. Stock 8 → 6. Efectivo esperado S/ 988 → S/ 1288 (+300). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-37_antes-inventario-campus-8.png](evidencias/2026-11-17_CP-37_antes-inventario-campus-8.png)<br>[2026-11-17_CP-37_antes-caja.png](evidencias/2026-11-17_CP-37_antes-caja.png)<br>[2026-11-17_CP-37_carrito-2-pares-300.png](evidencias/2026-11-17_CP-37_carrito-2-pares-300.png)<br>[2026-11-17_CP-37_constancia-generada.png](evidencias/2026-11-17_CP-37_constancia-generada.png)<br>[2026-11-17_CP-37_despues-inventario-campus-6.png](evidencias/2026-11-17_CP-37_despues-inventario-campus-6.png)<br>[2026-11-17_CP-37_despues-caja-mas-300.png](evidencias/2026-11-17_CP-37_despues-caja-mas-300.png) |

### CP-38

**Venta con tarjeta a cliente registrado**

| Campo | Contenido |
| --- | --- |
| Requisito | RF08 |
| Caso crítico | Sí (ventas) |
| Precondición | Cliente Lucía Paredes (CP-49). |
| Pasos | 1. Nueva venta: Samba OG 39 × 1. 2. Cliente y pago Tarjeta. 3. Confirmar. 4. Revisar caja. |
| Datos de entrada | Samba OG 39 · Tarjeta · Lucía Paredes |
| Resultado esperado | La venta se registra con el cliente; el stock baja 1; el efectivo esperado no cambia. |
| Resultado obtenido | V-0034 tarjeta S/ 429, cliente Lucía Paredes. Stock Samba 39 13 → 12. Efectivo esperado S/ 1288 → S/ 1288. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-38_carrito-tarjeta-cliente-registrado.png](evidencias/2026-11-17_CP-38_carrito-tarjeta-cliente-registrado.png)<br>[2026-11-17_CP-38_constancia-tarjeta.png](evidencias/2026-11-17_CP-38_constancia-tarjeta.png)<br>[2026-11-17_CP-38_caja-sin-cambio-tras-tarjeta.png](evidencias/2026-11-17_CP-38_caja-sin-cambio-tras-tarjeta.png) |

### CP-39

**Venta por transferencia con dos variantes**

| Campo | Contenido |
| --- | --- |
| Requisito | RF08 |
| Caso crítico | Sí (ventas) |
| Precondición | Caja abierta. |
| Pasos | 1. Agregar Puma Suede ×1 y Runfalcon ×2. 2. Transferencia. 3. Confirmar. |
| Datos de entrada | Puma Suede 40 ×1 · Runfalcon 5 41 ×2 |
| Resultado esperado | Total = 299 + 2 × 249 = S/ 797; cada stock baja; el efectivo no cambia. |
| Resultado obtenido | Carrito S/ 797.00; venta S/ 797 (esperado 299 + 2 × 249 = 797). Stock Puma 15→14, Runfalcon 14→12. Efectivo sin cambio: S/ 1288. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-39_carrito-dos-variantes-transferencia.png](evidencias/2026-11-17_CP-39_carrito-dos-variantes-transferencia.png)<br>[2026-11-17_CP-39_constancia-transferencia.png](evidencias/2026-11-17_CP-39_constancia-transferencia.png) |

### CP-40

**El carrito limita la cantidad al stock**

| Campo | Contenido |
| --- | --- |
| Requisito | RF09 |
| Caso crítico | Sí (ventas) |
| Precondición | Converse 37 con 3 pares. |
| Pasos | 1. Pulsar la variante 4 veces. 2. Quitar todos los pares. 3. Confirmar con el carrito vacío. |
| Datos de entrada | 4 clics sobre Chuck Taylor |
| Resultado esperado | La cantidad no pasa de 3 y se avisa; con el carrito vacío no se confirma. |
| Resultado obtenido | Stock 3: tras 4 clics la cantidad queda en 3 y aparece "Ya agregaste todos los pares disponibles.". Al quitar todos, líneas=0; confirmar vacío: "Agrega al menos un producto a la venta.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-40_carrito-limita-al-stock.png](evidencias/2026-11-17_CP-40_carrito-limita-al-stock.png)<br>[2026-11-17_CP-40_carrito-vacio-no-confirma.png](evidencias/2026-11-17_CP-40_carrito-vacio-no-confirma.png) |

### CP-41

**Venta con una línea sin stock: reversión completa**

| Campo | Contenido |
| --- | --- |
| Requisito | RF09 |
| Caso crítico | Sí (ventas) |
| Precondición | Campus 6, Chuck Taylor 3. |
| Pasos | 1. Enviar venta con Campus ×1 y Chuck Taylor ×99. 2. Comparar antes y después. |
| Datos de entrada | request_id qa-sin-stock-1 |
| Resultado esperado | HTTP 400; no se registra venta; ningún stock ni la caja cambian. |
| Resultado obtenido | HTTP 400 "Stock insuficiente para Chuck Taylor, talla 37. Disponible: 3.". Ventas 35→35; stock Campus 6→6; efectivo sin cambio. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-41_venta-sin-stock-rollback.png](evidencias/2026-11-17_CP-41_venta-sin-stock-rollback.png) |

### CP-42

**Reintento con el mismo identificador**

| Campo | Contenido |
| --- | --- |
| Requisito | RF09 |
| Caso crítico | Sí (ventas) |
| Precondición | Sesión de vendedor. |
| Pasos | 1. Confirmar una venta. 2. Repetir la misma petición. 3. Reusar el ID con otra cantidad. |
| Datos de entrada | request_id qa-idem-001 · Puma Suede ×1 tarjeta |
| Resultado esperado | Una sola venta; el reintento devuelve la misma; el ID con otro contenido da 409; el stock baja solo 1. |
| Resultado obtenido | 1.ª: HTTP 201 id 36; 2.ª: HTTP 201 mismo id, repeated=true; con otra cantidad: HTTP 409 "Este identificador ya corresponde a otra venta.". Stock Puma bajó solo 1 par. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-42_reintento-no-duplica.png](evidencias/2026-11-17_CP-42_reintento-no-duplica.png) |

### CP-43

**Precio y total manipulados desde el navegador**

| Campo | Contenido |
| --- | --- |
| Requisito | RF08 |
| Caso crítico | Sí (ventas) |
| Precondición | Runfalcon a S/ 249. |
| Pasos | 1. Enviar venta con unit_price y total de 0.01. |
| Datos de entrada | "unit_price":1, "total":1 |
| Resultado esperado | El servidor calcula S/ 249 con el precio guardado. |
| Resultado obtenido | El servidor registra S/ 249 (precio real 249), no S/ 0.01. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-43_precio-manipulado-ignorado.png](evidencias/2026-11-17_CP-43_precio-manipulado-ignorado.png) |

### CP-44

**Datos de venta inválidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF08 |
| Caso crítico | Sí (ventas) |
| Precondición | Sesión de vendedor. |
| Pasos | 1. Enviar a la API: medio de pago desconocido, cantidad negativa, producto y cliente inexistentes, sin request_id. |
| Datos de entrada | Ver captura |
| Resultado esperado | Cada caso se rechaza con 4xx y un mensaje. |
| Resultado obtenido | Medio de pago "crypto" → 400 "Medio de pago: selecciona una opción válida."; Cantidad negativa → 400 "Cantidad: debe ser un entero entre 1 y 10000."; Producto inexistente → 404 "El registro no existe."; Cliente inexistente → 404 "El registro no existe."; Sin request_id → 400 "Identificador de operación: ingresa un texto de 1 a 80 caracteres." |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-44_ventas-invalidas-api.png](evidencias/2026-11-17_CP-44_ventas-invalidas-api.png) |

### CP-45

**Variante inactiva no se puede vender**

| Campo | Contenido |
| --- | --- |
| Requisito | RF09 |
| Caso crítico | Sí (ventas) |
| Precondición | QA-INACT-41 inactiva con 2 pares. |
| Pasos | 1. Buscarla en el punto de venta. 2. Enviar la venta por API. |
| Datos de entrada | — |
| Resultado esperado | No aparece en el punto de venta; la API la rechaza. |
| Resultado obtenido | Resultados en el punto de venta: 0. API: HTTP 400 "Stock insuficiente para Inactivo QA, talla 40. Disponible: 0." (el mensaje habla de stock insuficiente aunque la causa es que está inactiva; la variante tiene 2 pares). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-45_inactiva-no-aparece-en-pos.png](evidencias/2026-11-17_CP-45_inactiva-no-aparece-en-pos.png)<br>[2026-11-17_CP-45_venta-inactiva-api.png](evidencias/2026-11-17_CP-45_venta-inactiva-api.png) |

### CP-46

**Constancia consultable e imprimible**

| Campo | Contenido |
| --- | --- |
| Requisito | RF10 |
| Caso crítico | Sí (ventas) |
| Precondición | Venta de CP-37. |
| Pasos | 1. En Ventas abrir la constancia. 2. Vista de impresión. 3. Guardar como PDF con Chrome. |
| Datos de entrada | V-0033 |
| Resultado esperado | Muestra número, fecha, cliente, vendedor, medio, detalle, total y la leyenda sin valor tributario; al imprimir solo sale la constancia. |
| Resultado obtenido | Constancia contiene número, cliente, vendedora, medio de pago, variante, total S/ 300.00 y la leyenda "Constancia interna sin valor de comprobante tributario". En vista de impresión el menú lateral se oculta: true. PDF generado por Chrome: 2026-11-17_CP-46_constancia-guardada-como.pdf. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-46_constancia-reabierta-desde-ventas.png](evidencias/2026-11-17_CP-46_constancia-reabierta-desde-ventas.png)<br>[2026-11-17_CP-46_vista-de-impresion.png](evidencias/2026-11-17_CP-46_vista-de-impresion.png)<br>[2026-11-17_CP-46_constancia-guardada-como.pdf](evidencias/2026-11-17_CP-46_constancia-guardada-como.pdf) |

### CP-47

**La constancia conserva los datos de la operación**

| Campo | Contenido |
| --- | --- |
| Requisito | RF10 |
| Caso crítico | Sí (ventas) |
| Precondición | Venta V-0034 (Samba OG, Lucía Paredes, S/ 429). |
| Pasos | 1. Renombrar la variante y cambiar su precio. 2. Renombrar el cliente. 3. Reabrir la constancia. |
| Datos de entrada | Samba OG Edición 2027 · S/ 499 · Lucía Paredes Ríos |
| Resultado esperado | La constancia mantiene "Samba OG", S/ 429.00 y "Lucía Paredes". |
| Resultado obtenido | Tras renombrar la variante a "Samba OG Edición 2027" (S/ 499) y el cliente a "Lucía Paredes Ríos", la constancia V-0034 sigue mostrando "Samba OG", S/ 429.00 y "Lucía Paredes". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-47_constancia-conserva-datos-originales.png](evidencias/2026-11-17_CP-47_constancia-conserva-datos-originales.png) |

### CP-48

**Cambio de precio con el carrito abierto (riesgo adicional)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF08 |
| Caso crítico | Sí (ventas) |
| Precondición | Base temporal nueva, recién creada (solo datos iniciales). Caja del día abierta. Nike Dunk Low 39 a S/ 449.00 con 10 pares. Vendedor (ventas@paso.pe) y administrador con sesión en navegadores distintos. |
| Pasos | 1. Vendedor: Nueva venta, agregar Dunk Low ×1 y elegir Efectivo. 2. Administrador: Productos → editar Dunk Low → precio 489.00 → Guardar. 3. Vendedor: sin tocar el carrito, revisar el total. 4. Vendedor: Confirmar venta. 5. Administrador: revisar Caja. |
| Datos de entrada | Nike Dunk Low 39 ×1 · Cliente general · Medio de pago: Efectivo (elegido en el paso 1, sin cambios después) · Precio nuevo: S/ 489.00 |
| Resultado esperado | Antes de registrar, el sistema avisa que el precio cambió y muestra el nuevo total, o rechaza la venta para que el vendedor la revise. No se registra un importe distinto del que el vendedor ve en pantalla. |
| Resultado obtenido | Ejecución 2 (17/11/2026, 17:17). Paso 1: el carrito muestra Efectivo y "Total a cobrar S/ 449.00". Paso 2: el administrador guarda el precio S/ 489.00 ("Producto guardado."). Paso 3: el carrito sigue mostrando Efectivo y S/ 449.00, sin ningún aviso. Paso 4: al confirmar no aparece aviso ni error; se registra la venta V-0033 de la base nueva (no confundir con la V-0033 de CP-37, de la otra base) en efectivo por S/ 489.00 (precio unitario S/ 489.00). Paso 5: el efectivo esperado de caja pasa de S/ 988.00 a S/ 1 477.00 (+S/ 489.00); el stock pasa de 10 a 9. El defecto se reproduce. |
| Estado | **Fallido** |
| Fecha | 17/11/2026 |
| Ejecuciones anteriores | Ejecución 1 (17/11/2026, 16:50, base temporal compartida con los demás casos). El script tomó la captura del carrito con el medio de pago por defecto (Efectivo). Después, sin registrarlo en el caso, cambió el medio de pago a Tarjeta, justo después del cambio de precio por API y antes de confirmar. Las dos capturas son de la misma venta (V-0038, tarjeta, S/ 489.00), pero el cambio de medio de pago no estaba documentado y el cambio de precio no tenía captura. Por eso el caso se repitió el mismo día sobre una base nueva, con un solo medio de pago. Las capturas originales se conservan con el sufijo _ejecucion1.<br>Capturas: [2026-11-17_CP-48_carrito-muestra-precio-anterior_ejecucion1.png](evidencias/2026-11-17_CP-48_carrito-muestra-precio-anterior_ejecucion1.png), [2026-11-17_CP-48_constancia-cobra-precio-nuevo_ejecucion1.png](evidencias/2026-11-17_CP-48_constancia-cobra-precio-nuevo_ejecucion1.png) |
| Captura | [2026-11-17_CP-48_paso0-caja-antes-de-la-venta.png](evidencias/2026-11-17_CP-48_paso0-caja-antes-de-la-venta.png)<br>[2026-11-17_CP-48_paso1-carrito-efectivo-449.png](evidencias/2026-11-17_CP-48_paso1-carrito-efectivo-449.png)<br>[2026-11-17_CP-48_paso2-administrador-cambia-precio-489.png](evidencias/2026-11-17_CP-48_paso2-administrador-cambia-precio-489.png)<br>[2026-11-17_CP-48_paso2-producto-guardado-489.png](evidencias/2026-11-17_CP-48_paso2-producto-guardado-489.png)<br>[2026-11-17_CP-48_paso3-carrito-sin-cambios-antes-de-confirmar.png](evidencias/2026-11-17_CP-48_paso3-carrito-sin-cambios-antes-de-confirmar.png)<br>[2026-11-17_CP-48_paso4-constancia-final.png](evidencias/2026-11-17_CP-48_paso4-constancia-final.png)<br>[2026-11-17_CP-48_paso5-caja-despues-de-la-venta.png](evidencias/2026-11-17_CP-48_paso5-caja-despues-de-la-venta.png) |

### CP-49

**Alta de cliente (vendedor)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF13 |
| Caso crítico | No |
| Precondición | Sesión de ventas@paso.pe. |
| Pasos | 1. Clientes → Nuevo cliente. 2. Completar. 3. Guardar. |
| Datos de entrada | Lucía Paredes · 75678901 · 987 654 321 · lucia.paredes@correo.example |
| Resultado esperado | Cliente guardado y visible en la lista. |
| Resultado obtenido | Vendedor registra cliente: "Cliente guardado.". Id 6, DNI 75678901, correo lucia.paredes@correo.example. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-49_clientes-antes.png](evidencias/2026-11-17_CP-49_clientes-antes.png)<br>[2026-11-17_CP-49_formulario-cliente.png](evidencias/2026-11-17_CP-49_formulario-cliente.png)<br>[2026-11-17_CP-49_clientes-despues.png](evidencias/2026-11-17_CP-49_clientes-despues.png) |

### CP-50

**Edición de cliente**

| Campo | Contenido |
| --- | --- |
| Requisito | RF13 |
| Caso crítico | No |
| Precondición | Cliente de CP-49. |
| Pasos | 1. Editar el teléfono. 2. Guardar. |
| Datos de entrada | 987 000 111 |
| Resultado esperado | El teléfono se actualiza. |
| Resultado obtenido | "Cliente guardado.". Teléfono 987 654 321 → 987 000 111. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-50_cliente-editado.png](evidencias/2026-11-17_CP-50_cliente-editado.png) |

### CP-51

**Cliente con datos inválidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF13 |
| Caso crítico | No |
| Precondición | Sesión de vendedor. |
| Pasos | 1. Formulario sin nombre. 2. API: nombre en blanco, correo inválido, documento de 25 caracteres, cliente inexistente. |
| Datos de entrada | Ver captura |
| Resultado esperado | El formulario no se envía; la API responde 4xx con mensaje. |
| Resultado obtenido | Formulario: "Completa este campo". API: Nombre vacío → 400 "Nombre: ingresa un texto de 1 a 120 caracteres."; Correo inválido → 400 "Ingresa un correo electrónico válido."; Documento de 25 caracteres → 400 "Documento: ingresa un texto de 1 a 20 caracteres."; Editar cliente inexistente → 404 "El registro no existe.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-51_cliente-sin-nombre-bloqueado.png](evidencias/2026-11-17_CP-51_cliente-sin-nombre-bloqueado.png)<br>[2026-11-17_CP-51_cliente-invalido-api.png](evidencias/2026-11-17_CP-51_cliente-invalido-api.png) |

### CP-52

**Nombre con código HTML (riesgo adicional)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF13 |
| Caso crítico | No |
| Precondición | Sesión de vendedor. |
| Pasos | 1. Registrar un cliente cuyo nombre contiene una etiqueta img con onerror. 2. Ver la lista. |
| Datos de entrada | <img src=x onerror=…>Cliente HTML |
| Resultado esperado | El nombre se muestra como texto; no se ejecuta código. |
| Resultado obtenido | Cliente guardado (HTTP 201); en la tabla el nombre aparece como texto literal; imágenes inyectadas: 0; título de la página: "Clientes · PASO ERP". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-52_nombre-con-html-se-muestra-como-texto.png](evidencias/2026-11-17_CP-52_nombre-con-html-se-muestra-como-texto.png) |

### CP-53

**Ingreso de efectivo**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja del día abierta; vendedor con permiso. |
| Pasos | 1. Caja → Registrar movimiento. 2. Ingreso. 3. Registrar. |
| Datos de entrada | S/ 50.00 · "Sencillo adicional para vuelto" |
| Resultado esperado | El efectivo esperado sube S/ 50.00. |
| Resultado obtenido | "Movimiento registrado.". Efectivo esperado S/ 1288.00 → S/ 1338.00. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-53_caja-antes-ingreso.png](evidencias/2026-11-17_CP-53_caja-antes-ingreso.png)<br>[2026-11-17_CP-53_formulario-ingreso.png](evidencias/2026-11-17_CP-53_formulario-ingreso.png)<br>[2026-11-17_CP-53_caja-despues-ingreso-mas-50.png](evidencias/2026-11-17_CP-53_caja-despues-ingreso-mas-50.png) |

### CP-54

**Egreso de efectivo**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja abierta. |
| Pasos | 1. Registrar movimiento tipo Egreso. |
| Datos de entrada | S/ 20.00 · "Movilidad de mercadería" |
| Resultado esperado | El efectivo esperado baja S/ 20.00. |
| Resultado obtenido | "Movimiento registrado.". Efectivo esperado S/ 1338.00 → S/ 1318.00. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-54_caja-despues-egreso-menos-20.png](evidencias/2026-11-17_CP-54_caja-despues-egreso-menos-20.png) |

### CP-55

**Egreso mayor al efectivo disponible**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Esperado S/ 1 318.00. |
| Pasos | 1. Registrar un egreso de S/ 1 319.00. |
| Datos de entrada | S/ 1 319.00 |
| Resultado esperado | Se rechaza; el esperado no cambia. |
| Resultado obtenido | Egreso de S/ 1319.00 con S/ 1318.00 disponibles: "El egreso supera el efectivo disponible en caja.". Esperado sin cambio (S/ 1318.00). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-55_egreso-excesivo-rechazado.png](evidencias/2026-11-17_CP-55_egreso-excesivo-rechazado.png) |

### CP-56

**Movimientos de caja inválidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja abierta. |
| Pasos | 1. Enviar a la API: importe 0, negativo, con 3 decimales, motivo vacío, tipo "sale" manual, segunda apertura. |
| Datos de entrada | Ver captura |
| Resultado esperado | Cada caso se rechaza con 4xx. |
| Resultado obtenido | Importe 0 → 400 "Importe: ingresa un importe válido con hasta dos decimales."; Importe negativo → 400 "Importe: ingresa un importe válido con hasta dos decimales."; Importe con 3 decimales → 400 "Importe: ingresa un importe válido con hasta dos decimales."; Motivo vacío → 400 "Motivo: ingresa un texto de 1 a 250 caracteres."; Tipo "sale" manual → 400 "Tipo de movimiento: selecciona una opción válida."; Abrir caja ya abierta → 409 "Ya hay una caja abierta." |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-56_movimientos-caja-invalidos.png](evidencias/2026-11-17_CP-56_movimientos-caja-invalidos.png) |

### CP-57

**Cierre cuadrado y fórmula del esperado**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja abierta con ventas en efectivo, un ingreso y un egreso. |
| Pasos | 1. Calcular fondo + ventas en efectivo + ingresos − egresos. 2. Cerrar caja contando el esperado. 3. Revisar historial. |
| Datos de entrada | Contado = esperado (S/ 1 318.00) |
| Resultado esperado | La fórmula coincide con el esperado; diferencia S/ 0.00 guardada en el historial. |
| Resultado obtenido | Fondo S/ 200.00 + ventas en efectivo S/ 1088.00 + ingresos S/ 50.00 − egresos S/ 20.00 = S/ 1318.00; el sistema muestra S/ 1318.00. Cierre: "Tu caja está cuadrada.Esperado: S/ 1,318.00Contado: S/ 1,318.00Diferencia: S/ 0.00". Historial: esperado S/ 1318.00, contado S/ 1318.00, diferencia S/ 0.00. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-57_caja-antes-cierre.png](evidencias/2026-11-17_CP-57_caja-antes-cierre.png)<br>[2026-11-17_CP-57_formulario-cierre.png](evidencias/2026-11-17_CP-57_formulario-cierre.png)<br>[2026-11-17_CP-57_cierre-diferencia-cero.png](evidencias/2026-11-17_CP-57_cierre-diferencia-cero.png)<br>[2026-11-17_CP-57_historial-cierre.png](evidencias/2026-11-17_CP-57_historial-cierre.png) |

### CP-58

**Vender con la caja cerrada**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja cerrada. |
| Pasos | 1. Vendedor autorizado pulsa Nueva venta. 2. Vendedora sin permiso pulsa Nueva venta. 3. Venta por API. |
| Datos de entrada | — |
| Resultado esperado | No se abre el carrito: al autorizado lo lleva a Caja con aviso; a la no autorizada le indica avisar; la API responde 400. |
| Resultado obtenido | Vendedor autorizado: "La caja de hoy debe estar abierta para registrar una venta." y se abre "Mi tienda / Caja". Vendedora sin permiso: "La caja de hoy debe estar abierta para registrar una venta. Avisa a quien gestiona la caja.". API: HTTP 400 "La caja de hoy debe estar abierta para registrar una venta.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-58_vendedor-con-permiso-redirigido-a-caja.png](evidencias/2026-11-17_CP-58_vendedor-con-permiso-redirigido-a-caja.png)<br>[2026-11-17_CP-58_vendedor-sin-permiso-aviso.png](evidencias/2026-11-17_CP-58_vendedor-sin-permiso-aviso.png)<br>[2026-11-17_CP-58_venta-caja-cerrada-api.png](evidencias/2026-11-17_CP-58_venta-caja-cerrada-api.png) |

### CP-59

**Apertura de caja**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja cerrada; sesión de administrador. |
| Pasos | 1. Caja → Abrir caja. 2. Intentar abrir otra por API. 3. Fondo negativo. |
| Datos de entrada | Fondo S/ 150.00 · segunda apertura S/ 50 · fondo −1 |
| Resultado esperado | Caja abierta con esperado S/ 150; segunda apertura 409; fondo negativo 400. |
| Resultado obtenido | "Caja abierta.". Caja id 8: fondo S/ 150.00, esperado S/ 150.00. Segunda apertura: HTTP 409 "Ya hay una caja abierta."; fondo negativo: HTTP 400. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-59_caja-cerrada-antes-apertura.png](evidencias/2026-11-17_CP-59_caja-cerrada-antes-apertura.png)<br>[2026-11-17_CP-59_caja-abierta-fondo-150.png](evidencias/2026-11-17_CP-59_caja-abierta-fondo-150.png)<br>[2026-11-17_CP-59_segunda-apertura-rechazada.png](evidencias/2026-11-17_CP-59_segunda-apertura-rechazada.png) |

### CP-60

**Venta en efectivo de vendedora sin permiso de caja**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja abierta por el administrador; sesión de Rosa. |
| Pasos | 1. Rosa vende Runfalcon ×1 en efectivo. 2. El administrador revisa Caja. |
| Datos de entrada | Runfalcon 41 · Efectivo |
| Resultado esperado | La venta se registra a nombre de Rosa y el efectivo esperado sube S/ 249. |
| Resultado obtenido | V-0039 atendida por Rosa Quispe, S/ 249.00 en efectivo. Esperado de caja S/ 150.00 → S/ 399.00. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-60_venta-de-vendedora-sin-permiso.png](evidencias/2026-11-17_CP-60_venta-de-vendedora-sin-permiso.png)<br>[2026-11-17_CP-60_caja-registra-la-venta.png](evidencias/2026-11-17_CP-60_caja-registra-la-venta.png) |

### CP-61

**Conceder y retirar permiso de caja**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (permisos) |
| Precondición | Rosa sin permiso y con sesión abierta. |
| Pasos | 1. Administrador asigna "Autorizado". 2. Rosa usa su sesión. 3. Rosa vuelve a ingresar. 4. Se retira el permiso. |
| Datos de entrada | Permiso de caja: Autorizado → Sin acceso |
| Resultado esperado | Cada cambio cierra su sesión; al reingresar con permiso ve Caja. |
| Resultado obtenido | Al conceder el permiso la sesión abierta de Rosa recibe HTTP 401; al volver a entrar su menú es: Resumen general, Productos, Inventario, Ventas, Clientes, Caja. Al retirarlo, su sesión recibe HTTP 401. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-61_conceder-permiso-caja.png](evidencias/2026-11-17_CP-61_conceder-permiso-caja.png)<br>[2026-11-17_CP-61_vendedora-ve-caja-tras-reingresar.png](evidencias/2026-11-17_CP-61_vendedora-ve-caja-tras-reingresar.png) |

### CP-62

**Cierre con faltante**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja abierta con esperado S/ 399.00. |
| Pasos | 1. Cerrar caja contando S/ 10.50 menos. |
| Datos de entrada | Contado S/ 388.50 |
| Resultado esperado | Se informa y guarda una diferencia de −S/ 10.50. |
| Resultado obtenido | Esperado S/ 399.00, contado S/ 388.50: "Hay una diferencia registrada.Esperado: S/ 399.00Contado: S/ 388.50Diferencia: -S/ 10.50". Historial: diferencia S/ -10.50. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-62_cierre-con-faltante.png](evidencias/2026-11-17_CP-62_cierre-con-faltante.png) |

### CP-63

**Caja abierta de un día anterior**

| Campo | Contenido |
| --- | --- |
| Requisito | RF11 |
| Caso crítico | Sí (caja) |
| Precondición | Caja abierta; QA cambia su fecha de apertura a ayer en la base temporal. |
| Pasos | 1. Consultar disponibilidad. 2. Venta y movimiento por API. 3. Nueva venta en pantalla. 4. Cerrar la caja antigua y abrir la de hoy. |
| Datos de entrada | opened_at = hace 24 h |
| Resultado esperado | Ventas y movimientos se rechazan pidiendo cerrar y abrir la caja de hoy; el cierre de la antigua y la nueva apertura se permiten. |
| Resultado obtenido | Disponibilidad: ready=false "La caja pertenece a otra fecha. Debe cerrarse y abrirse la caja de hoy.". Venta: 400; movimiento: 400 "Cierra la caja anterior y abre la caja de hoy."; interfaz: "La caja pertenece a otra fecha. Debe cerrarse y abrirse la caja de hoy.". Cerrar la caja antigua: 201; abrir la de hoy con S/ 200: 201. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-63_caja-de-otro-dia-aviso.png](evidencias/2026-11-17_CP-63_caja-de-otro-dia-aviso.png)<br>[2026-11-17_CP-63_caja-de-otro-dia-api.png](evidencias/2026-11-17_CP-63_caja-de-otro-dia-api.png) |

### CP-64

**Ajuste final y trazabilidad de Campus**

| Campo | Contenido |
| --- | --- |
| Requisito | RF05 |
| Caso crítico | Sí (stock) |
| Precondición | Campus con 6 pares tras la venta. |
| Pasos | 1. Almacén ajusta −1. 2. Ver Movimientos de Campus. |
| Datos de entrada | −1 · "Par deteriorado" |
| Resultado esperado | Stock 5; movimientos en orden: inicial +5, compra +3, venta −2, ajuste −1. |
| Resultado obtenido | Movimientos de Campus en orden: initial +5, purchase +3, sale -2, adjustment -1. Suma = 5; stock actual 5. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-64_campus-antes-ajuste-6.png](evidencias/2026-11-17_CP-64_campus-antes-ajuste-6.png)<br>[2026-11-17_CP-64_campus-despues-ajuste-5.png](evidencias/2026-11-17_CP-64_campus-despues-ajuste-5.png)<br>[2026-11-17_CP-64_kardex-campus.png](evidencias/2026-11-17_CP-64_kardex-campus.png) |

### CP-65

**Stock igual a la suma de movimientos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF05 |
| Caso crítico | Sí (stock) |
| Precondición | Después de todas las operaciones. |
| Pasos | 1. Consulta de solo lectura a la base temporal: stock frente a Σ movimientos por variante. |
| Datos de entrada | 15 variantes |
| Resultado esperado | Ninguna diferencia. |
| Resultado obtenido | 15 variantes revisadas; diferencias: 0. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-65_stock-igual-a-movimientos.png](evidencias/2026-11-17_CP-65_stock-igual-a-movimientos.png) |

### CP-66

**Reporte del día: más vendidos y margen**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Ventas del día registradas. |
| Pasos | 1. Reportes: Desde = Hasta = hoy. 2. Aplicar período. 3. Ver Campus en Más vendidos. |
| Datos de entrada | 17/11/2026 – 17/11/2026 |
| Resultado esperado | Campus: 2 pares, S/ 300.00, margen S/ 120.00. |
| Resultado obtenido | Fila de Más vendidos: "PASO Campus académico40 / Azul2S/ 300.00S/ 120.00". API: 2 pares, ventas S/ 300.00, margen S/ 120.00 (esperado 2 × (150 − 90) = S/ 120.00). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-66_reporte-hoy-mas-vendidos.png](evidencias/2026-11-17_CP-66_reporte-hoy-mas-vendidos.png) |

### CP-67

**Totales del reporte frente a la base**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Reporte de hoy. |
| Pasos | 1. Comparar total, número de ventas, medios de pago, más vendidos, ventas diarias, pares y margen con consultas a la base. |
| Datos de entrada | — |
| Resultado esperado | Todos los valores coinciden. |
| Resultado obtenido | 12 ventas por S/ 4857.00 hoy. totals.sales = Σ ventas (BD): coincide; totals.count = n.º ventas (BD): coincide; Σ por medio de pago: coincide; n.º por medio de pago: coincide; Σ ingresos de Más vendidos: coincide; Σ ventas diarias: coincide; pares vendidos: coincide; margen bruto: coincide. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-66_reporte-hoy-mas-vendidos.png](evidencias/2026-11-17_CP-66_reporte-hoy-mas-vendidos.png)<br>[2026-11-17_CP-67_reporte-cuadra-con-ventas.png](evidencias/2026-11-17_CP-67_reporte-cuadra-con-ventas.png) |

### CP-68

**Movimientos de caja del reporte**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Reporte de hoy. |
| Pasos | 1. Abrir la pestaña Movimientos de caja. 2. Comparar por tipo con la base y con las ventas en efectivo. |
| Datos de entrada | — |
| Resultado esperado | Cantidades e importes por tipo coinciden; la suma de "venta" iguala las ventas en efectivo. |
| Resultado obtenido | Reporte: sale 4 mov. S/ 1337.00; income 1 mov. S/ 50.00; expense 1 mov. S/ 20.00. Base: expense 1 mov. S/ 20.00; income 1 mov. S/ 50.00; sale 4 mov. S/ 1337.00. Ventas en efectivo del día: S/ 1337.00. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-68_reporte-movimientos-de-caja.png](evidencias/2026-11-17_CP-68_reporte-movimientos-de-caja.png) |

### CP-69

**Stock actual y stock mínimo del reporte**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Reporte de hoy. |
| Pasos | 1. Ver ambas pestañas. 2. Comparar con la base. |
| Datos de entrada | — |
| Resultado esperado | Filas y total de pares coinciden con las variantes activas. |
| Resultado obtenido | Stock actual: 13 filas (activas en BD: 13); total de pares 124 (BD 124). Stock mínimo: 2 filas (BD 2). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-69_reporte-stock-actual.png](evidencias/2026-11-17_CP-69_reporte-stock-actual.png)<br>[2026-11-17_CP-69_reporte-stock-minimo.png](evidencias/2026-11-17_CP-69_reporte-stock-minimo.png) |

### CP-70

**Rangos de fecha inválidos**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Sesión de administrador. |
| Pasos | 1. Desde posterior a Hasta en pantalla. 2. API: rango invertido, 30/02, formato dd/mm/aaaa. |
| Datos de entrada | 17/11/2026 – 01/11/2026 · 2026-02-30 · 17/11/2026 |
| Resultado esperado | Se rechazan con un mensaje claro. |
| Resultado obtenido | Interfaz: "La fecha inicial debe ser anterior o igual a la final.". API: from > to → 400 "La fecha inicial debe ser anterior o igual a la final."; 30 de febrero → 400 "El rango de fechas no es válido."; Formato dd/mm/aaaa → 400 "El rango de fechas no es válido.". |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-70_rango-invertido-rechazado.png](evidencias/2026-11-17_CP-70_rango-invertido-rechazado.png)<br>[2026-11-17_CP-70_fechas-invalidas-api.png](evidencias/2026-11-17_CP-70_fechas-invalidas-api.png) |

### CP-71

**Exportación CSV de las cinco vistas**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Reporte de hoy. |
| Pasos | 1. Exportar ventas. 2. Exportar Más vendidos, Stock actual, Stock mínimo y Movimientos de caja. 3. Revisar los archivos. |
| Datos de entrada | — |
| Resultado esperado | Se descargan 5 CSV con BOM UTF-8 y ";"; filas y suma del CSV de ventas iguales al reporte. |
| Resultado obtenido | Se descargan 5 archivos (paso-ventas-2026-11-17-2026-11-17.csv, paso-mas-vendidos-2026-11-17-2026-11-17.csv, paso-existencias-2026-11-17-2026-11-17.csv, paso-stock-minimo-2026-11-17-2026-11-17.csv, paso-caja-2026-11-17-2026-11-17.csv), con BOM UTF-8 y separador ";". Ventas CSV: 12 filas, suma 4857.00 = total del reporte. Línea de egreso en CSV de caja: "2026-11-17T21:51:22.863Z";"7";"Egreso";"Movilidad de mercadería";"'-20.00";"Lucía Torres". Primera venta: fecha "2026-11-17T21:51:32.201Z" (en Lima: 2026-11-17, 16:51). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-71_csv-descargados.png](evidencias/2026-11-17_CP-71_csv-descargados.png) |

### CP-72

**Resumen general frente al reporte**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Ventas del día. |
| Pasos | 1. Resumen con período Hoy. 2. Comparar con el reporte y la base. |
| Datos de entrada | — |
| Resultado esperado | Total, número de ventas, pares y variantes por reponer coinciden. |
| Resultado obtenido | Resumen de hoy: S/ 4857.00 en 12 ventas (reporte: S/ 4857.00 / 12); pares 124; por reponer 2. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-72_resumen-hoy.png](evidencias/2026-11-17_CP-72_resumen-hoy.png) |

### CP-73

**Importe de egresos en el CSV de caja**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | CSV de caja del día con un egreso de S/ 20.00. |
| Pasos | 1. Abrir el CSV descargado en CP-71. 2. Revisar la columna Importe PEN. |
| Datos de entrada | paso-caja-2026-11-17-2026-11-17.csv |
| Resultado esperado | El egreso se exporta como número negativo (-20.00), sumable igual que los ingresos. |
| Resultado obtenido | El egreso de S/ 20.00 se exporta como "'-20.00". Los ingresos y ventas se exportan como números (por ejemplo "249.00"). Suma de la columna en una hoja de cálculo: el egreso no se resta. |
| Estado | **Fallido** |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-73_csv-caja-egreso-como-texto.png](evidencias/2026-11-17_CP-73_csv-caja-egreso-como-texto.png) |

### CP-74

**Fechas del CSV en hora de Lima**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | CSV de ventas del día. |
| Pasos | 1. Revisar la columna de fecha. 2. Convertirla a hora de Lima. |
| Datos de entrada | paso-ventas-2026-11-17-2026-11-17.csv |
| Resultado esperado | Las fechas se exportan en hora de Lima, como en pantalla y en el filtro del reporte. |
| Resultado obtenido | Encabezado: "Fecha UTC". Ejemplo: 2026-11-17T21:51:32.201Z → Lima 17/11/26, 4:51 p. m.. Las ventas de 19:00 a 23:59 (Lima) se exportan con la fecha del día siguiente; el CSV de caja usa el mismo formato. |
| Estado | **Fallido** |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-74_csv-fechas-en-utc.png](evidencias/2026-11-17_CP-74_csv-fechas-en-utc.png) |

### CP-75

**Recargar la página conserva la sesión**

| Campo | Contenido |
| --- | --- |
| Requisito | Transversal |
| Caso crítico | No |
| Precondición | Sesión de administrador en Ventas. |
| Pasos | 1. Recargar (F5). |
| Datos de entrada | — |
| Resultado esperado | Sigue en Ventas sin pedir login. |
| Resultado obtenido | Tras recargar (F5) en Ventas, la pantalla sigue en Ventas con la sesión del administrador; no se pide login. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-75_recarga-conserva-sesion.png](evidencias/2026-11-17_CP-75_recarga-conserva-sesion.png) |

### CP-76

**Persistencia tras reiniciar el servidor**

| Campo | Contenido |
| --- | --- |
| Requisito | Transversal |
| Caso crítico | Sí (stock) |
| Precondición | Base temporal con todas las operaciones anteriores. |
| Pasos | 1. Guardar 12 indicadores. 2. Detener el proceso del servidor. 3. Iniciarlo de nuevo sobre la misma base. 4. Comparar. |
| Datos de entrada | DB_PATH temporal |
| Resultado esperado | Los 12 indicadores son idénticos; la sesión sigue válida; no se vuelven a sembrar datos. |
| Resultado obtenido | Se detuvo el proceso del servidor y se volvió a iniciar sobre la misma base temporal. La sesión del navegador sigue válida (true). 12 indicadores comparados; diferencias: ninguna (ventas 39, stock Campus 5, esperado de caja S/ 200). No se volvieron a sembrar datos. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-76_despues-de-reiniciar-ventas.png](evidencias/2026-11-17_CP-76_despues-de-reiniciar-ventas.png)<br>[2026-11-17_CP-76_despues-de-reiniciar-caja.png](evidencias/2026-11-17_CP-76_despues-de-reiniciar-caja.png)<br>[2026-11-17_CP-76_despues-de-reiniciar-campus-5.png](evidencias/2026-11-17_CP-76_despues-de-reiniciar-campus-5.png)<br>[2026-11-17_CP-76_comparacion-antes-despues.png](evidencias/2026-11-17_CP-76_comparacion-antes-despues.png) |

### CP-77

**Uso solo con teclado y foco visible**

| Campo | Contenido |
| --- | --- |
| Requisito | Accesibilidad |
| Caso crítico | No |
| Precondición | Navegador sin ratón. |
| Pasos | 1. Login con Tab/Enter. 2. Recorrer 30 elementos con Tab midiendo el indicador de foco. 3. Venta completa con teclado. 4. Cerrar la constancia con Escape. |
| Datos de entrada | ventas@paso.pe · Runfalcon ×1 |
| Resultado esperado | Todo se completa con teclado y cada elemento enfocado muestra un indicador visible. |
| Resultado obtenido | Al abrir "Nueva venta" el foco inicial está en "Cerrar ventana"; 1 Tab hasta el buscador; 7 Tab desde el producto hasta "Confirmar venta". Login, selección de producto (pos-product), confirmación de venta y cierre de la constancia con Escape se hacen solo con teclado (constancia generada: true; Escape cierra: true). En 30 paradas de Tab, elementos sin contorno ni sombra de foco: ninguno. El indicador de foco es un contorno de 3 px color rgb(139,184,140), con contraste 2,25:1 sobre blanco (ver DEF-03). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-77_teclado-login-foco-en-contrasena.png](evidencias/2026-11-17_CP-77_teclado-login-foco-en-contrasena.png)<br>[2026-11-17_CP-77_teclado-foco-visible-menu.png](evidencias/2026-11-17_CP-77_teclado-foco-visible-menu.png)<br>[2026-11-17_CP-77_teclado-producto-agregado-al-carrito.png](evidencias/2026-11-17_CP-77_teclado-producto-agregado-al-carrito.png)<br>[2026-11-17_CP-77_teclado-foco-en-confirmar-venta.png](evidencias/2026-11-17_CP-77_teclado-foco-en-confirmar-venta.png)<br>[2026-11-17_CP-77_teclado-escape-cierra-constancia.png](evidencias/2026-11-17_CP-77_teclado-escape-cierra-constancia.png) |

### CP-78

**Contraste mínimo 4,5:1**

| Campo | Contenido |
| --- | --- |
| Requisito | Accesibilidad |
| Caso crítico | No |
| Precondición | Ocho pantallas: login, resumen, inventario, ventas, caja, reportes, usuarios y nueva venta. |
| Pasos | 1. Medir el contraste de cada texto visible según la fórmula WCAG 2.x. |
| Datos de entrada | 1 220 textos |
| Resultado esperado | Todos los textos alcanzan 4,5:1 (3:1 si son grandes). |
| Resultado obtenido | 1220 textos medidos en 8 pantallas: 501 no alcanzan el mínimo. Peores combinaciones: rgb(91, 129, 88) sobre rgb(238,245,233) = 3.99:1 (69 textos, p. ej. "Tu tienda, bajo control"); rgb(123, 134, 122) sobre rgb(255,255,255) = 3.8:1 (63 textos, p. ej. "Productos"); rgb(157, 166, 143) sobre rgb(250,251,248) = 2.44:1 (35 textos, p. ej. "Producto"); rgb(89, 128, 168) sobre rgb(234,241,248) = 3.63:1 (33 textos, p. ej. "Tarjeta"). |
| Estado | **Fallido** |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-78_tabla-de-contraste.png](evidencias/2026-11-17_CP-78_tabla-de-contraste.png)<br>[2026-11-17_CP-78_textos-con-bajo-contraste-resaltados.png](evidencias/2026-11-17_CP-78_textos-con-bajo-contraste-resaltados.png) |

### CP-79

**Zoom al 200 %**

| Campo | Contenido |
| --- | --- |
| Requisito | Accesibilidad |
| Caso crítico | No |
| Precondición | Ventana 1366×860 al 200 % (683×430 px CSS). |
| Pasos | 1. Recorrer login, resumen, inventario, ventas y caja. 2. Usar el menú. 3. Hacer una venta. |
| Datos de entrada | Samba ×1 · Tarjeta |
| Resultado esperado | Sin desplazamiento horizontal de página y sin perder funciones. |
| Resultado obtenido | Ventana 1366×860 al 200 % (683×430 px CSS). Desplazamiento horizontal de página en: ninguna pantalla. El menú pasa a botón "Abrir menú" y funciona. Venta con tarjeta completada (constancia: true). Las tablas anchas se desplazan dentro de su contenedor (true). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-79_zoom200-login.png](evidencias/2026-11-17_CP-79_zoom200-login.png)<br>[2026-11-17_CP-79_zoom200-resumen.png](evidencias/2026-11-17_CP-79_zoom200-resumen.png)<br>[2026-11-17_CP-79_zoom200-menu-abierto.png](evidencias/2026-11-17_CP-79_zoom200-menu-abierto.png)<br>[2026-11-17_CP-79_zoom200-carrito.png](evidencias/2026-11-17_CP-79_zoom200-carrito.png)<br>[2026-11-17_CP-79_zoom200-constancia.png](evidencias/2026-11-17_CP-79_zoom200-constancia.png)<br>[2026-11-17_CP-79_zoom200-inventario.png](evidencias/2026-11-17_CP-79_zoom200-inventario.png) |

### CP-80

**Campos con etiqueta**

| Campo | Contenido |
| --- | --- |
| Requisito | Accesibilidad |
| Caso crítico | No |
| Precondición | Once formularios abiertos. |
| Pasos | 1. Revisar el nombre accesible (label o aria-label) de cada campo visible. |
| Datos de entrada | 45 campos |
| Resultado esperado | Todos los campos tienen etiqueta. |
| Resultado obtenido | 45 campos visibles en 11 formularios; sin etiqueta asociada: ninguno. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-80_tabla-campos-y-etiquetas.png](evidencias/2026-11-17_CP-80_tabla-campos-y-etiquetas.png)<br>[2026-11-17_CP-80_formulario-producto-con-etiquetas.png](evidencias/2026-11-17_CP-80_formulario-producto-con-etiquetas.png) |

### CP-81

**Mensajes de error comprensibles**

| Campo | Contenido |
| --- | --- |
| Requisito | Accesibilidad |
| Caso crítico | No |
| Precondición | Mensajes obtenidos en los casos negativos. |
| Pasos | 1. Reunir los mensajes. 2. Revisar idioma, claridad y términos técnicos. 3. Revisar role="alert" y aria-live. |
| Datos de entrada | 44 mensajes |
| Resultado esperado | Mensajes en español, sin términos técnicos, que indican qué corregir; errores anunciados a lectores de pantalla. |
| Resultado obtenido | 44 mensajes de error distintos revisados: en español, sin términos técnicos (0), indican el campo y la regla (p. ej. "Precio: ingresa un importe válido con hasta dos decimales."). Los errores de formulario usan role="alert" y los avisos role="status" aria-live="polite". Observaciones: la venta de una variante inactiva responde "Stock insuficiente… Disponible: 0" (CP-45) y el correo de usuario duplicado menciona "SKU o correo" (CP-07). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-81_mensajes-de-error-obtenidos.png](evidencias/2026-11-17_CP-81_mensajes-de-error-obtenidos.png)<br>[2026-11-17_CP-02_login-contrasena-incorrecta.png](evidencias/2026-11-17_CP-02_login-contrasena-incorrecta.png)<br>[2026-11-17_CP-26_ajuste-stock-negativo-rechazado.png](evidencias/2026-11-17_CP-26_ajuste-stock-negativo-rechazado.png)<br>[2026-11-17_CP-55_egreso-excesivo-rechazado.png](evidencias/2026-11-17_CP-55_egreso-excesivo-rechazado.png) |

### CP-82

**Fórmulas en el CSV (riesgo adicional)**

| Campo | Contenido |
| --- | --- |
| Requisito | RF12 |
| Caso crítico | No |
| Precondición | Cliente cuyo nombre empieza por "=". |
| Pasos | 1. Venta a ese cliente. 2. Exportar ventas. 3. Revisar la celda. |
| Datos de entrada | =HIPERVINCULO("http://ejemplo.example";"clic") |
| Resultado esperado | La celda se exporta con apóstrofo inicial y no se ejecuta como fórmula. |
| Resultado obtenido | Venta V-0042 al cliente "=HIPERVINCULO(…)". En el CSV la celda del cliente empieza por "'=HIPERVINCULO(…": el apóstrofo inicial evita que la hoja de cálculo la ejecute como fórmula. |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-82_csv-formula-neutralizada.png](evidencias/2026-11-17_CP-82_csv-formula-neutralizada.png) |

### CP-83

**Uso en ancho de teléfono (390 px)**

| Campo | Contenido |
| --- | --- |
| Requisito | Transversal |
| Caso crítico | No |
| Precondición | Sesión de almacén. |
| Pasos | 1. Login e inventario a 390 px. 2. Abrir el menú y cerrarlo con Escape. |
| Datos de entrada | — |
| Resultado esperado | Sin desplazamiento horizontal; menú usable. |
| Resultado obtenido | Con 390 px de ancho no hay desplazamiento horizontal de página (true); el menú se abre con el botón y se cierra con Escape (true). |
| Estado | Aprobado |
| Fecha | 17/11/2026 |
| Captura | [2026-11-17_CP-83_movil-login.png](evidencias/2026-11-17_CP-83_movil-login.png)<br>[2026-11-17_CP-83_movil-inventario.png](evidencias/2026-11-17_CP-83_movil-inventario.png)<br>[2026-11-17_CP-83_movil-menu.png](evidencias/2026-11-17_CP-83_movil-menu.png) |

### CP-84

**Impresión física de la constancia**

| Campo | Contenido |
| --- | --- |
| Requisito | RF10 |
| Caso crítico | Sí (ventas) |
| Precondición | Impresora conectada. |
| Pasos | 1. Imprimir una constancia en papel. |
| Datos de entrada | — |
| Resultado esperado | La constancia sale completa en una hoja. |
| Resultado obtenido | No ejecutado: no hay impresora en el entorno de QA. Solo se comprobó la vista de impresión y el PDF que genera Chrome (CP-46). |
| Estado | _No ejecutado_ |
| Fecha | — |
| Captura | — |

### CP-85

**Recorrido con lector de pantalla**

| Campo | Contenido |
| --- | --- |
| Requisito | Accesibilidad |
| Caso crítico | No |
| Precondición | NVDA o Narrador activo. |
| Pasos | 1. Login y venta escuchando los anuncios. |
| Datos de entrada | — |
| Resultado esperado | Se anuncian campos, botones, errores y la constancia. |
| Resultado obtenido | No ejecutado: el entorno automatizado no tiene lector de pantalla. Se revisaron en código los atributos role, aria-label y aria-live (CP-80, CP-81), lo que no sustituye la prueba con un lector real. |
| Estado | _No ejecutado_ |
| Fecha | — |
| Captura | — |
