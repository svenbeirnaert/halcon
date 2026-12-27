/* Valkerij Halcón – kern: hulpfuncties, opslag, synchronisatie, bestanden, weer, ui-bouwstenen.
   Versie 2. Geen build nodig. */
'use strict';
const APP_VERSION = '2.2.0';

/* ================= helpers ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const isoOf = d => { d = new Date(d); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const todayISO = () => isoOf(new Date());
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const fmtDate = (iso, opt = { day: 'numeric', month: 'short', year: 'numeric' }) => iso ? new Intl.DateTimeFormat('nl-BE', opt).format(parseISO(iso)) : '';
const fmtLong = iso => fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'long' });
const fmtNum = n => new Intl.NumberFormat('nl-BE').format(n);
const fmtEUR = n => new Intl.NumberFormat('nl-BE', { style: 'currency', currency: 'EUR' }).format(n || 0);
const fmtQty = q => {
  q = Math.round((+q || 0) * 100) / 100;
  const w = Math.floor(q + 1e-9), f = Math.round((q - w) * 100) / 100;
  const fr = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[f];
  if (!f) return fmtNum(w);
  if (!fr) return fmtNum(q);
  return (w ? fmtNum(w) : '') + fr;
};
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const norm = s => String(s || '').toLowerCase().replace(/[\s\-_.\/]/g, '');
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
const svgI = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  home: svgI('<path d="M3 11l9-7.5 9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>', 2.1),
  back: svgI('<path d="M15 18l-6-6 6-6"/>', 2.4),
  chev: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  chevL: svgI('<path d="M15 6l-6 6 6 6"/>', 2.4),
  chevR: svgI('<path d="M9 6l6 6-6 6"/>', 2.4),
  up: svgI('<path d="M6 15l6-6 6 6"/>', 2.6),
  down: svgI('<path d="M6 9l6 6 6-6"/>', 2.6),
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12h14"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  info: svgI('<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/>'),
  scale: svgI('<path d="M3 17l5-6 4 3 5-7 4 4"/><path d="M3 21h18"/>'),
  weigh: svgI('<path d="M3.5 3.5h17c-.4 2.6-2 4.2-4.5 4.2h-8c-2.5 0-4.1-1.6-4.5-4.2z"/><path d="M12 7.7v2.3"/><path d="M7 10h10a1.5 1.5 0 0 1 1.5 1.3l1.2 7.5a1.5 1.5 0 0 1-1.5 1.7H5.8a1.5 1.5 0 0 1-1.5-1.7l1.2-7.5A1.5 1.5 0 0 1 7 10z"/><circle cx="12" cy="15.3" r="2.9"/><path d="M12 15.3l1.2-1.3"/>', 1.8),
  gear: svgI('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
  pin: svgI('<path d="M12 21c4.5-4.8 7-8.3 7-11.5a7 7 0 1 0-14 0C5 12.7 7.5 16.2 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  pdf: svgI('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11v6M9 14l3 3 3-3"/>'),
  edit: svgI('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  camera: svgI('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', 1.8),
  note: svgI('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>', 2.2),
  food: svgI('<path d="M6 3v8a3 3 0 0 0 6 0V3M9 3v18M17 3c-2 2-2 6 0 8v10"/>'),
  check: svgI('<path d="M5 12l5 5 9-10"/>', 3.2),
  archive: svgI('<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>'),
  download: svgI('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  upload: svgI('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>'),
  trash: svgI('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  restore: svgI('<path d="M4 12a8 8 0 1 0 2.3-5.6L4 9"/><path d="M4 4v5h5"/>'),
  bird: svgI('<path d="M4 15c3 0 5-1.5 6.5-4C12 8.5 14 6 17.5 6c1.4 0 2.5.6 3 1.5L19 9c0 4.5-3.5 9-9 9H5"/><path d="M8 18l-2 3M12 18l-1 3"/><circle cx="17" cy="8.5" r=".6" fill="currentColor"/><path d="M20.5 7.5l2 .5-2 1"/>', 1.8),
  bowl: svgI('<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5"/>', 1.8),
  book: svgI('<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H19v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H19v-3"/><path d="M8 7h7M8 10.5h7M8 14h4"/>', 1.8),
  antenna: svgI('<path d="M12 12v9M9 21h6"/><circle cx="12" cy="10" r="1.6"/><path d="M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8"/>', 1.8),
  link: svgI('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  doc: svgI('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  print: svgI('<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>'),
  cart: svgI('<path d="M3 4h2l2.5 11h11L21 7H6.2"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'),
  chart: svgI('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  box: svgI('<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'),
  list: svgI('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', 2.2),
  search: svgI('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'),
  sort: svgI('<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>'),
  copy: svgI('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  fast: svgI('<circle cx="12" cy="12" r="9.8"/><g transform="translate(7.1 6.4) scale(.42)" stroke-width="3"><path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18M19 3c-2.5 2-2.5 6.5 0 8.5V21"/></g><path d="M5.1 5.1l13.8 13.8"/>', 1.8),
  moon: svgI('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),
  users: svgI('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14a6 6 0 0 1 3.5 6"/>'),
  warn: svgI('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', 2.2),
};

/* ================= storage (IndexedDB) =================
   stores: birds, weights (zoals versie 1), items (alle nieuwe soorten, met veld kind), files (lokale bestanden) */
