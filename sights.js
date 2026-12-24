/* Finds the best things to see in a place.
   Source: Wikivoyage (a travel guide anyone can edit), ranked by how many
   language editions of Wikipedia have an article about each sight. */

const VOYAGE = 'https://en.wikivoyage.org/w/api.php';
const WIKIPEDIA = 'https://en.wikipedia.org/w/api.php';
const WIKIDATA = 'https://www.wikidata.org/w/api.php';

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function getJSON(base, params, tries = 3) {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    const busy = res.status === 429 || res.status >= 500;
    const pause = Number(res.headers.get('retry-after')) || attempt * 5;
    if (!busy || attempt >= tries || pause > 60) throw new Error(`${url.hostname} answered ${res.status}`);
    await wait(pause * 1000);
  }
}

/* Wikimedia asks visitors not to send bursts, so calls go out two at a time. */
let active = 0;
const waiting = [];
async function wiki(base, params) {
  if (active >= 2) await new Promise((go) => waiting.push(go));
  else active++;
  try {
    return await getJSON(base, { action: 'query', format: 'json', formatversion: '2', origin: '*', ...params });
  } finally {
    if (waiting.length) waiting.shift()();
    else active--;
  }
}

function kmBetween(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/* ---------- Reading wiki markup ---------- */

function cleanMarkup(text = '') {
  let out = text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/gi, '')
    .replace(/\[\[(?:File|Image):(?:[^\[\]]|\[\[[^\]]*\]\])*\]\]/gi, '')
    .replace(/\{\{(?:convert|cvt)\|([\d.,]+)\|([a-z]*)[^{}]*\}\}/gi, '$1 $2')
    .replace(/\{\{(km|m|ft|mi|mile|kg)\|([\d.,]+)[^{}]*\}\}/gi, '$2 $1');
  for (let i = 0; i < 4; i++) out = out.replace(/\{\{[^{}]*\}\}/g, '');
  return out
    .replace(/\[\[(?:[^\[\]|]*\|)?([^\[\]]*)\]\]/g, '$1')
    .replace(/\[(?:https?:)?\/\/\S+\s*([^\]]*)\]/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&ndash;/g, '–').replace(/&mdash;/g, '—').replace(/&amp;/g, '&')
    .replace(/\(\s*[,;]?\s*\)/g, '')
    .replace(/\s+([.,;])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function shorten(text, max = 190) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '));
  if (stop > 60) return cut.slice(0, stop + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:–—-]+$/, '') + '…';
}

/* Pulls every {{see|name=…|content=…}} block out of a guide page. */
function parseListings(wikitext) {
  const found = [];
  const opener = /\{\{\s*(see|do|listing)\s*(?=\|)/gi;
  let match;
  while ((match = opener.exec(wikitext))) {
    let depth = 0, links = 0, part = '', i = match.index;
    const parts = [];
    for (; i < wikitext.length; i++) {
      const two = wikitext.substr(i, 2);
      if (two === '{{') { depth++; part += two; i++; continue; }
      if (two === '}}') { depth--; i++; if (!depth) break; part += two; continue; }
      if (two === '[[') links++;
      if (two === ']]') links = Math.max(0, links - 1);
      if (wikitext[i] === '|' && depth === 1 && !links) { parts.push(part); part = ''; continue; }
      part += wikitext[i];
    }
    parts.push(part);
    const fields = {};
    for (const p of parts.slice(1)) {
      const eq = p.indexOf('=');
      if (eq > 0) fields[p.slice(0, eq).trim().toLowerCase()] = p.slice(eq + 1).trim();
    }
    const type = match[1].toLowerCase() === 'listing' ? (fields.type || '').toLowerCase() : match[1].toLowerCase();
    const name = cleanMarkup(fields.name);
    if (!name || (type !== 'see' && type !== 'do') || /\b(city\s?)?(pass|card)\b/i.test(name)) continue;
    found.push({
      type, name,
      text: cleanMarkup(fields.content || fields.description),
      wikidata: /^Q\d+$/.test(fields.wikidata || '') ? fields.wikidata : '',
      wikipedia: (fields.wikipedia || '').trim(),
      image: (fields.image || '').replace(/^(File|Image):/i, '').trim(),
    });
  }
  return found;
}

/* Countries and regions list towns and parks instead of single sights. */
function parseDestinations(wikitext) {
  const found = [];
  for (const heading of ['Other destinations', 'Cities', 'Towns', 'Cities and towns', 'Islands', 'Destinations']) {
    const start = wikitext.search(new RegExp(`^==\\s*${heading}\\s*==\\s*$`, 'mi'));
    if (start < 0) continue;
    const body = wikitext.slice(wikitext.indexOf('\n', start) + 1);
    const end = body.search(/^==[^=]/m);
    for (const line of (end < 0 ? body : body.slice(0, end)).split('\n')) {
      if (!/^\*/.test(line)) continue;
      const link = line.match(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/);
      const marker = line.match(/\{\{\s*marker\s*\|(.*?)\}\}(?!\})/i);
      if (!link || /^(File|Image):/i.test(link[1])) continue;
      const qid = marker && marker[1].match(/wikidata\s*=\s*(Q\d+)/);
      const after = cleanMarkup(line.slice(Math.max(
        link.index + link[0].length,
        marker ? marker.index + marker[0].length : 0)));
      found.push({
        type: 'go', name: cleanMarkup(link[2] || link[1]),
        text: after.replace(/^(?:\s*\([^)]*\))+/, '').replace(/^[\s—–:,-]+/, '').replace(/^\p{Ll}/u, (c) => c.toUpperCase()),
        wikidata: qid ? qid[1] : '', wikipedia: '', image: '', voyage: link[1].trim(),
        boost: heading === 'Other destinations' ? 3 : 1, // parks and wonders over suburbs
      });
    }
  }
  return found;
}

