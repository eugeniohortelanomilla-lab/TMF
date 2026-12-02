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
let ST = [], SC = [], NL = [], AN = [], FUN = [], EV = [], LF = [], SET = SET0, demo = false, T, WX = null;
const view = $('#view');

/* ---------- data layer: MySQL through api/index.php, with a demo fallback ---------- */
async function api(r, body) {
  const o = body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {};
  const res = await fetch(API + r, o), j = await res.json();
  if (!j.ok) throw new Error(j.error || 'Request failed');
  return j.data;
}
async function load() {
  try {
    [ST, SC, NL] = await Promise.all([api('stories'), api('scores'), api('newsletters')]);
    try { SET = {...SET0, ...(await api('settings'))}; } catch (e) {}
    try { AN = await api('announcements'); } catch (e) { AN = []; }
    try { FUN = await api('fun'); } catch (e) { FUN = []; }
    try { EV = await api('events'); } catch (e) { EV = []; }
    try { LF = await api('lostfound'); } catch (e) { LF = []; }
  } catch (e) {
    demo = true; $('#demo').hidden = false;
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
  return `<aside><div class="panel"><h3>Most read</h3><ol class="mr">${mr.map(a => `<li><a href="#s/${a.id}">${esc(a.t)}</a></li>`).join('')}</ol></div>${tg.length ? `<div class="panel"><h3>Trending</h3><div class="chips">${tg.map(g => `<a class="chip" href="#q/${encodeURIComponent(g)}">#${esc(g)}</a>`).join('')}</div></div>` : ''}<div class="panel"><h3>Campus trivia</h3><p class="by" style="margin:0 0 10px">Think you know your campus? Take a quick quiz.</p><a class="btn" href="#trivia">Play now</a></div><div id="wxslot">${wxHtml()}</div></aside>`;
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
  view.innerHTML = `<article class="story"><a class="k" href="#c/${a.cat}">${C[a.cat][0]}</a><h1>${esc(a.t)}</h1><p class="lede">${esc(a.d)}</p>${meta(a)} <span class="by">· ${a.v} reads</span><div class="cover">${art(a)}</div><div class="body">${(a.b || '').split(/\||\n\s*\n/).filter(p => p.trim()).map(p => `<p>${esc(p.trim())}</p>`).join('')}</div><div class="share"><a class="btn fb1" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${u}">Share on Facebook</a><button class="btn ghost" id="cp">Copy link</button><button class="btn ghost" id="bm">${sv ? '★ Saved' : '☆ Save for later'}</button><a class="btn ghost" href="#">← Back to home</a></div><section class="cm"><h3>Comments</h3><div id="cl"></div><form id="cmf"><label>Your name<input name="n" required maxlength="60"></label><label>Comment<textarea name="t" required maxlength="800"></textarea></label><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Post comment</button><div class="ok" id="cok" role="status"></div></form></section></article>${rel.length ? `<section class="blk"><h3><span>More in ${C[a.cat][0]}</span></h3><div class="grid3">${rel.map(card).join('')}</div></section>` : ''}`;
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
/* ---------- trivia, lost and found, event calendar ---------- */
const ld = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const DEMOQ = [
  {id:1, tp:'Campus', q:'What is the name of the official student publication of CTU – Daanbantayan Campus?', o:[{k:'A', t:'The Modern Fisher'}, {k:'B', t:'The Daily Wave'}, {k:'C', t:'Campus Voice'}], a:'A', ex:'The Modern Fisher is the official student publication.'},
  {id:2, tp:'Cebu', q:'Daanbantayan is a town in which province?', o:[{k:'A', t:'Bohol'}, {k:'B', t:'Cebu'}, {k:'C', t:'Leyte'}], a:'B', ex:'Daanbantayan is in northern Cebu.'}
];
function lfHome() {
  const l = LF.filter(x => x.st == 'open').slice(0, 4);
  return (l.length ? l.map(x => `<a class="lfr" href="#lost"><span class="lfb ${x.k}">${x.k == 'lost' ? 'Lost' : 'Found'}</span><div><b>${esc(x.t)}</b><small>${esc(x.pl)}${x.pl ? ' · ' : ''}${fmt(x.dt)}</small></div></a>`).join('') : '<p class="by">No items reported right now.</p>') + '<a class="more2" href="#lost">See all and report an item →</a>';
}
function evHome() {
  const t = ld(new Date()), l = EV.filter(e => (e.ed || e.dt) >= t).slice(0, 5);
  return (l.length ? l.map(e => { const d = new Date(e.dt + 'T00:00:00'); return `<a class="evr" href="#events"><div class="ad"><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-PH', {month:'short'})}</small></div><div><b>${esc(e.t)}</b><small>${esc(e.w)}${e.w && e.v ? ' · ' : ''}${esc(e.v)}</small></div></a>`; }).join('') : '<p class="by">No upcoming events yet.</p>') + '<a class="more2" href="#events">See the full calendar →</a>';
}
async function trivia() {
  view.innerHTML = '<div class="sk" style="height:300px;margin:26px 0"></div>';
  let qs = []; try { qs = demo ? DEMOQ : await api('trivia'); } catch (e) {}
  if (!qs.length) { view.innerHTML = '<div class="pg"><h2>Campus trivia</h2><span class="by">No trivia questions yet. Check back soon.</span></div>'; return; }
  view.innerHTML = `<div class="pg"><h2>Campus trivia</h2><span class="by">${qs.length} questions. Pick one answer for each, then check your score.</span></div><div id="tres"></div><form id="tq" class="tq">${qs.map((q, i) => `<fieldset class="tn" data-id="${q.id}"><legend>${i + 1}. ${esc(q.q)}${q.tp ? `<em class="tg" style="--c:var(--m)">${esc(q.tp)}</em>` : ''}</legend>${q.o.map(o => `<label class="op"><input type="radio" name="q${q.id}" value="${o.k}"><span><b>${o.k}.</b> ${esc(o.t)}</span></label>`).join('')}<p class="tex" hidden></p></fieldset>`).join('')}<button class="btn" type="submit">Check my answers</button><div class="ok" id="tok" role="status"></div></form>`;
  $('#tq').onsubmit = async e => {
    e.preventDefault(); const ans = {}; qs.forEach(q => { const c = $(`input[name=q${q.id}]:checked`); if (c) ans[q.id] = c.value; });
    const o = $('#tok'); o.className = 'ok show bad';
    if (Object.keys(ans).length < qs.length) { o.textContent = 'Please answer every question first.'; return; }
    let r; try { r = demo ? (() => { const res = qs.map(q => ({id:q.id, ok:ans[q.id] == q.a, answer:q.a, ex:q.ex})); return {score:res.filter(x => x.ok).length, total:res.length, results:res}; })() : await api('trivia_check', {answers:ans}); } catch (x) { o.textContent = x.message; return; }
    o.className = 'ok'; r.results.forEach(x => { const f = $(`.tn[data-id="${x.id}"]`); if (!f) return; f.classList.add(x.ok ? 'good' : 'wrong'); $$('input', f).forEach(i => i.disabled = true); $$('.op', f).forEach(l => { const v = $('input', l).value; if (v == x.answer) l.classList.add('right'); else if ($('input', l).checked) l.classList.add('miss'); }); const p = $('.tex', f); p.hidden = false; p.textContent = (x.ok ? '✔ Correct. ' : '✘ The correct answer is ' + x.answer + '. ') + (x.ex || ''); });
    $('#tq button').remove(); const pct = Math.round(r.score / Math.max(1, r.total) * 100);
    $('#tres').innerHTML = `<div class="panel tscore"><h3>Your score</h3><b>${r.score} / ${r.total}</b><p>${pct >= 80 ? 'Excellent! You really know your campus.' : pct >= 50 ? 'Nice job! Try again to beat your score.' : 'Good try! Read the news and play again.'}</p><button class="btn" id="tagain">Play again</button></div>`;
    $('#tagain').onclick = () => trivia(); scrollTo({top:0, behavior:'smooth'});
  };
}
let lfF = 'all';
function lostPage() {
  const l = LF.filter(x => lfF == 'all' || x.k == lfF);
  view.innerHTML = `<div class="pg"><h2>Lost and found</h2><span class="by">Lost or found something on campus? Report it below. The staff will post it after a quick review.</span></div><div class="ftabs">${['all', 'lost', 'found'].map(k => `<a href="#lost" data-lf="${k}" class="${lfF == k ? 'on' : ''}">${k == 'all' ? 'All items' : k == 'lost' ? 'Lost' : 'Found'}</a>`).join('')}</div><div class="lfg">${l.length ? l.map(x => `<article class="lfc${x.st == 'claimed' ? ' done' : ''}">${x.ph ? `<img loading="lazy" src="${esc(fimg(x.ph))}" alt="">` : ''}<div class="lfi"><span class="lfb ${x.k}">${x.k == 'lost' ? 'Lost' : 'Found'}</span>${x.st == 'claimed' ? '<span class="lfb claimed">Claimed</span>' : ''}<h4>${esc(x.t)}</h4>${x.d ? `<p>${esc(x.d)}</p>` : ''}<small>📍 ${esc(x.pl || 'Not specified')} · ${fmt(x.dt)}</small><small>${esc(x.cl)}</small></div></article>`).join('') : '<p class="by">No items to show.</p>'}</div>
  <section class="blk"><h3><span>Report an item</span></h3><form id="lff" class="card3" novalidate><div class="row"><label>This item was<select name="k"><option value="lost">Lost</option><option value="found">Found</option></select></label><label>Item name<input name="t" required maxlength="120" placeholder="Black umbrella, ID, water bottle…"></label></div><label>Description (color, brand, marks)<textarea name="d" maxlength="500"></textarea></label><div class="row"><label>Where<input name="pl" required maxlength="120" placeholder="Room, building, or area"></label><label>Date<input type="date" name="dt" required></label></div><div class="row"><label>Your name<input name="n" required maxlength="80"></label><label>Your contact (only the staff can see this)<input name="c" required maxlength="120" placeholder="Phone or email"></label></div><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn" type="submit">Send report</button><div class="ok" id="lok" role="status"></div></form></section>`;
  $('#lff').onsubmit = async e => {
    e.preventDefault(); const f = e.target, o = $('#lok'); o.className = 'ok show bad';
    if ($$('[required]', f).some(x => !x.value.trim())) { o.textContent = 'Please complete all required fields.'; return; }
    try { if (!demo) await api('lf_report', Object.fromEntries(new FormData(f))); o.className = 'ok show'; o.textContent = 'Thank you! The staff will review your report before it appears.'; f.reset(); } catch (x) { o.textContent = x.message; }
  };
}
let cal = null;
function eventsPage() {
  if (!cal) { const n = new Date(); cal = {y:n.getFullYear(), m:n.getMonth(), sel:null}; }
  const {y, m} = cal, days = new Date(y, m + 1, 0).getDate(), start = new Date(y, m, 1).getDay(), tod = ld(new Date()), by = {}, inMonth = [];
  EV.forEach(e => { let d = new Date(e.dt + 'T00:00:00'); const end = new Date((e.ed || e.dt) + 'T00:00:00'); let hit = false; for (let i = 0; i < 31 && d <= end; i++, d.setDate(d.getDate() + 1)) if (d.getFullYear() == y && d.getMonth() == m) { (by[d.getDate()] = by[d.getDate()] || []).push(e); hit = true; } if (hit) inMonth.push(e); });
  const list = (cal.sel ? by[cal.sel] || [] : inMonth).slice().sort((a, b) => a.dt < b.dt ? -1 : 1);
  let cells = ''; for (let i = 0; i < start; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) { const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; cells += `<button class="cd${by[d] ? ' has' : ''}${cal.sel == d ? ' sel' : ''}${k == tod ? ' today' : ''}" data-cd="${d}" aria-label="${d}">${d}${by[d] ? `<i>${by[d].length}</i>` : ''}</button>`; }
  view.innerHTML = `<div class="pg"><h2>Event calendar</h2><span class="by">Campus activities and schedules. Click a date to see its events.</span></div><div class="calw"><div class="calh"><button class="btn ghost" data-cal="-1" aria-label="Previous month">‹</button><b>${new Date(y, m, 1).toLocaleDateString('en-PH', {month:'long', year:'numeric'})}</b><button class="btn ghost" data-cal="1" aria-label="Next month">›</button></div><div class="calg"><small>Sun</small><small>Mon</small><small>Tue</small><small>Wed</small><small>Thu</small><small>Fri</small><small>Sat</small>${cells}</div></div><section class="blk"><h3><span>${cal.sel ? 'Events on ' + new Date(y, m, cal.sel).toLocaleDateString('en-PH', {month:'long', day:'numeric'}) : 'Events this month'}</span>${cal.sel ? '<a href="#events" data-cal="all">Show the whole month</a>' : ''}</h3>${list.length ? list.map(e => { const d = new Date(e.dt + 'T00:00:00'); return `<div class="evr big"><div class="ad"><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-PH', {month:'short'})}</small></div><div><b>${esc(e.t)}</b><small>${e.ed && e.ed != e.dt ? fmt(e.dt) + ' to ' + fmt(e.ed) + ' · ' : ''}${esc(e.w)}${e.w && e.v ? ' · ' : ''}${esc(e.v)}</small>${e.d ? `<p>${esc(e.d)}</p>` : ''}</div></div>`; }).join('') : '<p class="by">No events for this period.</p>'}</section>`;
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-lf]'); if (f) { e.preventDefault(); lfF = f.dataset.lf; lostPage(); return; }
  const c = e.target.closest('[data-cal]'); if (c) { e.preventDefault(); if (c.dataset.cal == 'all') cal.sel = null; else { cal.m += +c.dataset.cal; if (cal.m < 0) { cal.m = 11; cal.y--; } if (cal.m > 11) { cal.m = 0; cal.y++; } cal.sel = null; } eventsPage(); return; }
  const d = e.target.closest('[data-cd]'); if (d) { const n = +d.dataset.cd; cal.sel = cal.sel == n ? null : n; eventsPage(); }
});
function list(h, l) { view.innerHTML = `<div class="pg"><h2>${h}</h2><span class="by">${l.length} ${l.length == 1 ? 'story' : 'stories'}</span></div><section class="blk"><div class="grid3">${l.length ? l.map(card).join('') : '<p>No stories found.</p>'}</div></section>`; }
function route() {
  clearInterval(T); $('#rp').style.width = '0';
  const h = location.hash.slice(1), p = h.split('/');
  if (h == 'coverage' || h == 'newsletter' || h == 'announcements') { if (!view.innerHTML.trim() || $('.sk')) home(); return; }
  if (p[0] == 's') story(p[1]);
  else if (p[0] == 'c' && C[p[1]]) list(C[p[1]][0], all().filter(a => a.cat == p[1]));
  else if (p[0] == 'q') { const q = decodeURIComponent(p.slice(1).join('/')).toLowerCase(); list('Results for “' + esc(q) + '”', all().filter(a => (a.t + a.d + a.b + (a.g || []).join(' ')).toLowerCase().includes(q))); }
  else if (p[0] == 'entertainment') fun(p);
  else if (h == 'trivia') trivia();
  else if (h == 'lost') { lfF = 'all'; lostPage(); }
  else if (h == 'events') { cal = null; eventsPage(); }
  else if (h == 'saved') { const s = LS('tmf_saved', []); list('Saved stories', all().filter(a => s.includes(String(a.id)))); }
  else home();
  window.scrollTo(0, 0);
  $$('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') == '#' + (p[0] == 'c' ? h : p[0] == 'entertainment' ? 'entertainment' : (h == 'saved' || h == 'trivia') ? h : p[0] == '' ? '' : '~')));
}

