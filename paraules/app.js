// 3000 Words: les 3000 paraules més freqüents de l'anglès, en quiz amb repàs espaiat (Leitner).
// Tot es desa al navegador (localStorage). Res surt del mòbil.
'use strict';
const W = window.WORDS;                     // [{w,r,p,c:[ca],d,x,i}] ordenades per freqüència
const N = W.length, BLOCK = 100, NB = Math.ceil(N / BLOCK);
const INT = [0, 0, 1, 3, 7, 16, 35];        // dies fins al proper repàs segons la caixa (1-6)
const LEARNED = 4;                          // caixa a partir de la qual comptem la paraula com a apresa
const KEY = 'w3k-v1';
const POS = {n: 'nom', v: 'verb', adj: 'adj.', adv: 'adv.', prep: 'prep.', conj: 'conj.', pron: 'pron.', det: 'det.', interj: 'interj.', num: 'núm.', x: ''};
const $ = s => document.querySelector(s);
const app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

// --- estat -------------------------------------------------------------------------------------
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.cards) return s; } catch (e) { /* buit */ }
  return {cards: {}, cur: 3, goal: 20, auto: true, days: {}};
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ple o privat */ } }

const card = i => S.cards[i];
const learned = () => Object.values(S.cards).filter(c => c.b >= LEARNED).length;
const dueList = () => Object.entries(S.cards).filter(([, c]) => c.due <= today()).map(([i, c]) => [+i, c])
  .sort((a, b) => a[1].due - b[1].due || a[0] - b[0]).map(([i]) => i);
function streak() {
  let d = today(), n = 0;
  if (!(S.days[d] >= S.goal)) d--;
  while (S.days[d] >= S.goal) { n++; d--; }
  return n;
}
function blockStats(b) {
  let seen = 0, ok = 0;
  for (let i = b * BLOCK; i < Math.min(N, (b + 1) * BLOCK); i++) {
    const c = card(i); if (c) { seen++; if (c.b >= LEARNED) ok++; }
  }
  return {seen, ok, total: Math.min(N, (b + 1) * BLOCK) - b * BLOCK};
}

// --- veu -----------------------------------------------------------------------------------------
let voice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices();
  voice = vs.find(v => v.lang === 'en-GB' && /Daniel|Serena|Kate|Google UK/i.test(v.name)) || vs.find(v => v.lang === 'en-GB') || vs.find(v => v.lang.startsWith('en')) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function say(text, rate = 0.95) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB'; u.rate = rate; if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}

// --- inici ---------------------------------------------------------------------------------------
function home() {
  speechSynthesis && speechSynthesis.cancel();
  const L = learned(), done = S.days[today()] || 0, due = dueList().length;
  const seen = Object.keys(S.cards).length;
  let blocks = '';
  for (let b = 0; b < NB; b++) {
    const st = blockStats(b);
    blocks += `<button class="blk${b === S.cur ? ' cur' : ''}" data-b="${b}">${b * BLOCK + 1}<span>${st.ok}/${st.total}</span><i class="fill" style="width:${100 * st.ok / st.total}%"></i></button>`;
  }
  app.innerHTML = `
  <section class="card hero">
    <div class="ring" style="--p:${100 * L / N}"><div><b>${L}</b><small>de ${N}</small></div></div>
    <div><h1>${L ? 'Les tens!' : 'Comencem'}</h1>
      <p class="muted small">Una paraula compta com a apresa quan l'encertes en <b>3 dies diferents</b>. Si no la saps, prem 🤷: no endevinis.</p></div>
  </section>
  <section class="card">
    <div class="row"><div><b>Avui</b> <span class="muted">${Math.min(done, S.goal)}/${S.goal}</span></div><div style="text-align:right" class="muted small">🔥 ${streak()} dies</div></div>
    <div class="bar"><i style="width:${Math.min(100, 100 * done / S.goal)}%"></i></div>
    <div class="stats"><div><b>${due}</b><span class="small muted">per repassar</span></div><div><b>${seen}</b><span class="small muted">vistes</span></div><div><b>${S.cur * BLOCK + 1}–${Math.min(N, (S.cur + 1) * BLOCK)}</b><span class="small muted">bloc actual</span></div></div>
    <button class="btn" id="go">▶️ ${done >= S.goal ? 'Una altra tanda' : 'Comença'} (${S.goal})</button>
    ${due ? `<button class="btn ghost small" id="rev">🔁 Només repàs (${due})</button>` : ''}
  </section>
  <section class="card">
    <h2>Els 30 blocs <span class="pill">per freqüència</span></h2>
    <div class="blocks">${blocks}</div>
    <p class="muted small">Toca un bloc per veure'n les paraules o per estudiar-lo. Comences pel bloc 301, perquè les 300 primeres (the, have, make…) ja les tens. Si una paraula nova és massa fàcil, prem ⚡ i no et tornarà a sortir fins d'aquí a dues setmanes.</p>
  </section>`;
  $('#go').onclick = () => start(false);
  if (due) $('#rev').onclick = () => start(true);
  app.querySelectorAll('.blk').forEach(b => b.onclick = () => showBlock(+b.dataset.b));
}