const DB = {
  db: null, birds: [], weights: [], items: [],
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(CFG.dbName || 'halcon', 2);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('birds')) d.createObjectStore('birds', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('weights')) d.createObjectStore('weights', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('files')) d.createObjectStore('files', { keyPath: 'id' });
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
  get(store, id) {
    return new Promise(res => { const q = this.db.transaction(store).objectStore(store).get(id); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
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
    this.items = (await this.all('items')).filter(x => !x.deleted);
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
    for (const x of this.items.filter(x => x.birdId === id && (x.kind === 'feed' || x.kind === 'doc'))) await this.deleteItem(x.id, true);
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
  /* generieke records */
  list(kind) { return this.items.filter(x => x.kind === kind); },
  item(id) { return this.items.find(x => x.id === id); },
  async saveItem(x, quiet) {
    x.updatedAt = Date.now(); x.dirty = true;
    const i = this.items.findIndex(y => y.id === x.id);
    i >= 0 ? this.items[i] = x : this.items.push(x);
    await this.put('items', x); if (!quiet) Sync.soon();
    return x;
  },
  async deleteItem(id, quiet) {
    const x = this.item(id);
    this.items = this.items.filter(y => y.id !== id);
    await this.put('items', { id, kind: x ? x.kind : 'unknown', deleted: true, updatedAt: Date.now(), dirty: true });
    if (!quiet) Sync.soon();
  },
  settings() { return this.item('settings') || { id: 'settings', kind: 'settings', order: [], supplier: '' }; },
  async saveSettings(s) { s.id = 'settings'; s.kind = 'settings'; await this.saveItem(s); },
};
const storeOf = kind => kind === 'bird' ? 'birds' : kind === 'weight' ? 'weights' : 'items';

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
      if (changed && !$('.sheet.show') && !/bewerk|nieuw|register|aankoop|instellingen/.test(location.hash) && !document.activeElement.matches('input,textarea,select')) render(true);
    } catch (e) {
      console.warn('sync', e); this.error = e.message || String(e);
      this.setStatus(navigator.onLine ? 'error' : 'offline');
    }
    this.busy = false;
    if (this.again) { this.again = false; this.run(); }
    Weather.fill();
  },
  async push() {
    for (const store of ['birds', 'weights', 'items']) {
      const dirty = (await DB.all(store)).filter(r => r.dirty);
      const size = store === 'birds' ? 5 : 200;
      for (let i = 0; i < dirty.length; i += size) {
        const chunk = dirty.slice(i, i + size);
        const rows = chunk.map(r => {
          const { dirty, ...data } = r;
          const kind = store === 'birds' ? 'bird' : store === 'weights' ? 'weight' : r.kind;
          return { id: r.id, kind, data, updated_at: r.updatedAt || 0, deleted: !!r.deleted };
        });
        const { error } = await this.sb.from('records').upsert(rows);
        if (error) throw error;
        for (const r of chunk) {
          const cur = await DB.get(store, r.id);
          if (cur && cur.updatedAt === r.updatedAt) { cur.dirty = false; await DB.put(store, cur); }
        }
      }
    }
  },
  async pull() {
    let since = localStorage.getItem('halcon.pullSince') || '1970-01-01T00:00:00Z', changed = false;
    let from = new Date(new Date(since).getTime() - 5000).toISOString();
    for (;;) {
      const { data, error } = await this.sb.from('records').select('id,kind,data,updated_at,deleted,server_ts')
        .gt('server_ts', from).order('server_ts', { ascending: true }).limit(300);
      if (error) throw error;
      for (const row of data) {
        const store = storeOf(row.kind);
        const local = await DB.get(store, row.id);
        if (local && (local.updatedAt || 0) > row.updated_at) continue;
        if (local && (local.updatedAt || 0) === row.updated_at && !local.dirty) continue;
        const rec = row.deleted ? { id: row.id, kind: row.kind, birdId: row.data && row.data.birdId, deleted: true, updatedAt: row.updated_at, dirty: false }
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
    for (const st of ['birds', 'weights', 'items', 'files']) for (const r of await DB.all(st)) await DB.del(st, r.id);
    localStorage.removeItem('halcon.pullSince'); localStorage.removeItem('halcon.lastSyncOk');
    await DB.load();
  },
};

/* ================= bestanden (documenten, facturen) =================
   Online: Supabase Storage (private bucket). Zonder online opslag: lokaal in IndexedDB. */
const BUCKET = CFG.bucket || 'halcon-files';
const Files = {
  /** bewaart een File/Blob; geeft {path|local, name, type, size} */
  async put(blob, name) {
    const type = blob.type || 'application/octet-stream';
    const ext = (name.split('.').pop() || (type === 'application/pdf' ? 'pdf' : 'jpg')).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (Sync.user) {
      if (!navigator.onLine) throw new Error('Geen internetverbinding: een document toevoegen kan enkel online');
      const path = `${Sync.user.id}/${uid()}.${ext}`;
      const { error } = await Sync.sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false });
      if (error) throw new Error('Opladen mislukt: ' + (error.message || error));
      return { path, name, type, size: blob.size };
    }
    const id = uid();
    await DB.put('files', { id, blob, type, name });
    return { local: id, name, type, size: blob.size };
  },
  async url(ref) {
    if (ref.path) {
      if (!Sync.sb) throw new Error('Niet aangemeld');
      const { data, error } = await Sync.sb.storage.from(BUCKET).createSignedUrl(ref.path, 600);
      if (error) throw new Error('Openen mislukt – ben je online?');
      return data.signedUrl;
    }
    const f = await DB.get('files', ref.local);
    if (!f) throw new Error('Bestand niet gevonden op dit toestel');
    return URL.createObjectURL(f.blob);
  },
  /** opent in een nieuw venster (venster eerst openen voor iOS) */
  async open(ref) {
    const win = window.open('', '_blank');
    if (win) win.document.write('<p style="font-family:sans-serif;padding:20px">Document wordt geopend…</p>');
    try { const u = await this.url(ref); if (win) win.location.href = u; else location.href = u; }
    catch (e) { if (win) win.close(); toast(e.message); }
  },
  async remove(ref) {
    try {
      if (ref.path && Sync.sb) await Sync.sb.storage.from(BUCKET).remove([ref.path]);
      else if (ref.local) await DB.del('files', ref.local);
    } catch (e) { console.warn(e); }
  },
  /** leest een gekozen bestand: foto's worden verkleind tot JPEG, PDF blijft PDF */
  async prepare(file) {
    if (!file) return null;
    if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
      if (file.size > 15e6) throw new Error('PDF is te groot (max. 15 MB)');
      return { blob: file, name: file.name };
    }
    if (/^image\//.test(file.type) || /\.(jpe?g|png|heic|webp)$/i.test(file.name)) {
      const data = await readImage(file, 1800, 0.82);
      const blob = await (await fetch(data)).blob();
      return { blob, name: file.name.replace(/\.[^.]+$/, '') + '.jpg' };
    }
    throw new Error('Kies een foto of een PDF');
  },
};

