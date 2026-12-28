import { LETTERS, NATURAL, SIGNATURES, SIGNS, TYPES, ARTICULATIONS, pretty, alterIn, keyOf as keyFor, noteName, tuning, tuningHint } from '../common/theory.js';
import { $, num, settings, bindControls, bindPlay, keepDrawn } from '../common/ui.js';
import { ctx, startVoice, endVoice, silence, tick, heard, loadSamples, soundChanged } from '../common/sound.js';
import { createTransport } from '../common/transport.js';
import { VF, svgEl, newPicture, slurArc, moveHighlight } from '../common/engrave.js';

// ---- Music ----
// Scales start on each semitone from low B-flat (MIDI 34), numbered from 0.
// The last one is the scale whose top note reaches the chosen highest note.
const LOW = 34, HIGHEST = 77;                              // low B-flat, high F
// The two ways to fill 16 beats, as scale steps above the tonic. Each run of beats is articulated on its
// own, so the octave pattern always tongues the top note when it comes again.
const CYCLES = {
  ninth:  { steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1], runs: [[0, 16]], says: 'up to the ninth and back down to the second' },
  octave: { steps: [0, 1, 2, 3, 4, 5, 6, 7, 7, 6, 5, 4, 3, 2, 1, 0], runs: [[0, 8], [8, 16]], says: 'up to the octave, then from the octave back down' },
};
const type = () => TYPES[$('type').value];
const cycle = () => CYCLES[$('cycle').value];
// How the 16 beats are articulated: the slurs, as [first beat, beat after the last], the staccato
// beats, and the beats that are tongued. Groups start afresh with each run, and a last group with
// too few beats left keeps as much of its slur as fits.
function phrasing() {
  const { runs } = cycle(), a = ARTICULATIONS.find(a => a.id === $('artic').value);
  // Slurred throughout: one run flows into the next scale without a break.
  if (!a) return { slurs: runs, short: new Set(), tongued: new Set(runs.length > 1 ? runs.map(r => r[0]) : []) };
  const slurs = [], short = new Set();
  for (const [from, to] of runs) for (let at = from, open; at < to; at++) {
    const mark = a.group[(at - from) % a.group.length];
    if (mark === '(') open = at;
    if (mark === "'" || (mark === '(' && at === to - 1)) short.add(at);
    else if (mark === ')' || at === to - 1) slurs.push([open, at + 1]);
  }
  return { slurs, short, tongued: new Set([...short, ...slurs.map(s => s[0])]) };
}
const span = () => 12 + (cycle() === CYCLES.ninth ? type().up[1] : 0); // semitones from the tonic to the top note
const keyOf = n => keyFor((LOW + n) % 12, type());
function midiAt(scale, step) {
  const d = cycle().steps[step], shape = step > 8 && type().down || type().up;
  return LOW + scale + shape[d % 7] + (d > 6 ? 12 : 0);
}
// One written note: VexFlow key such as "b/1", how far it is altered, and the sign to print.
// No pitch repeats within a bar of the pattern, so each bar's signs stand alone.
function written(scale, step, explicit) {
  const k = keyOf(scale), i = k.letter + cycle().steps[step], letter = LETTERS[i % 7], midi = midiAt(scale, step);
  const octave = Math.round((LOW + scale - k.alter - NATURAL[k.letter]) / 12) - 1 + Math.floor(i / 7);
  const alter = midi - 12 * (octave + 1) - NATURAL[i % 7];
  const usual = explicit ? 0 : alterIn(k.sig, letter);
  // Melodic minor lowers its 6th and 7th coming down: always mark them, as a reminder.
  const reminder = type().down && step > 8 && cycle().steps[step] > 4 && cycle().steps[step] < 7;
  return { key: letter.toLowerCase() + '/' + octave, alter, sign: alter !== usual || reminder ? SIGNS[alter] : '', name: letter + (alter ? SIGNS[alter] : '') + octave };
}
const title = n => pretty(keyOf(n).name) + ' ' + type().name;
const lastScale = () => $('top').value - span() - LOW;
const nextScale = n => n >= lastScale() ? 0 : n + 1;
// Bassoon parts move to tenor clef when they climb: here, when the top note is above G4.
const clefOf = n => $('clef').value === 'auto' && LOW + n + span() > 67 ? 'tenor' : 'bass';
$('top').innerHTML = Array.from({ length: HIGHEST - 47 }, (_, i) => 48 + i).map(m =>
  `<option value="${m}">${noteName(m)}${{ 60: ', middle C', 72: ', C above middle C', 77: ', high F' }[m] || ''}</option>`).join('');
