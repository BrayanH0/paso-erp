# Recorrido final · PASO ERP 1.3.1 antes de desplegar en Railway

Fecha: 25/11/2026 · Rama `remediacion/qa-final` (PR #4), commit `78db9b7` · Hecho por Claude Code a pedido de Brayan Huamani (QA). Escrito para quien decide el despliegue y para los expositores: no hace falta saber programar.

## Veredicto

**LISTO PARA DESPLEGAR.** (Actualizado el 25/11/2026 tras las decisiones de Brayan sobre los hallazgos: ver "Estado de los hallazgos".) Se recorrió el sistema completo como lo harán los expositores y no apareció ningún error que impida presentarlo. Hay **3 hallazgos menores** (apartado "Hallazgos"); el único que convenía decidir antes del 29/11 era **H-F3** (ya resuelto) (la guía de seguridad dice cambiar las contraseñas, pero los botones de cuentas de prueba usan las contraseñas originales). No se corrigió nada, como se pidió.

Dos límites de lo que se comprobó, para no prometer de más:

- No se tocó Railway. Lo que depende de Railway real (HTTPS, la cabecera `X-Real-IP` verdadera, el volumen de la base) se probó **simulándolo** en esta PC; se verá de verdad en la primera visita a la dirección pública.
- El celular se probó con el navegador Chrome de esta PC reducido a 390 px de ancho, no con un teléfono físico.

## Resumen de lo recorrido

| Qué se pidió | Resultado |
| --- | --- |
| 1. Simulación de Railway con base nueva | **Pasó** |
| 2. Guion de la demo con los 3 perfiles (23 pasos en el navegador) | **Pasó** (23 de 23) |
| 3. Bloqueo de login con `TRUST_PROXY` (8 intentos desde una IP no bloquean a otra) | **Pasó** |
| 4. Pantalla de celular de 390 px (13 comprobaciones) | **Pasó**, con la observación H-F1 |
| 5. `npm run check`, `npm test` (77 de 77), `npm run test:entrega`, matriz 96 de 96, regresión 83 de 83 | **Pasó** (el CI de GitHub, que repite check, test y test:entrega, también quedó verde en el PR) |
| 6. Capturas F-01 a F-16 | **Siguen vigentes**; no se regeneraron porque la interfaz de esas pantallas no cambió |

En total el recorrido tiene **37 comprobaciones** (1 del inicio, 22 de los tres perfiles, 1 de seguridad y 13 de celular); las 37 pasaron y no hubo errores de programación en ninguna pantalla. La consola del navegador solo mostró los avisos esperados: 401 al abrir el inicio sin sesión y 400 cuando el sistema rechaza un dato.

## 1. Condiciones de la simulación de Railway

Servidor local (puerto 3411) con las variables que tendrá Railway, **sin tocar** `data/erp.sqlite` ni Railway:

| Variable | Valor usado | Nota |
| --- | --- | --- |
| `RAILWAY_ENVIRONMENT` | `production` | Railway la define sola; con ella `TRUST_PROXY` y `COOKIE_SECURE` quedan activas por defecto (CC-12) |
| `PASO_DEMO` | `true` | Muestra el recuadro de cuentas de prueba |
| `HOST` / `PORT` | `127.0.0.1` / `3411` | Puerto libre en esta PC |
| `DB_PATH` | archivo temporal nuevo | Base vacía: el sistema crea sola los datos de demostración |
| `COOKIE_SECURE`, `TRUST_PROXY` | **no se definieron** | Se quiso comprobar justamente que funcionan por defecto |

Lo que se comprobó:

- `/api/health` responde `{"ok":true,"application":"PASO ERP"}`.
- El inicio muestra el recuadro **CUENTAS DE PRUEBA** (R-01). Sin `PASO_DEMO`, en Railway el recuadro queda oculto (`/api/config` devuelve `demo:false`).
- **Sobre la cookie Secure:** se esperaba que la cookie Secure impidiera entrar por `http` local, y no ocurrió: Chrome acepta cookies Secure en `127.0.0.1`. Por eso **no hizo falta** usar `COOKIE_SECURE=false`; el recorrido final se hizo con los valores por defecto de Railway. (En una primera pasada sí se había usado `COOKIE_SECURE=false`; se repitió todo sin esa variable y dio lo mismo: 37 de 37.) Con curl se vio que la cookie sale con la marca `Secure`.
- **La base nueva se ve presentable:** 12 variantes de productos (3 con stock bajo), 32 ventas de los últimos 7 días (S/ 12 148,00 en el reporte), 5 clientes, 3 proveedores, 1 compra pendiente y 4 usuarios al terminar. Los reportes muestran barras por día, medios de pago y los más vendidos con datos (R-02, R-10).
- Una particularidad útil para la demo: la base nueva **viene con una caja abierta** (de la vendedora, S/ 988,00). Para mostrar "abrir caja", el vendedor primero debe cerrarla (pasos R-15 y R-16).

## 2. Guion de la demo, paso a paso

Cada perfil entró con su botón del recuadro de cuentas de prueba. Cada paso quedó con una captura en `qa-final/evidencias/recorrido-final/`. El guion es repetible: `qa-final/salidas/recorrido-final.mjs`, resultados en `qa-final/salidas/recorrido-final-resultados.json`.

Capturas de apoyo (sin comprobación propia): `R-03_admin-productos.png`, `R-14_vendedor-caja-abierta-de-fabrica.png`, `R-17_vendedor-venta-sin-cliente-carrito.png`, `R-18_vendedor-venta-con-cliente-carrito.png`, `R-23_almacen-resumen.png` y `R-24_almacen-compras-pendientes.png`.

Las reglas nuevas rechazaron los datos absurdos con un mensaje que dice **qué campo falla y qué se espera**: talla "abc" (R-04), precio bajo el costo (R-05), compra con costo mayor al precio (R-08), contraseña corta (R-11), DNI inválido (R-20) y ajuste de 500 pares (R-26). En todos el formulario siguió abierto y se pudo corregir sin perder lo escrito. Cada rechazo se acompañó de su caso válido (R-06, R-12, R-21, R-27), para comprobar que las reglas no bloquean lo correcto.

### Inicio (todos los perfiles)

| Paso | Qué se esperaba | Qué se obtuvo | Resultado | Captura |
| --- | --- | --- | --- | --- |
| R-01 · Abrir el inicio con PASO_DEMO=true | Se ve el recuadro CUENTAS DE PRUEBA con Administrador, Vendedor y Almacén | Recuadro "CUENTAS DE PRUEBA" con los botones Administrador, Vendedor y Almacén. | Pasó | [`R-01_inicio-con-cuentas-de-prueba.png`](evidencias/recorrido-final/R-01_inicio-con-cuentas-de-prueba.png) |

### Administrador

| Paso | Qué se esperaba | Qué se obtuvo | Resultado | Captura |
| --- | --- | --- | --- | --- |
| R-02 · Entrar con el botón Administrador y ver el resumen | Resumen con ventas, productos y alertas de stock | 12 variantes, 32 ventas, 3 por reponer | Pasó | [`R-02_admin-resumen.png`](evidencias/recorrido-final/R-02_admin-resumen.png) |
| R-04 · Producto con talla "abc" | Se rechaza con un mensaje que diga qué talla es válida | Aviso rojo del formulario: "Talla: De 15 a 50; se permiten medias tallas, ej. 40.5." | Pasó | [`R-04_admin-talla-abc-rechazada.png`](evidencias/recorrido-final/R-04_admin-talla-abc-rechazada.png) |
| R-05 · Producto con precio S/ 80 y costo S/ 100 | Se rechaza: el precio no puede ser menor que el costo | Precio: debe ser igual o mayor que el costo (S/ 100.00). | Pasó | [`R-05_admin-precio-bajo-el-costo-rechazado.png`](evidencias/recorrido-final/R-05_admin-precio-bajo-el-costo-rechazado.png) |
| R-06 · Producto con datos válidos | Se crea con 10 pares y aparece en la lista | creado, stock 10, precio 180 | Pasó | [`R-06_admin-producto-creado.png`](evidencias/recorrido-final/R-06_admin-producto-creado.png) |
| R-07 · Cambiar el precio del producto a S/ 195 | El precio queda en S/ 195.00 | precio 195 | Pasó | [`R-07_admin-precio-cambiado.png`](evidencias/recorrido-final/R-07_admin-precio-cambiado.png) |
| R-08 · Compra con costo unitario S/ 500 (mayor que el precio S/ 195) | Se rechaza e indica qué precio subir | Costo unitario: S/ 500.00 es mayor que el precio de venta vigente de Gazelle Final, talla 41 (S/ 195.00). Sube primero el precio de venta de esa variante. | Pasó | [`R-08_admin-compra-con-costo-mayor-al-precio-rechazada.png`](evidencias/recorrido-final/R-08_admin-compra-con-costo-mayor-al-precio-rechazada.png) |
| R-09 · Compra válida de 4 pares a S/ 90 | Queda pendiente de recepción y el inventario no cambia | compra #2 estado pending, stock 10 | Pasó | [`R-09_admin-compra-pendiente.png`](evidencias/recorrido-final/R-09_admin-compra-pendiente.png) |
| R-10 · Abrir Reportes (últimos 7 días) y descargar el CSV | El reporte muestra ventas y el CSV se descarga con datos | Ventas S/ 12 148,00 en 32 ventas en los últimos 7 días; el CSV "Más vendidos" se descargó con 9 filas de datos y BOM, separador ";" y fechas del período. | Pasó | [`R-10_admin-reportes.png`](evidencias/recorrido-final/R-10_admin-reportes.png) |
| R-11 · Usuario nuevo con contraseña "corta" | Se rechaza: mínimo 8 caracteres con letra y número | Aviso: "Contraseña: Alarga el texto a 8 o más caracteres (actualmente, usas 5 caracteres)." | Pasó | [`R-11_admin-contrasena-corta-rechazada.png`](evidencias/recorrido-final/R-11_admin-contrasena-corta-rechazada.png) |
| R-12 · Usuario nuevo con datos válidos | Se crea y aparece en la lista de usuarios | creado: Marta Prueba Final, rol seller | Pasó | [`R-12_admin-usuario-creado.png`](evidencias/recorrido-final/R-12_admin-usuario-creado.png) |

### Vendedor

| Paso | Qué se esperaba | Qué se obtuvo | Resultado | Captura |
| --- | --- | --- | --- | --- |
| R-13 · Entrar con el botón Vendedor | Resumen del vendedor; la caja de demostración viene abierta | caja abierta (esperado S/ 988) | Pasó | [`R-13_vendedor-resumen.png`](evidencias/recorrido-final/R-13_vendedor-resumen.png) |
| R-15 · Cerrar la caja que viene abierta de fábrica contando lo esperado | Cierre con diferencia S/ 0.00 | "Tu caja está cuadrada." Esperado S/ 988,00, contado S/ 988,00, diferencia S/ 0,00. | Pasó | [`R-15_vendedor-cierre-de-la-caja-inicial.png`](evidencias/recorrido-final/R-15_vendedor-cierre-de-la-caja-inicial.png) |
| R-16 · Abrir caja con fondo S/ 150 | Caja abierta con fondo S/ 150.00 | abierta, fondo S/ 150 | Pasó | [`R-16_vendedor-caja-abierta-con-fondo-150.png`](evidencias/recorrido-final/R-16_vendedor-caja-abierta-con-fondo-150.png) |
| R-17 · Venta de 2 pares en efectivo, sin cliente | Constancia con total S/ 390.00 y sin nombre de cliente | Constancia V-0033: cliente general, efectivo, total S/ 390,00 (2 pares a S/ 195,00). | Pasó | [`R-17_vendedor-venta-sin-cliente-constancia.png`](evidencias/recorrido-final/R-17_vendedor-venta-sin-cliente-constancia.png) |
| R-18 · Venta de 1 par con tarjeta al cliente Camila Vargas | Constancia con el nombre del cliente y total S/ 195.00 | Constancia V-0034 con el nombre del cliente (Camila Vargas, 74567890), tarjeta, total S/ 195,00. | Pasó | [`R-18_vendedor-venta-con-cliente-constancia.png`](evidencias/recorrido-final/R-18_vendedor-venta-con-cliente-constancia.png) |
| R-19 · Ver el historial de ventas | Las 2 ventas nuevas aparecen arriba | 34 ventas; stock RF-001 = 7 (esperado 7) | Pasó | [`R-19_vendedor-historial-de-ventas.png`](evidencias/recorrido-final/R-19_vendedor-historial-de-ventas.png) |
| R-20 · Cliente con DNI "1234" | Se rechaza e indica el formato (DNI de 8 dígitos, RUC de 11 o carné) | Documento: DNI de 8 dígitos, RUC de 11 dígitos (empieza con 10, 15, 17 o 20) o carné de extranjería de 9 a 12 caracteres. | Pasó | [`R-20_vendedor-dni-invalido-rechazado.png`](evidencias/recorrido-final/R-20_vendedor-dni-invalido-rechazado.png) |
| R-21 · Cliente con DNI de 8 dígitos válido | Se crea | creado | Pasó | [`R-21_vendedor-cliente-creado.png`](evidencias/recorrido-final/R-21_vendedor-cliente-creado.png) |
| R-22 · Cerrar caja contando lo esperado (S/ 540) | Cierre con diferencia S/ 0.00 | "Tu caja está cuadrada." Esperado S/ 540,00 (fondo 150 + 390 en efectivo; la venta con tarjeta no suma), diferencia S/ 0,00. | Pasó | [`R-22_vendedor-cierre-de-caja.png`](evidencias/recorrido-final/R-22_vendedor-cierre-de-caja.png) |

### Almacén

| Paso | Qué se esperaba | Qué se obtuvo | Resultado | Captura |
| --- | --- | --- | --- | --- |
| R-25 · Recibir la compra de 4 pares | El stock sube de 7 a 11 | stock RF-001 = 11 | Pasó | [`R-25_almacen-compra-recibida.png`](evidencias/recorrido-final/R-25_almacen-compra-recibida.png) |
| R-26 · Ajuste de +500 pares | Se rechaza: el límite del almacén es 200 pares | Aviso: "Cantidad a sumar o restar: El valor debe ser menor de o igual a 200" (texto del navegador; ver hallazgo H-F2). | Pasó | [`R-26_almacen-ajuste-de-500-rechazado.png`](evidencias/recorrido-final/R-26_almacen-ajuste-de-500-rechazado.png) |
| R-27 · Ajuste de -2 pares con motivo claro | El stock baja de 11 a 9 y queda el movimiento | stock RF-001 = 9 | Pasó | [`R-27_almacen-ajuste-valido.png`](evidencias/recorrido-final/R-27_almacen-ajuste-valido.png) |

### Seguridad (bloqueo de intentos de acceso)

| Paso | Qué se esperaba | Qué se obtuvo | Resultado | Captura |
| --- | --- | --- | --- | --- |
| R-28 · TRUST_PROXY activo: 8 intentos fallidos desde la IP 203.0.113.9 | Esa IP queda bloqueada (429) aun con la clave correcta; otra IP entra con 200 | Las 8 respuestas fueron 401; el intento 9 desde la misma IP, con la clave correcta, dio 429 (bloqueado); desde otras dos IP distintas se entró (200 y 200). | Pasó | — |

### Celular 390 px

| Paso | Qué se esperaba | Qué se obtuvo | Resultado | Captura |
| --- | --- | --- | --- | --- |
| R-29 · Pantalla resumen | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-01_celular-resumen.png`](evidencias/recorrido-final/M-01_celular-resumen.png) |
| R-30 · Pantalla productos | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-02_celular-productos.png`](evidencias/recorrido-final/M-02_celular-productos.png) |
| R-31 · Pantalla inventario | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-03_celular-inventario.png`](evidencias/recorrido-final/M-03_celular-inventario.png) |
| R-32 · Pantalla ventas | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-04_celular-ventas.png`](evidencias/recorrido-final/M-04_celular-ventas.png) |
| R-33 · Pantalla clientes | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-05_celular-clientes.png`](evidencias/recorrido-final/M-05_celular-clientes.png) |
| R-34 · Pantalla compras | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-06_celular-compras.png`](evidencias/recorrido-final/M-06_celular-compras.png) |
| R-35 · Pantalla proveedores | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-07_celular-proveedores.png`](evidencias/recorrido-final/M-07_celular-proveedores.png) |
| R-36 · Pantalla caja | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-08_celular-caja.png`](evidencias/recorrido-final/M-08_celular-caja.png) |
| R-37 · Pantalla reportes | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-09_celular-reportes.png`](evidencias/recorrido-final/M-09_celular-reportes.png) |
| R-38 · Pantalla usuarios | Sin desplazamiento horizontal de la página ni elementos fuera de la pantalla | exceso de ancho de la página: 0px | Pasó | [`M-10_celular-usuarios.png`](evidencias/recorrido-final/M-10_celular-usuarios.png) |
| R-39 · Abrir el menú con el botón de tres rayas | El menú se despliega y se puede tocar | menú visible | Pasó | [`M-11_celular-menu-abierto.png`](evidencias/recorrido-final/M-11_celular-menu-abierto.png) |
| R-40 · Nueva venta con un producto en el carrito | Se ve el carrito y el botón de confirmar | confirmar visible: true; exceso de ancho: 0px | Pasó | [`M-12_celular-nueva-venta.png`](evidencias/recorrido-final/M-12_celular-nueva-venta.png) |
| R-41 · Inicio de sesión con cuentas de prueba | Se ve el formulario y el recuadro de cuentas | exceso de ancho: 0px | Pasó | [`M-13_celular-inicio-de-sesion.png`](evidencias/recorrido-final/M-13_celular-inicio-de-sesion.png) |


## 3. Bloqueo de intentos de acceso (con `TRUST_PROXY` activo por defecto)

Se envió la cabecera `X-Real-IP` como lo haría el proxy de Railway (paso R-28, tabla de Seguridad): 8 claves incorrectas desde la IP 203.0.113.9 y luego la clave correcta desde la misma IP dio **429 (bloqueada)**, mientras que desde otras dos IP (198.51.100.20) se entró con **200**. Sin este valor, 8 intentos fallidos bloquearían a toda la clase durante 15 minutos.

Comprobaciones extra con curl en un servidor con solo `RAILWAY_ENVIRONMENT` (CC-12):

| Comprobación | Resultado |
| --- | --- |
| La cookie de sesión sale con `Secure` sin definir `COOKIE_SECURE` | Sí (`...; Secure`) |
| El bloqueo usa `X-Real-IP` sin definir `TRUST_PROXY` | Sí: misma IP bloqueada (429), otra IP entra (200) |
| `Origin: null`, `Origin: ht!tp://%%` y `Origin: javascript:alert(1)` | **403**, ya no 500 |
| Cuentas de prueba sin `PASO_DEMO` en Railway | Ocultas (`demo:false`) |

