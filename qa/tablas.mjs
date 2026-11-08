// Genera las tablas de la matriz de validación para registro/QA_INFORME.md a partir de qa/resultados/.
// Uso: node qa/tablas.mjs > qa/resultados/tablas.md
import { readFileSync } from 'node:fs';

const load = name => JSON.parse(readFileSync(new URL(`resultados/${name}.json`, import.meta.url), 'utf8'));
const api = load('campos-api');
const ui = load('ui');
const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 110);
const short = s => (String(s).length > 40 ? `${String(s).slice(0, 37)}…` : s);

// Une la capa UI con la de API por formulario + campo + entrada cuando coinciden.
const uiKey = f => `${f.form}|${f.field}|${f.input}`;
const uiByKey = new Map(ui.fields.map(f => [uiKey(f), f]));
const uiText = f => {
  if (!f) return '—';
  if (f.blocked) return `Navegador bloquea: "${cell(f.browserMessage)}"`;
  if (f.serverMessage) return `Muestra: "${cell(f.serverMessage)}"`;
  return f.status ? `Aceptado (${f.status})` : 'Sin respuesta';
};

console.log('| Formulario | Campo | Regla esperada | Entrada | Resultado API | Resultado UI | Estado |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
for (const r of api) {
  const u = uiByKey.get(`${r.form}|${r.field}|${r.input}`);
  const apiText = `${r.status}${r.message ? ` "${cell(r.message)}"` : ''}`;
  const estado = !r.pass ? 'DEFECTO' : u && u.estado !== 'OK' ? u.estado : 'OK';
  console.log(`| ${r.form} | ${r.field} | ${cell(r.rule)} | ${cell(short(r.input))} | ${apiText} | ${uiText(u)} | ${estado} |`);
  if (u) uiByKey.delete(uiKey(u));
}
for (const u of uiByKey.values())
  console.log(`| ${u.form} | ${u.field} | (solo UI; ${u.where === 'nav' ? 'regla expresable en HTML' : u.where === 'ok' ? 'valor válido' : 'regla del servidor'}) | ${cell(short(u.input))} | — | ${uiText(u)} | ${u.estado} |`);
