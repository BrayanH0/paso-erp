import { launch, loginAs, shot, api, rec, goto, sleep, today, BASE } from './lib.mjs';
import { readFileSync, readdirSync } from 'node:fs';
const CSV = 'C:/Users/braya/Downloads/PASO-ERP-repo/qa-final/salidas/csv';
const { browser, context, page } = await launch({ acceptDownloads: true });
await loginAs(page, 'admin');
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const cash = readFileSync(`${CSV}/paso-caja-${today}-${today}.csv`, 'utf8');
const sales = readFileSync(`${CSV}/paso-ventas-${today}-${today}.csv`, 'utf8');
const lines = cash.replace(/^\uFEFF/, '').split('\r\n');

// CP-73 importes negativos del CSV de caja
const v = await context.newPage();
await v.setContent(`<meta charset=utf-8><style>body{font:14px Segoe UI;margin:24px}pre{background:#f4f6f4;padding:10px}mark{background:#ffd7d2}</style><h2>CP-73 · ${'paso-caja-' + today + '-' + today}.csv (archivo descargado, sin editar)</h2><pre>${lines.map(l => l.includes('Egreso') ? `<mark>${esc(l)}</mark>` : esc(l)).join('\n')}</pre><p>La columna "Importe PEN" del egreso contiene <b>'-20.00</b> (con apóstrofo inicial). Las filas de ingreso contienen números sin apóstrofo. Al abrir el CSV en una hoja de cálculo, el egreso queda como texto y no se resta en una suma de la columna.</p>`);
const s73 = await shot(v, 'CP-73', 'csv-caja-egreso-como-texto', { full: true });
const expense = lines.find(l => l.includes('Egreso')).split(';')[4];
rec('CP-73', { status: expense === '"-20.00"' ? 'Aprobado' : 'Fallido', obtained: `El egreso de S/ 20.00 se exporta como ${expense}. Los ingresos y ventas se exportan como números (por ejemplo ${lines[1].split(';')[4]}). Suma de la columna en una hoja de cálculo: el egreso no se resta.`, shots: [s73] });

// CP-74 fechas del CSV en hora de Lima
const sl = sales.replace(/^\uFEFF/, '').split('\r\n');
const conv = sl.slice(1, 4).map(l => { const utc = l.split(';')[1].replace(/"/g, ''); return `${utc} → Lima ${new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' }).format(new Date(utc))}`; });
await v.setContent(`<meta charset=utf-8><style>body{font:14px Segoe UI;margin:24px}pre{background:#f4f6f4;padding:10px}</style><h2>CP-74 · paso-ventas-${today}-${today}.csv</h2><pre>${esc(sl.slice(0, 4).join('\n'))}</pre><h3>Conversión de las tres primeras fechas</h3><pre>${esc(conv.join('\n'))}</pre><p>El encabezado dice "Fecha UTC" y los valores son marcas ISO en UTC. Una venta hecha en Lima entre las 19:00 y las 23:59 aparece en el CSV con la fecha del día siguiente, aunque el reporte la cuenta en su día de Lima.</p>`);
const s74 = await shot(v, 'CP-74', 'csv-fechas-en-utc', { full: true });
rec('CP-74', { status: sl[0].includes('UTC') ? 'Fallido' : 'Aprobado', obtained: `Encabezado: ${sl[0].split(';')[1]}. Ejemplo: ${conv[0]}. Las ventas de 19:00 a 23:59 (Lima) se exportan con la fecha del día siguiente; el CSV de caja usa el mismo formato.`, shots: [s74] });
await browser.close();
