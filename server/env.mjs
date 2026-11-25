import { isIP } from 'node:net';

// Variables de entorno de tipo "activar/desactivar": acepta 1 y true, sin distinguir mayúsculas ni espacios.
export const envFlag = value => ['1', 'true'].includes(String(value ?? '').trim().toLowerCase());

// Dirección del visitante para el bloqueo de intentos de acceso. Detrás de un proxy (Railway) todas las conexiones
// llegan desde la dirección del proxy; con TRUST_PROXY=true se usa X-Real-IP, siempre que sea una IP válida.
export function clientAddress(req, trustProxy = false) {
  if (trustProxy) {
    const real = String(req.headers['x-real-ip'] ?? '').trim();
    if (isIP(real)) return real;
  }
  return req.socket.remoteAddress;
}

// Opciones del servidor a partir de las variables de entorno.
// En Railway (RAILWAY_ENVIRONMENT definido) TRUST_PROXY y COOKIE_SECURE quedan activos por defecto, porque allí siempre hay
// un proxy y HTTPS; una variable explícita (false o 0) los apaga. Fuera de Railway quedan apagados salvo que se activen.
export function serverFlags(env) {
  const onRailway = Boolean(env.RAILWAY_ENVIRONMENT);
  const flag = (name, byDefault) => env[name] !== undefined && env[name] !== '' ? envFlag(env[name]) : byDefault;
  return {
    demo: env.PASO_DEMO ? envFlag(env.PASO_DEMO) : !onRailway,
    trustProxy: flag('TRUST_PROXY', onRailway),
    secureCookie: flag('COOKIE_SECURE', onRailway),
  };
}
