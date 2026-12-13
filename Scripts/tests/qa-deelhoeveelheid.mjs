/* Hoeveel van een ingrediënt gaat er in déze stap?

   Het chipje onder een stap toonde altijd het totaal uit de lijst, ook bij
   "voeg 1/3 van de bouillon toe". Dertig stappen noemen maar een deel, en dat
   is precies waar je aan het fornuis op vastloopt. */
import fs from 'fs';

let ok = 0, fout = 0;
const test = (naam, waarde, verwacht) => {
  const goed = JSON.stringify(waarde) === JSON.stringify(verwacht);
  goed ? ok++ : fout++;
  console.log(`  ${goed ? 'ok  ' : 'FOUT'}  ${naam}` +
    (goed ? '' : `\n          kreeg ${JSON.stringify(waarde)}, verwacht ${JSON.stringify(verwacht)}`));
};

const html = fs.readFileSync('docs/recept.html', 'utf8');
const a = html.indexOf('const ING_STOP') > 0 ? html.indexOf('const ING_STOP')
                                             : html.indexOf('const woordenVan');
const b = html.indexOf('function stapNodigHtml');
const fmt = (v) => String(Math.round(v * 10) / 10).replace('.', ',');
const maak = (recept) => new Function('recept', 'huidigPorties', 'basisPorties', 'formatHoeveelheid',
  html.slice(a, b) + '; return { deelKaart, hoeveelheidTekst, ingredientenVoorStap };')(
    recept, recept.porties, recept.porties, fmt);

const recept = (ing, stap) => ({ porties: 4,
  ingredienten: ing.map(([naam, h, e]) => ({ naam, hoeveelheid: h, eenheid: e })),
  stappen: [{ nummer: 1, tekst: stap }] });

const toon = (ing, stap, naam) => {
  const r = recept(ing, stap);
  const F = maak(r);
  const i = r.ingredienten.find(x => x.naam === naam);
  return F.hoeveelheidTekst(i, stap);
};

console.log('── een deel van een ingrediënt ────────────────────────────');
test('1/3 van de bouillon',
  toon([['bouillon', 1200, 'ml']], 'Voeg 1/3 van de bouillon toe.', 'bouillon'), '400 ml');
test('de helft van de kaas',
  toon([['kaas', 100, 'g']], 'Rasp de helft van de kaas erover.', 'kaas'), '50 g');
test('driekwart van de tomaten',
  toon([['cherrytomaten', 500, 'g']], 'Voeg driekwart van de cherrytomaten toe.', 'cherrytomaten'), '375 g');
test('2/3 van het deeg',
  toon([['deeg', 600, 'g']], 'Gebruik 2/3 van het deeg voor de bodem.', 'deeg'), '400 g');
test('de rest wordt niet uitgerekend',
  toon([['kaas', 100, 'g']], 'Rasp de rest van de kaas erover.', 'kaas'), 'de rest');
test('resterende telt ook',
  toon([['boter', 3, 'el']], 'Verhit de resterende boter.', 'boter'), 'de rest');

console.log('\n── zonder bepaling blijft het totaal staan ────────────────');
test('gewone stap',
  toon([['bouillon', 1200, 'ml']], 'Voeg de bouillon toe.', 'bouillon'), '1200 ml');

console.log('\n── de bepaling hoort bij het eerstvolgende ingrediënt ─────');
/* Dit ging eerst mis: een venster van veertig tekens pakte ook het ingrediënt
   dat er toevallig vlak bij stond. */
let r = recept([['rijstazijn', 120, 'ml'], ['bosuien', 3, 'stuks']],
  'Besprenkel met de rest van de rijstazijn. Snijd de bosuien in ringetjes.');
let F = maak(r);
test('rijstazijn krijgt de rest', F.hoeveelheidTekst(r.ingredienten[0], r.stappen[0].tekst), 'de rest');
test('bosui niet', F.hoeveelheidTekst(r.ingredienten[1], r.stappen[0].tekst), '3');

r = recept([['bouillon', 400, 'ml'], ['risottorijst', 150, 'g']],
  'Voeg 1/3 van de bouillon toe en laat de rijst die langzaam opnemen.');
F = maak(r);
test('bouillon krijgt een derde', F.hoeveelheidTekst(r.ingredienten[0], r.stappen[0].tekst), '133,3 ml');
test('rijst blijft heel', F.hoeveelheidTekst(r.ingredienten[1], r.stappen[0].tekst), '150 g');

r = recept([['olijfolie', 2, 'el'], ['eieren', 6, 'stuks']],
  'Roer de za\'atar door de overgebleven olie en besprenkel de eieren ermee.');
F = maak(r);
test('olie krijgt de rest', F.hoeveelheidTekst(r.ingredienten[0], r.stappen[0].tekst), 'de rest');
test('eieren blijven heel', F.hoeveelheidTekst(r.ingredienten[1], r.stappen[0].tekst), '6');

console.log('\n── naar smaak blijft naar smaak ───────────────────────────');
test('geen hoeveelheid',
  toon([['peper', 0, 'naar smaak']], 'Voeg de helft van de peper toe.', 'peper'), 'naar smaak');

console.log(`\n${ok} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
