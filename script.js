(() => {
'use strict';
const API = 'api/index.php?r=';
const C = {news:['News','#7a1230','#d9435f','📰'],sports:['Sports','#8a2a05','#f5b301','⚽'],editorial:['Editorial','#2a0a16','#9d2146','✒️'],literary:['Literary','#3b1450','#b0407a','📖'],feature:['Feature','#4a1230','#ee7b3c','🎣']};
const SET0 = {
  tagline:'The Official Student Publication of Cebu Technological University – Daanbantayan Campus',
  about:'The official student publication of Cebu Technological University – Daanbantayan Campus. We report campus news, sports, opinion, literary works, and features.',
  masthead:[{role:'Editor-in-Chief',name:''},{role:'Associate Editor',name:''},{role:'Publication Adviser',name:''}],
  contact:{office:'Publication office, CTU Daanbantayan Campus',email:'',phone:''},
  facebook:'https://www.facebook.com/',
  coverage_types:['Photos only','Video only','Photos or video with article'],
  weather:{name:'Daanbantayan, Cebu',lat:11.25,lon:124.0}
};
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const LS = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d } catch (e) { return d } };
const SV = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = d => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-PH', {month:'short', day:'numeric', year:'numeric'}) : '';
let ST = [], SC = [], NL = [], AN = [], LF = [], EV = [], FUN = [], SET = SET0, demo = false, T, WX = null, CAMPUS_TAB = 'ann', EVENT_MONTH = new Date(new Date().getFullYear(), new Date().getMonth(), 1), EVENT_SELECTED = '';
const view = $('#view');

/* ---------- data layer: MySQL through api/index.php, with a demo fallback ---------- */
async function api(r, body) {
  const o = body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {};
  let res;
  try { res = await fetch(API + r, o); }
  catch (e) {
    if (location.protocol == 'file:') throw new Error('The site was opened as a file. Open it through XAMPP to use the database.');
    throw new Error('Cannot reach the site API. Check the deployment and API URL.');
  }
  let j;
  try { j = await res.json(); }
  catch (e) {
    if (location.protocol == 'file:') throw new Error('The site was opened as a file. Open it through XAMPP to use the database.');
    throw new Error(`The site API returned HTTP ${res.status} without JSON. Check that api/index.php is deployed and review the Render logs.`);
  }
  if (!res.ok || !j.ok) throw new Error(j.error || `The site API returned HTTP ${res.status}.`);
  return j.data;
}
async function load() {
  try {
    [ST, SC, NL] = await Promise.all([api('stories'), api('scores'), api('newsletters')]);
    try { SET = {...SET0, ...(await api('settings'))}; } catch (e) {}
    try { AN = await api('announcements'); } catch (e) { AN = []; }
    try { LF = await api('lost_found'); } catch (e) { LF = []; }
    try { EV = await api('events'); } catch (e) { EV = []; }
    try { FUN = await api('fun'); } catch (e) { FUN = []; }
  } catch (e) {
    demo = true;
    const banner = $('#demo'), reason = e instanceof Error ? e.message : 'The database is unavailable.';
    let shortReason = 'Database unavailable — check the site API';
    if (reason.startsWith('Database is not configured')) shortReason = 'Database settings missing — set Render DB variables';
    else if (reason.startsWith('Could not connect')) shortReason = 'Cannot connect to MySQL — check Render DB settings';
    else if (reason.startsWith('The site was opened as a file')) shortReason = 'Open through XAMPP, not as a file';
    else if (reason.startsWith('Cannot reach')) shortReason = 'Site API is unreachable — check the deployment';
    banner.hidden = false;
    banner.textContent = `Demo mode · ${shortReason}`;
    banner.title = reason;
    banner.setAttribute('aria-label', `${shortReason}. ${reason}`);
    ST = TMF.A.map(a => ({...a}));
    SC = TMF.SC.map(s => ({a:s[0], sa:s[1], b:s[2], sb:s[3], l:s[4]}));
    NL = TMF.NL.map(n => ({t:n[0], note:n[1], f:n[2]}));
    AN = [{id:1, t:'Welcome to the new Modern Fisher website', b:'Read the latest campus news, send event coverage requests, and browse the newsletter archive in one place.', pin:1, dt:'2026-11-01'}];
  }
}
function applySettings() {
  const S = SET;
  $('#tagline').textContent = S.tagline || SET0.tagline;
  $('#f-about').textContent = S.about || '';
  $('#f-mast').innerHTML = (S.masthead || []).map(m => `<li>${esc(m.role)}: ${m.name ? esc(m.name) : '<span class="tba">To be announced</span>'}</li>`).join('');
  const c = S.contact || {};
  $('#f-contact').innerHTML = (c.office ? `<li>${esc(c.office)}</li>` : '') + (c.email ? `<li><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></li>` : '') + (c.phone ? `<li>${esc(c.phone)}</li>` : '');
  $$('.fb-link').forEach(a => a.href = S.facebook || 'https://www.facebook.com/');
  $('#ct').innerHTML = (S.coverage_types || SET0.coverage_types).map(t => `<option>${esc(t)}</option>`).join('');
}

