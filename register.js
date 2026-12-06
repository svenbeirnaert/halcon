/* Valkerij Halcón – Inventaris: register van binnenkomst en register van vertrek (KB 9 april 2003, art. 12) */
'use strict';

const NATURES = ['levend dier', 'dood dier', 'ei', 'genaturaliseerd dier', 'pluim', 'skelet / schedel', 'andere'];
const REG = {
  regin: { title: 'Binnenkomst', full: 'Register van BINNENKOMST', annexNr: 2, party: 'origin', partyLabel: 'Oorsprong (leverancier)' },
  regout: { title: 'Vertrek', full: 'Register van VERTREK', annexNr: 3, party: 'destination', partyLabel: 'Bestemming (bestemmeling)' },
};
const nrNum = r => { const m = String(r.nr ?? '').match(/\d+/); return m ? +m[0] : Infinity; };
const byNr = (a, b) => nrNum(a) - nrNum(b) || (a.date || '').localeCompare(b.date || '');
const regLines = kind => DB.list(kind).filter(r => r.status !== 'pending').sort(byNr);
const nextNr = kind => { const n = DB.list(kind).filter(r => r.status !== 'pending').map(nrNum).filter(isFinite); return String((n.length ? Math.max(...n) : 0) + 1); };
const fmtD = iso => iso ? iso.split('-').reverse().join('/') : '';
const outOf = inId => DB.list('regout').find(o => o.refIn === inId);
const inOfBird = id => DB.list('regin').find(r => r.birdId === id);

