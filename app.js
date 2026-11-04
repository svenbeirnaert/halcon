/* Valkerij Halcón – vogelbeheer
   Eén bestand, geen build nodig. Gegevens lokaal in IndexedDB (sync volgt). */
'use strict';

/* ================= helpers ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = (iso, opt = { day: 'numeric', month: 'short', year: 'numeric' }) => iso ? new Intl.DateTimeFormat('nl-BE', opt).format(parseISO(iso)) : '';
const fmtLong = iso => fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'long' });
const fmtNum = n => new Intl.NumberFormat('nl-BE').format(n);
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
function relDay(iso) {
  const d = daysBetween(iso, todayISO());
  if (d === 0) return 'vandaag';
  if (d === 1) return 'gisteren';
  if (d > 1 && d < 7) return `${d} dagen geleden`;
  return fmtDate(iso, { day: 'numeric', month: 'short' });
}
function ageText(iso) {
  if (!iso) return '';
  const b = parseISO(iso), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + (n.getMonth() - b.getMonth());
  if (n.getDate() < b.getDate()) m--;
  if (m < 0) return '';
  const y = Math.floor(m / 12), r = m % 12;
  if (y === 0) return r <= 0 ? `${Math.max(0, daysBetween(iso, todayISO()))} dagen` : `${r} ${r === 1 ? 'maand' : 'maanden'}`;
  return `${y} jaar` + (r ? ` ${r} m` : '');
}
const SEX = { f: 'Wijfje', m: 'Tarsel (man)', u: 'Onbekend' };

/* ================= icons ================= */
const I = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l5-6 4 3 5-7 4 4"/><path d="M3 21h18"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v8a3 3 0 0 0 6 0V3M9 3v18M17 3c-2 2-2 6 0 8v10"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7 9l5-5 5 5M5 20h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  restore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.6L4 9"/><path d="M4 4v5h5"/></svg>',
};

/* ================= storage (IndexedDB) ================= */
const DB = {
  db: null, birds: [], weights: [],
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('halcon', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore('birds', { keyPath: 'id' });
        d.createObjectStore('weights', { keyPath: 'id' });
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  all(store) {
    return new Promise((res, rej) => {
      const q = this.db.transaction(store).objectStore(store).getAll();
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    });
  },
  put(store, obj) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).put(obj);
      t.oncomplete = () => res(obj); t.onerror = () => rej(t.error);
    });
  },
  del(store, id) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, 'readwrite'); t.objectStore(store).delete(id);
      t.oncomplete = () => res(); t.onerror = () => rej(t.error);
    });
  },
  async load() {
    this.birds = (await this.all('birds')).filter(b => !b.deleted);
    this.weights = (await this.all('weights')).filter(w => !w.deleted);
  },
  bird(id) { return this.birds.find(b => b.id === id); },
  weightsOf(id) {
    return this.weights.filter(w => w.birdId === id)
      .sort((a, b) => a.date === b.date ? (a.createdAt || 0) - (b.createdAt || 0) : a.date < b.date ? -1 : 1);
  },
  async saveBird(b) {
    b.updatedAt = Date.now(); b.dirty = true;
    const i = this.birds.findIndex(x => x.id === b.id);
    i >= 0 ? this.birds[i] = b : this.birds.push(b);
    await this.put('birds', b); Sync.soon();
  },
  async deleteBird(id) {
    const now = Date.now();
    for (const w of this.weights.filter(w => w.birdId === id)) await this.put('weights', { id: w.id, birdId: id, deleted: true, updatedAt: now, dirty: true });
    this.weights = this.weights.filter(w => w.birdId !== id);
    this.birds = this.birds.filter(b => b.id !== id);
    await this.put('birds', { id, deleted: true, updatedAt: now, dirty: true }); Sync.soon();
  },
  async saveWeight(w) {
    w.updatedAt = Date.now(); w.dirty = true;
    const i = this.weights.findIndex(x => x.id === w.id);
    i >= 0 ? this.weights[i] = w : this.weights.push(w);
    await this.put('weights', w); Sync.soon();
  },
  async deleteWeight(id) {
    const w = this.weights.find(x => x.id === id);
    this.weights = this.weights.filter(x => x.id !== id);
    await this.put('weights', { id, birdId: w && w.birdId, deleted: true, updatedAt: Date.now(), dirty: true }); Sync.soon();
  },
};


/* ================= online sync (Supabase) ================= */
const CFG = window.HALCON_CONFIG || {};
const Sync = {
  sb: null, user: null, busy: false, again: false, timer: null,
  status: 'local', lastOk: +localStorage.getItem('halcon.lastSyncOk') || 0, error: '',
  get enabled() { return !!(CFG.supabaseUrl && CFG.supabaseKey && window.supabase); },
  init() {
    if (!this.enabled) return;
    this.sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'halcon-auth' } });
  },
  async session() {
    if (!this.sb) return null;
    const { data } = await this.sb.auth.getSession();
    this.user = data.session ? data.session.user : null;
    return this.user;
  },
  soon() { if (!this.user) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 1200); },
  async run() {
    if (!this.user) return;
    if (this.busy) { this.again = true; return; }
    if (!navigator.onLine) { this.setStatus('offline'); return; }
    this.busy = true; this.setStatus('busy');
    try {
      await this.push();
      const changed = await this.pull();
      this.lastOk = Date.now(); localStorage.setItem('halcon.lastSyncOk', this.lastOk);
      this.error = ''; this.setStatus('ok');
      if (changed && !$('.sheet.show') && !/bewerk|nieuw/.test(location.hash)) render();
    } catch (e) {
      console.warn('sync', e); this.error = e.message || String(e);
      this.setStatus(navigator.onLine ? 'error' : 'offline');
    }
    this.busy = false;
    if (this.again) { this.again = false; this.run(); }
  },
  async push() {
    for (const [store, kind] of [['birds', 'bird'], ['weights', 'weight']]) {
      const dirty = (await DB.all(store)).filter(r => r.dirty);
      for (let i = 0; i < dirty.length; i += (kind === 'bird' ? 5 : 200)) {
        const chunk = dirty.slice(i, i + (kind === 'bird' ? 5 : 200));
        const rows = chunk.map(r => { const { dirty, ...data } = r; return { id: r.id, kind, data, updated_at: r.updatedAt || 0, deleted: !!r.deleted }; });
        const { error } = await this.sb.from('records').upsert(rows);
        if (error) throw error;
        for (const r of chunk) {
          const cur = await new Promise(res => { const q = DB.db.transaction(store).objectStore(store).get(r.id); q.onsuccess = () => res(q.result); });
          if (cur && cur.updatedAt === r.updatedAt) { cur.dirty = false; await DB.put(store, cur); }
        }
      }
    }
  },
  async pull() {
    let since = localStorage.getItem('halcon.pullSince') || '1970-01-01T00:00:00Z', changed = false;
    // small safety margin: re-read the last few seconds (harmless, writes are idempotent)
    const sinceSafe = new Date(new Date(since).getTime() - 5000).toISOString();
    let from = sinceSafe;
    for (;;) {
      const { data, error } = await this.sb.from('records').select('id,kind,data,updated_at,deleted,server_ts')
        .gt('server_ts', from).order('server_ts', { ascending: true }).limit(300);
      if (error) throw error;
      for (const row of data) {
        const store = row.kind === 'bird' ? 'birds' : 'weights';
        const local = await new Promise(res => { const q = DB.db.transaction(store).objectStore(store).get(row.id); q.onsuccess = () => res(q.result); });
        if (local && (local.updatedAt || 0) > row.updated_at) continue; // local is newer, will be pushed
        if (local && (local.updatedAt || 0) === row.updated_at && !local.dirty) continue; // already up to date
        const rec = row.deleted ? { id: row.id, birdId: row.data.birdId, deleted: true, updatedAt: row.updated_at, dirty: false }
          : { ...row.data, updatedAt: row.updated_at, dirty: false, deleted: false };
        await DB.put(store, rec); changed = true;
      }
      if (data.length) { from = data[data.length - 1].server_ts; if (from > since) since = from; }
      if (data.length < 300) break;
    }
    localStorage.setItem('halcon.pullSince', since);
    if (changed) await DB.load();
    return changed;
  },
  setStatus(s) { this.status = s; const el = $('#syncdot'); if (el) el.className = 'syncdot ' + s; },
  label() {
    if (!this.enabled) return 'Gegevens enkel op dit toestel';
    const t = this.lastOk ? new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(this.lastOk) : 'nog nooit';
    return { ok: `Gesynchroniseerd · ${t}`, busy: 'Bezig met synchroniseren…', offline: `Offline – wordt later gesynchroniseerd (laatst: ${t})`, error: `Synchronisatie mislukt (laatst gelukt: ${t})`, local: `Laatst gesynchroniseerd: ${t}` }[this.status];
  },
  async signIn(email, password) {
    const { data, error } = await this.sb.auth.signInWithPassword({ email, password });
    if (error) throw error; this.user = data.user;
  },
  async signOut() {
    await this.push().catch(() => {});
    await this.sb.auth.signOut();
    this.user = null;
    // wipe local copy so nobody else sees the data on this device
    for (const st of ['birds', 'weights']) for (const r of await DB.all(st)) await DB.del(st, r.id);
    localStorage.removeItem('halcon.pullSince'); localStorage.removeItem('halcon.lastSyncOk');
    await DB.load();
  },
};

