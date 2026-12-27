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

/* ================= views: start, vogels ================= */
const app = $('#app');
let state = { range: '3m' };

function sortedBirds(list) {
  const order = DB.settings().order || [];
  const pos = id => { const i = order.indexOf(id); return i < 0 ? 1e6 : i; };
  return [...list].sort((a, b) => pos(a.id) - pos(b.id) || a.name.localeCompare(b.name, 'nl'));
}
const activeBirds = () => sortedBirds(DB.birds.filter(b => !b.archived));

function viewHome() {
  const birds = activeBirds();
  const pendingReg = DB.items.filter(x => (x.kind === 'regin' || x.kind === 'regout') && x.status === 'pending').length;
  const today = todayISO();
  const fedToday = birds.filter(b => DB.item(feedId(today, b.id))).length;
  const weighedToday = birds.filter(b => DB.weightsOf(b.id).some(w => w.date === today)).length;
  const tile = (href, ic, cls, title, sub, badge) => `<a class="home-tile" href="${href}">
      ${badge ? `<span class="badge">${badge}</span>` : ''}
      <div class="hic ${cls}">${ic}</div><b>${title}</b><span>${sub}</span></a>`;
  app.innerHTML = `
    <section class="hero-home leather big">
      <img src="icons/logo-light.png" alt="Valkerij Halcón">
      <div class="actions">${Sync.user ? `<span id="syncdot" class="syncdot ${Sync.status}"></span>` : ''}<button class="iconbtn" id="menu" aria-label="Menu">${I.more}</button></div>
      <div class="stitch"></div>
    </section>
    <main>
      <div class="home-grid">
        ${tile('#/vogels', I.bird, 'c1', 'Vogels', birds.length ? `${birds.length} ${birds.length === 1 ? 'vogel' : 'vogels'} · gewicht, gegevens` : 'Eerste vogel toevoegen')}
        ${tile('#/voeding', I.bowl, 'c2', 'Voeding', birds.length ? (fedToday === birds.length ? 'Vandaag ingevuld ✓' : `Vandaag: ${fedToday}/${birds.length} ingevuld`) : 'Dagboek, kosten, voorraad')}
        ${tile('#/inventaris', I.book, 'c3', 'Inventaris', 'Registers binnenkomst & vertrek', pendingReg ? `${pendingReg} te bevestigen` : '')}
        ${tile('#/gewicht', I.weigh, 'c4', 'Gewicht', birds.length ? (weighedToday === birds.length ? 'Vandaag gewogen ✓' : `Vandaag: ${weighedToday}/${birds.length} gewogen`) : 'Vogels wegen')}
      </div>
      ${birds.length ? `<div class="section-title" style="margin-top:22px">Laatste gewichten</div>
        <div class="mini-list">${birds.map(b => { const { last, prev } = latest(b.id); const z = last && zoneStatus(b, last.grams);
          return `<a class="mini" href="#/vogel/${b.id}/gewicht"><img src="${photoSrc(b)}" alt=""><b>${esc(b.name)}</b>
            <span class="mw">${last ? `${fmtNum(last.grams)} g` : '–'}</span>${z ? `<span class="zone-dot ${z.cls} only"></span>` : ''}<span class="when">${last ? relDay(last.date) : ''}</span></a>`; }).join('')}</div>` : ''}
    </main>`;
  $('#menu').onclick = homeMenu;
}

function homeMenu() {
  const archivedCount = DB.birds.filter(b => b.archived).length;
  const txCount = DB.list('tx').length;
  openSheet(`<div class="sh"><h2>Menu</h2><button data-x>Sluit</button></div>
    <div class="group">
      <a class="menu-item" href="#/zenders">${I.antenna} Zenders${txCount ? ` (${txCount})` : ''}</a>
      <a class="menu-item" href="#/archief">${I.archive} Archief${archivedCount ? ` (${archivedCount})` : ''}</a>
      <button class="menu-item" data-exp>${I.download} Back-up maken</button>
      <label class="menu-item">${I.upload} Back-up terugzetten<input type="file" accept=".json,application/json" hidden data-imp></label>
    </div>
    ${Sync.user ? `<div class="group"><button class="menu-item" data-sync>${I.restore} Nu synchroniseren</button><button class="menu-item" data-out>${I.upload} Afmelden</button></div>` : ''}
    ${!Sync.enabled && !DB.birds.length ? `<div class="group"><button class="menu-item" data-demo>${I.bird} Voorbeeldgegevens laden</button></div>` : ''}
    <p class="hint" style="text-align:center">${esc(Sync.label())}${Sync.user ? `<br>${esc(Sync.user.email)}` : ''}<br>Valkerij Halcón · versie ${APP_VERSION}<br>Gemaakt door Sven Beirnaert met hulp van Claude AI</p>`, (sh, close) => {
    const sy = $('[data-sync]', sh); if (sy) sy.onclick = async () => { close(); await Sync.run(); toast(Sync.status === 'ok' ? 'Gesynchroniseerd' : Sync.label()); };
    const so = $('[data-out]', sh); if (so) so.onclick = async () => { close(); if (await confirmSheet('Afmelden?', 'Je gegevens blijven online bewaard. Op dit toestel worden ze gewist tot je opnieuw aanmeldt.', 'Afmelden', false)) { await Sync.signOut(); render(); } };
    const dm = $('[data-demo]', sh); if (dm) dm.onclick = async () => { close(); await seedDemo(); render(); };
    $('[data-x]', sh).onclick = close;
    $$('a', sh).forEach(a => a.addEventListener('click', close));
    $('[data-exp]', sh).onclick = async () => { close(); await exportBackup(); };
    $('[data-imp]', sh).onchange = async e => { close(); await importBackup(e.target.files[0]); };
  });
}