function annHtml() {
  return AN.length ? AN.map(a => { const d = new Date(String(a.dt).slice(0, 10) + 'T00:00:00'); return `<article class="an${+a.pin ? ' pin' : ''}" tabindex="0"><div class="ad"><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-PH', {month:'short'})}</small></div><div><h4>${+a.pin ? '📌 ' : ''}${esc(a.t)}</h4><p>${esc(a.b)}</p></div></article>`; }).join('') : '<p class="by">No announcements right now. Check back soon.</p>';
}
function campusDate(date) {
  const d = new Date(String(date).slice(0, 10) + 'T00:00:00');
  return `<div class="ad"><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-PH', {month:'short'})}</small></div>`;
}
function lostFoundHtml() {
  return LF.length ? LF.map(x => `<article class="campus-card">${campusDate(x.dt)}<div><h4><span class="pill ${x.k == 'lost' ? 'r' : 'g'}">${x.k == 'lost' ? 'Lost' : 'Found'}</span> ${esc(x.t)}</h4><p>${esc(x.b)}</p><p class="by">${fmt(x.dt)} · ${esc(x.loc)}${x.contact ? ` · Contact: ${esc(x.contact)}` : ''}</p></div></article>`).join('') : '<p class="by">No open lost-and-found listings right now.</p>';
}
function eventsHtml() {
  const year = EVENT_MONTH.getFullYear(), month = EVENT_MONTH.getMonth(), firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const inMonth = EV.filter(x => { const d = new Date(String(x.dt).slice(0, 10) + 'T00:00:00'); return d.getFullYear() == year && d.getMonth() == month; });
  const now = new Date(), today = key(now);
  if (!EVENT_SELECTED || !EVENT_SELECTED.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)) EVENT_SELECTED = inMonth[0]?.dt || (year == new Date().getFullYear() && month == new Date().getMonth() ? today : key(new Date(year, month, 1)));
  const cells = Array.from({length:firstWeekday + daysInMonth}, (_, i) => {
    const day = i - firstWeekday + 1;
    if (day < 1) return '<span class="calendar-blank" aria-hidden="true"></span>';
    const date = key(new Date(year, month, day)), hasEvent = inMonth.some(x => x.dt == date);
    return `<button type="button" class="calendar-day${date == today ? ' today' : ''}${date == EVENT_SELECTED ? ' selected' : ''}${hasEvent ? ' has-event' : ''}" data-event-day="${date}" aria-pressed="${date == EVENT_SELECTED}">${day}${hasEvent ? '<i aria-hidden="true"></i>' : ''}</button>`;
  });
  while (cells.length % 7) cells.push('<span class="calendar-blank" aria-hidden="true"></span>');
  const selectedEvents = inMonth.filter(x => x.dt == EVENT_SELECTED);
  const title = EVENT_MONTH.toLocaleDateString('en-PH', {month:'long', year:'numeric'});
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const previousDisabled = year < now.getFullYear() || (year == now.getFullYear() && month <= now.getMonth());
  return `<div class="calendar-head"><button type="button" class="btn ghost" data-event-month="-1" aria-label="Previous month"${previousDisabled ? ' disabled' : ''}>‹</button><h4>${title}</h4><button type="button" class="btn ghost" data-event-month="1" aria-label="Next month">›</button></div><div class="calendar-grid" aria-label="Calendar days">${weekdays.map(d => `<span class="calendar-weekday">${d}</span>`).join('')}${cells.join('')}</div><div class="calendar-events">${selectedEvents.length ? selectedEvents.map(x => {
    const time = x.tm ? new Date('1970-01-01T' + x.tm).toLocaleTimeString('en-PH', {hour:'numeric', minute:'2-digit'}) : 'All day';
    return `<article class="campus-card">${campusDate(x.dt)}<div><h4>${esc(x.t)}</h4>${x.b ? `<p>${esc(x.b)}</p>` : ''}<p class="by">${time} · ${esc(x.loc)}</p></div></article>`;
  }).join('') : `<p class="by">${EV.length ? 'No events on this date.' : 'No upcoming events have been added yet.'}</p>`}</div>`;
}
function renderCampus() {
  const tabs = [['ann', 'Announcements'], ['lf', 'Lost & Found'], ['events', 'Event Calendar']];
  const content = CAMPUS_TAB == 'lf' ? lostFoundHtml() : CAMPUS_TAB == 'events' ? eventsHtml() : annHtml();
  $('#ann').innerHTML = `<div class="campus-tabs" role="tablist" aria-label="Campus information">${tabs.map(([id, label]) => `<button type="button" class="campus-tab${CAMPUS_TAB == id ? ' on' : ''}" role="tab" id="campus-tab-${id}" aria-selected="${CAMPUS_TAB == id}" aria-controls="campus-panel" data-campus-tab="${id}">${label}</button>`).join('')}</div><div id="campus-panel" role="tabpanel" aria-labelledby="campus-tab-${CAMPUS_TAB}">${content}</div>`;
  $('#ann').onclick = e => {
    const tab = e.target.closest('[data-campus-tab]');
    if (tab) { CAMPUS_TAB = tab.dataset.campusTab; renderCampus(); return; }
    const day = e.target.closest('[data-event-day]');
    if (day) { EVENT_SELECTED = day.dataset.eventDay; renderCampus(); return; }
    const month = e.target.closest('[data-event-month]');
    if (month) { EVENT_MONTH.setMonth(EVENT_MONTH.getMonth() + Number(month.dataset.eventMonth)); EVENT_SELECTED = ''; renderCampus(); return; }
    const announcement = e.target.closest('.an');
    if (announcement) announcement.classList.toggle('open');
  };
}
/* ---------- weather (Open-Meteo, no API key). The place is set in the admin panel. ---------- */
function wmo(c) {
  if (c == 0) return ['☀️', 'Clear']; if (c <= 2) return ['🌤️', 'Partly cloudy']; if (c == 3) return ['☁️', 'Overcast'];
  if (c <= 48) return ['🌫️', 'Foggy']; if (c <= 57) return ['🌦️', 'Drizzle']; if (c <= 67) return ['🌧️', 'Rain'];
  if (c >= 80 && c <= 82) return ['🌦️', 'Rain showers']; if (c >= 95) return ['⛈️', 'Thunderstorm']; return ['☁️', 'Cloudy'];
}
async function loadWx() {
  const P = SET.weather || SET0.weather, key = `${P.lat},${P.lon}`, c = LS('tmf_wx', null);
  if (c && c.k == key && Date.now() - c.t < 30 * 60 * 1000) { WX = c.d; return; }
  try {
    const ac = new AbortController(), to = setTimeout(() => ac.abort(), 4500);
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${P.lat}&longitude=${P.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FManila&forecast_days=5`, {signal:ac.signal});
    clearTimeout(to); const d = await r.json(); if (!d.current || !d.daily) throw 0;
    WX = d; SV('tmf_wx', {t:Date.now(), k:key, d});
  } catch (e) { WX = c && c.k == key ? c.d : null; }
}
function wxHtml() {
  if (!WX) return '';
  const P = SET.weather || SET0.weather, c = WX.current, d = WX.daily, [ic, tx] = wmo(c.weather_code);
  return `<div class="panel"><h3>Weather · ${esc(P.name)}</h3><div class="wxn"><span class="wxi">${ic}</span><div><b>${Math.round(c.temperature_2m)}°C</b> <span>${tx}</span><small>Feels like ${Math.round(c.apparent_temperature)}° · Humidity ${c.relative_humidity_2m}% · Wind ${Math.round(c.wind_speed_10m)} km/h</small></div></div><div class="wxd">${d.time.map((t, i) => `<div><small>${i ? new Date(t + 'T00:00:00').toLocaleDateString('en-PH', {weekday:'short'}) : 'Today'}</small><span>${wmo(d.weather_code[i])[0]}</span><b>${Math.round(d.temperature_2m_max[i])}°</b><small>${Math.round(d.temperature_2m_min[i])}°</small></div>`).join('')}</div><p class="by">Official warnings: <a href="https://www.pagasa.dost.gov.ph/" target="_blank" rel="noopener">PAGASA</a> · Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a></p></div>`;
}
function showWx() {
  if (!WX) return;
  const P = SET.weather || SET0.weather, w = $('#wx'); w.textContent = `${wmo(WX.current.weather_code)[0]} ${Math.round(WX.current.temperature_2m)}°C ${P.name.split(',')[0]}`; w.hidden = false;
  const s = $('#wxslot'); if (s) s.innerHTML = wxHtml();
}

/* ---------- helpers ---------- */
const all = () => ST.slice().sort((a, b) => a.dt < b.dt ? 1 : a.dt > b.dt ? -1 : 0);
const rt = a => Math.max(1, Math.round((a.b || '').split(/\s+/).length / 200));
const imgsrc = a => a.img ? (a.img.includes('/') ? a.img : (demo ? 'images/' : 'uploads/photos/') + a.img) : '';
function art(a) {
  if (a.img) return `<img loading="lazy" src="${esc(imgsrc(a))}" alt="">`;
  const c = C[a.cat], s = (parseInt(a.id, 10) || String(a.id).length) * 37 % 90;
  return `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g${a.cat}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs><rect width="400" height="250" fill="url(#g${a.cat})"/><circle cx="${300+s}" cy="${40+s/2}" r="${90+s/2}" fill="#fff" opacity=".09"/><circle cx="${60+s}" cy="230" r="120" fill="#000" opacity=".12"/><path d="M0 200Q60 170 120 200T240 200T360 200T480 200V250H0Z" fill="#fff" opacity=".12"/><path d="M0 222Q60 192 120 222T240 222T360 222T480 222V250H0Z" fill="#fff" opacity=".1"/><text x="200" y="150" font-size="110" text-anchor="middle" opacity=".35">${c[3]}</text></svg>`;
}
const tag = a => `<em class="tg" style="--c:${C[a.cat][1]}">${C[a.cat][0]}</em>`;
const meta = a => `<span class="by">${esc(a.by)} · ${fmt(a.dt)} · ${rt(a)} min read</span>`;
const card = a => `<a class="card" href="#s/${a.id}"><div class="th">${art(a)}</div><span class="k">${C[a.cat][0]}</span><h4>${esc(a.t)}</h4><p>${esc(a.d)}</p>${meta(a)}</a>`;
const rowc = a => `<a class="r" href="#s/${a.id}"><div class="th">${art(a)}</div><div><span class="k">${C[a.cat][0]}</span><h4>${esc(a.t)}</h4><p>${esc(a.d)}</p>${meta(a)}</div></a>`;
const li = a => `<a class="li" href="#s/${a.id}"><div class="th">${art(a)}</div><div><h4>${esc(a.t)}</h4><span class="by">${fmt(a.dt)} · ${rt(a)} min read</span></div></a>`;
const blk = cat => `<section class="blk"><h3><span>${C[cat][0]}</span><a href="#c/${cat}">See all →</a></h3><div class="lst">${all().filter(a => a.cat == cat).slice(0, 3).map(li).join('') || '<p class="by">No stories yet.</p>'}</div></section>`;
function side() {
  const L = all(), mr = L.slice().sort((a, b) => b.v - a.v).slice(0, 5), t = {};
  L.forEach(a => (a.g || []).forEach(g => t[g] = (t[g] || 0) + 1));
  const tg = Object.keys(t).slice(0, 10);
  return `<aside><div class="panel"><h3>Most read</h3><ol class="mr">${mr.map(a => `<li><a href="#s/${a.id}">${esc(a.t)}</a></li>`).join('')}</ol></div>${tg.length ? `<div class="panel"><h3>Trending</h3><div class="chips">${tg.map(g => `<a class="chip" href="#q/${encodeURIComponent(g)}">#${esc(g)}</a>`).join('')}</div></div>` : ''}<div id="wxslot">${wxHtml()}</div></aside>`;
}

/* ---------- views ---------- */
function home() {
  const L = all();
  if (!L.length) { view.innerHTML = '<div class="pg"><h2>No stories yet</h2><span class="by">Check back soon.</span></div>'; return; }
  let lead = L.filter(a => a.lead).slice(0, 4); if (lead.length < 4) lead = L.slice(0, 4);
  const sd = L.filter(a => !lead.includes(a)).slice(0, 2), feed = L.filter(a => !lead.includes(a) && !sd.includes(a));
  view.innerHTML = `<section class="hg"><div class="hero" id="hero" aria-roledescription="carousel" aria-label="Top stories">${lead.map((a, i) => `<a class="slide${i ? '' : ' on'}" href="#s/${a.id}">${art(a)}<div class="cap">${tag(a)}<h2>${esc(a.t)}</h2><p>${esc(a.d)}</p>${meta(a)}</div></a>`).join('')}<div class="ctl"><div class="dots" id="dots"></div><button id="pv" aria-label="Previous">‹</button><button id="pp" aria-label="Pause">❚❚</button><button id="nx" aria-label="Next">›</button></div><i class="bar" id="bar"></i></div><div class="side">${sd.map(a => `<a class="sc" href="#s/${a.id}"><div class="th">${art(a)}</div><div>${tag(a)}<h4>${esc(a.t)}</h4></div></a>`).join('')}</div></section>`
  + (SC.length ? `<div class="scores">${SC.map(s => `<div class="score"><small>${esc(s.l)}</small><p><span>${esc(s.a)}</span><span>${esc(s.sa)}</span></p><p><span>${esc(s.b)}</span><span>${esc(s.sb)}</span></p></div>`).join('')}</div>` : '')
  + `<div class="cols2"><section class="blk" style="margin:0"><h3><span>Latest news</span></h3><div class="feed" id="feed">${feed.slice(0, 4).map(rowc).join('')}${feed.length > 4 ? '<button class="btn ghost more" id="lm">Load more stories</button>' : ''}</div></section>${side()}</div>`
  + `<div class="duo">${blk('editorial')}${blk('sports')}</div><div class="duo">${blk('literary')}${blk('feature')}</div>` + funTeaser();
  const lm = $('#lm'); if (lm) lm.onclick = () => { $('#feed').insertAdjacentHTML('beforeend', feed.slice(4).map(rowc).join('')); lm.remove(); };
  hero(lead.length);
}
function hero(n) {
  const sl = $$('.slide'), dots = $('#dots'), h = $('#hero'), bar = $('#bar'); let i = 0, pz = false;
  for (let k = 0; k < n; k++) { const b = document.createElement('button'); b.setAttribute('aria-label', 'Story ' + (k + 1)); b.onclick = () => { go(k); run(); }; dots.appendChild(b); }
  const go = x => { i = (x + n) % n; sl.forEach((e, j) => e.classList.toggle('on', j == i)); [...dots.children].forEach((d, j) => d.classList.toggle('on', j == i)); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; };
  const run = () => { clearInterval(T); if (!pz && !matchMedia('(prefers-reduced-motion:reduce)').matches) T = setInterval(() => go(i + 1), 6000); };
  $('#pv').onclick = () => { go(i - 1); run(); }; $('#nx').onclick = () => { go(i + 1); run(); };
  $('#pp').onclick = e => { pz = !pz; h.classList.toggle('pz', pz); e.target.textContent = pz ? '▶' : '❚❚'; run(); };
  go(0); run();
}
async function story(id) {
  const a = ST.find(x => x.id == id); if (!a) return home();
  a.v = (a.v || 0) + 1; if (!demo) api('view', {id: a.id}).catch(() => {});
  const rel = all().filter(x => x.cat == a.cat && x.id != a.id).slice(0, 3), u = encodeURIComponent(location.href.split('#')[0] + '#s/' + a.id), sv = LS('tmf_saved', []).includes(String(a.id));
  view.innerHTML = `<article class="story"><a class="k" href="#c/${a.cat}">${C[a.cat][0]}</a><h1>${esc(a.t)}</h1><p class="lede">${esc(a.d)}</p>${meta(a)} <span class="by">· ${a.v} reads</span><div class="cover${a.img ? ' photo' : ''}">${art(a)}</div><div class="body">${(a.b || '').split(/\||\n\s*\n/).filter(p => p.trim()).map(p => `<p>${esc(p.trim())}</p>`).join('')}</div><div class="share"><a class="btn fb1" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${u}">Share on Facebook</a><button class="btn ghost" id="cp">Copy link</button><button class="btn ghost" id="bm">${sv ? '★ Saved' : '☆ Save for later'}</button><a class="btn ghost" href="#">← Back to home</a></div><section class="cm"><h3>Comments</h3><div id="cl"></div><form id="cmf"><label>Your name<input name="n" required maxlength="60"></label><label>Comment<textarea name="t" required maxlength="800"></textarea></label><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Post comment</button><div class="ok" id="cok" role="status"></div></form></section></article>${rel.length ? `<section class="blk"><h3><span>More in ${C[a.cat][0]}</span></h3><div class="grid3">${rel.map(card).join('')}</div></section>` : ''}`;
  $('#cp').onclick = e => { try { navigator.clipboard.writeText(location.href); e.target.textContent = 'Link copied'; } catch (x) {} };
  $('#bm').onclick = e => { let l = LS('tmf_saved', []); const k = String(a.id); l = l.includes(k) ? l.filter(x => x != k) : [...l, k]; SV('tmf_saved', l); e.target.textContent = l.includes(k) ? '★ Saved' : '☆ Save for later'; };
  const draw = l => $('#cl').innerHTML = l.length ? l.map(c => `<div class="cmt"><b>${esc(c.n)}</b> <span class="by">${fmt(c.dt)}</span><p>${esc(c.t)}</p>${c.re ? `<div class="adm"><b>The Modern Fisher:</b> ${esc(c.re)}</div>` : ''}</div>`).join('') : '<p class="by">No comments yet. Be the first to share your thoughts.</p>';
  try { draw(demo ? LS('tmf_c', []).filter(c => c.sid == a.id && c.st == 'ok') : await api('comments&sid=' + a.id)); } catch (e) { draw([]); }
  $('#cmf').onsubmit = async e => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)), o = $('#cok'); o.className = 'ok show';
    try {
      if (demo) { const c = LS('tmf_c', []); c.push({id:'c' + Date.now(), sid:a.id, n:d.n, t:d.t, dt:new Date().toISOString().slice(0, 10), st:'pending', re:''}); SV('tmf_c', c); }
      else await api('comment', {sid:a.id, n:d.n, t:d.t, hp:d.hp});
      o.classList.remove('bad'); o.textContent = 'Thanks! Your comment will appear after the editors review it.'; e.target.reset();
    } catch (x) { o.classList.add('bad'); o.textContent = x.message; }
  };
}
/* ---------- entertainment: Dibuho Sugilanon, Handumanang Pitik, Video Meme ---------- */
const FK = {cartoon:'Dibuho Sugilanon', photo:'Handumanang Pitik', video:'Video Meme'};
const FSLUG = {cartoon:'dibuho', photo:'pitik', video:'video'}, FKIND = {dibuho:'cartoon', pitik:'photo', video:'video'};
const FD = {cartoon:'Fun cartoons and comics from around the campus.', photo:'Random photo captures of campus life, posted every week.', video:'Funny video memes, just for laughs.'};
const fimg = f => (demo ? 'images/' : 'uploads/photos/') + f;
let GAL = [], LBI = 0;
const ytId = u => { const m = String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/); return m ? m[1] : null; };
function vidHtml(x) {
  if (x.f) return `<video controls preload="metadata" playsinline src="uploads/videos/${esc(x.f)}"></video>`;
  const id = ytId(x.u);
  if (id) return `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(x.t)}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  if (/facebook\.com|fb\.watch/.test(x.u || '')) return `<iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(x.u)}&show_text=false" title="${esc(x.t)}" loading="lazy" allowfullscreen scrolling="no"></iframe>`;
  return `<a class="btn" href="${esc(x.u)}" target="_blank" rel="noopener">Watch the video</a>`;
}
const fsort = k => FUN.filter(x => x.k == k).sort((a, b) => a.dt < b.dt ? 1 : a.dt > b.dt ? -1 : b.id - a.id);
const fcover = x => x.imgs && x.imgs[0] ? `<img loading="lazy" src="${esc(fimg(x.imgs[0]))}" alt="">` : '';
const fby = x => `<span class="by">${x.cr ? esc(x.cr) + ' · ' : ''}${fmt(x.dt)}</span>`;
const ftabs = cur => `<div class="ftabs">${Object.keys(FK).map(k => `<a href="#entertainment/${FSLUG[k]}" class="${k == cur ? 'on' : ''}">${FK[k]}</a>`).join('')}<a href="#entertainment" class="${cur ? '' : 'on'}">All categories</a></div>`;
function funHome() {
  view.innerHTML = `<div class="pg"><h2>Entertainment</h2><span class="by">Choose a category.</span></div><div class="cats">${Object.keys(FK).map(k => { const l = fsort(k), x = l[0]; return `<a class="cat" href="#entertainment/${FSLUG[k]}"><div class="cv">${x ? (k == 'video' ? '<div class="pl"><span>▶</span></div>' : fcover(x)) : '<div class="pl"><span>·</span></div>'}</div><div class="cb"><h3>${FK[k]}</h3><p>${FD[k]}</p><span class="by">${l.length} ${l.length == 1 ? 'post' : 'posts'}</span></div></a>`; }).join('')}</div>`;
}
function funCat(kind) {
  const l = fsort(kind);
  const body = !l.length ? '<p class="by">Nothing here yet. Check back soon.</p>' : kind == 'video'
    ? `<div class="fgrid v">${l.map(x => `<figure><div class="vid">${vidHtml(x)}</div><figcaption><b>${esc(x.t)}</b>${x.c ? `<p>${esc(x.c)}</p>` : ''}${fby(x)}</figcaption></figure>`).join('')}</div>`
    : `<div class="fgrid">${l.map((x, i) => `<a class="pc${kind == 'cartoon' ? ' c' : ''}" href="#entertainment/${FSLUG[kind]}/${x.id}"><div class="pt">${fcover(x)}${i == 0 && kind == 'photo' ? '<em class="tg">This week</em>' : ''}${(x.imgs || []).length > 1 ? `<span class="cnt">📷 ${x.imgs.length}</span>` : ''}</div><b>${esc(x.t)}</b>${fby(x)}</a>`).join('')}</div>`;
  view.innerHTML = `<div class="pg"><h2>${FK[kind]}</h2><span class="by">${FD[kind]}</span></div>${ftabs(kind)}${body}`;
}
function funPost(kind, id) {
  const x = FUN.find(v => v.id == id && v.k == kind); if (!x) return funCat(kind);
  GAL = (x.imgs || []).map(f => ({src:fimg(f), cap:x.t + (x.cr ? ' · ' + x.cr : '')}));
  view.innerHTML = `<div class="pg"><a class="k" href="#entertainment/${FSLUG[kind]}">← ${FK[kind]}</a><h2>${esc(x.t)}</h2>${fby(x)}<span class="by"> · ${GAL.length} ${GAL.length == 1 ? 'photo' : 'photos'}</span>${x.c ? `<p class="lede">${esc(x.c)}</p>` : ''}</div><div class="gal${GAL.length == 1 ? ' one' : ''}">${GAL.map((g, i) => `<img loading="lazy" src="${esc(g.src)}" alt="${esc(x.t)}" data-gi="${i}">`).join('')}</div>`;
}
function fun(parts) {
  const kind = FKIND[parts[1]];
  if (!kind) return funHome();
  return parts[2] ? funPost(kind, parts[2]) : funCat(kind);
}
function funTeaser() {
  if (!FUN.length) return '';
  const tile = k => { const x = fsort(k)[0]; if (!x) return ''; return `<a class="ftile" href="#entertainment/${FSLUG[k]}">${k == 'video' ? '<div class="pl"><span>▶</span></div>' : fcover(x)}<div><span class="k">${FK[k]}</span><b>${esc(x.t)}</b></div></a>`; };
  return `<section class="blk"><h3><span>Entertainment</span><a href="#entertainment">See all →</a></h3><div class="tiles3">${tile('cartoon')}${tile('photo')}${tile('video')}</div></section>`;
}
function lbShow(i) { LBI = (i + GAL.length) % GAL.length; const g = GAL[LBI]; $('#lb img').src = g.src; $('#lb figcaption').textContent = g.cap + (GAL.length > 1 ? `  (${LBI + 1} of ${GAL.length})` : ''); }
function lightbox(i) {
  let o = $('#lb');
  if (!o) {
    o = document.createElement('div'); o.id = 'lb';
    o.innerHTML = '<button class="x" aria-label="Close">✕</button><button class="pv" aria-label="Previous photo">‹</button><button class="nx" aria-label="Next photo">›</button><figure><img alt=""><figcaption></figcaption></figure>';
    document.body.appendChild(o);
    o.onclick = e => { if (e.target.classList.contains('pv')) lbShow(LBI - 1); else if (e.target.classList.contains('nx')) lbShow(LBI + 1); else if (e.target.tagName != 'IMG') o.hidden = true; };
  }
  o.classList.toggle('single', GAL.length < 2); lbShow(i); o.hidden = false;
}
document.addEventListener('click', e => { const i = e.target.closest('[data-gi]'); if (i) lightbox(+i.dataset.gi); });
function list(h, l) { view.innerHTML = `<div class="pg"><h2>${h}</h2><span class="by">${l.length} ${l.length == 1 ? 'story' : 'stories'}</span></div><section class="blk"><div class="grid3">${l.length ? l.map(card).join('') : '<p>No stories found.</p>'}</div></section>`; }
function route() {
  clearInterval(T); $('#rp').style.width = '0';
  const h = location.hash.slice(1), p = h.split('/');
  if (h == 'coverage' || h == 'newsletter' || h == 'announcements') { if (!view.innerHTML.trim() || $('.sk')) home(); return; }
  if (p[0] == 's') story(p[1]);
  else if (p[0] == 'c' && C[p[1]]) list(C[p[1]][0], all().filter(a => a.cat == p[1]));
  else if (p[0] == 'q') { const q = decodeURIComponent(p.slice(1).join('/')).toLowerCase(); list('Results for “' + esc(q) + '”', all().filter(a => (a.t + a.d + a.b + (a.g || []).join(' ')).toLowerCase().includes(q))); }
  else if (p[0] == 'entertainment') fun(p);
  else if (h == 'saved') { const s = LS('tmf_saved', []); list('Saved stories', all().filter(a => s.includes(String(a.id)))); }
  else home();
  window.scrollTo(0, 0);
  $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') == '#' + (p[0] == 'c' ? h : p[0] == 'entertainment' ? 'entertainment' : h == 'saved' ? 'saved' : p[0] == '' ? '' : '~')));
}

