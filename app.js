/* Connects the form to the weather, packing list and sights. */

const $ = (id) => document.getElementById(id);
const form = $('trip');
const placeInput = $('place');
const daysInput = $('days');
const startInput = $('start');
const options = $('options');

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
  },
};

let chosen = null;      // the place picked from the suggestions
let suggestions = [];
let highlighted = -1;
let trip = null;        // everything shown in the results
let tripNumber = 0;     // lets a newer search cancel an older one
const globe = createGlobe($('stage'), $('globe'), (place) => {
  chosen = place;
  placeInput.value = place.name;
  complain('');
  globe.flyTo(place);
});
let unit = store.get('unit', /^en-(US|LR|BS|KY|PW)/.test(navigator.language) ? 'F' : 'C');

/* Small helper for building elements. Text is always set as text, never as
   HTML, because the sights come from pages anyone can edit. */
function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== ''));
  return node;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const degrees = (c) => `${Math.round(unit === 'F' ? c * 1.8 + 32 : c)}°`;

function localISO(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/* ---------- Place suggestions ---------- */

let typingTimer;
placeInput.addEventListener('input', () => {
  chosen = null;
  clearTimeout(typingTimer);
  typingTimer = setTimeout(async () => {
    const query = placeInput.value;
    const found = await suggestPlaces(query).catch(() => []);
    if (query !== placeInput.value || document.activeElement !== placeInput) return;
    suggestions = found.slice(0, 6);
    showOptions();
  }, 220);
});

function showOptions() {
  highlighted = -1;
  options.replaceChildren(...suggestions.map((p, i) => {
    const [name, ...rest] = placeLabel(p).split(', ');
    const li = el('li', { id: `option-${i}` }, name, rest.length ? el('span', {}, `, ${rest.join(', ')}`) : '');
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', 'false');
    li.addEventListener('mousedown', (e) => { e.preventDefault(); choose(i); });
    return li;
  }));
  options.hidden = !suggestions.length;
  placeInput.setAttribute('aria-expanded', String(!options.hidden));
  placeInput.removeAttribute('aria-activedescendant');
}

function closeOptions() {
  clearTimeout(typingTimer);
  suggestions = [];
  showOptions();
}

function choose(i) {
  chosen = suggestions[i];
  placeInput.value = chosen.name;
  closeOptions();
  globe.flyTo(chosen);
}

placeInput.addEventListener('keydown', (e) => {
  if (options.hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    highlighted = highlighted < 0 && step < 0 ? suggestions.length - 1 : (highlighted + step + suggestions.length) % suggestions.length;
    [...options.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === highlighted)));
    placeInput.setAttribute('aria-activedescendant', `option-${highlighted}`);
  } else if (e.key === 'Enter' && highlighted >= 0) {
    e.preventDefault();
    choose(highlighted);
  } else if (e.key === 'Escape') closeOptions();
});
placeInput.addEventListener('blur', closeOptions);

/* ---------- Planning a trip ---------- */

daysInput.addEventListener('input', () => {
  $('days-word').textContent = daysInput.value === '1' ? 'day' : 'days';
});
for (const [id, step] of [['fewer', -1], ['longer', 1]]) {
  $(id).addEventListener('click', () => {
    daysInput.value = Math.max(1, Math.min(60, (Number(daysInput.value) || 1) + step));
    daysInput.dispatchEvent(new Event('input'));
  });
}

/* The date shows as "26 Dec"; the real date field sits invisibly on top. */
function showStart() {
  const date = new Date(`${startInput.value}T12:00:00`);
  $('start-text').textContent = startInput.value ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : 'pick a date';
}
startInput.addEventListener('input', showStart);
startInput.addEventListener('click', () => { try { startInput.showPicker(); } catch { /* older browsers open it themselves */ } });

function complain(message, field) {
  $('problem').textContent = message;
  $('problem').hidden = !message;
  if (field) field.focus();
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  closeOptions();
  const query = placeInput.value.trim();
  const days = Number(daysInput.value);
  const today = localISO(new Date());
  if (!query) return complain('Type the place you’re going to.', placeInput);
  if (!Number.isInteger(days) || days < 1 || days > 60) return complain('Enter a number of days from 1 to 60.', daysInput);
  if (!startInput.value || startInput.value < today) return complain('Choose a leaving date from today onwards.', startInput);
  complain('');
  await plan(query, chosen, days, startInput.value);
});

