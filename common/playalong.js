// A play-along: a concerto with the orchestra, or a piece with piano, playing from the full score, for a page laid out like
// ../mozart/index.html. The page gives playAlong a description of its piece:
//   id          the name to remember its settings under
//   solo        the id of the solo part in the MusicXML files, or a list of parts to choose from, for a
//               duet: the page then needs a menu with the id player that has the numbers from 0 as values
//   sections    which sections of orchestra.js play each other part, by the part's id
//   ossia       true if the second voice of the solo part is an alternative, which isn't played
//   bassOnly    true to keep the bassoon part in bass clef
//   marks       true to print the dynamics and words under the bassoon part
//   pizz        true if the strings pluck somewhere
//   movements   the parts of the piece, each with
//     file, name, about    its score, and what the page says about it
//     note                 a remark to show above the music, if the page has a place with the id note
//     time                 the time signature as score.js wants it
//     beat                 how many quarter notes a beat lasts, for the tempo and the metronome
//     bpm, unit            the usual tempo, and the label of the tempo box
//     number               the number of the first bar, for an excerpt
//     wrap                 for an excerpt that ends at the start of a bar like its first one: how far into the first
//                          bar a repeat goes on, in quarter notes, so that the beat isn't broken
//     entry                the number of the bar where playing starts at first
//     countIn              how many beats to click before the first bar, where the solo has no lead-in
//     entryTitle           what the Solo button says when pointed at
// With more than one movement, the page needs a menu with the id movement. If the piece has repeat signs,
// a checkbox with the id repeats says whether to follow them.
// A checkbox with the id count, if there is one, turns on a bar of clicks before every start.
// A page with a harpsichord can have a slider for it with the id keys, and one with a snare drum the id snare.
// The Solo button, with the id entry, can be left out.
// Bars are numbered from 1, or from 0 for a movement that starts with an upbeat.
import { $, num, settings, bindControls, bindPlay, bindScreen, keepDrawn } from './ui.js';
import { loadSamples, soundChanged, silence, tick, ctx } from './sound.js';
import { createTransport } from './transport.js';
import { createScore } from './score.js';
import { readScore, toPiece, perform, pauses, players, jumps } from './musicxml.js';
import { createFullScore } from './fullscore.js';
import { files, playNote, orchestraVolume } from './orchestra.js';

