import {randomIndex} from './deck.mjs';

// The first level picks from several safe moves. More experienced opponents
// look ahead in complete passes, extending forced replies at the horizon.
// A slower phone can always use the result of its last completed pass.
const profiles=[
  {depth:1, extra:0, tolerance:0,  nodes:0,      ms:0},
  {depth:3, extra:0, tolerance:12, nodes:1200,   ms:8},
  {depth:6, extra:1, tolerance:2,  nodes:10000,  ms:19},
  {depth:9, extra:3, tolerance:0,  nodes:48000,  ms:37},
  {depth:14,extra:6, tolerance:0,  nodes:210000, ms:68}
];
export const fourLevels=profiles.length;
const WIN=100000;
const pick=options=>options[randomIndex(options.length)].col;

// A single byte per four-cell window counts each colour in base five.
// Only windows containing a single colour contribute to the evaluation.
const disc=[1,5], value=new Int16Array(21);
for(let count=1;count<=3;count++){
  value[count]=[0,1,11,45][count];
  value[5*count]=-value[count];
}

// Each column has six colour bits and one leading bit marking its height.
// The seven columns fit exactly in a 49-bit integer. Adding the first colour
// shifts the marker up one bit. The other also fills the old marker with 1.
const bit=Array.from({length:42},(_,i)=>2**(7*(i%7)+5-Math.floor(i/7)));
const emptyKey=bit.slice(35).reduce((a,b)=>a+b,0);

export function createFourBot(windows,order){
  // Use exactly the same 69 winning windows as the referee.
  const paths=Array.from({length:42},()=>[]);
  windows.forEach((path,id)=>path.forEach(cell=>paths[cell].push(id)));
  return function choose(view,level){
    const profile=profiles[level],me=view.you;
    const counts=new Uint8Array(windows.length),next=Int8Array.from([35,36,37,38,39,40,41]);
    let key=emptyKey,remaining=42,evaluation=0;
    function put(col,seat){
      const cell=next[col];
      next[col]-=7;
      remaining--;
      key+=bit[cell]*(seat+1);
      const lines=paths[cell],increment=disc[seat];
      for(let j=0;j<lines.length;j++){
        const id=lines[j],old=counts[id];
        counts[id]=old+increment;
        evaluation+=value[old+increment]-value[old];
      }
    }
    function undo(col,seat){
      const cell=next[col]+=7;
      remaining++;
      key-=bit[cell]*(seat+1);
      const lines=paths[cell],increment=disc[seat];
      for(let j=0;j<lines.length;j++){
        const id=lines[j],old=counts[id];
        counts[id]=old-increment;
        evaluation+=value[old-increment]-value[old];
      }
    }
    function wins(cell,seat){
      const lines=paths[cell],three=3*disc[seat];
      for(let j=0;j<lines.length;j++)if(counts[lines[j]]===three)return true;
      return false;
    }
    for(let i=41;i>=0;i--)if(view.cells[i]!==null)put(i%7,view.cells[i]);
    if(remaining===42&&level>=2)return 3;
    const choices=[];
    let block=-1;
    for(const col of order){
      const cell=next[col];
      if(cell<0)continue;
      if(wins(cell,me))return col;
      if(wins(cell,1-me))block=col;
      // Do not support the opponent's winning square immediately above us.
      if(cell>=7&&wins(cell-7,1-me))continue;
      put(col,me);
      choices.push({col,score:me?-evaluation:evaluation});
      undo(col,me);
    }
    if(block>=0)return block;
    if(!choices.length)return view.moves[randomIndex(view.moves.length)];
    choices.sort((a,b)=>b.score-a.score);
    if(!level||choices.length===1)return pick(choices.slice(0,4));

    const deadline=performance.now()+profile.ms,cache=new Map();
    let nodes=0,stopped=false;
    function search(seat,depth,alpha,beta,ply){
      if(!remaining)return 0;
      if(++nodes>profile.nodes||(nodes%128===0&&performance.now()>=deadline)){
        stopped=true;
        return 0;
      }
      const cached=depth>0?cache.get(key):null;
      if(cached&&cached.depth>=depth){
        if(!cached.bound||(cached.bound>0?cached.score>=beta:cached.score<=alpha))return cached.score;
      }
      let forced=-1,fork=false;
      for(let j=0;j<7;j++){
        const col=order[j],cell=next[col];
        if(cell<0)continue;
        if(wins(cell,seat))return WIN-ply-1;
        if(wins(cell,1-seat)){
          if(forced>=0)fork=true;
          forced=col;
        }
      }
      // Two winning columns cannot both be blocked in a single turn.
      if(fork)return ply+2-WIN;
      if(depth<=0&&(forced<0||depth<=-profile.extra))return seat?-evaluation:evaluation;
      const startAlpha=alpha;
      let best=-WIN,move=-1;
      const first=forced>=0?forced:cached?.move;
      for(let j=first!=null?-1:0;j<7;j++){
        const col=j===-1?first:order[j];
        if(next[col]<0||(j>=0&&col===first))continue;
        put(col,seat);
        const score=-search(1-seat,depth-1,-beta,-alpha,ply+1);
        undo(col,seat);
        if(stopped)return 0;
        if(score>best){best=score;move=col;}
        if(score>alpha)alpha=score;
        if(forced>=0||alpha>=beta)break;
      }
      // Only reuse a cutoff outside the original window in the safe direction.
      if(depth>0&&cache.size<18000){
        const bound=best<=startAlpha?-1:best>=beta?1:0;
        cache.set(key,{depth,bound,score:best,move});
      }
      return best;
    }
    const margin=profile.tolerance;
    for(let depth=2;depth<=Math.min(remaining,profile.depth);depth++){
      const ranked=[];
      let best=-WIN;
      for(const {col} of choices){
        put(col,me);
        const score=-search(1-me,depth-1,-WIN,-best+margin+1,1);
        undo(col,me);
        if(stopped)break;
        ranked.push({col,score});
        best=Math.max(score,best);
      }
      if(stopped)break;
      choices.splice(0,choices.length,...ranked.sort((a,b)=>b.score-a.score));
      if(best>WIN-43)break;
    }
    const best=choices[0].score;
    // A tolerance adds variety to ordinary positions, never to forced wins.
    return pick(choices.filter(c=>c.score>=best-(Math.abs(best)>WIN-43?0:margin)));
  };
}
