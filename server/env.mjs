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