Límite: no se pudo comprobar si Railway reemplaza una cabecera `X-Real-IP` enviada por el visitante (riesgo aceptado en CC-11).

## 4. Celular (390 px de ancho)

Se recorrieron con el administrador las 10 pantallas, el menú desplegable, la nueva venta con un producto en el carrito y el inicio de sesión. Se midió que la página **nunca se desplaza de lado** y que ningún elemento se sale de la pantalla (excepto las tablas, que se deslizan dentro de su recuadro a propósito), y además se miraron las capturas a ojo. Los botones principales (Nueva venta, Confirmar venta, Cerrar caja, Registrar movimiento) se ven completos y se pueden tocar; el botón **Editar** de la tabla de usuarios se tocó con un gesto táctil y abrió el formulario. Ver la observación H-F1 sobre las tablas.

## 5. Pruebas automáticas

Ejecutadas hoy sobre el código de la rama (sin cambios de código en este recorrido). Salidas completas en `qa-final/salidas/recorrido-final-*`.

| Prueba | Resultado |
| --- | --- |
| `npm run check` | Sintaxis JavaScript verificada |
| `npm test` | **77 de 77** aprobadas, 0 falladas |
| `npm run test:entrega` | 6 de 6 comprobaciones `[OK]` (arranque, instalación limpia, venta, compra y ajuste, caja y reportes, reinicio con persistencia) |
| Matriz de validaciones (`ronda3/validaciones.mjs`) | **96 de 96** correctas, 0 por revisar |
| Regresión de los 83 casos (CP-01 a CP-83) | **83 de 83 Aprobado**; OBS-01 sigue como observación, igual que en la ronda 3 |