/* ================= naam, logo en weerlocatie van de valkerij =================
   Ingesteld in de app (menu > Instellingen), anders de standaardwaarden uit config.js. */
const Brand = {
  get def() { return CFG.defaults || {}; },
  get name() { return DB.settings().farmName || this.def.name || 'Mijn valkerij'; },
  get logo() { return DB.settings().logo || this.def.logo || ''; },
  get plate() { const s = DB.settings(); return !!(s.logo && s.logoPlate); },
  get place() { return DB.settings().place || this.def.place || null; },
  /** logo voor de startpagina; zonder logo: de naam in letters */
  html() {
    return this.logo ? `<img src="${this.logo}" alt="${esc(this.name)}" class="${this.plate ? 'plate' : ''}">` : `<div class="brand-name">${esc(this.name)}</div>`;
  },
  /** logo (of naam) in de bruine hoofding van een PDF */
  async pdf(doc, x, y, h, maxW = 90) {
    if (this._src !== this.logo) { this._img = this.logo ? await loadImg(this.logo) : null; this._src = this.logo; }
    const img = this._img;
    return () => {
      if (img) {
        const pad = this.plate ? 1.5 : 0, k = Math.min((h - 2 * pad) / img.height, (maxW - 2 * pad) / img.width), w = img.width * k, hh = img.height * k;
        if (this.plate) { doc.setFillColor(255, 253, 248); doc.roundedRect(x, y + (h - hh) / 2 - pad, w + 2 * pad, hh + 2 * pad, 2, 2, 'F'); }
        doc.addImage(img.src, 'PNG', x + pad, y + (h - hh) / 2, w, hh);
      } else {
        doc.setTextColor(248, 236, 214); doc.setFont('times', 'bold'); doc.setFontSize(18);
        doc.text(doc.splitTextToSize(this.name, maxW).slice(0, 2), x, y + h / 2 + 1);
      }
    };
  },
};

