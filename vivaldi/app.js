import { playAlong } from '../common/playalong.js';

playAlong({
  id: 'vivaldi-rv481', solo: 'P1', bassOnly: true, marks: true,
  sections: { P2: ['violins1'], P3: ['violins2'], P4: ['violas'], P5: ['cellos'], P6: ['basses'], P7: ['harpsichord'] },
  movements: [
    { file: 'allegro.xml', name: 'Allegro', about: '92 bars. The solo begins at the end of bar 15.',
      time: 'C', beat: 1, bpm: 104, unit: 'Quarter notes a minute', entry: 14, entryTitle: 'From bar 14, two bars before the solo' },
    { file: 'larghetto.xml', name: 'Larghetto', about: '39 bars and an upbeat. The solo begins at the end of bar 9.',
      time: 'C', beat: 1, bpm: 44, unit: 'Quarter notes a minute', entry: 8, entryTitle: 'From bar 8, two bars before the solo' },
    { file: 'finale.xml', name: 'Allegro molto', about: '113 bars. The solo begins in bar 19.',
      time: '3/4', beat: 1, bpm: 138, unit: 'Quarter notes a minute', entry: 17, entryTitle: 'From bar 17, two bars before the solo' },
  ],
});
