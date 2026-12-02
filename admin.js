(() => {
'use strict';
const API = 'api/index.php?r=';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = d => d ? new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-PH', {month:'short', day:'numeric', year:'numeric'}) : '';
const CAT = {news:'News', sports:'Sports', editorial:'Editorial', literary:'Literary', feature:'Feature'};
let CSRF = '', ME = null, cur = 'dash', DATA = {}, F = {q:'', st:'', cat:'', rq:'', cm:'', fn:''};
const D = document.documentElement; try { D.dataset.theme = JSON.parse(localStorage.getItem('tmf_t')) || 'light'; } catch (e) {}

async function api(r, body, form) {
  const o = {credentials:'same-origin', headers:{'X-CSRF':CSRF}};
  if (form) { o.method = 'POST'; o.body = form; } else if (body) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
  let j, raw = '', code = 0; try { const res = await fetch(API + r, o); code = res.status; raw = await res.text(); j = JSON.parse(raw); } catch (e) {
    if (raw) throw new Error('The server answered (HTTP ' + code + ') but not with JSON: ' + raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220)); const live = ['5500','5501','5502'].includes(location.port) || location.protocol == 'file:';
    throw new Error(live ? 'You opened this page with Live Server or as a file, which cannot run PHP. Open it through XAMPP instead, for example http://localhost:8080/the-modern-fisher/admin.html (use the port shown next to Apache in the XAMPP Control Panel).' : 'Cannot reach the API. Check that Apache and MySQL are running, that database/schema.sql was imported, and that api/config.php is correct. Open api/index.php?r=stories in the browser to see the exact error.'); }
  if (!j.ok) throw new Error(j.error || 'Something went wrong.');
  return j.data;
}
let tt; function toast(m, bad) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', 3200); }
const guard = fn => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, true); } };

const TABS = [['dash','Dashboard'], ['st','Stories'], ['an','Announcements'], ['fn','Entertainment'], ['tr','Trivia'], ['lf','Lost and found'], ['ev','Events'], ['rq','Coverage requests'], ['cm','Comments'], ['sc','Scoreboard'], ['nl','Newsletters'], ['se','Site settings'], ['us','Users'], ['ac','Account'], ['bk','Backup']];
function nav(p) {
  $('#tabs').innerHTML = TABS.filter(t => (t[0] != 'us' && t[0] != 'se') || ME.role == 'admin').map(t => {
    const n = t[0] == 'rq' ? p?.pend_req : t[0] == 'cm' ? p?.pend_com : 0;
    return `<button data-t="${t[0]}" class="${t[0] == cur ? 'on' : ''}">${t[1]}${n ? `<i class="bd">${n}</i>` : ''}</button>`;
  }).join('');
}
async function render() {
  let st = null; try { st = await api('a_stats'); } catch (e) {} nav(st);
  const p = $('#pane'); p.innerHTML = '<p class="by">Loading…</p>';
  try { p.innerHTML = await PANES[cur](st); PANES[cur].after?.(); } catch (e) { p.innerHTML = `<div class="card2"><b>Could not load this page.</b><p>${esc(e.message)}</p></div>`; }
}
const PANES = {};

/* ---------- dashboard ---------- */
PANES.dash = async s => {
  const max = Math.max(1, ...s.by_cat.map(c => +c.reads));
  return `<h2>Dashboard</h2><p class="by">Welcome back, ${esc(ME.name)}.</p><div class="tiles"><div class="tile"><b>${s.total}</b>Stories (${s.pub || 0} published, ${s.draft || 0} drafts)</div><div class="tile"><b>${s.reads}</b>Total reads</div><div class="tile"><b>${s.pend_req}</b>Pending requests</div><div class="tile"><b>${s.pend_com}</b>Comments to review</div></div>
  <h3>Reads by section</h3><div class="bars">${s.by_cat.map(c => `<div class="bar2"><span>${CAT[c.cat]}</span><i style="width:${Math.max(3, c.reads / max * 100)}%"></i><b>${c.reads}</b></div>`).join('')}</div>
  <h3>Most read stories</h3><table><tr><th>Story</th><th>Reads</th></tr>${s.top.map(t => `<tr><td>${esc(t.t)}</td><td>${t.v}</td></tr>`).join('')}</table>`;
};

