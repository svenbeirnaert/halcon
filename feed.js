/* Valkerij Halcón – Voeding: dagboek, voersoorten, aankopen (facturen), voorraad, overzichten */
'use strict';

const FOOD_COLORS = ['#8a5a36', '#7b9158', '#d39a45', '#a8442a', '#6b8fa3', '#c9a06a', '#4f6337', '#9c6b98', '#b5763a', '#5a3720', '#8fa874', '#e0b56e'];
const feedId = (date, birdId) => `feed_${date}_${birdId}`;
const foodsAll = () => DB.list('food').sort((a, b) => (a.name || '').localeCompare(b.name || '', 'nl'));
const foodsVisible = () => foodsAll().filter(f => !f.hidden);
const food = id => DB.item(id);
const foodName = id => (food(id) || {}).name || 'Onbekend voer';
const foodColor = id => { const i = foodsAll().findIndex(f => f.id === id); return FOOD_COLORS[(i < 0 ? 0 : i) % FOOD_COLORS.length]; };
const foodStep = id => { const f = food(id); return f && f.step ? +f.step : 0.5; };
const STEPS = [[1, 'Hele stuks'], [0.5, 'Per half'], [0.25, 'Per kwart']];
const pieceLabel = (q, name) => `${fmtQty(q)} × ${name}`;

/* ---------- berekeningen ---------- */
function linePieces(l) {
  const f = food(l.foodId); if (!f) return null;
  if (f.unit === 'kg') return l.pieceWeight > 0 ? (+l.qty * 1000) / +l.pieceWeight : null;
  return +l.qty || 0;
}
/** prijs per stuk volgens de laatste factuur op of vóór die dag */
function priceOn(foodId, date) {
  const ps = DB.list('purchase').filter(p => p.date <= date && (p.lines || []).some(l => l.foodId === foodId))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  for (const p of ps) {
    let pieces = 0, amount = 0;
    for (const l of p.lines.filter(l => l.foodId === foodId)) { const n = linePieces(l); if (n) { pieces += n; amount += +l.amount || 0; } }
    if (pieces > 0 && amount > 0) return amount / pieces;
  }
  return null;
}
function lastPieceWeight(foodId) {
  const ps = DB.list('purchase').filter(p => (p.lines || []).some(l => l.foodId === foodId && l.pieceWeight > 0))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  if (!ps.length) return '';
  return ps[0].lines.find(l => l.foodId === foodId && l.pieceWeight > 0).pieceWeight;
}
function stockOf(foodId) {
  const st = DB.list('stock').filter(s => s.foodId === foodId).sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0)).pop();
  let n = st ? +st.count : 0;
  for (const p of DB.list('purchase')) {
    if (st && !(p.date > st.date || (p.date === st.date && (p.createdAt || 0) > (st.createdAt || 0)))) continue;
    for (const l of (p.lines || []).filter(l => l.foodId === foodId)) n += linePieces(l) || 0;
  }
  for (const fd of DB.list('feed')) {
    if (st && fd.date <= st.date) continue;
    for (const it of fd.items || []) if (it.foodId === foodId) n -= +it.qty || 0;
  }
  return { pieces: n, since: st };
}

/* ---------- gemeenschappelijke kop met tabs ---------- */
const FEED_TABS = [['', 'Dagboek', I.list], ['overzicht', 'Overzicht', I.chart], ['aankopen', 'Aankopen', I.cart], ['voorraad', 'Voorraad', I.box], ['soorten', 'Voersoorten', I.food]];
function feedHead(tab) {
  return topbar('Voeding', { back: '#/' }) + `<nav class="tabs">${FEED_TABS.map(([k, l, ic]) => `<a href="#/voeding${k ? '/' + k : ''}" class="${tab === k ? 'on' : ''}">${ic}<span>${l}</span></a>`).join('')}</nav>`;
}

