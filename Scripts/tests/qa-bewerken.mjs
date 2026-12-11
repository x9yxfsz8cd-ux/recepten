/* Bewerken: wat er in de preview staat moet weer netjes uit elkaar komen.
   "200 g" terug naar hoeveelheid 200 en eenheid g, "naar smaak" naar 0. */
import fs from 'fs';

let ok = 0, fout = 0;
const test = (naam, waarde, verwacht) => {
  const goed = JSON.stringify(waarde) === JSON.stringify(verwacht);
  goed ? ok++ : fout++;
  console.log(`  ${goed ? 'ok  ' : 'FOUT'}  ${naam}` +
    (goed ? '' : `\n          kreeg ${JSON.stringify(waarde)}, verwacht ${JSON.stringify(verwacht)}`));
};

// ── nep-DOM met alleen wat leesPreviewTerug aanraakt ─────────────────────
const maakSpan = (tekst, klasse = '') => ({
  textContent: tekst, className: klasse,
  querySelector(sel) {
    const k = sel.replace('.', '');
    return this._kinderen?.find(x => x.className.includes(k)) || null;
  },
  querySelectorAll() { return this._kinderen || []; },
});

function bouwDom(recept) {
  const ingLis = recept.ingredienten.map((ing, i) => {
    const naam = maakSpan(ing._naam ?? ing.naam, 'ingredient-naam');
    const hoev = maakSpan(ing._toon ?? `${ing.hoeveelheid} ${ing.eenheid}`, 'ingredient-hoeveelheid');
    const li = maakSpan('', ''); li.dataset = { i: String(i) };
    li._kinderen = [naam, hoev];
    return li;
  });
  const stapDivs = recept.stappen.map((st, i) => {
    const nr = maakSpan(String(st.nummer), 'preview-stap-nr');
    const tx = maakSpan(st._tekst ?? st.tekst, '');
    const div = maakSpan('', 'preview-stap'); div.dataset = { i: String(i) };
    div._kinderen = [nr, tx];
    return div;
  });
  const titel = maakSpan(recept._titel ?? recept.titel, '');
  globalThis.document = {
    getElementById: (id) => id === 'pv-titel' ? titel : maakSpan(''),
    querySelectorAll: (sel) => sel.includes('pv-ingredienten') ? ingLis
                            : sel.includes('pv-stappen') ? stapDivs : [],
  };
}

const html = fs.readFileSync('docs/import.html', 'utf8');
const a = html.indexOf('function leesPreviewTerug');
const b = html.indexOf('function toonPreview');
const maak = (r) => new Function('bewerkModus', 'huidigRecept',
  html.slice(a, b) + '; return leesPreviewTerug;')(true, r);

console.log('── hoeveelheid en eenheid weer uit elkaar ─────────────────');
let r = { titel: 'Test', ingredienten: [
  { naam: 'pasta', hoeveelheid: 200, eenheid: 'g', _toon: '400 g' },
  { naam: 'ui', hoeveelheid: 1, eenheid: 'stuks', _toon: '2 stuks' },
  { naam: 'olie', hoeveelheid: 1, eenheid: 'el', _toon: '1,5 el' },
  { naam: 'peper', hoeveelheid: 0, eenheid: 'naar smaak', _toon: 'naar smaak' },
], stappen: [{ nummer: 1, tekst: 'Kook.' }] };
bouwDom(r); maak(r)();
test('gram', [r.ingredienten[0].hoeveelheid, r.ingredienten[0].eenheid], [400, 'g']);
test('stuks', [r.ingredienten[1].hoeveelheid, r.ingredienten[1].eenheid], [2, 'stuks']);
test('komma wordt punt', [r.ingredienten[2].hoeveelheid, r.ingredienten[2].eenheid], [1.5, 'el']);
test('naar smaak blijft 0', [r.ingredienten[3].hoeveelheid, r.ingredienten[3].eenheid], [0, 'naar smaak']);

console.log('\n── tekst aanpassen ────────────────────────────────────────');
r = { titel: 'Oud', _titel: 'Nieuwe titel', ingredienten: [
  { naam: 'ui', hoeveelheid: 1, eenheid: 'stuks', _naam: 'rode ui, gesnipperd' }],
  stappen: [{ nummer: 1, tekst: 'Oude stap', _tekst: 'Snipper de ui fijn.' }] };
bouwDom(r); maak(r)();
test('titel', r.titel, 'Nieuwe titel');
test('ingrediëntnaam', r.ingredienten[0].naam, 'rode ui, gesnipperd');
test('staptekst', r.stappen[0].tekst, 'Snipper de ui fijn.');

console.log('\n── lege velden overschrijven niets ────────────────────────');
r = { titel: 'Blijft', _titel: '   ', ingredienten: [
  { naam: 'ui', hoeveelheid: 1, eenheid: 'stuks', _naam: '' }],
  stappen: [{ nummer: 1, tekst: 'Blijft ook', _tekst: '' }] };
bouwDom(r); maak(r)();
test('lege titel genegeerd', r.titel, 'Blijft');
test('lege naam genegeerd', r.ingredienten[0].naam, 'ui');
test('lege stap genegeerd', r.stappen[0].tekst, 'Blijft ook');

console.log(`\n${ok} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
