// Reads a MusicXML score into what the page needs: bars, a part to draw with score.js,
// and the notes of each part as they are played. Places and lengths are in quarter notes.
import { LETTERS, NATURAL, alterIn } from './theory.js';

const VALUES = { whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32, '64th': 64 };
const EPS = 1e-6;
const DRUM = 38;                                           // the note given to a drum without pitch
const text = (el, path) => el.querySelector(path)?.textContent;

// The order in which bars are played, as a list of jumps { from, to }: at the place from, go on at to.
// With repeats, a section between repeat signs is played twice, and otherwise only its last ending is.
// first and last are the chosen bars. A section that is only partly chosen isn't repeated.
export function jumps(bars, repeats, first, last) {
  const out = [], end = b => b.start + b.len;
  let open = 0;
  bars.forEach((b, i) => {
    if (b.repeat) open = i;
    if (!b.again) return;
    const one = b.ending ? bars.findIndex((x, k) => k >= open && x.ending === 1) : -1, back = repeats && open >= first && i <= last;
    if (back) out.push({ from: end(b), to: bars[open].start });
    // The first ending is left out the second time, or altogether.
    if (one >= 0 && bars[i + 1] && i < last && one > first) out.push({ from: bars[one].start, to: bars[i + 1].start, after: back && end(b) });
    open = i + 1;
  });
  // D.C. or D.S. al Fine: back to the start or the sign, and then on to the Fine without repeats.
  const back = bars.findIndex(b => b.back), fine = bars.findIndex(b => b.fine), target = b => b?.back === 'sign' ? bars.findIndex(x => x.segno) : 0, sign = target(bars[back]);
  if (back >= 0 && fine >= 0 && first <= sign && back <= last) out.push({ from: end(bars[back]), to: bars[sign].start, fine: end(bars[fine]) });
  // The same in the middle of the piece, which goes on after it: then says where, once the Fine is reached. If the bar
  // of the Fine is short, there is a wait to fill it up.
  bars.forEach((b, i) => {
    const s = target({ back: b.over }), next = bars[i + 1], f = bars[fine];
    if (!b.over || !f || s < 0 || first > s || i > last) return;
    const gap = next ? f.meter - f.len - (next.len < next.meter - EPS ? next.len : 0) : 0;
    out.push({ from: end(b), to: bars[s].start, fine: end(f), then: i < last && next && { to: next.start, wait: Math.max(0, gap) } });
  });
  return out;
}

export function readScore(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const parts = [...doc.querySelectorAll('part')].map(readPart), { bars } = parts[0];
  return { doc, parts, bars, length: bars.at(-1).start + bars.at(-1).len };
}

