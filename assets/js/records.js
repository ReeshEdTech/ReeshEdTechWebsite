/* Academic records, qualifications, proofs and resume builder for portfolio.html.
   Visitors read data/portfolio-data.js. On the owner's own computer the page is editable: edits and proof files
   live in this browser (IndexedDB) until "Save to website" writes the public part into the site folder.
   Original proof files are never published: visitors get a small watermarked snapshot of the first page. */
(() => {
'use strict';

const CATS = {
  journal:       { name: 'Paper Publication', one: 'paper publication', icon: 'fa-file-lines', fields: [['authors', 'Authors'], ['venue', 'Journal name'], ['volume', 'Volume, issue, pages'], ['issn', 'ISSN'], ['indexing', 'Indexing (Scopus, SCI, UGC…)'], ['link', 'DOI or link']] },
  conference:    { name: 'Conference Publication', one: 'conference publication', icon: 'fa-users-rectangle', fields: [['authors', 'Authors'], ['venue', 'Conference name'], ['place', 'Place'], ['indexing', 'Publisher or indexing'], ['link', 'DOI or link']] },
  patent:        { name: 'Patent', one: 'patent', icon: 'fa-lightbulb', fields: [['authors', 'Inventors'], ['number', 'Application or patent number'], ['status', 'Status', ['Filed', 'Published', 'Granted']], ['venue', 'Patent office or country'], ['link', 'Link']] },
  funding:       { name: 'Funding', one: 'funding', icon: 'fa-hand-holding-dollar', fields: [['venue', 'Funding agency (AICTE, DST, SPPU…)'], ['scheme', 'Scheme'], ['amount', 'Amount (e.g. ₹5,00,000)'], ['role', 'Your role (PI, Co-PI…)'], ['duration', 'Duration'], ['status', 'Status', ['Applied', 'Sanctioned', 'Ongoing', 'Completed']], ['link', 'Link']] },
  course:        { name: 'Online Courses', one: 'online course', icon: 'fa-laptop', fields: [['venue', 'Platform (NPTEL, Coursera…)'], ['duration', 'Duration'], ['score', 'Score or grade'], ['link', 'Certificate link']] },
  training:      { name: 'Trainings', one: 'training', icon: 'fa-chalkboard-user', fields: [['venue', 'Organised by'], ['area', 'Area'], ['duration', 'Duration'], ['mode', 'Mode', ['Online', 'Offline', 'Hybrid']]] },
  fdp:           { name: 'FDP', one: 'FDP', icon: 'fa-person-chalkboard', fields: [['venue', 'Organised by'], ['sponsor', 'Sponsored by (AICTE, ATAL…)'], ['duration', 'Duration'], ['mode', 'Mode', ['Online', 'Offline', 'Hybrid']]] },
  workshop:      { name: 'Workshops', one: 'workshop', icon: 'fa-screwdriver-wrench', fields: [['venue', 'Organised by'], ['role', 'Your role', ['Attended', 'Conducted', 'Coordinated']], ['duration', 'Duration'], ['mode', 'Mode', ['Online', 'Offline', 'Hybrid']]] },
  achievement:   { name: 'Achievement', one: 'achievement', icon: 'fa-trophy', fields: [['venue', 'Awarded by'], ['level', 'Level', ['Institute', 'University', 'State', 'National', 'International']]] },
  participation: { name: 'Participation', one: 'participation', icon: 'fa-hand', fields: [['venue', 'Event or organiser'], ['role', 'Your role'], ['level', 'Level', ['Institute', 'University', 'State', 'National', 'International']]] }
};
const LISTS = {
  qualifications: { name: 'Qualification', icon: 'fa-graduation-cap', add: 'Add qualification', titleLabel: 'Degree or exam (PhD, M.E., B.E., HSC, SSC…)', fields: [['area', 'Specialisation'], ['venue', 'College or school'], ['board', 'University or board'], ['when', 'Year of passing'], ['score', 'Percentage or CGPA'], ['status', 'Status', ['Completed', 'Pursuing']]] },
  experience:     { name: 'Work Experience', icon: 'fa-briefcase', add: 'Add experience', titleLabel: 'Position', fields: [['venue', 'Organisation'], ['when', 'Period (e.g. Jul 2020 to present)'], ['area', 'Subjects or responsibilities']] }
};
const PROJECTS = [
  ['TopStudyMaterial (founder)', 'Free study platform for SPPU engineering students, with 60+ pages of notes, solved papers and study tools. topstudymaterial.com'],
  ['ReeshEdTech', 'YouTube channel with syllabus-aligned lectures in 13+ playlists.'],
  ['PhD Research Dashboard', 'Workspace for guides, scholars and the department office to track research progress.']
];
const PDFLIB = { src: 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js', sri: 'sha512-z8IYLHO8bTgFqj+yrPyIJnzBDf7DDhWwiEsk4sY+Oe6J2M+WQequeGS7qioI5vT6rXgVRb4K1UVQC5ER7MKzKQ==' };
const PDFJS = { base: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', sri: 'sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ==' };
const TYPES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_FILE = 10 * 1024 * 1024;

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = s => { s = String(s || '').trim(); if (/^10\.\d{4,}\//.test(s)) s = 'https://doi.org/' + s; return /^https?:\/\//i.test(s) ? s : ''; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clone = o => JSON.parse(JSON.stringify(o));
const yearName = n => `${n}-${String((n + 1) % 100).padStart(2, '0')}`;
const yearOf = date => { const [y, m] = date.split('-').map(Number); return yearName(m >= 7 ? y : y - 1); }; // July to June
const now = new Date();
const thisYear = yearName(now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1);
const fmt = d => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const dates = r => r.start ? fmt(r.start) + (r.end && r.end !== r.start ? ' to ' + fmt(r.end) : '') : '';

const isLocal = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
let editing = isLocal, state, year = thisYear, cat = 'all';

/* ---------- storage ---------- */
let dbp;
const db = () => dbp ||= new Promise((ok, no) => {
  const q = indexedDB.open('reshma-portfolio', 1);
  q.onupgradeneeded = () => { q.result.createObjectStore('kv'); q.result.createObjectStore('files'); };
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
});
const tx = async (stores, mode, fn) => {
  const t = (await db()).transaction(stores, mode);
  const out = fn(t);
  return new Promise((ok, no) => { t.oncomplete = () => ok(out?.result); t.onerror = t.onabort = () => no(t.error || new Error('Storage failed')); });
};
const getFile = id => tx('files', 'readonly', t => t.objectStore('files').get(id));
/* The record and its files are written together, so a failure can't leave one without the other. */
const commit = (next, files = [], drop = []) => tx(['kv', 'files'], 'readwrite', t => {
  t.objectStore('kv').put(next, 'state');
  files.forEach(([id, blob]) => t.objectStore('files').put(blob, id));
  drop.forEach(id => t.objectStore('files').delete(id));
}).then(() => { state = next; render(); });
const proofBlob = async p => isLocal ? await getFile(p.id).catch(() => null) : null; // originals exist only on the owner's computer

/* ---------- proof pictures ---------- */
const loadScript = (src, sri) => new Promise((ok, no) => {
  const s = Object.assign(document.createElement('script'), { src, integrity: sri, crossOrigin: 'anonymous', onload: ok });
  s.onerror = () => { s.remove(); no(new Error('library')); };
  document.head.append(s);
});
const loadImg = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
async function drawProof(blob, max) { // first page of a PDF, or the photo itself
  const c = document.createElement('canvas'), g = c.getContext('2d');
  const size = (w, h) => { const k = Math.min(1, max / Math.max(w, h)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); };
  if (blob.type === 'application/pdf') {
    if (!window.pdfjsLib) await loadScript(PDFJS.base + 'pdf.min.js', PDFJS.sri);
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS.base + 'pdf.worker.min.js';
    const pdf = await pdfjsLib.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false }).promise;
    try {
      const page = await pdf.getPage(1), v = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: max / Math.max(v.width, v.height) });
      size(viewport.width, viewport.height);
      await page.render({ canvasContext: g, viewport }).promise;
    } finally { pdf.destroy(); }
  } else {
    const url = URL.createObjectURL(blob);
    try { const im = await loadImg(url); size(im.naturalWidth, im.naturalHeight); g.drawImage(im, 0, 0, c.width, c.height); } finally { URL.revokeObjectURL(url); }
  }
  return c;
}
async function drawSnapshot(blob) {
  const c = await drawProof(blob, 1000), g = c.getContext('2d'), z = Math.max(14, Math.round(Math.max(c.width, c.height) / 34)), t = `${state.profile.name || 'Preview'}  ·  Preview only`;
  g.translate(c.width / 2, c.height / 2); g.rotate(-Math.PI / 7);
  g.font = `700 ${z}px sans-serif`; g.textAlign = 'center'; g.fillStyle = 'rgba(60,40,140,.22)';
  const w = g.measureText(t).width + z * 4, r = Math.hypot(c.width, c.height) / 2;
  for (let y = -r, i = 0; y < r; y += z * 5, i++) for (let x = -r - (i % 2) * w / 2; x < r + w; x += w) g.fillText(t, x, y);
  return c;
}
async function showProof(p, title) {
  const original = await proofBlob(p), own = editing && original;
  $('proofHead').textContent = title; $('proofGet').hidden = !own;
  $('proofNote').textContent = own ? (p.hidden ? 'Hidden from visitors.' : 'Visitors see only a small watermarked snapshot, with no download button.') + (original.type === 'application/pdf' ? ' First page shown; the download has every page.' : '') : 'Preview only.';
  $('proofBody').innerHTML = '<p class="hint">Loading…</p>'; $('proofDlg').showModal();
  try {
    let c;
    if (own) c = await drawProof(original, 1600);
    else if (original) c = await drawSnapshot(original);
    else { const im = await loadImg(p.file); c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0); }
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Proof: ' + title);
    $('proofBody').replaceChildren(c);
  } catch { $('proofBody').innerHTML = `<p class="hint">${own ? 'This file can’t be previewed. It may be damaged, password-protected, or you may be offline. You can still download it.' : 'This proof could not be shown.'}</p>`; }
  $('proofGet').onclick = () => saveBlob(original, p.name || 'proof');
}

/* ---------- small helpers ---------- */
let toastT;
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  t.setAttribute('role', 'status');
  (document.querySelector('dialog[open]') || document.body).append(t);
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 7000);
}
function saveBlob(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const allItems = s => [...s.records, ...s.qualifications, ...s.experience];
const visibleProofs = item => (item.proofs || []).filter(p => editing || !p.hidden);
const byDate = (a, b) => (b.year || '').localeCompare(a.year || '') || (b.start || '').localeCompare(a.start || '');
const years = () => [...new Set([thisYear, '2026-27', '2025-26', ...state.records.map(r => r.year).filter(Boolean)])].sort().reverse();
const detailText = (item, defs) => defs.filter(([k]) => !['link', 'when', 'status'].includes(k) && item.fields?.[k]).map(([k]) => (k === 'issn' ? 'ISSN ' : '') + item.fields[k]).join(' · ');

/* ---------- page ---------- */
function itemCard(item, list) {
  const c = CATS[item.category], f = item.fields || {}, url = safeUrl(f.link);
  const when = list === 'records' ? dates(item) || item.year || (editing ? 'Year not added' : '') : f.when;
  const proofs = visibleProofs(item);
  return `<article class="card rec">
    <div class="rec-meta"><span class="rec-kind"><i class="fas ${c ? c.icon : LISTS[list].icon}" aria-hidden="true"></i>${esc(c ? c.name : f.status || LISTS[list].name)}</span><span>${esc(when)}</span></div>
    <h4>${esc(item.title)}</h4>
    ${detailText(item, c ? c.fields : LISTS[list].fields) ? `<p>${esc(detailText(item, c ? c.fields : LISTS[list].fields))}</p>` : ''}
    ${c && f.status ? `<p>Status: ${esc(f.status)}</p>` : ''}
    ${item.notes ? `<p>${esc(item.notes)}</p>` : ''}
    ${url || proofs.length || editing ? `<div class="rec-acts">
      ${url ? `<a class="sbtn" href="${esc(url)}" target="_blank" rel="noopener">Open link</a>` : ''}
      ${proofs.map((p, i) => `<button type="button" class="sbtn" data-proof="${esc(p.id)}"><i class="fas ${p.hidden ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>View proof${proofs.length > 1 ? ' ' + (i + 1) : ''}${p.hidden ? ' (hidden)' : ''}</button>`).join('')}
      ${editing ? `<button type="button" class="sbtn" data-edit="${esc(item.id)}" data-list="${list}" aria-label="Edit ${esc(item.title)}">Edit</button>` : ''}
    </div>` : ''}</article>`;
}
function render() {
  $('edBar').hidden = !isLocal;
  $('edText').innerHTML = editing
    ? '<b>Editing on your computer.</b> Visitors can’t see this bar. Your changes appear on the live site after “Save to website” and your usual upload.'
    : '<b>Visitor view.</b> This is what other people see.';
  document.querySelectorAll('[data-owner]').forEach(e => e.hidden = !editing);
  $('resLabel').textContent = editing ? 'Without attachments' : 'Download resume';
  $('edToggle').textContent = editing ? 'View as visitor' : 'Back to editing';

  const ys = ['all', ...years()];
  if (!ys.includes(year)) year = thisYear;
  $('years').innerHTML = ys.map(y => `<button type="button" role="tab" id="yr-${y}" aria-controls="recPanel" aria-selected="${y === year}" tabindex="${y === year ? 0 : -1}" data-year="${y}">${y === 'all' ? 'All years' : y}</button>`).join('');
  if (LISTS[cat] && !editing && !state[cat].length) cat = 'all';
  const inYear = state.records.filter(r => year === 'all' || r.year === year);
  $('cats').innerHTML = [['all', { name: 'All', icon: 'fa-layer-group' }], ...Object.entries(LISTS).filter(([k]) => editing || state[k].length), ...Object.entries(CATS)].map(([k, c]) =>
    `<button type="button" aria-pressed="${k === cat}" data-cat="${k}"><i class="fas ${c.icon}" aria-hidden="true"></i>${c.name}<em>${LISTS[k] ? state[k].length : inYear.filter(r => k === 'all' || r.category === k).length}</em></button>`).join('');
  $('homeTabs').innerHTML = [...document.querySelectorAll('#cats button')].slice(1).map(b => `<button type="button" data-go="${b.dataset.cat}">${b.querySelector('i').outerHTML}${esc((CATS[b.dataset.cat] || LISTS[b.dataset.cat]).name)}</button>`).join('');
  const own = LISTS[cat], list = own ? cat : 'records';
  const shown = own ? state[cat] : inYear.filter(r => cat === 'all' || r.category === cat).sort(byDate);
  const what = own ? own.name : cat === 'all' ? 'All records' : CATS[cat].name, span = own || year === 'all' ? 'all years' : year;
  const addText = own ? own.add : cat === 'all' ? 'Add details' : 'Add ' + CATS[cat].one;
  $('recTitle').textContent = `${what}, ${span}`;
  $('addBtn').dataset.add = list; $('addText').textContent = addText;
  $('recPanel').setAttribute('aria-labelledby', 'yr-' + year);
  $('recList').innerHTML = shown.map(r => itemCard(r, list)).join('') ||
    `<div class="empty"><b>${cat === 'all' ? 'No records' : 'Nothing under ' + what} for ${span} yet</b>${editing ? 'Fill in the form once. It stays saved and also goes into your resume.<br><button type="button" class="sbtn pri" data-add="${list}">${esc(addText)}</button>' : 'Choose another year or category.'}</div>`;
}

/* ---------- add and edit form ---------- */
let form; // { list, item, isNew, files: Map(id -> File) }
const input = (key, label, opts, val = '', attrs = '') => `<label class="fld"><span>${esc(label)}</span>${opts
  ? `<select name="${key}"><option value="">Select</option>${opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
  : `<input name="${key}" value="${esc(val)}" ${attrs}>`}</label>`;

function openForm(list, id) {
  const found = id && state[list].find(x => x.id === id);
  form = { list, isNew: !found, files: new Map(), item: found ? clone(found) : { id: uid(), title: '', fields: {}, proofs: [], ...(list === 'records' ? { category: cat === 'all' ? 'journal' : cat, year: year === 'all' ? thisYear : year } : {}) } };
  drawForm(); $('itemDlg').showModal();
}
function readForm() {
  const d = new FormData($('itemForm')), it = form.item;
  it.title = (d.get('title') || '').trim();
  it.notes = (d.get('notes') || '').trim();
  if (form.list === 'records') { it.category = d.get('category'); it.year = d.get('year'); it.start = d.get('start'); it.end = d.get('end'); }
  $('itemForm').querySelectorAll('[name^="f."]').forEach(e => { it.fields[e.name.slice(2)] = e.value.trim(); });
}
function drawForm() {
  const { list, item, isNew } = form, rec = list === 'records', c = CATS[item.category], defs = rec ? c.fields : LISTS[list].fields;
  const y0 = Number(thisYear.slice(0, 4)), opts = Array.from({ length: 35 }, (_, i) => yearName(y0 + 1 - i));
  $('itemHead').textContent = `${isNew ? 'Add' : 'Edit'} ${rec ? c.one : LISTS[list].name.toLowerCase()}`;
  $('itemDel').hidden = isNew;
  $('itemBody').innerHTML = `
    ${rec ? `<label class="fld wide"><span>Category</span><select name="category" id="fCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}"${k === item.category ? ' selected' : ''}>${v.name}</option>`).join('')}</select></label>` : ''}
    <label class="fld wide"><span>${rec ? 'Title' : esc(LISTS[list].titleLabel)}</span><input name="title" required maxlength="400" value="${esc(item.title)}"></label>
    ${rec ? `${input('start', 'Date or start date', null, item.start, 'type="date" id="fStart"')}${input('end', 'End date (optional)', null, item.end, 'type="date"')}${input('year', 'Academic year (July to June)', opts, item.year).replace('<select', '<select id="fYear"')}` : ''}
    ${defs.map(([k, l, o]) => input('f.' + k, l, o, item.fields[k])).join('')}
    <label class="fld wide"><span>Notes (optional)</span><textarea name="notes" maxlength="1000">${esc(item.notes)}</textarea></label>
    <div class="wide"><span class="lbl">Proof (certificate, marksheet, first page…)</span>
      <button type="button" class="sbtn" id="fPick">Choose files</button> <span class="hint">PDF, JPG, PNG or WebP, up to 10 MB each</span>
      <input type="file" id="fFile" accept=".pdf,.jpg,.jpeg,.png,.webp" multiple hidden>
      ${item.proofs.map(p => `<div class="pf"><b>${esc(p.name || 'Proof')}</b><label class="ck"><input type="checkbox" data-pub="${esc(p.id)}"${p.hidden ? '' : ' checked'}>Show snapshot to everyone</label><button type="button" class="sbtn bad" data-rm="${esc(p.id)}" aria-label="Remove ${esc(p.name || 'proof')}">Remove</button></div>`).join('')}
      <p class="hint" style="margin-top:8px">Visitors see only a small watermarked picture of the first page. The original stays on this computer, and only you can download it. Untick a file to hide it completely, for example if it shows an ID number or address.</p></div>
    <p class="err" id="itemErr" role="alert" hidden></p>`;
}
const formErr = m => { const e = $('itemErr'); e.textContent = m; e.hidden = !m; if (m) e.scrollIntoView({ block: 'nearest' }); };

