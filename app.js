// Shared by every page variant. Each page defines `P` (its project list) before loading this file.
// Project fields: n name, x one-sentence summary, b big figure, l what the figure means, d how it works, t stack,
// a live app, s source, m note when there are no links, v film name in media/, f steps (no film), c poster colour,
// live key in data/live.json. The first six projects are posters (1st and 4th full width), the rest are list rows.
const BASE = document.currentScript.src; // resolve data/ and media/ relative to this file, so pages in subfolders work
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canHover = matchMedia('(hover: hover)').matches;

// ---- projects: six posters, then a list ----
const media = p => p.v
  ? `<div class="media film"><video src="${new URL(`media/${p.v}.mp4`, BASE)}" poster="${new URL(`media/${p.v}.jpg`, BASE)}"
       muted loop playsinline preload="none" aria-label="${esc(p.n)} demo film"></video>
     <div class="ctl"><button type="button" class="play"></button><button type="button" class="snd"></button></div></div>`
  : `<div class="media"><ol class="steps" aria-label="How ${esc(p.n)} works">${p.f.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>`;
const links = p => `<div class="links">${[p.a && `<a href="${p.a}" target="_blank" rel="noopener" aria-label="Open ${esc(p.n)}">Open the app</a>`,
  p.s && `<a href="${p.s}" target="_blank" rel="noopener" aria-label="${esc(p.n)} source code">Source code</a>`].filter(Boolean).join('') || `<span>${esc(p.m)}</span>`}</div>`;
const how = p => `<p>${esc(p.d)}</p><p class="stack">${esc(p.t.join(', '))}</p>`;

P.forEach((p, i) => {
  const poster = i < 6, el = document.createElement(poster ? 'article' : 'details');
  if (p.live) el.dataset.live = p.live;
  if (poster) {
    el.className = `poster ${p.c}${i % 3 === 0 ? ' wide' : ''}`;
    el.innerHTML = `${media(p)}<div><h3>${esc(p.n)}</h3>
      <p class="big">${esc(p.b)}</p><p class="lbl">${esc(p.l)}</p><p class="sum">${esc(p.x)}</p>${links(p)}
      <details class="tech"><summary>How it works</summary>${how(p)}<div class="chart"></div></details></div>`;
  } else {
    el.className = 'item';
    el.innerHTML = `<summary><h3>${esc(p.n)}</h3><span>${esc(p.x)}</span><span class="fig"><span class="big-s">${esc(p.b)}</span> <span class="lbl-s">${esc(p.l)}</span></span></summary>
      <div class="open">${media(p)}<div>${how(p)}${links(p)}</div></div>`;
  }
  $(poster ? 'posters' : 'more').appendChild(el);
  if (p.v) wireFilm(el.querySelector('.film'));
});

function wireFilm(film) {
  const v = film.querySelector('video'), play = film.querySelector('.play'), snd = film.querySelector('.snd');
  const sync = () => {
    film.classList.toggle('playing', !v.paused);
    play.textContent = v.paused ? 'Play demo' : 'Pause';
    snd.textContent = v.muted ? 'Turn sound on' : 'Turn sound off';
  };
  const toggle = () => { v.paused ? v.play().catch(() => {}) : v.pause(); };
  v.addEventListener('play', sync); v.addEventListener('pause', sync); v.addEventListener('volumechange', sync); sync();
  play.addEventListener('click', e => { e.stopPropagation(); toggle(); });
  snd.addEventListener('click', e => { e.stopPropagation(); v.muted = !v.muted; if (v.paused) v.play().catch(() => {}); });
  film.addEventListener('click', toggle);
  if (canHover && !reduceMotion) { // preview silently on hover; a click keeps it playing
    let clicked = false;
    film.addEventListener('click', () => { clicked = true; });
    film.addEventListener('mouseenter', () => { if (v.paused) { clicked = false; v.play().catch(() => {}); } });
    film.addEventListener('mouseleave', () => { if (!clicked && v.muted) v.pause(); });
  }
}

