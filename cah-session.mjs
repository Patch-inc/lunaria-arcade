import {partySession} from './party-session.mjs';
import {startCah,moveCah,viewCah,botCah,cahWaiting} from './cah-core.mjs';

const game=partySession('cah',{
  start:startCah,move:moveCah,view:viewCah,bot:botCah,waiting:cahWaiting,first:true,
  valid:b=>!!b.stock?.white,
  delay:b=>b.phase==='judge'?2100+Math.min(1800,b.entries.length*320):950,
  resetClock:(b,before)=>before!==b.phase||b.options.judge==='last'&&before==='judge'
});
export const openCah=game.open,localCah=game.local,cahSession=game.session;