function viewBirds() {
  const birds = activeBirds();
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
  app.innerHTML = topbar('Vogels', { right: birds.length > 1 ? `<button class="iconbtn" id="order" aria-label="Volgorde wijzigen">${I.sort}</button>` : '' }) + `<main>
      ${birds.length ? `<div class="section-title">Mijn vogels · ${birds.length}</div><div class="bird-list">${cards}</div>`
      : `<div class="empty"><img src="icons/placeholder.png" style="width:120px;margin:0 auto;border-radius:50%"><h2>Nog geen vogels</h2><p>Tik op <b>Nieuwe vogel</b> om je eerste vogel toe te voegen.</p></div>`}
      ${archivedCount ? `<a href="#/archief" class="btn secondary" style="margin-top:18px">${I.archive} Archief (${archivedCount})</a>` : ''}
    </main>
    <a class="fab leather" href="#/nieuw">${I.plus} Nieuwe vogel</a>`;
  const o = $('#order'); if (o) o.onclick = orderSheet;
}

function orderSheet() {
  let ids = activeBirds().map(b => b.id);
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>Volgorde</h2><button data-ok style="font-weight:700">Bewaar</button></div>
    <p class="hint" style="padding:0 4px 10px">Verplaats de vogels met de pijltjes. Deze volgorde geldt overal in de app.</p>
    <div class="group" id="ol"></div>`, (sh, close) => {
    const draw = () => {
      $('#ol', sh).innerHTML = ids.map((id, i) => { const b = DB.bird(id); return `<div class="order-row">
        <img src="${photoSrc(b)}" alt=""><b>${esc(b.name)}</b>
        <button class="obtn" data-u="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Omhoog">${I.up}</button>
        <button class="obtn" data-d="${i}" ${i === ids.length - 1 ? 'disabled' : ''} aria-label="Omlaag">${I.down}</button></div>`; }).join('');
      $$('[data-u]', sh).forEach(b => b.onclick = () => { const i = +b.dataset.u; [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; draw(); });
      $$('[data-d]', sh).forEach(b => b.onclick = () => { const i = +b.dataset.d; [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; draw(); });
    };
    draw();
    $('[data-x]', sh).onclick = close;
    $('[data-ok]', sh).onclick = async () => {
      const s = DB.settings(); const rest = (s.order || []).filter(id => !ids.includes(id));
      s.order = [...ids, ...rest]; await DB.saveSettings(s); close(); toast('Volgorde bewaard'); render();
    };
  });
}

function viewArchive() {
  const birds = DB.birds.filter(b => b.archived).sort((a, b) => a.name.localeCompare(b.name, 'nl'));
  app.innerHTML = topbar('Archief', { back: '#/vogels' }) + `<main>
    ${birds.length ? `<div class="bird-list">${birds.map(b => `<a class="bird-card" href="#/vogel/${b.id}">
      <div class="ph"><img src="${photoSrc(b)}" alt=""></div>
      <div class="meta"><div class="name">${esc(b.name)}</div><div class="species">${esc(b.species || '')}</div>
      <div class="wrow"><span class="when">Gearchiveerd ${b.archivedAt ? fmtDate(b.archivedAt) : ''}${b.archiveReason ? ' · ' + esc(b.archiveReason) : ''}</span></div></div>
      <span class="chev">${I.chev}</span></a>`).join('')}</div>`
      : `<div class="empty"><h2>Archief is leeg</h2><p>Vogels die je archiveert (verkocht, overleden…) komen hier terecht.</p></div>`}
  </main>`;
}

function viewHub(id) {
  const b = DB.bird(id); if (!b) return go('#/vogels');
  const { last, all } = latest(id);
  const z = last && zoneStatus(b, last.grams);
  app.innerHTML = topbar(b.name, { back: b.archived ? '#/archief' : '#/vogels' }) + `<main>
    <div class="hub-photo"><img src="${photoSrc(b)}" alt=""><div class="shade"></div>
      <div class="cap"><h2>${esc(b.name)}</h2><p>${esc(b.species || '')}${b.latin ? ` · <i>${esc(b.latin)}</i>` : ''}</p></div></div>
    ${b.archived ? `<div class="archived-banner" style="margin-top:14px">Deze vogel staat in het archief${b.archiveReason ? ` (${esc(b.archiveReason)})` : ''}.</div>` : ''}
    <div class="hub-stats">
      <div class="stat"><b>${last ? fmtNum(last.grams) + ' g' : '–'}</b><span>${last ? relDay(last.date) : 'gewicht'}</span></div>
      <div class="stat"><b>${b.zoneMin && b.zoneMax ? `${b.zoneMin}–${b.zoneMax}` : '–'}</b><span>vlieggewicht</span></div>
      <div class="stat"><b>${ageText(b.birthDate) || '–'}</b><span>leeftijd</span></div>
    </div>
    <div class="tiles">
      <a class="tile" href="#/vogel/${id}/gegevens"><div class="ic c1">${I.info}</div><div class="tx"><b>Algemene gegevens</b><span>Gegevens, documenten, register</span></div>${I.chev}</a>
      <a class="tile" href="#/vogel/${id}/gewicht"><div class="ic c2">${I.scale}</div><div class="tx"><b>Gewichtsregistratie</b><span>${all.length ? `${all.length} metingen${z ? ' · ' + z.label.toLowerCase() : ''}` : 'Eerste meting toevoegen'}</span></div>${I.chev}</a>
      <a class="tile" href="#/voeding/overzicht?vogel=${id}"><div class="ic c4">${I.bowl}</div><div class="tx"><b>Voeding</b><span>Wat en hoeveel gegeten</span></div>${I.chev}</a>
      <a class="tile" href="#/vogel/${id}/rapport"><div class="ic c3">${I.pdf}</div><div class="tx"><b>Rapport exporteren</b><span>PDF met grafiek of lijst</span></div>${I.chev}</a>
    </div></main>`;
}

const DOC_TYPES = ['Overdrachtsverklaring', 'CITES-certificaat', 'Chip-identificatie', 'Ringcertificaat', 'Dierenartsattest', 'Factuur'];
function docsHTML(bid, editable) {
  const docs = DB.list('doc').filter(d => d.birdId === bid).sort((a, c) => (c.date || '').localeCompare(a.date || ''));
  return docs.map(d => `<button type="button" class="docrow" data-doc="${d.id}"><span class="dic">${d.file && d.file.type === 'application/pdf' ? I.pdf : I.camera}</span>
    <span class="dt"><b>${esc(d.type || 'Document')}</b><span>${[d.date ? fmtDate(d.date) : '', d.description].filter(Boolean).map(esc).join(' · ')}</span></span>${editable ? I.edit.replace('<svg', '<svg width="18" height="18"') : I.chev}</button>`).join('')
    + (editable ? `<button type="button" class="menu-item small" id="adddoc">${I.plus} Document toevoegen (foto of PDF)</button>`
      : docs.length ? '' : '<div class="row"><span class="k">Nog geen documenten · toevoegen via Bewerk</span></div>');
}
function viewInfo(id) {
  const b = DB.bird(id); if (!b) return go('#/vogels');
  const row = (k, v) => v ? `<div class="row"><span class="k">${k}</span><span class="v">${v}</span></div>` : '';
  const docs = DB.list('doc').filter(d => d.birdId === id).sort((a, c) => (c.date || '').localeCompare(a.date || ''));
  const rin = DB.list('regin').find(r => r.birdId === id), rout = DB.list('regout').find(r => r.birdId === id);
  const regRow = (r, lbl) => `<a class="row linkrow" href="#/register/${r.id}"><span class="k">${lbl}</span><span class="v">${r.status === 'pending' ? '<span class="pill warn">te bevestigen</span>' : `N° ${esc(r.nr)} · ${fmtDate(r.date)}`} ${I.chev}</span></a>`;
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
      ${row('Ring-/chipnummer', esc(b.ring))}${row('Herkomst / kweker', esc(b.origin))}${row('CITES / registratie', esc(b.cites))}${row('Bijlage CITES', b.annex ? 'Bijlage ' + esc(b.annex) : '')}
      ${!b.ring && !b.origin && !b.cites && !b.annex ? '<div class="row"><span class="k">Nog niets ingevuld</span></div>' : ''}
    </div>
    <div class="group"><h3>Register</h3>
      ${rin ? regRow(rin, 'Binnenkomst') : `<div class="row"><span class="k">Nog niet gekoppeld aan het register</span></div>`}
      ${rout ? regRow(rout, 'Vertrek') : ''}
      ${!rin ? `<button class="menu-item small" id="linkreg">${I.link} Koppelen aan een registerregel</button>` : ''}
    </div>
    <div class="group"><h3>Documenten</h3>
      ${docsHTML(id, false)}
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
  const u = $('#unarch'); if (u) u.onclick = async () => {
    b.archived = false; delete b.archivedAt; delete b.archiveReason; await DB.saveBird(b);
    const p = DB.list('regout').find(r => r.birdId === b.id && r.status === 'pending'); if (p) await DB.deleteItem(p.id);
    toast('Teruggezet'); render();
  };
  const d = $('#del'); if (d) d.onclick = async () => {
    if (await confirmSheet(`${b.name} verwijderen?`, 'Alle gegevens, metingen, voeding en documenten van deze vogel worden definitief gewist. Bevestigde registerregels blijven bewaard; voorstellen die nog niet bevestigd zijn, worden mee verwijderd. Dit kan niet ongedaan gemaakt worden.', 'Definitief verwijderen')) {
      for (const doc of DB.list('doc').filter(x => x.birdId === b.id)) if (doc.file) await Files.remove(doc.file);
      for (const r of DB.items.filter(x => (x.kind === 'regin' || x.kind === 'regout') && x.birdId === b.id)) {
        if (r.status === 'pending') await DB.deleteItem(r.id); // voorstel, nog niet in het register
        else { r.birdId = ''; r.birdName = b.name; await DB.saveItem(r); }
      }
      await DB.deleteBird(b.id); toast('Verwijderd'); go('#/archief');
    }
  };
  $$('[data-doc]').forEach(x => x.onclick = () => { const d = DB.item(x.dataset.doc); if (d && d.file) Files.open(d.file); });
  const lr = $('#linkreg'); if (lr) lr.onclick = () => linkBirdSheet(b);
}

function docSheet(b, d, onDone) {
  const after = () => onDone ? onDone() : render();
  const isNew = !d;
  d = d ? { ...d } : { id: uid(), kind: 'doc', birdId: b.id, type: 'Overdrachtsverklaring', date: todayISO(), description: '' };
  const custom = d.type && !DOC_TYPES.includes(d.type);
  let picked = null;
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${isNew ? 'Nieuw document' : 'Document'}</h2><button data-ok style="font-weight:700">Bewaar</button></div>
    <form class="form" id="df" autocomplete="off">
      <div class="group">
        <label class="field"><span>Soort document</span><select name="type">${DOC_TYPES.map(t => `<option ${t === d.type ? 'selected' : ''}>${t}</option>`).join('')}<option value="__andere" ${custom ? 'selected' : ''}>Andere…</option></select></label>
        <label class="field" id="othertype" ${custom ? '' : 'hidden'}><span>Welk document?</span><input name="other" value="${custom ? esc(d.type) : ''}" placeholder="bv. Kweekverklaring"></label>
        <label class="field"><span>Datum</span><input name="date" type="date" value="${esc(d.date)}"></label>
        <label class="field"><span>Omschrijving</span><input name="description" value="${esc(d.description)}" placeholder="bv. nummer of uitgever"></label>
      </div>
      <div class="group">
        ${d.file ? `<button type="button" class="menu-item" data-open>${d.file.type === 'application/pdf' ? I.pdf : I.camera} Openen: ${esc(d.file.name)}</button>` : ''}
        <label class="menu-item">${I.camera} ${d.file ? 'Ander bestand kiezen' : 'Foto nemen of kiezen'}<input type="file" accept="image/*" hidden data-img></label>
        <label class="menu-item">${I.pdf} PDF kiezen<input type="file" accept="application/pdf,.pdf" hidden data-pdf></label>
        <div class="hint" id="fname" style="padding-top:8px">${d.file ? '' : 'Nog geen bestand gekozen'}</div>
      </div>
      ${isNew ? '' : `<button type="button" class="btn danger" data-del>${I.trash} Document verwijderen</button>`}
    </form>`, (sh, close) => {
    const f = $('#df', sh);
    $('[data-x]', sh).onclick = close;
    f.type.onchange = () => { $('#othertype', sh).hidden = f.type.value !== '__andere'; if (f.type.value === '__andere') f.other.focus(); };
    const pick = async e => {
      try { picked = await Files.prepare(e.target.files[0]); $('#fname', sh).textContent = picked ? `Gekozen: ${picked.name}` : ''; }
      catch (err) { toast(err.message); }
    };
    $('[data-img]', sh).onchange = pick; $('[data-pdf]', sh).onchange = pick;
    const op = $('[data-open]', sh); if (op) op.onclick = () => Files.open(d.file);
    $('[data-ok]', sh).onclick = async () => {
      if (!picked && !d.file) { toast('Kies eerst een foto of PDF'); return; }
      const btn = $('[data-ok]', sh); btn.disabled = true; btn.textContent = 'Bezig…';
      try {
        if (picked) { const old = d.file; d.file = await Files.put(picked.blob, picked.name); if (old) Files.remove(old); }
        d.type = f.type.value === '__andere' ? (f.other.value.trim() || 'Document') : f.type.value; d.date = f.date.value; d.description = f.description.value.trim();
        await DB.saveItem(d); close(); toast('Document bewaard'); after();
      } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = 'Bewaar'; }
    };
    const dl = $('[data-del]', sh);
    if (dl) dl.onclick = async () => {
      close();
      if (await confirmSheet('Document verwijderen?', 'Het bestand wordt definitief gewist.', 'Verwijderen')) {
        if (d.file) await Files.remove(d.file); await DB.deleteItem(d.id); toast('Verwijderd'); after();
      }
    };
  });
}

