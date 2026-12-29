import { playAlong } from '../common/playalong.js';

playAlong({
  id: 'ozi-duets', solo: ['P1', 'P2'], bassOnly: true, marks: true,
  sections: { P1: ['bassoons'], P2: ['bassoons'] },
  movements: [
    { file: 'duo1-1.xml', name: 'Duet I, Allegro moderato', about: 'Bars 0 to 147, in C major.', time: 'C', beat: 1, bpm: 108, unit: 'Quarter notes a minute', entry: 0 },
    { file: 'duo1-2.xml', name: 'Duet I, Rondeau', about: '95 bars, Tempo di Minuetto, in C major.', time: '3/4', beat: 1, bpm: 104, unit: 'Quarter notes a minute', entry: 1 },
    { file: 'duo2-1.xml', name: 'Duet II, Siciliano', about: '86 bars, in B♭ major.', time: '6/8', beat: 1.5, bpm: 44, unit: 'Dotted quarters a minute', entry: 1 },
    { file: 'duo2-2.xml', name: 'Duet II, Finale', about: '171 bars, in B♭ major.', time: '2/4', beat: 1, bpm: 96, unit: 'Quarter notes a minute', entry: 1 },
    { file: 'duo3-1.xml', name: 'Duet III, Allegro', about: 'Bars 0 to 155, in D minor.', time: '3/4', beat: 1, bpm: 112, unit: 'Quarter notes a minute', entry: 0 },
    { file: 'duo3-2.xml', name: 'Duet III, Rondeau', about: 'Bars 0 to 147, Allegretto, in D minor.', time: '2/4', beat: 1, bpm: 76, unit: 'Quarter notes a minute', entry: 0 },
    { file: 'duo4-1.xml', name: 'Duet IV, Allegro moderato', about: 'Bars 0 to 128, in F major.', time: 'C', beat: 1, bpm: 96, unit: 'Quarter notes a minute', entry: 0 },
    { file: 'duo4-2.xml', name: 'Duet IV, Menuet', about: '88 bars, with variations, in F major.',
      note: 'NOTE: the fermatas are held for exactly 2x the written length.', time: '3/4', beat: 1, bpm: 92, unit: 'Quarter notes a minute', entry: 1 },
    { file: 'duo5-1.xml', name: 'Duet V, Allegro', about: '136 bars, in C major.', time: 'C', beat: 1, bpm: 112, unit: 'Quarter notes a minute', entry: 1 },
    { file: 'duo5-2.xml', name: 'Duet V, Rondeau', about: 'Bars 0 to 97, Allegretto, in C major.', time: '6/8', beat: 1.5, bpm: 66, unit: 'Dotted quarters a minute', entry: 0 },
    { file: 'duo6-1.xml', name: 'Duet VI, Andantino', about: 'Bars 0 to 108, with variations, in G major.',
      note: 'NOTE: the fermatas are held for exactly 2x the written length.', time: '2/4', beat: 1, bpm: 56, unit: 'Quarter notes a minute', entry: 0 },
    { file: 'duo6-2.xml', name: 'Duet VI, Rondeau', about: '116 bars, Gratioso, in G major.', time: '3/4', beat: 1, bpm: 104, unit: 'Quarter notes a minute', entry: 1 },
  ],
});
