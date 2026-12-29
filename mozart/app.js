import { $, num, settings, bindControls, bindPlay, bindScreen, keepDrawn } from '../common/ui.js';
import { loadSamples, soundChanged, silence, tick, ctx } from '../common/sound.js';
import { createTransport } from '../common/transport.js';
import { createScore } from '../common/score.js';
import { readScore, toPiece, perform } from './musicxml.js';
import { createFullScore } from './fullscore.js';
import { files, playNote, orchestraVolume } from './orchestra.js';

const SOLO = 'P3', ENTRY = 31;                             // the solo part, and the bar to start in, from 0
const FIELDS = ['show', 'hear', 'bpm', 'a4', 'orch', 'vol', 'click', 'loop'];
const EPS = 1e-6;
const response = await fetch('exposition.xml');
if (!response.ok) { $('msg').textContent = 'The score could not load. Reload the page to try again.'; throw new Error('exposition.xml'); }
const { doc, parts, bars, length } = readScore(await response.text());

// Everything there is to play, in order: each note with the section that plays it.
const SECTIONS = { P1: ['oboes'], P2: ['horns'], P4: ['violins1'], P5: ['violins2'], P6: ['violas'], P7: ['cellos', 'basses'] };
const solo = parts.find(p => p.id === SOLO);
const notes = parts.flatMap(p => p === solo
  ? perform({ ...p, voices: { 1: p.voices[1] } }).map(n => ({ ...n, section: 'bassoon' }))  // without the ossia
  : perform(p).flatMap(n => SECTIONS[p.id].map(section => ({ ...n, section }))),
).sort((a, b) => a.at - b.at);

const { saved, save: store } = settings('mozart-k191', FIELDS);
for (const [f, v] of [['show', 'solo'], ['hear', 'orchestra']]) if (!$(f).value) $(f).value = v;
const whole = (v, or) => Number.isInteger(v) && v >= 0 && v < bars.length ? v : or;
// The chosen bars, from 0, and where to start, in quarter notes.
const view = { first: whole(saved.first, ENTRY), last: whole(saved.last, bars.length - 1), start: 0 };
if (view.first > view.last) view.first = 0;
view.start = bars[view.first].start;
const save = () => store({ first: view.first, last: view.last });

// The bassoon part, with places given as times like those of the full score.
function createPart(box) {
  const piece = toPiece(solo, 'C'), v = { piece };
  const index = q => q < 0 ? -1 : piece.notes.findLastIndex(n => n.at <= q + EPS && !n.grace);
  const sync = () => Object.assign(v, { first: view.first, last: view.last, from: index(view.start) });
  sync();
  const score = createScore(box, v, { bassOnly: () => true, explicit: () => false });
  return { ...score, render: async () => { sync(); score.render(); }, shade() { sync(); score.shade(); }, light: q => score.light(index(q)), follow: (q, force) => score.follow(index(q), force),
    timeAt: e => piece.notes[score.noteAt(e)]?.at ?? -1 };
}
const boxes = { solo: $('part'), full: $('full'), orchestra: $('orchestra') };
const views = { solo: createPart(boxes.solo), full: createFullScore(boxes.full, doc, view), orchestra: createFullScore(boxes.orchestra, doc, view, SOLO) };
const score = () => views[$('show').value];
async function draw() {
  const kind = $('show').value;
  for (const k in boxes) { boxes[k].hidden = k !== kind; if (k !== kind) views[k].light(-1); }
  if (kind !== 'solo' && !boxes[kind].firstChild) $('msg').textContent = 'Drawing the full score…';
  // Let the message show before the work starts.
  await new Promise(done => setTimeout(done, 30));
  try {
    await views[kind].render();
    if (kind === $('show').value) $('msg').textContent = '';
  } catch (e) {
    console.error(e);
    if (kind === $('show').value) $('msg').textContent = 'The full score could not load. Check the connection, then choose it again.';
  }
}