/* ---------- stories ---------- */
PANES.st = async () => {
  DATA.st = await api('a_stories');
  return `<div class="tb"><h2 style="margin:0">Stories</h2><button class="btn" data-a="new">+ New story</button></div><div class="tb"><div class="f"><input id="fq" type="search" placeholder="Search stories" value="${esc(F.q)}"><select id="fs"><option value="">All statuses</option><option value="published">Published</option><option value="draft">Drafts</option></select><select id="fc"><option value="">All sections</option>${Object.keys(CAT).map(k => `<option value="${k}">${CAT[k]}</option>`).join('')}</select></div></div><table><tr><th>Story</th><th>Reads</th><th>Actions</th></tr><tbody id="rows"></tbody></table>`;
};
PANES.st.after = () => { $('#fs').value = F.st; $('#fc').value = F.cat; rows(); };
function rows() {
  const q = F.q.toLowerCase();
  $('#rows').innerHTML = DATA.st.filter(a => (!q || (a.t + a.by + a.d).toLowerCase().includes(q)) && (!F.st || a.st == F.st) && (!F.cat || a.cat == F.cat)).map(a => `<tr><td><b>${esc(a.t)}</b> ${a.st == 'draft' ? '<span class="pill d">Draft</span>' : ''}${a.lead ? ' <span class="pill">Carousel</span>' : ''}<br><span class="by">${CAT[a.cat]} · ${fmt(a.dt)}${a.dt > new Date().toISOString().slice(0, 10) ? ' (scheduled)' : ''} · ${esc(a.by)}</span></td><td>${a.v}</td><td><a class="btn sm ghost" href="index.html#s/${a.id}" target="_blank" rel="noopener">View</a><button class="btn sm" data-a="edit" data-i="${a.id}">Edit</button><button class="btn sm dng" data-a="del" data-i="${a.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">No stories found.</td></tr>';
}
function form(id) {
  const a = DATA.st.find(x => x.id == id) || {cat:'news', dt:new Date().toISOString().slice(0, 10), b:'', g:[], lead:0, st:'published', img:''};
  const dg = $('#dg');
  dg.innerHTML = `<form id="af"><h3>${id ? 'Edit story' : 'New story'}</h3><label>Headline<input name="t" required maxlength="200" value="${esc(a.t)}"></label><div class="row"><label>Section<select name="cat">${Object.keys(CAT).map(k => `<option value="${k}"${k == a.cat ? ' selected' : ''}>${CAT[k]}</option>`).join('')}</select></label><label>Date (future dates are scheduled)<input type="date" name="dt" required value="${a.dt}"></label></div><div class="row"><label>Byline<input name="by" required maxlength="100" value="${esc(a.by || ME.name)}"></label><label>Status<select name="st"><option value="published"${a.st == 'published' ? ' selected' : ''}>Published</option><option value="draft"${a.st == 'draft' ? ' selected' : ''}>Draft (hidden)</option></select></label></div><label>Summary<input name="d" required maxlength="400" value="${esc(a.d)}"></label><label>Story (blank line between paragraphs)<textarea name="b" required style="min-height:170px">${esc((a.b || '').split('|').join('\n\n'))}</textarea></label><label>Tags (comma separated)<input name="g" value="${esc((a.g || []).join(', '))}"></label><label>Cover photo (JPG, PNG, WEBP, GIF up to 6 MB)<input type="file" name="ph" accept="image/*"></label>${a.img ? `<p class="by">Current photo: ${esc(a.img)} <label class="chk"><input type="checkbox" name="rmimg"> remove</label></p>` : ''}<label class="chk"><input type="checkbox" name="lead"${a.lead ? ' checked' : ''}> Show in the top carousel</label><div class="acts"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#af').onsubmit = guard(async e => {
    e.preventDefault(); const d = new FormData(e.target); let img = d.get('rmimg') ? '' : a.img;
    const ph = d.get('ph'); if (ph && ph.size) { const u = new FormData(); u.append('kind', 'photo'); u.append('file', ph); img = (await api('a_upload', null, u)).file; }
    await api('a_story_save', {id:id || 0, cat:d.get('cat'), t:d.get('t'), d:d.get('d'), b:d.get('b'), by:d.get('by'), dt:d.get('dt'), g:d.get('g'), lead:d.get('lead') ? 1 : 0, img, st:d.get('st')});
    dg.close(); toast('Story saved. It is live on the website.'); render();
  });
}