function showBlock(b) {
  const st = blockStats(b);
  let li = '';
  for (let i = b * BLOCK; i < Math.min(N, (b + 1) * BLOCK); i++) {
    const c = card(i), w = W[i];
    const mark = !c ? '▫️' : c.b >= LEARNED ? '✅' : c.b <= 1 ? '🔴' : '🟡';
    li += `<li><span>${mark} <b>${esc(w.w)}</b></span><span class="muted small">${c ? esc(w.c.join(', ')) : ''}</span></li>`;
  }
  openDlg(`<h2>Bloc ${b + 1} · paraules ${b * BLOCK + 1}–${b * BLOCK + st.total}</h2>
    <p class="muted small">✅ apresa · 🟡 en curs · 🔴 fallada · ▫️ per veure &nbsp;·&nbsp; ${st.ok}/${st.total} apreses</p>
    <button class="btn small" id="setblk">${b === S.cur ? 'És el bloc actual' : 'Estudia aquest bloc'}</button>
    <ul class="list">${li}</ul>`);
  $('#setblk').onclick = () => { S.cur = b; save(); $('#dlg').close(); home(); };
}

// --- tanda -----------------------------------------------------------------------------------------
let Q = null; // {items:[{i,kind}], k, ok, wrong:Set, retried:Set}

function nextNew(n) {
  const out = [];
  for (let b = S.cur; b < NB && out.length < n; b++) {
    for (let i = b * BLOCK; i < Math.min(N, (b + 1) * BLOCK) && out.length < n; i++) if (!card(i)) out.push(i);
  }
  return out;
}

function kindFor(i) {
  const c = card(i);
  if (!c) return 'en';
  const opts = c.b >= 3 ? ['en', 'ca', 'listen'] : ['en', 'ca'];
  return opts[Math.random() * opts.length | 0];
}

function start(reviewOnly) {
  const due = dueList();
  let ids;
  if (reviewOnly) ids = due.slice(0, S.goal);
  else {
    const rev = due.slice(0, Math.round(S.goal * 0.6));
    ids = rev.concat(nextNew(S.goal - rev.length));
    if (ids.length < S.goal) ids = ids.concat(due.slice(rev.length, rev.length + S.goal - ids.length));
  }
  if (!ids.length) { openDlg('<h2>Tot fet! 🎉</h2><p>No hi ha res per repassar ara mateix.</p>'); return; }
  // si el bloc actual ja està tot vist, avança'l
  while (S.cur < NB - 1 && blockStats(S.cur).seen === blockStats(S.cur).total) S.cur++;
  save();
  Q = {items: shuffle(ids).map(i => ({i, kind: kindFor(i)})), k: 0, ok: 0, wrong: [], retried: new Set()};
  ask();
}

function distractors(i, field) {
  const w = W[i], have = new Set(field === 'ca' ? w.c : [w.w]);
  const lo = Math.max(0, i - 300), hi = Math.min(N, i + 300);
  const pool = [];
  for (let j = lo; j < hi; j++) {
    if (j === i) continue;
    const o = W[j];
    if (field === 'ca') { if (o.c.some(x => have.has(x))) continue; } else if (o.c.some(x => w.c.includes(x))) continue;
    pool.push(j);
  }
  const same = shuffle(pool.filter(j => W[j].p === w.p)), other = shuffle(pool.filter(j => W[j].p !== w.p));
  const pick = [], seen = new Set();
  for (const j of same.concat(other)) {
    const label = field === 'ca' ? W[j].c[0] : W[j].w;
    if (seen.has(label) || have.has(label)) continue;
    seen.add(label); pick.push(label);
    if (pick.length === 3) break;
  }
  return pick;
}

