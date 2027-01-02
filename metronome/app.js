// A metronome that goes up by a few beats a minute after every so many repeats of its pattern.
import { $, settings, num, bindControls, bindPlay, bindScreen, keepDrawn } from '../common/ui.js';
import { ctx, tick, soundChanged } from '../common/sound.js';
import { createTransport } from '../common/transport.js';
import { VF, svgEl, newPicture, moveHighlight } from '../common/engrave.js';
import { parsePattern } from './pattern.js';

const FIELDS = ['bpm', 'up', 'repeats', 'top', 'click'];
const PRESETS = [...document.querySelectorAll('#times button')], OTHERS = [...$('other').options].map(o => o.value).filter(Boolean);
const { saved, save: store } = settings('progressive-metronome-3', FIELDS);
let pattern, beats;                   // what is played, from pattern.js, and its beats in one list
try { read(saved.time); } catch { read('1/4'); }
function read(text) { pattern = parsePattern(text); beats = pattern.bars.flatMap(b => b.beats); }
const save = () => store({ time: pattern.text });

let tempo, beat, round;               // the tempo, the place in the pattern, and which time through it is at this tempo
const rising = t => num('up') > 0 && num('repeats') > 0 && t < num('top');
const tr = createTransport({
  lead: .16,
  begin() { tempo = num('bpm'); beat = round = 0; },
  step() {
    if (!beat) {
      if (rising(tempo) && round >= num('repeats')) { tempo = Math.min(num('top'), tempo + num('up')); round = 0; }
      round++;
    }
    const t = tr.nextT;
    if (beats[beat].stress === 1) middle(t); else tick(t, beats[beat].stress === 2);
    tr.queue.push({ t, beat, tempo, round });
    tr.nextT += 60 / tempo * beats[beat].len / pattern.unit;
    beat = (beat + 1) % beats.length;
  },
  show(e) { light(e.beat); $('now').textContent = e.tempo; about(e); },
  ended() { light(-1); idle(tempo > num('bpm') ? `You reached ${tempo}. ` : ''); },
});

// A click between the two of sound.js, for a group inside a bar.
function middle(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = 1440;
  g.gain.setValueAtTime(.9 * ($('click').value / 100) ** 2 + 1e-5, t); g.gain.exponentialRampToValueAtTime(1e-5, t + .05);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .06);
}

const often = n => n === 1 ? 'every time through' : `every ${n} times through`;
function about({ tempo, round }) {
  $('about').textContent = rising(tempo) ? `Time ${round} of ${num('repeats')}, then up to ${Math.min(num('top'), tempo + num('up'))}.`
    : num('up') && num('repeats') ? 'At the highest tempo.' : 'Steady tempo.';
}
function idle(before = '') {
  $('now').textContent = num('bpm');
  $('about').textContent = before + (rising(num('bpm')) ? `Goes up by ${num('up')} ${often(num('repeats'))}, as far as ${num('top')}.` : 'Steady tempo.');
}

