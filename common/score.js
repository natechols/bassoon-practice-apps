// Sheet music of any length, set in rows across the page. A piece is written as text:
// bars separated by "|", notes such as F#3/16.
//   /16 is the note value, "." after it a dot, r a rest. Then come any of these marks:
//   ( ) slur starts, ends    [ ] beam starts, ends    ' staccato    ^ accent    t trill
//   f fermata    g grace note    ~ triplet    n courtesy accidental
//   _ tied to the next note    q an accented note that also has a quarter-note stem
//   The words bass and tenor change the clef, key-1 or key0 the key signature.
//   The words repeat and again put a repeat sign at the start or the end of the bar.
import { LETTERS, NATURAL, SIGNATURES, SIGNS, alterIn } from './theory.js';
import { VF, svgEl, newPicture, slurArc, moveHighlight } from './engrave.js';

// Reads a piece: { music, sig, time, tonic }, with sig in sharps (or flats, negative) and
// tonic as a pitch class from 0 for C. threes, if given, is how far in triplets are marked with a 3. Lengths and places are in quarter notes.
export function parse(piece) {
  let clef = 'bass', at = 0, slurred = false, tied = false, sig = piece.sig;
  const bars = piece.music.trim().split('|').map((text, bar) => {
    const notes = [], start = at, repeats = {};
    for (const word of text.trim().split(/\s+/)) {
      if (word === 'bass' || word === 'tenor') { clef = word; continue; }
      if (word === 'repeat' || word === 'again') { repeats[word] = true; continue; }
      if (word.startsWith('key')) { sig = +word.slice(3); continue; }
      const m = /^(r|([A-G])(##|#|bb|b)?(\d))\/(\d+)(\.?)(.*)$/.exec(word);
      const has = c => m[7].includes(c), value = +m[5], grace = has('g');
      const len = grace ? 0 : 4 / value * (m[6] ? 1.5 : 1) * (has('~') ? 2 / 3 : 1);
      const n = { bar, clef, value, dot: !!m[6], at, len, grace, triplet: has('~'), rest: m[1] === 'r',
        open: has('('), close: has(')'), beam: has('[') ? 1 : has(']') ? 2 : 0, stac: has("'"), accent: has('^'), trill: has('t'), hold: has('f'), courtesy: has('n'), tie: has('_'), tied, stem: has('q') };
      if (!n.rest) {
        n.letter = m[2]; n.octave = +m[4];
        n.alter = { '#': 1, '##': 2, b: -1, bb: -2 }[m[3]] || 0;
        n.midi = 12 * (n.octave + 1) + NATURAL[LETTERS.indexOf(n.letter)] + n.alter;
      }
      // A note is joined to the one before it when a slur is already running.
      n.joined = (slurred || tied) && !n.rest;
      tied = n.tie;
      if (n.close) slurred = false;
      if (n.open) slurred = true;
      at += len; notes.push(n);
    }
    return { notes, start, len: at - start, sig, ...repeats };
  });
  const [n, d] = piece.time.split('/');
  return { time: piece.time, tonic: piece.tonic, threes: piece.threes, bars, notes: bars.flatMap(b => b.notes),
    barLen: n * 4 / d,                                     // a full bar; a last bar can be shorter
    beat: piece.time === '6/8' ? 1.5 : 1 };
}

const height = (n, clef) => LETTERS.indexOf(n.letter) + 7 * n.octave - (clef === 'bass' ? 26 : 30); // staff steps above the top line

// Which accidental to print on each note of a bar.
function signs(bar, sig, explicit) {
  const state = {};
  return bar.notes.map(n => {
    if (n.rest) return '';
    const home = explicit ? 0 : alterIn(sig, n.letter), k = n.letter + n.octave;
    const seen = Object.keys(state).some(o => o !== k && o[0] === n.letter && state[o] !== home);
    const before = state[k] ?? home, fresh = !(k in state);
    state[k] = n.alter;
    // Print a change, and a courtesy sign where another octave of the note was altered.
    return n.alter !== before || n.courtesy || (fresh && seen && !explicit) ? SIGNS[n.alter] : '';
  });
}

// Shows a piece in a box.
//   view: { piece, first, last, from }, the parsed piece, the chosen bars and the note to start on.
//     The page changes these and then calls render, or shade when only the choice has moved.
//   bassOnly(), explicit(): whether to keep to bass clef, and to print accidentals without a key signature
//   label(note): optional text to print under a note, such as a tuning adjustment
//   marks: true to print each note's marks under it, dynamics and words given as { text, loud }
export function createScore(box, view, { bassOnly, explicit, label = () => '', marks: marked }) {
let drawn = [];                       // for each note: { el, x, row }
let rowBoxes = [], barBoxes = [], veil, here, glow, lit = -1;
const shownClef = n => bassOnly() ? 'bass' : n.clef;

function makeBar(bar, sig, clefAt) {
  let clef = clefAt;
  const marks = signs(bar, sig, explicit()), notes = [], tickables = [], groups = [], tuplets = [];
  const beam = {};
  let trip = null;
  bar.notes.forEach((n, i) => {
    const c = shownClef(n);
    if (c !== clef) { clef = c; if (i) tickables.push(new VF.ClefNote(c, 'small')); }
    const opts = { clef, keys: [n.rest ? (clef === 'bass' ? (n.value === 1 ? 'f/3' : 'd/3') : (n.value === 1 ? 'c/4' : 'a/3')) : n.letter.toLowerCase() + '/' + n.octave],
      duration: { 1: 'w', 2: 'h', 4: 'q' }[n.value] || String(n.value) };
    if (n.rest) { opts.duration += 'r'; opts.alignCenter = bar.notes.length === 1; } else opts.autoStem = true;
    const dots = +n.dot || 0;
    if (dots) opts.dots = dots;
    const v = n.grace ? new VF.GraceNote({ ...opts, autoStem: false, stemDirection: 1, duration: String(n.drawn || 16), slash: n.slash }) : n.cue ? new VF.GraceNote(opts) : new VF.StaveNote(opts);
    for (let k = 0; k < dots; k++) VF.Dot.buildAndAttach([v], { all: true });
    if (marks[i]) v.addModifier(new VF.Accidental(marks[i]), 0);
    v.data = n; notes.push(v);
    // The grace notes all end a trill, so they stand as small notes of their own.
    tickables.push(v);
    // A small note can stand in the middle of a beam without being part of it.
    const k = n.grace ? 'small' : 'main';
    if (n.beam === 1) beam[k] = [];
    beam[k]?.push(v);
    if (n.beam === 2 && beam[k]) { groups.push(beam[k]); beam[k] = null; }
    if (n.tuplet) {
      (trip ??= []).push(v);
      if (n.tupletEnd) { tuplets.push(trip); trip = null; }
    } else if (n.triplet) {
      (trip ??= []).push(v);
      const sum = trip.reduce((s, x) => s + x.data.len, 0);
      if (Math.abs(sum - Math.round(sum)) < 1e-6) { tuplets.push(trip); trip = null; }
    }
  });
  const beams = groups.filter(g => g.length > 1).map(g => {
    // Beam in the direction that suits the note farthest from the middle line.
    const mid = n => height(n.data, shownClef(n.data)) + 4, far = g.reduce((a, b) => Math.abs(mid(b)) > Math.abs(mid(a)) ? b : a);
    for (const n of g) if (!n.data.rest) n.setStemDirection(g[0].data.grace || mid(far) < 0 ? 1 : -1);
    const beam = new VF.Beam(g);
    if (g.at(-1).data.cue) beam.renderOptions.beamWidth = 3.5;
    return beam;
  });
  for (const v of notes) {
    const n = v.data, below = v.getStemDirection?.() > 0;
    if (n.stac || n.accent) {
      if (n.stac) v.addModifier(new VF.Articulation(n.wedge ? 'av' : 'a.').setPosition(below ? 4 : 3), 0);
      if (n.accent && !n.stem) v.addModifier(new VF.Articulation('a>').setPosition(3), 0);
    }
    if (n.tenuto) v.addModifier(new VF.Articulation('a-').setPosition(below ? 4 : 3), 0);
    if (n.tremolo) v.addModifier(new VF.Tremolo(n.tremolo), 0);
    if (n.prall) v.addModifier(new VF.Ornament('mordent'), 0);
    if (n.trill) v.addModifier(new VF.Ornament('tr'), 0);
    if (n.turn) v.addModifier(n.lowered ? new VF.Ornament('turn').setLowerAccidental('n') : new VF.Ornament('turn'), 0);
    if (n.hold) v.addModifier(new VF.Articulation('a@a').setPosition(3), 0);
  }
  // Only the first triplets carry a 3, and those with a quarter note in them.
  const tups = tuplets.filter(t => !t[0].data.tupletHidden).map((t, i) => {
    const count = t[0].data.tuplet;
    if (count) {
      // Groups of three carry a 3 only at the start of the bar.
      const u = new VF.Tuplet(t, { numNotes: count, notesOccupied: { 2: 3, 3: 2, 5: 4, 6: 4, 11: 8 }[count], bracketed: false, ratioed: false,
        // Below the beam where the notes have lines and dots above them.
        location: t.every(n => n.data.portato && n.getStemDirection() < 0) ? VF.Tuplet.LOCATION_BOTTOM : VF.Tuplet.LOCATION_TOP });
      u.show = count !== 3 || !i;
      return u;
    }
    const u = new VF.Tuplet(t, { numNotes: 3, notesOccupied: 2, bracketed: !t.every(n => n.data.value === 8 && t.length === 3) });
    u.show = t.length < 3 || t[0].data.at < (view.piece.threes ?? 2);
    return u;
  });
  const voice = new VF.Voice({ numBeats: 4, beatValue: 4 }).setMode(VF.Voice.Mode.SOFT).addTickables(tickables);
  const fmt = new VF.Formatter().joinVoices([voice]);
  return { bar, notes, voice, fmt, beams, tups, width: fmt.preCalculateMinTotalWidth([voice]), clefIn: clefAt, clefOut: clef };
}

let slurTop = 0;
// Draw a slur as a filled arc that clears every note and stem beneath it. dir: 1 above, -1 below.
function slur(svg, notes, dir, openStart, openEnd) {
  const edge = n => {
    const up = n.getStemDirection() > 0, y = n.getYs()[0], dot = n.data.stac ? 9 : 0;
    if (n.data.rest) return y;
    return dir > 0 ? (up ? n.getStemExtents().topY - 5 : y - 11 - dot) : (up ? y + 11 + dot : n.getStemExtents().topY + 5);
  };
  const tips = notes.map(n => [n.getAbsoluteX() + 6, dir * edge(n)]);
  if (openStart) tips.unshift([openStart, tips[0][1] - 4]);
  if (openEnd) tips.push([openEnd, tips[tips.length - 1][1] - 4]);
  const top = slurArc(svg, tips, { dir, reach: 44, pull: 3.5, h: Math.min(16, 7 + (tips[tips.length - 1][0] - tips[0][0]) / 20), limit: 130, slack: 1.5, thick: 2.6 });
  if (dir > 0) slurTop = Math.min(slurTop, top - 3);
}

// Lines are set a second time, farther apart, where a tall slur would reach the line above.
function render(extra) {
  const more = [];
  const w = box.clientWidth;
  box.textContent = ''; drawn = []; rowBoxes = []; barBoxes = [];
  if (!VF || !w) return;
  const { bars, notes, time } = view.piece, key = sig => SIGNATURES[explicit() ? 7 : sig + 7];
  const W = w < 700 ? Math.max(420, w * 1.25) : Math.max(900, w / 1.12);
  let clef = shownClef(notes[0]);
  const made = bars.map(b => { const m = makeBar(b, b.sig, clef); clef = m.clefOut; return m; });
  const headOf = (c, first, sig, newTime) => {
    const st = new VF.Stave(0, 0, 100).addClef(c).addKeySignature(key(sig));
    if (first || newTime) st.addTimeSignature(newTime || time);
    return st.getNoteStartX();
  };
  // Fill each row with as many bars as sit comfortably, then stretch them to its width.
  const rows = [];
  made.forEach((m, i) => {
    m.start = shownClef(m.bar.notes[0]); m.need = m.width * 1.12 + 26;
    // Room for a new key signature, which cancels the old one.
    m.oldSig = i && !explicit() && bars[i - 1].sig !== m.bar.sig ? bars[i - 1].sig : null;
    if (m.oldSig !== null) m.need += 24;
    if (m.bar.time) m.need += 24;
    if (m.bar.repeat) m.need += 16;
    // A rest needs room beside a change of clef, and more when it is alone in the bar.
    if (made[i + 1] && m.bar.notes.at(-1).rest && shownClef(made[i + 1].bar.notes[0]) !== m.clefOut) m.need += m.notes.length > 1 ? 20 : 34;
    // Text under every note needs more room, and so does a bar that ends with a change of clef.
    if (m.bar.notes.some(n => !n.rest && label(n))) m.need = Math.max(m.need, m.bar.notes.length * 29 + (made[i + 1] && shownClef(made[i + 1].bar.notes[0]) !== m.clefOut ? 58 : 30));
    if (m.bar.again) m.need += 12;
    const r = rows[rows.length - 1];
    if (!r || r.used + m.need > W - 2) { const head = headOf(m.start, i === 0, m.bar.sig, m.bar.time); rows.push({ used: head + m.need, head, bars: [m] }); }
    else { r.used += m.need; r.bars.push(m); }
  });
  // Don't leave a single short bar alone on the last line.
  const end = rows[rows.length - 1], prev = rows[rows.length - 2];
  if (prev && end.bars.length === 1 && prev.bars.length > 2) {
    end.bars.unshift(prev.bars.pop()); end.head = headOf(end.bars[0].start, false, end.bars[0].bar.sig, end.bars[0].bar.time);
    prev.used -= end.bars[0].need; end.used = end.head + end.bars.reduce((t, m) => t + m.need, 0);
  }
  const { svg, c } = newPicture(box, W, 100);
  const back = svgEl('g', {}, svg);
  let y = 0;
  const all = [];
  rows.forEach((row, ri) => {
    const played = row.bars.flatMap(m => m.notes).filter(v => !v.data.rest);
    const hi = Math.max(0, ...played.map(v => height(v.data, shownClef(v.data)))), lo = Math.min(-8, ...played.map(v => height(v.data, shownClef(v.data))));
    const lift = row.bars.some(m => m.bar.ending || m.bar.heading || m.bar.sign || m.bar.segno) ? 22 : 0, top = y + 40 + hi * 5 + lift + (extra?.[ri] || 0), floor = top + 40;         // top and bottom staff lines
    const spare = W - 2 - row.used, room = row.bars.reduce((t, m) => t + m.need, 0), lastRow = ri === rows.length - 1;
    const grow = lastRow && spare > room * .5 ? 1.25 : 1 + spare / room;
    let x = 1;
    row.bars.forEach((m, i) => {
      const width = (i ? 0 : row.head) + m.need * grow, st = new VF.Stave(x, 0, width, { spaceAboveStaffLn: 0 });
      st.setY(top - (st.getYForLine(0) - st.getY()));
      if (m.oldSig !== null && i) st.addKeySignature(key(m.bar.sig), key(m.oldSig));
      if (!i) { st.addClef(m.start).addKeySignature(key(m.bar.sig), m.oldSig !== null ? key(m.oldSig) : undefined); if (!ri) st.addTimeSignature(time); }
      if (m.bar.time) st.addTimeSignature(m.bar.time);
      const idx = bars.indexOf(m.bar), after = made[idx + 1];
      if (after && after.start !== m.clefOut) st.addEndClef(after.start, 'small');
      if (!after || m.bar.fine) st.setEndBarType(VF.Barline.type.END);
      if (m.bar.repeat) st.setBegBarType(VF.Barline.type.REPEAT_BEGIN);
      if (m.bar.again) st.setEndBarType(VF.Barline.type.REPEAT_END);
      else if (after?.bar.sig !== undefined && after.bar.sig !== m.bar.sig) st.setEndBarType(VF.Barline.type.DOUBLE);
      st.setContext(c).draw();
      m.fmt.format([m.voice], Math.max(m.width * .8, st.getNoteEndX() - st.getNoteStartX() - 14));
      m.voice.draw(c, st);
      for (const b of m.beams) b.setContext(c).draw();
      for (const t of m.tups) if (t.show) t.setContext(c).draw();
      // The bar number goes above a high note that would run into it.
      const near = m.notes.filter(v => !v.data.rest && v.getAbsoluteX() < x + 24), clear = Math.min(...near.map(v => Math.min(v.getStemExtents().topY, v.getYs()[0] - 8)));
      const numY = top - 8 - (i ? 0 : 6);
      svgEl('text', { class: 'num', x: i ? x + 2 : 2, y: i && clear < numY + 4 ? Math.min(numY, clear - 3) : numY }, back).textContent = idx + (view.piece.count ?? 1);
      barBoxes[idx] = { x, w: width, row: ri };
      if (m.bar.ending) {
        // A bracket over the bars of an ending, closed at the end of all but the last.
        const from = bars[idx - 1]?.ending !== m.bar.ending, to = bars[idx + 1]?.ending !== m.bar.ending, a = i ? x + 3 : x + row.head - 14, z = x + width - 3, h = top - 38 - hi * 5;
        svgEl('path', { class: 'ending', d: `M${a} ${from ? h + 11 : h}V${h}H${to ? z : z + 6}${to && m.bar.again ? 'v11' : ''}` }, svg);
        if (from) svgEl('text', { class: 'text', x: a + 5, y: h + 13 }, svg).textContent = m.bar.ending + '.';
      }
      // SOLO over a pickup ends near its note, clear of the next bar's number.
      const title = m.bar.title, first = title && m.notes.find(v => v.data.at > title.at - 1e-6 && !v.data.grace);
      if (title) svgEl('text', { class: 'text', x: first !== m.notes[0] ? first.getAbsoluteX() - (title.words === 'SOLO' ? 26 : 4) : i ? first.getAbsoluteX() - 4 : x + row.head, y: top - 14 - hi * 5 - (m.bar.heading ? 22 : m.tups[0]?.show ? 16 : 0) }, svg).textContent = title.words;
      if (m.bar.segno) svgEl('text', { class: 'segno', x: x + (i ? 4 : row.head - 22), y: top - 20 - hi * 5 }, svg).textContent = '\uE047';
      if (m.bar.sign) svgEl('text', { class: 'text', x: x + width - 4, y: top - 24 - hi * 5, 'text-anchor': 'end' }, svg).textContent = m.bar.sign;
      for (const v of m.notes) if (v.data.breath) svgEl('text', { class: 'segno', x: v.getAbsoluteX() + 15, y: top - 4 }, svg).textContent = '\uE4CE';
      for (const v of m.notes) if (v.data.caesura) svgEl('text', { class: 'segno', x: v.getAbsoluteX() + 16, y: top + 1 }, svg).textContent = '\uE4D1';
      for (const v of m.notes) {
        const el = v.getSVGElement?.(), X = v.getAbsoluteX();
        all.push(v); drawn.push({ el, x: X, row: ri, n: v.data });
      }
      x += width;
    });
    y = floor + 34 + Math.max(0, -8 - lo) * 5;
    if (marked) {
      const some = drawn.filter(d => d.row === ri && d.n.marks?.length);
      if (some.length) y += 14;
      // Lower where a stem or a beam comes down to them.
      for (const d of some) {
        const right = d.x + 8 + 7 * d.n.marks.map(m => m.text).join(' ').length;
        all.forEach((v, i) => {
          if (drawn[i].row === ri && !v.data.rest && !v.data.grace && v.getStemDirection() < 0 && drawn[i].x > d.x - 4 && drawn[i].x < right) y = Math.max(y, v.getStemExtents().topY + 28, v.getStemExtents().baseY + 28);
        });
      }
      for (const d of some) svgEl('text', { class: 'text', x: d.x - 2, y: y - 14 }, svg).innerHTML = d.n.marks.map(m => m.loud ? `<tspan class="loud">${m.text}</tspan>` : m.text).join(' ');
    }
    const labels = drawn.filter(d => d.row === ri && !d.n.rest && label(d.n));
    if (labels.length) y += 18;
    for (const d of labels) (d.label = svgEl('text', { class: 'label', x: d.x + 6, y: y - 10 }, svg)).textContent = label(d.n);
    rowBoxes.push({ gap: extra?.[ri] || 0, top: top - 34 - hi * 5 - lift, bottom: y - 4, staff: top });
  });
  const right = ri => { const b = barBoxes.filter(q => q.row === ri).pop(); return b.x + b.w - 3; };
  // The upper quarter-note stem of the accented notes in study 25.
  all.forEach((v, i) => {
    if (!v.data.stem) return;
    const x = drawn[i].x + 11, yy = v.getYs()[0];
    svgEl('path', { class: 'stem', d: `M${x} ${yy - 1}V${yy - 30}M${x - 9} ${yy - 41}l10 3.5l-10 3.5` }, svg);
  });
  // Ties hug the noteheads.
  all.forEach((v, i) => {
    const z = all[i + 1]; if (!v.data.tie || !z) return;
    const same = drawn[i].row === drawn[i + 1].row, d = v.getStemDirection() > 0 ? 1 : -1, arc = (x1, x2, yy) => {
      const k = Math.min(12, (x2 - x1) / 4), h = d * Math.min(9, 5 + (x2 - x1) / 20);
      svgEl('path', { class: 'slur', d: `M${x1} ${yy}C${x1 + k} ${yy + h} ${x2 - k} ${yy + h} ${x2} ${yy}C${x2 - k} ${yy + h + 2 * d} ${x1 + k} ${yy + h + 2 * d} ${x1} ${yy}Z` }, svg);
    };
    const y1 = v.getYs()[0] + d * 7, y2 = z.getYs()[0] + d * 7;
    if (same) arc(drawn[i].x + 9, drawn[i + 1].x + 3, y1);
    else { arc(drawn[i].x + 9, right(drawn[i].row), y1); arc(drawn[i + 1].x - 20, drawn[i + 1].x + 3, y2); }
  });
  // Slurs, split where a line ends.
  for (let i = 0, open = -1; i < all.length; i++) {
    const n = all[i].data;
    if (n.close && open >= 0) {
      const a = drawn[open].row, z = drawn[i].row, down = all.slice(open, i + 1).every(v => v.data.rest || v.getStemDirection() > 0);
      for (let ri = a; ri <= z; ri++) {
        const part = all.filter((v, j) => j >= open && j <= i && drawn[j].row === ri);
        slurTop = Infinity;
        slur(svg, part, down ? -1 : 1, ri > a && part[0].getAbsoluteX() - 22, ri < z && right(ri));
        const over = ri ? rowBoxes[ri - 1].bottom + 2 - slurTop : 2 - slurTop;
        if (over > 0) more[ri] = Math.max(more[ri] || 0, Math.min(90, over));
      }
      open = -1;
    }
    if (n.open) open = i;
  }
  if (more.length && !extra) { render(more); return; }
  svg.setAttribute('viewBox', `0 0 ${W} ${y}`); svg.setAttribute('width', W); svg.setAttribute('height', y);
  glow = svgEl('rect', { class: 'glow', id: 'glow', width: 24, rx: 6, style: 'display:none' }, back);
  here = svgEl('path', { class: 'start', id: 'here', style: 'display:none' }, back);
  back.querySelectorAll('.num').forEach(e => back.append(e));
  veil = svgEl('g', { class: 'veil' }, svg);
  shade(); light(lit);
}
// Fade the bars outside the chosen range and mark where playing starts.
function shade() {
  if (!veil) return;
  const { piece: { bars, notes }, first, last, from } = view, d = drawn[from];
  veil.textContent = '';
  barBoxes.forEach((b, i) => {
    if (i >= first && i <= last) return;
    const r = rowBoxes[b.row], left = barBoxes[i - 1]?.row === b.row ? b.x + 1 : 0;
    svgEl('rect', { x: left, y: r.top - 14 - r.gap, width: b.x + b.w - left + (barBoxes[i + 1]?.row === b.row ? 1 : 2), height: r.bottom - r.top + 18 + r.gap }, veil);
  });
  here.style.display = d && notes[from] !== bars[first].notes[0] ? '' : 'none';
  if (d) { const y = rowBoxes[d.row].top + 2; here.setAttribute('d', `M${d.x} ${y}h12l-6 9z`); }
}
// Highlight a note, or none for -1.
function light(i) {
  const old = drawn[lit], d = drawn[i], b = d && rowBoxes[d.row];
  old?.label?.classList.remove('on'); d?.label?.classList.add('on');
  lit = i;
  moveHighlight(old?.el, d?.el, glow, d && { x: d.x - 6, y: b.top + 8, height: b.bottom - b.top - 16 });
}
// Keep the line being played in view, clear of the control panel.
let followed = -1;
function follow(i, force) {
  const d = drawn[i], svg = box.querySelector('svg');
  if (!d || !svg || (d.row === followed && !force)) return;
  followed = d.row;
  const pic = svg.getBoundingClientRect(), k = pic.height / svg.viewBox.baseVal.height, b = rowBoxes[d.row], nextB = rowBoxes[d.row + 1] || b;
  const top = pic.top + b.top * k, bottom = pic.top + nextB.bottom * k, floor = document.querySelector('.panel').getBoundingClientRect().top;
  if (top >= 8 && bottom <= floor) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: Math.max(0, scrollY + top - 24), behavior: calm ? 'auto' : 'smooth' });
}
// The note nearest to a click, or -1.
function noteAt(e) {
  const svg = box.querySelector('svg'); if (!svg) return -1;
  const b = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / b.width, x = (e.clientX - b.left) * k - 6, y = (e.clientY - b.top) * k;
  const row = rowBoxes.findIndex(r => y < r.bottom);
  let best = -1;
  drawn.forEach((d, i) => { if (d.row === row && !d.n.grace && (best < 0 || Math.abs(d.x - x) < Math.abs(drawn[best].x - x))) best = i; });
  return best;
}
return { render: () => render(), shade, light, follow, noteAt, startFollowing() { followed = -1; } };
}