/* ================= weer (Open-Meteo) ================= */
const placeOf = x => (x && x.place) || (Brand.def.place || Brand.place || {}).name || '';
const WMO = [
  [[0], '☀️', 'Zonnig'], [[1], '🌤️', 'Licht bewolkt'], [[2], '⛅', 'Half bewolkt'], [[3], '☁️', 'Zwaar bewolkt'],
  [[45, 48], '🌫️', 'Mist'], [[51, 53, 55, 56, 57], '🌦️', 'Motregen'], [[61, 63, 80, 81], '🌧️', 'Regen'],
  [[65, 82], '🌧️', 'Zware regen'], [[66, 67], '🌧️', 'IJzel'], [[71, 73, 75, 77, 85, 86], '🌨️', 'Sneeuw'], [[95, 96, 99], '⛈️', 'Onweer'],
];
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const wmo = c => WMO.find(x => x[0].includes(c)) || [[], '🌡️', 'Onbekend'];
const DIRS = ['N', 'NO', 'O', 'ZO', 'Z', 'ZW', 'W', 'NW'];
const dirName = deg => deg == null ? '' : DIRS[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
function weatherText(x, short) {
  if (!x) return '';
  const [, ico, lbl] = wmo(x.code);
  const t = x.tmin != null && x.tmax != null ? `${Math.round(x.tmin)}–${Math.round(x.tmax)} °C` : '';
  const w = x.wind != null ? `wind ${Math.round(x.wind)} km/u${x.dir != null ? ' ' + dirName(x.dir) : ''}` : '';
  return [short ? ico : `${ico} ${lbl}`, t, w].filter(Boolean).join(' · ');
}
const Weather = {
  busy: false,
  async fetchRange(api, from, to, place) {
    const base = api === 'archive' ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
    const u = `${base}?latitude=${place.lat}&longitude=${place.lon}&start_date=${from}&end_date=${to}&timezone=auto&wind_speed_unit=kmh` +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_direction_10m_dominant';
    const r = await fetch(u); if (!r.ok) throw new Error('weer ' + r.status);
    const j = await r.json(), d = j.daily || {}, out = {};
    (d.time || []).forEach((t, i) => {
      if (d.weather_code[i] == null || d.temperature_2m_max[i] == null) return;
      out[t] = { code: d.weather_code[i], tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], wind: d.wind_speed_10m_max[i], dir: d.wind_direction_10m_dominant[i] };
    });
    return out;
  },
  /** vult het weer aan bij metingen zonder (definitief) weer */
  async fill() {
    const place = Brand.place;
    if (this.busy || !place || !navigator.onLine) return;
    const today = todayISO();
    const todo = DB.weights.filter(w => w.date && w.date <= today && (!w.weather || (!w.weather.final && w.weather.at !== today) || (!w.weather.final && w.date < today)));
    if (!todo.length) return;
    this.busy = true;
    try {
      const dates = [...new Set(todo.map(w => w.date))].sort();
      const recentFrom = addDays(today, -80);
      const old = dates.filter(d => d < recentFrom), recent = dates.filter(d => d >= recentFrom);
      const res = {};
      if (recent.length) Object.assign(res, await this.fetchRange('forecast', recent[0], recent[recent.length - 1], place));
      if (old.length) {
        // in blokken van max. 1 jaar
        for (let i = 0; i < old.length;) {
          const a = old[i]; let j = i; while (j + 1 < old.length && daysBetween(a, old[j + 1]) < 366) j++;
          Object.assign(res, await this.fetchRange('archive', a, old[j], place)); i = j + 1;
        }
      }
      let n = 0;
      for (const w of todo) {
        const x = res[w.date]; if (!x) continue;
        w.weather = { ...x, place: place.name, final: w.date < today, at: today };
        await DB.saveWeight(w); n++;
      }
      if (n && /gewicht/.test(location.hash) && !$('.sheet.show')) render(true);
    } catch (e) { console.warn('weer', e); }
    this.busy = false;
  },
};

