/* De afgeleide velden in import.html: wat komt er bij 'Pak alvast', welk
   ovenprogramma, en kloppen de tijden. Dit draait bij elk nieuw recept dat
   via de telefoon binnenkomt, en er zat nog geen enkele test op. */
import fs from 'fs';

let ok = 0, fout = 0;
const test = (naam, waarde, verwacht) => {
  const goed = JSON.stringify(waarde) === JSON.stringify(verwacht);
  goed ? ok++ : fout++;
  console.log(`  ${goed ? 'ok  ' : 'FOUT'}  ${naam}` +
    (goed ? '' : `\n          kreeg ${JSON.stringify(waarde)}, verwacht ${JSON.stringify(verwacht)}`));
};
const bevat = (naam, lijst, wat) => test(naam, (lijst || []).includes(wat), true);
const bevatNiet = (naam, lijst, wat) => test(naam, (lijst || []).includes(wat), false);

const html = fs.readFileSync('docs/import.html', 'utf8');
const a = html.indexOf('const GEREEDSCHAP');
const b = html.indexOf('function toonPreview');
const A = new Function(html.slice(a, b) + '; return { vulAfgeleideVelden };')();

const maak = (stappen, ing = [], extra = {}) => {
  const r = { stappen: stappen.map((t, i) => ({ nummer: i + 1, tekst: t })),
              ingredienten: ing.map(n => ({ naam: n, hoeveelheid: 1, eenheid: 'stuks' })),
              bereidingstijd: 30, actieve_tijd: 30, passieve_tijd: 0, bron: '', ...extra };
  A.vulAfgeleideVelden(r);
  return r;
};

console.log('── de terugkerende bugsoort: woordgrenzen ─────────────────');
bevatNiet('olijfolie levert geen aluminiumfolie',
  maak(['Meng met 2 el olijfolie en peper.']).benodigdheden, 'aluminiumfolie');
bevatNiet('koekenpan levert geen koekvorm',
  maak(['Verhit de koekenpan en bak de ui.']).benodigdheden, 'springvorm');
test('zelfrijzend bakmeel geeft geen rijsprogramma',
  /rijzen/i.test(maak(['Meng 200 g zelfrijzend bakmeel met water.',
                       'Bak 20 minuten in de oven.']).ovenprogramma || ''), false);
bevatNiet('grillpan is geen ovengrill',
  [maak(['Verhit de grillpan en gril de courgette.']).ovenprogramma || ''], 'Turbogrill');

console.log('\n── gereedschap dat je echt moet pakken ────────────────────');
bevat('springvorm', maak(['Vet de springvorm in en stort het beslag erin.']).benodigdheden, 'springvorm');
bevat('staafmixer bij pureren',
  maak(['Pureer de soep tot hij glad is.']).benodigdheden, 'staafmixer of blender');
test('geen dubbele mixer',
  maak(['Pureer met de blender of staafmixer.']).benodigdheden
    .filter(x => /blender|staafmixer/.test(x)).length, 1);

console.log('\n── ovenprogramma ──────────────────────────────────────────');
test('zonder oven geen advies',
  maak(['Kook de pasta.', 'Meng met de saus.']).ovenprogramma, undefined);
test('bakplaat krijgt hetelucht',
  /Hetelucht/.test(maak(['Verdeel over de bakplaat.',
                         'Zet 25 minuten in de oven.']).ovenprogramma || ''), true);
test('taart krijgt boven- en onderwarmte',
  /onderwarmte/.test(maak(['Vet de springvorm in.',
                           'Bak de taart 40 minuten in de oven.']).ovenprogramma || ''), true);

console.log('\n── tijden moeten optellen ─────────────────────────────────');
const t1 = maak(['Zet 40 minuten in de oven.'], [], { bereidingstijd: 50, actieve_tijd: 10, passieve_tijd: 0 });
test('passieve tijd wordt bijgetrokken', t1.actieve_tijd + t1.passieve_tijd, t1.bereidingstijd);

console.log('\n── bron_type blijft uit het vaste rijtje ──────────────────');
const SOORTEN = ['url','kookboek','tijdschrift','instagram','notitie','klassiek'];
test('onzin wordt genormaliseerd',
  SOORTEN.includes(maak(['Bak de ui.'], [], { bron_type: 'foto' }).bron_type), true);
test('een echte url geeft url',
  maak(['Bak de ui.'], [], { bron: 'https://www.ah.nl/x', bron_type: 'zomaar' }).bron_type, 'url');
test('instagram wordt herkend',
  maak(['Bak de ui.'], [], { bron: 'https://www.instagram.com/reel/x', bron_type: 'zomaar' }).bron_type, 'instagram');

console.log(`\n${ok} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