// ---- live figures: data/live.json is refreshed by a scheduled GitHub Action (scripts/snapshot.py) ----
const nf = new Intl.NumberFormat('en-US');
const tz = {timeZone: 'Europe/Stockholm'};
const day = iso => new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', ...tz}).format(new Date(iso));
const hour = iso => new Intl.DateTimeFormat('en-GB', {hour: '2-digit', minute: '2-digit', ...tz}).format(new Date(iso));
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return `${Math.max(m, 0)} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}
// Replace a project's built-in figure with the live one; without live data the built-in figure stays.
function setLive(key, big, label) {
  const el = document.querySelector(`[data-live="${key}"]`);
  if (!el) return;
  el.querySelector('.big, .big-s').textContent = big;
  el.querySelector('.lbl, .lbl-s').textContent = label;
}

// Forecast curve with its 80% range; one scale for band, line, peak and hour labels.
function drawChart(series) {
  const W = 600, H = 110, pad = 14, n = series.length;
  const lo = Math.min(...series.map(s => s[2])), hi = Math.max(...series.map(s => s[3]));
  const x = i => pad + (i / (n - 1)) * (W - 2 * pad);
  const y = v => 8 + (1 - (v - lo) / (hi - lo || 1)) * (H - 30);
  const line = series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s[1]).toFixed(1)}`).join('');
  const band = series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(s[3]).toFixed(1)}`).join('') +
    series.slice().reverse().map((s, i) => `L${x(n - 1 - i).toFixed(1)},${y(s[2]).toFixed(1)}`).join('') + 'Z';
  const pk = series.reduce((b, s, i) => s[1] > series[b][1] ? i : b, 0);
  const ticks = series.map((s, i) => [i, hour(s[0])]).filter(([, h]) => /^(00|06|12|18):00$/.test(h));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hourly price forecast with 80% range; peak ${series[pk][1]} €/MWh at ${hour(series[pk][0])}">
    <path class="band" d="${band}"/><path class="line" d="${line}"/>
    <circle class="peak" cx="${x(pk)}" cy="${y(series[pk][1])}" r="4.5"/>
    ${ticks.map(([i, h]) => `<text x="${x(i)}" y="${H - 4}" text-anchor="middle">${h.slice(0, 2)}</text>`).join('')}
  </svg>`;
}

fetch(new URL('data/live.json', BASE), {cache: 'no-cache'}).then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => {
  const {busskoll: bus, elvarsel: elv, tenderlens: ten} = j.sources;
  if (bus && bus.pct_lower > 0) setLive('busskoll', `${bus.pct_lower}%`, `less error than SL's own arrival times, last ${bus.days_scored} days`);
  if (ten) setLive('tenderlens', nf.format(ten.expiring_12m), 'Swedish public contracts ending within 12 months');
  if (elv && elv.series && elv.series.length > 1) {
    document.querySelector('[data-live="elvarsel"] .chart').innerHTML =
      `<p>Price forecast for ${esc(elv.zone)}, ${day(elv.peak_time)}. Average ${elv.avg} €/MWh. Shaded: 80% range.</p>${drawChart(elv.series)}`;
  }
  $('updated').textContent = `Live figures updated ${ago(j.generated_at)}.`;
}).catch(() => {}); // the built-in figures stay

// ---- copy email, theme toggle ----
document.querySelectorAll('[data-copy]').forEach(btn => btn.addEventListener('click', () => {
  const v = btn.dataset.copy, orig = btn.textContent;
  const done = t => { btn.textContent = t; setTimeout(() => btn.textContent = orig, 1600); };
  try { navigator.clipboard.writeText(v).then(() => done('Copied'), () => done(v)); } catch (e) { done(v); }
}));

const root = document.documentElement;
try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch (e) {}
$('theme').addEventListener('click', () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
});