/* ================= dagboek ================= */
function viewFeedDay() {
  const date = state.feedDate || (state.feedDate = todayISO());
  const birds = activeBirds();
  const foods = foodsVisible();
  const isToday = date === todayISO();
  app.innerHTML = feedHead('') + `<main class="with-tabs">
    <div class="datebar">
      <button class="iconbtn dark" id="prev" aria-label="Vorige dag">${I.chevL}</button>
      <label class="dlabel"><b>${isToday ? 'Vandaag' : date === addDays(todayISO(), -1) ? 'Gisteren' : esc(fmtDate(date, { weekday: 'long' }))}</b>
        <span>${esc(fmtDate(date, { day: 'numeric', month: 'long', year: 'numeric' }))}</span>
        <input type="date" id="dpick" value="${date}" max="${todayISO()}"></label>
      <button class="iconbtn dark" id="next" aria-label="Volgende dag" ${isToday ? 'disabled' : ''}>${I.chevR}</button>
      <button class="today-btn" id="today" ${isToday ? 'disabled' : ''}>Vandaag</button>
    </div>
    ${!foods.length ? `<div class="empty"><h2>Nog geen voersoorten</h2><p>Maak eerst je keuzelijst met voer (kuiken, muis, rat, duif…).</p><a class="btn primary leather" href="#/voeding/soorten" style="margin-top:12px">${I.plus} Voersoorten toevoegen</a></div>`
      : !birds.length ? `<div class="empty"><h2>Nog geen vogels</h2></div>`
      : `<a class="btn primary leather" href="#/voeding/snel" style="margin-bottom:12px">${I.list} Snel invoeren voor alle vogels</a>
         <div class="feed-list">${birds.map(b => `<div class="feed-card" id="fc_${b.id}">${feedCardHTML(b, date)}</div>`).join('')}</div>
         <p class="hint" style="text-align:center;margin-top:14px">Alles wordt meteen bewaard.</p>`}
  </main>`;
  $('#prev').onclick = () => { state.feedDate = addDays(date, -1); viewFeedDay(); };
  $('#next').onclick = () => { if (!isToday) { state.feedDate = addDays(date, 1); viewFeedDay(); } };
  $('#today').onclick = () => { state.feedDate = todayISO(); viewFeedDay(); };
  $('#dpick').onchange = e => { if (e.target.value) { state.feedDate = e.target.value > todayISO() ? todayISO() : e.target.value; viewFeedDay(); } };
  birds.forEach(b => bindFeedCard(b, date));
}
function feedCardHTML(b, date) {
  const rec = DB.item(feedId(date, b.id));
  const items = rec ? rec.items || [] : [];
  const prev = DB.item(feedId(addDays(date, -1), b.id));
  const status = rec && rec.fast ? '<span class="pill moon">Vasten</span>' : items.length ? `<span class="pill ok">${I.check} ingevuld</span>` : '<span class="pill muted">niet ingevuld</span>';
  let cost = 0, unknown = false;
  for (const it of items) { const p = priceOn(it.foodId, date); p == null ? unknown = true : cost += p * it.qty; }
  return `<div class="fc-head"><img src="${photoSrc(b)}" alt=""><div class="fc-t"><b>${esc(b.name)}</b><span>${esc(b.species || '')}</span></div>${status}</div>
    ${rec && rec.fast ? `<div class="fast-note">${I.fast} ${esc(b.name)} krijgt vandaag niets.</div>` : items.map((it, i) => `<div class="fi">
      <span class="dot" style="background:${foodColor(it.foodId)}"></span><span class="fn">${esc(foodName(it.foodId))}</span>
      <button class="qb" data-m="${i}" aria-label="Minder">${I.minus}</button><span class="qv">${fmtQty(it.qty)}</span><button class="qb" data-p="${i}" aria-label="Meer">${I.plus}</button></div>`).join('')}
    ${items.length && !unknown && cost ? `<div class="fc-cost">± ${fmtEUR(cost)}</div>` : ''}
    <div class="fc-actions">
      ${rec && rec.fast ? '' : `<button class="chip act" data-add>${I.plus} Voer</button>`}
      ${prev && !(rec && (rec.items || []).length) && ((prev.items || []).length || prev.fast) ? `<button class="chip act" data-same>${I.copy} Zelfde als gisteren</button>` : ''}
      <button class="chip act ${rec && rec.fast ? 'on' : ''}" data-fast>${I.fast} Vasten</button>
    </div>`;
}
function bindFeedCard(b, date) {
  const el = $(`#fc_${b.id}`); if (!el) return;
  const get = () => { const r = DB.item(feedId(date, b.id)); return r ? { ...r, items: (r.items || []).map(x => ({ ...x })) } : { id: feedId(date, b.id), kind: 'feed', date, birdId: b.id, items: [], fast: false }; };
  const put = async r => {
    if (!r.fast && !r.items.length) { if (DB.item(r.id)) await DB.deleteItem(r.id); }
    else await DB.saveItem(r);
    el.innerHTML = feedCardHTML(b, date); bindFeedCard(b, date);
  };
  $$('[data-p]', el).forEach(x => x.onclick = () => { const r = get(); const it = r.items[+x.dataset.p]; it.qty += foodStep(it.foodId); put(r); });
  $$('[data-m]', el).forEach(x => x.onclick = () => { const r = get(); const it = r.items[+x.dataset.m]; it.qty = Math.round((it.qty - foodStep(it.foodId)) * 100) / 100; if (it.qty <= 0) r.items.splice(+x.dataset.m, 1); put(r); });
  const add = $('[data-add]', el); if (add) add.onclick = () => pickFood(b, fid => { const r = get(); r.fast = false; const it = r.items.find(i => i.foodId === fid); it ? it.qty += 1 : r.items.push({ foodId: fid, qty: 1 }); put(r); });
  const same = $('[data-same]', el); if (same) same.onclick = () => { const p = DB.item(feedId(addDays(date, -1), b.id)); const r = get(); r.items = (p.items || []).map(x => ({ ...x })); r.fast = !!p.fast; put(r); };
  $('[data-fast]', el).onclick = () => { const r = get(); r.fast = !r.fast; if (r.fast) r.items = []; put(r); };
}
function pickFood(b, cb) {
  openSheet(`<div class="sh"><h2>Voer voor ${esc(b.name)}</h2><button data-x>Sluit</button></div>
    <div class="food-pick">${foodsVisible().map(f => `<button data-f="${f.id}"><span class="dot" style="background:${foodColor(f.id)}"></span>${esc(f.name)}</button>`).join('')}</div>
    <p class="hint" style="text-align:center">Het aantal pas je daarna aan met − en + (per stuk, half of kwart, zoals ingesteld bij de voersoort).</p>
    <a class="btn secondary" href="#/voeding/soorten" style="margin-top:8px">${I.edit} Keuzelijst aanpassen</a>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
    $('a', sh).addEventListener('click', close);
    $$('[data-f]', sh).forEach(x => x.onclick = () => { close(); cb(x.dataset.f); });
  });
}

/* ================= snel invoeren: alle vogels × alle voersoorten ================= */
function viewFeedQuick() {
  const date = state.feedDate || (state.feedDate = todayISO());
  const birds = activeBirds(), foods = foodsVisible(), isToday = date === todayISO();
  if (!foods.length || !birds.length) return go('#/voeding', true);
  app.innerHTML = topbar('Snel invoeren', { back: '#/voeding', right: '<a class="textbtn" href="#/voeding">Klaar</a>' }) + `<main>
    <div class="datebar">
      <button class="iconbtn dark" id="prev" aria-label="Vorige dag">${I.chevL}</button>
      <label class="dlabel"><b>${isToday ? 'Vandaag' : date === addDays(todayISO(), -1) ? 'Gisteren' : esc(fmtDate(date, { weekday: 'long' }))}</b>
        <span>${esc(fmtDate(date, { day: 'numeric', month: 'long', year: 'numeric' }))}</span>
        <input type="date" id="dpick" value="${date}" max="${todayISO()}"></label>
      <button class="iconbtn dark" id="next" aria-label="Volgende dag" ${isToday ? 'disabled' : ''}>${I.chevR}</button>
      <button class="today-btn" id="today" ${isToday ? 'disabled' : ''}>Vandaag</button>
    </div>
    <p class="hint" style="padding:0 4px 10px">Tik op + en −: per stuk, half of kwart, zoals ingesteld bij de voersoort. Alles wordt meteen bewaard.</p>
    ${birds.map(b => `<div class="quick-card" id="qc_${b.id}">${quickCardHTML(b, date, foods)}</div>`).join('')}
    <a class="btn secondary" href="#/voeding" style="margin-top:6px">${I.check} Klaar</a>
  </main>`;
  $('#prev').onclick = () => { state.feedDate = addDays(date, -1); viewFeedQuick(); };
  $('#next').onclick = () => { if (!isToday) { state.feedDate = addDays(date, 1); viewFeedQuick(); } };
  $('#today').onclick = () => { state.feedDate = todayISO(); viewFeedQuick(); };
  $('#dpick').onchange = e => { if (e.target.value) { state.feedDate = e.target.value > todayISO() ? todayISO() : e.target.value; viewFeedQuick(); } };
  birds.forEach(b => bindQuickCard(b, date, foods));
}
function quickCardHTML(b, date, foods) {
  const rec = DB.item(feedId(date, b.id)), items = rec ? rec.items || [] : [], fast = rec && rec.fast;
  const prev = DB.item(feedId(addDays(date, -1), b.id));
  const qty = fid => { const it = items.find(i => i.foodId === fid); return it ? it.qty : 0; };
  return `<div class="qc-head"><img src="${photoSrc(b)}" alt=""><b>${esc(b.name)}</b>
      ${prev && !items.length && !fast && ((prev.items || []).length || prev.fast) ? `<button class="chip act small" data-same>${I.copy} Als gisteren</button>` : ''}
      <button class="chip act small ${fast ? 'on' : ''}" data-fast>${I.fast} Vasten</button></div>
    ${fast ? `<div class="fast-note">${I.fast} ${esc(b.name)} krijgt niets.</div>` : `<div class="qgrid">${foods.map(f => { const q = qty(f.id); return `<div class="qcell ${q ? 'has' : ''}">
      <span class="qn"><span class="dot" style="background:${foodColor(f.id)}"></span>${esc(f.name)}</span>
      <span class="qs"><button class="qb sm" data-m="${f.id}" ${q ? '' : 'disabled'} aria-label="Minder">${I.minus}</button><span class="qv">${q ? fmtQty(q) : '0'}</span><button class="qb sm" data-p="${f.id}" aria-label="Meer">${I.plus}</button></span></div>`; }).join('')}</div>`}`;
}
function bindQuickCard(b, date, foods) {
  const el = $(`#qc_${b.id}`); if (!el) return;
  const get = () => { const r = DB.item(feedId(date, b.id)); return r ? { ...r, items: (r.items || []).map(x => ({ ...x })) } : { id: feedId(date, b.id), kind: 'feed', date, birdId: b.id, items: [], fast: false }; };
  const put = async r => {
    r.items = r.items.filter(i => i.qty > 0);
    if (!r.fast && !r.items.length) { if (DB.item(r.id)) await DB.deleteItem(r.id); } else await DB.saveItem(r);
    el.innerHTML = quickCardHTML(b, date, foods); bindQuickCard(b, date, foods);
  };
  $$('[data-p]', el).forEach(x => x.onclick = () => { const r = get(); const it = r.items.find(i => i.foodId === x.dataset.p); it ? it.qty += foodStep(it.foodId) : r.items.push({ foodId: x.dataset.p, qty: 1 }); put(r); });
  $$('[data-m]', el).forEach(x => x.onclick = () => { const r = get(); const it = r.items.find(i => i.foodId === x.dataset.m); if (it) it.qty = Math.round((it.qty - foodStep(it.foodId)) * 100) / 100; put(r); });
  const same = $('[data-same]', el); if (same) same.onclick = () => { const p = DB.item(feedId(addDays(date, -1), b.id)); const r = get(); r.items = (p.items || []).map(x => ({ ...x })); r.fast = !!p.fast; put(r); };
  $('[data-fast]', el).onclick = () => { const r = get(); r.fast = !r.fast; if (r.fast) r.items = []; put(r); };
}

/* ================= voersoorten ================= */
function viewFoods() {
  const all = foodsAll(), vis = all.filter(f => !f.hidden), hid = all.filter(f => f.hidden);
  const row = f => { const st = stockOf(f.id), p = priceOn(f.id, todayISO()); return `<button class="docrow" data-f="${f.id}"><span class="dot big" style="background:${foodColor(f.id)}"></span>
    <span class="dt"><b>${esc(f.name)}</b><span>${{ 1: 'Hele stuks', 0.5: 'Per half', 0.25: 'Per kwart' }[foodStep(f.id)]} · gekocht ${f.unit === 'kg' ? 'per kg' : 'per stuk'}${p != null ? ` · ${fmtEUR(p)}/stuk` : ''}</span></span>${I.chev}</button>`; };
  app.innerHTML = feedHead('soorten') + `<main class="with-tabs">
    <div class="section-title">Keuzelijst voer · ${vis.length}</div>
    ${vis.length ? `<div class="group">${vis.map(row).join('')}</div>` : `<div class="empty"><p>Nog geen voersoorten. Tik op <b>Voersoort</b>.</p>
      <button class="btn secondary" id="std">Standaardlijst toevoegen (kuiken, muis, rat, cavia, kwartel, duif, konijn)</button></div>`}
    ${hid.length ? `<div class="section-title">Verborgen</div><div class="group">${hid.map(row).join('')}</div>` : ''}
  </main><button class="fab leather" id="add">${I.plus} Voersoort</button>`;
  $('#add').onclick = () => foodSheet();
  $$('[data-f]').forEach(x => x.onclick = () => foodSheet(DB.item(x.dataset.f)));
  const s = $('#std'); if (s) s.onclick = async () => {
    for (const [name, unit, step] of [['Kuiken', 'kg', 1], ['Muis', 'kg', 1], ['Rat', 'kg', 0.5], ['Cavia', 'kg', 0.5], ['Kwartel', 'kg', 1], ['Duif', 'stuk', 0.5], ['Konijn', 'stuk', 0.25]])
      await DB.saveItem({ id: uid(), kind: 'food', name, unit, step, hidden: false, createdAt: Date.now() }, true);
    Sync.soon(); toast('Standaardlijst toegevoegd'); render();
  };
}
function foodSheet(f) {
  const isNew = !f;
  f = f ? { ...f } : { id: uid(), kind: 'food', name: '', unit: 'stuk', step: 1, hidden: false, createdAt: Date.now() };
  if (!f.step) f.step = 0.5;
  const used = !isNew && (DB.list('feed').some(x => (x.items || []).some(i => i.foodId === f.id)) || DB.list('purchase').some(p => (p.lines || []).some(l => l.foodId === f.id)));
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${isNew ? 'Nieuwe voersoort' : 'Voersoort'}</h2><button data-ok style="font-weight:700">Bewaar</button></div>
    <form class="form" id="ff" autocomplete="off"><div class="group">
      <label class="field"><span>Naam</span><input name="name" value="${esc(f.name)}" placeholder="bv. Kuiken" autocapitalize="sentences"></label>
      <div class="field"><span>Hoe staat het op de factuur?</span><div class="seg" id="unit">${[['stuk', 'Per stuk'], ['kg', 'Per kg']].map(([k, v]) => `<button type="button" data-v="${k}" class="${f.unit === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="field"><span>Hoe wordt het gevoederd?</span><div class="seg" id="step">${STEPS.map(([k, v]) => `<button type="button" data-v="${k}" class="${+f.step === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <div class="hint" style="padding-top:8px">Kleine voederdieren (muis, kuiken…): hele stuks. Grote (rat, cavia, konijn, duif…): per half of per kwart. Bij "per kg" vul je bij elke levering het geschatte gewicht van één stuk in, zodat de app het aantal stuks kan berekenen.</div>
    </div>
    ${isNew ? '' : `<div class="group"><button type="button" class="check ${f.hidden ? 'on' : ''}" id="hid"><span class="box">${I.check}</span><div><b>Verbergen in de keuzelijst</b><span>Blijft bewaard in de overzichten</span></div></button></div>`}
    ${!isNew && !used ? `<button type="button" class="btn danger" data-del>${I.trash} Verwijderen</button>` : ''}
    </form>`, (sh, close) => {
    const fm = $('#ff', sh);
    if (isNew) setTimeout(() => fm.name.focus(), 350);
    $('[data-x]', sh).onclick = close;
    $$('#unit button', sh).forEach(b => b.onclick = () => { f.unit = b.dataset.v; $$('#unit button', sh).forEach(x => x.classList.toggle('on', x === b)); });
    $$('#step button', sh).forEach(b => b.onclick = () => { f.step = +b.dataset.v; $$('#step button', sh).forEach(x => x.classList.toggle('on', x === b)); });
    const h = $('#hid', sh); if (h) h.onclick = () => { f.hidden = !f.hidden; h.classList.toggle('on', f.hidden); };
    const save = async e => {
      e && e.preventDefault(); f.name = fm.name.value.trim();
      if (!f.name) { toast('Geef een naam'); return; }
      await DB.saveItem(f); close(); toast('Bewaard'); render();
    };
    fm.onsubmit = save; $('[data-ok]', sh).onclick = save;
    const d = $('[data-del]', sh); if (d) d.onclick = async () => { await DB.deleteItem(f.id); close(); toast('Verwijderd'); render(); };
  });
}

/* ================= aankopen ================= */
const purchaseTotal = p => (p.lines || []).reduce((a, l) => a + (+l.amount || 0), 0);
function viewPurchases() {
  const ps = DB.list('purchase').sort((a, b) => b.date.localeCompare(a.date));
  const yr = todayISO().slice(0, 4);
  const totYear = ps.filter(p => p.date.startsWith(yr)).reduce((a, p) => a + purchaseTotal(p), 0);
  app.innerHTML = feedHead('aankopen') + `<main class="with-tabs">
    ${ps.length ? `<div class="hub-stats" style="grid-template-columns:1fr 1fr;margin-top:0">
        <div class="stat"><b>${fmtEUR(totYear)}</b><span>aankopen ${yr}</span></div>
        <div class="stat"><b>${ps.filter(p => p.date.startsWith(yr)).length}</b><span>facturen ${yr}</span></div></div>
      <div class="group">${ps.map(p => `<a class="docrow" href="#/aankoop/${p.id}"><span class="dic">${p.file ? I.pdf : I.cart}</span>
        <span class="dt"><b>${fmtDate(p.date)}${p.invoiceNo ? ' · nr. ' + esc(p.invoiceNo) : ''}</b><span>${(p.lines || []).map(l => esc(foodName(l.foodId))).join(', ') || 'geen regels'}</span></span>
        <span class="amt">${fmtEUR(purchaseTotal(p))}</span>${I.chev}</a>`).join('')}</div>`
      : `<div class="empty"><h2>Nog geen aankopen</h2><p>Voeg je facturen toe. Daaruit berekent de app de prijs per stuk, de kosten per vogel en de voorraad.</p></div>`}
  </main><a class="fab leather" href="#/aankoop/nieuw">${I.plus} Factuur</a>`;
}
function viewPurchase(id) {
  const isNew = id === 'nieuw';
  const orig = isNew ? null : DB.item(id);
  if (!isNew && !orig) return go('#/voeding/aankopen');
  if (!state.pd || state.pd.key !== id) state.pd = { key: id, p: orig ? JSON.parse(JSON.stringify(orig)) : { id: uid(), kind: 'purchase', date: todayISO(), invoiceNo: '', supplier: DB.settings().supplier || '', lines: [{ foodId: '', qty: '', amount: '', pieceWeight: '' }], createdAt: Date.now() } };
  const p = state.pd.p;
  let picked = null;
  const foods = foodsAll();
  const draw = () => {
    const tot = purchaseTotal(p);
    app.innerHTML = topbar(isNew ? 'Nieuwe factuur' : 'Factuur', { back: '#/voeding/aankopen', right: '<button class="textbtn" id="save">Bewaar</button>' }) + `<main><form class="form" id="pf" autocomplete="off">
      <div class="group"><h3>Factuur</h3>
        <div class="two"><label class="field"><span>Datum</span><input name="date" type="date" value="${esc(p.date)}"></label>
        <label class="field"><span>Factuurnummer</span><input name="invoiceNo" value="${esc(p.invoiceNo)}" placeholder="optioneel"></label></div>
        <label class="field"><span>Leverancier</span><input name="supplier" value="${esc(p.supplier)}" placeholder="naam leverancier"></label>
        ${p.file ? `<button type="button" class="menu-item" id="openf">${I.pdf} Openen: ${esc(p.file.name)}</button>` : ''}
        <label class="menu-item">${I.pdf} ${p.file ? 'Andere PDF kiezen' : 'PDF van de factuur toevoegen'}<input type="file" accept="application/pdf,.pdf,image/*" hidden id="pfile"></label>
        <div class="hint" id="pfname" style="padding-top:6px"></div>
      </div>
      <div class="section-title">Regels</div>
      ${p.lines.map((l, i) => { const f = food(l.foodId), kg = f && f.unit === 'kg', n = linePieces(l), pp = n && +l.amount ? +l.amount / n : null; return `<div class="group line" data-i="${i}">
        <label class="field"><span>Voersoort</span><select data-k="foodId"><option value="">– kies –</option>${foods.map(x => `<option value="${x.id}" ${x.id === l.foodId ? 'selected' : ''}>${esc(x.name)}${x.unit === 'kg' ? ' (per kg)' : ' (per stuk)'}</option>`).join('')}</select></label>
        <div class="two"><label class="field"><span>${kg ? 'Aantal kg' : 'Aantal stuks'}</span><input data-k="qty" type="number" inputmode="decimal" step="any" value="${esc(l.qty)}" placeholder="${kg ? 'bv. 20' : 'bv. 10'}"></label>
          <label class="field"><span>Bedrag (€, incl. btw)</span><input data-k="amount" type="number" inputmode="decimal" step="any" value="${esc(l.amount)}" placeholder="0,00"></label></div>
        ${kg ? `<label class="field"><span>Geschat gewicht van 1 stuk (gram)</span><input data-k="pieceWeight" type="number" inputmode="decimal" step="any" value="${esc(l.pieceWeight)}" placeholder="bv. 30"></label>` : ''}
        <div class="line-foot"><span>${n ? `≈ ${fmtNum(Math.round(n))} stuks${pp ? ` · ${fmtEUR(pp)} per stuk` : ''}` : kg ? 'Vul kg en gewicht per stuk in' : ''}</span>
          ${p.lines.length > 1 ? `<button type="button" class="linkbtn danger" data-rm="${i}">${I.trash} regel weg</button>` : ''}</div>
      </div>`; }).join('')}
      <button type="button" class="btn secondary" id="addl">${I.plus} Regel toevoegen</button>
      <div class="total-row"><span>Totaal</span><b>${fmtEUR(tot)}</b></div>
      ${!foods.length ? `<p class="hint">Je hebt nog geen voersoorten. <a href="#/voeding/soorten" style="text-decoration:underline">Voeg ze eerst toe.</a></p>` : ''}
      <div class="btn-row"><button class="btn primary leather" type="submit">Bewaren</button>
      ${isNew ? '' : `<button type="button" class="btn danger" id="delp">${I.trash} Factuur verwijderen</button>`}</div>
    </form></main>`;
    const fm = $('#pf');
    ['date', 'invoiceNo', 'supplier'].forEach(k => fm[k].oninput = () => p[k] = fm[k].value);
    const footText = l => { const f = food(l.foodId), kg = f && f.unit === 'kg', n = linePieces(l), pp = n && +l.amount ? +l.amount / n : null;
      return n ? `≈ ${fmtNum(Math.round(n))} stuks${pp ? ` · ${fmtEUR(pp)} per stuk` : ''}` : kg ? 'Vul kg en gewicht per stuk in' : ''; };
    $$('.line').forEach(el => {
      const i = +el.dataset.i, l = p.lines[i];
      $$('[data-k]', el).forEach(inp => {
        const k = inp.dataset.k;
        const upd = () => {
          l[k] = k === 'foodId' ? inp.value : inp.value === '' ? '' : +inp.value.replace(',', '.');
          $('.line-foot span', el).textContent = footText(l); $('.total-row b').textContent = fmtEUR(purchaseTotal(p));
        };
        inp.oninput = upd;
        if (k === 'foodId') inp.onchange = () => { upd(); const f = food(l.foodId); if (f && f.unit === 'kg' && !l.pieceWeight) l.pieceWeight = lastPieceWeight(f.id); const y = scrollY; draw(); scrollTo(0, y); };
      });
    });
    $$('[data-rm]').forEach(b => b.onclick = () => { p.lines.splice(+b.dataset.rm, 1); draw(); });
    $('#addl').onclick = () => { p.lines.push({ foodId: '', qty: '', amount: '', pieceWeight: '' }); const y = scrollY; draw(); scrollTo(0, y + 200); };
    const of = $('#openf'); if (of) of.onclick = () => Files.open(p.file);
    $('#pfile').onchange = async e => { try { picked = await Files.prepare(e.target.files[0]); $('#pfname').textContent = picked ? `Gekozen: ${picked.name} (wordt opgeladen bij bewaren)` : ''; } catch (err) { toast(err.message); } };
    const save = async e => {
      e && e.preventDefault();
      const lines = p.lines.filter(l => l.foodId && +l.qty > 0);
      if (!p.date) { toast('Vul de datum in'); return; }
      if (!lines.length) { toast('Vul minstens één regel in (voersoort en aantal)'); return; }
      const bad = lines.find(l => { const f = food(l.foodId); return f && f.unit === 'kg' && !(+l.pieceWeight > 0); });
      if (bad) { toast(`Vul het gewicht per stuk in voor ${foodName(bad.foodId)}`); return; }
      const btn = $('#save'); btn.disabled = true;
      try {
        if (picked) { const old = p.file; p.file = await Files.put(picked.blob, picked.name); if (old) Files.remove(old); }
        const rec = { ...p, lines };
        await DB.saveItem(rec);
        if (p.supplier && p.supplier !== DB.settings().supplier) { const s = DB.settings(); s.supplier = p.supplier; await DB.saveSettings(s); }
        state.pd = null; toast('Factuur bewaard'); go('#/voeding/aankopen', true);
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
    fm.onsubmit = save; $('#save').onclick = save;
    const dp = $('#delp'); if (dp) dp.onclick = async () => {
      if (await confirmSheet('Factuur verwijderen?', 'De factuur en de PDF worden gewist. Prijzen en voorraad worden herberekend.', 'Verwijderen')) {
        if (orig.file) await Files.remove(orig.file); await DB.deleteItem(orig.id); state.pd = null; toast('Verwijderd'); go('#/voeding/aankopen', true);
      }
    };
  };
  const start = JSON.stringify(p);
  state.guard = () => !!picked || JSON.stringify(p) !== start;
  draw();
}

/* ================= voorraad ================= */
function viewStock() {
  const foods = foodsVisible();
  app.innerHTML = feedHead('voorraad') + `<main class="with-tabs">
    <p class="hint" style="padding:0 4px 12px">Schatting: gekocht min gegeven. Klopt het niet? Gebruik <b>Is op</b> of <b>Tellen</b>.</p>
    ${foods.length ? `<div class="stock-list">${foods.map(f => {
      const st = stockOf(f.id), n = Math.max(0, st.pieces), pw = f.unit === 'kg' ? lastPieceWeight(f.id) : 0, p = priceOn(f.id, todayISO());
      return `<div class="stock-card"><div class="sc-top"><span class="dot big" style="background:${foodColor(f.id)}"></span><b>${esc(f.name)}</b>
          <span class="sc-n ${n < 1 ? 'low' : ''}">${n < 1 ? 'op' : '± ' + fmtNum(Math.round(n))}<small>${n < 1 ? '' : ' stuks'}</small></span></div>
        <div class="sc-sub">${[pw && n >= 1 ? `± ${fmtNum(Math.round(n * pw / 100) / 10)} kg` : '', p != null ? `${fmtEUR(p)} per stuk` : 'nog geen prijs', st.since ? `${st.since.count == 0 ? 'op gezet' : 'geteld'} op ${fmtDate(st.since.date)}` : ''].filter(Boolean).join(' · ')}</div>
        <div class="sc-act"><button class="chip act" data-op="${f.id}">Is op</button><button class="chip act" data-cnt="${f.id}">Tellen</button></div></div>`;
    }).join('')}</div>` : `<div class="empty"><p>Nog geen voersoorten.</p></div>`}
  </main>`;
  $$('[data-op]').forEach(b => b.onclick = async () => {
    await DB.saveItem({ id: uid(), kind: 'stock', foodId: b.dataset.op, date: todayISO(), count: 0, createdAt: Date.now() }); toast(`${foodName(b.dataset.op)}: op`); render();
  });
  $$('[data-cnt]').forEach(b => b.onclick = () => {
    const fid = b.dataset.cnt;
    openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${esc(foodName(fid))} tellen</h2><button data-ok style="font-weight:700">Bewaar</button></div>
      <div class="group"><div class="bigweight"><input id="cnt" type="number" inputmode="decimal" step="0.25" placeholder="0"><span>stuks</span></div>
      <div class="zonehint">Hoeveel heb je nu nog (na het voederen van vandaag)?</div></div>`, (sh, close) => {
      $('[data-x]', sh).onclick = close; setTimeout(() => $('#cnt', sh).focus(), 350);
      $('[data-ok]', sh).onclick = async () => {
        const v = +$('#cnt', sh).value; if (!(v >= 0) || $('#cnt', sh).value === '') { toast('Vul een aantal in'); return; }
        await DB.saveItem({ id: uid(), kind: 'stock', foodId: fid, date: todayISO(), count: v, createdAt: Date.now() }); close(); toast('Voorraad bijgewerkt'); render();
      };
    });
  });
}

