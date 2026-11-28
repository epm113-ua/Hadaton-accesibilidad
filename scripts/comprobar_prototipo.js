// Comprueba el prototipo: sintaxis de los dos scripts y recorridos guiados contra el módulo puro.
// Uso: node comprobar_prototipo.js <ruta del HTML>
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync(process.argv[2], 'utf8');
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (scripts.length !== 2) throw new Error('Se esperaban 2 scripts, hay ' + scripts.length);

// 1. Sintaxis de ambos bloques
scripts.forEach((s, i) => { new vm.Script(s, { filename: 'script' + i + '.js' }); });
console.log('Sintaxis OK en los 2 scripts');

// 2. Módulo puro + escenarios
const esc = html.match(/\/\*ESC\*\/([\s\S]*?)\/\*FIN-ESC\*\//)[1];
const ctx = {};
vm.createContext(ctx);
vm.runInContext(scripts[0] + '\n' + esc + '\nthis.Ident = Ident; this.ESCENARIOS = ESCENARIOS;', ctx);
const { Ident, ESCENARIOS } = ctx;

// Todas las acciones de los escenarios existen
for (const s of ESCENARIOS) for (const a of s.pasos) if (!Ident.ACCIONES[a]) throw new Error('Acción desconocida: ' + a);

const avisos = new Set();
for (const s of ESCENARIOS) {
  console.log('\n=== ' + s.titulo + ' ===');
  let e = Ident.inicial();
  avisos.add(e.aviso);
  for (const a of s.pasos) {
    e = Ident.aplicar(e, a);
    avisos.add(e.aviso);
    const extra = e.rechazo ? '  RECHAZO: ' + e.rechazo : '  aviso: ' + e.aviso + ' [' + e.senal + ']';
    console.log(a.padEnd(20) + '→ ' + e.paso.padEnd(14) + ' fallosChip=' + e.fallosChip + ' canFallos=' + e.can.fallos + ' ayuda=' + e.nivelAyuda + ' ruta=' + e.ruta + extra);
  }
}

// 3. Longitud en braille de todos los avisos alcanzables en los escenarios y de los recordatorios
for (const p of Object.values(Ident.PASOS)) avisos.add(p.recuerda);
console.log('\n=== Celdas braille por aviso (máx. 40) ===');
[...avisos].map(t => [Ident.braille(t).length, t]).sort((a, b) => b[0] - a[0]).forEach(([n, t]) => console.log(String(n).padStart(3) + (n > 40 ? ' LARGO ' : '       ') + t));