/* ---------- page setup ---------- */
$('#nav').innerHTML = '<a href="#">Home</a>' + Object.keys(C).map(k => `<a href="#c/${k}">${C[k][0]}</a>`).join('') + '<a href="#entertainment">Entertainment</a><a href="#trivia">Trivia</a><a href="#saved">Saved</a><a href="#announcements">Announcements</a><a href="#coverage">Coverage</a><a href="#newsletter">Newsletter</a>';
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
  $('#lf').innerHTML = lfHome(); $('#ev').innerHTML = evHome();
  $('#ann').innerHTML = annHtml(); $('#ann').onclick = e => { const x = e.target.closest('.an'); if (x) x.classList.toggle('open'); };
  $('#tk').innerHTML = (s => s + s)(all().slice(0, 6).map(a => esc(a.t)).join(' &nbsp;◆&nbsp; ') + ' &nbsp;◆&nbsp; ');
  $('#nl').innerHTML = NL.length ? NL.map(n => `<a href="${esc(n.f)}" target="_blank" rel="noopener"><span class="pdf">PDF</span><div><b>${esc(n.t)}</b><span>${esc(n.note || 'Soft copy')} · open / download</span></div></a>`).join('') : '<p class="by">No issues uploaded yet.</p>';
  addEventListener('hashchange', route); route();
  loadWx().then(showWx);
})();
})();