const ARCHIVE_REASONS = ['Verkocht', 'Overleden', 'Overgedragen', 'Weggegeven', 'Vermist', 'Andere'];
function archiveSheet(b) {
  let reason = 'Verkocht';
  openSheet(`<div class="sh"><h2>${esc(b.name)} archiveren</h2><button data-x>Annuleer</button></div>
    <p style="margin:0 4px 12px;color:var(--muted);line-height:1.45">De vogel verdwijnt uit de lijst. Alle gegevens blijven bewaard in het archief. De app maakt een regel klaar voor het <b>register van vertrek</b>, die je daarna nakijkt en bevestigt.</p>
    <div class="chips" style="padding:0 0 12px">${ARCHIVE_REASONS.map(r => `<button class="chip ${r === reason ? 'on' : ''}" data-r="${r}">${r}</button>`).join('')}</div>
    <label class="field group" style="padding:10px 16px"><span>Datum van vertrek</span><input type="date" id="adate" value="${todayISO()}" max="${todayISO()}"></label>
    <button class="btn primary leather" data-ok>${I.archive} Archiveren</button>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
    $$('[data-r]', sh).forEach(c => c.onclick = () => { reason = c.dataset.r; $$('[data-r]', sh).forEach(x => x.classList.toggle('on', x === c)); });
    $('[data-ok]', sh).onclick = async () => {
      b.archived = true; b.archivedAt = $('#adate', sh).value || todayISO(); b.archiveReason = reason;
      await DB.saveBird(b);
      const reg = await proposeRegOut(b, reason, b.archivedAt);
      close(); toast(`${b.name} gearchiveerd`);
      go(reg ? `#/register/${reg.id}` : '#/vogels');
    };
  });
}