function ask() {
  const it = Q.items[Q.k], w = W[it.i];
  const total = Q.items.length;
  let prompt, answer, opts;
  if (it.kind === 'ca') {
    prompt = `<div class="tag">Com es diu en anglès?</div><div class="word">${esc(w.c[0])}</div><div class="ipa">${esc(POS[w.p] || '')}</div>`;
    answer = w.w; opts = distractors(it.i, 'en');
  } else {
    answer = w.c[0]; opts = distractors(it.i, 'ca');
    prompt = it.kind === 'listen'
      ? `<div class="tag">Escolta: què vol dir?</div><button class="say big" id="sayq">🔊</button>`
      : `<div class="tag">Què vol dir? ${!card(it.i) ? '<span class="pill">nova</span>' : ''}</div><div class="word">${esc(w.w)}</div>
         <div class="ipa">${w.i ? '/' + esc(w.i) + '/ · ' : ''}${esc(POS[w.p] || '')}</div><button class="say" id="sayq">🔊 Escolta</button>`;
  }
  const all = shuffle(opts.concat([answer]));
  app.innerHTML = `
  <div class="qtop"><button class="quit" id="quit">✕ Surt</button><span>${Q.k + 1}/${total} · ✅ ${Q.ok}</span></div>
  <div class="bar"><i style="width:${100 * Q.k / total}%"></i></div>
  <section class="prompt">${prompt}</section>
  <div class="opts">${all.map(o => `<button class="opt" data-v="${esc(o)}">${esc(o)}</button>`).join('')}
    <button class="opt dunno" data-v="">🤷 No ho sé</button></div>
  <div id="fb"></div>`;
  $('#quit').onclick = home;
  const sq = $('#sayq'); if (sq) sq.onclick = () => say(w.w);
  if (it.kind === 'listen' || (it.kind === 'en' && S.auto)) setTimeout(() => say(w.w), 250);
  app.querySelectorAll('.opt').forEach(b => b.onclick = () => answerQ(b, b.dataset.v, answer));
}

function grade(i, ok) {
  const t = today(), c = card(i);
  S.days[t] = (S.days[t] || 0) + 1;
  if (!c) {
    S.cards[i] = ok ? {b: 2, due: t + INT[2], last: t, n: 1} : {b: 1, due: t, last: t, n: 1};
  } else {
    c.n = (c.n || 0) + 1;
    if (!ok) { c.b = 1; c.due = t; }
    else if (c.last !== t || c.b === 1) { c.b = Math.min(6, c.b + 1); c.due = t + INT[c.b]; }
    c.last = t;
  }
  save();
}

function answerQ(btn, v, answer) {
  const it = Q.items[Q.k], w = W[it.i];
  const isNew = !card(it.i);
  const ok = v !== '' && v === answer;
  app.querySelectorAll('.opt').forEach(b => {
    b.disabled = true;
    if (b.dataset.v === answer) b.classList.add('ok');
  });
  if (!ok && v) btn.classList.add('bad');
  grade(it.i, ok);
  if (ok) Q.ok++;
  else {
    Q.wrong.push(it.i);
    if (!Q.retried.has(it.i)) { Q.retried.add(it.i); Q.items.push({i: it.i, kind: 'en'}); }
  }
  const easy = ok && isNew ? `<button class="btn ghost small" id="easy">⚡ Massa fàcil: ja la sé segur</button>` : '';
  $('#fb').innerHTML = `
  <div class="fb ${ok ? 'ok' : 'bad'}">
    <div>${ok ? '✅ Molt bé' : v ? '❌ No' : '🤷 Ara ja la saps'}</div>
    <div class="w">${esc(w.w)} <button class="say" id="sayf">🔊</button></div>
    <div class="ca">${esc(w.c.join(' · '))} <span class="pill">${esc(POS[w.p] || '')}</span></div>
    ${w.d ? `<div class="def">📘 ${esc(w.d)}</div>` : ''}
    ${w.x ? `<div class="ex">💬 ${esc(w.x)} <button class="say" id="sayx" style="padding:2px 10px">🔊</button></div>` : ''}
  </div>
  ${easy}
  <button class="btn" id="next">Següent ➜</button>`;
  $('#sayf').onclick = () => say(w.w);
  const sx = $('#sayx'); if (sx) sx.onclick = () => say(w.x, 0.9);
  if (!ok && S.auto) say(w.w);
  if (easy) $('#easy').onclick = () => { const c = card(it.i); c.b = 5; c.due = today() + INT[5]; save(); next(); };
  $('#next').onclick = next;
  $('#next').scrollIntoView({behavior: 'smooth', block: 'nearest'});
}