Sobre la regresión: los scripts guardan sus capturas y resultados en rutas de la PC de origen, así que se corrieron **copias** con las rutas apuntando a una carpeta temporal, sin escribir en el repositorio ni en la otra carpeta del proyecto. Los resultados están en `recorrido-final-regresion-ronda1-resultados.json` y `recorrido-final-regresion-ronda2-resultados.json`. Se aplicaron las mismas correcciones de script que ya registra `RONDA3.md`: H-01 (`p1`: un `loginAs` sobrante), H-17 y H-18 (`scr-cp07-cp19.mjs`), y H-02 y H-03 (`p4`, `p6` y `p6b` terminan con error en el mismo punto; esos casos se cubren con `ronda2.mjs`). Además, en la copia de `p6` se cambió una línea que solo arma un texto descriptivo con una fecha que ahora viene en hora de Lima (`DD/MM/AAAA`); no cambia ningún resultado esperado. El script `p1b` que menciona `RONDA3.md` no está en el repositorio; se reconstruyó con ese mismo cambio. Dos veces quedaron servidores y procesos de la primera corrida abiertos por un error mío al detenerlos; se cerraron y la regresión se repitió completa sobre una base nueva.

## 6. Capturas F-01 a F-16 (sección 22.3 del informe)

Se regeneraron las 16 con `qa-final/salidas/funcionamiento.mjs` sobre una base nueva (en una carpeta temporal) y se compararon con las de `qa-final/evidencias/funcionamiento/` punto por punto:

