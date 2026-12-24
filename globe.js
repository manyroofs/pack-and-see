/* The spinning globe. Continents are simplified by hand as [lon, lat] points,
   so there is no map library or download behind this. */

const LAND = `
-168 66 -161 64 -165 61 -162 59 -157 58.5 -162 55.5 -152 58.5 -149 60 -141 60 -135 58 -130 54 -124 49 -124 43 -124 40 -121 35 -117 33 -115 30 -112 26 -110 23 -112 28 -114.5 31.5 -112 29 -109 26 -105.5 21 -102 18 -96 16 -92 14.5 -87 13 -85.5 10 -83 8.3 -80 7.4 -77.5 8 -80 9.3 -83 10.5 -83.5 15 -88 16 -87.5 21 -90.5 21 -91 18.7 -95 18.7 -97.5 22 -97.2 27.5 -94 29.6 -90 29.2 -84 30 -82.7 27.5 -81 25.2 -80.2 27 -81.3 31 -77 34.7 -75.7 37 -74 40.5 -70 41.7 -70 43.7 -66 44.5 -65 43.5 -60 46 -64.5 48.8 -60 50 -56 52 -58 55 -62 58 -65 60 -70 61 -73 62.2 -78 62 -77 58 -79 55 -79 51.5 -82 53 -82.5 55 -88 56.7 -93 58.8 -94 61 -91 63 -87 65 -86 68 -82 69.5 -90 71 -95 70 -97 68 -108 68 -115 68.5 -124 70 -135 69 -141 69.7 -156 71.2 -166 68.5
-73 78 -60 82 -32 83.5 -18 80 -20 74 -24 70.5 -32 68 -40 65 -43 60 -48 61 -53 66 -54 70 -58 75 -68 76
-62 66.5 -66 62.5 -72 64.5 -73 68 -80 70 -88 73 -80 73.7 -72 71.5 -66 69
-116 70 -108 69 -102 70 -105 73 -115 73
-90 76.5 -78 76.5 -64 82 -80 83 -92 81
-59 47.7 -53 46.8 -53.5 49 -56 51.5
-85 22 -80 23 -74.3 20.2 -77.5 19.9 -78 21
-74.3 18.4 -73 19.9 -68.5 18.6 -71 17.8
-77.5 8 -75.5 10.7 -71.7 12.3 -71 11 -68 10.7 -62 10.7 -57 6 -51.5 4.2 -50 0 -44 -2.7 -39 -3 -35.2 -5.5 -35 -9 -39 -13 -39 -18 -41 -22 -45 -23.5 -48.6 -26 -50 -30 -53.5 -34 -57 -34.5 -57 -37 -62 -39 -65 -41 -65 -45 -67.5 -46.5 -66 -48.5 -69 -51 -68 -53 -66 -55 -71 -54 -75 -50 -75 -46 -73.5 -41 -73.5 -37 -71.5 -32 -70.4 -24 -70.3 -18.3 -76 -14 -79 -8 -81.2 -5 -80 -3 -81 -1 -79 1.5 -77.5 4
-6 35.8 -2 35 3 36.9 10 37.3 11 34 15 32.3 20 31 22 32.8 29 31 32.5 31.2 34 27 37 21.5 39 16 43 12 44.5 10.5 51.2 11.8 48 4.5 42 -1.5 39 -6 40.5 -11 40 -16 35 -20 35.3 -24 32.7 -27 30 -31 26 -34 20 -34.8 18 -32 15 -27 12 -18 13.5 -12 12.2 -6 9 -1 9.5 4 5 4.5 2 6.3 -4 5.2 -8 4.4 -13 8.5 -16.7 12.5 -17.4 14.7 -16.2 19 -17 21 -14.5 26 -10 29.5 -9.8 31.5
49.3 -12 50.4 -15.7 47 -25 44 -25 43.3 -22 44.4 -16.3
-9 43.2 -9 37 -5.6 36 -2 36.8 0 39 3.2 42 4 43.5 8.5 44.3 11 42.3 15.8 40 16 38 18.3 40 13.7 43 12.5 45.5 14 45 19.3 42 20 39.7 22.5 36.6 24 38 23 40.4 26 40.8 29 41.2 28 43.5 30.5 46 33.5 44.6 36.5 45.3 39 47 38 44.7 41.5 42 47 43 51 47 58 50 60 60 66 68.5 54 68.5 44 67 40 65 33 66.7 41 67 33 69.4 26 71 18 69.5 13 65.5 5.3 61.5 6 58.5 8.5 58.2 11 59 12.8 55.6 16.5 56.5 18.8 60 17.3 62 22 65.7 25 65 21.5 61.5 23 60 30 60 23.5 59 24 57.2 21 56.5 20 54.7 14 54 11 54.2 10.5 57.5 8.2 56.5 8.7 53.9 4.5 52.3 1.7 50.7 -1.5 48.8 -4.6 48.4 -1.2 45.5 -1.8 43.4
26.3 39.5 27.5 36.8 36 36.3 35 32 34.3 31.2 32.6 30 34.5 28 35 29.5 39 21 43 13 45 12.8 52 16 59 22.5 56.5 26 51.5 24.3 50 27 48 30 51 28 57 26.8 61.5 25.2 66.7 25 70 21 72.8 19 74.5 13.5 77.5 8 80 12.5 80.2 15.7 86.5 20.5 91 22.5 94.3 16.2 97.5 16.5 98.5 10 100.3 6 103.5 1.4 103.3 4.5 100.3 9 100 13.3 102.5 12 105 8.8 109.2 12 106.5 17.5 108.3 21.6 114 22.3 119.5 25.8 121.8 30 119.5 35 122.5 37.2 118 39 121.5 40.7 125 39.5 126.4 34.6 129.3 35.5 127.6 39.7 131 42.7 135.5 44 140.3 48.5 141 53 136 54.5 143 59.3 155 59.5 163 62.2 163.5 60 156 57 156.7 51.2 162 56 164 60 170.5 60 177.5 62.7 180 65 190 66.2 180 69 170 69.8 160 69.7 140 72.5 128 72.5 113 74 104 77.5 87 75 80 73 72 73 68 69 66 68.5 60 60 58 50 51 47 49.5 45 53 45 51 43 53.5 40 54 37 49.5 37.5 49 41 47 43 41.5 42 36 41.5 31 41.2 29 41
-5.5 50.2 1.3 51.2 1.6 52.7 -0.2 54 -2 56 -2 57.6 -3.2 58.6 -5.5 58 -5.5 55.5 -3 54.5 -4.7 52.5 -5 51.7 -3 51.3
-10 52 -6.3 52.2 -5.7 54.5 -8 55.2 -10 54
-24 65.5 -22 64 -18.5 63.4 -13.7 65 -16 66.4 -21 66
12 79 17 76.7 25 79.5 18 80.2
52 71 57 70.7 60 75 68 76.8 58 75.5
12.5 38 15.6 38.2 15.1 36.7
8.4 39 9.7 39.2 9.4 43 8.6 42
130 31.3 131.8 33.6 135.8 33.5 139 34.8 140.8 35.7 142 39.5 141 41.4 139.9 39.5 136.8 36.8 132.5 35.4 129.8 33
140 41.6 143.2 42 145.5 43.3 141.8 45.4 141 43.2
142 46.3 143.5 49 143 54 142 51
120.2 23 121 22 121.9 25 121 25
120.3 16 121 14 124 13 122 16.5 122 18.5 120.7 18.4
122 7 125.5 6 126.3 8.5 125.3 9.7 123.5 8.5
109 1.5 110.2 -2.8 116 -4 117.7 1 119 5 116.8 7 113 3.2
95.3 5.6 98.5 3.7 104 -1 106 -3 105.7 -5.8 102 -4 98.5 1.5
105.3 -6.7 108.5 -6.6 114.4 -7.8 114.4 -8.7 108 -7.8
115 -8.2 119 -8.3 125 -8.4 123.7 -10.2 119 -9.3 115.2 -8.8
119.5 -5.5 119 -2.5 120 .8 125 1.5 121 .3 121.3 -1 123 -1 121.8 -2.5 122.5 -5 121 -3 120.4 -5.5
131 -.8 134 -.8 135 -3.2 138 -1.7 145 -4.3 147.5 -6.3 150.5 -10.5 147 -9.5 143.5 -8.5 138.5 -8.2 137.8 -5.2 133 -4
80 9.7 81.8 7.5 80.5 6 79.8 7.8
114 -22 113.5 -26 115.6 -32 115.1 -34.3 118 -35 123.5 -34 129 -31.7 134 -32.7 137.8 -33 138.3 -35.5 141 -38.2 146.4 -39 150 -37.4 151.4 -33.3 153.5 -28.5 152.8 -25 149 -20.5 146 -19 145.3 -15 142.5 -10.7 141.5 -13.5 140.8 -17.5 139 -17.3 135.5 -15 136.8 -12.2 132.5 -11.4 129.7 -15 126 -14 122.2 -18 117 -20.7
144.7 -40.8 148.3 -41 147 -43.6
172.7 -34.5 175.5 -36.8 178.3 -37.8 177 -39.5 175.3 -41.6 175 -40 173.8 -39.3 174.7 -37.5
172.8 -40.6 174.2 -41.7 171 -44.5 170.6 -46 168.4 -46.6 166.5 -45.9 171 -42.3
-156 20.2 -154.8 19.5 -155.7 18.9
-158.3 21.6 -156.3 20.7 -156.6 21 -157.8 21.5
-180 -78 -150 -77 -120 -73.5 -100 -72 -75 -72 -60 -64 -62 -73 -40 -78 -20 -73 0 -70 30 -69 55 -66.5 80 -67.5 110 -66 140 -66.5 165 -71 168 -78
`.trim().split('\n').map((line) => {
  const n = line.trim().split(/\s+/).map(Number);
  const points = [];
  for (let i = 0; i < n.length; i += 2) points.push([n[i], n[i + 1]]);
  return points;
});

