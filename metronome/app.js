// A metronome that goes up by a few beats a minute after every so many repeats of its pattern, with a
// drone to play against.
import { $, settings, num, bindControls, bindPlay, bindScreen, keepDrawn } from '../common/ui.js';
import { ctx, tick, soundChanged } from '../common/sound.js';
import { createTransport } from '../common/transport.js';
import { VF, svgEl, newPicture, moveHighlight } from '../common/engrave.js';
import { LETTERS, NATURAL, pretty } from '../common/theory.js';
import { parsePattern } from './pattern.js';
import { SOUNDS, load, startDrone, endDrone, forgetDrone, droneVolume } from './drone.js';

const TEMPO = ['bpm', 'up', 'repeats', 'top'], DRONE = ['drone', 'note', 'octave', 'sound', 'dronevol', 'a4'];
const FIELDS = [...TEMPO, 'click', ...DRONE];
const fill = (id, options, first) => { $(id).innerHTML = options.map(([v, text]) => `<option value="${v}">${text}</option>`).join(''); $(id).value = first; };
fill('note', ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'].map(n => [n, pretty(n)]), 'A');
fill('octave', [1, 2, 3, 4, 5, 6].map(n => [n, n === 4 ? '4, from middle C' : n]), 3);
fill('sound', Object.entries(SOUNDS).map(([id, { name }]) => [id, name]), 'tone');
const PRESETS = [...document.querySelectorAll('#times button')], OTHERS = [...$('other').options].map(o => o.value).filter(Boolean);
const { saved, save: store } = settings('progressive-metronome-3', FIELDS);
for (const [f, v] of [['note', 'A'], ['octave', 3], ['sound', 'tone']]) if (!$(f).value) $(f).value = v;
let pattern, beats;                   // what is played, from pattern.js, and its beats in one list
try { read(saved.time); } catch { read('1/4'); }
function read(text) { pattern = parsePattern(text); beats = pattern.bars.flatMap(b => b.beats); }
const save = () => store({ time: pattern.text });

let tempo, beat, round;               // the tempo, the place in the pattern, and which time through it is at this tempo
const rising = t => num('up') > 0 && num('repeats') > 0 && t < num('top');
const tr = createTransport({
  lead: .16,
  begin() { tempo = num('bpm'); beat = round = 0; hold(); },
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
  ended() { forgetDrone(); light(-1); idle(tempo > num('bpm') ? `You reached ${tempo}. ` : ''); },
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

// The chosen drone, or nothing if it is off. step counts the lines and spaces up from C0.
const drone = () => $('drone').checked ? chosen() : null;
function chosen() {
  const [letter, sign] = $('note').value, octave = +$('octave').value, i = LETTERS.indexOf(letter);
  return { midi: 12 * (octave + 1) + NATURAL[i] + ({ '#': 1, b: -1 }[sign] || 0), step: 7 * octave + i, key: `${letter.toLowerCase()}/${octave}`, sign, name: pretty($('note').value) + octave };
}
// Sound it if the metronome is running.
function hold() {
  const d = drone();
  if (!tr.playing) return;
  if (!d) return endDrone();
  startDrone($('sound').value, d.midi).catch(() => { $('msg').textContent = 'The sound of the drone could not load. Choose it again to try once more.'; });
}
// Start loading its instrument, so that it is there in time.
function fetchDrone() { if ($('drone').checked) load($('sound').value)?.catch(() => {}); }
// Offer only the octaves that the instrument can play, and move to the nearest of them if need be.
function fitOctave() {
  const { low, high } = SOUNDS[$('sound').value], now = +$('octave').value, { midi } = chosen();
  const can = [...$('octave').options].filter(o => { const m = midi + 12 * (o.value - now); o.disabled = m < low || m > high; return !o.disabled; });
  $('octave').value = can.reduce((a, b) => Math.abs(b.value - now) < Math.abs(a.value - now) ? b : a).value;
}

// The bars on a single line, in as many rows as they need, with an accent on the first beat of each.
// The drone goes on a staff of its own below, as a note with a line for as long as it sounds.
let drawn = [], glow, lit = -1, rowHeight;
const H = 92, ROOM = 62;              // the height of the beats' staff, and the width of a beat
function render() {
  const box = $('music'), { bars } = pattern, d = drone();
  // Its clef, and how far it reaches above and below the staff. Very low or high notes are written an octave nearer.
  const clef = d && (d.step < 28 ? 'bass' : 'treble'), shift = !d ? 0 : d.step < 12 ? 7 : d.step > 44 ? -7 : 0, line = d && (clef === 'bass' ? 26 : 38) - d.step - shift;
  const over = d && Math.max(shift < 0 ? 22 : 16, 12 - line * 5), tall = H + (d ? over + 40 + Math.max(shift > 0 ? 24 : 16, line * 5 - 30) : 0);
  box.textContent = ''; drawn = [];
  rowHeight = tall;
  if (!VF) return;
  const most = Math.max(420, Math.min(900, box.clientWidth / 1.3)), rows = [];
  bars.forEach((b, i) => {
    const fresh = !i || bars[i - 1].sig !== b.sig;
    const measure = first => {
      const staves = (d ? ['percussion', clef] : ['percussion']).map((c, k) => {
        const st = new VF.Stave(0, 0, 100, { spaceAboveStaffLn: 0 });
        if (!k) st.setConfigForLines([0, 1, 2, 3, 4].map(i => ({ visible: i === 2 })));
        if (first) st.addClef(c, 'default', k && shift ? (shift > 0 ? '8vb' : '8va') : undefined);
        if (fresh) st.addTimeSignature(b.sig);
        if (bars.length > 1 && !i) st.setBegBarType(VF.Barline.type.REPEAT_BEGIN);
        return st.setEndBarType(i < bars.length - 1 ? VF.Barline.type.SINGLE : i ? VF.Barline.type.REPEAT_END : VF.Barline.type.END);
      });
      VF.Stave.formatBegModifiers(staves);
      const head = Math.max(staves[0].getNoteStartX() + 12 + (d?.sign && first ? 10 : 0), first && fresh ? 84 : 0);
      return { b, staves, head, width: head + b.beats.length * ROOM + 14 };
    };
    let m = measure(false), row = rows.at(-1);
    if (!row || row.width + m.width > most) { m = measure(true); rows.push(row = { width: 0, bars: [] }); }
    m.x = row.width; row.width += m.width; row.bars.push(m);
  });
  const W = Math.max(...rows.map(r => r.width)) + 2, high = tall * rows.length, { svg, c } = newPicture(box, W, high), back = svgEl('g', {}, svg);
  rows.forEach((row, r) => row.bars.forEach(({ b, staves, head, x, width }, i) => {
    const [st, low] = staves;
    for (const s of staves) s.setX(x + 1).setWidth(width).setY(r * tall + (s === low ? H + over : 34) - (s.getYForLine(0) - s.getY()));
    VF.Stave.formatBegModifiers(staves);
    for (const s of staves) s.setNoteStartX(x + 1 + head).setContext(c).draw();
    const notes = b.beats.map(({ note, dots, stress }) => {
      const n = new VF.StaveNote({ keys: ['b/4'], duration: note, dots, stemDirection: 1 });
      for (let k = 0; k < dots; k++) VF.Dot.buildAndAttach([n], { all: true });
      if (stress) n.addModifier(new VF.Articulation(stress === 2 ? 'a>' : 'a-').setPosition(4), 0);
      return n;
    });
    const voice = new VF.Voice({ numBeats: 4, beatValue: 4 }).setMode(VF.Voice.Mode.SOFT).addTickables(notes);
    new VF.Formatter().joinVoices([voice]).format([voice], b.beats.length * ROOM - 20);
    voice.draw(c, st);
    if (low && !i) {
      new VF.StaveConnector(st, low).setType('singleLeft').setContext(c).draw();
      const n = new VF.StaveNote({ keys: [d.key], duration: 'w', clef, octaveShift: -shift / 7 });
      if (d.sign) n.addModifier(new VF.Accidental(d.sign), 0);
      const v = new VF.Voice({ numBeats: 4, beatValue: 4 }).addTickables([n]);
      new VF.Formatter().joinVoices([v]).format([v], 10);
      v.draw(c, low);
      // The line goes on through the barlines to the end of the row.
      const from = n.getAbsoluteX() + 22, end = row.width - (bars.length > 1 && r === rows.length - 1 ? 18 : 10);
      svgEl('rect', { x: from, y: n.getYs()[0] - 1.5, width: end - from, height: 3, fill: 'currentColor', stroke: 'none' }, svg);
    }
    notes.forEach((n, i) => drawn.push({ el: n.getSVGElement(), row: r, x: n.getAbsoluteX(), wide: b.beats[i].dots || b.beats[i].len < 1 }));
  }));
  svg.setAttribute('viewBox', `0 0 ${W} ${high}`); fit();
  glow = svgEl('rect', { class: 'glow', rx: 6, height: H - 12, style: 'display:none' }, back);
  box.setAttribute('aria-label', `${pattern.text}, ${beats.length} beat${beats.length > 1 ? 's' : ''}${d ? ', with a drone on ' + d.name : ''}, shown as notes`);
  light(lit);
}
// As large as fits above the control panel, within reason.
function fit() {
  const box = $('music'), svg = box.querySelector('svg'), panel = document.querySelector('.panel');
  if (!svg) return;
  const { width, height } = svg.viewBox.baseVal, room = innerHeight - panel.offsetHeight - box.getBoundingClientRect().top - scrollY - 8;
  svg.style.maxWidth = width * (getComputedStyle(panel).position === 'sticky' ? Math.min(2, Math.max(1.2, room / height)) : 2) + 'px';
}
function light(i) {
  const d = drawn[i], moved = d && d.row !== drawn[lit]?.row;
  moveHighlight(drawn[lit]?.el, d?.el, glow, d && { x: d.x - 8, y: d.row * rowHeight + 6, width: d.wide ? 34 : 28 });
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
for (const f of TEMPO) last[f] = num(f);
bindControls(FIELDS, f => {
  soundChanged(f);
  if (f === 'dronevol') droneVolume();
  if (['drone', 'note', 'octave', 'sound'].includes(f)) { fitOctave(); fetchDrone(); hold(); render(); }
  save();
  if (!TEMPO.includes(f) || num(f) === last[f]) return;
  last[f] = num(f);
  if (!tr.playing) return idle();
  // A new starting tempo is taken up at once, and any change starts the count again, with this
  // time through as the first.
  if (f === 'bpm') tempo = num('bpm');
  round = beat ? 1 : 0;
});
$('more').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('more').setAttribute('aria-expanded', o); fit(); });
addEventListener('resize', fit);
bindPlay(tr.toggle);
bindScreen();
fitOctave(); fetchDrone();
setTime(pattern.text);
keepDrawn($('music'), render);