/* ---------- Working out which place someone means ---------- */

const REGION_CODES = /^(PCL|ADM1|ISL|RGN)/;
const PLACE_CODES = /^(PCL|ADM1|ISL|RGN|PPL|PRK|AREA|RESN|BCH|CAPE|LK|MT|VAL|CNYN)/;

function asPlace(r) {
  return {
    name: r.name, admin1: r.admin1 || '', country: r.country || '', countryCode: r.country_code || '',
    latitude: r.latitude, longitude: r.longitude, population: r.population || 0,
    isCountry: /^PCL/.test(r.feature_code), isRegion: REGION_CODES.test(r.feature_code),
  };
}

const simple = (s) => s.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').toLowerCase().trim();

/* "Paris, Texas" searches for Paris, then keeps the ones in Texas. */
async function suggestPlaces(query) {
  const [name, ...rest] = query.split(',').map((s) => s.trim());
  if (name.length < 2) return [];
  const data = await getJSON('https://geocoding-api.open-meteo.com/v1/search', { name, count: '30', language: 'en' });
  const within = simple(rest.join(' '));
  const all = (data.results || []).filter((r) => PLACE_CODES.test(r.feature_code)).map(asPlace);
  const known = all.filter((p) => p.population || p.isRegion);
  const weight = (p) =>
    (simple(p.name) === simple(name) ? 1e8 : 0) + p.population + (p.isCountry ? 5e7 : 0);
  const seen = new Set();
  // Skip tiny hamlets that share a name, unless they are all there is.
  return (known.length ? known : all)
    .filter((p) => !within || simple(`${p.admin1} ${p.country} ${p.countryCode}`).includes(within))
    .sort((a, b) => weight(b) - weight(a))
    .filter((p) => {
      const key = placeLabel(p);
      return seen.has(key) ? false : seen.add(key);
    });
}

function placeLabel(p) {
  return [...new Set([p.name, p.isRegion ? '' : p.admin1, p.country].filter(Boolean))].join(', ');
}

/* For text typed without choosing a suggestion. A travel guide with exactly
   that title is the best hint: "Hawaii" means the US state, not a hamlet. */