/* ---------- page setup ---------- */
$('#nav').innerHTML = '<a href="#">Home</a>' + Object.keys(C).map(k => `<a href="#c/${k}">${C[k][0]}</a>`).join('') + '<a href="#entertainment">Entertainment</a><a href="#saved">Saved</a><a href="#announcements">Announcements</a><a href="#coverage">Coverage</a><a href="#newsletter">Newsletter</a>';
$('#today').textContent = new Date().toLocaleDateString('en-PH', {weekday:'long', month:'long', day:'numeric'});
$('#sf').onsubmit = e => { e.preventDefault(); const q = $('#q').value.trim(); if (q) location.hash = 'q/' + encodeURIComponent(q); };
const D = document.documentElement; D.dataset.theme = LS('tmf_t', 0) || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light');
$('#th').onclick = () => { D.dataset.theme = D.dataset.theme == 'dark' ? 'light' : 'dark'; SV('tmf_t', D.dataset.theme); };
document.addEventListener('keydown', e => { if ($('#lb') && !$('#lb').hidden) { if (e.key == 'Escape') $('#lb').hidden = true; else if (e.key == 'ArrowLeft') lbShow(LBI - 1); else if (e.key == 'ArrowRight') lbShow(LBI + 1); return; } if (e.key == '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); } });
addEventListener('scroll', () => {
  const y = scrollY, st = $('.story'); $('#top').hidden = y < 700;
  $('#rp').style.width = st ? Math.min(100, Math.max(0, (y - st.offsetTop + 200) / (st.offsetHeight - innerHeight + 300) * 100)) + '%' : '0';
}, {passive:true});
$('#top').onclick = () => scrollTo({top:0, behavior:'smooth'});

const f = $('#cf'), ok = $('#ok');
f.onsubmit = async e => {
  e.preventDefault(); ok.className = 'ok show';
  const bad = $$('[required]', f).filter(x => !x.value.trim());
  if (bad.length) { ok.classList.add('bad'); ok.textContent = 'Please complete all required fields.'; bad[0].focus(); return; }
  const d = Object.fromEntries(new FormData(f));
  try {
    let ref;
    if (demo) { ref = 'TMF-' + Date.now().toString(36).toUpperCase(); const r = LS('tmf_r', []); r.push({ref, ...d}); SV('tmf_r', r); }
    else ref = (await api('request', d)).ref;
    ok.classList.remove('bad'); ok.textContent = `Request received. Your reference number is ${ref}. The Modern Fisher will contact you to confirm coverage.`; f.reset();
  } catch (x) { ok.classList.add('bad'); ok.textContent = x.message; }
};

(async () => {
  view.innerHTML = '<div class="sk" style="height:380px;margin:16px 0"></div><div class="sk" style="height:160px"></div>';
  await load(); applySettings();
  renderCampus();
  $('#tk').innerHTML = (s => s + s)(all().slice(0, 6).map(a => esc(a.t)).join(' &nbsp;◆&nbsp; ') + ' &nbsp;◆&nbsp; ');
  $('#nl').innerHTML = NL.length ? NL.map(n => `<a href="${esc(n.f)}" target="_blank" rel="noopener"><span class="pdf">PDF</span><div><b>${esc(n.t)}</b><span>${esc(n.note || 'Soft copy')} · open / download</span></div></a>`).join('') : '<p class="by">No issues uploaded yet.</p>';
  addEventListener('hashchange', route); route();
  loadWx().then(showWx);
})();
})();