function viewEdit(id) {
  const isNew = !id;
  const b = isNew ? { id: uid(), name: '', sex: 'u', createdAt: Date.now() } : { ...DB.bird(id) };
  if (!isNew && !b.name) return go('#/vogels');
  const fromReg = isNew && state.fromRegIn && DB.item(state.fromRegIn);
  if (fromReg) {
    const sp = SPECIES.find(s => norm(s[1]) === norm(fromReg.species));
    Object.assign(b, { latin: fromReg.species, species: sp ? sp[0] : '', ring: fromReg.ident, origin: fromReg.origin, cites: fromReg.cites, annex: fromReg.annex, transferDate: fromReg.date });
  } else if (isNew) state.fromRegIn = null;
  const f = (key, label, type = 'text', extra = '') => `<label class="field"><span>${label}</span><input name="${key}" type="${type}" value="${esc(b[key] ?? '')}" ${extra}></label>`;
  app.innerHTML = topbar(isNew ? 'Nieuwe vogel' : 'Bewerken', { back: isNew ? '#/vogels' : `#/vogel/${id}/gegevens`, right: `<button class="textbtn" id="save">Bewaar</button>` }) + `<main><form class="form" id="f" autocomplete="off">
    <div class="photo-pick"><div class="ph" id="ph">${b.photo ? `<img src="${b.photo}">` : I.camera}</div>
      <label>${b.photo ? 'Foto wijzigen' : 'Foto kiezen'}<input type="file" accept="image/*" hidden id="file"></label></div>
    <div class="group"><h3>Vogel</h3>
      ${f('name', 'Naam *', 'text', 'required autocapitalize="words"')}
      <div class="field sug-wrap"><span>Soort</span><input name="species" value="${esc(b.species ?? '')}" placeholder="begin te typen, bv. Woe…" autocomplete="off" autocapitalize="sentences"><div class="suggest" id="sugg" hidden></div></div>
      ${f('latin', 'Latijnse naam', 'text', 'placeholder="bv. Parabuteo unicinctus"')}
      <div class="field"><span>Geslacht</span><div class="seg" id="sex">${Object.entries({ f: 'Wijfje', m: 'Tarsel', u: 'Onbekend' }).map(([k, v]) => `<button type="button" data-v="${k}" class="${b.sex === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="two">${f('birthDate', 'Geboortedatum', 'date')}${f('transferDate', 'Datum overdracht', 'date')}</div>
    </div>
    <div class="group"><h3>Vlieggewicht (zone)</h3>
      <div class="two">${f('zoneMin', 'Minimum (g)', 'number', 'inputmode="numeric" placeholder="bv. 850"')}${f('zoneMax', 'Maximum (g)', 'number', 'inputmode="numeric" placeholder="bv. 870"')}</div>
      <div class="hint">Wordt als groene band in de grafiek getoond.</div>
    </div>
    <div class="group"><h3>Identificatie & herkomst</h3>
      ${f('ring', 'Ring-/chipnummer')}${f('origin', 'Herkomst / kweker', 'text', 'list="contacts-list" placeholder="naam, adres, land – of Eigen Kweek"')}${f('cites', 'CITES- / registratienummer')}
      <div class="field"><span>Bijlage CITES (Verordening 338/97)</span><div class="seg" id="annex">${['A', 'B', ''].map(k => `<button type="button" data-v="${k}" class="${(b.annex || '') === k ? 'on' : ''}">${k ? 'Bijlage ' + k : 'Onbekend'}</button>`).join('')}</div></div>
    </div>
    <div class="group"><h3>Documenten</h3><div id="docs">${isNew ? '<div class="row"><span class="k">Documenten toevoegen kan na het bewaren van de nieuwe vogel.</span></div>' : docsHTML(b.id, true)}</div></div>
    <div class="group"><h3>Notities</h3><label class="field"><textarea name="notes" rows="4" placeholder="Karakter, training, gezondheid…">${esc(b.notes || '')}</textarea></label></div>
    ${isNew ? '<p class="hint" style="padding:0 6px">Na het bewaren maakt de app een regel klaar voor het <b>register van binnenkomst</b>, die je nakijkt en bevestigt.</p>' : ''}
    <div class="btn-row"><button class="btn primary leather" type="submit">Bewaren</button></div>
    ${contactsDatalist()}
  </form></main>`;
  const form = $('#f');
  $('#file').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try { b.photo = await readImage(file); $('#ph').innerHTML = `<img src="${b.photo}">`; }
    catch (err) { toast(err.message); }
  };
  const bindDocs = () => {
    if (isNew) return;
    const bird = DB.bird(b.id);
    const redraw = () => { $('#docs').innerHTML = docsHTML(b.id, true); bindDocs(); };
    $('#adddoc').onclick = () => docSheet(bird, null, redraw);
    $$('#docs [data-doc]').forEach(x => x.onclick = () => docSheet(bird, DB.item(x.dataset.doc), redraw));
  };
  bindDocs();
  $$('#sex button').forEach(btn => btn.onclick = () => { b.sex = btn.dataset.v; $$('#sex button').forEach(x => x.classList.toggle('on', x === btn)); });
  $$('#annex button').forEach(btn => btn.onclick = () => { b.annex = btn.dataset.v; $$('#annex button').forEach(x => x.classList.toggle('on', x === btn)); });
  // suggesties bij het typen: eerst soorten die zo beginnen, dan soorten met een woord dat zo begint
  const sugg = $('#sugg');
  const showSugg = () => {
    const q = form.species.value.trim().toLowerCase();
    if (!q) { sugg.hidden = true; return; }
    const starts = SPECIES.filter(s => s[0].toLowerCase().startsWith(q));
    const words = SPECIES.filter(s => !starts.includes(s) && s[0].toLowerCase().split(/[\s×-]+/).some(w => w.startsWith(q)));
    const list = [...starts, ...words];
    if (!list.length || (list.length === 1 && list[0][0].toLowerCase() === q)) { sugg.hidden = true; return; }
    sugg.innerHTML = list.map(s => `<button type="button" data-sp="${esc(s[0])}"><b>${esc(s[0])}</b><i>${esc(s[1])}</i></button>`).join('');
    sugg.hidden = false;
    $$('[data-sp]', sugg).forEach(x => {
      x.onmousedown = e => e.preventDefault();
      x.onclick = () => { const m = SPECIES.find(s => s[0] === x.dataset.sp); form.species.value = m[0]; form.latin.value = m[1]; sugg.hidden = true; };
    });
  };
  form.species.addEventListener('input', showSugg);
  form.species.addEventListener('focus', showSugg);
  form.species.addEventListener('blur', () => setTimeout(() => { sugg.hidden = true; }, 150));
  form.species.addEventListener('change', () => {
    const m = SPECIES.find(s => s[0].toLowerCase() === form.species.value.trim().toLowerCase());
    if (m) { form.species.value = m[0]; form.latin.value = m[1]; }
  });
  const save = async e => {
    e && e.preventDefault();
    const fd = new FormData(form);
    for (const k of ['name', 'species', 'latin', 'birthDate', 'transferDate', 'zoneMin', 'zoneMax', 'ring', 'origin', 'cites', 'notes']) b[k] = (fd.get(k) || '').toString().trim();
    if (!b.name) { toast('Geef de vogel een naam'); form.name.focus(); return; }
    for (const k of ['zoneMin', 'zoneMax']) b[k] = b[k] ? Math.round(+b[k]) : '';
    if (b.zoneMin && b.zoneMax && b.zoneMin > b.zoneMax) [b.zoneMin, b.zoneMax] = [b.zoneMax, b.zoneMin];
    await DB.saveBird(b); await rememberContact(b.origin);
    if (isNew) {
      const s = DB.settings(); s.order = [...(s.order || []).filter(x => x !== b.id), b.id]; await DB.saveSettings(s);
      const pre = state.fromRegIn && DB.item(state.fromRegIn); state.fromRegIn = null;
      if (pre && !pre.birdId) { pre.birdId = b.id; await DB.saveItem(pre); toast('Bewaard en gekoppeld aan het register'); return go(`#/vogel/${b.id}`, true); }
      const reg = await proposeRegIn(b);
      toast('Bewaard'); return go(reg ? `#/register/${reg.id}` : `#/vogel/${b.id}`, true);
    }
    toast('Bewaard'); go(`#/vogel/${b.id}/gegevens`, true);
  };
  form.onsubmit = save; $('#save').onclick = save;
  const snap = () => JSON.stringify([[...new FormData(form)].filter(([k]) => k !== 'species' || true), b.sex, b.annex || '', (b.photo || '').length]);
  const start = snap();
  state.guard = () => snap() !== start;
}