/* Places pinned on the globe. Clicking one fills in the form. */
const PINS = [
  ['Kyoto', 'Kyoto', 'Japan', 'JP', 35.02, 135.75], ['Lisbon', 'Lisbon', 'Portugal', 'PT', 38.72, -9.13],
  ['New York', 'New York', 'United States', 'US', 40.71, -74.01], ['Rio de Janeiro', 'Rio de Janeiro', 'Brazil', 'BR', -22.91, -43.18],
  ['Cape Town', 'Western Cape', 'South Africa', 'ZA', -33.93, 18.42], ['Reykjavik', 'Capital Region', 'Iceland', 'IS', 64.14, -21.9],
  ['Cairo', 'Cairo', 'Egypt', 'EG', 30.06, 31.25], ['Mumbai', 'Maharashtra', 'India', 'IN', 19.07, 72.88],
  ['Bangkok', 'Bangkok', 'Thailand', 'TH', 13.75, 100.5], ['Sydney', 'New South Wales', 'Australia', 'AU', -33.87, 151.21],
  ['Honolulu', 'Hawaii', 'United States', 'US', 21.31, -157.86], ['Vancouver', 'British Columbia', 'Canada', 'CA', 49.25, -123.12],
  ['Lima', 'Lima', 'Peru', 'PE', -12.04, -77.03], ['Nairobi', 'Nairobi County', 'Kenya', 'KE', -1.28, 36.82],
].map(([name, admin1, country, countryCode, latitude, longitude]) =>
  ({ name, admin1, country, countryCode, latitude, longitude, population: 0, isCountry: false, isRegion: false }));