const EPS = 1e-6;
export async function playAlong({ id, solo: SOLO, sections, ossia, bassOnly, marks, pizz, movements }) {
const many = movements.length > 1;
const OWN = ['keys', 'snare'].filter($);                    // the sections with a volume of their own
const FIELDS = [...many ? ['movement'] : [], 'show', 'hear', 'bpm', 'a4', 'orch', ...OWN, 'vol', 'click', 'loop', ...['repeats', 'count', 'player'].filter($)];
const choice = Array.isArray(SOLO), soloId = () => choice ? SOLO[+$('player').value] : SOLO;
if (many) $('movement').innerHTML = movements.map((m, i) => `<option value="${i}">${m.name}</option>`).join('');
const { saved, save: store } = settings(id, FIELDS);
for (const [f, v] of [['show', 'solo'], ['hear', 'orchestra'], ...many ? [['movement', '0']] : [], ...choice ? [['player', '0']] : []]) if (!$(f).value) $(f).value = v;
// What was last chosen in each movement: { first, last, bpm }.
const places = saved.places || (many ? {} : { 0: { first: saved.first, last: saved.last, bpm: saved.bpm } });

const boxes = { solo: $('part'), full: $('full'), orchestra: $('orchestra') };
const opened = {};                                         // the movements read so far
let which, mv, m;                                          // the movement: its number, its description, and what open made of it
const view = { first: 0, last: 0, start: 0 };              // the chosen bars, from 0, and where to start, in quarter notes
const save = () => {
  places[which] = { first: view.first, last: view.last, bpm: num('bpm') };
  store(many ? { places } : { first: view.first, last: view.last });
};

async function open(i) {
  const { file, time, beat, number } = movements[i];
  const response = await fetch(file);
  if (!response.ok) throw new Error(file);
  const { doc, parts, bars } = readScore(await response.text()), solo = parts.find(p => p.id === soloId());
  // In a duet the headings and signs stand over the first part only.
  if (choice) solo.bars.forEach((b, k) => { for (const f of ['heading', 'segno', 'fine', 'back', 'over', 'sign']) b[f] = bars[k][f]; });
  // Everything there is to play, in order: each note with the section that plays it.
  const notes = parts.flatMap(p => p === solo
    ? perform(ossia ? { ...p, voices: { 1: p.voices[1] } } : p).map(n => ({ ...n, section: 'bassoon' }))
    : perform(p).flatMap(n => players(p, n, sections[p.id]).map(({ section, pizz }) => ({ ...n, section, pizz }))),
  ).sort((a, b) => a.at - b.at);
  const piece = toPiece(solo, time, beat);
  piece.count = number ?? piece.count;
  return { doc, bars, notes, solo, piece, number: i => i + piece.count, index: n => n - piece.count, slow: pauses(parts, bars) };
}

// The bassoon part, with places given as times like those of the full score.
function createPart(box, piece) {
  const v = { piece };
  const index = q => q < 0 ? -1 : piece.notes.findLastIndex(n => n.at <= q + EPS && !n.grace);
  const sync = () => Object.assign(v, { first: view.first, last: view.last, from: index(view.start) });
  sync();
  const score = createScore(box, v, { bassOnly: () => bassOnly, explicit: () => false, marks });
  return { ...score, render: async () => { sync(); score.render(); }, shade() { sync(); score.shade(); }, light: q => score.light(index(q)), follow: (q, force) => score.follow(index(q), force),
    timeAt: e => piece.notes[score.noteAt(e)]?.at ?? -1 };
}
const views = {};
const score = () => views[$('show').value];
let drawing = 0;
async function draw() {
  const kind = $('show').value, turn = ++drawing;
  for (const k in boxes) { boxes[k].hidden = k !== kind; if (k !== kind) views[k].light(-1); }
  if (kind !== 'solo' && !boxes[kind].firstChild) $('msg').textContent = 'Drawing the full score…';
  // Let the message show before the work starts.
  await new Promise(done => setTimeout(done, 30));
  if (turn !== drawing) return;
  try {
    await views[kind].render();
    if (turn === drawing) $('msg').textContent = '';
  } catch (e) {
    console.error(e);
    if (turn === drawing) $('msg').textContent = 'The full score could not load. Check the connection, then choose it again.';
  }
}

// Turn to a movement, at the bars last chosen in it.
async function turnTo(i) {
  if (tr.playing) tr.stop();
  const key = i + soloId();
  try { opened[key] ??= await open(i); } catch (e) {
    console.error(e); $('msg').textContent = 'The score could not load. Reload the page to try again.'; throw e;
  }
  which = i; mv = movements[i]; m = opened[key];
  const { bars } = m, place = places[i] || {}, whole = (v, or) => Number.isInteger(v) && v >= 0 && v < bars.length ? v : or;
  view.first = whole(place.first, m.index(mv.entry)); view.last = whole(place.last, bars.length - 1);
  if (view.first > view.last) view.first = 0;
  view.start = bars[view.first].start;
  if ($('note')) $('note').textContent = mv.note || '';
  if (mv.bpm) $('bpm').defaultValue = mv.bpm;
  $('bpm').value = place.bpm || mv.bpm || $('bpm').value; num('bpm');
  if (mv.unit) $('unit').textContent = mv.unit;
  if (many) { $('name').textContent = mv.name; $('about').textContent = mv.about; if (mv.entryTitle) $('entry').title = mv.entryTitle; }
  for (const f of ['from', 'to']) { $(f).min = m.number(0); $(f).max = m.number(bars.length - 1); }
  showBars();
  for (const k in boxes) boxes[k].textContent = '';
  views.solo = createPart(boxes.solo, m.piece);
  views.full = createFullScore(boxes.full, m.doc, view);
  views.orchestra = createFullScore(boxes.orchestra, m.doc, view, soloId());
}

const showBars = () => { $('from').value = m.number(view.first); $('to').value = m.number(view.last); };
let pos, at, nextBeat;                                     // the place reached, the next note, the next beat
// How long the music from one place to another takes, with the holds. Places are in quarter notes.
const clock = q => m.slow.reduce((t, s) => s.fine && !fine ? t : t + (s.slow - 1) * Math.max(0, Math.min(q, s.to) - s.from), q);
const secs = (a, b) => (clock(b) - clock(a)) / mv.beat * 60 / num('bpm');
// Where the beats of a bar are counted from: its start, or for an upbeat, where a full bar would start.
const downbeat = b => b.len < b.meter - EPS && (b === m.bars[0] || b !== m.bars.at(-1) && b.len <= b.meter / 2 + EPS) ? b.start + b.len - b.meter : b.start;
// The next beat from a place on.
function beats(q) {
  const i = m.bars.findLastIndex(b => b.start <= q + EPS), b = m.bars[i], from = downbeat(b), next = from + Math.ceil((q - from) / mv.beat - EPS) * mv.beat;
  return next < b.start + b.len - EPS || !m.bars[i + 1] ? next : beats(m.bars[i + 1].start);
}
// Where playing stops: the end of the chosen bars, or the Fine after a D.C. or D.S. If the piece goes on
// after the Fine, then says where.
let fine = 0, then;
const end = () => fine || m.bars[view.last].start + m.bars[view.last].len;
const heard = n => n.section !== 'bassoon' || $('hear').value === 'both';
// Go to a place. Notes that began before it and are still sounding come in there.
function seek(q, t) {
  pos = q; nextBeat = beats(q); at = m.notes.findIndex(n => n.at >= q - EPS);
  if (at < 0) at = m.notes.length;
  for (const n of m.notes.slice(0, at)) if (n.at + n.len > q + .1 && heard(n)) play(n, t, q);
}
const play = (n, t, from) => playNote(n.section, n, t, secs(from, Math.min(Math.max(n.at + n.len, n.ring || 0), end())), from > n.at + EPS);
// The repeats already taken, and whether playing has just started or come from somewhere else, so
// that a start in a first ending isn't skipped.
let taken = new Set(), fresh;
function jump() {
  if (fresh) { fresh = false; return; }
  if (fine) {
    if (!then || Math.abs(fine - pos) > EPS) return;
    const on = then; fine = 0; then = null;
    return on;
  }
  for (const j of jumps(m.bars, $('repeats')?.checked, view.first, view.last)) {
    if (Math.abs(j.from - pos) > EPS) continue;
    // A D.C. can stand at a repeat sign, and comes after the repeat.
    if (j.fine ? false : j.to < j.from ? taken.has(j.from) : j.after && !taken.has(j.after)) continue;
    if (j.to < j.from) taken.add(j.from);
    if (j.fine) { fine = j.fine; then = j.then; }
    return j;
  }
}
function start(q, t) { taken = new Set(); fine = 0; then = null; fresh = true; seek(q, t); }
function step() {
  const j = jump();
  if (j?.wait) tr.nextT += j.wait / mv.beat * 60 / num('bpm');
  const { notes, bars } = m, stop = end();
  let t = tr.nextT;
  if (j) seek(j.to, t);
  else if (pos >= stop - EPS) {
    if (!$('loop').checked) { tr.queue.push({ t, end: true }); return false; }
    let from = bars[view.first].start;
    if (mv.wrap && view.last === bars.length - 1) {
      // Go on inside the first bar, or if playing starts later, wait for the rest of the last one.
      if (view.first) t = tr.nextT += (bars[view.last].meter - bars[view.last].len) / mv.beat * 60 / num('bpm');
      else from += mv.wrap;
    }
    start(from, t); fresh = false;
  }
  tr.queue.push({ t, q: pos });
  if (nextBeat <= pos + EPS) { tick(t, bars.some(b => Math.abs(downbeat(b) - pos) < EPS)); nextBeat = beats(pos + .001); }
  for (; at < notes.length && notes[at].at <= pos + EPS; at++) if (heard(notes[at])) play(notes[at], t, notes[at].at);
  const to = Math.min(stop, nextBeat, notes[at]?.at ?? Infinity, bars.find(b => b.start > pos + EPS)?.start ?? Infinity);
  tr.nextT += secs(pos, to); pos = to;
}
const tr = createTransport({
  lead: .2, step,
  begin() {
    score().startFollowing(); score().follow(view.start);
    if (mv.countIn && !view.start) for (let k = 0; k < mv.countIn; k++) { tick(tr.nextT, !k, true); tr.nextT += 60 / num('bpm'); }
    if ($('count')?.checked) countIn();
    start(view.start, tr.nextT);
  },
  show(e) {
    if (e.end) { tr.stop(); return; }
    shown = e.q; score().light(e.q); score().follow(e.q);
  },
  ended() { shown = -1; score().light(-1); },
});
let shown = -1;
// A bar of clicks, and the beats of the bar that come before the start.
function countIn() {
  const b = m.bars.findLast(b => b.start <= view.start + EPS), beat = 60 / num('bpm'), bar = Math.round(b.meter / mv.beat), before = bar + (view.start - downbeat(b)) / mv.beat;
  for (let k = 0; k < before - EPS; k++) tick(tr.nextT + k * beat, k % bar === 0, true);
  tr.nextT += before * beat;
}
// After a change to the chosen bars or the start: carry on from the new place if playing.
function moved() {
  score().shade(); save();
  if (!tr.playing) return;
  silence();
  tr.queue = []; tr.nextT = ctx.currentTime + .12;
  score().startFollowing(); start(view.start, tr.nextT); tr.schedule();
}

function choose(first, last) {
  view.first = first; view.last = last; view.start = m.bars[first].start;
  showBars();
  moved(); score().follow(view.start, true);
}
function range(e) {
  const v = f => { const n = Math.round(parseFloat($(f).value)); return Math.min(m.bars.length - 1, Math.max(0, Number.isNaN(n) ? 0 : m.index(n))); };
  let a = v('from'), b = v('to');
  if (a > b) e.target.id === 'to' ? a = b : b = a;
  choose(a, b);
}
await turnTo(+$('movement')?.value || 0);
for (const f of ['from', 'to']) $(f).addEventListener('change', range);
$('all').addEventListener('click', () => choose(0, m.bars.length - 1));
$('entry')?.addEventListener('click', () => choose(m.index(mv.entry), m.bars.length - 1));
for (const k in boxes) boxes[k].addEventListener('click', e => {
  const q = views[k].timeAt(e); if (q < 0) return;
  view.start = q;
  // A note outside the chosen bars widens the choice to take it in.
  const bar = m.bars.findLastIndex(b => b.start <= q + EPS);
  view.first = Math.min(view.first, bar); view.last = Math.max(view.last, bar);
  showBars();
  moved();
});
$('more').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('more').setAttribute('aria-expanded', o); });
bindControls(FIELDS, async f => {
  if (f === 'movement' || f === 'player') {
    const old = which;
    save();
    try { await turnTo(+($('movement')?.value || 0)); } catch { if (many) $('movement').value = old; return; }
    save(); await draw();
    scrollTo(0, 0); score().follow(view.start, true);
    return;
  }
  soundChanged(f);
  if ((f === 'orch' || OWN.includes(f)) && ctx) orchestraVolume();
  save();
  if (f === 'show') {
    await draw();
    score().startFollowing(); score().light(shown); score().follow(shown < 0 ? view.start : shown, true);
  }
});
bindPlay(tr.toggle); bindScreen();
for (const k in boxes) boxes[k].hidden = k !== $('show').value;
let placed = false;
keepDrawn($('music'), async () => {
  await draw();
  // Bring the starting bar into view the first time.
  if (!placed) { placed = true; if (!scrollY) score().follow(view.start, true); }
});
if (!window.VexFlow) $('msg').textContent = 'The bassoon part could not load. The sound still works.';
loadSamples(files([...new Set(Object.values(sections).flat())], pizz));
}