/* ================= gewicht ================= */
const RANGES = { '1m': ['1 mnd', 30], '3m': ['3 mnd', 91], '1j': ['1 jaar', 365], 'all': ['Alles', null] };
/** alle vogels onder elkaar: tik op een vogel om meteen een meting in te geven */
function viewWeighIn() {
  const birds = activeBirds(), today = todayISO();
  app.innerHTML = topbar('Gewicht', { back: '#/' }) + `<main>
    ${birds.length ? `<p class="hint" style="padding:0 4px 12px">Tik op een vogel om een meting in te geven.</p>
      <div class="weigh-list">${birds.map(b => {
        const { last, prev } = latest(b.id), z = last && zoneStatus(b, last.grams);
        return `<div class="weigh-card"><button class="wc-main" data-w="${b.id}" aria-label="Nieuwe meting voor ${esc(b.name)}">
            <img src="${photoSrc(b)}" alt="">
            <span class="wc-t"><b>${esc(b.name)}</b>
              ${last ? `<span class="wc-g"><strong>${fmtNum(last.grams)} g</strong>${deltaHTML(last, prev)}</span>
              <span class="wc-s">${last.date === today ? `<span class="pill ok">${I.check} vandaag gewogen</span>` : relDay(last.date)}${z ? `<span class="zone-dot ${z.cls}">${z.label}</span>` : ''}</span>`
              : '<span class="wc-s">Nog geen metingen</span>'}</span>
            <span class="wc-add">${I.plus}</span></button>
          <a class="wc-chart" href="#/vogel/${b.id}/gewicht?van=gewicht" aria-label="Grafiek en metingen van ${esc(b.name)}">${I.scale}</a></div>`;
      }).join('')}</div>`
      : `<div class="empty"><h2>Nog geen vogels</h2><p>Voeg eerst een vogel toe bij <b>Vogels</b>.</p></div>`}
  </main>`;
  $$('[data-w]').forEach(x => x.onclick = () => weightSheet(DB.bird(x.dataset.w)));
}
function viewWeights(id, back = `#/vogel/${id}`) {
  const b = DB.bird(id); if (!b) return go('#/vogels');
  const all = DB.weightsOf(id);
  const days = RANGES[state.range][1];
  const from = days ? addDays(todayISO(), -days) : (all[0] && all[0].date);
  const shown = all.filter(w => !from || w.date >= from);
  const { last, prev } = latest(id);
  const z = last && zoneStatus(b, last.grams);
  const ch = chartSVG(shown, { zoneMin: b.zoneMin, zoneMax: b.zoneMax, from: days ? from : undefined, to: days ? todayISO() : undefined });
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
      <div class="extra"><div class="feed wx">${w.weather ? esc(weatherText(w.weather)) : '<span class="muted">weer wordt opgehaald…</span>'}</div>${w.note ? `<div class="note">${I.note}<span>${esc(w.note)}</span></div>` : ''}</div>
    </button>`;
  }
  if (curMonth) list += '</div>';
  app.innerHTML = topbar(`Gewicht · ${b.name}`, { back }) + `<main>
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
  ${b.archived ? '' : `<button class="fab leather" id="add">${I.plus} Meting</button>`}`;
  $$('[data-r]').forEach(btn => btn.onclick = () => { state.range = btn.dataset.r; viewWeights(id, back); });
  const add = $('#add'); if (add) add.onclick = () => weightSheet(b);
  $$('.m').forEach(m => m.onclick = () => weightSheet(b, DB.weights.find(w => w.id === m.dataset.id)));
  const svg = $('#cw svg'), tip = $('#tip');
  if (svg && ch.pts.length) {
    const show = ev => {
      const r = svg.getBoundingClientRect(), k = ch.W / r.width;
      const cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) * k;
      let best = ch.pts[0]; for (const p of ch.pts) if (Math.abs(p.x - cx) < Math.abs(best.x - cx)) best = p;
      $('#hl', svg).innerHTML = `<line x1="${best.x}" x2="${best.x}" y1="10" y2="${ch.H - 26}" stroke="#4a2c18" stroke-width="1" stroke-dasharray="3 3"/><circle cx="${best.x}" cy="${best.y}" r="7" fill="#4a2c18" stroke="#fff" stroke-width="2"/>`;
      tip.hidden = false;
      tip.innerHTML = `<b>${fmtNum(best.w.grams)} g</b> · ${fmtDate(best.w.date, { day: 'numeric', month: 'short' })}${best.w.weather ? `<br>${esc(weatherText(best.w.weather, true))}` : ''}${best.w.note ? `<br>💬 ${esc(best.w.note.length > 34 ? best.w.note.slice(0, 32) + '…' : best.w.note)}` : ''}`;
      const left = Math.min(Math.max(best.x / k, 90), r.width - 90);
      tip.style.left = left + 'px'; tip.style.top = (best.y / k - 12) + 'px';
    };
    svg.addEventListener('touchstart', show, { passive: true });
    svg.addEventListener('touchmove', show, { passive: true });
    svg.addEventListener('click', show);
  }
}

function weightSheet(b, w) {
  const isNew = !w;
  w = w ? { ...w } : { id: uid(), birdId: b.id, date: todayISO(), grams: '', note: '', createdAt: Date.now() };
  const { last } = latest(b.id);
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${isNew ? `Meting · ${esc(b.name)}` : 'Meting'}</h2><button data-ok style="font-weight:700">Bewaar</button></div>
    <form class="form" id="wf" autocomplete="off">
      <div class="group">
        <div class="bigweight"><input name="grams" type="number" inputmode="numeric" pattern="[0-9]*" placeholder="${last ? last.grams : '0'}" value="${w.grams}"><span>g</span></div>
        <div class="zonehint">${b.zoneMin && b.zoneMax ? `Vlieggewicht ${b.zoneMin}–${b.zoneMax} g` : ''}${last && isNew ? `${b.zoneMin ? ' · ' : ''}vorige: ${fmtNum(last.grams)} g (${relDay(last.date)})` : ''}</div>
        <label class="field"><span>Datum</span><input name="date" type="date" value="${w.date}" max="${todayISO()}" required></label>
      </div>
      <div class="group">
        <label class="field"><span>Opmerking</span><textarea name="note" rows="3" placeholder="bv. goed gevlogen, wat nerveus, rui begonnen…">${esc(w.note || '')}</textarea></label>
        <div class="hint wx" style="padding-top:8px">${w.weather ? 'Weer in ' + HOME.name + ': ' + esc(weatherText(w.weather)) : `Het weer in ${HOME.name} wordt automatisch toegevoegd.`}</div>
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
      if (w.date !== f.date.value) delete w.weather;
      w.grams = g; w.date = f.date.value; w.note = f.note.value.trim(); delete w.food;
      await DB.saveWeight(w); close(); toast(isNew ? `${fmtNum(g)} g bewaard` : 'Aangepast'); render();
      Weather.fill();
    };
    f.onsubmit = save; $('[data-ok]', sh).onclick = save;
    const d = $('[data-del]', sh);
    if (d) d.onclick = async () => { await DB.deleteWeight(w.id); close(); toast('Meting verwijderd'); render(); };
  });
}

const PERIODS = { '1m': ['1 maand', 30], '3m': ['3 maanden', 91], '6m': ['6 maanden', 182], '1j': ['1 jaar', 365], 'all': ['Alles', null], 'custom': ['Zelf kiezen', null] };
function viewReport(id) {
  const b = DB.bird(id); if (!b) return go('#/vogels');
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
        <button class="check ${r.list ? 'on' : ''}" data-c="list"><span class="box">${I.check}</span><div><b>Lijst met metingen</b><span>Datum, gewicht, verschil, weer en opmerking</span></div></button>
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
    const cols = [{ t: 'Datum', w: 30 }, { t: 'Gewicht', w: 20, a: 'right' }, { t: 'Verschil', w: 18, a: 'right' }, { t: 'Weer (Hamme)', w: 62 }, { t: 'Opmerking', w: 0 }];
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
      const food = doc.splitTextToSize(weatherPlain(w.weather), cols[3].w - 4), note = doc.splitTextToSize(w.note || '', cols[4].w - 4);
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
  await shareOrDownload(doc.output('blob'), fname);
}
function weatherPlain(x) {
  if (!x) return '';
  const t = x.tmin != null ? `${Math.round(x.tmin)}–${Math.round(x.tmax)} °C` : '';
  return [wmo(x.code)[2], t, x.wind != null ? `${Math.round(x.wind)} km/u ${dirName(x.dir)}`.trim() : ''].filter(Boolean).join(', ');
}
/* ================= species list ================= */
// Roofvogels en uilen die regelmatig in de valkerij voorkomen (Nederlandse naam, Latijnse naam), alfabetisch
const SPECIES = [
  ['Afrikaanse oehoe', 'Bubo africanus'], ['Canadese oehoe', 'Bubo virginianus'], ['Amerikaanse torenvalk', 'Falco sparverius'],
  ['Amerikaanse zeearend', 'Haliaeetus leucocephalus'], ['Aplomadovalk', 'Falco femoralis'], ['Arendbuizerd', 'Buteo rufinus'],
  ['Augurbuizerd', 'Buteo augur'], ['Barbarijse valk', 'Falco pelegrinoides'], ['Bateleur', 'Terathopius ecaudatus'],
  ['Bengaalse oehoe', 'Bubo bengalensis'], ['Boomvalk', 'Falco subbuteo'], ['Bosuil', 'Strix aluco'], ['Briluil', 'Pulsatrix perspicillata'],
  ['Europese buizerd', 'Buteo buteo'], ['Coopers havik', 'Accipiter cooperii'], ['Dwergooruil', 'Otus scops'], ['Dwerguil', 'Glaucidium passerinum'],
  ['Gestreepte bosuil', 'Strix varia'], ['Giervalk', 'Falco rusticolus'], ['Havik', 'Accipiter gentilis'], ['Havikarend', 'Aquila fasciata'],
  ['Holenuil', 'Athene cunicularia'], ['Hybride valk', 'Falco hybrid'],
  ['Kaapse oehoe', 'Bubo capensis'], ['Kaffers arend', 'Aquila verreauxii'], ['Keizerarend', 'Aquila heliaca'], ['Kerkuil', 'Tyto alba'],
  ['Koningsbuizerd', 'Buteo regalis'], ['Kuifcaracara', 'Caracara plancus'], ['Laggarvalk', 'Falco jugger'], ['Lannervalk', 'Falco biarmicus'],
  ['Laplanduil', 'Strix nebulosa'], ['Melkuil', 'Bubo lacteus'], ['Europese oehoe', 'Bubo bubo'], ['Oeraluil', 'Strix uralensis'],
  ['Prairievalk', 'Falco mexicanus'], ['Ransuil', 'Asio otus'], ['Rode wouw', 'Milvus milvus'], ['Roodhalsvalk', 'Falco chicquera'],
  ['Roodstaartbuizerd', 'Buteo jamaicensis'], ['Ruigpootbuizerd', 'Buteo lagopus'], ['Ruigpootuil', 'Aegolius funereus'],
  ['Sakervalk', 'Falco cherrug'], ['Slechtvalk', 'Falco peregrinus'], ['Smelleken', 'Falco columbarius'], ['Sneeuwuil', 'Bubo scandiacus'],
  ['Sperwer', 'Accipiter nisus'], ['Sperweruil', 'Surnia ulula'], ['Steenarend', 'Aquila chrysaetos'], ['Steenuil', 'Athene noctua'],
  ['Steppearend', 'Aquila nipalensis'], ['Europese torenvalk', 'Falco tinnunculus'], ['Velduil', 'Asio flammeus'], ['Wigstaartarend', 'Aquila audax'],
  ['Witwangooruil', 'Ptilopsis leucotis'], ['Woestijnbuizerd', 'Parabuteo unicinctus'], ['Europese zeearend', 'Haliaeetus albicilla'], ['Afrikaanse zeearend', 'Haliaeetus vocifer'],
  ['Zwarte sperwer', 'Accipiter melanoleucus'], ['Zwarte wouw', 'Milvus migrans'], ['Chiliarend', 'Geranoaetus melanoleucus'],
].sort((a, b) => a[0].localeCompare(b[0], 'nl'));

