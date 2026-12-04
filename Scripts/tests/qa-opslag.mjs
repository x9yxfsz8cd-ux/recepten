/* Schrijven naar GitHub: naar welke branch, en komt er geen Promise in de url.

   De branch stond hardgecodeerd op 'apple-ontwerp'. Die is samengevoegd naar
   main en verwijderd, en sindsdien gaf verwijderen, toevoegen en een foto
   vervangen allemaal een 404. Deze test vangt dat af. */
import fs from 'fs';

let ok = 0, fout = 0;
const test = (naam, waarde, verwacht) => {
  const goed = JSON.stringify(waarde) === JSON.stringify(verwacht);
  goed ? ok++ : fout++;
  console.log(`  ${goed ? 'ok  ' : 'FOUT'}  ${naam}` +
    (goed ? '' : `\n          kreeg ${JSON.stringify(waarde)}, verwacht ${JSON.stringify(verwacht)}`));
};

const opslag = new Map([['github_token', 'github_pat_nep_token_voor_de_test']]);
globalThis.localStorage = {
  getItem: k => opslag.has(k) ? opslag.get(k) : null,
  setItem: (k, v) => opslag.set(k, String(v)), removeItem: k => opslag.delete(k) };
globalThis.window = {};
globalThis.atob = s => Buffer.from(s, 'base64').toString('binary');
globalThis.btoa = s => Buffer.from(s, 'binary').toString('base64');

const gevraagd = [];
globalThis.fetch = async (url, opties = {}) => {
  gevraagd.push({ url: String(url), opties });
  if (String(url).endsWith('/repos/x9yxfsz8cd-ux/recepten')) {
    return { ok: true, json: async () => ({ default_branch: 'main' }) };
  }
  if (opties.method === 'PUT') return { ok: true, json: async () => ({}) };
  const inhoud = Buffer.from(JSON.stringify({ recepten: [
    { id: 'r001', titel: 'Eén' }, { id: 'r002', titel: 'Twee' }] })).toString('base64');
  return { ok: true, json: async () => ({ sha: 'abc123', content: inhoud }) };
};

const code = fs.readFileSync('docs/js/opslag.js', 'utf8');
const A = new Function(code + '; return { tak, verwijderRecept, bewaarRecept, haalRecepten };')();

console.log('── branch wordt opgevraagd, niet geraden ──────────────────');
test('tak() geeft de standaardbranch', await A.tak(), 'main');
test('niet de oude branch', (await A.tak()) === 'apple-ontwerp', false);

console.log('\n── geen Promise in de url ─────────────────────────────────');
gevraagd.length = 0;
const over = await A.verwijderRecept('r001', 'Eén');
const urls = gevraagd.map(g => g.url);
test('verwijderen haalt het bestand op', urls.some(u => /contents\/.*recepten\.json\?ref=main/.test(u)), true);
test('nergens [object Promise]', urls.some(u => u.includes('Promise')), false);
test('er blijft één recept over', over, 1);

console.log('\n── schrijven gaat naar dezelfde branch ────────────────────');
const put = gevraagd.find(g => g.opties.method === 'PUT');
test('er wordt geschreven', !!put, true);
test('branch in de body is main', JSON.parse(put.opties.body).branch, 'main');

console.log('\n── window.GITHUB_TAK wint als hij gezet is ────────────────');
globalThis.window.GITHUB_TAK = 'proefbranch';
test('override werkt', await A.tak(), 'proefbranch');

console.log(`\n${ok} goed, ${fout} fout`);
process.exit(fout ? 1 : 0);
