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
   | `COOKIE_SECURE` | `true` | La cookie de sesión solo viaja por HTTPS |
   | `PASO_DEMO` | no definir (o `false`) | Oculta los botones de cuentas de prueba del inicio. Definir `true` solo si el equipo quiere mostrarlos en la sustentación |

   `PORT` lo asigna Railway. `HOST` no hace falta: en Railway el servidor escucha en `0.0.0.0` automáticamente (`server/server.mjs`).
5. **Dominio público**: *Settings → Networking → Generate Domain*. Railway entrega una dirección `https://….up.railway.app`.
6. Comprobar: abrir `https://<dominio>/api/health`. Debe responder `{"ok":true,"application":"PASO ERP"}`.

## Después de publicar (seguridad)

La primera vez que arranca con una base vacía, el sistema crea tres cuentas de demostración con contraseñas conocidas (están en `README.md`). Como el sitio es público:

1. Entrar como administrador y, en **Usuarios**, cambiar la contraseña de las tres cuentas.
2. Compartir las contraseñas nuevas solo con el equipo y el docente.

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
