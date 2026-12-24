/* Weather for the trip, and the packing list that follows from it.
   Temperatures are Celsius in here; app.js converts them for display. */

const DAY = 86400000;
const iso = (date) => date.toISOString().slice(0, 10);
const average = (list) => list.reduce((sum, n) => sum + n, 0) / (list.length || 1);

/* Trips inside the next 16 days get the real forecast. Later trips get what
   those same dates were like over the last three years. */
async function getWeather(place, startISO, days) {
  const start = new Date(`${startISO}T00:00:00Z`);
  const end = new Date(start.getTime() + (days - 1) * DAY);
  const today = new Date(`${iso(new Date())}T00:00:00Z`);
  const base = {
    latitude: place.latitude, longitude: place.longitude, timezone: 'auto',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum',
  };
  const isForecast = start >= today && end - today <= 14 * DAY;
  let runs;
  if (isForecast) {
    runs = [await getJSON('https://api.open-meteo.com/v1/forecast', { ...base, start_date: iso(start), end_date: iso(end) })];
  } else {
    const shift = (date, years) => {
      const d = new Date(date);
      d.setUTCFullYear(d.getUTCFullYear() - years);
      return d;
    };
    let back = 1;
    while (shift(start, back).getTime() + days * DAY > today - 7 * DAY) back++;
    runs = await Promise.all([back, back + 1, back + 2].map((years) => {
      const from = shift(start, years);
      return getJSON('https://archive-api.open-meteo.com/v1/archive', {
        ...base, start_date: iso(from), end_date: iso(new Date(from.getTime() + (days - 1) * DAY)),
      });
    }));
  }
  return summarise(runs.map((r) => r.daily), start, days, isForecast);
}

function summarise(runs, start, days, isForecast) {
  const list = [];
  for (let i = 0; i < days; i++) {
    const pick = (key) => runs.map((r) => r[key][i]).filter((n) => typeof n === 'number');
    if (!pick('temperature_2m_max').length) continue;
    list.push({
      date: iso(new Date(start.getTime() + i * DAY)),
      high: average(pick('temperature_2m_max')),
      low: average(pick('temperature_2m_min')),
      wet: average(pick('precipitation_sum').map((mm) => (mm >= 1 ? 1 : 0))),
      snow: average(pick('snowfall_sum').map((cm) => (cm >= 0.5 ? 1 : 0))),
    });
  }
  if (!list.length) throw new Error('No weather came back for those dates');
  return {
    days: list, isForecast,
    high: average(list.map((d) => d.high)), low: average(list.map((d) => d.low)),
    hottest: Math.max(...list.map((d) => d.high)), coldest: Math.min(...list.map((d) => d.low)),
    wetDays: Math.round(list.reduce((sum, d) => sum + d.wet, 0)),
    snowDays: Math.round(list.reduce((sum, d) => sum + d.snow, 0)),
  };
}

/* Plug shapes by country code. */
const PLUGS = {};
for (const [types, codes] of Object.entries({
  'A and B': 'US CA MX JP TW CR GT HN NI PA PR BS BM KY EC VE HT JM VI GU',
  'C and F': 'DE ES PT NL AT SE NO FI IS HU RO BG HR SI RS BA ME AL EE LV LT LU TR UA RU GE AM KR ID EG DZ AD MC KZ UZ AZ BY MD XK PF NC',
  'C and E': 'FR BE PL CZ SK MA TN SN CI CM MG',
  'C, F and K': 'DK GL', 'C and L': 'CL', 'C, F and L': 'IT SM VA', 'C and J': 'CH LI', 'C and N': 'BR', 'C, D, M and N': 'ZA',
  G: 'GB IE MT CY HK SG MY AE QA KW OM BH KE UG TZ GH NG ZM ZW MU SC LC GD BN MO GI JE GG IM BW MW',
  I: 'AU NZ FJ WS TO PG VU CK', 'C and I': 'AR UY', 'A, C and I': 'CN', 'C, D and M': 'IN NP', 'D and G': 'LK', 'C, D, F and G': 'JO',
  'A, B, C and O': 'TH', 'A, B and C': 'PH PE VN CO DO CU BO SV', 'A, C and G': 'KH', 'A, B, C and F': 'LA', 'A, B and G': 'SA BZ',
  'C and H': 'IL', 'C, F and G': 'MV', 'A, B, C and D': 'BD', 'C and D': 'PK', 'C, D and G': 'BT',
  'A, B, C and I': 'PY', 'A and C': 'IR', 'C, E and F': 'MN ET RW',
})) for (const code of codes.split(' ')) PLUGS[code] = types;