function createGlobe(stage, canvas, onPick) {
  const ctx = canvas.getContext('2d');
  const rad = Math.PI / 180;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vector = (lon, lat) => [Math.cos(lat * rad) * Math.cos(lon * rad), Math.cos(lat * rad) * Math.sin(lon * rad), Math.sin(lat * rad)];

  // Add points along each coast so edges bend with the sphere.
  const shapes = LAND.map((points) => points.flatMap(([lon, lat], i) => {
    let [lon2, lat2] = points[(i + 1) % points.length];
    if (lon2 - lon > 180) lon2 -= 360;
    if (lon - lon2 > 180) lon2 += 360;
    const steps = Math.max(1, Math.ceil(Math.hypot(lon2 - lon, lat2 - lat) / 3));
    return Array.from({ length: steps }, (_, s) => vector(lon + (lon2 - lon) * s / steps, lat + (lat2 - lat) * s / steps));
  }));
  // Flat little clouds: three overlapping puffs each.
  const clouds = [[-40, 28], [18, -8], [75, 48], [112, -22], [165, 22], [-105, -18], [-150, 48], [-15, 58], [60, -42]]
    .map(([lon, lat]) => [[0, 0, 0.05], [4.5, -0.6, 0.036], [-4.5, -0.8, 0.034]].map(([x, y, r]) => ({ lon: lon + x / Math.cos(lat * rad), lat: lat + y, r })));

  let size = 0, radius = 0, spin = 0, cloudShift = 0;
  const view = { lon: -20, lat: 22 };
  let turn = null;          // a spin towards somewhere
  let goal = null;          // the pinned destination
  let goalAt = 0;
  let drag = null, hovering = false, onScreen = true, last = 0, frame = 0;
  let flight = { from: vector(-9, 38.7), to: vector(-43, -22.9), began: 0, time: 7000 };
  let stop = 3;

  const buttons = PINS.map((place) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pin';
    button.textContent = place.name;
    button.addEventListener('click', () => onPick(place));
    stage.append(button);
    return { button, place, at: vector(place.longitude, place.latitude) };
  });

  function project(v, lift = 1) {
    const cl = Math.cos(view.lon * rad), sl = Math.sin(view.lon * rad);
    const cp = Math.cos(view.lat * rad), sp = Math.sin(view.lat * rad);
    const a = v[0] * cl + v[1] * sl;
    return { x: size / 2 + (v[1] * cl - v[0] * sl) * radius * lift, y: size / 2 - (cp * v[2] - sp * a) * radius * lift, z: sp * v[2] + cp * a };
  }

  function resize() {
    size = stage.clientWidth;
    radius = size * 0.41;
    const sharp = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = Math.round(size * sharp);
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    draw(performance.now());
  }

  const between = (a, b, t) => {
    const angle = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
    if (angle < 0.001) return a;
    const p = Math.sin((1 - t) * angle) / Math.sin(angle), q = Math.sin(t * angle) / Math.sin(angle);
    return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
  };

  function drawLand() {
    ctx.beginPath();
    for (const shape of shapes) {
      const points = shape.map((v) => project(v));
      if (!points.some((p) => p.z > 0)) continue;
      points.forEach((p, i) => {
        // Points round the back slide to the rim, which closes the outline neatly.
        if (p.z < 0) {
          const dx = p.x - size / 2, dy = p.y - size / 2, d = Math.hypot(dx, dy) || 1;
          p.x = size / 2 + dx / d * radius * 1.01; p.y = size / 2 + dy / d * radius * 1.01;
        }
        if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      });
      ctx.closePath();
    }
    ctx.fillStyle = ctx.strokeStyle = '#f5b21a';
    ctx.lineWidth = radius * 0.009;
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.stroke();
  }

  function drawFlight(now) {
    const t = still ? 0.6 : Math.min(1, (now - flight.began) / flight.time);
    const ease = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    const at = (s) => project(between(flight.from, flight.to, s), 1.02 + Math.sin(Math.PI * s) * 0.16);
    const seen = (p) => p.z > 0 || Math.hypot(p.x - size / 2, p.y - size / 2) > radius;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(2, radius * 0.008);
    ctx.lineCap = 'round';
    ctx.setLineDash([radius * 0.005, radius * 0.028]);
    ctx.beginPath();
    let pen = false;
    for (let s = 0; s <= ease; s += 0.01) {
      const p = at(s);
      if (!seen(p)) { pen = false; continue; }
      if (pen) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      pen = true;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    const here = at(ease), before = at(Math.max(0, ease - 0.01)), after = at(Math.min(1, ease + 0.01));
    if (seen(here) && !(goal && t >= 1)) {
      const k = radius * 0.0052;
      ctx.save();
      ctx.translate(here.x, here.y);
      ctx.rotate(Math.atan2(after.y - before.y, after.x - before.x));
      ctx.scale(k, k);
      ctx.fillStyle = '#c8361f';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      [[13, 0], [9, -2], [3, -2], [-4, -12], [-7, -12], [-3, -2], [-9, -1.6], [-12, -5.5], [-14, -5.5], [-12, 0],
        [-14, 5.5], [-12, 5.5], [-9, 1.6], [-3, 2], [-7, 12], [-4, 12], [3, 2], [9, 2]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    }
    if (t >= 1 && now - flight.began > flight.time + 900 && !goal) {
      stop = (stop + 5) % PINS.length;
      flight = { from: flight.to, to: buttons[stop].at, began: now, time: 7000 };
    }
  }

  function draw(now) {
    if (!size) return;
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#ffffff47';
    ctx.beginPath(); ctx.arc(c, c, radius * 1.075, 0, 7); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(c, c, radius, 0, 7); ctx.clip();
    ctx.fillStyle = '#1f66a8';
    ctx.fillRect(0, 0, size, size);
    drawLand();
    // One flat shadow, like a paper cut-out, gives the ball its shape.
    ctx.fillStyle = '#16243a30';
    ctx.beginPath(); ctx.rect(0, 0, size, size);
    ctx.moveTo(c + radius * 0.86, c - radius * 0.2);
    ctx.arc(c - radius * 0.2, c - radius * 0.2, radius * 1.06, 0, Math.PI * 2); ctx.fill('evenodd');
    ctx.restore();

    ctx.fillStyle = '#ffffffe6';
    for (const cloud of clouds) {
      for (const puff of cloud) {
        const p = project(vector(puff.lon + cloudShift, puff.lat), 1.035);
        if (p.z > 0.12) { ctx.beginPath(); ctx.ellipse(p.x, p.y, puff.r * radius * 1.25, puff.r * radius * 0.8, 0, 0, 7); ctx.fill(); }
      }
    }
    drawFlight(now);

    if (goal) {
      const p = project(goal.at);
      if (p.z > 0) {
        const t = still ? 1 : Math.min(1, Math.max(0, (now - goalAt - 900) / 450));
        const drop = (1 - t) ** 2 * radius * 0.5;
        const r = radius * 0.052;
        if (t > 0) {
          ctx.globalAlpha = t;
          ctx.fillStyle = '#c8361f'; ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.28;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - drop);
          ctx.bezierCurveTo(p.x - r * 0.4, p.y - drop - r * 1.1, p.x - r, p.y - drop - r * 1.5, p.x - r, p.y - drop - r * 2.2);
          ctx.arc(p.x, p.y - drop - r * 2.2, r, Math.PI, 0);
          ctx.bezierCurveTo(p.x + r, p.y - drop - r * 1.5, p.x + r * 0.4, p.y - drop - r * 1.1, p.x, p.y - drop);
          ctx.stroke(); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(p.x, p.y - drop - r * 2.2, r * 0.38, 0, 7); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    for (const { button, place, at } of buttons) {
      const p = project(at);
      const show = p.z > 0.35 && place.name !== goal?.name;
      button.style.visibility = show ? 'visible' : 'hidden';
      if (show) button.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    }
  }

  function tick(now) {
    frame = 0;
    const gap = Math.min(50, now - (last || now));
    last = now;
    if (turn) {
      const t = Math.min(1, (now - turn.began) / turn.time);
      const e = 1 - (1 - t) ** 4;
      view.lon = turn.lon + turn.dLon * e;
      view.lat = turn.lat + turn.dLat * e;
      if (t === 1) { turn = null; }
    } else if (!drag && !still) {
      spin *= 0.94;
      view.lon += spin * gap / 16;
      if (!goal && !hovering) view.lon += gap * 0.0045;
    }
    cloudShift += gap * 0.0016;
    draw(now);
    run();
  }
  const run = () => { if (!frame && onScreen && (!still || turn)) frame = requestAnimationFrame(tick); };

  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    turn = null; spin = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = 57 / radius;
    spin = -(e.clientX - drag.x) * k;
    view.lon += spin;
    view.lat = Math.max(-65, Math.min(65, view.lat + (e.clientY - drag.y) * k));
    drag = { x: e.clientX, y: e.clientY };
    if (still) draw(performance.now());
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
  stage.addEventListener('pointerover', (e) => { hovering = e.target.className === 'pin'; });
  stage.addEventListener('pointerleave', () => { hovering = false; });
  stage.addEventListener('focusin', () => { hovering = true; });
  stage.addEventListener('focusout', () => { hovering = false; });
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; last = 0; run(); }).observe(stage);
  new ResizeObserver(resize).observe(stage);
  run();

  return {
    /* Spin to a place, fly the plane there and drop a pin. */
    flyTo(place) {
      if (goal && goal.lat === place.latitude && goal.lon === place.longitude) return Promise.resolve();
      const now = performance.now();
      const at = vector(place.longitude, place.latitude);
      const from = goal ? goal.at : flight.to;
      goal = { at, name: place.name, lat: place.latitude, lon: place.longitude };
      goalAt = now;
      flight = { from, to: at, began: now, time: 1500 };
      const lat = Math.max(-55, Math.min(55, place.latitude * 0.8));
      const dLon = ((place.longitude - view.lon) % 360 + 540) % 360 - 180;
      turn = { lon: view.lon, lat: view.lat, dLon, dLat: lat - view.lat, began: now, time: still ? 1 : 1400 };
      spin = 0;
      run();
      return new Promise((done) => setTimeout(done, still ? 0 : 1500));
    },
  };
}
