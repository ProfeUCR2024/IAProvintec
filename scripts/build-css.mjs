/**
 * Compila css/tailwind.css a partir de las clases usadas en index.html y js/*.js.
 * Uso:  node scripts/build-css.mjs
 * Requiere tailwindcss v4 (npm i -D tailwindcss@4). Busca el paquete en node_modules del
 * proyecto o en la ruta indicada por TAILWIND_PATH.
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
let twDir;
try {
  twDir = dirname(require.resolve('tailwindcss/package.json', { paths: [root, process.env.TAILWIND_PATH || ''].filter(Boolean) }));
} catch {
  console.error('No se encontró tailwindcss v4. Instálalo con: npm i -D tailwindcss@4');
  process.exit(1);
}
const { compile } = await import(pathToFileURL(join(twDir, 'dist/lib.mjs')).href);

const input = readFileSync(join(root, 'css/tailwind.src.css'), 'utf8');
const compiler = await compile(input, {
  base: root,
  loadStylesheet: async (id, base) => {
    const path = id === 'tailwindcss' ? join(twDir, 'index.css') : id.startsWith('tailwindcss/') ? join(twDir, id.slice(12)) : resolve(base, id);
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') };
  }
});

// Candidatos: cualquier token que parezca una clase en HTML y JS.
const sources = ['index.html', ...readdirSync(join(root, 'js')).filter(f => f.endsWith('.js')).map(f => `js/${f}`)];
const candidates = new Set();
for (const file of sources) {
  const text = readFileSync(join(root, file), 'utf8');
  for (const token of text.split(/[\s"'`<>={}(),;]+/)) {
    if (token && token.length < 80 && /^[!-]?[a-z@\[]/.test(token)) candidates.add(token.replace(/^[.]/, ''));
  }
}
const css = compiler.build([...candidates]);
writeFileSync(join(root, 'css/tailwind.css'), css);
console.log(`css/tailwind.css generado (${(css.length / 1024).toFixed(1)} KB, ${candidates.size} candidatos revisados)`);
