/* Valkerij Halcón – zenders, back-up, voorbeeldgegevens, router en opstart */
'use strict';

/* ================= zenders ================= */
function viewTx() {
  const q = (state.txq || '').toLowerCase();
  const all = DB.list('tx').sort((a, b) => (parseFloat(a.freq) || 1e9) - (parseFloat(b.freq) || 1e9) || (a.brand || '').localeCompare(b.brand || ''));
  const list = q ? all.filter(t => [t.freq, t.brand, t.model, t.channel, t.note].join(' ').toLowerCase().includes(q)) : all;
  app.innerHTML = topbar('Zenders', { back: '#/' }) + `<main>
    ${all.length > 4 ? `<label class="search">${I.search}<input id="q" type="search" placeholder="Zoek op frequentie, merk…" value="${esc(state.txq || '')}"></label>` : ''}
    ${list.length ? `<div class="tx-list">${list.map(t => `<button class="tx-card" data-t="${t.id}">
      <div class="freq">${t.freq ? esc(t.freq) + '<small> MHz</small>' : '<span class="muted">geen frequentie</span>'}</div>
      <div class="txm"><b>${esc([t.brand, t.model].filter(Boolean).join(' ') || 'Zender')}</b>
        <span>${[t.channel ? 'kanaal ' + esc(t.channel) : '', t.battery ? 'batterij ' + fmtDate(t.battery) : ''].filter(Boolean).join(' · ')}</span>
        ${t.note ? `<span class="tn">${esc(t.note)}</span>` : ''}</div>${I.chev}</button>`).join('')}</div>`
      : all.length ? '<div class="empty"><p>Niets gevonden.</p></div>'
      : `<div class="empty"><div class="hic c4" style="margin:0 auto 10px">${I.antenna}</div><h2>Nog geen zenders</h2><p>Tik op <b>Zender</b> om je eerste zender toe te voegen.</p></div>`}
  </main><button class="fab leather" id="add">${I.plus} Zender</button>`;
  const qi = $('#q'); if (qi) qi.oninput = () => { state.txq = qi.value; const p = qi.selectionStart; viewTx(); const n = $('#q'); n.focus(); n.setSelectionRange(p, p); };
  $('#add').onclick = () => txSheet();
  $$('[data-t]').forEach(x => x.onclick = () => txSheet(DB.item(x.dataset.t)));
}
function txSheet(t) {
  const isNew = !t;
  t = t ? { ...t } : { id: uid(), kind: 'tx', freq: '', brand: '', model: '', channel: '', battery: '', note: '', createdAt: Date.now() };
  const brands = [...new Set(DB.list('tx').map(x => x.brand).filter(Boolean))];
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${isNew ? 'Nieuwe zender' : 'Zender'}</h2><button data-ok style="font-weight:700">Bewaar</button></div>
    <form class="form" id="tf" autocomplete="off"><div class="group">
      <label class="field"><span>Frequentie (MHz)</span><input name="freq" inputmode="decimal" value="${esc(t.freq)}" placeholder="bv. 216.025"></label>
      <div class="two"><label class="field"><span>Merk</span><input name="brand" list="brands" value="${esc(t.brand)}"></label>
        <label class="field"><span>Type / model</span><input name="model" value="${esc(t.model)}"></label></div>
      <div class="two"><label class="field"><span>Kanaal</span><input name="channel" value="${esc(t.channel)}"></label>
        <label class="field"><span>Batterij vervangen op</span><input name="battery" type="date" value="${esc(t.battery)}"></label></div>
      <label class="field"><span>Opmerking</span><textarea name="note" rows="3">${esc(t.note)}</textarea></label>
    </div>
    <p class="hint" style="padding:0 6px">Geen enkel veld is verplicht.</p>
    ${isNew ? '' : `<button type="button" class="btn danger" data-del>${I.trash} Zender verwijderen</button>`}
    <datalist id="brands">${brands.map(b => `<option value="${esc(b)}">`).join('')}</datalist></form>`, (sh, close) => {
    const f = $('#tf', sh);
    $('[data-x]', sh).onclick = close;
    const save = async e => {
      e && e.preventDefault();
      for (const k of ['freq', 'brand', 'model', 'channel', 'battery', 'note']) t[k] = f[k].value.trim();
      t.freq = t.freq.replace(',', '.');
      if (!['freq', 'brand', 'model', 'channel', 'battery', 'note'].some(k => t[k])) { toast('Vul minstens één veld in'); return; }
      await DB.saveItem(t); close(); toast('Bewaard'); render();
    };
    f.onsubmit = save; $('[data-ok]', sh).onclick = save;
    const d = $('[data-del]', sh); if (d) d.onclick = async () => {
      close(); if (await confirmSheet('Zender verwijderen?', `${t.freq ? t.freq + ' MHz' : 'Deze zender'} wordt uit de lijst gewist.`, 'Verwijderen')) { await DB.deleteItem(t.id); toast('Verwijderd'); render(); }
    };
  });
}

/* ================= back-up ================= */
async function exportBackup() {
  const data = JSON.stringify({ app: 'halcon', version: 2, exported: new Date().toISOString(), birds: DB.birds, weights: DB.weights, items: DB.items });
  await shareOrDownload(new Blob([data], { type: 'application/json' }), `Halcon-backup-${todayISO()}.json`);
}
async function importBackup(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (d.app !== 'halcon') throw new Error();
    const items = d.items || [];
    if (!await confirmSheet('Back-up terugzetten?', `${d.birds.length} vogels, ${d.weights.length} metingen en ${items.length} andere gegevens worden toegevoegd of bijgewerkt. (Foto's en PDF's van documenten zitten niet in de back-up; die blijven online bewaard.)`, 'Terugzetten', false)) return;
    for (const b of d.birds) await DB.saveBird(b);
    for (const w of d.weights) await DB.saveWeight(w);
    for (const x of items) await DB.saveItem(x, true);
    Sync.soon(); toast('Back-up teruggezet'); render();
  } catch { toast('Dit is geen geldig back-upbestand'); }
}

/* ================= instellingen ================= */
async function searchPlaces(q) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=nl&format=json`);
  if (!r.ok) throw new Error('plaats ' + r.status);
  return ((await r.json()).results || []).map(x => ({ name: x.name, lat: Math.round(x.latitude * 1e4) / 1e4, lon: Math.round(x.longitude * 1e4) / 1e4, info: [x.admin2 || x.admin1, x.country].filter(Boolean).join(', ') }));
}
function viewSettings() {
  const s0 = DB.settings();
  const n = { farmName: Brand.name, place: Brand.place, logo: s0.logo || '', logoPlate: !!s0.logoPlate };
  const start = JSON.stringify(n);
  app.innerHTML = topbar('Instellingen', { back: '#/' }) + `<main><form class="form" id="sf" autocomplete="off">
    <div class="group"><h3>Naam van de valkerij</h3>
      <label class="field"><input name="farmName" value="${esc(n.farmName)}" maxlength="60" aria-label="Naam van de valkerij" placeholder="bv. Valkerij De Slechtvalk"></label>
      <div class="hint">Staat in het menu en onderaan de rapporten.</div></div>
    <div class="group"><h3>Logo</h3><div id="logo"></div></div>
    <div class="group"><h3>Weerlocatie</h3><div id="place"></div>
      <div class="field place-find"><input id="pq" type="search" aria-label="Plaats zoeken" placeholder="Zoek je gemeente…" enterkeyhint="search"><button type="button" class="chip act" id="pz">${I.search} Zoek</button></div>
      <div id="pr"></div>
      <div class="hint" style="padding-top:8px">Voor het weer op de startpagina en bij nieuwe metingen. Het weer bij oudere metingen blijft zoals het was.</div></div>
    <button class="btn primary leather" type="submit">Bewaar</button>
    <p class="hint" style="text-align:center;margin-top:14px">${Sync.enabled ? 'Deze instellingen gelden op al je toestellen.' : 'Deze instellingen gelden op dit toestel.'}</p>
  </form></main>`;
  const f = $('#sf');
  const drawLogo = () => {
    const src = n.logo || Brand.def.logo;
    $('#logo').innerHTML = `<div class="logo-prev leather">${src ? `<img src="${src}" alt="Logo" class="${n.logo && n.logoPlate ? 'plate' : ''}">` : `<div class="brand-name">${esc(f.farmName.value || 'Mijn valkerij')}</div>`}</div>
      ${n.logo ? `<button type="button" class="check ${n.logoPlate ? 'on' : ''}" id="lp"><span class="box">${I.check}</span><div><b>Licht vlak achter het logo</b><span>Nodig als je logo donker is of geen doorzichtige achtergrond heeft.</span></div></button>` : ''}
      <label class="menu-item small">${I.upload} ${n.logo ? 'Ander logo kiezen' : 'Eigen logo kiezen'}<input type="file" accept="image/*" hidden id="lf"></label>
      ${n.logo ? `<button type="button" class="menu-item small" id="lx">${I.trash} Eigen logo verwijderen</button>` : ''}
      ${src ? '' : '<div class="hint">Zonder logo toont de app de naam van je valkerij.</div>'}`;
    const lp = $('#lp'); if (lp) lp.onclick = () => { n.logoPlate = !n.logoPlate; drawLogo(); };
    const lx = $('#lx'); if (lx) lx.onclick = () => { n.logo = ''; n.logoPlate = false; drawLogo(); };
    $('#lf').onchange = async e => { try { const r = await readLogo(e.target.files[0]); n.logo = r.src; n.logoPlate = r.plate; drawLogo(); } catch (err) { toast(err.message); } };
  };
  const drawPlace = () => { $('#place').innerHTML = `<div class="place-now">${I.pin}<div><b>${n.place ? esc(n.place.name) : 'Nog niet ingesteld'}</b>${n.place && n.place.info ? `<span>${esc(n.place.info)}</span>` : ''}</div></div>`; };
  drawLogo(); drawPlace();
  f.farmName.oninput = () => { if (!n.logo && !Brand.def.logo) $('.brand-name', f).textContent = f.farmName.value || 'Mijn valkerij'; };
  const find = async () => {
    const q = $('#pq').value.trim(), out = $('#pr'); if (q.length < 2) return;
    out.innerHTML = '<div class="hint">Zoeken…</div>';
    try {
      const list = await searchPlaces(q);
      out.innerHTML = list.length ? list.map((p, i) => `<button type="button" class="menu-item small" data-p="${i}">${I.pin}<span>${esc(p.name)} <small class="muted">${esc(p.info)}</small></span></button>`).join('') : '<div class="hint">Geen plaats gevonden. Controleer de schrijfwijze.</div>';
      $$('[data-p]', out).forEach(b => b.onclick = () => { n.place = list[+b.dataset.p]; out.innerHTML = ''; $('#pq').value = ''; drawPlace(); });
    } catch { out.innerHTML = '<div class="hint">Zoeken lukt niet. Ben je online?</div>'; }
  };
  $('#pz').onclick = find;
  $('#pq').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); find(); } };
  state.guard = () => JSON.stringify({ ...n, farmName: f.farmName.value.trim() }) !== start;
  f.onsubmit = async e => {
    e.preventDefault();
    const s = DB.settings(); s.farmName = f.farmName.value.trim();
    if (n.place) s.place = n.place;
    if (n.logo) { s.logo = n.logo; s.logoPlate = n.logoPlate; } else { delete s.logo; delete s.logoPlate; }
    await DB.saveSettings(s); state.guard = null; toast('Instellingen bewaard'); go('#/', true); Weather.fill();
  };
}