| Capturas | Puntos distintos |
| --- | --- |
| F-01 a F-05, F-07 a F-10, F-14 a F-16 | 0,00 % (idénticas) |
| F-06 · F-11 · F-12 · F-13 | 0,33 % · 0,03 % · 0,13 % · 0,53 % (solo horas y números de registro) |

La interfaz de esas pantallas no cambió con las rondas 3 y 4 (solo cambiaron los avisos de los formularios, que no aparecen en F-01 a F-16). **No se regeneraron ni se reemplazaron.** Se dejó una nota de vigencia en `qa-final/PARA_EL_INFORME.md` (Parte B).

## Estado de los hallazgos (decisiones de Brayan)

| ID | Decisión | Estado |
| --- | --- | --- |
| H-F3 | Opción (a): las contraseñas se cambian **después** de la exposición, junto con apagar `PASO_DEMO` | **Resuelto** en `docs/DESPLIEGUE_RAILWAY.md` (apartado "Después de publicar") |
| H-F2 | Corregir | **Corregido**: "1 par" y "N pares" en carrito, inventario, productos, recepción y ajuste; el tope de ajuste muestra el mensaje de PASO ("Máximo 200 pares por ajuste, sumando o restando."). Pruebas en `tests/validaciones-pantalla.test.mjs`, que fallaron antes del cambio. `npm test` 79 de 79 |
| H-F1 | No se corrige | **Mejora documentada** (tablas en celular). Ver abajo |

