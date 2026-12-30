import { playAlong } from '../common/playalong.js';

const quarters = 'Quarter notes a minute', dotted = 'Dotted quarters a minute', eighths = 'Eighth notes a minute';
const held = 'NOTE: the fermatas are held for exactly 2x the written length.';
const atFine = 'NOTE: the fermata is held only at the end, after the D.C., for exactly 2x the written length.';
playAlong({
  id: 'dieter-duettinos', solo: ['P1', 'P2'], bassOnly: true, marks: true,
  sections: { P1: ['bassoons'], P2: ['bassoons'] },
  movements: [
    { file: 'no1-1.xml', name: 'Duettino I, Allegretto', about: '24 bars, in C major.', time: '2/4', beat: 1, bpm: 88, unit: quarters, entry: 1 },
    { file: 'no1-2.xml', name: 'Duettino I, Adagio', about: '16 bars, in F major.', time: '3/4', beat: 1, bpm: 60, unit: quarters, entry: 1 },
    { file: 'no1-3.xml', name: 'Duettino I, Polonese', about: '16 bars, in C major.', time: '3/4', beat: 1, bpm: 88, unit: quarters, entry: 1 },
    { file: 'no2-1.xml', name: 'Duettino II, Largo', about: '24 bars, in F major.', time: '3/8', beat: .5, bpm: 76, unit: eighths, entry: 1 },
    { file: 'no2-2.xml', name: 'Duettino II, Minuetto', about: '16 bars, Vivace, in C major.', time: '3/4', beat: 1, bpm: 138, unit: quarters, entry: 1 },
    { file: 'no2-3.xml', name: 'Duettino II, Canzonetta', about: 'Bars 0 to 37, Allegretto, in F major.', note: 'NOTE: the fermata is held for exactly 2x the written length.', time: '2/4', beat: 1, bpm: 84, unit: quarters, entry: 0 },
    { file: 'no3-1.xml', name: 'Duettino III, Adagio', about: '24 bars, in C major.', time: '3/4', beat: 1, bpm: 60, unit: quarters, entry: 1 },
    { file: 'no3-2.xml', name: 'Duettino III, Allegro', about: '29 bars, in F major.', time: '2/4', beat: 1, bpm: 100, unit: quarters, entry: 1 },
    { file: 'no3-3.xml', name: 'Duettino III, Polonese', about: '16 bars, in C major.', note: atFine, time: '3/4', beat: 1, bpm: 88, unit: quarters, entry: 1 },
    { file: 'no4-1.xml', name: 'Duettino IV, Gavotte', about: 'Bars 0 to 33, in F major.', note: atFine, time: 'C|', beat: 2, bpm: 72, unit: 'Half notes a minute', entry: 0 },
    { file: 'no4-2.xml', name: 'Duettino IV, Andante', about: '31 bars, in D minor.', time: '2/4', beat: 1, bpm: 56, unit: quarters, entry: 1 },
    { file: 'no4-3.xml', name: 'Duettino IV, Tempo di Minuetto', about: '16 bars, in F major.', note: atFine, time: '3/4', beat: 1, bpm: 116, unit: quarters, entry: 1 },
    { file: 'no5-1.xml', name: 'Duettino V, Allegro', about: 'Bars 0 to 23, in F major.', note: held + ' The one at the Fine is held only at the end, after the D.C.', time: '6/8', beat: 1.5, bpm: 80, unit: dotted, entry: 0 },
    { file: 'no5-2.xml', name: 'Duettino V, Adagio', about: '18 bars, in F major.', note: atFine, time: '2/4', beat: 1, bpm: 48, unit: quarters, entry: 1 },
    { file: 'no5-3.xml', name: 'Duettino V, Minuetto', about: 'Bars 0 to 17, Vivo, in F major.', note: atFine, time: '3/4', beat: 1, bpm: 138, unit: quarters, entry: 0 },
    { file: 'no6-1.xml', name: 'Duettino VI, Allegro', about: '26 bars, in F major.', note: 'NOTE: the fermata is held for exactly 2x the written length.', time: '2/4', beat: 1, bpm: 100, unit: quarters, entry: 1 },
    { file: 'no6-2.xml', name: 'Duettino VI, Larghetto', about: '24 bars, in C major.', time: '2/4', beat: 1, bpm: 50, unit: quarters, entry: 1 },
    { file: 'no6-3.xml', name: 'Duettino VI, Allegro (finale)', about: 'Bars 0 to 21, in F major.', note: atFine, time: '3/8', beat: .5, bpm: 168, unit: eighths, entry: 0 },
  ],
});