function next() {
  Q.k++;
  if (Q.k < Q.items.length) { ask(); return; }
  const wrong = [...new Set(Q.wrong)];
  app.innerHTML = `
  <div class="done">🏁</div>
  <section class="card"><h1>Tanda acabada</h1>
    <p>Encerts: <b>${Q.ok}</b> de ${Q.items.length} respostes · apreses en total: <b>${learned()}</b>/${N}</p>
    ${wrong.length ? `<h2>Per repassar</h2><ul class="list">${wrong.map(i => `<li><b>${esc(W[i].w)}</b><span class="muted">${esc(W[i].c.join(', '))}</span></li>`).join('')}</ul>` : '<p>Cap error. 👏</p>'}
    <button class="btn" id="again">▶️ Una altra tanda</button>
    <button class="btn ghost" id="back">Inici</button>
  </section>`;
  $('#again').onclick = () => start(false);
  $('#back').onclick = home;
}

// --- opcions ---------------------------------------------------------------------------------------
function openDlg(html) { $('#dlgbody').innerHTML = html; $('#dlg').showModal(); }

function options() {
  openDlg(`<h2>Opcions</h2>
  <p><b>Preguntes per tanda</b></p>
  <div class="row">${[10, 20, 30].map(n => `<button class="btn ${S.goal === n ? '' : 'ghost'} small" data-g="${n}">${n}</button>`).join('')}</div>
  <p><label><input type="checkbox" id="auto" ${S.auto ? 'checked' : ''}> Pronuncia la paraula automàticament</label></p>
  <p><b>Còpia del progrés</b> <span class="muted small">(es desa només en aquest navegador)</span></p>
  <div class="row"><button class="btn ghost small" id="exp">⬇️ Exporta</button><button class="btn ghost small" id="imp">⬆️ Importa</button></div>
  <input type="file" id="file" accept=".json,application/json" hidden>
  <p class="muted small" style="margin-top:16px"><b>Com funciona</b>: cada dia et surten les paraules que toca repassar i, després, paraules noves del bloc actual.
  Una paraula nova encertada torna l'endemà; la tornes a encertar i torna d'aquí 3 dies; quan l'has encertada 3 dies diferents, compta com a apresa.
  Si falles, torna a començar. <b>No endevinis</b>: amb 🤷 aprens més.</p>
  <p class="muted small"><b>D'on surten les paraules</b>: llista de freqüència <a href="https://www.newgeneralservicelist.com">New General Service List</a> (Browne, Culligan i Phillips, CC BY-SA 4.0);
  traduccions al català del diccionari d'<a href="https://github.com/apertium/apertium-eng-cat">Apertium eng-cat</a> (GPL-3.0); definicions, exemples i pronunciació
  d'<a href="https://en-word.net">Open English WordNet</a> (CC BY 4.0, derivat de Princeton WordNet). Les traduccions són automàtiques: si alguna és estranya, mana la definició en anglès.</p>
  <button class="btn ghost small" id="reset" style="color:#c0392b">Esborra tot el progrés</button>`);
  $('#dlgbody').querySelectorAll('[data-g]').forEach(b => b.onclick = () => { S.goal = +b.dataset.g; save(); options(); home(); });
  $('#auto').onchange = e => { S.auto = e.target.checked; save(); };
  $('#exp').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], {type: 'application/json'}));
    a.download = `3000words-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  $('#imp').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    try { const s = JSON.parse(await e.target.files[0].text()); if (!s.cards) throw 0; S = Object.assign(load(), s); save(); $('#dlg').close(); home(); }
    catch (err) { alert('Aquest fitxer no és una còpia de 3000 Words.'); }
  };
  $('#reset').onclick = () => { if (confirm('Segur? Perdràs tot el progrés.')) { S = {cards: {}, cur: 3, goal: 20, auto: true, days: {}}; save(); $('#dlg').close(); home(); } };
}

$('#menu').onclick = options;
$('#home').onclick = e => { e.preventDefault(); home(); };
home();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
