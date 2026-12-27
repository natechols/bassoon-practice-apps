import { TYPES, pretty, keyOf, noteName } from '../common/theory.js';
import { $, settings, bindControls, bindPlay, keepDrawn } from '../common/ui.js';
import { loadSamples, soundChanged } from '../common/sound.js';
import { parse, createScore } from '../common/score.js';
import { createPlayer } from '../common/player.js';
import { PATTERNS, piece, cents, centsText } from './patterns.js';

const FIELDS = ['type', 'tone', 'bpm', 'after', 'top', 'times', 'a4', 'clef', 'vol', 'click', 'acc', 'count'];
const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];     // keys are listed round the circle of fifths
$('patterns').innerHTML = PATTERNS.map((p, i) => `<button data-n="${i}"><b>${i + 1}</b>${p.name}</button>`).join('');
$('top').innerHTML = Array.from({ length: 18 }, (_, i) => 60 + i).map(m =>
  `<option value="${m}">${noteName(m)}${{ 60: ', middle C', 72: ', C above middle C', 76: ', high E', 77: ', high F' }[m] || ''}</option>`).join('');
$('top').value = 76;

const { saved, save: store } = settings('herzberg-scales', FIELDS);
for (const [f, v] of [['type', 'major'], ['tone', 'note'], ['after', 'next'], ['top', 76], ['times', 2], ['clef', 'auto']]) if (!$(f).value) $(f).value = v;
const save = () => store({ pc, number });
let pc = FIFTHS.includes(saved.pc) ? saved.pc : 0;         // the key shown, as a pitch class from 0 for C
let number = PATTERNS[saved.number] ? saved.number : 0;    // the pattern shown, from 0

const times = () => +$('times').value, reference = () => $('tone').value === 'root';
const title = pc => pretty(keyOf(pc, TYPES[$('type').value]).name) + ' ' + TYPES[$('type').value].name;
function make(pc, number) {
  const p = piece(pc, $('type').value, number, +$('top').value, times() > 1);
  return { ...p, ...parse(p), pc, number };
}
const view = { piece: make(pc, number), first: 0, last: 0, from: 0 };

const score = createScore($('music'), view, {
  bassOnly: () => $('clef').value === 'bass', explicit: () => $('acc').checked,
  label: n => reference() ? centsText(cents(n, view.piece.key, view.piece.pc)) : '',
});
// One time through the loop. The last time runs on to the closing note.
function time(piece, pass, from = 0) {
  const end = piece.bars.length - 1, closing = pass >= times() || piece.notes[from].bar === end;
  return { piece, pass, from, first: 0, last: closing ? end : end - 1 };
}
const player = createPlayer(score, view, {
  countIn: () => $('count').checked ? 4 : 0,
  firstRun: () => time(view.piece, 1, view.from),
  next({ piece, pass, last }) {
    if (last < piece.bars.length - 1) return time(piece, pass + 1);
    const after = $('after').value;
    if (after === 'again') return time(piece, 1);
    if (after === 'stop') return null;
    if (piece.number < PATTERNS.length - 1) return time(make(piece.pc, piece.number + 1), 1);
    return after === 'keys' ? time(make((piece.pc + 7) % 12, 0), 1) : null;
  },
  showing(run) {
    if (run.piece !== view.piece) { view.piece = run.piece; view.from = 0; ({ pc, number } = run.piece); draw(); save(); score.startFollowing(); }
    about(run.pass);
  },
});

function about(pass) {
  const { start, top, bottom } = view.piece, name = n => pretty(n.name), n = times();
  $('about').textContent = `Start on ${name(start)}, up to ${name(top)}, down to ${name(bottom)}${start.midi === bottom.midi ? '' : ' and back to ' + name(start)}. ` +
    (pass && n > 1 ? `Time ${pass} of ${n}.` : ['', 'Once.', 'Twice.', '', '4 times.'][n]);
}
function draw() {
  view.last = view.piece.bars.length - 1;
  $('name').textContent = title(pc);
  $('key').innerHTML = FIFTHS.map(k => `<option value="${k}">${pretty(keyOf(k, TYPES[$('type').value]).name)}</option>`).join('');
  $('key').value = pc;
  for (const b of $('patterns').children) b.setAttribute('aria-pressed', +b.dataset.n === number);
  $('hint').hidden = !reference();
  $('hint').textContent = `The numbers are cents to raise (+) or lower (−) each note from equal temperament, so that it is in tune with the ${pretty(view.piece.key.name)} you hear.`;
  $('music').setAttribute('aria-label', `${title(pc)}, pattern ${number + 1}, ${PATTERNS[number].name}, shown as sheet music`);
  about();
  score.light(-1); score.render();
}
// Show another key or pattern. Playing carries on from its start.
function open(k, n) {
  $('msg').textContent = '';
  pc = k; number = n; view.piece = make(pc, number); view.from = 0;
  draw(); player.moved(); save();
}
const fifth = d => open(FIFTHS[(FIFTHS.indexOf(pc) + d + 12) % 12], number);
$('key').addEventListener('change', e => open(+e.target.value, number));
$('prev').addEventListener('click', () => fifth(-1));
$('next').addEventListener('click', () => fifth(1));
$('patterns').addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(pc, +b.dataset.n); });
$('music').addEventListener('click', e => {
  const i = score.noteAt(e); if (i < 0) return;
  view.from = view.piece.notes[i].rest ? i - 1 : i;
  player.moved();
});
$('more').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('more').setAttribute('aria-expanded', o); });
bindControls(FIELDS, f => {
  soundChanged(f);
  if (f === 'type' || f === 'top' || f === 'times') open(pc, number);
  if (f === 'clef' || f === 'acc') score.render();
  if (f === 'tone') { $('hint').hidden = !reference(); score.render(); }
  save();
});
bindPlay(player.toggle);
draw(); save();
keepDrawn($('music'), score.render);
loadSamples();