/* ================= weer op de startpagina: nu + de volgende twee dagen ================= */
const HomeWeather = {
  busy: false, failed: 0,
  key() { const p = Brand.place; return p ? `${p.lat},${p.lon}` : ''; },
  cached() {
    try { const c = JSON.parse(localStorage.getItem('halcon.homeWeather')); return c && c.key === this.key() && c.days.some(d => d.date === todayISO()) ? c : null; } catch { return null; }
  },
  async refresh() {
    const p = Brand.place, key = this.key(), c = this.cached();
    if (!p || this.busy || !navigator.onLine || (c && Date.now() - c.at < 15 * 60e3)) return;
    this.busy = true;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,weather_code,wind_speed_10m,wind_direction_10m,is_day` +
        '&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_direction_10m_dominant&forecast_days=3&timezone=auto&wind_speed_unit=kmh');
      if (!r.ok) throw new Error('weer ' + r.status);
      const j = await r.json(), n = j.current, d = j.daily;
      const v = { key, at: Date.now(), now: { code: n.weather_code, temp: n.temperature_2m, wind: n.wind_speed_10m, dir: n.wind_direction_10m, night: n.is_day === 0 },
        days: d.time.map((t, i) => ({ date: t, code: d.weather_code[i], tmin: d.temperature_2m_min[i], tmax: d.temperature_2m_max[i], wind: d.wind_speed_10m_max[i], dir: d.wind_direction_10m_dominant[i] })) };
      localStorage.setItem('halcon.homeWeather', JSON.stringify(v)); this.failed = 0;
    } catch (e) { console.warn('weer', e); this.failed = Date.now(); }
    this.busy = false;
    const el = $('#hw'); if (el) el.outerHTML = this.html();
    if (key !== this.key()) this.refresh();
  },
  html() {
    const p = Brand.place;
    if (!p) return `<a id="hw" class="hw hw-empty" href="#/instellingen">${I.pin}<span>Stel je weerlocatie in om hier het weer te zien</span></a>`;
    const c = this.cached(), title = `<div class="section-title" style="margin-top:22px">Weer in ${esc(p.name)}</div>`;
    if (!c) return `<div id="hw">${title}<div class="hw hw-empty"><span>${!navigator.onLine || this.failed ? 'Het weer kan nu niet opgehaald worden.' : 'Weer wordt opgehaald…'}</span></div></div>`;
    // de pijl wijst waar de wind naartoe waait; de letters zeggen waar hij vandaan komt
    const wind = x => `<span class="hw-wind"><svg viewBox="0 0 24 24" style="transform:rotate(${Math.round((x.dir || 0) + 180) % 360}deg)" aria-hidden="true"><path d="M12 3l6 17-6-4-6 4z" fill="currentColor"/></svg>${dirName(x.dir)} ${Math.round(x.wind)} km/u</span>`;
    const deg = x => `${Math.round(x).toString().replace('-', '−')}°`;
    const range = d => `${deg(d.tmin)} / ${deg(d.tmax)}`;
    const [, ico, lbl] = wmo(c.now.code), today = c.days.find(d => d.date === todayISO());
    const next = c.days.filter(d => d.date > todayISO()).slice(0, 2);
    const time = new Intl.DateTimeFormat('nl-BE', { hour: '2-digit', minute: '2-digit' }).format(c.at);
    return `<div id="hw">${title}<div class="hw">
      <div class="hw-now"><span class="hw-ico">${c.now.night && c.now.code < 2 ? '🌙' : ico}</span><div class="hw-t"><b>${deg(c.now.temp)}C</b><span>${c.now.night && c.now.code === 0 ? 'Helder' : lbl}</span></div>
        <div class="hw-r">${wind(c.now)}<span>vandaag ${range(today)}</span></div></div>
      ${next.map(d => { const [, i, l] = wmo(d.code); return `<div class="hw-day"><b>${d.date === addDays(todayISO(), 1) ? 'Morgen' : cap(fmtDate(d.date, { weekday: 'long' }))}</b><span class="hw-i">${i}</span><span class="hw-l">${l}<small>${range(d)}</small></span>${wind(d)}</div>`; }).join('')}
      </div><p class="hint hw-at">Bijgewerkt om ${time}</p></div>`;
  },
};

/* ================= ui primitives ================= */
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600);
}
function topbar(title, { back = '#/', right = '' } = {}) {
  const home = back && back !== '#/' ? `<a class="iconbtn" href="#/" aria-label="Naar de startpagina">${I.home}</a>` : '';
  return `<header class="topbar leather">
    <div class="tb-side">${back ? `<a class="iconbtn" href="${back}" aria-label="Terug">${I.back}</a>` : ''}${home}</div>
    <h1>${esc(title)}</h1><div class="tb-side right">${right}</div><div class="stitch"></div></header>`;
}
function photoSrc(b) { return b && b.photo ? b.photo : 'icons/placeholder.png'; }

function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop"></div><div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  const bd = $('.backdrop', root), sh = $('.sheet', root);
  requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
  const close = () => { bd.classList.remove('show'); sh.classList.remove('show'); setTimeout(() => { if (root.contains(sh)) root.innerHTML = ''; }, 280); };
  bd.onclick = close;
  onMount && onMount(sh, close);
  return close;
}
function confirmSheet(title, text, okLabel, danger = true, noLabel = 'Annuleren') {
  return new Promise(res => {
    let done = false;
    openSheet(`<div class="sh"><h2>${esc(title)}</h2></div>
      <p style="margin:0 4px 6px;color:var(--muted);line-height:1.45">${esc(text)}</p>
      <div class="btn-row"><button class="btn ${danger ? 'danger' : 'primary leather'}" data-ok>${esc(okLabel)}</button>
      <button class="btn secondary" data-no>${esc(noLabel)}</button></div>`, (sh, c) => {
      $('[data-ok]', sh).onclick = () => { done = true; c(); res(true); };
      $('[data-no]', sh).onclick = () => { done = true; c(); res(false); };
    });
    $('.backdrop').addEventListener('click', () => { if (!done) res(false); });
  });
}
function shareOrDownload(blob, fname) {
  // Op gsm/tablet: deelmenu (mail, Bestanden, AirDrop…). Op de pc: gewoon downloaden.
  const file = new File([blob], fname, { type: blob.type });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    return navigator.share({ files: [file], title: fname }).catch(e => { if (e.name !== 'AbortError') dl(); });
  }
  dl();
  function dl() {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}
const safeName = s => s.replace(/[\\/:*?"<>|&#']/g, '-');

/* ================= images ================= */
function readImage(file, max = 1100, q = 0.84) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Afbeelding kon niet gelezen worden')); };
    img.src = url;
  });
}
/** leest een logo in: doorzichtige achtergrond blijft behouden; plate = heeft een licht vlak nodig op de bruine hoofding */
function readLogo(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const nw = img.naturalWidth || 600, nh = img.naturalHeight || 400;
      const make = max => {
        const k = Math.min(1, max / Math.max(nw, nh)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(nw * k)); c.height = Math.max(1, Math.round(nh * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
      };
      const s = make(120), px = s.getContext('2d').getImageData(0, 0, s.width, s.height).data;
      let seen = 0, lum = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128) { seen++; lum += 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]; }
      const opaque = seen > px.length / 4 * 0.97, plate = opaque || !seen || lum / seen < 150;
      let out; for (const max of [900, 600, 400]) { out = make(max).toDataURL('image/png'); if (out.length < 450000) break; }
      if (out.length >= 450000 && opaque) out = make(600).toDataURL('image/jpeg', 0.86);
      URL.revokeObjectURL(url); res({ src: out, plate });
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
function loadImg(src) {
  // Geeft het logo als PNG terug; lukt dat niet (bv. bij openen als lokaal bestand), dan zonder logo verder.
  return new Promise(res => {
    const done = v => { clearTimeout(t); res(v); };
    const t = setTimeout(() => done(window.HALCON_LOGO || null), 5000);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); const k = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight)); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        done({ src: c.toDataURL('image/png'), width: c.width, height: c.height });
      } catch (e) { done(window.HALCON_LOGO || null); }
    };
    img.onerror = () => done(window.HALCON_LOGO || null);
    img.src = src;
  });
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
