/* Opslaan en verwijderen via de GitHub API.
   De site is statisch: recepten.json staat gewoon in de repo. Om vanaf je
   telefoon iets toe te voegen of weg te gooien schrijven we dat bestand
   rechtstreeks terug met een persoonlijk toegangstoken.

   Over dat token: het staat in localStorage van dit toestel. Wie je telefoon
   in handen heeft, kan het lezen. Gebruik daarom een fine-grained token dat
   alleen déze repo mag beschrijven (Contents: read and write), niets anders,
   en geef het een vervaldatum. */

const REPO = 'x9yxfsz8cd-ux/recepten';
const BESTAND = 'docs/data/recepten.json';
const TOKEN_SLEUTEL = 'github_token';

function leesToken() {
  try { return localStorage.getItem(TOKEN_SLEUTEL) || ''; } catch { return ''; }
}

function bewaarToken(t) {
  try { localStorage.setItem(TOKEN_SLEUTEL, t.trim()); } catch {}
}

function heeftToken() { return leesToken().length > 10; }

/* Naar welke branch schrijven we terug.

   Dit stond hardgecodeerd op 'apple-ontwerp'. Die branch is in oktober
   samengevoegd naar main en daarna verwijderd, en sindsdien gaf elke poging om
   iets toe te voegen of te verwijderen een 404 — met de melding "Klopt de
   branchnaam?", die niemand op zichzelf begreep.

   Daarom nu opvragen in plaats van raden. De repo is openbaar, dus dit mag
   zonder token; het antwoord blijft binnen de sessie bewaard. */
let takOnthouden = null;

async function tak() {
  if (window.GITHUB_TAK) return window.GITHUB_TAK;
  if (takOnthouden) return takOnthouden;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { 'Accept': 'application/vnd.github+json' },
    });
    if (res.ok) takOnthouden = (await res.json()).default_branch || null;
  } catch {}
  return (takOnthouden ||= 'main');
}

async function githubVerzoek(pad, opties = {}) {
  const token = leesToken();
  if (!token) throw new Error('Geen GitHub-token ingesteld');
  const res = await fetch(`https://api.github.com/repos/${REPO}/${pad}`, {
    ...opties,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(opties.headers || {}),
    },
  });
  if (!res.ok) {
    const tekst = await res.text().catch(() => '');
    if (res.status === 401) throw new Error('Token wordt niet geaccepteerd. Controleer of hij nog geldig is.');
    if (res.status === 403) throw new Error('Token mist rechten. Hij heeft Contents: read and write nodig op deze repo.');
    if (res.status === 404) throw new Error('Repo of bestand niet gevonden. Klopt de branchnaam?');
    if (res.status === 409) throw new Error('Het bestand is ondertussen gewijzigd. Probeer het opnieuw.');
    throw new Error(`GitHub gaf ${res.status}. ${tekst.slice(0, 120)}`);
  }
  return res;
}

/* Haalt recepten.json op inclusief de sha, die je nodig hebt om terug te schrijven. */
async function haalRecepten() {
  const res = await githubVerzoek(`contents/${encodeURIComponent(BESTAND)}?ref=${await tak()}`);
  const data = await res.json();
  // atob geeft bytes; via TextDecoder komen de accenten goed door
  const bytes = Uint8Array.from(atob(data.content.replace(/\n/g, '')), c => c.charCodeAt(0));
  const json = JSON.parse(new TextDecoder('utf-8').decode(bytes));
  return { sha: data.sha, data: json };
}