/* ================= omzetting van versie 1 ================= */
async function migrate() {
  // Records van een nieuw soort die een toestel met versie 1 per vergissing bij de metingen of vogels zette: terugzetten
  for (const st of ['weights', 'birds']) {
    for (const r of await DB.all(st)) {
      if (r.kind && r.kind !== 'weight' && r.kind !== 'bird') { await DB.put('items', r); await DB.del(st, r.id); }
    }
  }
  await DB.load();
  // voedingstekst uit oude metingen wissen (beslist 5 dec 2026)
  for (const w of DB.weights.filter(w => 'food' in w)) { delete w.food; await DB.saveWeight(w); }
}

/* ================= voorbeeldgegevens (enkel zonder online opslag) ================= */
async function seedDemo() {
  const mk = (name, species, latin, sex, birth, transfer, zmin, zmax, base, extra = {}) => ({ id: uid(), name, species, latin, sex, birthDate: birth, transferDate: transfer, zoneMin: zmin, zoneMax: zmax, createdAt: Date.now(), annex: 'B', ...extra, _base: base });
  const birds = [
    mk('Maurice', 'Woestijnbuizerd', 'Parabuteo unicinctus', 'm', '2021-05-12', '2021-08-02', 640, 660, 670, { ring: 'BE-2021-0412', origin: 'Kwekerij De Wouden, Bosstraat 1, 9000 Gent, België', notes: 'Rustige vogel, vliegt graag op het veld.' }),
    mk('Rico', 'Oehoe', 'Bubo bubo', 'm', '2019-04-03', '2019-07-15', 2050, 2120, 2130, { ring: 'BE-2019-0107', origin: 'Eigen Kweek', annex: 'A', cites: 'BE/2019/0042' }),
    mk('Flo', 'Kerkuil', 'Tyto alba', 'f', '2023-04-20', '2023-07-01', 300, 320, 325, { ring: 'BE 2023 0981', annex: 'A', cites: 'BE/2023/1188' }),
  ];
  const wx = d => { const r = (d * 9301 + 49297) % 233280 / 233280; return { code: [0, 1, 2, 3, 3, 61, 63, 51][Math.floor(r * 8)], tmin: 2 + r * 6, tmax: 7 + r * 8, wind: 8 + r * 30, dir: Math.floor(r * 360), final: true, at: todayISO() }; };
  const notes = { 9: 'Goed gevlogen, 3 keer terug op de vuist', 23: 'Wat nerveus, wind', 41: 'Rui begonnen', 60: 'Eerste vlucht vrij op het veld!' };
  const foods = [['Kuiken', 'kg'], ['Muis', 'kg'], ['Rat', 'kg'], ['Kwartel', 'kg'], ['Duif', 'stuk']].map(([name, unit]) => ({ id: uid(), kind: 'food', name, unit, hidden: false, createdAt: Date.now() }));
  for (const f of foods) await DB.saveItem(f, true);
  const F = n => foods.find(f => f.name === n).id;
  const diet = { Maurice: [[F('Kuiken'), 2], [F('Muis'), 1]], Rico: [[F('Kuiken'), 4], [F('Rat'), 0.5]], Flo: [[F('Muis'), 1], [F('Kuiken'), 1]] };
  const s = DB.settings(); s.order = birds.map(b => b.id); s.supplier = 'Voeders Demo bv'; await DB.saveSettings(s);
  for (const b of birds) {
    const base = b._base; delete b._base; await DB.saveBird(b);
    let g = base + 30;
    for (let d = 120; d >= 0; d--) {
      const date = addDays(todayISO(), -d);
      if (!(d % 2 && d % 3)) {
        const target = (b.zoneMin + b.zoneMax) / 2;
        g += (target - g) * 0.06 + (Math.random() - 0.5) * (base / 90);
        await DB.saveWeight({ id: uid(), birdId: b.id, date, grams: Math.round(g), note: notes[d] && b.name !== 'Rico' ? notes[d] : '', weather: wx(d), createdAt: Date.now() - d * 864e5 });
      }
      if (d <= 75 && d > 0) {
        const fast = b.name === 'Rico' && d % 7 === 0;
        await DB.saveItem({ id: feedId(date, b.id), kind: 'feed', date, birdId: b.id, fast, items: fast ? [] : diet[b.name].map(([foodId, qty]) => ({ foodId, qty: qty + (d % 5 === 0 ? 0.5 : 0) })) }, true);
      }
    }
  }
  for (const [d, lines] of [[80, [[F('Kuiken'), 20, 58, 30], [F('Muis'), 5, 42, 20], [F('Rat'), 10, 61, 150], [F('Duif'), 10, 25]]], [30, [[F('Kuiken'), 20, 62, 30], [F('Muis'), 5, 44, 20]]]])
    await DB.saveItem({ id: uid(), kind: 'purchase', date: addDays(todayISO(), -d), invoiceNo: `F2026-${100 - d}`, supplier: 'Voeders Demo bv', createdAt: Date.now() - d * 864e5,
      lines: lines.map(([foodId, qty, amount, pw]) => ({ foodId, qty, amount, pieceWeight: pw || '' })) }, true);
  // register: oude vogel (niet in de app), in en uit
  const oldIn = { id: uid(), kind: 'regin', status: 'ok', nr: '1', date: '2018-03-10', species: 'Falco peregrinus', annex: 'A', ident: 'BE-2017-0333', nature: 'levend dier', qty: '1', origin: 'Valkerij Noord, Dorpsstraat 5, 2000 Antwerpen, België', cites: 'BE/2018/0101', birdId: '', createdAt: Date.now() };
  await DB.saveItem(oldIn, true);
  await DB.saveItem({ id: uid(), kind: 'regout', status: 'ok', nr: '1', date: '2020-09-01', species: 'Falco peregrinus', annex: 'A', ident: 'BE-2017-0333', nature: 'levend dier', qty: '1', destination: 'J. Peeters, Kerkstraat 12, 3000 Leuven, België', refIn: oldIn.id, cites: 'BE/2020/0456', birdId: '', createdAt: Date.now() }, true);
  await DB.saveItem({ id: uid(), kind: 'regin', status: 'ok', nr: '2', date: '2019-07-15', species: 'Bubo bubo', annex: 'A', ident: 'BE2019-0107', nature: 'levend dier', qty: '1', origin: 'Eigen Kweek', cites: 'BE/2019/0042', birdId: '', createdAt: Date.now() }, true);
  await DB.saveItem({ id: uid(), kind: 'regin', status: 'ok', nr: '3', date: '2021-08-02', species: 'Parabuteo unicinctus', annex: 'B', ident: 'BE-2021-0412', nature: 'levend dier', qty: '1', origin: 'Kwekerij De Wouden, Bosstraat 1, 9000 Gent, België', cites: '', birdId: birds[0].id, createdAt: Date.now() }, true);
  await proposeRegIn(birds[2]);
  for (const c of ['Kwekerij De Wouden, Bosstraat 1, 9000 Gent, België', 'Valkerij Noord, Dorpsstraat 5, 2000 Antwerpen, België', 'J. Peeters, Kerkstraat 12, 3000 Leuven, België']) await rememberContact(c);
  for (const [freq, brand, model, ch, bat] of [['216.025', 'Marshall', 'RT+ Plus', '12', addDays(todayISO(), -40)], ['216.180', 'Biotrack', 'Falcon', '', addDays(todayISO(), -200)], ['433.150', 'Marshall', 'PowerMax', '3', '']])
    await DB.saveItem({ id: uid(), kind: 'tx', freq, brand, model, channel: ch, battery: bat, note: '', createdAt: Date.now() }, true);
}