$('itemForm').addEventListener('input', () => { form.dirty = true; });
window.addEventListener('beforeunload', e => { if (editing && $('itemDlg').open && form?.dirty) e.preventDefault(); }); // details not saved yet
$('itemForm').addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fCat') { readForm(); drawForm(); }
  else if (t.id === 'fStart' && t.value) $('fYear').value = yearOf(t.value);
  else if (t.dataset.pub) form.item.proofs.find(p => p.id === t.dataset.pub).hidden = !t.checked;
  else if (t.id === 'fFile') {
    const bad = [];
    readForm();
    for (const f of t.files) {
      if (!TYPES[f.type] || f.size > MAX_FILE) { bad.push(f.name); continue; }
      const p = { id: uid(), name: f.name, type: f.type, hidden: false };
      form.files.set(p.id, f); form.item.proofs.push(p);
    }
    drawForm();
    if (bad.length) formErr(`Not added: ${bad.join(', ')}. Use a PDF, JPG, PNG or WebP file under 10 MB.`);
  }
});
$('itemForm').addEventListener('click', e => {
  if (e.target.closest('#fPick')) $('fFile').click();
  const rm = e.target.closest('[data-rm]');
  if (rm) { readForm(); form.item.proofs = form.item.proofs.filter(p => p.id !== rm.dataset.rm); form.files.delete(rm.dataset.rm); drawForm(); }
});
$('itemForm').addEventListener('submit', async e => {
  e.preventDefault(); readForm();
  const { list, item, isNew, files } = form;
  if (!item.title) return formErr('Enter a title.');
  if (list === 'records') {
    if (item.start && item.end && item.end < item.start) return formErr('The end date is before the start date.');
    if (!item.year) return formErr('Choose the academic year.');
  }
  for (const [k, v] of Object.entries(item.fields)) if (!v) delete item.fields[k];
  if (item.fields.link && !safeUrl(item.fields.link)) return formErr('The link should start with https:// (or be a DOI such as 10.1000/xyz).');
  const next = clone(state), old = state[list].find(x => x.id === item.id);
  if (isNew) next[list].push(item); else next[list][next[list].findIndex(x => x.id === item.id)] = item;
  const keep = new Set(item.proofs.map(p => p.id));
  if (list === 'records') { year = item.year; cat = item.category; } else cat = list;
  try { await commit(next, [...files], (old?.proofs || []).filter(p => !keep.has(p.id)).map(p => p.id)); }
  catch (err) { return formErr('Could not save: ' + (err?.message || 'browser storage is full or blocked') + '.'); }
  navigator.storage?.persist?.();
  $('itemDlg').close(); toast('Saved on this computer.');
});
$('itemDel').addEventListener('click', async () => {
  if (!confirm(`Delete “${form.item.title}” and its proofs? This can’t be undone.`)) return;
  const next = clone(state), old = state[form.list].find(x => x.id === form.item.id);
  next[form.list] = next[form.list].filter(x => x.id !== old.id);
  try { await commit(next, [], old.proofs.map(p => p.id)); $('itemDlg').close(); toast('Deleted.'); } catch { formErr('Could not delete it. Try again.'); }
});