async function schrijfRecepten(json, sha, bericht) {
  const tekst = JSON.stringify(json, null, 2) + '\n';
  const bytes = new TextEncoder().encode(tekst);
  let binair = '';
  bytes.forEach(b => { binair += String.fromCharCode(b); });
  await githubVerzoek(`contents/${encodeURIComponent(BESTAND)}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: bericht,
      content: btoa(binair),
      sha,
      branch: await tak(),
    }),
  });
}

/* Verwijdert één recept. Geeft terug hoeveel er over zijn. */
/* Alles wat dit toestel over één recept onthoudt. Blijft dit staan na het
   verwijderen, dan is het voor altijd onbereikbaar: de sleutels bevatten het
   recept-id en dat komt nooit meer terug. */
function vergeetRecept(id) {
  try {
    ['ing_', 'stappen_', 'porties_', 'mae_', 'kookstap_'].forEach(v => localStorage.removeItem(v + id));
    for (const naam of ['gekocht', 'gekookt']) {
      const o = JSON.parse(localStorage.getItem(naam) || '{}');
      if (o && typeof o === 'object' && id in o) {
        delete o[id];
        localStorage.setItem(naam, JSON.stringify(o));
      }
    }
    for (const naam of ['favorieten', 'winkel_gekozen']) {
      const l = JSON.parse(localStorage.getItem(naam) || '[]');
      if (Array.isArray(l) && l.includes(id)) {
        localStorage.setItem(naam, JSON.stringify(l.filter(x => x !== id)));
      }
    }
  } catch {}
}

async function verwijderRecept(id, titel) {
  const { sha, data } = await haalRecepten();
  const voor = data.recepten.length;
  data.recepten = data.recepten.filter(r => r.id !== id);
  if (data.recepten.length === voor) throw new Error('Dat recept staat al niet meer in de lijst.');
  await schrijfRecepten(data, sha, `Recept verwijderd: ${titel}`);
  vergeetRecept(id);
  return data.recepten.length;
}

/* Voegt een recept toe of vervangt er een met hetzelfde id. */
async function bewaarRecept(recept) {
  const { sha, data } = await haalRecepten();
  const bestond = data.recepten.some(r => r.id === recept.id);
  data.recepten = data.recepten.filter(r => r.id !== recept.id);
  data.recepten.push(recept);
  await schrijfRecepten(data, sha,
    `${bestond ? 'Recept bijgewerkt' : 'Recept'}: ${recept.titel}`);
  return data.recepten.length;
}

/* Vraagt het token in de pagina zelf. Een prompt() blokkeert de hele browser
   en ziet er op iOS uit als een foutmelding; dit leest als onderdeel van de app.
   Roept `klaar()` aan zodra er een token bewaard is. */
function vraagToken(plek, klaar) {
  if (plek.querySelector('.token-veld')) return;

  const blok = document.createElement('div');
  blok.className = 'token-veld';
  blok.innerHTML = `
    <label for="token-invoer">GitHub-token</label>
    <input id="token-invoer" type="password" autocomplete="off"
           placeholder="github_pat_…" spellcheck="false">
    <button type="button" class="token-bewaar">Bewaren</button>
    <p>Maak er een aan op <b>github.com/settings/tokens?type=beta</b> met alleen
       deze repo en <b>Contents: read and write</b>. Hij blijft op dit toestel.</p>`;
  plek.appendChild(blok);

  /* Het veld wordt onderaan een lange pagina aangeplakt, en op een telefoon
     schuift het toetsenbord daar meteen overheen. Eerst in beeld brengen,
     dan pas de cursor erin. */
  const invoer = blok.querySelector('#token-invoer');
  try { blok.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch {}
  setTimeout(() => invoer.focus(), 250);
  const opslaan = () => {
    const t = invoer.value.trim();
    if (t.length < 10) { invoer.focus(); return; }
    bewaarToken(t);
    blok.remove();
    klaar();
  };
  blok.querySelector('.token-bewaar').addEventListener('click', opslaan);
  invoer.addEventListener('keydown', e => { if (e.key === 'Enter') opslaan(); });
}

/* ── FOTO'S ──
   Een foto die je net gemaakt hebt is zo 4 MB. Die verkleinen we in de browser
   voordat hij de repo in gaat: 1000px breed is ruim genoeg voor de hero en
   scheelt een factor twintig in de cache die je in de supermarkt meesleept. */

function verkleinFoto(bestand, maxBreedte = 1000, kwaliteit = 0.72) {
  return new Promise((klaar, mislukt) => {
    const lezer = new FileReader();
    lezer.onerror = () => mislukt(new Error('Kan het bestand niet lezen.'));
    lezer.onload = () => {
      const img = new Image();
      img.onerror = () => mislukt(new Error('Dit lijkt geen afbeelding te zijn.'));
      img.onload = () => {
        const schaal = Math.min(1, maxBreedte / img.naturalWidth);
        const doek = document.createElement('canvas');
        doek.width = Math.round(img.naturalWidth * schaal);
        doek.height = Math.round(img.naturalHeight * schaal);
        doek.getContext('2d').drawImage(img, 0, 0, doek.width, doek.height);
        klaar(doek.toDataURL('image/jpeg', kwaliteit).split(',')[1]);
      };
      img.src = lezer.result;
    };
    lezer.readAsDataURL(bestand);
  });
}

/* Zet de foto in de repo en koppelt hem aan het recept. */
async function bewaarFoto(recept, bestand) {
  const base64 = await verkleinFoto(bestand);
  const pad = `docs/img/recept/${recept.slug || recept.id}.jpg`;

  // Bestaat er al een foto, dan hebben we zijn sha nodig om te overschrijven
  // Bestaat er al een foto, dan hebben we zijn sha nodig om te overschrijven.
  // Alleen een 404 betekent "er is er nog geen". Vingen we alles, dan ging een
  // hapering in het bereik door als "nieuw bestand", en kwam er daarna een
  // onbegrijpelijke 422 van GitHub terug in plaats van de echte oorzaak.
  let sha;
  try {
    const res = await githubVerzoek(`contents/${encodeURIComponent(pad)}?ref=${await tak()}`);
    sha = (await res.json()).sha;
  } catch (e) {
    if (!/niet gevonden/i.test(e.message)) {
      throw new Error(`Kon niet nakijken of er al een foto staat: ${e.message}`);
    }
  }

  await githubVerzoek(`contents/${encodeURIComponent(pad)}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: `Foto bij ${recept.titel}`,
      content: base64,
      branch: await tak(),
      ...(sha ? { sha } : {}),
    }),
  });

  // En het recept naar die foto laten wijzen
  const { sha: jsonSha, data } = await haalRecepten();
  const r = data.recepten.find(x => x.id === recept.id);
  if (!r) throw new Error('Recept niet gevonden in de lijst.');
  r.afbeelding = pad.replace('docs/', '');
  await schrijfRecepten(data, jsonSha, `Foto gekoppeld aan ${recept.titel}`);
  return r.afbeelding;
}