async function resolvePlace(query) {
  const places = await suggestPlaces(query);
  if (query.includes(',')) return places[0] || null;
  const tidy = query.trim().replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());
  const data = await wiki(VOYAGE, {
    titles: [...new Set([query.trim(), tidy])].join('|'), redirects: '1', prop: 'coordinates|pageprops',
  }).catch(() => null);
  const guide = (data?.query?.pages || []).find((p) =>
    !p.missing && p.coordinates && !('disambiguation' in (p.pageprops || {})));
  if (!guide) return places[0] || null;

  const spot = { lat: guide.coordinates[0].lat, lon: guide.coordinates[0].lon };
  const near = places
    .map((p) => ({ p, km: kmBetween(spot, { lat: p.latitude, lon: p.longitude }) }))
    .sort((a, b) => a.km - b.km);
  const same = near.find(({ p, km }) => simple(p.name) === simple(query) && km < (p.isRegion ? 700 : 60));
  if (same) return { ...same.p, guide: guide.title };
  // A region's midpoint can fall in the sea, so prefer its biggest nearby town.
  const neighbour = near.filter(({ km }) => km < 400).map(({ p }) => p).sort((a, b) => b.population - a.population)[0];
  return {
    name: guide.title, admin1: '', country: neighbour?.country || '', countryCode: neighbour?.countryCode || '',
    latitude: neighbour?.latitude ?? spot.lat, longitude: neighbour?.longitude ?? spot.lon, population: 0, isCountry: false, isRegion: true, guide: guide.title,
  };
}

/* ---------- Finding the right guide page ---------- */

async function findGuide(place) {
  if (place.guide) return place.guide;
  const names = [...new Set([
    place.name,
    place.admin1 && `${place.name} (${place.admin1})`,
    place.country && `${place.name} (${place.country})`,
    place.admin1 && `${place.name} (${place.admin1.replace(/ (Province|State|Region)$/i, '')})`,
    `${place.name} City`,
  ].filter(Boolean))];
  const reach = place.isRegion ? 700 : 60;
  const here = { lat: place.latitude, lon: place.longitude };

  const data = await wiki(VOYAGE, { titles: names.join('|'), redirects: '1', prop: 'coordinates|pageprops', colimit: 'max' });
  const close = (data.query?.pages || [])
    .filter((p) => !p.missing && !('disambiguation' in (p.pageprops || {})))
    .map((p) => ({ title: p.title, km: p.coordinates ? kmBetween(here, p.coordinates[0]) : Infinity }))
    .sort((a, b) => a.km - b.km);
  if (close[0] && close[0].km <= reach) return close[0].title;
  if (place.isRegion) {
    const exact = close.find((p) => p.title === place.name);
    return place.isCountry && exact ? exact.title : null;
  }

  const near = await wiki(VOYAGE, {
    list: 'geosearch', gscoord: `${here.lat}|${here.lon}`, gsradius: '10000', gslimit: '1',
  });
  return near.query?.geosearch?.[0]?.title.split('/')[0] || null;
}