let pos, at, nextBeat;                                     // the place reached, the next note, the next beat
const beatSec = () => 60 / num('bpm');
const end = () => bars[view.last].start + bars[view.last].len;
const heard = n => n.section !== 'bassoon' || $('hear').value === 'both';
// Go to a place. Notes that began before it and are still sounding come in there.
function seek(q, t) {
  pos = q; nextBeat = Math.ceil(q - EPS); at = notes.findIndex(n => n.at >= q - EPS);
  if (at < 0) at = notes.length;
  for (const n of notes.slice(0, at)) if (n.at + n.len > q + .1 && heard(n)) play(n, t, q);
}
const play = (n, t, from) => playNote(n.section, n, t, (Math.min(n.at + n.len, end()) - from) * beatSec(), from > n.at + EPS);
function step() {
  const t = tr.nextT, stop = end();
  if (pos >= stop - EPS) {
    if (!$('loop').checked) { tr.queue.push({ t, end: true }); return false; }
    seek(bars[view.first].start, t);
  }
  tr.queue.push({ t, q: pos });
  if (nextBeat <= pos + EPS) { tick(t, bars.some(b => Math.abs(b.start - pos) < EPS)); nextBeat++; }
  for (; at < notes.length && notes[at].at <= pos + EPS; at++) if (heard(notes[at])) play(notes[at], t, notes[at].at);
  const to = Math.min(stop, nextBeat, notes[at]?.at ?? Infinity);
  tr.nextT += (to - pos) * beatSec(); pos = to;
}
const tr = createTransport({
  lead: .2, step,
  begin() { score().startFollowing(); score().follow(view.start); seek(view.start, tr.nextT); },
  show(e) {
    if (e.end) { tr.stop(); return; }
    shown = e.q; score().light(e.q); score().follow(e.q);
  },
  ended() { shown = -1; score().light(-1); },
});
let shown = -1;
// After a change to the chosen bars or the start: carry on from the new place if playing.
function moved() {
  score().shade(); save();
  if (!tr.playing) return;
  silence();
  tr.queue = []; tr.nextT = ctx.currentTime + .12;
  score().startFollowing(); seek(view.start, tr.nextT); tr.schedule();
}

function choose(first, last) {
  view.first = first; view.last = last; view.start = bars[first].start;
  $('from').value = first + 1; $('to').value = last + 1;
  moved(); score().follow(view.start, true);
}
function range(e) {
  const v = f => Math.min(bars.length, Math.max(1, Math.round(+$(f).value) || 1));
  let a = v('from'), b = v('to');
  if (a > b) e.target.id === 'to' ? a = b : b = a;
  choose(a - 1, b - 1);
}
for (const f of ['from', 'to']) { $(f).max = bars.length; $(f).value = view[f === 'from' ? 'first' : 'last'] + 1; $(f).addEventListener('change', range); }
$('all').addEventListener('click', () => choose(0, bars.length - 1));
$('entry').addEventListener('click', () => choose(ENTRY, bars.length - 1));
for (const k in boxes) boxes[k].addEventListener('click', e => {
  const q = views[k].timeAt(e); if (q < 0) return;
  view.start = q;
  // A note outside the chosen bars widens the choice to take it in.
  const bar = bars.findLastIndex(b => b.start <= q + EPS);
  view.first = Math.min(view.first, bar); view.last = Math.max(view.last, bar);
  $('from').value = view.first + 1; $('to').value = view.last + 1;
  moved();
});
$('more').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('more').setAttribute('aria-expanded', o); });
bindControls(FIELDS, async f => {
  soundChanged(f);
  if (f === 'orch' && ctx) orchestraVolume();
  save();
  if (f === 'show') {
    await draw();
    score().startFollowing(); score().light(shown); score().follow(shown < 0 ? view.start : shown, true);
  }
});
bindPlay(tr.toggle);
bindScreen();
for (const k in boxes) boxes[k].hidden = k !== $('show').value;
let placed = false;
keepDrawn($('music'), async () => {
  await draw();
  // Bring the starting bar into view the first time.
  if (!placed) { placed = true; if (!scrollY) score().follow(view.start, true); }
});
if (!window.VexFlow) $('msg').textContent = 'The bassoon part could not load. The sound still works.';
loadSamples(files);