$('top').value = 72;
$('artic').innerHTML = '<option value="slurred">All slurred</option>' + ARTICULATIONS.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
const reference = () => $('tone').value === 'root';           // the tonic is held as a reference pitch
// ---- Settings, remembered in this browser ----
const FIELDS = ['type', 'cycle', 'artic', 'tone', 'bpm', 'a4', 'climb', 'top', 'clef', 'acc', 'ahead', 'vol', 'click', 'count'];
const { saved, save: store } = settings('bassoon-scales', FIELDS);
if (!TYPES[$('type').value]) $('type').value = 'major';
if (!CYCLES[$('cycle').value]) $('cycle').value = 'ninth';
if (!$('artic').value) $('artic').value = 'slurred';
let scale = Number.isInteger(saved.scale) && saved.scale >= 0 ? Math.min(saved.scale, lastScale()) : 0;
const save = () => store({ scale });

// ---- Notation ----
let noteEls = [], glow;
// Draw one slur over some notes, raised until it clears every note and stem. Returns its top.
function slur(svg, notes, ceiling, openStart, openEnd) {
  const tips = notes.map(n => [n.getAbsoluteX() + 6, Math.min(ceiling, n.getYs()[0] - 13, n.getStemDirection() > 0 ? n.getStemExtents().topY - 5 : 999)]);
  if (openStart) tips.unshift([tips[0][0] - 20, tips[0][1] - 5]);
  if (openEnd) tips.push([openEnd, tips[tips.length - 1][1] - 5]);
  return slurArc(svg, tips, { reach: 40, pull: 4, h: 18, limit: 120, slack: 1, thick: 3 }) - 6;
}
// A slur over a short group, as close to the notes as it can sit: below them when every stem goes up.
// Returns how far up and down the page it reaches.
function groupSlur(svg, notes, openStart, openEnd) {
  const up = n => n.getStemDirection() > 0, dir = notes.every(up) ? -1 : 1;
  const tips = notes.map(n => [n.getAbsoluteX() + 6, dir * (dir < 0 ? n.getYs()[0] + 11 : up(n) ? n.getStemExtents().topY - 5 : n.getYs()[0] - 11)]);
  if (openStart) tips.unshift([tips[0][0] - 20, tips[0][1] - 4]);
  if (openEnd) tips.push([openEnd, tips[tips.length - 1][1] - 4]);
  const edge = dir * (slurArc(svg, tips, { dir, reach: 40, pull: 3.5, h: 11, limit: 120, slack: 1.5, thick: 2.6 }) - 4);
  return dir > 0 ? { top: edge, bottom: 0 } : { top: 999, bottom: edge };
}
function draw(box, k, main) {
  box.textContent = '';
  const w = box.clientWidth;
  if (!VF || !w) return [];
  const perRow = w < 700 ? 2 : 4, rows = 4 / perRow;
  const W = perRow === 4 ? Math.max(780, w / 1.45) : Math.max(400, w / 1.6);
  const clef = clefOf(k), explicit = $('acc').checked, key = SIGNATURES[explicit ? 7 : keyOf(k).sig + 7];
  // Staff steps from the top line up to the highest note: leave that much more room above the staff.
  const [l, o] = written(k, 8).key.split('/');
  const above = LETTERS.indexOf(l.toUpperCase()) + 7 * o - (clef === 'bass' ? 26 : 30);
  const { slurs, short } = phrasing(), grouped = $('artic').value !== 'slurred';
  const lift = Math.max(0, above * 5 + 4), H = 128 + lift + (reference() ? 18 : 0) + (grouped ? 14 : 0);
  const { svg, c } = newPicture(box, W, H * rows);
  const out = [];
  let top = 999, bottom = 0;
  for (let row = 0; row < rows; row++) {
    const probe = new VF.Stave(0, 0, 100).addClef(clef).addKeySignature(key);
    if (!row) probe.addTimeSignature('4/4');
    const head = probe.getNoteStartX(), bar = (W - 2 - head) / perRow, line = [];
    for (let i = 0; i < perRow; i++) {
      const b = row * perRow + i, first = i === 0;
      const st = new VF.Stave(first ? 1 : 1 + head + bar * i, row * H - 6 + lift, first ? head + bar : bar);
      if (first) { st.addClef(clef).addKeySignature(key); if (!row) st.addTimeSignature('4/4'); }
      if (b === 3) st.setEndBarType($('climb').value === '1' ? VF.Barline.type.DOUBLE : VF.Barline.type.REPEAT_END);
      st.setStyle({ fillStyle: 'currentColor', strokeStyle: 'currentColor' });
      st.setContext(c).draw();
      const notes = [0, 1, 2, 3].map(j => new VF.StaveNote({ clef, keys: [written(k, b * 4 + j).key], duration: 'q', autoStem: true }));
      notes.forEach((n, j) => {
        const { sign } = written(k, b * 4 + j, explicit);
        if (sign) n.addModifier(new VF.Accidental(sign), 0);
        if (short.has(b * 4 + j)) n.addModifier(new VF.Articulation('a.').setPosition(n.getStemDirection() > 0 ? 4 : 3), 0);
      });
      VF.Formatter.FormatAndDraw(c, st, notes);
      line.push(...notes);
    }
    // Slurs, split where the row breaks: a slur that carries on runs open past the row's end.
    const base = row * perRow * 4, end = base + line.length;
    const crests = [], dips = [];
    for (const [from, to] of slurs) {
      if (from >= end || to <= base) continue;
      const part = line.slice(Math.max(from, base) - base, to - base), openEnd = to > end && W - 4;
      if (!grouped) crests.push(slur(svg, part, row * H + lift + 25, from < base, openEnd));
      else { const s = groupSlur(svg, part, from < base, openEnd); crests.push(s.top); dips.push(s.bottom); }
    }
    const roof = row * H + lift + 24, floor = roof + 60; // just outside the staff
    top = Math.min(top, ...crests, roof - 4);
    for (const n of line) {
      const y = n.getYs()[0], y1 = Math.min(roof, y - 12), y2 = Math.max(floor, y + 12);
      out.push({ el: n.getSVGElement(), x: n.getAbsoluteX(), y: y1, h: y2 - y1 });
      bottom = Math.max(bottom, y2 + 6, ...dips);
    }
    if (reference()) {
      const y = Math.max(...dips, ...line.map(n => Math.max(floor, n.getYs()[0] + 12))) + 14;
      line.forEach((n, j) => {
        const step = base + j, { name } = written(k, step);
        const label = out[step].label = svgEl('text', { class: 'label', x: n.getAbsoluteX() + 6, y }, svg);
        label.textContent = tuning({ letter: name[0], midi: midiAt(k, step) }, keyOf(k), (LOW + k) % 12);
      });
      bottom = Math.max(bottom, y + 5);
    }
  }
  // Trim the picture to what was drawn.
  svg.setAttribute('viewBox', `0 ${top} ${W} ${bottom - top}`);
  svg.setAttribute('width', W); svg.setAttribute('height', bottom - top);
  if (main) {
    glow = svgEl('rect', { class: 'glow', width: 26, rx: 6, style: 'display:none' });
    svg.prepend(glow);
  }
  return out;
}
let shown = 0, lit = -1;
function render() {
  noteEls = draw($('cur'), shown, true);
  $('name').textContent = title(shown);
  $('range').textContent = `${pretty(written(shown, 0).name)} to ${pretty(written(shown, 8).name)}`;
  $('hint').hidden = !reference(); $('hint').textContent = tuningHint(keyOf(shown));
  $('cur').setAttribute('aria-label', title(shown) + ` scale in ${clefOf(shown)} clef` + `, ${cycle().says}, ${$('artic').selectedOptions[0].text.toLowerCase()}`);
  const up = nextScale(shown), moving = $('climb').value !== '0' && $('ahead').checked;
  $('nextwrap').hidden = !moving;
  if (moving) {
    $('nextname').textContent = 'Next: ' + title(up) + (up ? '' : ', back at the bottom');
    $('next').setAttribute('aria-label', title(up) + ` scale in ${clefOf(up)} clef`);
    draw($('next'), up, false);
  }
  for (const b of $('keys').children) {
    b.textContent = pretty(keyOf(+b.dataset.k).name);
    b.setAttribute('aria-label', title(+b.dataset.k));
    b.setAttribute('aria-pressed', +b.dataset.k === shown % 12);
  }
  const oct = Math.floor(shown / 12);
  for (const b of $('octs').children) {
    b.setAttribute('aria-pressed', +b.dataset.o === oct);
    b.disabled = shown % 12 + 12 * b.dataset.o > lastScale();
  }
  light(lit);
}
function light(i) {
  const old = noteEls[lit], n = noteEls[i];
  lit = i;
  old?.label?.classList.remove('on'); n?.label?.classList.add('on');
  moveHighlight(old?.el, n?.el, glow, n && { x: n.x - 7, y: n.y, height: n.h });
}

