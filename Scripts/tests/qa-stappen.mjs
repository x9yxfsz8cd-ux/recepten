import fs from 'fs';
// Knipt de stap-vergelijking uit recept.html en draait hem op alle recepten.
const bron = fs.readFileSync('docs/recept.html', 'utf8');
const van = bron.indexOf('    const ING_STOP'), tot = bron.indexOf('    // "200 g" voor het gekozen');
if (van < 0 || tot < 0) { console.log('  FOUT  knipmarkering niet gevonden in recept.html'); process.exit(1); }
const maak = new Function('recept', bron.slice(van, tot) + '; return ingredientenVoorStap;');
const rs = JSON.parse(fs.readFileSync('docs/data/recepten.json', 'utf8')).recepten;

let ok = 0, fout = 0;
const test = (n, g) => { g ? ok++ : fout++; console.log(`  ${g ? 'ok  ' : 'FOUT'}  ${n}`); };
const nodig = (titel, nr) => {
  const r = rs.find(r => r.titel.includes(titel));
  return maak(r)(r.stappen.find(s => s.nummer === nr).tekst).map(i => i.naam);
};

console.log('── bekende stappen ────────────────────────────────────────');
const b1 = nodig('Burrito met kip', 1);
test('burrito stap 1: rijst → langgraanrijst', b1.includes('langgraanrijst'));
test('burrito stap 1: bouillonblokje gevonden', b1.includes('kippenbouillonblokje'));
test('burrito stap 4: "de ui" → rode ui', nodig('Burrito met kip', 4).includes('rode ui'));
test('burrito stap 6 haalt geen kruiden binnen via "burrito\'s"',
  !nodig('Burrito met kip', 6).some(n => n.startsWith('tex-mex')));

console.log('\n── dekking over alle recepten ─────────────────────────────');
let tot2 = 0, los = 0;
for (const r of rs) {
  const v = maak(r), gezien = new Set();
  r.stappen.forEach(s => v(s.tekst).forEach(i => gezien.add(i.naam)));
  r.ingredienten.forEach(i => { tot2++; if (!gezien.has(i.naam)) los++; });
}
console.log(`  ${tot2 - los} van ${tot2} ingrediënten staan bij minstens één stap`);
test('minstens 95% gekoppeld', (tot2 - los) / tot2 >= 0.95);

console.log(`\n${ok} ok, ${fout} fout`);
process.exit(fout ? 1 : 0);
