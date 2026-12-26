{
const $ = id => document.getElementById(id);

// ---- Music ----
// studies.js holds each study as text: bars separated by "|", notes such as F#3/16.
//   /16 is the note value, "." after it a dot, r a rest. Then come any of these marks:
//   ( ) slur starts, ends    [ ] beam starts, ends    ' staccato    ^ accent    t trill
//   f fermata    g grace note    ~ triplet    n courtesy accidental
//   _ tied to the next note    q an accented note that also has a quarter-note stem
//   The words bass and tenor change the clef, key-1 or key0 the key signature.
const LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
const SIGNATURES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']; // 7 flats to 7 sharps
const SIGNS = { '-2': 'bb', '-1': 'b', 0: 'n', 1: '#', 2: '##' };
const pretty = k => k.replace('b', '♭').replace('#', '♯');
const alterIn = (sig, letter) => sig > 0 ? +'FCGDAEB'.slice(0, sig).includes(letter) : -'BEADGCF'.slice(0, -sig).includes(letter);

function parse(study) {
  let clef = 'bass', at = 0, slurred = false, tied = false, sig = study.sig;
  const bars = study.music.trim().split('|').map((text, bar) => {
    const notes = [], start = at;
    for (const word of text.trim().split(/\s+/)) {
      if (word === 'bass' || word === 'tenor') { clef = word; continue; }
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
    return { notes, start, len: at - start, sig };
  });
  return { bars, notes: bars.flatMap(b => b.notes) };
}
const parsed = {};
const get = i => parsed[i] ??= parse(STUDIES[i]);
const compound = i => STUDIES[i].time === '6/8';
// Quarter notes in a full bar; a last bar can be shorter.
const barLen = i => { const [n, d] = STUDIES[i].time.split('/'); return n * 4 / d; };
const beatLen = i => compound(i) ? 1.5 : 1; // in quarter notes

// ---- Settings, remembered in this browser ----
const FIELDS = ['bpm', 'a4', 'tone', 'vol', 'click', 'clef', 'acc', 'count', 'slurs', 'loop'];
const GOOD = { bpm: 60, a4: 440 };  // a half-typed number keeps the last valid value in use
let study = 0, first = 0, last = 0, from = 0; // study, chosen bars, and the note to start on
$('study').innerHTML = STUDIES.map((s, i) => `<option value="${i}">${i + 1}. ${s.key}</option>`).join('');
let saved = {};
try { saved = JSON.parse(localStorage.getItem('milde-studies') || '{}') || {}; } catch {}
for (const f of FIELDS) if (f in saved) $(f).type === 'checkbox' ? $(f).checked = saved[f] : $(f).value = saved[f];
function save() {
  const s = { study, first, last };
  for (const f of FIELDS) s[f] = $(f).type === 'checkbox' ? $(f).checked : $(f).value;
  try { localStorage.setItem('milde-studies', JSON.stringify(s)); } catch {}
}
function num(f) {
  const el = $(f), v = parseFloat(el.value);
  if (v >= +el.min && v <= +el.max) GOOD[f] = v;
  return GOOD[f];
}

// ---- Notation ----
const VF = window.VexFlow, NS = 'http://www.w3.org/2000/svg';
let drawn = [];                       // for each note: { el, x, row }
let rowBoxes = [], barBoxes = [], veil;
const SPACE = 10;                     // distance between staff lines
const shownClef = n => $('clef').value === 'bass' ? 'bass' : n.clef;
const height = (n, clef) => LETTERS.indexOf(n.letter) + 7 * n.octave - (clef === 'bass' ? 26 : 30); // staff steps above the top line
function svgEl(name, attrs, parent) {
  const el = document.createElementNS(NS, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent?.append(el);
  return el;
}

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

function makeBar(bar, sig, clefAt) {
  let clef = clefAt;
  const marks = signs(bar, sig, $('acc').checked), notes = [], tickables = [], groups = [], tuplets = [];
  let beam = null, trip = null;
  bar.notes.forEach((n, i) => {
    const c = shownClef(n);
    if (c !== clef) { clef = c; if (i) tickables.push(new VF.ClefNote(c, 'small')); }
    const opts = { clef, keys: [n.rest ? (clef === 'bass' ? 'd/3' : 'a/3') : n.letter.toLowerCase() + '/' + n.octave],
      duration: { 1: 'w', 2: 'h', 4: 'q' }[n.value] || String(n.value) };
    if (n.rest) opts.duration += 'r'; else opts.autoStem = true;
    if (n.dot) opts.dots = 1;
    const v = n.grace ? new VF.GraceNote({ ...opts, autoStem: false, stemDirection: 1, duration: '16' }) : new VF.StaveNote(opts);
    if (n.dot) VF.Dot.buildAndAttach([v], { all: true });
    if (marks[i]) v.addModifier(new VF.Accidental(marks[i]), 0);
    v.data = n; notes.push(v);
    // The grace notes all end a trill, so they stand as small notes of their own.
    tickables.push(v);
    if (n.beam === 1) beam = [];
    beam?.push(v);
    if (n.beam === 2 && beam) { groups.push(beam); beam = null; }
    if (n.triplet) {
      (trip ??= []).push(v);
      const sum = trip.reduce((s, x) => s + x.data.len, 0);
      if (Math.abs(sum - Math.round(sum)) < 1e-6) { tuplets.push(trip); trip = null; }
    }
  });
  const beams = groups.filter(g => g.length > 1).map(g => {
    // Beam in the direction that suits the note farthest from the middle line.
    const mid = n => height(n.data, shownClef(n.data)) + 4, far = g.reduce((a, b) => Math.abs(mid(b)) > Math.abs(mid(a)) ? b : a);
    for (const n of g) if (!n.data.rest) n.setStemDirection(g[0].data.grace || mid(far) < 0 ? 1 : -1);
    return new VF.Beam(g);
  });
  for (const v of notes) {
    const n = v.data, below = v.getStemDirection?.() > 0;
    if (n.stac || n.accent) {
      if (n.stac) v.addModifier(new VF.Articulation('a.').setPosition(below ? 4 : 3), 0);
      if (n.accent && !n.stem) v.addModifier(new VF.Articulation('a>').setPosition(3), 0);
    }
    if (n.trill) v.addModifier(new VF.Ornament('tr'), 0);
    if (n.hold) v.addModifier(new VF.Articulation('a@a').setPosition(3), 0);
  }
  // Only the first triplets carry a 3, and those with a quarter note in them.
  const tups = tuplets.map(t => {
    const u = new VF.Tuplet(t, { numNotes: 3, notesOccupied: 2, bracketed: !t.every(n => n.data.value === 8 && t.length === 3) });
    u.show = t.length < 3 || t[0].data.at < 2;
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
  const [a, ya] = tips[0], [z, yz] = tips[tips.length - 1], cx = Math.min(44, (z - a) / 3.5);
  const curve = (p, q, u, v, t) => p * (1 - t) ** 3 + 3 * q * t * (1 - t) ** 2 + 3 * u * t * t * (1 - t) + v * t ** 3;
  let h = Math.min(16, 7 + (z - a) / 20);
  for (; h < 130; h += 2) {
    let t = 0;
    if (tips.every(([x, y]) => {
      while (t < 1 && curve(a, a + cx, z - cx, z, t) < x) t += .01;
      return curve(ya, ya - h, yz - h, yz, t) <= y + 1.5;
    })) break;
  }
  const Y = y => (dir * y).toFixed(1);
  if (dir > 0) slurTop = Math.min(slurTop, Math.min(ya, yz) - h * .75 - 3);
  svgEl('path', { class: 'slur', d: `M${a} ${Y(ya)}C${a + cx} ${Y(ya - h)} ${z - cx} ${Y(yz - h)} ${z} ${Y(yz)}C${z - cx} ${Y(yz - h - 2.6)} ${a + cx} ${Y(ya - h - 2.6)} ${a} ${Y(ya)}Z` }, svg);
}

// Lines are set a second time, farther apart, where a tall slur would reach the line above.
function render(extra) {
  const more = [];
  const box = $('music'), w = box.clientWidth;
  box.textContent = ''; drawn = []; rowBoxes = []; barBoxes = [];
  if (!VF || !w) return;
  const s = STUDIES[study], { bars, notes } = get(study), explicit = $('acc').checked, key = sig => SIGNATURES[explicit ? 7 : sig + 7];
  const W = w < 700 ? Math.max(420, w * 1.25) : Math.max(900, w / 1.12);
  let clef = shownClef(notes[0]);
  const made = bars.map(b => { const m = makeBar(b, b.sig, clef); clef = m.clefOut; return m; });
  const headOf = (c, time, sig) => {
    const st = new VF.Stave(0, 0, 100).addClef(c).addKeySignature(key(sig));
    if (time) st.addTimeSignature(s.time);
    return st.getNoteStartX();
  };
  // Fill each row with as many bars as sit comfortably, then stretch them to its width.
  const rows = [];
  made.forEach((m, i) => {
    m.start = shownClef(m.bar.notes[0]); m.need = m.width * 1.12 + 26;
    // Room for a new key signature, which cancels the old one.
    m.oldSig = i && !explicit && bars[i - 1].sig !== m.bar.sig ? bars[i - 1].sig : null;
    if (m.oldSig !== null) m.need += 24;
    const r = rows[rows.length - 1];
    if (!r || r.used + m.need > W - 2) { const head = headOf(m.start, i === 0, m.bar.sig); rows.push({ used: head + m.need, head, bars: [m] }); }
    else { r.used += m.need; r.bars.push(m); }
  });
  // Don't leave a single short bar alone on the last line.
  const end = rows[rows.length - 1], prev = rows[rows.length - 2];
  if (prev && end.bars.length === 1 && prev.bars.length > 2) {
    end.bars.unshift(prev.bars.pop()); end.head = headOf(end.bars[0].start, false, end.bars[0].bar.sig);
    prev.used -= end.bars[0].need; end.used = end.head + end.bars.reduce((t, m) => t + m.need, 0);
  }
  const r = new VF.Renderer(box, VF.Renderer.Backends.SVG);
  r.resize(W, 100);
  const svg = box.querySelector('svg'), c = r.getContext();
  svg.style.width = '100%'; svg.style.height = 'auto';
  c.setFillStyle('currentColor'); c.setStrokeStyle('currentColor');
  const back = svgEl('g', {}, svg);
  let y = 0;
  const all = [];
  rows.forEach((row, ri) => {
    const played = row.bars.flatMap(m => m.notes).filter(v => !v.data.rest);
    const hi = Math.max(0, ...played.map(v => height(v.data, shownClef(v.data)))), lo = Math.min(-8, ...played.map(v => height(v.data, shownClef(v.data))));
    const top = y + 40 + hi * 5 + (extra?.[ri] || 0), floor = top + 40;         // top and bottom staff lines
    const spare = W - 2 - row.used, room = row.bars.reduce((t, m) => t + m.need, 0), lastRow = ri === rows.length - 1;
    const grow = lastRow && spare > room * .5 ? 1.25 : 1 + spare / room;
    let x = 1;
    row.bars.forEach((m, i) => {
      const width = (i ? 0 : row.head) + m.need * grow, st = new VF.Stave(x, 0, width, { spaceAboveStaffLn: 0 });
      st.setY(top - (st.getYForLine(0) - st.getY()));
      if (m.oldSig !== null && i) st.addKeySignature(key(m.bar.sig), key(m.oldSig));
      if (!i) { st.addClef(m.start).addKeySignature(key(m.bar.sig), m.oldSig !== null ? key(m.oldSig) : undefined); if (!ri) st.addTimeSignature(s.time); }
      const idx = bars.indexOf(m.bar), after = made[idx + 1];
      if (after && after.start !== m.clefOut) st.addEndClef(after.start, 'small');
      if (!after) st.setEndBarType(VF.Barline.type.END);
      st.setContext(c).draw();
      m.fmt.format([m.voice], Math.max(m.width * .8, st.getNoteEndX() - st.getNoteStartX() - 14));
      m.voice.draw(c, st);
      for (const b of m.beams) b.setContext(c).draw();
      for (const t of m.tups) if (t.show) t.setContext(c).draw();
      if (i || !ri || true) svgEl('text', { class: 'num', x: i ? x + 2 : 2, y: top - 8 - (i ? 0 : 6) }, back).textContent = idx + 1;
      barBoxes[idx] = { x, w: width, row: ri };
      for (const v of m.notes) {
        const el = v.getSVGElement?.(), X = v.getAbsoluteX();
        all.push(v); drawn.push({ el, x: X, row: ri, n: v.data });
      }
      x += width;
    });
    y = floor + 34 + Math.max(0, -8 - lo) * 5;
    rowBoxes.push({ gap: extra?.[ri] || 0, top: top - 34 - hi * 5, bottom: y - 4, staff: top });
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
  svgEl('rect', { class: 'glow', id: 'glow', width: 24, rx: 6, style: 'display:none' }, back);
  svgEl('path', { class: 'start', id: 'here', style: 'display:none' }, back);
  back.querySelectorAll('.num').forEach(e => back.append(e));
  veil = svgEl('g', { class: 'veil' }, svg);
  shade(); light(lit);
}
// Fade the bars outside the chosen range and mark where playing starts.
function shade() {
  const { notes } = get(study);
  if (!veil) return;
  veil.textContent = '';
  barBoxes.forEach((b, i) => {
    if (i >= first && i <= last) return;
    const r = rowBoxes[b.row], left = barBoxes[i - 1]?.row === b.row ? b.x + 1 : 0;
    svgEl('rect', { x: left, y: r.top - 14 - r.gap, width: b.x + b.w - left + (barBoxes[i + 1]?.row === b.row ? 1 : 2), height: r.bottom - r.top + 18 + r.gap }, veil);
  });
  const here = $('here'), d = drawn[from];
  if (!here) return;
  here.style.display = d && notes[from] !== get(study).bars[first].notes[0] ? '' : 'none';
  if (d) { const y = rowBoxes[d.row].top + 2; here.setAttribute('d', `M${d.x} ${y}h12l-6 9z`); }
}
let lit = -1;
function light(i) {
  drawn[lit]?.el?.classList.remove('on');
  lit = i;
  const d = drawn[i], g = $('glow');
  if (g) g.style.display = d ? '' : 'none';
  if (!d) return;
  d.el?.classList.add('on');
  const b = rowBoxes[d.row];
  g?.setAttribute('x', d.x - 6); g?.setAttribute('y', b.top + 8); g?.setAttribute('height', b.bottom - b.top - 16);
}
// Keep the line being played in view, clear of the control panel.
let followed = -1;
function follow(i, force) {
  const d = drawn[i], svg = $('music').querySelector('svg');
  if (!d || !svg || (d.row === followed && !force)) return;
  followed = d.row;
  const box = svg.getBoundingClientRect(), k = box.height / svg.viewBox.baseVal.height, b = rowBoxes[d.row], nextB = rowBoxes[d.row + 1] || b;
  const top = box.top + b.top * k, bottom = box.top + nextB.bottom * k, floor = document.querySelector('.panel').getBoundingClientRect().top;
  if (top >= 8 && bottom <= floor) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top: Math.max(0, scrollY + top - 24), behavior: calm ? 'auto' : 'smooth' });
}

// ---- Sound ----
// Slurred notes crossfade into each other inside the sample's steady tone, with no fresh
// attack. Tongued notes leave a short gap; staccato notes stop halfway.
const FIRST_SAMPLE = 22, LAST_SAMPLE = 89, XF = .04, HEAD = .08;
const files = {}, buffers = {}, live = new Set();
let ctx, bus, clickBus, voice = null;
const rate = () => num('a4') / 440;
const curve = up => Float32Array.from({ length: 33 }, (_, i) => Math.sin((up ? i : 32 - i) / 32 * Math.PI / 2));
const IN = curve(true), OUT = curve(false);
async function load() {
  let done = 0;
  const total = LAST_SAMPLE - FIRST_SAMPLE + 1;
  await Promise.all(Array.from({ length: total }, async (_, i) => {
    const r = await fetch(`../straight/${FIRST_SAMPLE + i}.mp3`);
    if (!r.ok) throw new Error('sample ' + (FIRST_SAMPLE + i));
    files[FIRST_SAMPLE + i] = await r.arrayBuffer();
    $('play').textContent = `Loading ${Math.round(++done / total * 100)}%`;
  }));
}
async function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    bus = ctx.createGain(); clickBus = ctx.createGain();
    bus.connect(ctx.destination); clickBus.connect(ctx.destination);
    levels();
  }
  const resumed = ctx.resume();
  await Promise.all(Object.keys(files).map(async m => { buffers[m] ??= looped(await ctx.decodeAudioData(files[m].slice(0)), +m); }));
  await resumed;
}
// Find a loop of whole vibrations inside the steady tone and blend its seam, so that a
// note can last as long as it needs to.
function looped(buffer, midi) {
  const sr = buffer.sampleRate, x = buffer.getChannelData(0), period = sr / (440 * 2 ** ((midi - 69) / 12));
  const start = Math.round(.25 * sr), room = buffer.length - .12 * sr - start;
  let best = { off: 1 };
  for (let n = Math.floor(room / period); n * period > room * .7; n--) {
    const off = Math.abs(n * period - Math.round(n * period));
    if (off < best.off) best = { off, len: Math.round(n * period) };
  }
  const to = start + best.len, blend = Math.round(.12 * sr);
  for (let i = 0; i < blend; i++) {
    const w = i / blend;
    x[to - blend + i] = (1 - w) * x[to - blend + i] + w * x[start - blend + i];
  }
  return { buffer, from: start / sr, to: to / sr };
}
function levels() {
  if (!ctx) return;
  bus.gain.setTargetAtTime(($('vol').value / 100) ** 2 * 3, ctx.currentTime, .02);
  clickBus.gain.setTargetAtTime(($('click').value / 100) ** 2, ctx.currentTime, .02);
}
// Sound one note from t to its end. A joined note takes over from the one before it;
// a note that is followed by a joined one is left sounding for that one to take over.
function sound(midi, t, end, joined, held, loud = 1) {
  const src = ctx.createBufferSource(), gain = ctx.createGain(), b = buffers[midi];
  joined = joined && voice;
  const rise = joined ? Math.min(XF, (end - t) / 2) : .02, at = Math.max(ctx.currentTime, joined ? t - rise / 2 : t);
  src.buffer = b.buffer; src.loop = true; src.loopStart = b.from; src.loopEnd = b.to; src.playbackRate.value = rate();
  const level = gain.gain; level.value = 0;
  level.setValueCurveAtTime(IN.map(v => v * loud), at, rise);
  src.connect(gain).connect(bus); src.start(at, HEAD);
  if (joined) fade(voice, at, rise);
  const v = { src, gain, midi, loud };
  live.add(v); src.onended = () => live.delete(v);
  voice = held ? v : null;
  if (!held) fade(v, Math.max(at + rise + .005, end - .035), .03);
}
function fade(v, t, len) {
  v.gain.gain.setValueCurveAtTime(v.loud === 1 ? OUT : OUT.map(x => x * v.loud), t, len); v.src.stop(t + len + .01);
}
const heard = m => ({ below: m - 12, above: m + 12 }[$('tone').value] || m);
let drone = null;
// The keynote in the octave from low B-flat, held under the whole study.
function holdRoot(t) {
  const pc = STUDIES[study].tonic, midi = 34 + ((pc - 34) % 12 + 12) % 12;
  sound(midi, t, t + 1, false, true); drone = voice; voice = null;
}
function tick(t, strong) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = strong ? 1760 : 1175;
  g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
  o.connect(g).connect(clickBus); o.start(t); o.stop(t + .06);
}
// The next note up in the key, for trills.
function upper(n) {
  const i = LETTERS.indexOf(n.letter) + 1, l = LETTERS[i % 7];
  return 12 * (n.octave + 1 + Math.floor(i / 7)) + NATURAL[i % 7] + alterIn(get(study).bars[n.bar].sig, l);
}
let tieTo = -1;
function playNote(i, t, sec) {
  const { notes } = get(study), n = notes[i];
  if (n.rest || $('tone').value === 'root') return;
  if (n.tied && i === tieTo) return;       // still sounding from the note before
  // A tied note lasts through the notes it is tied to, as far as the chosen bars go.
  let tail = i;
  const perQuarter = sec / n.len;
  while (notes[tail].tie && notes[tail + 1] && notes[tail + 1].bar <= last) sec += notes[++tail].len * perQuarter;
  tieTo = tail > i ? tail : -1;
  // Grace notes after this one borrow the end of it.
  const graces = [];
  for (let j = tail + 1; notes[j]?.grace; j++) graces.push(notes[j]);
  const next = notes[tail + 1 + graces.length], smooth = $('slurs').checked;
  const lastNote = !next || (next.bar > last && !($('loop').checked && smooth));
  const held = !lastNote && !next.rest && (smooth || next.joined);
  const small = Math.min(.09, sec / (graces.length * 2 || 1)), stop = t + sec, body = stop - graces.length * small;
  const joined = smooth || n.joined, loud = n.accent ? 1.25 : 1;
  if (n.trill && body - t > .2) {
    const count = Math.max(3, Math.round((body - t) / .085) | 1), step = (body - t) / count;
    for (let k = 0; k < count; k++) sound(heard(k % 2 ? upper(n) : n.midi), t + k * step, t + (k + 1) * step, k ? true : joined, k < count - 1 || held || graces.length > 0);
  } else {
    const end = n.stac && !smooth ? t + Math.max(.07, (body - t) * .5) : body;
    sound(heard(n.midi), t, end, joined, held || graces.length > 0, loud);
  }
  graces.forEach((g, k) => sound(heard(g.midi), body + k * small, body + (k + 1) * small, true, k < graces.length - 1 || held));
}

// ---- Transport ----
// The timeline runs in quarter notes. `pos` is the place reached and nextT its clock time.
let playing = false, starting = false, timer, pos, nextT, at, nextBeat, counting, queue = [];
const beatSec = () => 60 / num('bpm') / beatLen(study); // seconds for a quarter note
const EPS = 1e-6;
function schedule() {
  // Background tabs only run timers about once a second, so look further ahead there.
  const ahead = document.hidden ? 1.6 : .16, { notes, bars } = get(study), beat = beatLen(study);
  if (nextT < ctx.currentTime - .1) nextT = ctx.currentTime + .1; // the machine slept
  while (playing && nextT < ctx.currentTime + ahead) {
    const q = beatSec();
    if (counting > 0) {
      const per = Math.round(barLen(study) / beat);
      tick(nextT, counting === per); queue.push({ t: nextT, count: per - counting + 1 });
      counting--; nextT += beat * q;
      continue;
    }
    const stop = bars[last].start + bars[last].len;
    if (pos >= stop - EPS) {
      if ($('loop').checked) { seek(bars[first].notes[0]); continue; }
      queue.push({ t: nextT, end: true }); return;
    }
    if (!drone && $('tone').value === 'root') holdRoot(nextT);
    else if (drone && $('tone').value !== 'root') { fade(drone, nextT, .05); drone = null; }
    if (nextBeat <= pos + EPS) {
      const bar = bars.findIndex(b => pos >= b.start - EPS && pos < b.start + b.len - EPS);
      tick(nextT, Math.abs(pos - bars[bar].start) < EPS); nextBeat += beat;
    }
    if (at < notes.length && notes[at].at <= pos + EPS) {
      playNote(at, nextT, notes[at].len * q); queue.push({ t: nextT, i: at });
      do at++; while (notes[at]?.grace);
    }
    const to = Math.min(stop, nextBeat, notes[at]?.at ?? Infinity);
    nextT += (to - pos) * q; pos = to;
  }
}
function seek(n) {
  const { notes, bars } = get(study), beat = beatLen(study), b = bars[n.bar];
  at = notes.indexOf(n); pos = n.at; tieTo = -1;
  nextBeat = b.start + Math.ceil((pos - b.start) / beat - EPS) * beat;
}
function frame() {
  if (!playing) return;
  const now = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
  let e;
  while (queue.length && queue[0].t <= now) e = queue.shift();
  if (e?.end) { stop(); return; }
  if (e?.count) $('play').textContent = `Stop (${e.count})`;
  else if (e) { $('play').textContent = 'Stop'; light(e.i); follow(e.i); }
  requestAnimationFrame(frame);
}
async function start() {
  if (playing || starting || $('play').disabled) return;
  starting = true;
  try { await audio(); } catch { $('msg').textContent = 'The sound could not start. Reload the page and try again.'; starting = false; return; }
  starting = false; $('msg').textContent = '';
  playing = true; begin($('count').checked);
  $('play').textContent = 'Stop';
  timer = setInterval(schedule, 25); requestAnimationFrame(frame);
}
function begin(count) {
  const { bars, notes } = get(study);
  queue = []; nextT = ctx.currentTime + .12; followed = -1;
  counting = count ? Math.round(barLen(study) / beatLen(study)) : 0;
  seek(notes[from]); follow(from); schedule();
}
function silence() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const v of live) {
    v.gain.gain.cancelScheduledValues(0);
    v.gain.gain.setTargetAtTime(0, t, .02);
    try { v.src.stop(t + .12); } catch {}
  }
  voice = drone = null;
}
function stop() {
  playing = false; clearInterval(timer); silence(); light(-1);
  $('play').textContent = 'Start';
}
// After a change of place, carry on from there if playing.
function moved() {
  shade();
  if (playing) { silence(); light(-1); begin(false); }
  save();
}

