// The full score, engraved by Verovio from the MusicXML. It has the same methods as a score from
// ../common/score.js, except that places are times, in quarter notes.
const VEROVIO = 'https://cdn.jsdelivr.net/npm/verovio@6.5.0/dist/';
let loading;
async function load() {
  const [{ default: start }, { VerovioToolkit }] = await Promise.all([import(VEROVIO + 'verovio-module.mjs'), import(VEROVIO + 'verovio.mjs')]);
  return new VerovioToolkit(await start());
}

// doc: the MusicXML document; view: { first, last, start }, the chosen bars and where playing starts;
// without: the id of a part to leave out
export function createFullScore(box, doc, view, without) {
let toolkit, times = [], measures = [], systems = [], lit = [], glow, here, now = -1, wanted = 0;

async function render() {
  const turn = ++wanted;
  if (!toolkit) {
    // A failed load can be tried again.
    toolkit = await (loading ??= load().catch(e => { loading = null; throw e; }));
    if (turn !== wanted) return;
  }
  const width = box.clientWidth, w = Math.max(width, 760), scale = width < 700 ? 30 : 36;
  if (!width) return;
  toolkit.setOptions({ scale, pageWidth: Math.round(w * 100 / scale), pageHeight: 60000, adjustPageHeight: true, breaks: 'auto', header: 'none', footer: 'none', expandNever: true,
    font: 'Bravura', svgViewBox: true, mnumInterval: 1, pageMarginTop: 60, pageMarginBottom: 40, pageMarginLeft: 60, pageMarginRight: 10, spacingSystem: 14, systemDivider: 'none' });
  toolkit.loadData(xml());
  box.innerHTML = '<div class="pages"></div>';
  const pages = box.firstChild;
  for (let p = 1; p <= toolkit.getPageCount(); p++) pages.insertAdjacentHTML('beforeend', toolkit.renderToSVG(p));
  measure(pages);
  glow = overlay('glow'); here = overlay('start');
  shade();
  const q = now; now = -1; light(q);
}
function xml() {
  const copy = doc.cloneNode(true);
  if (without) for (const el of copy.querySelectorAll(`part[id="${without}"], score-part[id="${without}"]`)) el.remove();
  // The sign of a D.S. stands once, over the first part.
  for (const el of copy.querySelectorAll('part ~ part segno')) el.closest('direction').remove();
  return new XMLSerializer().serializeToString(copy);
}
// Work out where everything is: measures, systems, and each moment when a note starts.
function measure(pages) {
  const base = pages.getBoundingClientRect(), at = r => ({ x: r.left - base.left, right: r.right - base.left, y: r.top - base.top, bottom: r.bottom - base.top });
  systems = []; times = [];
  measures = [...pages.querySelectorAll('g.measure')].map(el => {
    const lines = [...el.querySelectorAll('g.staff')], a = at(lines[0].querySelector('path').getBoundingClientRect()), b = at([...lines.at(-1).querySelectorAll(':scope > path')].at(-1).getBoundingClientRect());
    const m = { x: a.x, right: a.right, y: a.y, bottom: b.bottom }, s = systems.at(-1);
    if (s && Math.abs(s.y - m.y) < 5) s.right = m.right; else systems.push({ ...m });
    m.system = systems.length - 1;
    return m;
  });
  const sounding = new Set(), find = id => document.getElementById(id);
  let bar = -1;
  for (const e of toolkit.renderToTimemap({ includeMeasures: true, includeRests: true })) {
    if (e.measureOn) bar++;
    for (const id of e.off || []) sounding.delete(id);
    for (const id of e.on || []) sounding.add(id);
    const started = [...e.on || [], ...e.restsOn || []].map(find).filter(Boolean);
    if (!started.length || !measures[bar]) continue;
    const m = measures[bar], x = Math.min(...started.map(el => at((el.querySelector('.notehead') || el).getBoundingClientRect()).x));
    times.push({ q: e.qstamp, x: Math.max(m.x, x), bar, system: m.system, on: [...sounding] });
  }
}
function overlay(name, { x = 0, y = 0, right = 0, bottom = 0 } = {}) {
  const el = document.createElement('div');
  el.className = name; box.firstChild.append(el);
  Object.assign(el.style, { left: x + 'px', top: y + 'px', width: right - x + 'px', height: bottom - y + 'px' });
  return el;
}
const nearest = q => { let i = times.findLastIndex(t => t.q <= q + 1e-4); return i < 0 && times.length ? 0 : i; };

// Fade the bars outside the chosen range and mark where playing starts.
function shade() {
  if (!here) return;
  box.querySelectorAll('.veil').forEach(e => e.remove());
  systems.forEach((s, i) => {
    const inside = measures.filter((m, bar) => m.system === i && bar >= view.first && bar <= view.last);
    const area = { y: s.y - 34, bottom: s.bottom + 24 };
    if (!inside.length) { overlay('veil', { ...area, x: 0, right: s.right }); return; }
    if (inside[0].x > s.x + 2) overlay('veil', { ...area, x: 0, right: inside[0].x });
    if (inside.at(-1).right < s.right - 2) overlay('veil', { ...area, x: inside.at(-1).right, right: s.right });
  });
  const t = times[nearest(view.start)], first = times.find(t => t.bar === view.first);
  here.style.display = t && t !== first ? '' : 'none';
  if (t) { here.style.left = t.x + 'px'; here.style.top = systems[t.system].y - 22 + 'px'; }
}
function light(q) {
  if (q === now || !glow) { now = q; return; }
  now = q;
  for (const el of lit) el.classList.remove('on');
  const t = q < 0 ? null : times[nearest(q)];
  lit = t ? t.on.map(id => document.getElementById(id)).filter(Boolean) : [];
  for (const el of lit) el.classList.add('on');
  glow.style.display = t ? '' : 'none';
  if (t) { const s = systems[t.system]; Object.assign(glow.style, { left: t.x - 5 + 'px', top: s.y - 10 + 'px', width: '20px', height: s.bottom - s.y + 20 + 'px' }); }
}
// Keep the system being played in view, clear of the control panel.
let followed = -1;
function follow(q, force) {
  const t = times[nearest(q)];
  if (!t) return;
  // On a narrow screen the score is wider than the window.
  if (box.scrollWidth > box.clientWidth && (t.x < box.scrollLeft + 10 || t.x > box.scrollLeft + box.clientWidth - 40)) box.scrollLeft = t.x - 40;
  if (t.system === followed && !force) return;
  followed = t.system;
  const base = box.firstChild.getBoundingClientRect().top, s = systems[t.system], floor = document.querySelector('.panel').getBoundingClientRect().top;
  if (base + s.y - 60 >= 0 && base + s.bottom + 20 <= floor) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: Math.max(0, scrollY + base + s.y - 66), behavior: calm ? 'auto' : 'smooth' });
}
// The time of the note nearest to a click, or -1.
function timeAt(e) {
  if (!times.length) return -1;
  const base = box.firstChild.getBoundingClientRect(), x = e.clientX - base.left - 5, y = e.clientY - base.top;
  const off = s => Math.max(s.y - y, y - s.bottom, 0), system = systems.reduce((best, s, i) => off(s) < off(systems[best]) ? i : best, 0);
  return times.filter(t => t.system === system).reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a).q;
}
return { render, shade, light, follow, timeAt, startFollowing() { followed = -1; } };
}