/* ---------- adresboek ---------- */
const contacts = () => DB.list('contact').sort((a, b) => a.text.localeCompare(b.text, 'nl'));
function contactsDatalist() {
  return `<datalist id="contacts-list"><option value="Eigen Kweek"><option value="Particulier">${contacts().map(c => `<option value="${esc(c.text)}">`).join('')}</datalist>`;
}
async function rememberContact(text) {
  text = (text || '').trim();
  if (!text || /^(eigen kweek|particulier)$/i.test(text)) return;
  if (contacts().some(c => c.text.toLowerCase() === text.toLowerCase())) return;
  await DB.saveItem({ id: uid(), kind: 'contact', text, createdAt: Date.now() });
}
function latinDatalist() {
  const used = [...DB.list('regin'), ...DB.list('regout')].map(r => r.species).filter(Boolean);
  const all = [...new Set([...SPECIES.map(s => s[1]), ...DB.birds.map(b => b.latin).filter(Boolean), ...used])].sort();
  return `<datalist id="latin-list">${all.map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
}

/* ---------- automatische voorstellen ---------- */
async function proposeRegIn(b) {
  if (inOfBird(b.id)) return null;
  return DB.saveItem({ id: uid(), kind: 'regin', status: 'pending', nr: '', date: b.transferDate || b.birthDate || todayISO(),
    species: b.latin || '', annex: b.annex || '', ident: b.ring || '', nature: 'levend dier', qty: '1',
    origin: b.origin || '', cites: b.cites || '', birdId: b.id, createdAt: Date.now() });
}
async function proposeRegOut(b, reason, date) {
  if (DB.list('regout').some(r => r.birdId === b.id)) return null;
  let rin = inOfBird(b.id);
  if (!rin && b.ring) rin = DB.list('regin').find(r => !r.birdId && norm(r.ident) === norm(b.ring) && !outOf(r.id));
  return DB.saveItem({ id: uid(), kind: 'regout', status: 'pending', nr: '', date: date || todayISO(), reason,
    species: (rin && rin.species) || b.latin || '', annex: (rin && rin.annex) || b.annex || '', ident: (rin && rin.ident) || b.ring || '',
    nature: reason === 'Overleden' ? 'dood dier' : 'levend dier', qty: '1', destination: '', refIn: rin ? rin.id : '',
    cites: (rin && rin.cites) || b.cites || '', birdId: b.id, createdAt: Date.now() });
}

/* ================= overzicht ================= */
function viewRegister() {
  const tab = state.regTab || 'regin';
  const pending = DB.items.filter(x => (x.kind === 'regin' || x.kind === 'regout') && x.status === 'pending');
  const lines = regLines(tab).reverse();
  const unlinked = activeBirds().filter(b => !inOfBird(b.id)).length;
  const row = r => {
    const b = r.birdId && DB.bird(r.birdId), out = r.kind === 'regin' && outOf(r.id), rin = r.kind === 'regout' && r.refIn && DB.item(r.refIn);
    return `<a class="reg-row" href="#/register/${r.id}">
      <span class="nr">${r.status === 'pending' ? '–' : esc(r.nr)}</span>
      <span class="rt"><b>${fmtDate(r.date)}${r.status === 'pending' ? ` · ${r.kind === 'regin' ? 'binnenkomst' : 'vertrek'}` : ''}</b>
        <i>${esc(r.species || 'soort?')}</i>
        <span>${[r.ident, r.kind === 'regin' ? r.origin : r.destination, rin ? `ref. N° ${rin.nr}` : ''].filter(Boolean).map(esc).join(' · ')}</span></span>
      <span class="rr">${b ? `<span class="pill link">${I.link}${esc(b.name)}</span>` : r.birdName ? `<span class="pill muted">${esc(r.birdName)}</span>` : ''}
        ${out && out.status !== 'pending' ? `<span class="pill muted">vertrokken</span>` : ''}${r.status === 'pending' ? '<span class="pill warn">te bevestigen</span>' : ''}</span></a>`;
  };
  app.innerHTML = topbar('Inventaris', { back: '#/' }) + `<main>
    ${pending.length ? `<div class="section-title warn-t">${I.warn} Te bevestigen · ${pending.length}</div><div class="group reg">${pending.map(row).join('')}</div>` : ''}
    <div class="seg" style="margin:4px 0 12px">${Object.entries(REG).map(([k, v]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${v.title} (${regLines(k).length})</button>`).join('')}</div>
    <div class="quick">
      <button class="qk" id="print">${I.print}<span>Afdrukken / PDF</span></button>
      <a class="qk" href="#/inventaris/koppelen">${I.link}<span>Vogels koppelen${unlinked ? ` <em>${unlinked}</em>` : ''}</span></a>
      <a class="qk" href="#/inventaris/adresboek">${I.users}<span>Adresboek</span></a>
    </div>
    ${lines.length ? `<div class="group reg">${lines.map(row).join('')}</div>`
      : `<div class="empty"><h2>Nog geen regels</h2><p>Neem je papieren register over: tik op <b>Regel</b> en vul de regels in met de volgnummers van op papier.</p></div>`}
  </main><a class="fab leather" href="#/register/nieuw-${tab === 'regin' ? 'in' : 'uit'}">${I.plus} Regel</a>`;
  $$('[data-t]').forEach(b => b.onclick = () => { state.regTab = b.dataset.t; render(); });
  $('#print').onclick = printSheet;
}

/* ================= regel invullen ================= */
function viewRegLine(id) {
  const isNew = /^nieuw-/.test(id);
  const kind = isNew ? (id === 'nieuw-in' ? 'regin' : 'regout') : (DB.item(id) || {}).kind;
  if (!kind || !REG[kind]) return go('#/inventaris');
  const cfg = REG[kind];
  if (!state.rd || state.rd.key !== id) state.rd = { key: id, r: isNew ? { id: uid(), kind, status: 'ok', nr: '', date: '', species: '', annex: '', ident: '', nature: 'levend dier', qty: '1', [cfg.party]: '', cites: '', birdId: '', refIn: '', createdAt: Date.now() } : JSON.parse(JSON.stringify(DB.item(id))) };
  const r = state.rd.r, pending = r.status === 'pending';
  const sugg = nextNr(kind);
  const linkedElsewhere = bid => DB.list(kind).some(x => x.birdId === bid && x.id !== r.id);
  const warnHTML = () => {
    const b = r.birdId && DB.bird(r.birdId), warn = [];
    if (b) {
      if (b.latin && r.species && norm(b.latin) !== norm(r.species)) warn.push(`Soort: register "${r.species}" – bij ${b.name} "${b.latin}"`);
      if (b.ring && r.ident && norm(b.ring) !== norm(r.ident)) warn.push(`Identificatie: register "${r.ident}" – bij ${b.name} "${b.ring}"`);
      if (b.annex && r.annex && b.annex !== r.annex) warn.push(`Bijlage: register ${r.annex} – bij ${b.name} ${b.annex}`);
    }
    return warn.length ? `<div class="warnbox">${I.warn} <div>Verschillen met de gegevens van de vogel:<br>${warn.map(esc).join('<br>')}<br><small>Pas aan waar nodig; de app wijzigt niets vanzelf.</small></div></div>` : '';
  };
  const findMatch = () => !r.birdId && r.ident ? DB.birds.find(x => x.ring && norm(x.ring) === norm(r.ident) && !linkedElsewhere(x.id)) : null;
  const matchHTML = () => { const m = findMatch(); return m ? `<div class="matchbox"><img src="${photoSrc(m)}" alt=""><span>Dit nummer hoort bij <b>${esc(m.name)}</b>. Koppelen?</span><button type="button" class="chip on" id="domatch">${I.link} Koppel</button></div>` : ''; };
  const dupHTML = () => r.nr && DB.list(kind).some(x => x.id !== r.id && x.status !== 'pending' && String(x.nr).trim() === String(r.nr).trim()) ? `<div class="warnbox">${I.warn} N° ${esc(r.nr)} bestaat al in dit register.</div>` : '';
  const draw = () => {
    const openIns = DB.list('regin').filter(x => x.status !== 'pending' && (!outOf(x.id) || x.id === r.refIn)).sort(byNr);
    const birds = [...activeBirds(), ...sortedBirds(DB.birds.filter(x => x.archived))];
    app.innerHTML = topbar(`${isNew ? 'Nieuwe regel' : pending ? 'Voorstel' : 'Regel'} · ${cfg.title}`, { back: '#/inventaris', right: '<button class="textbtn" id="save">Bewaar</button>' }) + `<main><form class="form" id="rf" autocomplete="off">
      ${pending ? `<div class="archived-banner">${I.warn} Dit is een voorstel van de app. Kijk alles na, vul aan en tik op <b>Bevestigen</b>. Pas dan krijgt de regel een volgnummer. Hoort deze regel niet in het register (bv. een testvogel)? Tik dan op <b>Verwijderen</b>.</div>` : ''}
      <div class="group"><h3>${cfg.full}</h3>
        <div class="two"><label class="field"><span>(1) N° volgnummer</span><input name="nr" inputmode="numeric" value="${esc(r.nr)}" placeholder="${pending ? 'bij bevestigen: ' : 'volgend: '}${sugg}"></label>
          <label class="field"><span>(2) Datum ${kind === 'regin' ? 'binnenkomst' : 'vertrek'}</span><input name="date" type="date" value="${esc(r.date)}"></label></div>
        <div id="dupA">${dupHTML()}</div>
        ${kind === 'regout' ? `<label class="field"><span>(9) Ref. binnenkomst</span><select name="refIn"><option value="">– geen / onbekend –</option>${openIns.map(x => `<option value="${x.id}" ${x.id === r.refIn ? 'selected' : ''}>N° ${esc(x.nr)} · ${esc(x.species)}${x.ident ? ' · ' + esc(x.ident) : ''}</option>`).join('')}</select></label>
          <div class="hint" style="padding-top:6px">Kies de regel uit het register van binnenkomst: soort, bijlage en identificatie worden overgenomen.</div>` : ''}
        <label class="field"><span>(3) Soort – wetenschappelijke naam</span><input name="species" list="latin-list" value="${esc(r.species)}" placeholder="bv. Parabuteo unicinctus" autocapitalize="sentences"></label>
        <div class="field"><span>(4) Bijlage (Verordening 338/97)</span><div class="seg" id="annex">${['A', 'B'].map(k => `<button type="button" data-v="${k}" class="${r.annex === k ? 'on' : ''}">Bijlage ${k}</button>`).join('')}</div></div>
        <label class="field"><span>(5) Identificatie (ring, microchip…)</span><input name="ident" value="${esc(r.ident)}" placeholder="nummer van ring of chip"></label>
        <div id="matchA">${matchHTML()}</div>
        <div class="two"><label class="field"><span>(6) Aard</span><input name="nature" list="nature-list" value="${esc(r.nature)}"></label>
          <label class="field"><span>(7) Hoeveelheid</span><input name="qty" value="${esc(r.qty)}" inputmode="decimal"></label></div>
        <label class="field"><span>(${kind === 'regin' ? 8 : 8}) ${cfg.partyLabel}</span><input name="party" list="contacts-list" value="${esc(r[cfg.party])}" placeholder="${kind === 'regin' ? 'naam, adres, land – of Eigen Kweek' : 'naam, adres, land – of Particulier'}"></label>
        <div class="hint" style="padding-top:6px">${kind === 'regin' ? 'Volledige identiteit van de leverancier (naam, adres, land). Eigen kweek: "Eigen Kweek".' : 'Volledige identiteit van de bestemmeling. Bijlage B naar een particulier: "Particulier" volstaat. Bij overlijden bv. "Overleden".'}</div>
        <label class="field"><span>(${kind === 'regin' ? 9 : 10}) N° C.I.T.E.S.-document</span><input name="cites" value="${esc(r.cites)}"></label>
      </div>
      <div class="group"><h3>Vogel in de app</h3>
        <label class="field"><span>Gekoppelde vogel</span><select name="birdId"><option value="">– geen (vogel niet in de app) –</option>${birds.map(x => `<option value="${x.id}" ${x.id === r.birdId ? 'selected' : ''} ${linkedElsewhere(x.id) ? 'disabled' : ''}>${esc(x.name)}${x.archived ? ' (archief)' : ''}${linkedElsewhere(x.id) ? ' – al gekoppeld' : ''}</option>`).join('')}</select></label>
        <div id="warnA">${warnHTML()}</div>
        ${!r.birdId && kind === 'regin' && !isNew && !pending ? `<button type="button" class="menu-item small" id="mkbird">${I.plus} Deze vogel aanmaken in de app</button>` : ''}
        ${r.birdName && !r.birdId ? `<div class="hint" style="padding-top:8px">Was gekoppeld aan ${esc(r.birdName)} (verwijderd uit de app).</div>` : ''}
      </div>
      <div class="group"><h3>Opmerking (niet op de afdruk)</h3><label class="field"><textarea name="note" rows="2" placeholder="bv. correctie, verwijzing naar document">${esc(r.note || '')}</textarea></label></div>
      ${r.editedAt ? `<p class="hint" style="padding:0 6px">Laatst gewijzigd op ${new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(r.editedAt)}</p>` : ''}
      <div class="btn-row ${pending ? 'side' : ''}">
        <button class="btn primary leather" type="submit">${pending ? `${I.check} Bevestigen` : 'Bewaren'}</button>
        ${pending ? `<button type="button" class="btn danger" id="discard">${I.trash} Verwijderen</button>` : ''}
      </div>
      ${latinDatalist()}${contactsDatalist()}<datalist id="nature-list">${NATURES.map(n => `<option value="${n}">`).join('')}</datalist>
    </form></main>`;
    const fm = $('#rf');
    const sync = () => { for (const k of ['nr', 'date', 'species', 'ident', 'nature', 'qty', 'cites', 'note']) r[k] = fm[k].value.trim(); r[cfg.party] = fm.party.value.trim(); r.birdId = fm.birdId.value; if (fm.refIn) r.refIn = fm.refIn.value; };
    const refresh = () => {
      $('#dupA').innerHTML = dupHTML(); $('#warnA').innerHTML = warnHTML(); $('#matchA').innerHTML = matchHTML();
      const dm = $('#domatch'); if (dm) dm.onclick = () => { const m = findMatch(); r.birdId = m.id; fm.birdId.value = m.id; refresh(); toast(`Gekoppeld aan ${m.name}`); };
    };
    $$('input,textarea,select', fm).forEach(i => { i.addEventListener('input', sync); i.addEventListener('change', () => { sync(); refresh(); }); });
    $$('#annex button').forEach(x => x.onclick = () => { r.annex = r.annex === x.dataset.v ? '' : x.dataset.v; $$('#annex button').forEach(y => y.classList.toggle('on', y.dataset.v === r.annex)); refresh(); });
    if (fm.refIn) fm.refIn.addEventListener('change', () => {
      const rin = DB.item(r.refIn);
      if (rin) {
        r.species = fm.species.value = rin.species || ''; r.ident = fm.ident.value = rin.ident || ''; r.annex = rin.annex || '';
        if (!fm.cites.value.trim() && rin.cites) r.cites = fm.cites.value = rin.cites;
        $$('#annex button').forEach(y => y.classList.toggle('on', y.dataset.v === r.annex));
        if (rin.birdId && !linkedElsewhere(rin.birdId)) r.birdId = fm.birdId.value = rin.birdId;
      }
      refresh();
    });
    refresh();
    const mk = $('#mkbird'); if (mk) mk.onclick = async () => { sync(); await saveLine(true); state.fromRegIn = r.id; go('#/nieuw'); };
    const dc = $('#discard'); if (dc) dc.onclick = async () => {
      if (await confirmSheet('Voorstel verwijderen?', 'Deze regel komt dan niet in het register. Je kunt later altijd zelf een regel toevoegen.', 'Verwijderen')) {
        await DB.deleteItem(r.id); state.rd = null; toast('Voorstel verwijderd'); go('#/inventaris', true);
      }
    };
    const saveLine = async quiet => {
      if (!r.date) { toast('Vul de datum in'); fm.date.focus(); return false; }
      if (!r.species) { toast('Vul de soort in'); fm.species.focus(); return false; }
      if (!quiet) {
        if (!r.nr) r.nr = sugg;
        const others = DB.list(kind).filter(x => x.id !== r.id && x.status !== 'pending');
        if (others.some(x => String(x.nr).trim() === String(r.nr).trim()) && !await confirmSheet(`N° ${r.nr} bestaat al`, 'Er staat al een regel met dit volgnummer in dit register. Toch bewaren?', 'Toch bewaren', false)) return false;
        const n = nrNum(r), bad = others.find(x => (nrNum(x) < n && x.date > r.date) || (nrNum(x) > n && x.date < r.date));
        if (bad && !await confirmSheet('Volgorde klopt niet', `N° ${bad.nr} (${fmtDate(bad.date)}) staat niet chronologisch met deze regel (${fmtDate(r.date)}). Het register moet chronologisch zijn. Toch bewaren?`, 'Toch bewaren', false)) return false;
      }
      const wasPending = r.status === 'pending';
      if (!quiet) { r.status = 'ok'; if (wasPending) r.confirmedAt = Date.now(); }
      if (!isNew && !wasPending) r.editedAt = Date.now();
      if (r.status === 'pending') r.nr = '';
      await DB.saveItem({ ...r }); await rememberContact(r[cfg.party]);
      if (kind === 'regout' && r.refIn && r.birdId) { const rin = DB.item(r.refIn); if (rin && !rin.birdId && !inOfBird(r.birdId)) { rin.birdId = r.birdId; await DB.saveItem(rin); } }
      return true;
    };
    const save = async e => {
      e && e.preventDefault(); sync();
      if (await saveLine(false)) { state.rd = null; toast(pending ? `Bevestigd · N° ${r.nr}` : 'Bewaard'); go('#/inventaris', true); }
    };
    fm.onsubmit = save; $('#save').onclick = save;
  };
  const start = JSON.parse(JSON.stringify(r));
  const KEYS = ['nr', 'date', 'species', 'annex', 'ident', 'nature', 'qty', 'origin', 'destination', 'cites', 'birdId', 'refIn', 'note'];
  state.guard = () => KEYS.some(k => String(start[k] ?? '').trim() !== String(r[k] ?? '').trim());
  draw();
}

/* ================= vogels koppelen ================= */
function candidates(b) {
  const free = DB.list('regin').filter(r => !r.birdId).sort(byNr);
  const m = b.ring ? free.filter(r => norm(r.ident) === norm(b.ring)) : [];
  return { matches: m, others: free.filter(r => !m.includes(r)) };
}
async function linkLine(rid, b) {
  const r = DB.item(rid); if (!r) return;
  r.birdId = b.id; await DB.saveItem(r);
  const out = outOf(r.id); if (out && !out.birdId) { out.birdId = b.id; await DB.saveItem(out); }
  toast(`${b.name} gekoppeld aan N° ${r.nr || '(voorstel)'}`);
}
function viewLinkBirds() {
  const todo = activeBirds().filter(b => !inOfBird(b.id));
  const done = activeBirds().filter(b => inOfBird(b.id));
  app.innerHTML = topbar('Vogels koppelen', { back: '#/inventaris' }) + `<main>
    <p class="hint" style="padding:0 4px 12px">Koppel elke aanwezige vogel aan zijn regel in het register van binnenkomst. De app zoekt op ring- of chipnummer (spaties, streepjes en hoofdletters tellen niet).</p>
    ${todo.length ? todo.map(b => { const c = candidates(b); return `<div class="group link-card">
      <div class="fc-head"><img src="${photoSrc(b)}" alt=""><div class="fc-t"><b>${esc(b.name)}</b><span>${esc(b.ring ? 'Ring/chip: ' + b.ring : 'geen ring-/chipnummer ingevuld')}</span></div></div>
      ${c.matches.map(r => `<div class="matchrow"><span>${I.check} N° ${esc(r.nr || '–')} · ${fmtDate(r.date)} · <i>${esc(r.species)}</i> · ${esc(r.ident)}</span><button class="chip on" data-l="${r.id}" data-b="${b.id}">Koppel</button></div>`).join('')}
      ${!c.matches.length ? `<div class="hint" style="padding:8px 16px 4px">Geen regel gevonden met hetzelfde nummer.</div>` : ''}
      <div class="lc-act"><button class="chip act" data-pick="${b.id}">Zelf een regel kiezen</button><a class="chip act" href="#/register/nieuw-in" data-new="${b.id}">${I.plus} Nieuwe regel</a></div>
    </div>`; }).join('') : `<div class="empty"><h2>${I.check} Alles gekoppeld</h2><p>Alle aanwezige vogels zijn gekoppeld aan het register van binnenkomst.</p></div>`}
    ${done.length ? `<div class="section-title">Gekoppeld · ${done.length}</div><div class="group">${done.map(b => { const r = inOfBird(b.id); return `<a class="row linkrow" href="#/register/${r.id}"><span class="k">${esc(b.name)}</span><span class="v">${r.status === 'pending' ? 'voorstel' : 'N° ' + esc(r.nr)} ${I.chev}</span></a>`; }).join('')}</div>` : ''}
  </main>`;
  $$('[data-l]').forEach(x => x.onclick = async () => { await linkLine(x.dataset.l, DB.bird(x.dataset.b)); render(); });
  $$('[data-pick]').forEach(x => x.onclick = () => linkBirdSheet(DB.bird(x.dataset.pick)));
  $$('[data-new]').forEach(x => x.onclick = () => {
    const b = DB.bird(x.dataset.new);
    state.rd = { key: 'nieuw-in', r: { id: uid(), kind: 'regin', status: 'ok', nr: '', date: b.transferDate || b.birthDate || '', species: b.latin || '', annex: b.annex || '', ident: b.ring || '', nature: 'levend dier', qty: '1', origin: b.origin || '', cites: b.cites || '', birdId: b.id, createdAt: Date.now() } };
  });
}
function linkBirdSheet(b) {
  const c = candidates(b), list = [...c.matches, ...c.others];
  openSheet(`<div class="sh"><h2>Regel voor ${esc(b.name)}</h2><button data-x>Sluit</button></div>
    ${list.length ? `<div class="group">${list.map(r => `<button class="docrow" data-r="${r.id}"><span class="dic">${c.matches.includes(r) ? I.check : I.book}</span>
      <span class="dt"><b>N° ${esc(r.nr || '–')} · ${fmtDate(r.date)}</b><span><i>${esc(r.species)}</i>${r.ident ? ' · ' + esc(r.ident) : ''}</span></span></button>`).join('')}</div>`
      : '<p class="hint">Er zijn geen vrije regels in het register van binnenkomst.</p>'}
    <a class="btn secondary" href="#/register/nieuw-in" id="nw">${I.plus} Nieuwe regel voor ${esc(b.name)}</a>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
    $$('[data-r]', sh).forEach(x => x.onclick = async () => { close(); await linkLine(x.dataset.r, b); render(); });
    $('#nw', sh).onclick = () => { close(); state.rd = { key: 'nieuw-in', r: { id: uid(), kind: 'regin', status: 'ok', nr: '', date: b.transferDate || b.birthDate || '', species: b.latin || '', annex: b.annex || '', ident: b.ring || '', nature: 'levend dier', qty: '1', origin: b.origin || '', cites: b.cites || '', birdId: b.id, createdAt: Date.now() } }; };
  });
}

/* ================= adresboek ================= */
function viewContacts() {
  const cs = contacts();
  app.innerHTML = topbar('Adresboek', { back: '#/inventaris' }) + `<main>
    <p class="hint" style="padding:0 4px 12px">Leveranciers en bestemmelingen voor de registers. Nieuwe namen worden automatisch toegevoegd wanneer je een regel bewaart.</p>
    ${cs.length ? `<div class="group">${cs.map(c => `<button class="docrow" data-c="${c.id}"><span class="dic">${I.users}</span><span class="dt"><b>${esc(c.text)}</b></span>${I.chev}</button>`).join('')}</div>` : '<div class="empty"><p>Nog leeg.</p></div>'}
  </main><button class="fab leather" id="add">${I.plus} Adres</button>`;
  const edit = c => {
    const isNew = !c; c = c ? { ...c } : { id: uid(), kind: 'contact', text: '', createdAt: Date.now() };
    openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>${isNew ? 'Nieuw adres' : 'Adres'}</h2><button data-ok style="font-weight:700">Bewaar</button></div>
      <div class="group"><label class="field"><span>Naam, adres, land</span><textarea id="ct" rows="3" placeholder="bv. Kwekerij De Wouden, Bosstraat 1, 9000 Gent, België">${esc(c.text)}</textarea></label></div>
      ${isNew ? '' : `<button class="btn danger" data-del>${I.trash} Verwijderen uit adresboek</button>`}`, (sh, close) => {
      $('[data-x]', sh).onclick = close;
      $('[data-ok]', sh).onclick = async () => { c.text = $('#ct', sh).value.replace(/\s*\n\s*/g, ', ').trim(); if (!c.text) return toast('Vul iets in'); await DB.saveItem(c); close(); render(); };
      const d = $('[data-del]', sh); if (d) d.onclick = async () => { await DB.deleteItem(c.id); close(); toast('Verwijderd (bestaande registerregels blijven ongewijzigd)'); render(); };
    });
  };
  $('#add').onclick = () => edit();
  $$('[data-c]').forEach(x => x.onclick = () => edit(DB.item(x.dataset.c)));
}

/* ================= afdrukken / PDF ================= */
function printSheet() {
  let which = state.regTab || 'regin';
  openSheet(`<div class="sh"><button data-x>Annuleer</button><h2>Register afdrukken</h2><span style="width:60px"></span></div>
    <div class="seg" id="wh" style="margin-bottom:12px">${[['regin', 'Binnenkomst'], ['regout', 'Vertrek'], ['both', 'Beide']].map(([k, v]) => `<button data-v="${k}" class="${which === k ? 'on' : ''}">${v}</button>`).join('')}</div>
    <div class="group"><h3>Gegevens van de houder</h3>
      <label class="field"><span>Naam</span><input id="pn" autocomplete="name"></label>
      <label class="field"><span>Bedrijfsnaam</span><input id="pc" autocomplete="organization"></label>
      <label class="field"><span>Adres</span><textarea id="pa" rows="2" autocomplete="street-address"></textarea></label>
      <div class="hint" style="padding-top:8px">Deze gegevens komen enkel op deze afdruk en worden niet bewaard.</div>
    </div>
    <div class="group"><h3>Periode (optioneel)</h3>
      <div class="two"><label class="field"><span>Van</span><input type="date" id="pf"></label><label class="field"><span>Tot en met</span><input type="date" id="pt"></label></div>
      <div class="hint">Leeg = volledig register. Voorstellen die nog niet bevestigd zijn, komen niet op de afdruk.</div>
    </div>
    <button class="btn primary leather" data-ok>${I.pdf} Maak PDF</button>`, (sh, close) => {
    $('[data-x]', sh).onclick = close;
    $$('#wh button', sh).forEach(b => b.onclick = () => { which = b.dataset.v; $$('#wh button', sh).forEach(x => x.classList.toggle('on', x === b)); });
    $('[data-ok]', sh).onclick = async () => {
      const btn = $('[data-ok]', sh); btn.disabled = true; btn.textContent = 'PDF wordt gemaakt…';
      const holder = { name: $('#pn', sh).value.trim(), company: $('#pc', sh).value.trim(), address: $('#pa', sh).value.trim() };
      try { await registerPDF(which, holder, $('#pf', sh).value, $('#pt', sh).value); close(); }
      catch (e) { console.error(e); toast('Er ging iets mis bij het maken van de PDF'); btn.disabled = false; btn.innerHTML = `${I.pdf} Maak PDF`; }
    };
  });
}
async function registerPDF(which, holder, from, to) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const PW = 297, PH = 210, M = 12;
  const brown = [107, 66, 38], dark = [47, 33, 22], muted = [125, 106, 88], cream = [248, 236, 214];
  const logo = await loadImg('icons/logo-light.png');
  const printed = fmtD(todayISO());
  const kinds = which === 'both' ? ['regin', 'regout'] : [which];
  const COLS = {
    regin: [['N°', '(1)', 13], ['Datum', '(2)', 21], ['Soort', '(3)', 42], ['Bijlage', '(4)', 15], ['Identificatie', '(5)', 34], ['Aard', '(6)', 25], ['Hoeveelheid', '(7)', 21], ['Oorsprong', '(8)', 66], ['C.I.T.E.S. nr.', '(9)', 36]],
    regout: [['N°', '(1)', 13], ['Datum', '(2)', 21], ['Soort', '(3)', 39], ['Bijlage', '(4)', 15], ['Identificatie', '(5)', 31], ['Aard', '(6)', 23], ['Hoeveelheid', '(7)', 20], ['Bestemming', '(8)', 55], ['Ref. Binnenkomst', '(9)', 21], ['N° C.I.T.E.S.', '(10)', 35]],
  };
  const header = kind => {
    doc.setFillColor(...brown); doc.rect(0, 0, PW, 24, 'F');
    doc.setFillColor(74, 44, 24); doc.rect(0, 22.5, PW, 1.5, 'F');
    if (logo) { const h = 18, w = h * logo.width / logo.height; doc.addImage(logo.src, 'PNG', M, 3, w, h); }
    doc.setTextColor(...cream);
    const lines = [holder.name, holder.company, ...holder.address.split(/\n/)].map(s => (s || '').trim()).filter(Boolean);
    let ty = 7.5;
    lines.slice(0, 4).forEach((l, i) => { doc.setFont('helvetica', i === 0 ? 'bold' : 'normal'); doc.setFontSize(i === 0 ? 11 : 9); doc.text(l, PW - M, ty, { align: 'right' }); ty += i === 0 ? 4.8 : 4.1; });
    doc.setTextColor(...muted); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
    doc.text(`Bijlage ${REG[kind].annexNr} van het koninklijk besluit van 9 april 2003`, M, 30);
    doc.setTextColor(...dark); doc.setFont('helvetica', 'bold'); doc.setFontSize(13);
    doc.text(`${REG[kind].full}, bedoeld in artikel 12 van het koninklijk besluit van 9 april 2003`, M, 36.5);
    doc.setFont('helvetica', 'normal');
    return 41;
  };
  const tableHead = (kind, y) => {
    const cols = COLS[kind];
    const HH = 12.5;
    doc.setFillColor(...brown); doc.rect(M, y, PW - 2 * M, HH, 'F');
    doc.setTextColor(...cream); doc.setFontSize(8.3);
    let x = M;
    cols.forEach(([t, n, w]) => {
      doc.setFont('helvetica', 'bold'); const tl = doc.splitTextToSize(t, w - 2.6).slice(0, 2);
      doc.text(tl, x + 1.4, y + 4); doc.setFont('helvetica', 'normal'); doc.text(n, x + 1.4, y + 4 + tl.length * 3.4); x += w;
    });
    doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.2); x = M; cols.slice(0, -1).forEach(c => { x += c[2]; doc.line(x, y, x, y + HH); });
    return y + HH;
  };
  let first = true;
  for (const kind of kinds) {
    if (!first) doc.addPage(); first = false;
    let y = tableHead(kind, header(kind));
    const rows = regLines(kind).filter(r => (!from || r.date >= from) && (!to || r.date <= to));
    const cols = COLS[kind];
    const cells = r => kind === 'regin'
      ? [r.nr, fmtD(r.date), r.species, r.annex, r.ident, r.nature, r.qty, r.origin, r.cites]
      : [r.nr, fmtD(r.date), r.species, r.annex, r.ident, r.nature, r.qty, r.destination, r.refIn ? (DB.item(r.refIn) || {}).nr || '' : '', r.cites];
    if (!rows.length) { doc.setTextColor(...muted); doc.setFontSize(10); doc.text('Geen regels' + (from || to ? ' in deze periode.' : '.'), M + 2, y + 7); }
    doc.setFontSize(9);
    rows.forEach((r, n) => {
      const txt = cells(r).map((v, i) => doc.splitTextToSize(String(v ?? ''), cols[i][2] - 3.2));
      const h = Math.max(...txt.map(t => t.length)) * 3.9 + 3.4;
      if (y + h > PH - 14) { doc.addPage(); y = tableHead(kind, header(kind)); doc.setFontSize(9); }
      if (n % 2) { doc.setFillColor(250, 245, 236); doc.rect(M, y, PW - 2 * M, h, 'F'); }
      doc.setDrawColor(230, 216, 193); doc.setLineWidth(0.2); doc.line(M, y + h, PW - M, y + h);
      let x = M; doc.setTextColor(...dark);
      txt.forEach((t, i) => { doc.setFont('helvetica', i === 0 ? 'bold' : i === 2 ? 'italic' : 'normal'); doc.text(t, x + 1.6, y + 4.6); x += cols[i][2]; });
      doc.setFont('helvetica', 'normal');
      y += h;
    });
    // verticale lijnen over de tabel van deze pagina laten we weg voor de leesbaarheid; kader rond de kop staat er.
  }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setFontSize(8.5); doc.setTextColor(...muted);
    doc.text(`Afgedrukt op ${printed}`, M, PH - 6);
    doc.text(`pagina ${i} / ${n}`, PW - M, PH - 6, { align: 'right' });
  }
  const name = which === 'both' ? 'binnenkomst en vertrek' : which === 'regin' ? 'binnenkomst' : 'vertrek';
  await shareOrDownload(doc.output('blob'), safeName(`Register ${name} ${todayISO()}.pdf`));
}