function viewLogin() {
  app.innerHTML = `<section class="hero-home leather" style="padding-bottom:30px"><img src="icons/logo-light.png" alt="Valkerij Halcón"><div class="stitch"></div></section>
  <main><form class="form" id="lf" autocomplete="on">
    <div class="section-title">Aanmelden</div>
    <div class="group">
      <label class="field"><span>E-mailadres</span><input name="email" type="email" autocomplete="username" autocapitalize="none" required></label>
      <label class="field"><span>Wachtwoord</span><input name="password" type="password" autocomplete="current-password" required></label>
    </div>
    <div class="btn-row"><button class="btn primary leather" type="submit" id="lb">Aanmelden</button></div>
    <p class="hint" style="text-align:center;margin-top:14px">Je hoeft dit maar één keer te doen op elk toestel.</p>
  </form></main>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    const f = e.target, btn = $('#lb'); btn.disabled = true; btn.textContent = 'Even geduld…';
    try {
      await Sync.signIn(f.email.value.trim(), f.password.value);
      btn.textContent = 'Gegevens ophalen…';
      await Sync.run(); go('#/', true); render();
    } catch (err) {
      toast(/Invalid login/i.test(err.message) ? 'E-mail of wachtwoord klopt niet' : 'Aanmelden mislukt – ben je online?');
      btn.disabled = false; btn.textContent = 'Aanmelden';
    }
  };
}

/* ================= ui primitives ================= */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2200);
}
function topbar(title, { back = '#/', right = '' } = {}) {
  return `<header class="topbar leather">
    ${back ? `<a class="iconbtn" href="${back}" aria-label="Terug">${I.back}</a>` : '<span class="spacer"></span>'}
    <h1>${esc(title)}</h1>${right || '<span class="spacer"></span>'}<div class="stitch"></div></header>`;
}
function photoSrc(b) { return b && b.photo ? b.photo : 'icons/placeholder.png'; }

function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop"></div><div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  const bd = $('.backdrop', root), sh = $('.sheet', root);
  requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
  const close = () => { bd.classList.remove('show'); sh.classList.remove('show'); setTimeout(() => root.innerHTML = '', 280); };
  bd.onclick = close;
  onMount && onMount(sh, close);
  return close;
}
function confirmSheet(title, text, okLabel, danger = true) {
  return new Promise(res => {
    let done = false;
    const close = openSheet(`<div class="sh"><h2>${esc(title)}</h2></div>
      <p style="margin:0 4px 6px;color:var(--muted);line-height:1.45">${esc(text)}</p>
      <div class="btn-row"><button class="btn ${danger ? 'danger' : 'primary leather'}" data-ok>${esc(okLabel)}</button>
      <button class="btn secondary" data-no>Annuleren</button></div>`, (sh, c) => {
      $('[data-ok]', sh).onclick = () => { done = true; c(); res(true); };
      $('[data-no]', sh).onclick = () => { c(); res(false); };
    });
    $('.backdrop').addEventListener('click', () => { if (!done) res(false); });
  });
}

/* ================= stats helpers ================= */
function latest(birdId) {
  const ws = DB.weightsOf(birdId);
  return { last: ws[ws.length - 1], prev: ws[ws.length - 2], all: ws };
}
function zoneStatus(b, g) {
  const lo = +b.zoneMin, hi = +b.zoneMax;
  if (!lo || !hi || g == null) return null;
  if (g < lo) return { cls: 'out', label: `${lo - g} g onder zone` };
  if (g > hi) return { cls: 'out', label: `${g - hi} g boven zone` };
  return { cls: 'in', label: 'In vlieggewicht' };
}
function deltaHTML(cur, prev) {
  if (!cur || !prev) return '';
  const d = cur.grams - prev.grams;
  const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'eq';
  return `<span class="delta ${cls}">${d > 0 ? '▲ +' : d < 0 ? '▼ −' : '= '}${Math.abs(d)} g</span>`;
}

/* ================= chart ================= */
function niceStep(range, target = 4) {
  const raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p; return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * p;
}
/** Builds an SVG string for weights; returns {svg, pts}. opts: W,H,zoneMin,zoneMax,font,from,to */
function chartSVG(ws, o = {}) {
  const W = o.W || 360, H = o.H || 220, F = o.font || 11;
  const padL = F * 3.6, padR = 12, padT = 14, padB = F * 2.4;
  const css = o.print
    ? { ink: '#2f2116', muted: '#7d6a58', grid: '#e9dcc6', line: '#6b4226', zone: 'rgba(95,116,68,.18)', zoneLine: '#5f7444', note: '#c27a1f', bg: '#ffffff' }
    : { ink: '#2f2116', muted: '#9a8670', grid: '#efe4d1', line: '#6b4226', zone: 'rgba(95,116,68,.16)', zoneLine: '#7b9158', note: '#c27a1f', bg: 'transparent' };
  if (!ws.length) {
    return { svg: `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-size="${F + 3}" fill="${css.muted}">Nog geen metingen in deze periode</text></svg>`, pts: [] };
  }
  const zl = +o.zoneMin || null, zh = +o.zoneMax || null;
  let ymin = Math.min(...ws.map(w => w.grams)), ymax = Math.max(...ws.map(w => w.grams));
  if (zl && zh) { ymin = Math.min(ymin, zl); ymax = Math.max(ymax, zh); }
  const span = Math.max(ymax - ymin, 10);
  ymin -= span * 0.12; ymax += span * 0.12;
  const step = niceStep(ymax - ymin);
  ymin = Math.floor(ymin / step) * step; ymax = Math.ceil(ymax / step) * step;
  const t0 = parseISO(o.from || ws[0].date).getTime();
  let t1 = parseISO(o.to || ws[ws.length - 1].date).getTime();
  if (t1 <= t0) t1 = t0 + 864e5;
  const X = t => padL + (t - t0) / (t1 - t0) * (W - padL - padR);
  const Y = g => padT + (1 - (g - ymin) / (ymax - ymin)) * (H - padT - padB);
  const font = `font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="${F}"`;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;
  if (o.print) s += `<rect width="${W}" height="${H}" fill="#fff"/>`;
  s += `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a36" stop-opacity=".28"/><stop offset="1" stop-color="#8a5a36" stop-opacity="0"/></linearGradient></defs>`;
  for (let g = ymin; g <= ymax + 1e-6; g += step) {
    s += `<line x1="${padL}" x2="${W - padR}" y1="${Y(g)}" y2="${Y(g)}" stroke="${css.grid}" stroke-width="1"/>`;
    s += `<text x="${padL - 6}" y="${Y(g) + F * 0.35}" text-anchor="end" ${font} fill="${css.muted}">${fmtNum(Math.round(g))}</text>`;
  }
  if (zl && zh) {
    s += `<rect x="${padL}" y="${Y(zh)}" width="${W - padL - padR}" height="${Y(zl) - Y(zh)}" fill="${css.zone}"/>`;
    s += `<line x1="${padL}" x2="${W - padR}" y1="${Y(zh)}" y2="${Y(zh)}" stroke="${css.zoneLine}" stroke-dasharray="4 4" stroke-width="1"/>`;
    s += `<line x1="${padL}" x2="${W - padR}" y1="${Y(zl)}" y2="${Y(zl)}" stroke="${css.zoneLine}" stroke-dasharray="4 4" stroke-width="1"/>`;
  }
  // x labels
  const days = (t1 - t0) / 864e5, nl = Math.min(4, Math.max(2, Math.round(days) + 1));
  for (let i = 0; i < nl; i++) {
    const t = t0 + (t1 - t0) * i / (nl - 1), d = new Date(t);
    const lbl = new Intl.DateTimeFormat('nl-BE', days > 400 ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }).format(d);
    s += `<text x="${X(t)}" y="${H - F * 0.7}" text-anchor="${i === 0 ? 'start' : i === nl - 1 ? 'end' : 'middle'}" ${font} fill="${css.muted}">${lbl}</text>`;
  }
  const pts = ws.map(w => ({ w, x: X(parseISO(w.date).getTime()), y: Y(w.grams) }));
  // spread same-day points slightly
  for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].x - pts[i - 1].x) < 0.5) pts[i].x = pts[i - 1].x + 2;
  if (pts.length > 1) {
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('');
    s += `<path d="${d}L${pts[pts.length - 1].x},${H - padB}L${pts[0].x},${H - padB}Z" fill="url(#ga)"/>`;
    s += `<path d="${d}" fill="none" stroke="${css.line}" stroke-width="${o.print ? 2 : 2.4}" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  const r = pts.length > 60 ? 2 : pts.length > 25 ? 2.8 : 3.8;
  for (const p of pts) {
    if (p.w.note) s += `<circle cx="${p.x}" cy="${p.y}" r="${r + 3}" fill="none" stroke="${css.note}" stroke-width="2"/>`;
    s += `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${p.w.note ? css.note : css.line}" stroke="#fff" stroke-width="1.5"/>`;
  }
  s += `<g id="hl"></g></svg>`;
  return { svg: s, pts, W, H };
}
function svgToPNG(svg, W, H, scale = 3) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/png'));
    };
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/* ================= images ================= */
function readImage(file, max = 1100) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Afbeelding kon niet gelezen worden')); };
    img.src = url;
  });
}
function squareJPEG(src, size = 600) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      const c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, size, size);
      res(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => res(null);
    img.src = src;
  });
}

