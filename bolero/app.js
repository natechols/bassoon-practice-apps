import { playAlong } from '../common/playalong.js';

playAlong({
  id: 'ravel-bolero', solo: 'P1', marks: true, pizz: true,
  sections: { P2: ['flutes'], P3: ['snare'], P4: ['harp'], P5: ['violas'], P6: ['cellos'] },
  movements: [{ file: 'bolero.xml', time: '3/4', beat: 1, number: 39, wrap: 1, entry: 39 }],
});