function readPart(part) {
  let divisions = 1, sig = 0, meter = 4, time = '', ending = 0, transpose = 0, start = 0, clef = 'bass';
  // voices: the notes of each voice, a chord as one note; players: words that say who plays, or how; tempos: changes of speed
  const bars = [], voices = {}, dynamics = [], players = [], tempos = [], marks = [], pedals = [];
  for (const [bar, measure] of [...part.querySelectorAll('measure')].entries()) {
    let at = start, end = start, chord;
    const altered = {}, info = { start, words: [] };       // accidentals so far in the bar
    for (const el of measure.children) {
      const span = +(text(el, 'duration') || 0) / divisions;
      if (el.tagName === 'attributes') {
        divisions = +(text(el, 'divisions') || divisions); sig = +(text(el, 'fifths') ?? sig);
        if (text(el, 'beats')) { meter = text(el, 'beats') * 4 / text(el, 'beat-type'); time = `${text(el, 'beats')}/${text(el, 'beat-type')}`; }
        transpose = +(text(el, 'transpose chromatic') ?? transpose);
        if (el.querySelector('clef')) clef = text(el, 'clef line') === '4' && text(el, 'clef sign') === 'C' ? 'tenor' : 'bass';
      } else if (el.tagName === 'direction') {
        const sound = el.querySelector('sound'), over = /^D\.([CS])\. al Fine, then /.exec(text(el, 'words'));
        // A D.C. or D.S. al Fine after which the piece goes on, given in words only.
        if (over) { info.over = over[1] === 'C' ? 'start' : 'sign'; info.sign = over[0].split(',')[0]; continue; }
        const form = ['segno', 'fine', 'dacapo', 'dalsegno'].find(a => sound?.hasAttribute(a)) || (text(el, 'words') === 'Fine' && 'fine');
        if (form) {
          // Signs of form belong to the bar they stand in.
          if (form === 'segno' || form === 'fine') info[form] = true; else info.back = form === 'dacapo' ? 'start' : 'sign';
          if (form !== 'segno') info.sign = text(el, 'words');
          continue;
        }
        const mark = text(el, 'other-dynamics') || el.querySelector('dynamics > *')?.tagName, words = text(el, 'words'), wedge = el.querySelector('wedge')?.getAttribute('type');
        if (mark) dynamics.push({ at, mark });
        if (wedge) dynamics.push({ at, mark: wedge });
        if (/^(Tutti|Bass[io]|Vc|Cb|pizz|arco)\b/.test(words)) players.push({ at, words });
        const pedal = el.querySelector('pedal')?.getAttribute('type');
        if (pedal === 'start') pedals.push({ at, until: Infinity });
        if (pedal === 'stop' && pedals.length) pedals.at(-1).until = at;
        if (/^(cresc|dim|dimin)\.$/.test(words)) dynamics.push({ at, mark: words.slice(0, -1) });
        else if (words) info.words.push({ at, words });
        // The heading and the words SOLO and TUTTI are printed elsewhere.
        const heading = /^(SOLO|TUTTI)$/.test(words) || el.querySelector('words[font-weight=bold]');
        if (heading && bar && !/^(SOLO|TUTTI)$/.test(words)) info.heading = words;
        if (!heading && (words || LEVELS[mark])) marks.push({ at, text: words || mark, loud: !words });
      } else if (el.tagName === 'sound') { if (el.hasAttribute('tempo')) tempos.push({ at, tempo: +el.getAttribute('tempo') });
      } else if (el.tagName === 'barline') {
        const e = el.querySelector('ending'), again = el.querySelector('repeat')?.getAttribute('direction');
        if (e?.getAttribute('type') === 'start') ending = parseInt(e.getAttribute('number'));
        if (ending) info.ending = ending;
        if (e && e.getAttribute('type') !== 'start') ending = 0;
        if (again) info[again === 'forward' ? 'repeat' : 'again'] = true;
      } else if (el.tagName === 'backup') at -= span;
      else if (el.tagName === 'forward') { at += span; end = Math.max(end, at); }
      else if (el.tagName === 'note') {
        const pitch = el.querySelector('pitch'), has = s => !!el.querySelector(s), tone = pitch ? readPitch(pitch) : has('unpitched') ? { letter: 'E', octave: 4, alter: 0, midi: DRUM } : null;
        if (tone) {
          altered[tone.letter + tone.octave] = tone.alter;
          tone.midi += transpose + (has('harmonic') ? 12 : 0); tone.tied = has('tie[type=stop]'); tone.tie = has('tie[type=start]');
        }
        if (has('chord')) { chord.tones.push(tone); continue; }
        const type = text(el, 'type');
        chord = { bar, voice: text(el, 'voice') || '1', at, clef, len: span, grace: has('grace'), cue: has('type[size=cue]'), slash: has('grace[slash=yes]'), value: VALUES[type] || 1, dot: el.querySelectorAll('dot').length, rest: !tone, tones: tone ? [tone] : [],
          open: has('slur[type=start]'), close: has('slur[type=stop]'), stac: has('staccato') || has('staccatissimo'), wedge: has('staccatissimo'), tenuto: has('tenuto'), portato: has('staccato') && has('tenuto'), caesura: has('caesura'), breath: has('breath-mark'), courtesy: has('accidental[cautionary=yes]'), accent: has('accent') || has('strong-accent'), tuplet: +(text(el, 'actual-notes') || 0), tupletHidden: has('tuplet[show-number=none]'), tupletEnd: has('tuplet[type=stop]'),
          trill: has('trill-mark'), prall: has('inverted-mordent'), turn: has('turn'), lowered: text(el, 'accidental-mark'), hold: has('fermata'),
          tremolo: +(text(el, 'tremolo') || 0), beam: { begin: 1, end: 2 }[text(el, 'beam')] || 0 };
        if (chord.trill || chord.turn || chord.prall) chord.upper = next(tone, 1, altered, sig) + transpose;
        if (chord.turn) chord.lower = next(tone, -1, chord.lowered === 'natural' ? null : altered, sig) + transpose;
        (voices[chord.voice] ??= []).push(chord);
        (info.voices ??= new Set()).add(chord.voice);
        at += span; end = Math.max(end, at);
      }
    }
    if (ending) info.ending = ending;
    bars.push({ ...info, len: end > start ? end - start : meter, meter, sig, time });
    start += bars.at(-1).len;
  }
  return { id: part.id, bars, voices, dynamics, players, tempos, marks, pedals };
}
function readPitch(el) {
  const letter = text(el, 'step'), octave = +text(el, 'octave'), alter = +(text(el, 'alter') || 0);
  return { letter, octave, alter, midi: 12 * (octave + 1) + NATURAL[LETTERS.indexOf(letter)] + alter };
}
// The next note up (by 1) or down (by -1) in the key and the bar's accidentals, for trills and turns.
// Without accidentals (null), the natural note.
function next({ letter, octave }, by, altered, sig) {
  const i = LETTERS.indexOf(letter) + by, k = (i + 7) % 7, l = LETTERS[k], o = octave + Math.floor(i / 7);
  return 12 * (o + 1) + NATURAL[k] + (altered ? altered[l + o] ?? alterIn(sig, l) : 0);
}