// ---- Controls ----
function open(i, a, b) {
  if (playing) stop();
  study = i; const { bars, notes } = get(i), s = STUDIES[i];
  first = Math.min(Math.max(0, a ?? 0), bars.length - 1); last = Math.min(Math.max(first, b ?? bars.length - 1), bars.length - 1);
  from = notes.indexOf(bars[first].notes[0]); lit = -1;
  $('name').textContent = `Study ${i + 1}, ${s.key}`;
  $('about').textContent = `${bars.length} bars in ${s.time}`;
  $('bpmlab').textContent = compound(i) ? 'Dotted quarters a minute' : 'Quarter notes a minute';
  $('study').value = i; $('prev').disabled = !i; $('next').disabled = i === STUDIES.length - 1;
  for (const f of ['from', 'to']) $(f).max = bars.length;
  $('from').value = first + 1; $('to').value = last + 1;
  $('music').setAttribute('aria-label', `Study ${i + 1} in ${s.key}, ${bars.length} bars, shown as sheet music`);
  render(); save();
}
$('study').addEventListener('change', e => { open(+e.target.value); scrollTo({ top: 0 }); });
$('prev').addEventListener('click', () => open(study - 1));
$('next').addEventListener('click', () => open(study + 1));
$('play').addEventListener('click', () => playing ? stop() : start());
$('all').addEventListener('click', () => { $('from').value = 1; $('to').value = get(study).bars.length; range(); });
function range(e) {
  const n = get(study).bars.length, v = f => Math.min(n, Math.max(1, Math.round(+$(f).value) || 1));
  let a = v('from'), b = v('to');
  if (a > b) e?.target.id === 'to' ? a = b : b = a;
  $('from').value = a; $('to').value = b; first = a - 1; last = b - 1;
  from = get(study).notes.indexOf(get(study).bars[first].notes[0]);
  moved(); follow(from, true);
}
for (const f of ['from', 'to']) $(f).addEventListener('change', range);
$('music').addEventListener('click', e => {
  const svg = $('music').querySelector('svg'); if (!svg) return;
  const b = svg.getBoundingClientRect(), k = svg.viewBox.baseVal.width / b.width, x = (e.clientX - b.left) * k - 6, y = (e.clientY - b.top) * k;
  const row = rowBoxes.findIndex(r => y < r.bottom); if (row < 0) return;
  let best = -1;
  drawn.forEach((d, i) => { if (d.row === row && !d.n.grace && (best < 0 || Math.abs(d.x - x) < Math.abs(drawn[best].x - x))) best = i; });
  if (best < 0) return;
  from = best;
  // A note outside the chosen bars widens the choice to take it in.
  const bar = drawn[best].n.bar;
  if (bar < first) first = bar;
  if (bar > last) last = bar;
  $('from').value = first + 1; $('to').value = last + 1;
  moved();
});
$('more').addEventListener('click', () => { const o = $('set').hidden; $('set').hidden = !o; $('more').setAttribute('aria-expanded', o); });
for (const b of document.querySelectorAll('[data-f]')) b.addEventListener('click', () => {
  const el = $(b.dataset.f);
  el.value = Math.min(el.max, Math.max(el.min, num(el.id) + +b.dataset.d));
  changed(el.id);
});
function changed(f) {
  if (f === 'a4' && ctx) for (const v of live) v.src.playbackRate.setTargetAtTime(rate(), ctx.currentTime, .02);
  if (f === 'vol' || f === 'click') levels();
  if (f === 'clef' || f === 'acc') render();
  save();
}
for (const f of FIELDS) $(f).addEventListener('input', () => changed(f));
for (const f of ['bpm', 'a4']) $(f).addEventListener('change', () => { // clamp when typing is done
  const el = $(f), v = parseFloat(el.value);
  el.value = isNaN(v) ? GOOD[f] : Math.min(el.max, Math.max(el.min, v));
  changed(f);
});
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat || /^(SELECT|BUTTON)$/.test(e.target.tagName) || e.target.type === 'checkbox') return;
  e.preventDefault(); playing ? stop() : start();
});
const whole = Number.isInteger;
open(whole(saved.study) && STUDIES[saved.study] ? saved.study : 0, whole(saved.first) ? saved.first : 0, whole(saved.last) ? saved.last : undefined);
let lastW = 0;
const ro = new ResizeObserver(() => { const w = $('music').clientWidth; if (w !== lastW) { lastW = w; render(); } });
ro.observe($('music'));
if (VF) document.fonts.load('30px Bravura').finally(() => render());
else $('msg').textContent = 'The notation could not load. The sound still works.';
load().then(() => { $('play').disabled = false; $('play').textContent = 'Start'; },
  () => { $('play').textContent = 'No sound'; $('msg').textContent = 'The bassoon sounds could not load. Reload the page to try again.'; });
}