async function readGuide(title) {
  const pages = [];
  const latest = { prop: 'revisions', rvprop: 'content', rvslots: 'main' };
  const text = (p) => p.revisions?.[0]?.slots?.main?.content || '';
  const [main, districts] = await Promise.all([
    wiki(VOYAGE, { titles: title, ...latest }),
    wiki(VOYAGE, { generator: 'allpages', gapprefix: `${title}/`, gapfilterredir: 'nonredirects', gaplimit: '50', ...latest }),
  ]);
  for (const p of main.query?.pages || []) pages.push({ title: p.title, text: text(p) });
  for (const p of districts.query?.pages || []) pages.push({ title: p.title, text: text(p) });
  if (pages.length > 1 || !pages.length) return pages;

  // A few cities, such as New York, give each borough a page of its own.
  const section = pages[0].text.match(/^==\s*(?:Districts|Boroughs)\s*==\s*$([\s\S]*?)(?=^==[^=])/mi);
  if (!section) return pages;
  const names = [...new Set([...section[1].matchAll(/\[\[([^\]|#:]+)/g)].map((m) => m[1].trim()))].slice(0, 20);
  if (!names.length) return pages;
  const boroughs = (await wiki(VOYAGE, { titles: names.join('|'), redirects: '1', ...latest })).query?.pages || [];
  for (const p of boroughs) pages.push({ title: p.title, text: text(p) });
  const split = boroughs.filter((p) => /^==\s*Districts\s*==/mi.test(text(p)) && !p.title.includes('/')).slice(0, 2);
  for (const b of split) {
    const parts = await wiki(VOYAGE, { generator: 'allpages', gapprefix: `${b.title}/`, gapfilterredir: 'nonredirects', gaplimit: '50', ...latest });
    for (const p of parts.query?.pages || []) pages.push({ title: p.title, text: text(p) });
  }
  return pages;
}

/* ---------- Ranking and pictures ---------- */

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

async function addFame(items) {
  const ids = [...new Set(items.map((s) => s.wikidata).filter(Boolean))].slice(0, 200);
  const fame = {};
  await Promise.all(chunk(ids, 50).map(async (group) => {
    const data = await wiki(WIKIDATA, { titles: group.join('|'), prop: 'pageprops', ppprop: 'wb-sitelinks' });
    for (const p of data.query?.pages || []) fame[p.title] = Number(p.pageprops?.['wb-sitelinks'] || 0);
  }));
  for (const s of items) s.fame = fame[s.wikidata] || 0;
}

/* Many guide entries only carry a Wikidata id; look up the matching article. */
async function addArticles(items) {
  const missing = items.filter((s) => s.wikidata && !s.wikipedia);
  if (!missing.length) return;
  const data = await wiki(WIKIDATA, {
    action: 'wbgetentities', ids: [...new Set(missing.map((s) => s.wikidata))].slice(0, 50).join('|'),
    props: 'sitelinks', sitefilter: 'enwiki',
  });
  for (const s of missing) s.wikipedia = data.entities?.[s.wikidata]?.sitelinks?.enwiki?.title || '';
}

async function addPictures(items) {
  const titles = [...new Set(items.map((s) => s.wikipedia || (s.type === 'go' ? s.name : '')).filter(Boolean))];
  const info = {};
  await Promise.all(chunk(titles, 50).map(async (group) => {
    const data = await wiki(WIKIPEDIA, {
      titles: group.join('|'), redirects: '1', prop: 'pageimages|description',
      piprop: 'thumbnail', pithumbsize: '500', pilimit: '50',
    });
    const alias = {};
    for (const r of [...(data.query?.normalized || []), ...(data.query?.redirects || [])]) alias[r.from] = r.to;
    const pages = Object.fromEntries((data.query?.pages || []).map((p) => [p.title, p]));
    for (const t of group) {
      let name = t;
      for (let i = 0; i < 3 && alias[name]; i++) name = alias[name];
      info[t] = pages[name];
    }
  }));
  for (const s of items) {
    const page = info[s.wikipedia || s.name];
    if (s.image) s.picture = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(s.image)}?width=500`;
    else if (page?.thumbnail) {
      s.picture = page.thumbnail.source;
      s.shape = page.thumbnail.width / page.thumbnail.height;
    }
    if (!s.text && page?.description) s.text = page.description;
    s.text = shorten(s.text || '');
    if (s.type === 'go') s.link = `https://en.wikivoyage.org/wiki/${encodeURIComponent(s.voyage.replace(/ /g, '_'))}`;
    else if (s.wikipedia) s.link = `https://en.wikipedia.org/wiki/${encodeURIComponent(s.wikipedia.replace(/ /g, '_'))}`;
    else s.link = s.guideLink;
  }
}

function dropRepeats(items) {
  const seen = new Set();
  return items.filter((s) => {
    const keys = [s.name.toLowerCase(), s.wikidata].filter(Boolean);
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });
}

/* Returns { guide, kind: 'sights' | 'places', items } with the best first. */
async function findSights(place, limit = 30) {
  const title = await findGuide(place);
  if (!title) return { guide: null, kind: 'sights', items: [] };

  const pages = await readGuide(title);
  let items = pages.flatMap((p) => parseListings(p.text).map((s) => ({
    ...s,
    area: p.title === title ? '' : p.title.split('/').pop(),
    guideLink: `https://en.wikivoyage.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
  })));

  const towns = pages.length ? parseDestinations(pages[0].text) : [];
  const kind = (place.isRegion && towns.length >= 3) || items.length < 3 && towns.length > items.length ? 'places' : 'sights';
  if (kind === 'places') items = towns;

  items = dropRepeats(items);
  await addFame(items).catch(() => items.forEach((s) => { s.fame = 0; }));
  // Famous first; "do" activities and sights with no write-up rank a little lower.
  const score = (s) => (s.fame + 3) * (s.type === 'do' ? 0.6 : 1) * (s.text ? 1 : 0.6) * (s.boost || 1);
  items.sort((a, b) => score(b) - score(a));
  items = items.slice(0, limit);
  await addArticles(items).catch(() => {});
  await addPictures(items).catch(() => items.forEach((s) => { s.text = shorten(s.text || ''); s.link = s.guideLink || `https://en.wikivoyage.org/wiki/${encodeURIComponent(s.voyage)}`; }));
  return { guide: title, kind, items };
}