/* ================= router ================= */
function go(hash, replace) {
  // navigatie door de app zelf (bv. na bewaren): geen waarschuwing
  if (location.hash !== hash) state.skipGuard = true;
  replace ? location.replace(hash) : (location.hash = hash); if (location.hash === hash) render();
}
/* ---------- waarschuwing bij niet-bewaarde wijzigingen ---------- */
const isDirty = () => !!(state.guard && state.guard());
const askLeave = () => confirmSheet('Wijzigingen niet bewaard', 'Je hebt iets gewijzigd maar nog niet bewaard. Wil je deze pagina verlaten zonder te bewaren?', 'Niet bewaren', true, 'Verder bewerken');
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || a.closest('.sheet') || !isDirty()) return;
  e.preventDefault(); e.stopPropagation();
  askLeave().then(ok => { if (ok) { state.guard = null; state.skipGuard = true; location.hash = a.getAttribute('href'); } });
}, true);
window.addEventListener('beforeunload', e => { if (isDirty()) { e.preventDefault(); e.returnValue = ''; } });
let lastHash = location.hash;
function render(keepScroll) {
  if (Sync.enabled && !Sync.user) { $('#sheet-root').innerHTML = ''; return viewLogin(); }
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const h = path.split('/'), query = Object.fromEntries(new URLSearchParams(qs || ''));
  const y = scrollY;
  $('#sheet-root').innerHTML = '';
  if (h[0] !== 'nieuw' && h[0] !== 'register') state.fromRegIn = null;
  state.guard = null;
  if (h[0] !== 'aankoop') state.pd = null;
  if (h[0] !== 'register') state.rd = null;
  route(h, query);
  window.scrollTo(0, keepScroll === true ? y : 0);
}
function route(h, query) {
  switch (h[0]) {
    case 'vogels': return viewBirds();
    case 'nieuw': return viewEdit(null);
    case 'archief': return viewArchive();
    case 'vogel':
      if (!h[1]) return viewBirds();
      if (h[2] === 'gegevens') return viewInfo(h[1]);
      if (h[2] === 'bewerk') return viewEdit(h[1]);
      if (h[2] === 'gewicht') return viewWeights(h[1], query.van === 'gewicht' ? '#/gewicht' : undefined);
      if (h[2] === 'rapport') return viewReport(h[1]);
      return viewHub(h[1]);
    case 'voeding':
      if (h[1] === 'overzicht') return viewFeedOverview(query);
      if (h[1] === 'aankopen') return viewPurchases();
      if (h[1] === 'voorraad') return viewStock();
      if (h[1] === 'soorten') return viewFoods();
      if (h[1] === 'snel') return viewFeedQuick();
      return viewFeedDay();
    case 'aankoop': return viewPurchase(h[1]);
    case 'inventaris':
      if (h[1] === 'koppelen') return viewLinkBirds();
      if (h[1] === 'adresboek') return viewContacts();
      return viewRegister();
    case 'register': return viewRegLine(h[1]);
    case 'gewicht': return viewWeighIn();
    case 'instellingen': return viewSettings();
    case 'zenders': return viewTx();
  }
  viewHome();
}
window.addEventListener('hashchange', () => {
  if (!state.skipGuard && isDirty()) {
    const target = location.hash;
    history.replaceState(null, '', lastHash || '#/');
    askLeave().then(ok => { if (ok) { state.guard = null; state.skipGuard = true; location.hash = target; } });
    return;
  }
  state.skipGuard = false; lastHash = location.hash; render();
});