async function plan(query, picked, days, start) {
  const mine = ++tripNumber;
  const button = form.querySelector('.go');
  button.disabled = true;
  button.textContent = 'Planning…';
  try {
    const place = picked || await resolvePlace(query);
    if (mine !== tripNumber) return;
    if (!place) return complain(`We couldn’t find “${query}”. Check the spelling, or try the nearest big town.`, placeInput);
    chosen = place;
    placeInput.value = place.name;
    const [weather] = await Promise.all([getWeather(place, start, days), globe.flyTo(place)]);
    if (mine !== tripNumber) return;

    trip = { place, days, start, weather, sights: null, kind: 'sights', showAll: false };
    trip.key = `packed:${placeLabel(place)}:${start}:${days}`;
    trip.saved = store.get(trip.key, { checked: [], extras: [] });
    const link = new URLSearchParams({ place: placeLabel(place), days, start });
    try { history.replaceState(null, '', `?${link}`); } catch { /* not allowed for some local files */ }

    $('results').hidden = false;
    showBanner();
    showOverview();
    showPacking();
    showSights();
    showOthers(query);
    $('results').focus({ preventScroll: true });
    $('results').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    loadSights(mine);
  } catch (error) {
    console.error(error);
    if (mine === tripNumber) complain('We couldn’t get the weather for that trip. Check your internet connection and try again.');
  } finally {
    if (mine === tripNumber) {
      button.disabled = false;
      button.textContent = 'Plan my trip';
    }
  }
}

async function loadSights(mine) {
  const { place } = trip;
  const cacheKey = `sights3:${place.latitude},${place.longitude}`;
  const cached = store.get(cacheKey, null);
  let found = cached && Date.now() - cached.saved < 7 * DAY ? cached.found : null;
  try {
    if (!found) {
      found = await findSights(place);
      if (found.items.length) store.set(cacheKey, { saved: Date.now(), found });
    }
  } catch (error) {
    console.error(error);
    found = { failed: true, items: [] };
  }
  if (mine !== tripNumber) return;
  trip.sights = found.items;
  trip.kind = found.kind;
  trip.failed = found.failed;
  showSights();
  showBannerPhoto(mine);
  showPacking(); // sights can add things such as swimwear
}

/* ---------- Showing the results ---------- */

/* Try the sharpest version of a photo first, then smaller ones. */
function bigger(url, width) {
  return url.includes('Special:FilePath') ? url.replace(/width=\d+/, `width=${width}`) : url.replace(/\/\d+px-/, `/${width}px-`);
}

async function loadPhoto(url, widths) {
  for (const src of [...new Set([...widths.map((w) => bigger(url, w)), url])]) {
    const img = el('img', { src, alt: '' });
    try { await img.decode(); return img; } catch { /* that size does not exist */ }
  }
  return null;
}

function showBanner() {
  const { place, days, start } = trip;
  const first = new Date(`${start}T12:00:00`);
  const last = new Date(first.getTime() + (days - 1) * DAY);
  const nice = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
  $('trip-when').textContent = `${plural(days, 'day')}${place.country && place.country !== place.name ? ` in ${place.country}` : ''}, ${days > 1 ? `${nice(first)} to ${nice(last)}` : nice(first)}`;
  $('trip-name').textContent = place.name;
  $('sticker').textContent = place.name;
  $('banner-photo').replaceChildren();
  $('credit').hidden = true;
  document.title = `${plural(days, 'day')} in ${place.name} · Pack & See`;
  fitName();
}

/* Make the place name as large as the screen allows, long or short. */
function fitName() {
  const title = $('trip-title');
  const name = $('trip-name');
  if (!trip) return;
  title.style.fontSize = '100px';
  const fit = title.clientWidth / name.offsetWidth * 99;
  title.style.fontSize = `${Math.max(Math.min(fit, innerHeight * 0.36, 330), innerWidth < 760 ? 46 : 84)}px`;
}
addEventListener('resize', fitName);
document.fonts?.ready.then(fitName);