// The first voice of a part as a piece for score.js. beat is how many quarter notes a beat lasts.
// Each note's marks are what is printed under it: dynamics, and words such as dolce.
export function toPiece({ bars, voices, marks }, time, beat = 1) {
  let slurred = false;
  const notes = voices[1].map(n => {
    const joined = slurred && !n.rest;
    if (n.close) slurred = false;
    if (n.open) slurred = true;
    return { ...n, ...n.tones[0], drawn: n.value, joined, marks: n.grace ? [] : marks.filter(m => Math.abs(m.at - n.at) < EPS) };
  });
  const shown = bars.map((b, i) => ({ start: b.start, len: b.len, sig: b.sig, repeat: b.repeat, again: b.again, ending: b.ending, segno: b.segno, fine: b.fine, sign: b.sign, time: i && b.time !== bars[i - 1].time ? b.time : '',
    title: b.words.find(w => /^(SOLO|TUTTI)$/.test(w.words)) || (b.heading && { at: b.start, words: b.heading }), heading: b.heading, notes: notes.filter(n => n.bar === i) }));
  // A short first bar is an upbeat, numbered 0.
  const count = bars[1] && bars[0].len < bars[1].len - EPS ? 0 : 1;
  return { time, bars: shown, notes, barLen: bars[1 - count].len, beat, count };
}

