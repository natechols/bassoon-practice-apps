import { playAlong } from '../common/playalong.js';

const quarters = 'Quarter notes a minute', halves = 'Half notes a minute', dotted = 'Dotted quarters a minute';
const held = 'NOTE: the fermatas are held for exactly 2x the written length.';
playAlong({
  id: 'delcambre-duos', solo: ['P1', 'P2'], marks: true,
  sections: { P1: ['bassoons'], P2: ['bassoons'] },
  movements: [
    { file: 'no1-1.xml', name: 'Duo I, Allegro moderato', about: 'Bars 0 to 112, in G major.', time: 'C|', beat: 2, bpm: 52, unit: halves, entry: 0 },
    { file: 'no1-2.xml', name: 'Duo I, Rondo', about: 'Bars 0 to 120, Allegretto, in G major.', time: '2/4', beat: 1, bpm: 69, unit: quarters, entry: 0 },
    { file: 'no2-1.xml', name: 'Duo II, Allegro', about: 'Bars 0 to 143, in B♭ major.', note: held, time: 'C|', beat: 2, bpm: 56, unit: halves, entry: 0 },
    { file: 'no2-2.xml', name: 'Duo II, Rondo', about: 'Bars 0 to 129, Allegretto, in B♭ major.', time: '6/8', beat: 1.5, bpm: 76, unit: dotted, entry: 0 },
    { file: 'no3-1.xml', name: 'Duo III, Andantino', about: 'Bars 0 to 79, a theme and variations in D minor. It leads into the Allegro vivace.', note: held, time: '2/4', beat: 1, bpm: 76, unit: quarters, entry: 0 },
    { file: 'no3-2.xml', name: 'Duo III, Allegro vivace', about: 'Bars 0 to 99, in D minor.', time: 'C|', beat: 2, bpm: 76, unit: halves, entry: 0 },
    { file: 'no4-1.xml', name: 'Duo IV, Allegro moderato', about: 'Bars 0 to 116, in F major.', note: held, time: 'C|', beat: 2, bpm: 56, unit: halves, entry: 0 },
    { file: 'no4-2.xml', name: 'Duo IV, Rondo', about: '78 bars, in F major.', time: '2/4', beat: 1, bpm: 80, unit: quarters, entry: 1 },
    { file: 'no5-1.xml', name: 'Duo V, Allegro moderato', about: 'Bars 0 to 151, in C major.', note: held, time: 'C|', beat: 2, bpm: 52, unit: halves, entry: 0 },
    { file: 'no5-2.xml', name: 'Duo V, Polonaise', about: '117 bars, in C major.', time: '3/4', beat: 1, bpm: 92, unit: quarters, entry: 1 },
    { file: 'no6-1.xml', name: 'Duo VI, Allegro maestoso', about: '141 bars, in A minor.', note: held, time: 'C|', beat: 2, bpm: 54, unit: halves, entry: 1 },
    { file: 'no6-2.xml', name: 'Duo VI, Rondo', about: 'Bars 0 to 123, Allegretto, in A minor.', time: '2/4', beat: 1, bpm: 84, unit: quarters, entry: 0 },
  ],
});