/* Use a wide photo of one of the top sights behind the name. */
async function showBannerPhoto(mine) {
  const everyday = /\b(station|airport|street|university|library|exchange|museum|square|stadium)\b/i;
  const withPhotos = trip.sights.slice(0, 10).filter((s) => s.picture);
  const scenic = [...withPhotos.filter((s) => !everyday.test(s.name)), ...withPhotos];
  let sight = scenic[0];
  for (const s of scenic) {
    if (!s.shape) {
      const small = await loadPhoto(s.picture, []);
      s.shape = small ? small.naturalWidth / small.naturalHeight : 0.1;
    }
    if (mine !== tripNumber) return;
    if (s.shape > 1.25) { sight = s; break; }
  }
  if (!sight) return;
  const img = await loadPhoto(sight.picture, innerWidth * Math.min(devicePixelRatio, 2) > 1300 ? [1920, 1280, 960] : [1280, 960]);
  if (!img || mine !== tripNumber) return;
  $('banner-photo').replaceChildren(img);
  $('credit').textContent = `Photo: ${sight.name}`;
  $('credit').href = sight.link;
  $('credit').hidden = false;
}

const SKY_ICONS = {
  Dry: '<circle cx="24" cy="24" r="9" fill="#f5b21a"/><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M10.6 37.4l3.5-3.5M33.9 14.1l3.5-3.5" stroke="#f5b21a" stroke-width="4" stroke-linecap="round"/>',
  Rain: '<path d="M14 29a8 8 0 0 1 0-16 11 11 0 0 1 20.5-1.5A9 9 0 0 1 35 29z" fill="#fff"/><path d="M16 34l-2 6M25 34l-2 6M34 34l-2 6" stroke="#1f66a8" stroke-width="4" stroke-linecap="round"/>',
  Snow: '<path d="M14 29a8 8 0 0 1 0-16 11 11 0 0 1 20.5-1.5A9 9 0 0 1 35 29z" fill="#fff"/><g fill="#1f66a8"><circle cx="15" cy="36" r="2.6"/><circle cx="24" cy="41" r="2.6"/><circle cx="33" cy="36" r="2.6"/></g>',
};

function showOverview() {
  const { place, weather } = trip;
  const feel = weather.high >= 30 ? 'Hot' : weather.high >= 23 ? 'Warm' : weather.high >= 15 ? 'Mild' : weather.high >= 7 ? 'Cool' : 'Cold';
  const damp = weather.snowDays ? `with snow on about ${plural(weather.snowDays, 'day')}`
    : weather.wetDays ? `with rain on about ${plural(weather.wetDays, 'day')}` : 'and mostly dry';
  $('weather-line').textContent = `${feel}, ${damp}. Around ${degrees(weather.high)} by day and ${degrees(weather.low)} at night.`;

  $('weather-days').replaceChildren(...weather.days.map((d) => {
    const date = new Date(`${d.date}T12:00:00`);
    const sky = d.snow >= 0.5 ? 'Snow' : d.wet >= 0.5 ? 'Rain' : 'Dry';
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 48 48');
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = SKY_ICONS[sky]; // fixed drawings above, nothing from the web
    return el('div', { className: `day ${sky.toLowerCase()}` },
      el('span', {}, date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })),
      icon, el('b', {}, degrees(d.high)), el('span', {}, `${degrees(d.low)} at night`), el('span', {}, sky));
  }));
  $('weather-note').textContent = (weather.isForecast
    ? 'From the current forecast.'
    : 'It’s too early for a forecast, so this is what these dates were like over three recent years.')
    + (place.isRegion ? ` Measured in one part of ${place.name}, so other parts will differ.` : '');
  $('unit').textContent = unit === 'F' ? 'Show in °C' : 'Show in °F';
}

$('unit').addEventListener('click', () => {
  unit = unit === 'F' ? 'C' : 'F';
  store.set('unit', unit);
  showOverview();
});

/* Offer the other places that share this name. */
async function showOthers(query) {
  const box = $('others');
  box.hidden = true;
  const mine = tripNumber;
  const { place } = trip;
  const name = query.split(',')[0];
  const others = (await suggestPlaces(name).catch(() => []))
    .filter((p) => simple(p.name) === simple(name) &&
      kmBetween({ lat: p.latitude, lon: p.longitude }, { lat: place.latitude, lon: place.longitude }) > 100)
    .slice(0, 3);
  if (mine !== tripNumber || !others.length) return;
  box.replaceChildren('Did you mean somewhere else?', ...others.map((p) => {
    const button = el('button', { type: 'button', className: 'text-button' }, placeLabel(p));
    button.addEventListener('click', () => {
      chosen = p;
      placeInput.value = p.name;
      plan(p.name, p, trip.days, trip.start);
    });
    return button;
  }));
  box.hidden = false;
}

function visibleSights() {
  const { days, sights, showAll } = trip;
  if (!sights) return [];
  return showAll ? sights : sights.slice(0, days <= 2 ? 6 : days <= 4 ? 8 : days <= 7 ? 11 : 16);
}