/* Extras triggered by what the traveller is likely to visit. */
const SIGHT_EXTRAS = [
  { test: /\b(temple|mosque|shrine|cathedral|basilica|monastery|pagoda|church|abbey|wat)\b/i, group: 'Clothes', name: 'Scarf or layer to cover shoulders' },
  { test: /\b(beach|beaches|lagoon|snorkel\w*|hot springs?|onsen|water ?park|thermal baths?)\b/i, group: 'Clothes', name: 'Swimwear', qty: 2 },
  { test: /\b(snorkel\w*|coral|reef)\b/i, group: 'Day bag', name: 'Snorkel mask' },
  { test: /\b(hik(e|es|ing)|trek\w*|trails?|volcano|canyon|glacier|national park|mount|mountain)\b/i, group: 'Shoes', name: 'Hiking shoes' },
  { test: /\b(wildlife|safari|birdwatching|whale)\b/i, group: 'Day bag', name: 'Small binoculars' },
  { test: /\b(opera|theatre|theater|concert hall)\b/i, group: 'Clothes', name: 'One smarter outfit' },
];

function buildPackingList({ weather, days, place, sights }) {
  const groups = { Clothes: [], Shoes: [], Washbag: [], 'Tech and papers': [], 'Day bag': [] };
  const add = (group, name, qty = 1, why = '') => {
    if (groups[group].some((i) => i.name === name)) return;
    groups[group].push({ name, qty, why });
  };
  const { high, low, coldest, wetDays, snowDays } = weather;
  const sets = Math.min(days, 7); // beyond a week, wash clothes instead of packing more
  const washing = days > 7 ? 'Enough for a week, then wash' : '';
  const warm = high >= 24;
  const cold = high < 12;

  add('Clothes', 'Underwear', sets + 1, washing);
  add('Clothes', 'Pairs of socks', warm ? Math.ceil(sets * 0.6) + 1 : sets + 1, washing);
  if (warm) {
    add('Clothes', 'T-shirts or light tops', sets, washing);
    add('Clothes', 'Shorts or skirts', Math.max(1, Math.ceil(sets / 3)));
    add('Clothes', 'Light trousers', sets > 4 ? 2 : 1, 'For evenings and flights');
  } else {
    const long = Math.ceil(sets * (cold ? 0.6 : 0.4));
    add('Clothes', 'T-shirts', Math.max(1, sets - long), washing);
    add('Clothes', 'Long-sleeved tops', long);
    add('Clothes', 'Trousers or jeans', Math.max(1, Math.ceil(sets / 3)));
  }
  if (low < 18) add('Clothes', 'Jumper or fleece', low < 6 && days > 3 ? 2 : 1, 'Evenings get cool');
  if (low < 6) add('Clothes', 'Warm coat', 1, 'Wear it on the journey to save space');
  else if (low < 14) add('Clothes', 'Light jacket');
  if (coldest < 0) add('Clothes', 'Thermal base layers', days > 4 ? 2 : 1, 'It can drop below freezing');
  if (low < 4) add('Clothes', 'Hat, gloves and scarf', 1);
  if (wetDays) add('Clothes', 'Waterproof jacket', 1, `About ${wetDays} wet ${wetDays === 1 ? 'day' : 'days'} likely`);
  add('Clothes', 'Sleepwear', days > 7 ? 2 : 1);
  if (high >= 25) add('Clothes', 'Swimwear', 2, 'Hot enough to swim');

  add('Shoes', 'Comfortable walking shoes', 1, 'Already worn in');
  if (warm) add('Shoes', 'Sandals');
  if (snowDays) add('Shoes', 'Waterproof boots', 1, 'Snow is likely');

  add('Washbag', 'Toothbrush and toothpaste');
  add('Washbag', 'Deodorant');
  add('Washbag', 'Shampoo and soap', 1, 'Under 100 ml each for hand luggage');
  add('Washbag', 'Your medicines', 1, `Enough for ${days + 2} days, in case you are delayed`);
  add('Washbag', 'Plasters and painkillers');
  if (high >= 20 || snowDays) add('Washbag', 'Sunscreen', 1, snowDays && high < 20 ? 'Snow reflects the sun' : '');
  if (low >= 18) add('Washbag', 'Insect repellent', 1, 'Warm nights bring mosquitoes');
  if (cold) add('Washbag', 'Lip balm and hand cream');
  if (days > 7) add('Washbag', 'Travel laundry detergent');

  add('Tech and papers', 'Passport or ID', 1, 'Check the expiry date and visa rules');
  add('Tech and papers', 'Bank cards and some cash');
  add('Tech and papers', 'Tickets and bookings', 1, 'Save copies offline');
  add('Tech and papers', 'Travel insurance details');
  add('Tech and papers', 'Phone and charger');
  const plug = PLUGS[place.countryCode];
  add('Tech and papers', 'Plug adapter', 1, plug
    ? `${place.country} uses type ${plug}. Skip it if yours fit`
    : 'Check which plugs are used there');
  add('Tech and papers', 'Headphones');

  add('Day bag', 'Small backpack');
  add('Day bag', 'Water bottle');
  add('Day bag', 'Power bank', 1, 'Keep it in hand luggage');
  if (wetDays) add('Day bag', 'Umbrella');
  if (high >= 20) add('Day bag', 'Sunglasses and sun hat');

  for (const extra of SIGHT_EXTRAS) {
    const sight = sights.find((s) => extra.test.test(s.name)) || sights.find((s) => extra.test.test(s.text));
    if (sight) add(extra.group, extra.name, extra.qty || 1, `For ${sight.name}`);
  }
  return Object.entries(groups).map(([title, items]) => ({ title, items }));
}