/* ================= views ================= */
const app = $('#app');
let state = { range: '3m', showArchived: false };

function viewHome() {
  const birds = DB.birds.filter(b => !b.archived).sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  const archivedCount = DB.birds.filter(b => b.archived).length;
  const cards = birds.map(b => {
    const { last, prev } = latest(b.id);
    const z = last && zoneStatus(b, last.grams);
    return `<a class="bird-card" href="#/vogel/${b.id}">
      <div class="ph"><img src="${photoSrc(b)}" alt=""></div>
      <div class="meta">
        <div class="name">${esc(b.name)}</div>
        <div class="species">${esc(b.species || '')}</div>
        ${last ? `<div class="wrow"><span class="w">${fmtNum(last.grams)} <small>g</small></span>${deltaHTML(last, prev)}<span class="when">${relDay(last.date)}</span></div>
        ${z ? `<div style="margin-top:6px"><span class="zone-dot ${z.cls}">${z.label}</span></div>` : ''}`
        : `<div class="wrow"><span class="when">Nog geen metingen</span></div>`}
      </div><span class="chev">${I.chev}</span></a>`;
  }).join('');
  app.innerHTML = `
    <section class="hero-home leather">
      <img src="icons/logo-light.png" alt="Valkerij Halcón">
      <div class="actions">${Sync.user ? `<span id="syncdot" class="syncdot ${Sync.status}"></span>` : ''}<button class="iconbtn" id="menu" aria-label="Menu">${I.more}</button></div>
      <div class="stitch"></div>
    </section>
    <main>
      ${birds.length ? `<div class="section-title">Mijn vogels · ${birds.length}</div><div class="bird-list">${cards}</div>`
      : `<div class="empty"><img src="icons/placeholder.png" style="width:120px;margin:0 auto;border-radius:50%"><h2>Nog geen vogels</h2><p>Tik op <b>Nieuwe vogel</b> om je eerste vogel toe te voegen.</p>${Sync.enabled ? '' : '<button class="btn secondary" id="demo" style="margin-top:14px">Voorbeeldvogels laden</button>'}</div>`}
      ${archivedCount ? `<a href="#/archief" class="btn secondary" style="margin-top:18px">${I.archive} Archief (${archivedCount})</a>` : ''}
    </main>
    <a class="fab leather" href="#/nieuw">${I.plus} Nieuwe vogel</a>`;
  $('#menu').onclick = homeMenu;
  const dm = $('#demo'); if (dm) dm.onclick = async () => { await seedDemo(); render(); };
}

function homeMenu() {
  openSheet(`<div class="sh"><h2>Menu</h2><button data-x>Sluit</button></div>
    <div class="group">
      <a class="menu-item" href="#/archief">${I.archive} Archief</a>
      <button class="menu-item" data-exp>${I.download} Back-up maken</button>
      <label class="menu-item">${I.upload} Back-up terugzetten<input type="file" accept=".json,application/json" hidden data-imp></label>
    </div>
    ${Sync.user ? `<div class="group"><button class="menu-item" data-sync>${I.restore} Nu synchroniseren</button><button class="menu-item" data-out>${I.upload} Afmelden</button></div>` : ''}
    <p class="hint" style="text-align:center">${esc(Sync.label())}${Sync.user ? `<br>${esc(Sync.user.email)}` : ''}<br>Valkerij Halcón · versie 1.0</p>`, (sh, close) => {
    const sy = $('[data-sync]', sh); if (sy) sy.onclick = async () => { close(); await Sync.run(); toast(Sync.status === 'ok' ? 'Gesynchroniseerd' : Sync.label()); };
    const so = $('[data-out]', sh); if (so) so.onclick = async () => { close(); if (await confirmSheet('Afmelden?', 'Je gegevens blijven online bewaard. Op dit toestel worden ze gewist tot je opnieuw aanmeldt.', 'Afmelden', false)) { await Sync.signOut(); render(); } };
    $('[data-x]', sh).onclick = close;
    $$('a', sh).forEach(a => a.addEventListener('click', close));
    $('[data-exp]', sh).onclick = async () => { close(); await exportBackup(); };
    $('[data-imp]', sh).onchange = async e => { close(); await importBackup(e.target.files[0]); };
  });
}