/* ---------- profile ---------- */
const PROFILE = [['name', 'Name'], ['designation', 'Designation'], ['email', 'Email'], ['phone', 'Phone (never published on the website)'], ['location', 'City']];
$('profileBtn').addEventListener('click', () => {
  $('profBody').innerHTML = PROFILE.map(([k, l]) => input(k, l, null, state.profile[k], k === 'name' ? 'required' : '')).join('') +
    `<label class="fld wide"><span>Profile summary</span><textarea name="summary" maxlength="1200" style="min-height:150px">${esc(state.profile.summary)}</textarea></label>`;
  $('profDlg').showModal();
});
$('profForm').addEventListener('submit', async e => {
  e.preventDefault();
  const next = clone(state);
  new FormData(e.target).forEach((v, k) => { next.profile[k] = v.trim(); });
  try { await commit(next); $('profDlg').close(); toast('Resume details saved.'); } catch { toast('Could not save. Browser storage may be blocked.'); }
});

/* ---------- save to website, backup, restore ---------- */
function publicState(done) { // done: ids of proofs whose snapshot is in the site folder
  const s = clone(state); delete s.profile.phone;
  allItems(s).forEach(it => { it.proofs = it.proofs.filter(p => done.has(p.id)).map(p => ({ id: p.id, file: `data/proofs/${p.id}.jpg` })); });
  return s;
}
$('publishBtn').addEventListener('click', async () => {
  if (!window.showDirectoryPicker) return toast('Saving to the website folder needs Chrome or Edge on a computer.');
  let dir;
  try { dir = await showDirectoryPicker({ id: 'portfolio-site', mode: 'readwrite' }); } catch (e) { if (e.name !== 'AbortError') toast('The folder could not be opened.'); return; }
  try { await dir.getFileHandle('portfolio.html'); } catch { return toast('Choose the website folder that contains portfolio.html.'); }
  const btn = $('publishBtn'); btn.disabled = true;
  try {
    const data = await dir.getDirectoryHandle('data', { create: true }), pdir = await data.getDirectoryHandle('proofs', { create: true });
    const write = async (d, name, body) => { const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(body); await w.close(); };
    const done = new Set(), failed = [];
    for (const p of allItems(state).flatMap(i => i.proofs).filter(p => !p.hidden)) {
      const original = await proofBlob(p);
      if (!original) { if (p.file) done.add(p.id); else failed.push(p.name || 'a proof'); continue; } // no original here: keep the snapshot already published
      try {
        const c = await drawSnapshot(original);
        await write(pdir, p.id + '.jpg', await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('image')), 'image/jpeg', .72)));
        done.add(p.id);
      } catch { failed.push(p.name || 'a proof'); }
    }
    const out = publicState(done);
    await write(data, 'portfolio-data.js', '/* Public data for portfolio.html. Written by the "Save to website" button; anything in this file is visible to visitors. */\nwindow.PORTFOLIO_DATA = ' + JSON.stringify(out, null, 2) + ';\n');
    for (const p of allItems(window.PORTFOLIO_DATA).flatMap(i => i.proofs || [])) { // snapshots that are no longer shown
      const name = (p.file || '').split('/').pop();
      if (name && !(done.has(p.id) && name === p.id + '.jpg')) await pdir.removeEntry(name).catch(() => {});
    }
    window.PORTFOLIO_DATA = out;
    toast(failed.length ? `Saved, but no snapshot could be made for ${failed.join(', ')}. The file may be damaged or password-protected, or you may be offline.` : 'Saved to the website folder. Upload the site as usual to make it live.');
  } catch (e) { toast('Could not write to the website folder: ' + e.message); } finally { btn.disabled = false; }
});
const toB64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
$('backupBtn').addEventListener('click', async () => {
  const files = {}; let lost = 0;
  for (const p of allItems(state).flatMap(i => i.proofs)) { const b = await proofBlob(p); if (b) files[p.id] = await toB64(b); else lost++; }
  saveBlob(new Blob([JSON.stringify({ app: 'reshma-portfolio', state, files })], { type: 'application/json' }), `portfolio-backup-${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}.json`);
  toast(lost ? `Backup downloaded, but ${lost} proof file could not be read.` : 'Backup downloaded. It includes your original proofs, so keep it somewhere safe.');
});
$('restoreBtn').addEventListener('click', () => $('restoreFile').click());
$('restoreFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const b = JSON.parse(await f.text());
    if (b.app !== 'reshma-portfolio' || !Array.isArray(b.state?.records)) throw 0;
    if (!confirm('Replace everything saved in this browser with this backup?')) return;
    const files = [];
    for (const [id, u] of Object.entries(b.files || {})) files.push([id, await (await fetch(u)).blob()]);
    await commit(normal(b.state), files); toast('Backup restored.');
  } catch { toast('That file is not a portfolio backup.'); }
});

