import { envFlag } from './env.mjs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.mjs';
import { createApp } from './app.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)),'..');
const path = resolve(root,process.env.DB_PATH || 'data/erp.sqlite');
// En Railway se escucha en todas las interfaces; en una PC local, solo en este equipo.
const host = process.env.HOST || (process.env.RAILWAY_ENVIRONMENT ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || 3100);
if(!Number.isInteger(port) || port<0 || port>65535) {
  console.error('PORT debe ser un entero entre 1 y 65535 (0 se reserva para pruebas).');
  process.exit(1);
}
const db = openDatabase(path);
// Modo demo (botones de cuentas de prueba en el inicio): activo en una PC local, apagado en Railway salvo PASO_DEMO=true.
const demo = process.env.PASO_DEMO ? envFlag(process.env.PASO_DEMO) : !process.env.RAILWAY_ENVIRONMENT;
// Detrás del proxy de Railway: TRUST_PROXY=true para que el bloqueo de intentos use la IP real del visitante (X-Real-IP).
const trustProxy = envFlag(process.env.TRUST_PROXY);
const app = createApp(db,{secureCookie:process.env.COOKIE_SECURE==='true',demo,trustProxy});
app.listen(port,host,() => console.log(`PASO ERP disponible en http://${host}:${app.address().port}\nBase de datos: ${path}\nCtrl+C para detener.`));
app.on('error',error => {
  console.error(error.code === 'EADDRINUSE' ? `El puerto ${port} está ocupado. Usa otro valor en PORT.` : error.message);
  db.close(); process.exitCode=1;
});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,() => app.close(() => { db.close(); process.exit(0); }));