// ---- Sound ----
// Slurred notes crossfade, each starting inside the sample's sustain, so there is no fresh attack
// between them. A tongued note leaves a short gap before it, and a staccato one stops halfway.
const XF = 0.045;
let voice = null;
function note(midi, t, tongued, short) {
  if (voice?.midi === midi && !tongued) return; // the root is already sounding: hold it
  const rise = tongued ? .025 : XF, at = t - rise / 2, v = startVoice(midi, at, rise);
  if (voice) tongued ? endVoice(voice, at - .05, .035) : endVoice(voice, at, XF);
  voice = v;
  if (short) { endVoice(v, t + Math.max(.07, 30 / num('bpm')) - .03, .03); voice = null; }
}
// Which pitch to sound for a written note.
const sounding = (scale, step) => reference() ? LOW + scale : heard(midiAt(scale, step));

// ---- Transport ----
let step, rep;
const tr = createTransport({
  lead: .15,
  begin() { scale = shown; rep = 0; step = $('count').checked ? -4 : 0; },
  step() {
    const t = tr.nextT;
    tick(t, step % 4 === 0);
    if (step >= 0) {
      const { tongued, short } = phrasing(), on = beats => beats.has(step) && !reference(); // a reference pitch is held
      note(sounding(scale, step), t, on(tongued), on(short));
    }
    tr.queue.push({ t, scale, step });
    tr.nextT += 60 / num('bpm');
    if (++step === 16) {
      step = 0; rep++;
      const n = +$('climb').value;
      if (n && rep >= n) { scale = nextScale(scale); rep = 0; }
    }
  },
  show(e) {
    if (e.scale !== shown) { shown = e.scale; lit = -1; render(); save(); }
    light(e.step);
    $('beat').textContent = e.step < 0 ? `Count-in ${e.step + 5}` : `Beat ${e.step + 1} of 16`;
  },
  ended() { voice = null; scale = shown; light(-1); $('beat').textContent = '16 beats'; },
});
function pick(k) {
  if (tr.playing) { silence(); voice = null; tr.queue = []; step = 0; rep = 0; tr.nextT = Math.max(tr.nextT, ctx.currentTime + .1); }
  scale = shown = k; lit = -1; render(); save();
}

// ---- Controls ----
$('keys').innerHTML = Array.from({ length: 12 }, (_, i) => `<button data-k="${i}"></button>`).join('');
$('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  let k = +b.dataset.k + 12 * Math.floor(shown / 12); // stay in this octave if the highest note allows
  while (k > lastScale() && k >= 12) k -= 12;
  if (k > lastScale()) { $('msg').textContent = `${title(k)} goes above your highest note.`; return; }
  $('msg').textContent = ''; pick(k);
});
$('octs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(shown % 12 + 12 * b.dataset.o); });
bindControls(FIELDS, f => {
  soundChanged(f);
  if (f === 'climb') { rep = 0; render(); }
  if (f === 'artic' || f === 'clef' || f === 'acc' || f === 'ahead' || f === 'tone') render();
  if (f === 'type' || f === 'cycle') { $('msg').textContent = ''; pick(Math.min(shown, lastScale())); }
  if (f === 'top') {
    $('msg').textContent = '';
    if (Math.max(scale, shown) > lastScale()) pick(Math.min(shown, lastScale())); else render();
  }
  save();
});
bindPlay(tr.toggle);
shown = scale;
render();
keepDrawn($('cur'), render);
loadSamples();
