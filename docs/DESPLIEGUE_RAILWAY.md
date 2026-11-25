# Despliegue en Railway · PASO ERP 1.3.1

Guía para publicar PASO ERP en la web con Railway. El sistema es un único servicio Node.js: el mismo servidor entrega las pantallas (`public/`) y la API (`/api/...`). No hace falta publicar el front por separado.

## Requisitos

- Cuenta en [Railway](https://railway.com). La prueba gratuita da US$ 5 por 30 días sin tarjeta.
- Acceso a este repositorio en GitHub.

## Pasos

1. En Railway: **New Project → Deploy from GitHub repo** y elegir este repositorio, rama `main`.
2. Railway detecta Node.js por `package.json` y arranca con `npm start` (`node server/server.mjs`). No hace falta configurar el comando.
3. **Volumen para la base de datos** (obligatorio). Sin volumen, la base SQLite se borra en cada nueva publicación.
   - En el servicio: **Settings → Volumes → New Volume**, ruta de montaje `/data`.
4. **Variables** (pestaña *Variables*):

   | Variable | Valor | Para qué |
   | --- | --- | --- |
   | `DB_PATH` | `/data/erp.sqlite` | Guardar la base en el volumen |
   | `COOKIE_SECURE` | `true` (recomendada) | La cookie de sesión solo viaja por HTTPS. **En Railway ya está activa por defecto**; no es grave olvidarla. Una variable explícita `false` o `0` la apaga |
   | `PASO_DEMO` | `true` para la demostración en clase | Muestra el recuadro de cuentas de prueba en el inicio para presentar. Sin esta variable (o con `false`) el recuadro se oculta. Acepta `true` o `1` |
   | `TRUST_PROXY` | `true` (recomendada) | El bloqueo de intentos de acceso usa la IP real del visitante, que Railway entrega en `X-Real-IP`. **En Railway ya está activa por defecto**; no es grave olvidarla. Una variable explícita `false` o `0` la apaga, y entonces todos los visitantes comparten la IP del proxy y 8 intentos fallidos bloquean a todos durante 15 minutos. Fuera de Railway está apagada salvo que se active |

   **Variables para la demostración en clase:** `DB_PATH=/data/erp.sqlite`, `COOKIE_SECURE=true`, `TRUST_PROXY=true` y `PASO_DEMO=true`. Las dos primeras de seguridad se recomiendan aunque Railway ya las active por defecto (se detecta Railway por la variable `RAILWAY_ENVIRONMENT`, que Railway define sola).

   Riesgo aceptado (proyecto académico): Railway documenta `X-Real-IP` como la IP del cliente, pero no aclara si reemplaza un valor enviado por el visitante. Si no lo hiciera, alguien podría cambiar esa cabecera para esquivar el bloqueo de intentos. Con `PASO_DEMO=true` las contraseñas de prueba son públicas; en una publicación real se apagaría el modo demo y se crearía el administrador por variables secretas.

   `PORT` lo asigna Railway. `HOST` no hace falta: en Railway el servidor escucha en `0.0.0.0` automáticamente (`server/server.mjs`).
5. **Dominio público**: *Settings → Networking → Generate Domain*. Railway entrega una dirección `https://….up.railway.app`.
6. Comprobar: abrir `https://<dominio>/api/health`. Debe responder `{"ok":true,"application":"PASO ERP"}`.

## Después de publicar (seguridad)

La primera vez que arranca con una base vacía, el sistema crea tres cuentas de demostración con contraseñas conocidas (están en `README.md`). Como el sitio es público:

1. **Antes de la exposición, no cambies las contraseñas.** Con `PASO_DEMO=true`, los botones Administrador, Vendedor y Almacén del inicio rellenan las contraseñas **originales**. Si se cambian antes, en clase el botón escribirá una contraseña que ya no sirve y saldrá "El correo o la contraseña son incorrectos".
2. **Después de la exposición**, en este orden: (a) entrar como administrador y, en **Usuarios**, cambiar la contraseña de las tres cuentas; (b) quitar la variable `PASO_DEMO` (o ponerla en `false`) para ocultar el recuadro de cuentas de prueba.
3. Compartir las contraseñas nuevas solo con el equipo y el docente.

## Ahorro de crédito

- **Serverless** (el servicio se duerme y no consume cómputo mientras duerme; según la documentación de Railway, entre 5 y 10 minutos después de su último tráfico de salida, y despierta con la siguiente visita):
  - En el **plan gratuito** (US$ 1 al mes) los servicios ya funcionan así; no hay que activar nada.
  - En la **prueba** de 30 días o en un plan de pago, se activa en el panel de configuración del servicio (opción *Serverless*).
- La primera visita después de dormir tarda unos segundos: abrir la web un momento antes de la sustentación.
- Si la prueba de 30 días terminó, los servicios se detienen: hay que pasar al plan gratuito desde la página *Plans* y volver a publicar.
- Cada cambio en `main` vuelve a publicar. Conviene juntar los cambios y publicar una sola vez.
- El consumo se revisa en **Usage**.

## Datos de prueba

No ejecutar la batería de pruebas de `qa-final/` contra la web publicada: crea ventas, compras y clientes de prueba en la base real. Las pruebas se hacen en local con una base temporal (`DB_PATH`). En la web solo se hace la verificación corta descrita en `qa-final/`.

## Publicación realizada

- **Enlace:** <https://paso-erp.up.railway.app> (dominio de Railway renombrado desde el generado automáticamente).
- **Proyecto en Railway:** `paso-erp` (plan gratuito, entorno `production`), servicio `paso-erp` conectado a `main` de este repositorio, volumen `paso-datos` montado en `/data`.
- **Variables:** `DB_PATH=/data/erp.sqlite`, `COOKIE_SECURE=true`, `TRUST_PROXY=true`, `PASO_DEMO=true`.
- **Verificación corta en la web** (sin crear datos): `/api/health` correcto; inicio de sesión de los 3 roles; recuadro de cuentas de prueba visible; `http://` redirige a `https://` y la cookie de sesión lleva `Secure`; tras reiniciar el servicio se conservaron los 12 productos, las 32 ventas, los 3 usuarios y la sesión abierta (el volumen guarda la base).
