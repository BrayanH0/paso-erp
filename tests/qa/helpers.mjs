// Ayudantes de QA: servidor en proceso con base temporal (:memory: o carpeta temporal). Nunca usa data/erp.sqlite.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase, DEMO_ACCOUNTS } from '../../server/database.mjs';
import { createApp } from '../../server/app.mjs';

export const account = role => DEMO_ACCOUNTS.find(a => a.role === role);

export async function startServer({ file = false } = {}) {
  let dir = null;
  let path = ':memory:';
  if (file) {
    dir = mkdtempSync(join(tmpdir(), 'paso-qa-'));
    path = join(dir, 'erp.sqlite');
  }
  const db = openDatabase(path);
  const server = createApp(db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(p, { body, cookie, method, raw, headers = {} } = {}) {
    const started = performance.now();
    const response = await fetch(`${base}/api${p}`, {
      method: method || (body === undefined && raw === undefined ? 'GET' : 'POST'),
      headers: {
        ...(body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
      ...(raw !== undefined ? { body: raw } : body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    let data = {};
    try {
      data = JSON.parse(text);
    } catch {
      data = { text };
    }
    return {
      status: response.status,
      body: data,
      ms: performance.now() - started,
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }
  async function login(role = 'admin') {
    const a = account(role);
    const r = await request('/auth/login', { body: { email: a.email, password: a.password } });
    if (r.status !== 200) throw new Error(`login ${role}: ${r.status} ${JSON.stringify(r.body)}`);
    return r.cookie;
  }
  async function close() {
    await new Promise(resolve => server.close(resolve));
    db.close();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
  return { db, base, path, request, login, close };
}

// Guarda resultados en qa/resultados/ para el informe.
export function saveResults(name, data) {
  const dir = new URL('../../qa/resultados/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL(`${name}.json`, dir), JSON.stringify(data, null, 2));
}

let counter = 0;
export const uniq = () => `${Date.now().toString(36)}${(counter++).toString(36)}`.toUpperCase();