function viewArchive() {
  const birds = DB.birds.filter(b => b.archived).sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  app.innerHTML = topbar('Archief') + `<main>
    ${birds.length ? `<div class="bird-list">${birds.map(b => `<a class="bird-card" href="#/vogel/${b.id}">
      <div class="ph"><img src="${photoSrc(b)}" alt=""></div>
      <div class="meta"><div class="name">${esc(b.name)}</div><div class="species">${esc(b.species || '')}</div>
      <div class="wrow"><span class="when">Gearchiveerd ${b.archivedAt ? fmtDate(b.archivedAt) : ''}${b.archiveReason ? ' · ' + esc(b.archiveReason) : ''}</span></div></div>
      <span class="chev">${I.chev}</span></a>`).join('')}</div>`
      : `<div class="empty"><h2>Archief is leeg</h2><p>Vogels die je archiveert (verkocht, overleden…) komen hier terecht.</p></div>`}
  </main>`;
}

function viewHub(id) {
  const b = DB.bird(id); if (!b) return go('#/');
  const { last, prev, all } = latest(id);
  const z = last && zoneStatus(b, last.grams);
  app.innerHTML = topbar(b.name, { back: b.archived ? '#/archief' : '#/' }) + `<main>
    <div class="hub-photo"><img src="${photoSrc(b)}" alt=""><div class="shade"></div>
      <div class="cap"><h2>${esc(b.name)}</h2><p>${esc(b.species || '')}${b.latin ? ` · <i>${esc(b.latin)}</i>` : ''}</p></div></div>
    ${b.archived ? `<div class="archived-banner" style="margin-top:14px">Deze vogel staat in het archief${b.archiveReason ? ` (${esc(b.archiveReason)})` : ''}.</div>` : ''}
    <div class="hub-stats">
      <div class="stat"><b>${last ? fmtNum(last.grams) + ' g' : '–'}</b><span>${last ? relDay(last.date) : 'gewicht'}</span></div>
      <div class="stat"><b>${b.zoneMin && b.zoneMax ? `${b.zoneMin}–${b.zoneMax}` : '–'}</b><span>vlieggewicht</span></div>
      <div class="stat"><b>${ageText(b.birthDate) || '–'}</b><span>leeftijd</span></div>
    </div>
    <div class="tiles">
      <a class="tile" href="#/vogel/${id}/gegevens"><div class="ic c1">${I.info}</div><div class="tx"><b>Algemene gegevens</b><span>Bekijken en bewerken</span></div>${I.chev}</a>
      <a class="tile" href="#/vogel/${id}/gewicht"><div class="ic c2">${I.scale}</div><div class="tx"><b>Gewichtsregistratie</b><span>${all.length ? `${all.length} metingen${z ? ' · ' + z.label.toLowerCase() : ''}` : 'Eerste meting toevoegen'}</span></div>${I.chev}</a>
      <a class="tile" href="#/vogel/${id}/rapport"><div class="ic c3">${I.pdf}</div><div class="tx"><b>Rapport exporteren</b><span>PDF met grafiek of lijst</span></div>${I.chev}</a>
    </div></main>`;
}

function viewInfo(id) {
  const b = DB.bird(id); if (!b) return go('#/');
  const row = (k, v) => v ? `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>` : '';
  app.innerHTML = topbar('Algemene gegevens', { back: `#/vogel/${id}`, right: `<a class="textbtn" href="#/vogel/${id}/bewerk">Bewerk</a>` }) + `<main>
    <img class="info-photo" src="${photoSrc(b)}" alt="">
    <h2 class="info-name">${esc(b.name)}</h2>
    <p class="info-sub">${esc(b.species || '')}${b.latin ? ` · <i>${esc(b.latin)}</i>` : ''}</p>
    <div class="group"><h3>Vogel</h3>
      ${row('Soort', esc(b.species))}${row('Latijnse naam', b.latin ? `<i>${esc(b.latin)}</i>` : '')}
      ${row('Geslacht', SEX[b.sex] || '')}
      ${row('Geboortedatum', b.birthDate ? fmtDate(b.birthDate, { day: 'numeric', month: 'long', year: 'numeric' }) : '')}
      ${row('Leeftijd', ageText(b.birthDate))}
      ${row('Datum overdracht', b.transferDate ? fmtDate(b.transferDate, { day: 'numeric', month: 'long', year: 'numeric' }) : '')}
      ${row('Vlieggewicht', b.zoneMin && b.zoneMax ? `${b.zoneMin} – ${b.zoneMax} g` : '')}
    </div>
    <div class="group"><h3>Identificatie & herkomst</h3>
      ${row('Ring-/chipnummer', esc(b.ring)) || ''}${row('Herkomst / kweker', esc(b.origin))}${row('CITES / registratie', esc(b.cites))}
      ${!b.ring && !b.origin && !b.cites ? '<div class="row"><span class="k">Nog niets ingevuld</span></div>' : ''}
    </div>
    ${b.notes ? `<div class="group"><h3>Notities</h3><div class="notes">${esc(b.notes)}</div></div>` : ''}
    <div class="btn-row">
      <a class="btn primary leather" href="#/vogel/${id}/bewerk">${I.edit} Gegevens bewerken</a>
      ${b.archived
      ? `<button class="btn secondary" id="unarch">${I.restore} Terugzetten uit archief</button>
           <button class="btn danger" id="del">${I.trash} Definitief verwijderen</button>`
      : `<button class="btn secondary" id="arch">${I.archive} Archiveren</button>`}
    </div></main>`;
  const a = $('#arch'); if (a) a.onclick = () => archiveSheet(b);
  const u = $('#unarch'); if (u) u.onclick = async () => { b.archived = false; delete b.archivedAt; delete b.archiveReason; await DB.saveBird(b); toast('Teruggezet'); render(); };
  const d = $('#del'); if (d) d.onclick = async () => {
    if (await confirmSheet(`${b.name} verwijderen?`, 'Alle gegevens en metingen van deze vogel worden definitief gewist. Dit kan niet ongedaan gemaakt worden.', 'Definitief verwijderen')) {
      await DB.deleteBird(b.id); toast('Verwijderd'); go('#/archief');
    }
  };
}

