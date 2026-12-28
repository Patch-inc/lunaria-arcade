import {pokerRank} from './poker.mjs';
import {bjValue} from './blackjack.mjs';

const visible=cards=>Array.isArray(cards)&&cards.every(x=>Number.isInteger(x)&&x>=0&&x<52);
const rank=x=>x%13===0?14:x%13+1;

// Evaluate the 21 five-card subsets. Resolve equal scores in favour of the
// board, so a player who plays the board never seems to need a hole card.
export function bestFive(common,hole){
  const pool=common.concat(hole);
  if(common.length!==5||hole.length!==2||!visible(pool)||new Set(pool).size!==7)return null;
  let best=null,high=-1;
  for(let i=6;i>0;i--)for(let j=i-1;j>=0;j--){
    const cards=pool.filter((_,k)=>k!==i&&k!==j);
    const score=pokerRank(cards);
    if(score>high){high=score;best=cards}
  }
  const category=Math.floor(high/15**5);
  const wheel=[4,8].includes(category)&&best.some(x=>rank(x)===2);
  const value=x=>wheel&&rank(x)===14?1:rank(x);
  const count=x=>best.filter(y=>rank(y)===rank(x)).length;
  best.sort((a,b)=>count(b)-count(a)||value(b)-value(a));
  return {category,cards:best};
}

// Accept only an already filtered player view. No state/history is stored.
export function pokerRecap(b){
  if(b?.phase!=='finished'||!visible(b.board))return null;
  const contenders=b.players.filter(p=>p.inHand&&!p.folded);
  const contested=contenders.length>1;
  const awards=new Map();
  for(const pot of b.pots)if(!pot.refund){
    for(const {id,amount} of pot.winners)awards.set(id,(awards.get(id)||0)+amount);
  }
  const rows=contenders.map(p=>{
    const best=contested&&visible(p.hole)?bestFive(b.board,p.hole):null;
    return {id:p.id,hole:best?[...p.hole]:[],best,award:awards.get(p.id)||0};
  });
  return {common:[...b.board],contested,rows};
}

export function blackjackRecap(b){
  if(b?.phase!=='result'||!visible(b.dealer)||b.dealer.length<2)return null;
  const rows=b.seats.map(p=>({id:p.id,delta:p.delta,score:p.score,
    hands:p.hands.filter(h=>visible(h.cards)&&h.result).map(h=>({
      cards:[...h.cards],total:bjValue(h.cards).total,stake:h.stake,result:h.result,points:h.points
    }))}));
  return {dealer:[...b.dealer],total:bjValue(b.dealer).total,rows};
}

export const bjExamples=[
  {key:'hit',before:[[26,5]],after:[[26,5,21]]},
  {key:'double',before:[[4,18]],after:[[4,18,38]]},
  {key:'split',before:[[7,33]],after:[[7,15],[33,51]]},
  {key:'dealer',before:[[5,null]],after:[[5,25,27]]}
];