// The notes of a part as they sound, in order. For each: at, len and midi, and
//   level   how loud, 1 for forte, and more for an accent
//   bar, voice  where it is written
//   joined  whether it is slurred to the note before; into: to the note after
//   ring    the place where the pedal comes up, for a note played on a piano with the pedal down
//   portato  whether it is one of the separate, nearly full notes marked with a line and a dot
//   stac, trill and prall, a short trill (each the MIDI number of its upper note), and fades, for a forte-piano that dies away
export function perform({ voices, dynamics, pedals }) {
  const out = [];
  for (const line of Object.values(voices)) {
    let slurred = false, apart = false, before = [], graces = [];     // before: what the last chord sounds; apart: whether it was portato
    const ties = {};
    line.forEach((n, i) => {
      if (n.grace) { graces.push(n); return; }
      const loud = loudness(dynamics, n.at), was = slurred;
      if (n.accent) loud.level *= 1.3;
      if (n.close) slurred = false;
      if (n.open) slurred = true;
      if (n.rest) { before = []; graces = []; return; }
      let { at, len } = n, led = was;
      // Portato notes are tongued, though they stand under a slur.
      if ((n.portato || apart) && !n.tones[0].tied) { led = false; for (const b of before) b.into = false; }
      apart = n.portato;
      // Small notes at the end of the bar before, as after a trill, are apart from a single one before this note.
      const ending = graces.length > 1 && graces.at(-2).bar < graces.at(-1).bar ? graces.slice(0, -1) : [];
      if (ending.length) { squeeze(ending); graces = graces.slice(-1); }
      if (graces.length === 1) {
        // A single small note is an appoggiatura: it comes on the beat and takes its written length.
        // With a stroke through it, it is short.
        const g = Math.min(4 / graces[0].value, len / 2) * (graces[0].slash && !even(line, i) ? .3 : 1);
        before = add(graces[0], at, g, loud, was, true, before);
        at += g; len -= g; led = true;
      } else if (graces.length) {
        // Several are a turn, squeezed in before the beat.
        squeeze(graces);
        led = true;
      }
      function squeeze(small) {
        const g = 4 / small[0].value, from = at - g * small.length;
        for (const b of before) b.len = Math.max(.1, from - b.at);
        small.forEach((x, k) => { before = add(x, from + k * g, g, loud, k > 0 || was, true, before); });
      }
      graces = [];
      if (n.tremolo) {
        const count = Math.round(len * 2 ** n.tremolo * Math.max(1, n.value / 4));
        for (let k = 0; k < count; k++) before = add(n, at + k * len / count, len / count, loud, false, false, []);
      } else if (n.turn) {
        // The note, then the ones above and below it, coming back to it each time.
        const u = len * .14;
        [n.tones[0].midi, n.upper, n.tones[0].midi, n.lower, n.tones[0].midi].forEach((midi, k) => {
          before = add({ ...n, tones: [{ midi }] }, k ? at + len - (5 - k) * u : at, k ? u : len - 4 * u, loud, k > 0 || led, k < 4 || slurred, before);
        });
      } else before = add(n, at, len, loud, led, slurred && !n.portato, before, ties);
    });
  }
  return out.sort((a, b) => a.at - b.at);

  // A small note before the short note of a dotted pair takes half of it, as the score suggests.
  function even(line, i) { return line[i - 2]?.dot && !line[i].dot && line[i - 2].len > line[i].len * 2; }
  // Adds the notes of a chord, and returns what sounds. A tied note makes the one before it longer.
  function add(n, at, len, loud, joined, into, before, ties = {}) {
    // The same note twice under a slur is played again, not held.
    const again = joined && before.length && before.every(b => n.tones.some(t => t.midi === b.midi && !t.tied));
    if (again) for (const b of before) b.into = false;
    return n.tones.map(tone => {
      const held = tone.tied && ties[tone.midi];
      delete ties[tone.midi];
      const e = held || { at, len: 0, midi: tone.midi, bar: n.bar, voice: n.voice, ...loud, joined: joined && !again, stac: n.stac, portato: n.portato, trill: n.trill && tone === n.tones[0] ? n.upper : 0, prall: n.prall && tone === n.tones[0] ? n.upper : 0 };
      e.len += len; e.into = into;
      const pedal = pedals.find(p => p.at <= at + EPS && p.until > at + EPS);
      if (pedal) e.ring = pedal.until;
      if (!held) out.push(e);
      if (tone.tie) ties[tone.midi] = e;
      return e;
    });
  }
}
// How loud a part is at a given place. A hairpin or cresc. leads to the next mark, or a step louder
// or softer when none follows.
const LEVELS = { pp: .3, p: .42, mp: .52, mf: .68, f: 1, ff: 1.2, fp: .42, sfp: .42, sf: 1.3, sfz: 1.3, fz: 1.3, rf: 1.3, rfz: 1.3, mfz: 1.15 };
const STEP = { cresc: 1.6, crescendo: 1.6, dim: .62, dimin: .62, diminuendo: .62 };
const SUDDEN = /^(m?fz|sfz?|rfz?)$/;                        // these are for one note, and then the level is as before
function loudness(dynamics, at) {
  const i = dynamics.findLastIndex(d => d.at <= at + EPS), d = dynamics[i], next = dynamics[i + 1];
  if (!d) return { level: 1 };
  if (/^s?fp$/.test(d.mark) && d.at > at - EPS) return { level: 1, fades: true };
  const before = () => loudness(dynamics.slice(0, i), d.at).level;
  if (SUDDEN.test(d.mark)) return { level: before() * (d.at > at - EPS ? LEVELS[d.mark] : 1) };
  if (d.mark === 'stop') {
    // What the hairpin came to, unless a mark stands at its end.
    const from = dynamics.slice(0, i).findLastIndex(x => STEP[x.mark]), h = dynamics[from];
    if (!h) return { level: before() };
    return { level: clamp(loudness(dynamics.slice(0, from), h.at).level * STEP[h.mark]) };
  }
  if (!STEP[d.mark]) return { level: LEVELS[d.mark] ?? 1 };
  if (!next) return { level: before() };
  const low = before(), goal = LEVELS[next.mark === 'stop' && dynamics[i + 2]?.at <= next.at + EPS ? dynamics[i + 2].mark : next.mark] ?? clamp(low * STEP[d.mark]);
  return { level: low + (goal - low) * (at - d.at) / (next.at - d.at) };
}
const clamp = v => Math.min(1.2, Math.max(.3, v));