/* ---------- announcements ---------- */
PANES.an = async () => {
  const a = await api('a_ann'), today = new Date().toISOString().slice(0, 10); DATA.an = a;
  const state = x => x.sd > today ? 'Scheduled' : (x.ed && x.ed < today ? 'Expired' : 'Live');
  return `<div class="tb"><h2 style="margin:0">Campus announcements</h2><button class="btn" data-a="annew">+ New announcement</button></div><p class="by" style="margin-top:0">Announcements appear in the “Campus announcements” section of the home page while they are live. Pinned ones show first.</p><table><tr><th>Announcement</th><th>Shows</th><th>Actions</th></tr>${a.map(x => `<tr><td><b>${esc(x.t)}</b> ${+x.pin ? '<span class="pill">Pinned</span>' : ''}<br><span class="by">${esc(x.b.slice(0, 90))}${x.b.length > 90 ? '…' : ''}</span></td><td class="by">${fmt(x.sd)}${x.ed ? ' to ' + fmt(x.ed) : ' (no end date)'}<br><span class="pill ${state(x) == 'Live' ? 'g' : state(x) == 'Expired' ? 'd' : ''}">${state(x)}</span></td><td><button class="btn sm" data-a="anedit" data-i="${x.id}">Edit</button><button class="btn sm dng" data-a="andel" data-i="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">No announcements yet.</td></tr>'}</table>`;
};
function annform(id) {
  const x = DATA.an.find(v => v.id == id) || {t:'', b:'', sd:new Date().toISOString().slice(0, 10), ed:'', pin:0}, dg = $('#dg');
  dg.innerHTML = `<form id="anf"><h3>${id ? 'Edit announcement' : 'New announcement'}</h3><label>Title<input name="t" required maxlength="160" value="${esc(x.t)}"></label><label>Message<textarea name="b" required maxlength="3000" style="min-height:130px">${esc(x.b)}</textarea></label><div class="row"><label>Show from<input type="date" name="sd" required value="${x.sd}"></label><label>Hide after (optional)<input type="date" name="ed" value="${x.ed || ''}"></label></div><label class="chk"><input type="checkbox" name="pin"${+x.pin ? ' checked' : ''}> Pin to the top</label><div class="acts"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#anf').onsubmit = guard(async e => { e.preventDefault(); const d = new FormData(e.target); await api('a_ann_save', {id:id || 0, t:d.get('t'), b:d.get('b'), sd:d.get('sd'), ed:d.get('ed'), pin:d.get('pin') ? 1 : 0}); dg.close(); toast('Announcement saved. It is live on the website.'); render(); });
}

/* ---------- entertainment ---------- */
const FK = {cartoon:'Dibuho Sugilanon', photo:'Handumanang Pitik', video:'Video Meme'};
PANES.fn = async () => {
  const a = await api('a_fun'); DATA.fn = a; const s = F.fn || '';
  return `<div class="tb"><h2 style="margin:0">Entertainment</h2><div class="f"><select id="ffn"><option value="">All categories</option>${Object.keys(FK).map(k => `<option value="${k}"${k == s ? ' selected' : ''}>${FK[k]}</option>`).join('')}</select></div></div><div class="ar" style="margin:0 0 14px"><button class="btn" data-a="fnnew" data-k="cartoon">+ New Dibuho Sugilanon</button><button class="btn" data-a="fnnew" data-k="photo">+ New Handumanang Pitik</button><button class="btn" data-a="fnnew" data-k="video">+ New Video Meme</button></div><p class="by" style="margin-top:0">Each post goes into one category. Dibuho Sugilanon and Handumanang Pitik posts can hold many photos. Video Meme posts hold one video. The newest post of each category is shown first, and Handumanang Pitik works as the photo of the week.</p><table><tr><th>Post</th><th>Category</th><th>Actions</th></tr>${a.filter(x => !s || x.k == s).map(x => `<tr><td>${x.k != 'video' && x.imgs[0] ? `<img src="uploads/photos/${esc(x.imgs[0])}" alt="" style="height:38px;width:56px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:8px">` : ''}<b>${esc(x.t)}</b> ${x.st == 'draft' ? '<span class="pill d">Draft</span>' : ''}<br><span class="by">${fmt(x.dt)}${x.cr ? ' · ' + esc(x.cr) : ''}${x.k != 'video' ? ' · ' + x.imgs.length + (x.imgs.length == 1 ? ' photo' : ' photos') : ''}</span></td><td>${x.k == 'video' ? FK.video : `<select data-mvid="${x.id}" aria-label="Move to another category"><option value="cartoon"${x.k == 'cartoon' ? ' selected' : ''}>${FK.cartoon}</option><option value="photo"${x.k == 'photo' ? ' selected' : ''}>${FK.photo}</option></select>`}</td><td><button class="btn sm" data-a="fnedit" data-i="${x.id}">Edit</button><button class="btn sm dng" data-a="fndel" data-i="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">Nothing here yet.</td></tr>'}</table>`;
};
function fnform(id, kind) {
  const x = DATA.fn.find(v => v.id == id) || {k:kind || F.fn || 'cartoon', t:'', c:'', cr:'', f:'', u:'', imgs:[], dt:new Date().toISOString().slice(0, 10), st:'published'}, dg = $('#dg');
  let imgs = [...(x.imgs || [])];
  dg.innerHTML = `<form id="fnf"><h3>${id ? 'Edit post' : 'New post'} · <span id="fhd">${FK[x.k]}</span></h3><div class="row"><label>Category<select name="k" id="fk">${Object.keys(FK).map(k => `<option value="${k}"${k == x.k ? ' selected' : ''}>${FK[k]}</option>`).join('')}</select></label><label>Date<input type="date" name="dt" required value="${x.dt}"></label></div><label>Title<input name="t" required maxlength="160" value="${esc(x.t)}"></label><label>Caption (optional)<textarea name="c" maxlength="1000" style="min-height:80px">${esc(x.c)}</textarea></label><div class="row"><label><span id="crl">Credit</span><input name="cr" maxlength="100" placeholder="Name of the artist, photographer, or creator" value="${esc(x.cr)}"></label><label>Status<select name="st"><option value="published"${x.st == 'published' ? ' selected' : ''}>Published</option><option value="draft"${x.st == 'draft' ? ' selected' : ''}>Draft (hidden)</option></select></label></div>
  <div id="fimgb"><label>Photos (you can choose many at once; JPG, PNG, WEBP or GIF, up to 6 MB each)<input type="file" id="fim" accept="image/*" multiple></label><div id="thumbs" class="thumbs"></div><p class="by" style="margin:0">The first photo is the cover. Use the arrows to change the order.</p></div>
  <div id="fvidb"><label>Video file (MP4 or WebM, up to 60 MB)<input type="file" name="vf" accept="video/mp4,video/webm"></label>${x.k == 'video' && x.f ? `<p class="by">Current video file: ${esc(x.f)} (choose a new one to replace it)</p>` : ''}<label>Or paste a YouTube or Facebook video link<input name="u" type="url" placeholder="https://www.youtube.com/watch?v=..." value="${esc(x.u)}"></label></div>
  <div class="acts"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  const draw = () => { $('#thumbs').innerHTML = imgs.map((f, n) => `<div class="tb1"><img src="uploads/photos/${esc(f)}" alt=""><div><button type="button" data-mv="${n}" data-d="-1" aria-label="Move earlier">◀</button><button type="button" data-mv="${n}" data-d="1" aria-label="Move later">▶</button><button type="button" data-rm="${n}" aria-label="Remove">✕</button></div></div>`).join('') || '<p class="by">No photos added yet.</p>'; };
  $('#thumbs').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.rm != null) imgs.splice(+b.dataset.rm, 1); else { const n = +b.dataset.mv, m = n + +b.dataset.d; if (m >= 0 && m < imgs.length) [imgs[n], imgs[m]] = [imgs[m], imgs[n]]; } draw(); };
  $('#fim').onchange = guard(async e => { for (const file of [...e.target.files]) { toast('Uploading ' + file.name + '…'); const up = new FormData(); up.append('kind', 'photo'); up.append('file', file); imgs.push((await api('a_upload', null, up)).file); draw(); } e.target.value = ''; toast('Photos added. Press Save to publish the post.'); });
  const tog = () => { const k = $('#fk').value, v = k == 'video'; $('#fvidb').hidden = !v; $('#fimgb').hidden = v; $('#crl').textContent = k == 'cartoon' ? 'Artist' : k == 'photo' ? 'Photographer' : 'Creator'; };
  $('#fk').onchange = () => { tog(); $('#fhd').textContent = FK[$('#fk').value]; }; tog(); draw();
  $('#fnf').onsubmit = guard(async e => {
    e.preventDefault(); const d = new FormData(e.target), k = d.get('k'); let f = x.k == 'video' ? x.f : '';
    if (k == 'video') { const vf = d.get('vf'); if (vf && vf.size) { const up = new FormData(); up.append('kind', 'video'); up.append('file', vf); f = (await api('a_upload', null, up)).file; } }
    else if (!imgs.length) throw new Error('Add at least one photo.');
    await api('a_fun_save', {id:id || 0, k, t:d.get('t'), c:d.get('c'), cr:d.get('cr'), imgs: k == 'video' ? [] : imgs, f: k == 'video' ? f : '', u: k == 'video' ? (d.get('u') || '') : '', dt:d.get('dt'), st:d.get('st')});
    F.fn = k; dg.close(); toast('Saved in ' + FK[k] + '. It is live on the Entertainment page.'); render();
  });
}

/* ---------- trivia ---------- */
PANES.tr = async () => {
  const a = await api('a_trivia'); DATA.tr = a;
  return `<div class="tb"><h2 style="margin:0">Trivia questions</h2><button class="btn" data-a="trnew">+ New question</button></div><p class="by" style="margin-top:0">Each time a reader plays, they get 10 random published questions. You have ${a.length} saved.</p><table><tr><th>Question</th><th>Correct answer</th><th>Actions</th></tr>${a.map(x => `<tr><td><b>${esc(x.q)}</b> ${x.st == 'draft' ? '<span class="pill d">Draft</span>' : ''}<br><span class="by">${esc(x.tp || 'No topic')}</span></td><td>${esc(x.ans)}. ${esc(x[x.ans.toLowerCase()])}</td><td><button class="btn sm" data-a="tredit" data-i="${x.id}">Edit</button><button class="btn sm dng" data-a="trdel" data-i="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">No questions yet.</td></tr>'}</table>`;
};
function trform(id) {
  const x = DATA.tr.find(v => v.id == id) || {tp:'', q:'', a:'', b:'', c:'', d:'', ans:'A', ex:'', st:'published'}, dg = $('#dg');
  dg.innerHTML = `<form id="trf"><h3>${id ? 'Edit question' : 'New trivia question'}</h3><label>Topic (optional)<input name="tp" maxlength="40" placeholder="Campus, Cebu, Sports…" value="${esc(x.tp)}"></label><label>Question<textarea name="q" required maxlength="300" style="min-height:70px">${esc(x.q)}</textarea></label><div class="row"><label>Option A<input name="a" required maxlength="160" value="${esc(x.a)}"></label><label>Option B<input name="b" required maxlength="160" value="${esc(x.b)}"></label></div><div class="row"><label>Option C (optional)<input name="c" maxlength="160" value="${esc(x.c)}"></label><label>Option D (optional)<input name="d" maxlength="160" value="${esc(x.d)}"></label></div><div class="row"><label>Correct answer<select name="ans">${['A', 'B', 'C', 'D'].map(k => `<option${k == x.ans ? ' selected' : ''}>${k}</option>`).join('')}</select></label><label>Status<select name="st"><option value="published"${x.st == 'published' ? ' selected' : ''}>Published</option><option value="draft"${x.st == 'draft' ? ' selected' : ''}>Draft (hidden)</option></select></label></div><label>Explanation shown after answering (optional)<input name="ex" maxlength="400" value="${esc(x.ex)}"></label><div class="acts"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#trf').onsubmit = guard(async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await api('a_trivia_save', {id:id || 0, ...d}); dg.close(); toast('Question saved.'); render(); });
}

/* ---------- lost and found ---------- */
const LFS = {pending:'Waiting for approval', open:'Showing', claimed:'Claimed'};
PANES.lf = async () => {
  const a = await api('a_lf'); DATA.lf = a; const pend = a.filter(x => x.st == 'pending').length;
  return `<div class="tb"><h2 style="margin:0">Lost and found</h2><button class="btn" data-a="lfnew">+ New item</button></div><p class="by" style="margin-top:0">Reports from readers wait here until you set them to “Showing”. ${pend ? `<b>${pend} waiting for approval.</b>` : ''} The contact details are private and only you can see them.</p><table><tr><th>Item</th><th>Status</th><th>Actions</th></tr>${a.map(x => `<tr><td><span class="pill ${x.k == 'lost' ? 'r' : 'g'}">${x.k == 'lost' ? 'Lost' : 'Found'}</span> <b>${esc(x.t)}</b><br><span class="by">${esc(x.pl)} · ${fmt(x.dt)}${x.rp ? ' · reported by ' + esc(x.rp) : ''}${x.c ? ' · contact: ' + esc(x.c) : ''}</span></td><td><select data-lfst="${x.id}" aria-label="Status">${Object.keys(LFS).map(k => `<option value="${k}"${k == x.st ? ' selected' : ''}>${LFS[k]}</option>`).join('')}</select></td><td><button class="btn sm" data-a="lfedit" data-i="${x.id}">Edit</button><button class="btn sm dng" data-a="lfdel" data-i="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">No items yet.</td></tr>'}</table>`;
};
function lfform(id) {
  const x = DATA.lf.find(v => v.id == id) || {k:'lost', t:'', d:'', pl:'', dt:new Date().toISOString().slice(0, 10), cl:'Contact The Modern Fisher office', c:'', rp:'', ph:'', st:'open'}, dg = $('#dg');
  dg.innerHTML = `<form id="lff"><h3>${id ? 'Edit item' : 'New lost and found item'}</h3><div class="row"><label>This item was<select name="k"><option value="lost"${x.k == 'lost' ? ' selected' : ''}>Lost</option><option value="found"${x.k == 'found' ? ' selected' : ''}>Found</option></select></label><label>Status<select name="st">${Object.keys(LFS).map(k => `<option value="${k}"${k == x.st ? ' selected' : ''}>${LFS[k]}</option>`).join('')}</select></label></div><label>Item name<input name="t" required maxlength="120" value="${esc(x.t)}"></label><label>Description<textarea name="d" maxlength="500">${esc(x.d)}</textarea></label><div class="row"><label>Where<input name="pl" maxlength="120" value="${esc(x.pl)}"></label><label>Date<input type="date" name="dt" required value="${x.dt}"></label></div><label>Where to claim it (shown to the public)<input name="cl" maxlength="160" value="${esc(x.cl)}"></label><div class="row"><label>Reporter name (private)<input name="rp" maxlength="80" value="${esc(x.rp)}"></label><label>Reporter contact (private)<input name="c" maxlength="120" value="${esc(x.c)}"></label></div><label>Photo (optional)<input type="file" name="ph" accept="image/*"></label>${x.ph ? `<p class="by">Current photo: ${esc(x.ph)} (choose a new one to replace it)</p>` : ''}<div class="acts"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#lff').onsubmit = guard(async e => {
    e.preventDefault(); const d = new FormData(e.target); let ph = x.ph; const f = d.get('ph');
    if (f && f.size) { const up = new FormData(); up.append('kind', 'photo'); up.append('file', f); ph = (await api('a_upload', null, up)).file; }
    await api('a_lf_save', {id:id || 0, k:d.get('k'), st:d.get('st'), t:d.get('t'), d:d.get('d'), pl:d.get('pl'), dt:d.get('dt'), cl:d.get('cl'), rp:d.get('rp'), c:d.get('c'), ph});
    dg.close(); toast('Saved.'); render();
  });
}

/* ---------- event calendar ---------- */
PANES.ev = async () => {
  const a = await api('a_events'); DATA.ev = a;
  return `<div class="tb"><h2 style="margin:0">Event calendar</h2><button class="btn" data-a="evnew">+ New event</button></div><p class="by" style="margin-top:0">Events appear on the home page and in the calendar. You can also add an approved coverage request to the calendar from the Requests page.</p><table><tr><th>Event</th><th>When</th><th>Actions</th></tr>${a.map(x => `<tr><td><b>${esc(x.t)}</b> ${x.st == 'draft' ? '<span class="pill d">Draft</span>' : ''}<br><span class="by">${esc(x.v)}</span></td><td class="by">${fmt(x.dt)}${x.ed ? ' to ' + fmt(x.ed) : ''}${x.w ? '<br>' + esc(x.w) : ''}</td><td><button class="btn sm" data-a="evedit" data-i="${x.id}">Edit</button><button class="btn sm dng" data-a="evdel" data-i="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">No events yet.</td></tr>'}</table>`;
};
function evform(id) {
  const x = DATA.ev.find(v => v.id == id) || {t:'', dt:new Date().toISOString().slice(0, 10), ed:'', w:'', v:'', d:'', st:'published'}, dg = $('#dg');
  dg.innerHTML = `<form id="evf"><h3>${id ? 'Edit event' : 'New event'}</h3><label>Event name<input name="t" required maxlength="160" value="${esc(x.t)}"></label><div class="row"><label>Date<input type="date" name="dt" required value="${x.dt}"></label><label>Last day (optional, for events that run many days)<input type="date" name="ed" value="${x.ed || ''}"></label></div><div class="row"><label>Time (optional)<input name="w" maxlength="60" placeholder="8:00 AM" value="${esc(x.w)}"></label><label>Venue (optional)<input name="v" maxlength="120" value="${esc(x.v)}"></label></div><label>Details (optional)<textarea name="d" maxlength="500">${esc(x.d)}</textarea></label><label>Status<select name="st"><option value="published"${x.st == 'published' ? ' selected' : ''}>Published</option><option value="draft"${x.st == 'draft' ? ' selected' : ''}>Draft (hidden)</option></select></label><div class="acts"><button class="btn" type="submit">Save</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#evf').onsubmit = guard(async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await api('a_event_save', {id:id || 0, ...d}); dg.close(); toast('Event saved.'); render(); });
}

/* ---------- coverage requests ---------- */
PANES.rq = async () => {
  const r = await api('a_requests'); DATA.rq = r; const s = F.rq;
  return `<div class="tb"><h2 style="margin:0">Coverage requests</h2><select id="frq"><option value="">All statuses</option>${['Pending','Approved','Declined','Done'].map(x => `<option${x == s ? ' selected' : ''}>${x}</option>`).join('')}</select></div>` + (r.filter(q => !s || q.st == s).map(q => `<div class="card2 item"><b style="font-size:1.1rem">${esc(q.e)}</b> <span class="pill ${q.st == 'Approved' || q.st == 'Done' ? 'g' : q.st == 'Declined' ? 'r' : ''}">${q.st}</span><br><span class="by">Ref ${esc(q.ref)} · received ${fmt(q.created_at)}</span><dl><dt>From</dt><dd>${esc(q.n)} (${esc(q.r)})</dd><dt>Contact</dt><dd>${esc(q.c)}</dd><dt>Organization</dt><dd>${esc(q.o)}</dd><dt>Event date</dt><dd>${fmt(q.d)}</dd><dt>Time and venue</dt><dd>${esc(q.v)}</dd><dt>Coverage</dt><dd>${esc(q.t)}</dd><dt>Notes</dt><dd>${esc(q.m)}</dd></dl><label>Reply<textarea data-rt="${q.id}">${esc(q.re)}</textarea></label><div class="ar"><select data-rs="${q.id}">${['Pending','Approved','Declined','Done'].map(x => `<option${x == q.st ? ' selected' : ''}>${x}</option>`).join('')}</select><button class="btn sm" data-a="rsave" data-i="${q.id}">Save reply and status</button>${/@/.test(q.c) ? `<a class="btn sm ghost" id="em${q.id}" href="mailto:${esc(q.c)}?subject=${encodeURIComponent('Re: Coverage request ' + q.ref + ' – ' + q.e)}&body=${encodeURIComponent(q.re || '')}">Email reply</a>` : ''}<button class="btn sm ghost" data-a="rcal" data-i="${q.id}">Add to calendar</button><button class="btn sm dng" data-a="rdel" data-i="${q.id}">Delete</button></div></div>`).join('') || '<p>No coverage requests found.</p>');
};

/* ---------- comments ---------- */
PANES.cm = async () => {
  const c = await api('a_comments'), s = F.cm;
  return `<div class="tb"><h2 style="margin:0">Comments</h2><select id="fcm"><option value="">All comments</option><option value="pending"${s == 'pending' ? ' selected' : ''}>Needs review</option><option value="approved"${s == 'approved' ? ' selected' : ''}>Published</option></select></div>` + (c.filter(m => !s || m.st == s).map(m => `<div class="card2 item"><span class="pill ${m.st == 'approved' ? 'g' : ''}">${m.st == 'approved' ? 'Published' : 'Needs review'}</span> <span class="by">on “${esc(m.story)}” · ${fmt(m.dt)}</span><h4 style="margin:8px 0 2px">${esc(m.n)}</h4><p style="margin:0">${esc(m.t)}</p><label>Public reply<textarea data-ct="${m.id}">${esc(m.re)}</textarea></label><div class="ar"><button class="btn sm" data-a="cok" data-i="${m.id}" data-s="${m.st}">${m.st == 'approved' ? 'Hide' : 'Approve and publish'}</button><button class="btn sm ghost" data-a="csave" data-i="${m.id}" data-s="${m.st}">Save reply</button><button class="btn sm dng" data-a="cdel" data-i="${m.id}">Delete</button></div></div>`).join('') || '<p>No comments found.</p>');
};

/* ---------- scoreboard ---------- */
PANES.sc = async () => {
  const s = await api('scores');
  return `<h2>Scoreboard</h2><p class="by">These games appear in the scoreboard strip on the home page.</p><div id="srows">${s.map(srow).join('')}</div><div class="ar"><button class="btn ghost" data-a="sadd">+ Add game</button><button class="btn" data-a="ssave">Save scoreboard</button></div>`;
};
const srow = x => `<div class="card2 item"><div class="row"><label>Team A<input data-f="a" value="${esc(x?.a)}"></label><label>Score A<input data-f="sa" value="${esc(x?.sa)}"></label></div><div class="row"><label>Team B<input data-f="b" value="${esc(x?.b)}"></label><label>Score B<input data-f="sb" value="${esc(x?.sb)}"></label></div><label>Label (for example Basketball · Final)<input data-f="l" value="${esc(x?.l)}"></label><div class="ar"><button class="btn sm dng" data-a="srem">Remove</button></div></div>`;

/* ---------- newsletters ---------- */
PANES.nl = async () => {
  const n = await api('newsletters'); DATA.nl = n;
  return `<div class="tb"><h2 style="margin:0">Newsletter archive</h2><button class="btn" data-a="nnew">+ Upload newsletter</button></div><table><tr><th>Issue</th><th>File</th><th>Actions</th></tr>${n.map(x => `<tr><td><b>${esc(x.t)}</b><br><span class="by">${esc(x.note)}</span></td><td><a href="${esc(x.f)}" target="_blank" rel="noopener">Open PDF</a></td><td><button class="btn sm dng" data-a="ndel" data-i="${x.id}">Delete</button></td></tr>`).join('') || '<tr><td colspan="3">No newsletters yet.</td></tr>'}</table>`;
};
function nform() {
  const dg = $('#dg');
  dg.innerHTML = `<form id="nf"><h3>Upload newsletter</h3><label>Title<input name="t" required maxlength="120" placeholder="1st Semester, AY 2026–2027"></label><label>Note<input name="note" maxlength="120" placeholder="Latest issue"></label><label>PDF file (up to 25 MB)<input type="file" name="f" accept="application/pdf" required></label><div class="acts"><button class="btn" type="submit">Upload and publish</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#nf').onsubmit = guard(async e => {
    e.preventDefault(); const d = new FormData(e.target), u = new FormData(); u.append('kind', 'pdf'); u.append('file', d.get('f'));
    const up = await api('a_upload', null, u); await api('a_nl_save', {t:d.get('t'), note:d.get('note'), f:up.path}); dg.close(); toast('Newsletter published.'); render();
  });
}

/* ---------- site settings ---------- */
const mhRow = r => `<div class="r3"><label>Position<input data-m="role" maxlength="60" value="${esc(r?.role)}"></label><label>Name<input data-m="name" maxlength="80" value="${esc(r?.name)}"></label><button type="button" class="btn sm dng" data-a="mh_rem">Remove</button></div>`;
const ctRow = t => `<div class="r3 r2"><label>Option<input data-c maxlength="60" value="${esc(t)}"></label><button type="button" class="btn sm dng" data-a="ct_rem">Remove</button></div>`;
PANES.se = async () => {
  const s = await api('settings'), c = s.contact || {}, w = s.weather || {};
  return `<h2>Site settings</h2><p class="by">These details appear on the public website. Changes show right after you save.</p>
  <div class="card2"><h3 style="margin-top:0">Header and footer</h3><label>Header tagline (under the site name)<input id="se-tag" maxlength="160" value="${esc(s.tagline)}"></label><label style="margin-top:10px">Footer about text<textarea id="se-about" maxlength="600">${esc(s.about)}</textarea></label></div>
  <div class="card2"><h3 style="margin-top:0">Masthead</h3><div id="se-mh">${(s.masthead || []).map(mhRow).join('')}</div><div class="ar"><button type="button" class="btn sm ghost" data-a="mh_add">+ Add position</button></div></div>
  <div class="card2"><h3 style="margin-top:0">Contact</h3><label>Office or address<input id="se-office" maxlength="160" value="${esc(c.office)}"></label><div class="row"><label>Email<input id="se-email" type="email" value="${esc(c.email)}"></label><label>Phone<input id="se-phone" maxlength="40" value="${esc(c.phone)}"></label></div></div>
  <div class="card2"><h3 style="margin-top:0">Facebook page</h3><label>Page link (used by every Facebook button on the site)<input id="se-fb" type="url" placeholder="https://www.facebook.com/yourpage" value="${esc(s.facebook)}"></label></div>
  <div class="card2"><h3 style="margin-top:0">Event coverage options</h3><p class="by" style="margin-top:0">These are the choices in the “Coverage needed” list of the request form.</p><div id="se-ct">${(s.coverage_types || []).map(ctRow).join('')}</div><div class="ar"><button type="button" class="btn sm ghost" data-a="ct_add">+ Add option</button></div></div>
  <div class="card2"><h3 style="margin-top:0">Weather place</h3><div class="row3"><label>Place name<input id="se-wn" maxlength="60" value="${esc(w.name)}"></label><label>Latitude<input id="se-lat" type="number" step="any" value="${esc(w.lat)}"></label><label>Longitude<input id="se-lon" type="number" step="any" value="${esc(w.lon)}"></label></div></div>
  <div class="ar"><button class="btn" data-a="se_save">Save settings</button></div>`;
};

/* ---------- users and account ---------- */
PANES.us = async () => {
  const u = await api('a_users');
  return `<div class="tb"><h2 style="margin:0">Users</h2><button class="btn" data-a="unew">+ Add user</button></div><table><tr><th>Name</th><th>Username</th><th>Role</th><th></th></tr>${u.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.username)}</td><td>${x.role}</td><td>${x.id == ME.id ? '<span class="by">You</span>' : `<button class="btn sm dng" data-a="udel" data-i="${x.id}">Delete</button>`}</td></tr>`).join('')}</table>`;
};
function uform() {
  const dg = $('#dg');
  dg.innerHTML = `<form id="uf"><h3>Add user</h3><label>Full name<input name="name" required></label><div class="row"><label>Username<input name="u" required></label><label>Role<select name="role"><option value="editor">Editor</option><option value="admin">Admin</option></select></label></div><label>Password (at least 8 characters)<input type="password" name="p" required minlength="8"></label><div class="acts"><button class="btn" type="submit">Create user</button><button class="btn ghost" type="button" id="xc">Cancel</button></div></form>`;
  dg.showModal(); $('#xc').onclick = () => dg.close();
  $('#uf').onsubmit = guard(async e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await api('a_user_add', d); dg.close(); toast('User created.'); render(); });
}
PANES.ac = async () => `<h2>Account</h2><p class="by">Signed in as ${esc(ME.username)} (${ME.role}).</p><form id="pf" class="card2" style="max-width:420px"><h3 style="margin:0">Change password</h3><label>Current password<input type="password" name="cur" required autocomplete="current-password"></label><label>New password (at least 8 characters)<input type="password" name="new" required minlength="8" autocomplete="new-password"></label><button class="btn" type="submit">Change password</button></form>`;
PANES.ac.after = () => { $('#pf').onsubmit = guard(async e => { e.preventDefault(); await api('a_password', Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Password changed.'); }); };
PANES.bk = async () => `<h2>Backup</h2><p>All content lives in your MySQL database. Download a JSON copy of the stories, comments, requests, scoreboard and newsletters at any time. You can also back up from phpMyAdmin using the Export tab.</p><div class="ar"><button class="btn" data-a="exp">Download backup (JSON)</button></div>`;

/* ---------- actions ---------- */
$('#pane').addEventListener('click', guard(async e => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, i = b.dataset.i;
  const ta = k => $(`[data-${k}="${i}"]`);
  if (a == 'new') form(); else if (a == 'edit') form(i);
  else if (a == 'del') { if (confirm('Delete this story and its comments permanently?')) { await api('a_story_del', {id:i}); toast('Story deleted.'); render(); } }
  else if (a == 'rsave') { await api('a_request_save', {id:i, st:ta('rs').value, re:ta('rt').value}); toast('Request updated.'); render(); }
  else if (a == 'rdel') { if (confirm('Delete this request?')) { await api('a_request_del', {id:i}); render(); } }
  else if (a == 'cok') { await api('a_comment_save', {id:i, st:b.dataset.s == 'approved' ? 'pending' : 'approved', re:ta('ct').value}); toast('Comment updated.'); render(); }
  else if (a == 'csave') { await api('a_comment_save', {id:i, st:b.dataset.s, re:ta('ct').value}); toast('Reply saved.'); render(); }
  else if (a == 'cdel') { if (confirm('Delete this comment?')) { await api('a_comment_del', {id:i}); render(); } }
  else if (a == 'sadd') $('#srows').insertAdjacentHTML('beforeend', srow());
  else if (a == 'srem') b.closest('.item').remove();
  else if (a == 'ssave') { const rows = [...document.querySelectorAll('#srows .item')].map(r => Object.fromEntries([...r.querySelectorAll('[data-f]')].map(x => [x.dataset.f, x.value]))); await api('a_scores_save', {rows}); toast('Scoreboard saved.'); }
  else if (a == 'nnew') nform();
  else if (a == 'ndel') { if (confirm('Remove this newsletter from the archive?')) { await api('a_nl_del', {id:i}); render(); } }
  else if (a == 'unew') uform();
  else if (a == 'udel') { if (confirm('Delete this user?')) { await api('a_user_del', {id:i}); render(); } }
  else if (a == 'trnew') trform(); else if (a == 'tredit') trform(i);
  else if (a == 'trdel') { if (confirm('Delete this question?')) { await api('a_trivia_del', {id:i}); toast('Question deleted.'); render(); } }
  else if (a == 'lfnew') lfform(); else if (a == 'lfedit') lfform(i);
  else if (a == 'lfdel') { if (confirm('Delete this item?')) { await api('a_lf_del', {id:i}); toast('Item deleted.'); render(); } }
  else if (a == 'evnew') evform(); else if (a == 'evedit') evform(i);
  else if (a == 'evdel') { if (confirm('Delete this event?')) { await api('a_event_del', {id:i}); toast('Event deleted.'); render(); } }
  else if (a == 'rcal') { const q = DATA.rq.find(v => v.id == i); await api('a_event_save', {id:0, t:q.e, dt:q.d, ed:'', w:'', v:q.v, d:'', st:'published'}); toast('Added to the event calendar.'); }
  else if (a == 'fnnew') fnform(0, b.dataset.k); else if (a == 'fnedit') fnform(i);
  else if (a == 'fndel') { if (confirm('Delete this post?')) { await api('a_fun_del', {id:i}); toast('Post deleted.'); render(); } }
  else if (a == 'annew') annform(); else if (a == 'anedit') annform(i);
  else if (a == 'andel') { if (confirm('Delete this announcement?')) { await api('a_ann_del', {id:i}); toast('Announcement deleted.'); render(); } }
  else if (a == 'mh_add') $('#se-mh').insertAdjacentHTML('beforeend', mhRow());
  else if (a == 'mh_rem' || a == 'ct_rem') b.closest('.r3').remove();
  else if (a == 'ct_add') $('#se-ct').insertAdjacentHTML('beforeend', ctRow(''));
  else if (a == 'se_save') {
    const g = id => $(id).value;
    await api('a_settings_save', {tagline:g('#se-tag'), about:g('#se-about'), facebook:g('#se-fb'), contact:{office:g('#se-office'), email:g('#se-email'), phone:g('#se-phone')},
      masthead:[...document.querySelectorAll('#se-mh .r3')].map(r => ({role:$('[data-m=role]', r).value, name:$('[data-m=name]', r).value})),
      coverage_types:[...document.querySelectorAll('#se-ct [data-c]')].map(x => x.value),
      weather:{name:g('#se-wn'), lat:parseFloat(g('#se-lat')), lon:parseFloat(g('#se-lon'))}});
    toast('Settings saved. The website now shows the changes.');
  }
  else if (a == 'exp') { const d = await api('a_export'), l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], {type:'application/json'})); l.download = 'modern-fisher-backup-' + new Date().toISOString().slice(0, 10) + '.json'; l.click(); }
}));
$('#pane').addEventListener('input', e => { if (e.target.id == 'fq') { F.q = e.target.value; rows(); } });
$('#pane').addEventListener('change', guard(async e => {
  if (e.target.dataset.lfst) { await api('a_lf_status', {id:e.target.dataset.lfst, st:e.target.value}); toast('Status updated.'); render(); return; }
  if (e.target.dataset.mvid) { await api('a_fun_move', {id:e.target.dataset.mvid, k:e.target.value}); toast('Moved to ' + FK[e.target.value] + '.'); render(); return; }
  return chg(e);
}));
function chg(e) { const m = {fs:'st', fc:'cat', frq:'rq', fcm:'cm', ffn:'fn'}[e.target.id]; if (!m) return; F[m] = e.target.value; if (m == 'st' || m == 'cat') rows(); else render(); }
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { cur = b.dataset.t; render(); } });

/* ---------- sign-in ---------- */
function enter(d) { CSRF = d.csrf; ME = d.user; $('#gate').hidden = true; $('#app').hidden = false; $('#who').textContent = ME.name + ' · ' + ME.role; render(); }
$('#lg').onsubmit = async e => {
  e.preventDefault(); $('#le').textContent = '';
  try { enter(await api('login', {u:$('#un').value.trim(), p:$('#pw').value})); } catch (x) { $('#le').textContent = x.message; }
};
$('#out').onclick = async () => { try { await api('logout', {}); } catch (e) {} location.reload(); };
(async () => { try { const d = await api('me'); if (d) enter(d); } catch (e) { $('#le').textContent = e.message; } })();
})();