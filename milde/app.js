import { $, settings, bindControls, bindPlay, bindScreen, keepDrawn } from '../common/ui.js';
import { loadSamples, soundChanged } from '../common/sound.js';
import { parse, createScore } from '../common/score.js';
import { createPlayer } from '../common/player.js';

// studies.js holds each study as text, in the format described in ../common/score.js.
const STUDIES = window.STUDIES, parsed = {};
const get = i => parsed[i] ??= parse(STUDIES[i]);
const FIELDS = ['bpm', 'a4', 'tone', 'vol', 'click', 'clef', 'acc', 'count', 'slurs', 'loop'];
$('study').innerHTML = STUDIES.map((s, i) => `<option value="${i}">${i + 1}. ${s.key}</option>`).join('');
const { saved, save: store } = settings('milde-studies', FIELDS);
let study = 0;
const view = { piece: get(0), first: 0, last: 0, from: 0 }; // the study, chosen bars, and the note to start on
const save = () => store({ study, first: view.first, last: view.last });
const firstNote = () => view.piece.notes.indexOf(view.piece.bars[view.first].notes[0]);

const score = createScore($('music'), view, { bassOnly: () => $('clef').value === 'bass', explicit: () => $('acc').checked });
const player = createPlayer(score, view, {
  countIn: () => $('count').checked ? Math.round(view.piece.barLen / view.piece.beat) : 0,
  smooth: () => $('slurs').checked,
  carriesOn: () => $('loop').checked,
  next: () => $('loop').checked ? { ...view, from: firstNote() } : null,
});

function open(i, a, b) {
  if (player.playing) player.stop();
  study = i; view.piece = get(i);
  const { bars, time, beat } = view.piece, s = STUDIES[i];
  view.first = Math.min(Math.max(0, a ?? 0), bars.length - 1); view.last = Math.min(Math.max(view.first, b ?? bars.length - 1), bars.length - 1);
  view.from = firstNote(); score.light(-1);
  $('name').textContent = `Study ${i + 1}, ${s.key}`;
  $('about').textContent = `${bars.length} bars in ${time}`;
  $('note').textContent = s.note || '';
  $('bpmlab').textContent = beat === 1.5 ? 'Dotted quarters a minute' : 'Quarter notes a minute';
  $('study').value = i; $('prev').disabled = !i; $('next').disabled = i === STUDIES.length - 1;
  for (const f of ['from', 'to']) $(f).max = bars.length;
  $('from').value = view.first + 1; $('to').value = view.last + 1;
  $('music').setAttribute('aria-label', `Study ${i + 1} in ${s.key}, ${bars.length} bars, shown as sheet music`);
  score.render(); save();
}
$('study').addEventListener('change', e => { open(+e.target.value); scrollTo({ top: 0 }); });
$('prev').addEventListener('click', () => open(study - 1));
$('next').addEventListener('click', () => open(study + 1));
$('all').addEventListener('click', () => { $('from').value = 1; $('to').value = view.piece.bars.length; range(); });
function range(e) {
  const n = view.piece.bars.length, v = f => Math.min(n, Math.max(1, Math.round(+$(f).value) || 1));
  let a = v('from'), b = v('to');
  if (a > b) e?.target.id === 'to' ? a = b : b = a;
  $('from').value = a; $('to').value = b; view.first = a - 1; view.last = b - 1;
  view.from = firstNote();
  player.moved(); save(); score.follow(view.from, true);
}
for (const f of ['from', 'to']) $(f).addEventListener('change', range);
$('music').addEventListener('click', e => {
  const i = score.noteAt(e); if (i < 0) return;
  view.from = i;
  // A note outside the chosen bars widens the choice to take it in.
  const { bar } = view.piece.notes[i];
  view.first = Math.min(view.first, bar); view.last = Math.max(view.last, bar);
  $('from').value = view.first + 1; $('to').value = view.last + 1;
  player.moved(); save();
});
$('more').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('more').setAttribute('aria-expanded', o); });
bindControls(FIELDS, f => {
  soundChanged(f);
  if (f === 'clef' || f === 'acc') score.render();
  save();
});
bindPlay(player.toggle);
bindScreen();
const whole = Number.isInteger;
open(whole(saved.study) && STUDIES[saved.study] ? saved.study : 0, whole(saved.first) ? saved.first : 0, whole(saved.last) ? saved.last : undefined);
keepDrawn($('music'), score.render);
loadSamples();