const COLOURS = { Clothes: 'c2', Shoes: 'c1', Washbag: 'c3', 'Tech and papers': 'c5', 'Day bag': 'c4', 'Your own': 'c6' };

/* How each item looks in the case: a short label, then its width out of 6. */
const PIECES = {
  Underwear: ['Underwear', 2], 'Pairs of socks': ['Socks', 2], 'T-shirts': ['T-shirts', 3], 'T-shirts or light tops': ['T-shirts', 3],
  'Shorts or skirts': ['Shorts', 3], 'Light trousers': ['Trousers', 3], 'Long-sleeved tops': ['Long sleeves', 3], 'Trousers or jeans': ['Jeans', 3],
  'Jumper or fleece': ['Jumper', 3], 'Warm coat': ['Warm coat', 4], 'Light jacket': ['Jacket', 3], 'Thermal base layers': ['Thermals', 2],
  'Hat, gloves and scarf': ['Hat and gloves', 2], 'Waterproof jacket': ['Waterproof', 3], 'Scarf or layer to cover shoulders': ['Scarf', 2],
  'One smarter outfit': ['Smart outfit', 3], 'Comfortable walking shoes': ['Walking shoes', 3], 'Waterproof boots': ['Boots', 3], 'Hiking shoes': ['Hiking shoes', 3],
  'Toothbrush and toothpaste': ['Toothbrush', 2], 'Shampoo and soap': ['Shampoo', 2], 'Your medicines': ['Medicines', 2], 'Plasters and painkillers': ['Plasters', 2],
  'Insect repellent': ['Bug spray', 2], 'Lip balm and hand cream': ['Lip balm', 2], 'Travel laundry detergent': ['Detergent', 2],
  'Passport or ID': ['Passport', 2], 'Bank cards and some cash': ['Cards, cash', 2], 'Tickets and bookings': ['Tickets', 2], 'Travel insurance details': ['Insurance', 2],
  'Phone and charger': ['Phone', 2], 'Plug adapter': ['Adapter', 2], 'Small backpack': ['Backpack', 4], 'Sunglasses and sun hat': ['Sun hat', 2],
  'Small binoculars': ['Binoculars', 2],
};

/* Fills the case row by row so that every slot fits snugly. */
function arrangeCase(pieces) {
  const left = [...pieces].sort((a, b) => b.width - a.width);
  const rows = [];
  while (left.length) {
    const row = [];
    let room = 6;
    while (room > 0) {
      const used = row.map((p) => p.colour);
      let i = left.findIndex((p) => p.width <= room && !used.includes(p.colour));
      if (i < 0) i = left.findIndex((p) => p.width <= room);
      if (i < 0) break;
      room -= left[i].width;
      row.push(...left.splice(i, 1));
    }
    if (rows.length % 2) row.reverse();
    rows.push(row);
  }
  return rows;
}

function showPacking() {
  const { saved } = trip;
  const groups = buildPackingList({ ...trip, sights: visibleSights() });
  if (saved.extras.length) groups.push({ title: 'Your own', items: saved.extras.map((name) => ({ name, qty: 1, why: '' })) });

  const pieces = [];
  $('list').replaceChildren(...groups.map((group) => {
    const colour = COLOURS[group.title];
    const set = el('fieldset', { className: 'group' },
      el('legend', {}, el('span', { className: `swatch ${colour}` }), group.title));
    for (const item of group.items) {
      const id = `${group.title}/${item.name}`;
      const [label, width] = PIECES[item.name] || [item.name, 2];
      const box = el('input', { type: 'checkbox', checked: saved.checked.includes(id) });
      const piece = el('div', { className: `piece ${colour}${box.checked ? ' in' : ''}` },
        el('span', {}, item.qty > 1 ? `${item.qty} ${label}${label === 'Jumper' ? 's' : ''}` : label));
      piece.style.flex = `${width} 1 0`;
      piece.addEventListener('click', () => box.click());
      pieces.push({ node: piece, width, colour });
      box.addEventListener('change', () => {
        saved.checked = saved.checked.filter((c) => c !== id);
        if (box.checked) saved.checked.push(id);
        store.set(trip.key, saved);
        piece.classList.toggle('in', box.checked);
        countPacked();
      });
      const row = el('label', { className: 'item' }, box,
        el('span', {}, el('span', { className: 'name' }, item.name), item.why ? el('small', {}, item.why) : ''),
        item.qty > 1 ? el('b', {}, `× ${item.qty}`) : '');
      row.addEventListener('pointerenter', () => piece.classList.add('look'));
      row.addEventListener('pointerleave', () => piece.classList.remove('look'));
      set.append(row);
    }
    return set;
  }));
  $('inside').replaceChildren(...arrangeCase(pieces).map((row) => el('div', { className: 'row' }, ...row.map((p) => p.node))));
  countPacked();
}

