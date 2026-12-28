import {partySession} from './party-session.mjs';
import {startUno,moveUno,viewUno,botUno,unoWaiting} from './uno-core.mjs';

const game=partySession('uno',{
  start:startUno,move:moveUno,view:viewUno,bot:botUno,waiting:unoWaiting,max:10,
  valid:b=>Array.isArray(b.stock)&&b.pile?.length&&Array.isArray(b.options?.extra),
  delay:b=>b.late?3100:b.phase==='proof'?1400:b.drawn!==null?720:1100,
  resetClock:()=>true
});
export const openUno=game.open,localUno=game.local,unoSession=game.session;
