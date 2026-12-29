import { playAlong } from '../common/playalong.js';

playAlong({
  id: 'mozart-k191', solo: 'P3', ossia: true, bassOnly: true,
  sections: { P1: ['oboes'], P2: ['horns'], P4: ['violins1'], P5: ['violins2'], P6: ['violas'], P7: ['cellos', 'basses'] },
  movements: [{ file: 'exposition.xml', time: 'C', beat: 1, entry: 32 }],
});
