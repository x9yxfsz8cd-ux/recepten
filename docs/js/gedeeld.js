/* Safari ruimt na zeven dagen zonder bezoek alles op wat een site zelf heeft
   opgeslagen. Hier staat niet alleen de API-sleutel in, maar ook je
   favorieten, hoe vaak je iets hebt gemaakt, je GitHub-token en de afvinkjes
   in de winkel. Met persist() vraagt de app of dat mag blijven staan.
   Op de iPhone krijg je dat automatisch zodra je de app op je beginscherm
   zet; in de browser hangt het af van hoe vaak je de site gebruikt. */
async function houdOpslagVast() {
  try {
    if (!navigator.storage || !navigator.storage.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch { return null; }
}
houdOpslagVast();

/* Gedeeld tussen overzicht, receptpagina en winkel.
   Alles staat in localStorage, dus per apparaat. Dat is bewust: in de winkel
   sta je met je eigen telefoon, en tijdens het koken wil je niet dat iemand
   anders jouw vinkjes weghaalt. */

const FAVORIETEN = 'favorieten';
const GEKOOKT = 'gekookt';

function leesLijst(sleutel) {
  try { return JSON.parse(localStorage.getItem(sleutel) || '[]'); }
  catch { return []; }
}

function leesObject(sleutel) {
  try { return JSON.parse(localStorage.getItem(sleutel) || '{}'); }
  catch { return {}; }
}

/* ── Favorieten ── */

function laadFavorieten() { return leesLijst(FAVORIETEN); }

function isFavoriet(id) { return laadFavorieten().includes(id); }

function wisselFavoriet(id) {
  const lijst = laadFavorieten();
  const i = lijst.indexOf(id);
  if (i === -1) lijst.push(id); else lijst.splice(i, 1);
  localStorage.setItem(FAVORIETEN, JSON.stringify(lijst));
  return i === -1;
}

/* ── Kookgeschiedenis ──
   Een eigen kookboek hoort te weten wat je echt maakt. Dat is ook de
   sortering op het overzicht: wat je vaak maakt staat bovenaan. */

function laadGekookt() { return leesObject(GEKOOKT); }

function aantalGemaakt(id) { return (laadGekookt()[id] || {}).aantal || 0; }

function laatstGemaakt(id) { return (laadGekookt()[id] || {}).laatst || null; }

/* Lokale datum, niet UTC: wie 's avonds kookt zou anders de dag ervoor krijgen. */
function vandaag() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function noteerGemaakt(id) {
  const alles = laadGekookt();
  const nu = vandaag();
  alles[id] = { aantal: ((alles[id] || {}).aantal || 0) + 1, laatst: nu };
  localStorage.setItem(GEKOOKT, JSON.stringify(alles));
  return alles[id];
}

/* "3× gemaakt" of "nog niet gemaakt" — kort genoeg voor een kaartje */
function gemaaktTekst(id) {
  const n = aantalGemaakt(id);
  return n === 0 ? 'nog niet gemaakt' : `${n}× gemaakt`;
}

/* "3× gemaakt · laatst 12 september" voor op de receptpagina */
function gemaaktLangeTekst(id) {
  const n = aantalGemaakt(id);
  if (!n) return 'Nog niet gemaakt';
  const datum = laatstGemaakt(id);
  if (!datum) return `${n}× gemaakt`;
  const d = new Date(datum + 'T12:00:00');
  const mooi = d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
  return `${n}× gemaakt · laatst ${mooi}`;
}

/* ── Weergave ── */

/* Alleen de eerste letter. text-transform:capitalize zou er "Kleine Tomaten"
   van maken, en zo schrijf je geen Nederlands. */
function metHoofdletter(tekst) {
  const t = String(tekst || '').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : t;
}

/* ── Hoeveelheden ── */

/* Dingen die je per stuk koopt kun je niet in tienden afrekenen. Schaal je een
   recept voor drie naar vier porties, dan kwam daar '1,3 aubergine' uit, of
   '0,2 ui'. Daarom worden telbare dingen afgerond op iets wat je in je hand
   kunt houden: onder de drie op halven, daarboven op hele stuks. Gewicht en
   inhoud blijven gewoon precies. */
/* Welke recepten je deze week gaat maken.

   Dit stond al op de winkelpagina als "welke recepten staan op de lijst", maar
   het is eigenlijk je weekkeuze: eerst kies je wat je maakt, daarna volgt de
   boodschappenlijst daaruit. Zelfde opslag, zodat beide schermen hetzelfde
   weten. */
const DEZE_WEEK = 'winkel_gekozen';

function laadDezeWeek() {
  try {
    const l = JSON.parse(localStorage.getItem(DEZE_WEEK) || '[]');
    return Array.isArray(l) ? l : [];
  } catch { return []; }
}

function staatInDezeWeek(id) { return laadDezeWeek().includes(id); }

function wisselDezeWeek(id) {
  const l = laadDezeWeek();
  const i = l.indexOf(id);
  if (i === -1) l.push(id); else l.splice(i, 1);
  try { localStorage.setItem(DEZE_WEEK, JSON.stringify(l)); } catch {}
  return i === -1;
}

function leegDezeWeek() {
  try { localStorage.setItem(DEZE_WEEK, '[]'); } catch {}
}

/* Wat je standaard in huis hebt. Het is een aanname, dus het groepje is in
   te klappen.

   De test gaat over de hele naam, niet over losse woorden. Dat was de bug:
   met losse woorden valt 'bloemkool' onder bloem en 'waterkers' onder water,
   en dan verdween bij Hele geroosterde bloemkool juist het hoofdingrediënt
   onder "heb je waarschijnlijk al". Een rode peper hoort er ook niet bij —
   alleen gemalen peper staat in het rek, een verse peper koop je. */
const VOORRAADKAST = new Set([
  'zout', 'zeezout', 'zeezoutvlokken', 'zeezout vlokken', 'keukenzout',
  'peper', 'peperkorrels', 'peper en zout', 'zout en peper',
  'olie', 'olijfolie', 'zonnebloemolie', 'sesamolie', 'chili olie',
  'boter', 'roomboter',
  'water', 'kookwater', 'pasta kookwater',
  'suiker', 'kristalsuiker', 'basterdsuiker',
  'bloem',
  'azijn', 'rijstazijn', 'wittewijnazijn', 'balsamicoazijn',
]);

// Bepalingen die het product zelf niet veranderen: zwarte peper is peper.
const BEPALING = /\b(extra|vierge|vergine|goede|van goede kwaliteit|versgemalen|gemalen|grof|grove|fijne|fijn|witte|wit|zwarte|ongezouten|plantaardige|koude|lauw|naar smaak|snufje|voor \w+)\b/g;

const KAST_OPEN = 'winkel_kast_open';
function kastStaatOpen() {
  try { return localStorage.getItem(KAST_OPEN) === '1'; } catch { return false; }
}

let recepten = [], producten = {}, gekozen = [], zoekterm = '';
let teHalen = [];                   // wat er nu op de lijst staat

function isVoorraad(naam) {
  const kern = naam.toLowerCase()
    .replace(/\(.*?\)/g, ' ')   // (voor de dressing), (type 00)
    .split(',')[0]               // ', in blokjes'
    .split(' of ')[0]            // 'boter of olijfolie'
    .replace(BEPALING, ' ')
    .replace(/\s+/g, ' ').trim();
  return VOORRAADKAST.has(kern);
}

/* Hoeveel porties tonen we. Je kookt voor twee dagen, dus standaard vier.
   Een taart in een springvorm verdubbel je niet, dus daar houden we het
   aantal van het recept aan. Zet je het zelf anders, dan onthoudt hij dat.

   Deze stond twee keer: op de receptpagina en op de winkelpagina. Lopen die
   uit elkaar, dan koop je andere hoeveelheden dan je straks kookt, en dat
   merk je pas in de winkel. */
const STANDAARD_PORTIES = 4;

function portiesVoor(r) {
  const vasteVorm = (r.benodigdheden || [])
    .some(b => /springvorm|bakvorm|taartvorm|pizzasteen/i.test(b));
  const eigen = parseInt(localStorage.getItem(`porties_${r.id}`) || '', 10);
  if (Number.isFinite(eigen) && eigen > 0) return eigen;
  return vasteVorm ? r.porties : STANDAARD_PORTIES;
}

const TELBAAR = ['stuks', 'teentje', 'teentjes', 'takjes', 'blaadjes', 'bosje',
                 'blik', 'bol', 'stengel', 'plakken', 'bollen'];

function formatHoeveelheid(basis, huidig, basisPorties, eenheid) {
  if (!basis) return '';
  let waarde = (basis / basisPorties) * huidig;

  if (eenheid && TELBAAR.includes(String(eenheid).toLowerCase())) {
    waarde = waarde >= 3
      ? Math.round(waarde)
      : Math.max(0.5, Math.round(waarde * 2) / 2);
  }

  const afgerond = Math.round(waarde * 10) / 10;
  return afgerond % 1 === 0 ? String(afgerond | 0) : String(afgerond).replace('.', ',');
}

/* Hoeveel pakken moet je kopen? Dat is de vraag in de winkel, niet hoeveel gram.
   Alleen bij gewicht en inhoud, want "4 stuks knoflook" betekent teentjes en
   geen bollen — dan zou de rekensom er flink naast zitten. */
function aantalVerpakkingen(nodig, eenheid, verpakking) {
  if (!nodig || !verpakking) return null;
  const m = String(verpakking).match(/([\d.,]+)\s*(g|gram|kg|ml|l|stuks?)/i);
  if (!m) return null;
  let inhoud = parseFloat(m[1].replace(',', '.'));
  let eenheidVerp = m[2].toLowerCase();
  if (eenheidVerp === 'kg') { inhoud *= 1000; eenheidVerp = 'g'; }
  if (eenheidVerp === 'l') { inhoud *= 1000; eenheidVerp = 'ml'; }
  const e = String(eenheid).toLowerCase();
  const vergelijkbaar = (e === 'g' && eenheidVerp === 'g')
                     || (e === 'ml' && eenheidVerp === 'ml');
  if (!vergelijkbaar || !inhoud) return null;
  return Math.max(1, Math.ceil(nodig / inhoud));
}