function archiveSheet(b) {
  let reason = 'Verkocht';
  openSheet(`<div class="sh"><h2>${esc(b.name)} archiveren</h2><button data-x>Annuleer</button></div>
    <p style="margin:0 4px 12px;color:var(--muted);line-height:1.45">De vogel verdwijnt van de startpagina. Alle gegevens en metingen blijven bewaard in het archief.</p>
    <div class="chips" style="padding:0 0 12px">${['Verkocht', 'Overleden', 'Weggegeven', 'Vermist', 'Andere'].map(r => `<button class="chip ${r === reason ? 'on' : ''}" data-r="${r}">${r}</button>`).join('')}</div>
    <button class="btn primary leather" data-ok>${I.archive} Archiveren</button>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
    $$('[data-r]', sh).forEach(c => c.onclick = () => { reason = c.dataset.r; $$('[data-r]', sh).forEach(x => x.classList.toggle('on', x === c)); });
    $('[data-ok]', sh).onclick = async () => {
      b.archived = true; b.archivedAt = todayISO(); b.archiveReason = reason;
      await DB.saveBird(b); close(); toast(`${b.name} gearchiveerd`); go('#/');
    };
  });
}

function viewEdit(id) {
  const isNew = !id;
  const b = isNew ? { id: uid(), name: '', sex: 'u', createdAt: Date.now() } : { ...DB.bird(id) };
  if (!isNew && !b.name) return go('#/');
  const f = (key, label, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input name="${key}" type="${type}" value="${esc(b[key] ?? '')}" ${extra}></label>`;
  app.innerHTML = topbar(isNew ? 'Nieuwe vogel' : 'Bewerken', { back: isNew ? '#/' : `#/vogel/${id}/gegevens`, right: `<button class="textbtn" id="save">Bewaar</button>` }) + `<main><form class="form" id="f" autocomplete="off">
    <div class="photo-pick"><div class="ph" id="ph">${b.photo ? `<img src="${b.photo}">` : I.camera}</div>
      <label>${b.photo ? 'Foto wijzigen' : 'Foto kiezen'}<input type="file" accept="image/*" hidden id="file"></label></div>
    <div class="group"><h3>Vogel</h3>
      ${f('name', 'Naam *', 'text', 'required autocapitalize="words"')}
      ${f('species', 'Soort', 'text', 'list="species-list" placeholder="bv. Woestijnbuizerd"')}
      ${f('latin', 'Latijnse naam', 'text', 'placeholder="bv. Parabuteo unicinctus"')}
      <div class="field"><span>Geslacht</span><div class="seg" id="sex">${Object.entries({ f: 'Wijfje', m: 'Tarsel', u: 'Onbekend' }).map(([k, v]) => `<button type="button" data-v="${k}" class="${b.sex === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="two">${f('birthDate', 'Geboortedatum', 'date')}${f('transferDate', 'Datum overdracht', 'date')}</div>
    </div>
    <div class="group"><h3>Vlieggewicht (zone)</h3>
      <div class="two">${f('zoneMin', 'Minimum (g)', 'number', 'inputmode="numeric" placeholder="bv. 850"')}${f('zoneMax', 'Maximum (g)', 'number', 'inputmode="numeric" placeholder="bv. 870"')}</div>
      <div class="hint">Wordt als groene band in de grafiek getoond.</div>
    </div>
    <div class="group"><h3>Identificatie & herkomst</h3>
      ${f('ring', 'Ring-/chipnummer')}${f('origin', 'Herkomst / kweker')}${f('cites', 'CITES- / registratienummer')}
    </div>
    <div class="group"><h3>Notities</h3><label class="field"><textarea name="notes" rows="4" placeholder="Karakter, training, gezondheid…">${esc(b.notes || '')}</textarea></label></div>
    <div class="btn-row"><button class="btn primary leather" type="submit">Bewaren</button></div>
    <datalist id="species-list">${SPECIES.map(s => `<option value="${s[0]}">`).join('')}</datalist>
  </form></main>`;
  const form = $('#f');
  $('#file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { b.photo = await readImage(file); $('#ph').innerHTML = `<img src="${b.photo}">`; }
    catch (err) { toast(err.message); }
  };
  $$('#sex button').forEach(btn => btn.onclick = () => { b.sex = btn.dataset.v; $$('#sex button').forEach(x => x.classList.toggle('on', x === btn)); });
  form.species.addEventListener('change', () => {
    const m = SPECIES.find(s => s[0].toLowerCase() === form.species.value.trim().toLowerCase());
    if (m && !form.latin.value) form.latin.value = m[1];
  });
  const save = async e => {
    e && e.preventDefault();
    const fd = new FormData(form);
    for (const k of ['name', 'species', 'latin', 'birthDate', 'transferDate', 'zoneMin', 'zoneMax', 'ring', 'origin', 'cites', 'notes']) b[k] = (fd.get(k) || '').toString().trim();
    if (!b.name) { toast('Geef de vogel een naam'); form.name.focus(); return; }
    for (const k of ['zoneMin', 'zoneMax']) b[k] = b[k] ? Math.round(+b[k]) : '';
    if (b.zoneMin && b.zoneMax && b.zoneMin > b.zoneMax) [b.zoneMin, b.zoneMax] = [b.zoneMax, b.zoneMin];
    await DB.saveBird(b); toast('Bewaard');
    go(isNew ? `#/vogel/${b.id}` : `#/vogel/${b.id}/gegevens`, true);
  };
  form.onsubmit = save; $('#save').onclick = save;
}

const RANGES = { '1m': ['1 mnd', 30], '3m': ['3 mnd', 91], '1j': ['1 jaar', 365], 'all': ['Alles', null] };
function viewWeights(id) {
  const b = DB.bird(id); if (!b) return go('#/');
  const all = DB.weightsOf(id);
  const days = RANGES[state.range][1];
  const from = days ? addDays(todayISO(), -days) : (all[0] && all[0].date);
  const shown = all.filter(w => !from || w.date >= from);
  const { last, prev } = latest(id);
  const z = last && zoneStatus(b, last.grams);
  const ch = chartSVG(shown, { zoneMin: b.zoneMin, zoneMax: b.zoneMax, from: days ? from : undefined, to: days ? todayISO() : undefined });

  // list grouped by month, newest first, delta vs previous measurement
  const idx = new Map(all.map((w, i) => [w.id, i]));
  let list = '', curMonth = '';
  for (const w of [...all].reverse()) {
    const mo = fmtDate(w.date, { month: 'long', year: 'numeric' });
    if (mo !== curMonth) { if (curMonth) list += '</div>'; list += `<div class="month">${mo}</div><div class="mlist">`; curMonth = mo; }
    const p = all[idx.get(w.id) - 1];
    list += `<button class="m" data-id="${w.id}"><div class="top">
      <div class="d"><b>${fmtLong(w.date)}</b>${p ? `<span>${deltaHTML(w, p)}</span>` : '<span>eerste meting</span>'}</div>
      ${w.note ? `<span class="badge-note" title="Opmerking">${I.note}</span>` : ''}
      <div class="g">${fmtNum(w.grams)} <small>g</small></div></div>
      ${w.food || w.note ? `<div class="extra">${w.food ? `<div class="feed">${I.food}<span>${esc(w.food)}</span></div>` : ''}${w.note ? `<div class="note">${I.note}<span>${esc(w.note)}</span></div>` : ''}</div>` : ''}
    </button>`;
  }
  if (curMonth) list += '</div>';

  app.innerHTML = topbar(`Gewicht · ${b.name}`, { back: `#/vogel/${id}` }) + `<main>
    <div class="chart-card">
      <div class="chart-head"><div><div class="lbl">Laatste meting${last ? ' · ' + relDay(last.date) : ''}</div>
        <div class="big">${last ? fmtNum(last.grams) : '–'} <small>g</small></div></div>
        <div style="text-align:right">${deltaHTML(last, prev)}${z ? `<div style="margin-top:5px"><span class="zone-dot ${z.cls}">${z.label}</span></div>` : ''}</div></div>
      <div class="chart-wrap" id="cw">${ch.svg}<div class="chart-tip" id="tip" hidden></div></div>
      <div class="legend"><span><i style="background:#6b4226"></i>Gewicht</span>${b.zoneMin && b.zoneMax ? `<span><i style="background:rgba(95,116,68,.35)"></i>Vlieggewicht</span>` : ''}<span><i style="background:#c27a1f;border-radius:50%;width:10px"></i>Met opmerking</span></div>
      <div class="seg ranges">${Object.entries(RANGES).map(([k, v]) => `<button data-r="${k}" class="${state.range === k ? 'on' : ''}">${v[0]}</button>`).join('')}</div>
    </div>
    ${all.length ? `<div class="section-title" style="margin-top:4px">Metingen · ${all.length}</div>${list}`
      : `<div class="empty"><h2>Nog geen metingen</h2><p>Tik op <b>Meting</b> om het eerste gewicht in te geven.</p></div>`}
  </main>
  <button class="fab leather" id="add">${I.plus} Meting</button>`;

  $$('[data-r]').forEach(btn => btn.onclick = () => { state.range = btn.dataset.r; viewWeights(id); });
  $('#add').onclick = () => weightSheet(b);
  $$('.m').forEach(m => m.onclick = () => weightSheet(b, DB.weights.find(w => w.id === m.dataset.id)));
  // chart tooltip
  const svg = $('#cw svg'), tip = $('#tip');
  if (svg && ch.pts.length) {
    const show = ev => {
      const r = svg.getBoundingClientRect(), k = ch.W / r.width;
      const cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * k;
      let best = ch.pts[0]; for (const p of ch.pts) if (Math.abs(p.x - cx) < Math.abs(best.x - cx)) best = p;
      $('#hl', svg).innerHTML = `<line x1="${best.x}" x2="${best.x}" y1="10" y2="${ch.H - 26}" stroke="#4a2c18" stroke-width="1" stroke-dasharray="3 3"/><circle cx="${best.x}" cy="${best.y}" r="7" fill="#4a2c18" stroke="#fff" stroke-width="2"/>`;
      tip.hidden = false;
      tip.innerHTML = `<b>${fmtNum(best.w.grams)} g</b> · ${fmtDate(best.w.date, { day: 'numeric', month: 'short' })}${best.w.note ? `<br>💬 ${esc(best.w.note.length > 34 ? best.w.note.slice(0, 32) + '…' : best.w.note)}` : ''}`;
      const left = Math.min(Math.max(best.x / k, 70), r.width - 70);
      tip.style.left = left + 'px'; tip.style.top = (best.y / k - 12) + 'px';
    };
    svg.addEventListener('touchstart', show, { passive: true });
    svg.addEventListener('touchmove', show, { passive: true });
    svg.addEventListener('click', show);
  }
}