// Which way time stretches: a list of { from, to, slow }, where the music between two places goes
// slower by that factor. Every fermata holds, and a tempo in the score is taken as a share of the first one.
// A fermata in the bar of the Fine (fine) holds only when the piece ends there.
export function pauses(parts, bars) {
  const out = [], held = parts.flatMap(p => Object.values(p.voices).flat()).filter(n => n.hold && n.len), end = bars.at(-1).start + bars.at(-1).len;
  // A rest is held only when nobody has a held note then.
  for (const n of held.sort((a, b) => a.rest - b.rest)) {
    if (!out.some(o => o.from < n.at + n.len - EPS && o.to > n.at + EPS)) out.push({ from: n.at, to: n.at + n.len, slow: 2, fine: bars[n.bar].fine });
  }
  const { tempos } = parts.find(p => p.tempos.length > 1) || { tempos: [] };
  tempos.forEach((t, i) => {
    if (t.tempo !== tempos[0].tempo) out.push({ from: t.at, to: tempos[i + 1]?.at ?? end, slow: tempos[0].tempo / t.tempo });
  });
  return out;
}

// Which of the given sections play a note, as a list of { section, pizz }. The cellos and basses
// share a part. Where it has two voices the cellos play the upper one, and the words over it say
// when the cellos play alone and who is plucking.
export function players({ players, bars }, n, sections) {
  const divided = bars[n.bar].voices.size > 1, now = Object.fromEntries(sections.map(s => [s, { section: s, plays: true, pizz: false }]));
  for (const { at, words } of players) {
    if (at > n.at + EPS) break;
    const pizz = /pizz/.test(words) ? true : /arco/.test(words) ? false : null;
    const only = /^Vc\. |^Vc\.$/.test(words) ? 'cellos' : /^Cb/.test(words) ? 'basses' : null;
    for (const s of sections) if (pizz !== null && (!only || s === only)) now[s].pizz = pizz;
    if (now.basses && !/^(Cb|pizz|arco)/.test(words)) now.basses.plays = only !== 'cellos' && !/tacet/.test(words);
  }
  return Object.values(now).filter(s => !now.basses || (divided ? (s.section === 'cellos') === (n.voice === '1') : s.plays));
}