/* ================= overzicht ================= */
function periodRange(kind, anchor) {
  const d = parseISO(anchor);
  if (kind === 'dag') return [anchor, anchor, fmtDate(anchor, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })];
  if (kind === 'week') {
    const dow = (d.getDay() + 6) % 7, from = addDays(anchor, -dow), to = addDays(from, 6);
    return [from, to, `${fmtDate(from, { day: 'numeric', month: 'short' })} – ${fmtDate(to, { day: 'numeric', month: 'short', year: 'numeric' })}`];
  }
  if (kind === 'maand') {
    const from = isoOf(new Date(d.getFullYear(), d.getMonth(), 1)), to = isoOf(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    return [from, to, fmtDate(from, { month: 'long', year: 'numeric' })];
  }
  return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`, String(d.getFullYear())];
}
function shiftAnchor(kind, anchor, dir) {
  const d = parseISO(anchor);
  if (kind === 'dag') return addDays(anchor, dir);
  if (kind === 'week') return addDays(anchor, 7 * dir);
  if (kind === 'maand') return isoOf(new Date(d.getFullYear(), d.getMonth() + dir, 1));
  return isoOf(new Date(d.getFullYear() + dir, 0, 1));
}
function viewFeedOverview(query) {
  const o = state.feedOv || (state.feedOv = { bird: 'all', kind: 'maand', anchor: todayISO() });
  if (query && query.vogel) { o.bird = query.vogel; history.replaceState(null, '', '#/voeding/overzicht'); }
  const [from, to, label] = periodRange(o.kind, o.anchor);
  const feeds = DB.list('feed').filter(f => f.date >= from && f.date <= to && (o.bird === 'all' || f.birdId === o.bird));
  const withData = new Set(DB.list('feed').map(f => f.birdId));
  const birds = [...activeBirds(), ...sortedBirds(DB.birds.filter(b => b.archived && withData.has(b.id)))];
  // per voersoort
  const per = new Map(); let totCost = 0, unknownCost = false, fastDays = 0;
  const perBird = new Map();
  for (const f of feeds) {
    if (f.fast) fastDays++;
    const pb = perBird.get(f.birdId) || { qty: 0, cost: 0, fast: 0, days: 0 }; pb.days++; if (f.fast) pb.fast++;
    for (const it of f.items || []) {
      const e = per.get(it.foodId) || { qty: 0, cost: 0, unknown: false };
      const pr = priceOn(it.foodId, f.date);
      e.qty += +it.qty; pb.qty += +it.qty;
      if (pr == null) { e.unknown = true; unknownCost = true; } else { e.cost += pr * it.qty; pb.cost += pr * it.qty; totCost += pr * it.qty; }
      per.set(it.foodId, e);
    }
    perBird.set(f.birdId, pb);
  }
  const rows = [...per.entries()].sort((a, b) => b[1].qty - a[1].qty);
  const totQty = rows.reduce((a, r) => a + r[1].qty, 0);
  const isFuture = shiftAnchor(o.kind, o.anchor, 1) > todayISO() && periodRange(o.kind, shiftAnchor(o.kind, o.anchor, 1))[0] > todayISO();
  app.innerHTML = feedHead('overzicht') + `<main class="with-tabs">
    <div class="chips scroll" style="padding:0 0 10px">
      <button class="chip ${o.bird === 'all' ? 'on' : ''}" data-b="all">Alle vogels</button>
      ${birds.map(b => `<button class="chip ${o.bird === b.id ? 'on' : ''}" data-b="${b.id}">${esc(b.name)}</button>`).join('')}
    </div>
    <div class="seg" style="margin-bottom:10px">${['dag', 'week', 'maand', 'jaar'].map(k => `<button data-k="${k}" class="${o.kind === k ? 'on' : ''}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div>
    <div class="datebar slim"><button class="iconbtn dark" id="prev">${I.chevL}</button><div class="dlabel"><b>${esc(label)}</b></div><button class="iconbtn dark" id="next" ${isFuture ? 'disabled' : ''}>${I.chevR}</button><button class="today-btn" id="today" ${isFuture ? 'disabled' : ''}>Nu</button></div>
    <div class="hub-stats" style="margin-top:4px">
      <div class="stat"><b>${fmtQty(totQty)}</b><span>stuks gegeten</span></div>
      <div class="stat"><b>${totCost ? fmtEUR(totCost) : '–'}</b><span>${unknownCost ? 'kosten (deels)' : 'geraamde kosten'}</span></div>
      <div class="stat"><b>${fastDays}</b><span>vastendag${fastDays === 1 ? '' : 'en'}</span></div>
    </div>
    ${o.kind !== 'dag' && feeds.length ? `<div class="chart-card">${feedChart(feeds, o.kind, from, to)}
      <div class="legend wrap">${rows.map(([fid]) => `<span><i style="background:${foodColor(fid)}"></i>${esc(foodName(fid))}</span>`).join('')}</div></div>` : ''}
    ${rows.length ? `<div class="group"><h3>Per voersoort</h3>
      ${rows.map(([fid, e]) => `<div class="row"><span class="k"><span class="dot" style="background:${foodColor(fid)}"></span> ${esc(foodName(fid))}</span><span class="v">${fmtQty(e.qty)} st. <small class="muted">· ${e.unknown ? (e.cost ? '± ' + fmtEUR(e.cost) + '*' : 'prijs onbekend') : fmtEUR(e.cost)}</small></span></div>`).join('')}
      <div class="row total"><span class="k">Totaal</span><span class="v">${fmtQty(totQty)} st. · ${fmtEUR(totCost)}${unknownCost ? '*' : ''}</span></div></div>
      ${unknownCost ? '<p class="hint">* Voor sommige voeding is nog geen factuur ingegeven vóór die dag; die kosten zijn niet meegeteld.</p>' : ''}`
      : `<div class="empty"><p>Geen voeding geregistreerd in deze periode.</p></div>`}
    ${o.bird === 'all' && perBird.size ? `<div class="group"><h3>Per vogel</h3>
      ${birds.filter(b => perBird.has(b.id)).map(b => { const e = perBird.get(b.id); return `<button class="row linkrow" data-b="${b.id}"><span class="k">${esc(b.name)}</span><span class="v">${fmtQty(e.qty)} st. · ${fmtEUR(e.cost)}${e.fast ? ` · ${e.fast}× vasten` : ''} ${I.chev}</span></button>`; }).join('')}</div>` : ''}
    ${o.kind === 'dag' && feeds.length ? `<div class="group"><h3>Details</h3>${feeds.map(f => `<div class="row"><span class="k">${esc((DB.bird(f.birdId) || {}).name || '?')}</span><span class="v">${f.fast ? 'Vasten' : (f.items || []).map(i => pieceLabel(i.qty, foodName(i.foodId))).join(', ')}</span></div>`).join('')}</div>` : ''}
  </main>`;
  $$('[data-b]').forEach(b => b.onclick = () => { o.bird = b.dataset.b; render(); });
  $$('[data-k]').forEach(b => b.onclick = () => { o.kind = b.dataset.k; render(); });
  $('#prev').onclick = () => { o.anchor = shiftAnchor(o.kind, o.anchor, -1); render(); };
  $('#next').onclick = () => { if (!isFuture) { o.anchor = shiftAnchor(o.kind, o.anchor, 1); render(); } };
  $('#today').onclick = () => { o.anchor = todayISO(); render(); };
}
/** gestapelde staven: per dag (week/maand) of per maand (jaar) */
function feedChart(feeds, kind, from, to) {
  const buckets = [];
  if (kind === 'jaar') for (let m = 0; m < 12; m++) buckets.push({ key: from.slice(0, 4) + '-' + String(m + 1).padStart(2, '0'), label: new Intl.DateTimeFormat('nl-BE', { month: 'narrow' }).format(new Date(2000, m, 1)), v: new Map() });
  else for (let d = from; d <= to; d = addDays(d, 1)) buckets.push({ key: d, label: kind === 'week' ? fmtDate(d, { weekday: 'short' }).slice(0, 2) : String(parseISO(d).getDate()), v: new Map() });
  const bmap = new Map(buckets.map(b => [b.key, b]));
  for (const f of feeds) {
    const b = bmap.get(kind === 'jaar' ? f.date.slice(0, 7) : f.date); if (!b) continue;
    for (const it of f.items || []) b.v.set(it.foodId, (b.v.get(it.foodId) || 0) + +it.qty);
  }
  const max = Math.max(1, ...buckets.map(b => [...b.v.values()].reduce((a, c) => a + c, 0)));
  const step = niceStep(max, 3), top = Math.ceil(max / step) * step;
  const W = 360, H = 190, pl = 30, pr = 6, pt = 10, pb = 22, n = buckets.length;
  const bw = (W - pl - pr) / n, Y = v => pt + (1 - v / top) * (H - pt - pb);
  const font = 'font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="10"';
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" class="fchart">`;
  for (let v = 0; v <= top + 1e-6; v += step) s += `<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#efe4d1"/><text x="${pl - 5}" y="${Y(v) + 3}" text-anchor="end" ${font} fill="#9a8670">${fmtNum(v)}</text>`;
  const order = foodsAll().map(f => f.id);
  buckets.forEach((b, i) => {
    let acc = 0; const x = pl + i * bw + bw * 0.15, w = bw * 0.7;
    for (const fid of order) { const q = b.v.get(fid); if (!q) continue; s += `<rect x="${x.toFixed(1)}" y="${Y(acc + q).toFixed(1)}" width="${w.toFixed(1)}" height="${(Y(acc) - Y(acc + q)).toFixed(1)}" fill="${foodColor(fid)}" rx="${Math.min(2, w / 4)}"/>`; acc += q; }
    if (n <= 12 || i % Math.ceil(n / 10) === 0 || i === n - 1) s += `<text x="${(pl + i * bw + bw / 2).toFixed(1)}" y="${H - 7}" text-anchor="middle" ${font} fill="#9a8670">${b.label}</text>`;
  });
  return s + '</svg>';
}