function viewLogin() {
  app.innerHTML = `<section class="hero-home leather" style="padding-bottom:30px">${Brand.html()}<div class="stitch"></div></section>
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
      await Sync.run(); await migrate(); go('#/', true); render(); startSyncLoop();
    } catch (err) {
      toast(/Invalid login/i.test(err.message) ? 'E-mail of wachtwoord klopt niet' : 'Aanmelden mislukt – ben je online?');
      btn.disabled = false; btn.textContent = 'Aanmelden';
    }
  };
}

let loopStarted = false;
function startSyncLoop() {
  if (loopStarted || !Sync.user) return; loopStarted = true;
  setInterval(() => Sync.run(), 60000);
  window.addEventListener('online', () => Sync.run());
  window.addEventListener('offline', () => Sync.setStatus('offline'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { Sync.run(); if ($('#hw')) HomeWeather.refresh(); } });
  Sync.sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT') { Sync.user = null; render(); } });
}

(async () => {
  await DB.open(); await DB.load();
  Sync.init(); await Sync.session().catch(() => null);
  if (!Sync.enabled && !DB.birds.length && new URLSearchParams(location.search).has('demo')) await seedDemo();
  await migrate();
  render();
  if (Sync.user) { Sync.run(); startSyncLoop(); }
  else Weather.fill();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !CFG.noServiceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
