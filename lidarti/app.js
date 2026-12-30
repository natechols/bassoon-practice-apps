import { playAlong } from '../common/playalong.js';

const quarters = 'Quarter notes a minute', halves = 'Half notes a minute', dotted = 'Dotted quarters a minute', eighths = 'Eighth notes a minute';
playAlong({
  id: 'lidarti-duos', solo: ['P1', 'P2'], bassOnly: true, marks: true,
  sections: { P1: ['bassoons'], P2: ['bassoons'] },
  movements: [
    { file: 'no1-1.xml', name: 'Sonata I, Allegro', about: 'Bars 0 to 99, in E flat major.', time: '2/4', beat: 1, bpm: 100, unit: quarters, entry: 0 },
    { file: 'no1-2.xml', name: 'Sonata I, Andante', about: '47 bars, in E flat major.', note: 'NOTE: the fermatas are held for exactly 2x the written length.', time: '2/4', beat: 1, bpm: 56, unit: quarters, entry: 1 },
    { file: 'no1-3.xml', name: 'Sonata I, Minuetto', about: '38 bars, in E flat major.', time: '3/4', beat: 1, bpm: 120, unit: quarters, entry: 1 },
    { file: 'no2-1.xml', name: 'Sonata II, Allegro', about: '61 bars, in B flat major.', time: '2/4', beat: 1, bpm: 100, unit: quarters, entry: 1 },
    { file: 'no2-2.xml', name: 'Sonata II, Amoroso', about: 'Bars 0 to 34, in B flat minor.', time: 'C|', beat: 2, bpm: 50, unit: halves, entry: 0 },
    { file: 'no2-3.xml', name: 'Sonata II, Minuetto', about: '52 bars, in B flat major.', time: '3/8', beat: .5, bpm: 150, unit: eighths, entry: 1 },
    { file: 'no3-1.xml', name: 'Sonata III, Allegro maestoso', about: 'Bars 0 to 78, in F major.', time: '2/4', beat: 1, bpm: 76, unit: quarters, entry: 0 },
    { file: 'no3-2.xml', name: 'Sonata III, Andante', about: '64 bars, in F major.', time: '3/4', beat: 1, bpm: 66, unit: quarters, entry: 1 },
    { file: 'no3-3.xml', name: 'Sonata III, Minuetto', about: '32 bars, in F major.', time: '3/8', beat: .5, bpm: 132, unit: eighths, entry: 1 },
    { file: 'no4-1.xml', name: 'Sonata IV, Allegro', about: '124 bars, in A flat major.', time: '2/4', beat: 1, bpm: 100, unit: quarters, entry: 1 },
    { file: 'no4-2.xml', name: 'Sonata IV, Andante', about: '58 bars, in A flat major.', time: '2/4', beat: 1, bpm: 50, unit: quarters, entry: 1 },
    { file: 'no4-3.xml', name: 'Sonata IV, Minuetto', about: '20 bars, in A flat major.', time: '3/4', beat: 1, bpm: 104, unit: quarters, entry: 1 },
    { file: 'no5-1.xml', name: 'Sonata V, Allegro', about: '101 bars, in E flat major.', time: '2/4', beat: 1, bpm: 100, unit: quarters, entry: 1 },
    { file: 'no5-2.xml', name: 'Sonata V, Larghetto', about: '44 bars, in C minor.', time: '6/8', beat: 1.5, bpm: 42, unit: dotted, entry: 1 },
    { file: 'no5-3.xml', name: 'Sonata V, Presto', about: '36 bars, in E flat major.', time: '3/8', beat: .5, bpm: 180, unit: eighths, entry: 1 },
    { file: 'no6-1.xml', name: 'Sonata VI, Allegro', about: '76 bars, in B flat major.', time: '3/4', beat: 1, bpm: 104, unit: quarters, entry: 1 },
    { file: 'no6-2.xml', name: 'Sonata VI, Andante', about: 'Bars 0 to 43, in G minor.', time: '2/4', beat: 1, bpm: 60, unit: quarters, entry: 0 },
    { file: 'no6-3.xml', name: 'Sonata VI, Minuetto', about: '24 bars, in B flat major.', time: '3/4', beat: 1, bpm: 108, unit: quarters, entry: 1 },
  ],
});