function countPacked() {
  const boxes = [...$('list').querySelectorAll('input')];
  const done = boxes.filter((b) => b.checked).length;
  $('case').classList.toggle('closed', done === boxes.length);
  $('packed').textContent = done === 0 ? 'Tick things off to fill your case'
    : done === boxes.length ? 'All packed. Have a great trip!' : `${done} of ${boxes.length} packed`;
}

$('extra').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('extra-name').value.trim();
  if (!name) return;
  if (!trip.saved.extras.includes(name)) trip.saved.extras.push(name);
  store.set(trip.key, trip.saved);
  $('extra-name').value = '';
  showPacking();
});

$('print').addEventListener('click', () => window.print());

/* Card widths out of 6: one large, then rows of two and three, never a gap. */
function layOut(count) {
  const widths = count ? [6] : [];
  for (let row = 2; widths.length < count; row = row === 2 ? 3 : 2) {
    const n = Math.min(row, count - widths.length);
    for (let i = 0; i < n; i++) widths.push(6 / n);
  }
  return widths;
}

function showSights() {
  const { place, days, sights, kind, failed } = trip;
  const shown = visibleSights();
  const line = $('see-line');
  if (!sights) line.textContent = `Looking through the travel guide for ${place.name}…`;
  else if (failed) line.textContent = 'The travel guide isn’t answering right now. Wait a minute, then press “Plan my trip” again.';
  else if (!shown.length) line.textContent = `We don’t have a guide for ${place.name} yet. Try the nearest bigger town.`;
  else line.textContent = kind === 'places'
    ? `${place.name} is a big area, so these are the places worth travelling to, best known first. Pick one to see its sights.`
    : `The best known sights come first. With ${plural(days, 'day')}, start at the top.`;

  const widths = layOut(shown.length);
  $('sights').replaceChildren(...shown.map((s, i) => {
    const photo = el('div', { className: 'photo' });
    if (s.picture) {
      const sizes = [bigger(s.picture, widths[i] === 6 ? 1280 : 960), s.picture];
      const img = el('img', { src: sizes.shift(), alt: '', loading: 'lazy' });
      img.addEventListener('error', () => { if (sizes.length) img.src = sizes.shift(); else photo.replaceChildren(); });
      photo.append(img);
    }
    const planIt = kind === 'places' ? el('button', { type: 'button', className: 'text-button' }, `Plan a trip to ${s.name}`) : '';
    if (planIt) planIt.addEventListener('click', () => plan(s.voyage, null, days, trip.start));
    return el('li', { className: `sight w${widths[i]}` },
      el('a', { href: s.link, target: '_blank', rel: 'noopener', tabIndex: -1, ariaHidden: 'true' }, photo),
      el('div', { className: 'about' },
        el('h3', {}, el('a', { href: s.link, target: '_blank', rel: 'noopener' }, s.name)),
        s.area ? el('p', { className: 'area' }, s.area) : '',
        s.text ? el('p', { className: 'text' }, s.text) : '', planIt));
  }));
  const left = (sights?.length || 0) - shown.length;
  $('more').hidden = left <= 0;
  $('more').textContent = `Show ${left} more`;
}

$('more').addEventListener('click', () => {
  const before = visibleSights().length;
  trip.showAll = true;
  showSights();
  showPacking();
  $('sights').children[before]?.querySelector('h3 a').focus();
});

$('again').addEventListener('click', () => {
  $('top').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  placeInput.focus({ preventScroll: true });
  placeInput.select();
});

/* ---------- Start ---------- */

const today = new Date();
startInput.min = localISO(today);
startInput.value = localISO(new Date(today.getTime() + 7 * DAY));
showStart();

// A link such as ?place=Kyoto&days=5 opens straight on the plan.
const asked = new URLSearchParams(location.search);
if (asked.get('place')) {
  placeInput.value = asked.get('place');
  if (asked.get('days')) daysInput.value = asked.get('days');
  if ((asked.get('start') || '') >= startInput.min) startInput.value = asked.get('start');
  daysInput.dispatchEvent(new Event('input'));
  showStart();
  form.requestSubmit();
}
