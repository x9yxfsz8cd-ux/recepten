import fs from 'fs';
const opslag = new Map();
globalThis.localStorage = { getItem: k => opslag.has(k)?opslag.get(k):null,
  setItem:(k,v)=>opslag.set(k,String(v)), removeItem:k=>opslag.delete(k) };
Object.defineProperty(globalThis,"navigator",{value:{},configurable:true});
const G = new Function(fs.readFileSync('docs/js/gedeeld.js','utf8')
  + '; return { portiesVoor, formatHoeveelheid, STANDAARD_PORTIES, isVoorraad, laadDezeWeek, wisselDezeWeek, staatInDezeWeek, leegDezeWeek, DEZE_WEEK };')();
const rs = JSON.parse(fs.readFileSync('docs/data/recepten.json','utf8')).recepten;

let ok=0, fout=0;
const test=(n,a,b)=>{const g=JSON.stringify(a)===JSON.stringify(b);g?ok++:fout++;
  console.log(`  ${g?'ok  ':'FOUT'}  ${n}${g?'':`  kreeg ${JSON.stringify(a)} verwacht ${JSON.stringify(b)}`}`);};

console.log('── standaard vier porties ─────────────────────────────────');
const gewoon = rs.find(r => r.porties === 2 && !(r.benodigdheden||[]).some(b=>/springvorm|bakvorm|taartvorm|pizzasteen/i.test(b)));
test(`"${gewoon.titel.slice(0,34)}" (recept zegt ${gewoon.porties})`, G.portiesVoor(gewoon), 4);

console.log('\n── vaste vorm houdt zijn eigen aantal ─────────────────────');
const vorm = rs.filter(r => (r.benodigdheden||[]).some(b=>/springvorm|bakvorm|taartvorm|pizzasteen/i.test(b)));
console.log(`  ${vorm.length} recepten met een vaste vorm`);
vorm.forEach(r => test(`"${r.titel.slice(0,34)}" blijft ${r.porties}`, G.portiesVoor(r), r.porties));

console.log('\n── eigen keuze wint ───────────────────────────────────────');
opslag.set(`porties_${gewoon.id}`, '6');
test('eigen keuze 6', G.portiesVoor(gewoon), 6);
if (vorm[0]) { opslag.set(`porties_${vorm[0].id}`, '16');
  test('eigen keuze wint ook bij een vaste vorm', G.portiesVoor(vorm[0]), 16); }
opslag.set(`porties_${gewoon.id}`, '0');
test('nul valt terug op standaard', G.portiesVoor(gewoon), 4);
opslag.set(`porties_${gewoon.id}`, 'onzin');
test('onzin valt terug op standaard', G.portiesVoor(gewoon), 4);
opslag.set(`porties_${gewoon.id}`, '-3');
test('negatief valt terug op standaard', G.portiesVoor(gewoon), 4);
opslag.delete(`porties_${gewoon.id}`);

console.log('\n── afronden van hoeveelheden ──────────────────────────────');
test('400 g voor 4 van 2 porties -> 800',  G.formatHoeveelheid(400,4,2,'g'), '800');
test('1 ui voor 4 van 2 porties -> 2',     G.formatHoeveelheid(1,4,2,'stuks'), '2');
test('1 teentje voor 3 van 2 -> 1,5',      G.formatHoeveelheid(1,3,2,'teentje'), '1,5');
test('1 teentje voor 7 van 2 -> 4 (heel)', G.formatHoeveelheid(1,7,2,'teentje'), '4');
test('halve bol blijft een halve',         G.formatHoeveelheid(1,1,2,'bol'), '0,5');
test('0 blijft leeg',                      G.formatHoeveelheid(0,4,2,'g'), '');
test('100 ml gelijk aantal porties',       G.formatHoeveelheid(100,4,4,'ml'), '100');


console.log('\n── voorraadkast: wat je moet kopen blijft staan ────────────');
/* isVoorraad stond twee keer: winkel.html had de goede versie, recept.html nog
   een oude die op woordbegin matchte. Daardoor vielen bloemkool, waterkers en
   tonijn van de lijst die de receptpagina verstuurt. Staat nu in gedeeld.js. */
[['bloemkool (of 4 mini-bloemkolen)', false], ['waterkers', false],
 ['Tonijn in olie', false], ['blik tonijn op oliebasis (ca. 150 g)', false],
 ['zoutarme groentebouillon', false], ['lente-uitjes, in ringetjes', false],
 ['rode peper', false], ['uienpoeder', false], ['Ansjovis onder zout', false],
 ['zout', true], ['zwarte peper', true], ['extra vierge olijfolie', true],
 ['ongezouten boter', true], ['water (lauw)', true], ['boter of olijfolie', true],
].forEach(([naam, verwacht]) =>
  test(`"${naam}" ${verwacht ? 'is voorraad' : 'moet je kopen'}`, G.isVoorraad(naam), verwacht));

console.log('\n── beide pagina\'s gebruiken dezelfde functie ──────────────');
const paginas = ['docs/recept.html', 'docs/winkel.html'].map(f => fs.readFileSync(f, 'utf8'));
test('geen eigen kopie meer in de pagina\'s',
  paginas.some(p => /function isVoorraad/.test(p)), false);


console.log('\n── icoontjes: woordbegin mag niet alles vangen ────────────');
/* 'za' stond in de kruidenlijst voor za'atar, en matchte op woordbegin ook
   zalm, zak spinazie en zachte boter. Die kregen een kruidentakje. */
const I = new Function(fs.readFileSync('docs/js/ingredient-icoon.js','utf8')
  + '; return ingredientIcoon;')();
[['zalm', null], ['zalmfilets', null], ['zak spinazie', null],
 ['zachte boter', 'boter'], ["za'atar", 'kruiden'], ['zout', 'zout'],
 ['zwarte peper', 'peper'],
].forEach(([naam, verwacht]) => test(`icoon voor "${naam}"`, I(naam), verwacht));


console.log('\n── deze week: gedeeld met de winkelpagina ─────────────────');
/* Eén lijst voor allebei de schermen: eerst kies je wat je maakt, daarna volgt
   de boodschappenlijst daaruit. Zelfde opslagsleutel als de winkelpagina al
   gebruikte, zodat bestaande keuzes meekomen. */
opslag.clear();
test('leeg om te beginnen', G.laadDezeWeek(), []);
test('toevoegen geeft true', G.wisselDezeWeek('r001'), true);
test('staat erin', G.staatInDezeWeek('r001'), true);
G.wisselDezeWeek('r002');
test('twee recepten', G.laadDezeWeek(), ['r001', 'r002']);
test('nogmaals tikken haalt weg', G.wisselDezeWeek('r001'), false);
test('alleen de tweede over', G.laadDezeWeek(), ['r002']);
test('zelfde sleutel als de winkel', G.DEZE_WEEK, 'winkel_gekozen');
G.leegDezeWeek();
test('leegmaken werkt', G.laadDezeWeek(), []);
opslag.set('winkel_gekozen', 'kapotte json {{');
test('kapotte opslag geeft lege lijst', G.laadDezeWeek(), []);
opslag.set('winkel_gekozen', '{"geen":"array"}');
test('verkeerd type geeft lege lijst', G.laadDezeWeek(), []);

console.log(`\n${ok} goed, ${fout} fout`);