/* ---------- resume options ---------- */
function resumeSections() {
  const s = [];
  if (state.profile.summary) s.push(['summary', 'Profile summary']);
  if (state.qualifications.length) s.push(['qualifications', 'Qualifications', state.qualifications]);
  if (state.experience.length) s.push(['experience', 'Work experience', state.experience]);
  for (const [k, c] of Object.entries(CATS)) { const l = state.records.filter(r => r.category === k).sort(byDate); if (l.length) s.push([k, c.name, l]); }
  return [...s, ['projects', 'Projects'], ['skills', 'Skills']];
}
function openResume(withProofs) {
  const ys = [...new Set(state.records.map(r => r.year || ''))].sort().reverse();
  withProofs = withProofs && editing; // full proofs are for the owner only
  $('resBody').innerHTML = `
    <div class="wide"${editing ? '' : ' hidden'}><span class="lbl">Attachments</span><div class="yr-ck">
      <label class="ck"><input type="radio" name="att" value="1"${withProofs ? ' checked' : ''}>With attachments</label>
      <label class="ck"><input type="radio" name="att" value=""${withProofs ? '' : ' checked'}>Without attachments</label></div></div>
    ${ys.length ? `<div class="wide"><span class="lbl">Years</span><div class="yr-ck">${ys.map(y => `<label class="ck"><input type="checkbox" name="yr" value="${y}" checked>${y || 'Year not added'}</label>`).join('')}</div></div>` : ''}
    <div class="wide"><span class="lbl">Sections (untick anything you don’t want)</span><div class="opts">${resumeSections().map(([k, name, items]) => `<div>
      <label class="ck"><input type="checkbox" name="sec" value="${k}" checked>${esc(name)}${items ? ` <span class="hint">${items.length}</span>` : ''}</label>
      ${items ? `<details><summary>Choose items</summary>${items.map(i => `<label class="ck"><input type="checkbox" name="item" value="${esc(i.id)}" data-sec="${k}" checked><span>${esc(i.title)}</span></label>`).join('')}</details>` : ''}</div>`).join('')}</div></div>
    <p class="hint wide" id="resCount" role="status"></p>`;
  countResume(); $('resDlg').showModal();
}
function picked() {
  const d = new FormData($('resForm')), secs = new Set(d.getAll('sec')), items = new Set(d.getAll('item')), yrs = new Set(d.getAll('yr'));
  const out = resumeSections().filter(([k]) => secs.has(k)).map(([k, n, l]) => [k, n, l && l.filter(i => items.has(i.id) && (!CATS[k] || yrs.has(i.year || '')))]).filter(([, , l]) => !l || l.length);
  return { attach: editing && !!d.get('att'), sections: out, proofs: out.flatMap(([, , l]) => l || []).flatMap(i => visibleProofs(i).map(p => ({ p, item: i }))) };
}
function countResume() {
  const p = picked(), n = p.sections.reduce((a, [, , l]) => a + (l ? l.length : 0), 0);
  $('resCount').textContent = `${n} ${n === 1 ? 'entry' : 'entries'} in ${p.sections.length} sections` + (p.attach ? `, with ${p.proofs.length} proof ${p.proofs.length === 1 ? 'file' : 'files'} attached.` : ', no attachments.');
}
$('resForm').addEventListener('change', countResume);
$('resForm').addEventListener('submit', async e => {
  e.preventDefault();
  const pick = picked(), b = $('resGo'); b.disabled = true; b.textContent = 'Preparing…';
  try {
    const { bytes, failed, dropped } = await buildResume(pick);
    saveBlob(new Blob([bytes], { type: 'application/pdf' }), `${(state.profile.name || 'Resume').replace(/[^\w]+/g, '-')}-Resume${pick.attach ? '-with-attachments' : ''}.pdf`);
    const notes = [failed.length && `could not attach ${failed.join(', ')} (missing, damaged or password-protected)`, dropped && 'some letters outside English were left out'].filter(Boolean);
    toast(notes.length ? 'Resume downloaded, but ' + notes.join('; ') + '.' : 'Resume downloaded.');
  } catch (err) { console.error(err); toast(window.PDFLib ? 'The resume could not be created: ' + err.message : 'The resume tool could not load. Check your internet connection and try again.'); }
  b.disabled = false; b.textContent = 'Download PDF';
});