## Hallazgos (texto original del recorrido)

Ninguno impedía desplegar. El plan de cada uno está en la columna final; las decisiones de arriba son posteriores.

| ID | Qué se vio | Gravedad | Dónde | Plan propuesto |
| --- | --- | --- | --- | --- |
| **H-F3** | La guía `docs/DESPLIEGUE_RAILWAY.md` dice, tras publicar, "cambiar la contraseña de las tres cuentas". Pero con `PASO_DEMO=true` los botones del recuadro de cuentas de prueba rellenan las contraseñas **originales** (están fijas en el servidor). Si se siguen ambas cosas, en clase el botón rellenará una contraseña que ya no sirve y saldrá "El correo o la contraseña son incorrectos". | Media para la demo. Es un conflicto de la guía, no un fallo del programa | `docs/DESPLIEGUE_RAILWAY.md`, apartado "Después de publicar (seguridad)"; `server/database.mjs` (`DEMO_ACCOUNTS`) | Elegir una de dos: (a) para la clase **no** cambiar las contraseñas y desplegar con `PASO_DEMO=true` (la guía ya acepta ese riesgo), y escribirlo en la guía; (b) cambiar las contraseñas y que los expositores las escriban a mano (con `PASO_DEMO` sin definir). Es un cambio de 2 líneas en la guía, unos 10 minutos. Recomendado: (a) hasta el 29/11 y cambiar las contraseñas después de la exposición. |
| **H-F1** | En el celular las tablas (productos, inventario, ventas, usuarios...) se deslizan de lado dentro de su recuadro, y las columnas finales (precio, estado, **Editar**) quedan fuera de la vista sin ninguna señal de que existen. Funciona (se tocó Editar), pero quien no sepa deslizar no las ve. | Baja | `public/styles.css` (`.table-wrap`); capturas `M-02` y `M-10` | Agregar un degradado en el borde derecho o el texto "Desliza para ver más" en pantallas angostas. Cambio pequeño de estilo, unos 30 minutos con prueba. Solo vale la pena si se va a mostrar el celular en clase. |
| **H-F2** | Dos detalles de redacción: (1) el carrito dice "1 pares" (captura `M-12`); (2) el aviso de R-26 usa el texto del navegador, "El valor debe ser menor de o igual a 200". Se entiende, pero el sistema ya conoce el límite y podría decir "Máximo 200 pares por ajuste". | Baja (estética) | `public/app.js` (texto del carrito y aviso de los campos numéricos) | Cambiar a "1 par" y mostrar el aviso propio del sistema para los máximos, como ya se hace con la talla. Unos 30 minutos con prueba. Opcional. |

