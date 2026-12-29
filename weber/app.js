import { playAlong } from '../common/playalong.js';

playAlong({
  id: 'weber-op75', solo: 'P7', marks: true, pizz: true,
  sections: { P1: ['flutes'], P2: ['oboes'], P3: ['bassoons'], P4: ['horns'], P5: ['trumpets'], P6: ['timpani'],
    P8: ['violins1'], P9: ['violins2'], P10: ['violas'], P11: ['cellos', 'basses'] },
  movements: [
    { file: 'allegro.xml', name: 'Allegro ma non troppo', about: '247 bars. The solo begins in bar 41, after two bars of orchestra.',
      time: 'C', beat: 1, bpm: 116, unit: 'Quarter notes a minute', entry: 39, entryTitle: 'From bar 39, two bars before the solo' },
    { file: 'adagio.xml', name: 'Adagio', about: '63 bars. The solo begins in bar 5, after four bars of orchestra.',
      note: 'NOTE: The cadenza is included only for the sake of completeness, and is grossly oversimplified for programmed play-along - fermatas are held exactly 2x the written length, with the rest of the notes played evenly.',
      time: '3/8', beat: .5, bpm: 46, unit: 'Eighth notes a minute', entry: 1, entryTitle: 'From bar 1, four bars before the solo' },
    { file: 'rondo.xml', name: 'Rondo, Allegro', about: '286 bars. The solo begins in the first bar, after four clicks.',
      time: '2/4', beat: 1, bpm: 116, unit: 'Quarter notes a minute', entry: 1, countIn: 4, entryTitle: 'From bar 1, with four clicks before it' },
  ],
});