/* ---------- resume PDF ---------- */
let libp;
const loadLib = () => libp ||= loadScript(PDFLIB.src, PDFLIB.sri).then(() => window.PDFLib, e => { libp = null; throw e; });
async function imageJpeg(blob) { // also applies phone-photo rotation and keeps the PDF small
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .88))).arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}
async function buildResume({ attach, sections, proofs }) {
  const { PDFDocument, StandardFonts, rgb } = await loadLib();
  const doc = await PDFDocument.create(), reg = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 50, INK = rgb(.09, .1, .17), GREY = rgb(.36, .38, .46), NAVY = rgb(.12, .2, .46);
  let page, y, dropped = false;
  const okChars = new Set(reg.getCharacterSet());
  const clean = s => [...String(s ?? '').replace(/₹/g, 'Rs. ').replace(/[\u2010\u2011\u2212]/g, '-').replace(/\s+/g, ' ')].map(ch => {
    if (okChars.has(ch.codePointAt(0))) return ch;
    const b = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (b && [...b].every(x => okChars.has(x.codePointAt(0)))) return b;
    dropped = true; return '';
  }).join('').trim();
  const newPage = () => { page = doc.addPage([W, H]); y = H - M; };
  const room = h => { if (y - h < M + 14) newPage(); };
  const wrap = (t, f, z, w) => {
    const lines = []; let cur = '';
    for (let word of clean(t).split(' ')) {
      while (f.widthOfTextAtSize(word, z) > w) { // long links and codes
        if (cur) { lines.push(cur); cur = ''; }
        let n = word.length; while (n > 1 && f.widthOfTextAtSize(word.slice(0, n), z) > w) n--;
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      const t2 = cur ? cur + ' ' + word : word;
      if (f.widthOfTextAtSize(t2, z) <= w) cur = t2; else { lines.push(cur); cur = word; }
    }
    if (cur) lines.push(cur);
    return lines;
  };
  const text = (t, { f = reg, z = 10, c = INK, x = M, w = W - 2 * M, gap = 4 } = {}) => {
    for (const l of wrap(t, f, z, w)) { room(z + gap); y -= z; page.drawText(l, { x, y, size: z, font: f, color: c }); y -= gap; }
  };
  const heading = t => {
    room(62); y -= 12; text(t.toUpperCase(), { f: bold, z: 10.5, c: NAVY, gap: 5 });
    page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: .8, color: rgb(.75, .79, .9) }); y -= 7;
  };
  const annex = new Map(); if (attach) proofs.forEach(({ p }, i) => annex.set(p.id, i + 1));

  newPage();
  const P = state.profile;
  text(P.name, { f: bold, z: 23, c: NAVY, gap: 5 });
  if (P.designation) text(P.designation, { z: 11.5, gap: 6 });
  const contact = [P.email, editing && P.phone, P.location, 'linkedin.com/in/reshma-kapadi-2588492a1'].filter(Boolean).join('  |  ');
  text(contact, { z: 9, c: GREY });
  const failed = [], slots = []; // annexure references are drawn after we know which files really opened
  for (const [k, name, items] of sections) {
    if (k === 'summary') { heading(name); text(P.summary, { z: 10, gap: 4.5 }); continue; }
    if (k === 'projects') { heading(name); PROJECTS.forEach(([t, d]) => { room(30); text(t, { f: bold }); text(d, { z: 9.5, c: GREY }); y -= 4; }); continue; }
    if (k === 'skills') { heading(name); document.querySelectorAll('#skills .skill').forEach(s => text(`${s.querySelector('h4').textContent.trim()}: ${[...s.querySelectorAll('.chips span')].map(c => c.textContent).join(', ')}`, { z: 9.5 })); continue; }
    heading(name);
    items.forEach((it, i) => {
      const f = it.fields || {}, defs = CATS[k] ? CATS[k].fields : LISTS[k].fields, when = clean(CATS[k] ? dates(it) || it.year : f.when);
      const ww = when ? reg.widthOfTextAtSize(when, 9) + 14 : 0, lines = wrap(`${CATS[k] ? i + 1 + '. ' : ''}${it.title}`, bold, 10, W - 2 * M - ww);
      room(Math.min(lines.length, 6) * 14 + 16);
      if (when) page.drawText(when, { x: W - M - ww + 14, y: y - 10, size: 9, font: reg, color: GREY });
      lines.forEach(l => { room(14); y -= 10; page.drawText(l, { x: M, y, size: 10, font: bold, color: INK }); y -= 4; });
      const det = [detailText(it, defs), f.status && 'Status: ' + f.status, safeUrl(f.link)].filter(Boolean).join(' · ');
      if (det) text(det, { z: 9.5, c: GREY });
      if (it.notes) text(it.notes, { z: 9.5, c: GREY });
      const mine = visibleProofs(it).filter(p => annex.has(p.id));
      if (mine.length) { room(13); y -= 9; slots.push({ page, y, ids: mine.map(p => p.id) }); y -= 4; }
      y -= 5;
    });
  }
  const own = doc.getPageCount();

  if (attach && proofs.length) {
    const ready = [];
    for (const { p, item } of proofs) {
      try {
        const blob = await proofBlob(p); if (!blob) throw new Error('missing');
        if (blob.type === 'application/pdf') { const src = await PDFDocument.load(await blob.arrayBuffer()); ready.push({ p, item, n: src.getPageCount(), src }); }
        else ready.push({ p, item, n: 1, jpg: await imageJpeg(blob) });
      } catch { failed.push(p.name || 'a proof'); }
    }
    ready.forEach((r, i) => { r.no = i + 1; });
    annex.clear(); ready.forEach(r => annex.set(r.p.id, r.no));
    if (ready.length) {
      newPage(); text('Attachments', { f: bold, z: 17, c: NAVY, gap: 12 });
      const marks = [];
      ready.forEach(r => { room(34); marks.push([page, y - 10]); text(`Annexure ${r.no}: ${r.item.title}`, { f: bold, w: W - 2 * M - 70 }); text(r.p.name || 'Proof', { z: 9, c: GREY }); y -= 6; });
      for (const [i, r] of ready.entries()) {
        const label = `page ${doc.getPageCount() + 1}`;
        marks[i][0].drawText(label, { x: W - M - reg.widthOfTextAtSize(label, 9), y: marks[i][1], size: 9, font: reg, color: GREY });
        if (r.src) (await doc.copyPages(r.src, r.src.getPageIndices())).forEach(p => doc.addPage(p));
        else {
          const im = await doc.embedJpg(r.jpg), pg = doc.addPage([W, H]), s = im.scaleToFit(W - 2 * M, H - 2 * M - 16);
          pg.drawText(`Annexure ${r.no}`, { x: M, y: H - M + 6, size: 9, font: bold, color: NAVY });
          pg.drawImage(im, { x: (W - s.width) / 2, y: (H - 16 - s.height) / 2, width: s.width, height: s.height });
        }
      }
    }
  }
  slots.forEach(s => { const n = s.ids.map(id => annex.get(id)).filter(Boolean); if (n.length) s.page.drawText('Proof: Annexure ' + n.join(', '), { x: M, y: s.y, size: 9, font: reg, color: NAVY }); });
  const stamp = `Updated ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  doc.getPages().slice(0, own).forEach((p, i) => {
    const r = `Page ${i + 1} of ${own}`;
    p.drawText(stamp, { x: M, y: 28, size: 8, font: reg, color: GREY });
    p.drawText(r, { x: W - M - reg.widthOfTextAtSize(r, 8), y: 28, size: 8, font: reg, color: GREY });
  });
  doc.setTitle(clean(P.name) + ' - Resume'); doc.setAuthor(clean(P.name));
  return { bytes: await doc.save(), failed, dropped };
}

/* ---------- clicks and start ---------- */
$('records').addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.year) { year = d.year; if (LISTS[cat]) cat = 'all'; render(); $('yr-' + year).focus(); }
  else if (d.cat) { cat = d.cat; render(); document.querySelector(`[data-cat="${cat}"]`).focus(); }
  else if (d.add) openForm(d.add);
  else if (d.edit) openForm(d.list, d.edit);
  else if (d.resume !== undefined) openResume(d.resume === 'with');
  else if (d.proof) {
    const item = allItems(state).find(i => i.proofs.some(p => p.id === d.proof));
    showProof(item.proofs.find(p => p.id === d.proof), item.title);
  }
});
$('homeTabs').addEventListener('click', e => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  cat = b.dataset.go; render(); $('years').scrollIntoView(); document.querySelector(`[data-cat="${cat}"]`)?.focus({ preventScroll: true });
});
$('years').addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return;
  const l = ['all', ...years()]; e.preventDefault();
  year = l[(l.indexOf(year) + step + l.length) % l.length]; if (LISTS[cat]) cat = 'all'; render(); $('yr-' + year).focus();
});
$('edToggle').addEventListener('click', () => { editing = !editing; render(); });
['contextmenu', 'dragstart'].forEach(ev => $('proofBody').addEventListener(ev, e => { if (!editing) e.preventDefault(); }));
document.querySelectorAll('.dlg [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

function normal(s) {
  s = clone(s);
  for (const k of ['records', 'qualifications', 'experience']) s[k] = (s[k] || []).map(i => ({ ...i, fields: i.fields || {}, proofs: i.proofs || [] }));
  s.records = s.records.filter(r => CATS[r.category]); s.profile = s.profile || {};
  return s;
}
(async () => {
  window.PORTFOLIO_DATA ||= { profile: { name: 'Reshma Kapadi' }, records: [], qualifications: [], experience: [] };
  state = normal(window.PORTFOLIO_DATA);
  if (isLocal) try { const s = await tx('kv', 'readonly', t => t.objectStore('kv').get('state')); if (s) state = normal(s); } catch { toast('This browser is blocking storage, so changes can’t be saved here.'); }
  if (editing || !state.records.some(r => r.year === year)) year = 'all'; // after a refresh, show every saved entry
  render();
})();
})();
