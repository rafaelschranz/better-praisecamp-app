// Vor jedem Commit ausführen: node stamp.mjs
// Hängt an jedes Skript eine Prüfsumme (?v=…), damit ein Gerät nie alte und neue Dateien mischt.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const sum = s => createHash('sha256').update(s).digest('hex').slice(0, 10);
const JS = ['info.js', 'data.js', 'app.js', 'locate.js', 'events.js', 'plan.js', 'push.js', 'treff.js', 'countdown.js', 'group.js', 'fotos.js', 'regen.js', 'night.js'];
const stamp = (text, q) => JS.reduce((t, f) => t.replace(new RegExp(`${q}${f.replace('.', '\\.')}(\\?v=\\w+)?${q}`), `${q}${f}?v=${sum(read(f))}${q}`), text);
const page = stamp(read('index.html'), '"'), sw = stamp(read('sw.js'), "'").replace(/VERSION = '\w*'/, `VERSION = '${sum(page)}'`);
if (process.argv[2] === '--check') { if (page !== read('index.html') || sw !== read('sw.js')) { console.error('Nicht gestempelt: node stamp.mjs ausführen'); process.exit(1); } }
else { writeFileSync(new URL('index.html', import.meta.url), page); writeFileSync(new URL('sw.js', import.meta.url), sw); }
