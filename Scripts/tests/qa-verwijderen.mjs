/* Het bevestigen van verwijderen. Twee tikken, met een venster ertussen.
   Zes seconden bleek te kort: je leest de uitleg die net verscheen en
   ondertussen springt de knop terug zonder dat je iets ziet. */
import fs from 'fs';

let ok = 0, fout = 0;
const test = (naam, waarde, verwacht) => {
  const goed = JSON.stringify(waarde) === JSON.stringify(verwacht);
  goed ? ok++ : fout++;
  console.log(`  ${goed ? 'ok  ' : 'FOUT'}  ${naam}` +
    (goed ? '' : `\n          kreeg ${JSON.stringify(waarde)}, verwacht ${JSON.stringify(verwacht)}`));
};

// ── klok die we zelf vooruit zetten ─────────────────────────────────────
let tikkers = [];
globalThis.setInterval = (fn, ms) => { const h = { fn, ms }; tikkers.push(h); return h; };
globalThis.clearInterval = (h) => { tikkers = tikkers.filter(x => x !== h); };
globalThis.setTimeout = (fn) => { return null; };
const seconden = (n) => { for (let i = 0; i < n; i++) tikkers.slice().forEach(h => h.fn()); };

const maakEl = () => ({ textContent: '', hidden: false, disabled: false,
  _cls: new Set(),
  classList: { add(...x){ x.forEach(y=>maakEl._huidig._cls.add(y)); },
               remove(...x){ x.forEach(y=>maakEl._huidig._cls.delete(y)); },
               contains(x){ return maakEl._huidig._cls.has(x); } } });

function verseDom() {
  const knop = { textContent: 'Verwijder dit recept', hidden: false, disabled: false, _cls: new Set() };
  knop.classList = { add: (...x) => x.forEach(y => knop._cls.add(y)),
                     remove: (...x) => x.forEach(y => knop._cls.delete(y)),
                     contains: (x) => knop._cls.has(x) };
  const uitleg = { textContent: '', hidden: true };
  globalThis.document = { getElementById: (id) =>
    id === 'verwijder-btn' ? knop : id === 'verwijder-uitleg' ? uitleg : null };
  return { knop, uitleg };
}

const html = fs.readFileSync('docs/recept.html', 'utf8');
const a = html.indexOf('let verwijderBevestigd');
const b = html.indexOf('// ── FAVORIETEN ──');
let verwijderdAangeroepen = 0;
const maak = () => new Function('heeftToken', 'vraagToken', 'verwijderRecept', 'recept', 'toonToast',
  html.slice(a, b) + '; return vraagVerwijderen;')(
    () => true, () => {}, async () => { verwijderdAangeroepen++; return 42; },
    { id: 'r001', titel: 'Test' }, () => {});

console.log('── eerste tik zet de bevestigstand aan ────────────────────');
let { knop, uitleg } = verseDom();
let vraag = maak();
await vraag();
test('knop vraagt om bevestiging', /Zeker weten/.test(knop.textContent), true);
test('aftellen begint op 12', /\(12\)/.test(knop.textContent), true);
test('waarschuwingskleur aan', knop.classList.contains('verwijder-btn--zeker'), true);
test('uitleg zichtbaar', uitleg.hidden, false);

console.log('\n── het aftellen loopt zichtbaar ───────────────────────────');
seconden(5);
test('na 5 seconden staat er nog 7', /\(7\)/.test(knop.textContent), true);
test('nog steeds in bevestigstand', knop.classList.contains('verwijder-btn--zeker'), true);

console.log('\n── zes seconden is niet meer genoeg om af te breken ───────');
seconden(1);
test('na 6 seconden nog steeds actief', /Zeker weten/.test(knop.textContent), true);

console.log('\n── na twaalf seconden valt hij terug ──────────────────────');
seconden(6);
test('knop staat weer normaal', knop.textContent, 'Verwijder dit recept');
test('kleur weg', knop.classList.contains('verwijder-btn--zeker'), false);
test('uitleg verborgen', uitleg.hidden, true);
test('er is niets verwijderd', verwijderdAangeroepen, 0);

console.log('\n── twee tikken binnen het venster verwijdert ──────────────');
({ knop, uitleg } = verseDom());
vraag = maak();
verwijderdAangeroepen = 0;
await vraag();
seconden(3);
await vraag();
test('verwijderen is aangeroepen', verwijderdAangeroepen, 1);
test('knop meldt het resultaat', knop.textContent, 'Verwijderd');
test('aantal teruggemeld', /42/.test(uitleg.textContent), true);

console.log('\n── het aftellen stopt na het verwijderen ──────────────────');
const voor = knop.textContent;
seconden(15);
test('tekst blijft staan', knop.textContent, voor);

console.log(`\n${ok} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