// The bars on a single line, in as many rows as they need, with an accent on the first beat of each.
let drawn = [], glow, lit = -1;
const H = 92, ROOM = 62;              // the height of a row, and the width of a beat
function render() {
  const box = $('music'), { bars } = pattern;
  box.textContent = ''; drawn = [];
  if (!VF) return;
  const most = Math.max(420, Math.min(900, box.clientWidth / 1.3)), rows = [];
  bars.forEach((b, i) => {
    const fresh = !i || bars[i - 1].sig !== b.sig;
    const measure = clef => {
      const st = new VF.Stave(0, 0, 100, { spaceAboveStaffLn: 0 });
      st.setConfigForLines([0, 1, 2, 3, 4].map(i => ({ visible: i === 2 })));
      if (clef) st.addClef('percussion');
      if (fresh) st.addTimeSignature(b.sig);
      if (bars.length > 1 && !i) st.setBegBarType(VF.Barline.type.REPEAT_BEGIN);
      st.setEndBarType(i < bars.length - 1 ? VF.Barline.type.SINGLE : i ? VF.Barline.type.REPEAT_END : VF.Barline.type.END);
      const head = Math.max(st.getNoteStartX() + 12, clef && fresh ? 84 : 0);
      return { b, st, head, width: head + b.beats.length * ROOM + 14 };
    };
    let m = measure(false), row = rows.at(-1);
    if (!row || row.width + m.width > most) { m = measure(true); rows.push(row = { width: 0, bars: [] }); }
    m.x = row.width; row.width += m.width; row.bars.push(m);
  });
  const W = Math.max(...rows.map(r => r.width)) + 2, tall = H * rows.length, { svg, c } = newPicture(box, W, tall), back = svgEl('g', {}, svg);
  rows.forEach((row, r) => row.bars.forEach(({ b, st, head, x, width }) => {
    st.setX(x + 1).setWidth(width);
    st.setY(r * H + 34 - (st.getYForLine(0) - st.getY())).setNoteStartX(x + 1 + head).setContext(c).draw();
    const notes = b.beats.map(({ note, dots, stress }) => {
      const n = new VF.StaveNote({ keys: ['b/4'], duration: note, dots, stemDirection: 1 });
      for (let k = 0; k < dots; k++) VF.Dot.buildAndAttach([n], { all: true });
      if (stress) n.addModifier(new VF.Articulation(stress === 2 ? 'a>' : 'a-').setPosition(4), 0);
      return n;
    });
    const voice = new VF.Voice({ numBeats: 4, beatValue: 4 }).setMode(VF.Voice.Mode.SOFT).addTickables(notes);
    new VF.Formatter().joinVoices([voice]).format([voice], b.beats.length * ROOM - 20);
    voice.draw(c, st);
    notes.forEach((n, i) => drawn.push({ el: n.getSVGElement(), row: r, x: n.getAbsoluteX(), wide: b.beats[i].dots || b.beats[i].len < 1 }));
  }));
  svg.setAttribute('viewBox', `0 0 ${W} ${tall}`); svg.style.maxWidth = W * 2 + 'px';
  glow = svgEl('rect', { class: 'glow', rx: 6, height: H - 12, style: 'display:none' }, back);
  box.setAttribute('aria-label', `${pattern.text}, ${beats.length} beats, shown as notes`);
  light(lit);
}
function light(i) {
  const d = drawn[i], moved = d && d.row !== drawn[lit]?.row;
  moveHighlight(drawn[lit]?.el, d?.el, glow, d && { x: d.x - 8, y: d.row * H + 6, width: d.wide ? 34 : 28 });
  lit = i;
  if (!moved) return;
  // Keep the row being played in view, above the control panel.
  const { top, bottom } = glow.getBoundingClientRect(), floor = document.querySelector('.panel').getBoundingClientRect().top;
  if (top < 0 || bottom > floor) scrollBy(0, top - 24);
}

// How many repeats a pattern has before the tempo goes up, until the player changes it.
const usual = () => ({ 1: 16, 2: 8 })[beats.length] || 4;
// Play and show another pattern. It is left as it was if the text can't be read.
function setTime(text) {
  const before = pattern.text;
  try { read(text); $('wrong').textContent = ''; } catch (e) { $('wrong').textContent = e.message; $('own').setAttribute('aria-invalid', true); return; }
  const now = pattern.text;
  if (now !== before) $('repeats').value = last.repeats = usual();
  $('own').value = now; $('own').removeAttribute('aria-invalid');
  for (const b of PRESETS) b.setAttribute('aria-pressed', b.dataset.t === now);
  $('other').value = OTHERS.includes(now) ? now : '';
  $('unit').textContent = pattern.unitName + ' a minute';
  light(-1); beat = round = 0; tr.queue = [];   // when playing, the next click starts the pattern
  render(); save();
  if (!tr.playing) idle();
}
for (const b of PRESETS) b.addEventListener('click', () => setTime(b.dataset.t));
$('other').addEventListener('change', e => setTime(e.target.value || '1/4'));
$('own').addEventListener('change', e => setTime(e.target.value));
$('own').addEventListener('keydown', e => {
  if (e.key === 'Enter') e.target.blur();  // which takes up the change
  else e.stopPropagation();                // a space here is only a space
});

const last = {};
for (const f of FIELDS) last[f] = num(f);
bindControls(FIELDS, f => {
  soundChanged(f); save();
  if (f === 'click' || num(f) === last[f]) return;
  last[f] = num(f);
  if (!tr.playing) return idle();
  // A new starting tempo is taken up at once, and any change starts the count again, with this
  // time through as the first.
  if (f === 'bpm') tempo = num('bpm');
  round = beat ? 1 : 0;
});
bindPlay(tr.toggle);
bindScreen();
setTime(pattern.text);
keepDrawn($('music'), render);