Observaciones (no son fallas):

- La caja de la base nueva viene abierta: el guion de la demo debe empezar cerrándola (ya lo hace este recorrido, pasos R-15 y R-16).
- Los pagos con tarjeta o transferencia no suman a la caja de efectivo (R-22: 150 + 390 = 540; la venta de 195 con tarjeta no entra). Es lo esperado.
- No se probó en un teléfono real, ni en Safari o Firefox, ni la impresión en papel (CP-84 y CP-85 siguen sin poder ejecutarse).

## Nota para la demo

**La base nueva trae una caja abierta** (de la vendedora, con S/ 988,00 esperados). Para mostrar "Abrir caja", primero hay que **cerrarla**: entrar como vendedor, Caja, Cerrar caja, contar el efectivo esperado y recién entonces aparece "Abrir caja". Sin eso, el botón no está.

## Qué falta para presentar el 29/11

1. Desplegar con las variables de la guía (con `PASO_DEMO=true`, **sin cambiar** las contraseñas hasta después de la exposición, H-F3) y abrir `/api/health` en la dirección pública.
2. Entrar una vez con cada botón antes de la exposición (el servicio duerme si no tiene tráfico; la primera visita tarda unos segundos).
3. Después de la exposición, cambiar las contraseñas de las tres cuentas y apagar `PASO_DEMO`.

## Cómo repetirlo

```
RAILWAY_ENVIRONMENT=production PASO_DEMO=true HOST=127.0.0.1 PORT=3411 DB_PATH=<archivo temporal>.sqlite node server/server.mjs
BASE=http://127.0.0.1:3411 node qa-final/salidas/recorrido-final.mjs
```

El guion necesita una base **nueva** cada vez (crea el producto RF-001 y un usuario).