function weightSheet(b, w) {
  const isNew = !w;
  w = w ? { ...w } : { id: uid(), birdId: b.id, date: todayISO(), grams: '', food: '', note: '', createdAt: Date.now() };
  const { last } = latest(b.id);
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${isNew ? 'Nieuwe meting' : 'Meting'}</h2><button data-ok style="font-weight:700">Bewaar</button></div>
    <form class="form" id="wf" autocomplete="off">
      <div class="group">
        <div class="bigweight"><input name="grams" type="number" inputmode="numeric" pattern="[0-9]*" placeholder="${last ? last.grams : '0'}" value="${w.grams}"><span>g</span></div>
        <div class="zonehint">${b.zoneMin && b.zoneMax ? `Vlieggewicht ${b.zoneMin}–${b.zoneMax} g` : ''}${last && isNew ? `${b.zoneMin ? ' · ' : ''}vorige: ${fmtNum(last.grams)} g (${relDay(last.date)})` : ''}</div>
        <label class="field"><span>Datum</span><input name="date" type="date" value="${w.date}" max="${todayISO()}" required></label>
      </div>
      <div class="group">
        <label class="field"><span>Voeding</span><input name="food" value="${esc(w.food)}" placeholder="bv. 2 kuikens + halve duif"></label>
        <label class="field"><span>Opmerking</span><textarea name="note" rows="3" placeholder="bv. goed gevlogen, wat nerveus, rui begonnen…">${esc(w.note)}</textarea></label>
      </div>
      ${isNew ? '' : `<button type="button" class="btn danger" data-del>${I.trash} Meting verwijderen</button>`}
    </form>`, (sh, close) => {
    const f = $('#wf', sh);
    if (isNew) setTimeout(() => f.grams.focus(), 350);
    $('[data-x]', sh).onclick = close;
    const save = async e => {
      e && e.preventDefault();
      const g = Math.round(+f.grams.value);
      if (!g || g <= 0) { toast('Vul een gewicht in (gram)'); f.grams.focus(); return; }
      if (!f.date.value) { toast('Kies een datum'); return; }
      w.grams = g; w.date = f.date.value; w.food = f.food.value.trim(); w.note = f.note.value.trim();
      await DB.saveWeight(w); close(); toast(isNew ? `${fmtNum(g)} g bewaard` : 'Aangepast'); render();
    };
    f.onsubmit = save; $('[data-ok]', sh).onclick = save;
    const d = $('[data-del]', sh);
    if (d) d.onclick = async () => { await DB.deleteWeight(w.id); close(); toast('Meting verwijderd'); render(); };
  });
}

const PERIODS = { '1m': ['1 maand', 30], '3m': ['3 maanden', 91], '6m': ['6 maanden', 182], '1j': ['1 jaar', 365], 'all': ['Alles', null], 'custom': ['Zelf kiezen', null] };
function viewReport(id) {
  const b = DB.bird(id); if (!b) return go('#/');
  const all = DB.weightsOf(id);
  const r = state.report && state.report.id === id ? state.report : (state.report = { id, period: '3m', chart: true, list: true, from: addDays(todayISO(), -91), to: todayISO() });
  const setPeriod = k => {
    r.period = k;
    if (k === 'all') { r.from = all[0] ? all[0].date : todayISO(); r.to = todayISO(); }
    else if (k !== 'custom') { r.from = addDays(todayISO(), -PERIODS[k][1]); r.to = todayISO(); }
  };
  const count = () => all.filter(w => w.date >= r.from && w.date <= r.to).length;
  const draw = () => {
    app.innerHTML = topbar('Rapport', { back: `#/vogel/${id}` }) + `<main>
      <div class="group" style="display:flex;align-items:center;gap:12px;padding:12px">
        <img src="${photoSrc(b)}" style="width:56px;height:56px;border-radius:12px;object-fit:cover">
        <div><b style="font-family:var(--serif);font-size:19px">${esc(b.name)}</b><div style="color:var(--muted);font-size:14px">De algemene gegevens en foto staan altijd bovenaan.</div></div>
      </div>
      <div class="group"><h3>Periode</h3>
        <div class="chips">${Object.entries(PERIODS).map(([k, v]) => `<button class="chip ${r.period === k ? 'on' : ''}" data-p="${k}">${v[0]}</button>`).join('')}</div>
        <div class="two"><label class="field"><span>Van</span><input type="date" id="from" value="${r.from}"></label><label class="field"><span>Tot en met</span><input type="date" id="to" value="${r.to}"></label></div>
        <div class="hint">${count()} metingen in deze periode</div>
      </div>
      <div class="group"><h3>Inhoud</h3>
        <button class="check ${r.chart ? 'on' : ''}" data-c="chart"><span class="box">${I.check}</span><div><b>Grafiek van het gewicht</b><span>Met vlieggewicht-zone en samenvatting</span></div></button>
        <button class="check ${r.list ? 'on' : ''}" data-c="list"><span class="box">${I.check}</span><div><b>Lijst met metingen</b><span>Datum, gewicht, verschil, voeding en opmerking</span></div></button>
      </div>
      <div class="btn-row"><button class="btn primary leather" id="go">${I.pdf} Maak PDF</button></div>
    </main>`;
    $$('[data-p]').forEach(c => c.onclick = () => { setPeriod(c.dataset.p); draw(); });
    $('#from').onchange = e => { r.from = e.target.value; r.period = 'custom'; draw(); };
    $('#to').onchange = e => { r.to = e.target.value; r.period = 'custom'; draw(); };
    $$('[data-c]').forEach(c => c.onclick = () => { r[c.dataset.c] = !r[c.dataset.c]; draw(); });
    $('#go').onclick = async () => {
      const btn = $('#go'); btn.disabled = true; btn.textContent = 'PDF wordt gemaakt…';
      try { await makePDF(b, r); } catch (e) { console.error(e); toast('Er ging iets mis bij het maken van de PDF'); }
      btn.disabled = false; btn.innerHTML = `${I.pdf} Maak PDF`;
    };
  };
  draw();
}

/* ================= PDF ================= */
async function makePDF(b, r) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const PW = 210, PH = 297, M = 16;
  const brown = [107, 66, 38], dark = [47, 33, 22], muted = [125, 106, 88], cream = [244, 234, 216], moss = [95, 116, 68], ochre = [194, 122, 31];
  const ws = DB.weightsOf(b.id);
  const inP = ws.filter(w => w.date >= r.from && w.date <= r.to);
  const logo = await loadImg('icons/logo-light.png');

  const header = () => {
    doc.setFillColor(...brown); doc.rect(0, 0, PW, 30, 'F');
    doc.setFillColor(74, 44, 24); doc.rect(0, 28, PW, 2, 'F');
    if (logo) { const h = 22, w = h * logo.width / logo.height; doc.addImage(logo.src, 'PNG', M, 4, w, h); }
    doc.setTextColor(248, 236, 214); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
    doc.text('Vogelrapport', PW - M, 14, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
    doc.text(`${b.name} · ${fmtDate(r.from)} – ${fmtDate(r.to)}`, PW - M, 21, { align: 'right' });
  };
  const footer = () => {
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFontSize(8.5); doc.setTextColor(...muted);
      doc.text(`Valkerij Halcón · gemaakt op ${fmtDate(todayISO())}`, M, PH - 8);
      doc.text(`pagina ${i} / ${n}`, PW - M, PH - 8, { align: 'right' });
    }
  };
  header();
  let y = 40;
  // photo + details
  const ph = b.photo ? await squareJPEG(b.photo) : null;
  const phSize = 46;
  if (ph) { doc.addImage(ph, 'JPEG', M, y, phSize, phSize); doc.setDrawColor(...cream); doc.setLineWidth(1.2); doc.rect(M, y, phSize, phSize); }
  const x0 = ph ? M + phSize + 8 : M;
  doc.setTextColor(...dark); doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text(b.name, x0, y + 8);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5); doc.setTextColor(...muted);
  doc.text([b.species, b.latin].filter(Boolean).join(' · ') || '', x0, y + 15);
  const facts = [
    ['Geslacht', SEX[b.sex] || ''], ['Geboortedatum', b.birthDate ? `${fmtDate(b.birthDate)} (${ageText(b.birthDate)})` : ''],
    ['Overdracht', b.transferDate ? fmtDate(b.transferDate) : ''], ['Vlieggewicht', b.zoneMin && b.zoneMax ? `${b.zoneMin} – ${b.zoneMax} g` : ''],
    ['Ring-/chipnr.', b.ring], ['Herkomst', b.origin], ['CITES / reg.', b.cites],
  ].filter(f => f[1]);
  doc.setFontSize(10);
  const colW = (PW - M - x0) / 2;
  facts.forEach((f, i) => {
    const cx = x0 + (i % 2) * colW, cy = y + 24 + Math.floor(i / 2) * 9.5;
    doc.setTextColor(...muted); doc.setFontSize(8.5); doc.text(f[0].toUpperCase(), cx, cy);
    doc.setTextColor(...dark); doc.setFontSize(10.5); doc.text(doc.splitTextToSize(String(f[1]), colW - 4)[0], cx, cy + 4.5);
  });
  y = Math.max(y + phSize, y + 24 + Math.ceil(facts.length / 2) * 9.5) + 6;
  if (b.notes) {
    doc.setFontSize(8.5); doc.setTextColor(...muted); doc.text('NOTITIES', M, y); y += 4.5;
    doc.setFontSize(10); doc.setTextColor(...dark);
    const lines = doc.splitTextToSize(b.notes, PW - 2 * M).slice(0, 6);
    doc.text(lines, M, y); y += lines.length * 4.6 + 4;
  }
  doc.setDrawColor(230, 216, 193); doc.setLineWidth(0.4); doc.line(M, y, PW - M, y); y += 8;

  // summary
  const sec = t => { doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...brown); doc.text(t, M, y); doc.setFont('helvetica', 'normal'); y += 6; };
  if (inP.length) {
    const g = inP.map(w => w.grams), avg = Math.round(g.reduce((a, c) => a + c, 0) / g.length);
    const inZone = b.zoneMin && b.zoneMax ? inP.filter(w => w.grams >= b.zoneMin && w.grams <= b.zoneMax).length : null;
    const boxes = [['Metingen', String(inP.length)], ['Gemiddeld', `${fmtNum(avg)} g`], ['Laagste', `${fmtNum(Math.min(...g))} g`], ['Hoogste', `${fmtNum(Math.max(...g))} g`]];
    if (inZone != null) boxes.push(['In zone', `${Math.round(inZone / inP.length * 100)}%`]);
    const bw = (PW - 2 * M - (boxes.length - 1) * 4) / boxes.length;
    boxes.forEach((bx, i) => {
      const bx0 = M + i * (bw + 4);
      doc.setFillColor(...cream); doc.roundedRect(bx0, y, bw, 16, 2.5, 2.5, 'F');
      doc.setFontSize(8); doc.setTextColor(...muted); doc.text(bx[0].toUpperCase(), bx0 + bw / 2, y + 5.5, { align: 'center' });
      doc.setFontSize(13); doc.setFont('helvetica', 'bold'); doc.setTextColor(...dark); doc.text(bx[1], bx0 + bw / 2, y + 12.5, { align: 'center' }); doc.setFont('helvetica', 'normal');
    });
    y += 24;
  } else {
    doc.setFontSize(11); doc.setTextColor(...muted); doc.text('Geen metingen in de gekozen periode.', M, y); y += 10;
  }

  if (r.chart && inP.length) {
    sec('Gewichtsverloop');
    const ch = chartSVG(inP, { W: 720, H: 340, font: 15, zoneMin: b.zoneMin, zoneMax: b.zoneMax, from: r.from, to: r.to, print: true });
    const png = await svgToPNG(ch.svg, ch.W, ch.H, 2.5);
    const w = PW - 2 * M, h = w * ch.H / ch.W;
    if (y + h > PH - 20) { doc.addPage(); header(); y = 40; }
    doc.addImage(png, 'PNG', M, y, w, h); y += h + 3;
    doc.setFontSize(8.5); doc.setTextColor(...muted);
    let lx = M;
    doc.setFillColor(...brown); doc.rect(lx, y, 5, 2, 'F'); doc.text('Gewicht (g)', lx + 7, y + 2); lx += 32;
    if (b.zoneMin && b.zoneMax) { doc.setFillColor(205, 215, 190); doc.rect(lx, y - 0.5, 5, 3, 'F'); doc.text(`Vlieggewicht ${b.zoneMin}–${b.zoneMax} g`, lx + 7, y + 2); lx += 48; }
    doc.setFillColor(...ochre); doc.circle(lx + 2, y + 1, 1.3, 'F'); doc.text('Meting met opmerking', lx + 6, y + 2);
    y += 10;
  }

  if (r.list && inP.length) {
    if (y > PH - 70) { doc.addPage(); header(); y = 40; }
    sec('Metingen');
    const cols = [{ t: 'Datum', w: 30 }, { t: 'Gewicht', w: 20, a: 'right' }, { t: 'Verschil', w: 18, a: 'right' }, { t: 'Voeding', w: 48 }, { t: 'Opmerking', w: 0 }];
    cols[4].w = PW - 2 * M - cols.slice(0, 4).reduce((a, c) => a + c.w, 0);
    const head = () => {
      doc.setFillColor(...brown); doc.rect(M, y, PW - 2 * M, 7.5, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(248, 236, 214);
      let x = M; cols.forEach(c => { doc.text(c.t, c.a === 'right' ? x + c.w - 2 : x + 2, y + 5, { align: c.a || 'left' }); x += c.w; });
      doc.setFont('helvetica', 'normal'); y += 7.5;
    };
    head();
    const idx = new Map(ws.map((w, i) => [w.id, i]));
    inP.forEach((w, n) => {
      const p = ws[idx.get(w.id) - 1];
      const d = p ? w.grams - p.grams : null;
      doc.setFontSize(9.5);
      const food = doc.splitTextToSize(w.food || '', cols[3].w - 4), note = doc.splitTextToSize(w.note || '', cols[4].w - 4);
      const h = Math.max(1, food.length, note.length) * 4.2 + 3.2;
      if (y + h > PH - 16) { doc.addPage(); header(); y = 40; head(); }
      if (n % 2) { doc.setFillColor(250, 245, 236); doc.rect(M, y, PW - 2 * M, h, 'F'); }
      if (w.note) { doc.setFillColor(...ochre); doc.rect(M, y, 1, h, 'F'); }
      let x = M; const ty = y + 5;
      doc.setTextColor(...dark); doc.text(fmtDate(w.date), x + 2, ty); x += cols[0].w;
      doc.setFont('helvetica', 'bold'); doc.text(`${fmtNum(w.grams)} g`, x + cols[1].w - 2, ty, { align: 'right' }); doc.setFont('helvetica', 'normal'); x += cols[1].w;
      if (d != null) { doc.setTextColor(...(d > 0 ? moss : d < 0 ? [168, 68, 42] : muted)); doc.text(`${d > 0 ? '+' : d < 0 ? '-' : ''}${Math.abs(d)} g`, x + cols[2].w - 2, ty, { align: 'right' }); }
      x += cols[2].w;
      doc.setTextColor(...muted); doc.text(food, x + 2, ty); x += cols[3].w;
      doc.setTextColor(...dark); doc.text(note, x + 2, ty);
      y += h;
    });
  }
  footer();
  const fname = `Rapport ${b.name} ${r.from} tot ${r.to}.pdf`.replace(/[\\/:*?"<>|]/g, '-');
  const blob = doc.output('blob');
  const file = new File([blob], fname, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fname }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function loadImg(src) {
  return new Promise(res => {
    const img = new Image(); img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.naturalWidth / 3; c.height = img.naturalHeight / 3;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res({ src: c.toDataURL('image/png'), width: c.width, height: c.height });
    }; img.onerror = () => res(null); img.src = src;
  });
}

/* ================= backup ================= */
async function exportBackup() {
  const data = JSON.stringify({ app: 'halcon', version: 1, exported: new Date().toISOString(), birds: DB.birds, weights: DB.weights });
  const fname = `Halcon-backup-${todayISO()}.json`;
  const file = new File([data], fname, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: fname }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = fname; a.click();
}
async function importBackup(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'halcon') throw new Error();
    if (!await confirmSheet('Back-up terugzetten?', `${d.birds.length} vogels en ${d.weights.length} metingen worden toegevoegd of bijgewerkt.`, 'Terugzetten', false)) return;
    for (const b of d.birds) await DB.saveBird(b);
    for (const w of d.weights) await DB.saveWeight(w);
    toast('Back-up teruggezet'); render();
  } catch { toast('Dit is geen geldig back-upbestand'); }
}

/* ================= species list ================= */
const SPECIES = [
  ['Woestijnbuizerd', 'Parabuteo unicinctus'], ['Slechtvalk', 'Falco peregrinus'], ['Sakervalk', 'Falco cherrug'],
  ['Giervalk', 'Falco rusticolus'], ['Lannervalk', 'Falco biarmicus'], ['Prairievalk', 'Falco mexicanus'],
  ['Torenvalk', 'Falco tinnunculus'], ['Smelleken', 'Falco columbarius'], ['Boomvalk', 'Falco subbuteo'],
  ['Amerikaanse torenvalk', 'Falco sparverius'], ['Havik', 'Accipiter gentilis'], ['Sperwer', 'Accipiter nisus'],
  ['Roodstaartbuizerd', 'Buteo jamaicensis'], ['Buizerd', 'Buteo buteo'], ['Steenarend', 'Aquila chrysaetos'],
  ['Oehoe', 'Bubo bubo'], ['Bengaalse oehoe', 'Bubo bengalensis'], ['Kerkuil', 'Tyto alba'], ['Bosuil', 'Strix aluco'],
  ['Steenuil', 'Athene noctua'], ['Sneeuwuil', 'Bubo scandiacus'], ['Ransuil', 'Asio otus'],
];

/* ================= demo data ================= */
async function seedDemo() {
  const mk = (name, species, latin, sex, birth, transfer, zmin, zmax, base, extra = {}) => ({ id: uid(), name, species, latin, sex, birthDate: birth, transferDate: transfer, zoneMin: zmin, zoneMax: zmax, createdAt: Date.now(), ...extra, _base: base });
  const birds = [
    mk('Luna', 'Woestijnbuizerd', 'Parabuteo unicinctus', 'f', '2021-05-12', '2021-08-02', 905, 925, 930, { ring: 'BE-2021-0412', origin: 'Kwekerij De Wouden', notes: 'Rustige vogel, vliegt graag op het veld. Jaagt goed op konijn.' }),
    mk('Odin', 'Oehoe', 'Bubo bubo', 'm', '2019-04-03', '2019-07-15', 2050, 2120, 2130, { ring: 'BE-2019-0107' }),
    mk('Kira', 'Slechtvalk', 'Falco peregrinus', 'f', '2023-04-20', '2023-07-01', 905, 920, 925, { ring: 'BE-2023-0981', cites: 'CITES 23BE01234' }),
  ];
  const foods = ['1 kuiken', '2 kuikens', '1/2 duif', 'kwartel', '2 kuikens + muis', 'rat (1/2)'];
  const notes = { 9: 'Goed gevlogen, 3 keer terug op de vuist', 23: 'Wat nerveus, wind', 41: 'Rui begonnen', 60: 'Eerste vlucht vrij op het veld!', 77: 'Kort gevlogen, regen' };
  for (const b of birds) {
    const base = b._base; delete b._base; await DB.saveBird(b);
    let g = base + 35;
    for (let d = 120; d >= 0; d--) {
      if (d % 2 && d % 3) continue;
      const date = addDays(todayISO(), -d);
      const target = (b.zoneMin + b.zoneMax) / 2;
      g += (target - g) * 0.06 + (Math.random() - 0.5) * (base / 90);
      await DB.saveWeight({ id: uid(), birdId: b.id, date, grams: Math.round(g), food: foods[(d * 7 + b.name.length) % foods.length], note: notes[d] && b.name !== 'Odin' ? notes[d] : '', createdAt: Date.now() - d * 864e5 });
    }
  }
}

/* ================= router ================= */
function go(hash, replace) { replace ? location.replace(hash) : (location.hash = hash); if (location.hash === hash) render(); }
function render() {
  if (Sync.enabled && !Sync.user) { $('#sheet-root').innerHTML = ''; return viewLogin(); }
  const h = location.hash.replace(/^#\/?/, '').split('/');
  window.scrollTo(0, 0);
  $('#sheet-root').innerHTML = '';
  if (h[0] === 'nieuw') return viewEdit(null);
  if (h[0] === 'archief') return viewArchive();
  if (h[0] === 'vogel' && h[1]) {
    if (h[2] === 'gegevens') return viewInfo(h[1]);
    if (h[2] === 'bewerk') return viewEdit(h[1]);
    if (h[2] === 'gewicht') return viewWeights(h[1]);
    if (h[2] === 'rapport') return viewReport(h[1]);
    return viewHub(h[1]);
  }
  viewHome();
}
window.addEventListener('hashchange', render);

(async () => {
  await DB.open(); await DB.load();
  Sync.init(); await Sync.session().catch(() => null);
  if (!Sync.enabled && !DB.birds.length && new URLSearchParams(location.search).has('demo')) { await seedDemo(); }
  render();
  if (Sync.user) {
    Sync.run();
    setInterval(() => Sync.run(), 60000);
    window.addEventListener('online', () => Sync.run());
    window.addEventListener('offline', () => Sync.setStatus('offline'));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Sync.run(); });
    Sync.sb.auth.onAuthStateChange((ev, session) => { if (ev === 'SIGNED_OUT') { Sync.user = null; render(); } });
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
