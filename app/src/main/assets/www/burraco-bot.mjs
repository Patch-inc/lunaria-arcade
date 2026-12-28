import {rank,suit,isWild,cardPoints,makeMeld,canPlay,firstPlay,takeView} from './burraco.mjs';

// The bot only receives the same projection as a seated player. In particular
// it never looks in the stock, either reserve or even its partner's hand.
const canGroup = (v,r) => r!==2 && r>0 && (v.variant==='classic'||r===1||r===3);
const ready = (v,m) => m.bonus >= (v.variant==='international'?200:100);
const sameSuit = (a,b) => suit(a)===suit(b);
function distance(a,b) {
  const x=rank(a),y=rank(b);
  return x===1||y===1?Math.min(Math.abs(x-y),14-Math.max(x,y)):Math.abs(x-y);
}
function stakes(v,level) {
  const opp=1-v.team;
  const opponents=v.counts.filter((_,seat)=>seat%2===opp);
  const partner=v.counts[v.you^2];
  const othersClose=v.pots[opp] && v.melds[opp].some(m=>ready(v,m)) && Math.min(...opponents)<=3;
  const partnerClose=partner!=null && v.players.length===4 && partner<=2 && v.pots[v.team] && v.melds[v.team].some(m=>ready(v,m));
  const urgent=othersClose||partnerClose||v.stockCount<=7;
  return {level,urgent,othersClose,opponentSize:Math.min(...opponents),international:v.variant==='international',pairs:v.players.length===4};
}

// Compare complete layouts of this turn, including which card can safely be
// discarded. A committed wildcard is expensive before the race to go out.
function runway(m,info) {
  if(!m || m.bonus)return 0;
  let points=[0,0,0,7,16,30,53][m.cards.length]||0;
  if(m.kind==='set')points*=.72;
  if(m.wild!=null)points*=info.international ? .19 : .60;
  return points;
}
function gain(info,cards,meld,base) {
  const old=base?.bonus||0;
  let score=meld.bonus-old + runway(meld,info)-runway(base,info);
  for(const c of cards) {
    score+=6+cardPoints(c)*(info.urgent?1.12:.38);
    if(isWild(c) && c===meld.wild)score-=info.urgent?6:30;
  }
  if(meld.wild!=null && base && base.wild==null) {
    // Don't dirty the only convincing route to a pure burraco.
    if(!base.bonus && !info.urgent)score-=info.international?58:14;
    if(base.bonus>=200 && meld.bonus<200)score-=100;
  }
  if(!base && info.pairs && meld.kind==='run')score+=4;
  return score;
}

function usefulWilds(hand) {
  // Conserving a suited deuce that could take its natural position may be
  // decisive; jokers have no equivalent second use.
  const value=c=>rank(c)===0?0:1+hand.filter(x=>sameSuit(c,x)&&[1,3,4].includes(rank(x))).length;
  return hand.filter(isWild).sort((a,b)=>value(a)-value(b));
}
function possibilities(v,info) {
  const melds=v.melds[v.team],hand=v.hand,options=[];
  const bit=new Map(hand.map((c,i)=>[c,1n<<BigInt(i)]));
  const mask=cards=>cards.reduce((bits,c)=>bits|bit.get(c),0n);
  const wilds=usefulWilds(hand);
  const ranks=Array.from({length:14},()=>[]);
  const faces=Array.from({length:4},()=>Array(15).fill(null));
  for(const c of hand)if(rank(c)) {
    const r=rank(c),s=suit(c);
    // Equivalent faces can be interchanged, except for a sole pickup which
    // we would rather put on the table than keep for the final discard.
    if(faces[s][r]==null || v.blocked===c)faces[s][r]=c;
    if(r===1)faces[s][14]=faces[s][1];
    if(r!==2)ranks[r].push(c);
  }

  const seen=new Set();
  function add(cards,target=-1) {
    const bits=mask(cards),base=melds[target];
    const key=(bits<<8n)+BigInt(target+1);
    if(seen.has(key))return false;
    seen.add(key);
    const meld=makeMeld(cards,v.variant,base);
    if(!meld)return false;
    const action=base?{type:'extend',target,cards}:{type:'meld',cards};
    if(!canPlay(v,action))return false;
    // Once a group is opened, matching extras belong to that same group.
    const group=meld.kind==='set'?rank(meld.cards[0]):0;
    const resource=base?1n<<BigInt(target+14):group?1n<<BigInt(group):0n;
    options.push({bits,resource,action,score:gain(info,cards,meld,base),
      qualify:Number(ready(v,meld))-Number(!!base && ready(v,base))});
    return true;
  }
  // Enumerate natural runs and single-gap runs, considering the ace at both
  // ends without wrapping. The rules engine resolves the deuce's exact role.
  for(const col of faces) {
    for(let start=1;start<=12;start++) {
      const row=[];
      let holes=0;
      for(let end=start;end<=14;end++) {
        const c=col[end];
        if(c==null)holes++;
        else if(!row.includes(c))row.push(c);
        else break;
        if(holes>1 || holes>0 && !wilds.length)break;
        if(end-start<2)continue;
        if(!holes)add(row.slice());
        else for(const wild of wilds.slice(0,4))if(!row.includes(wild))add([...row,wild]);
      }
    }
  }

  for(let r=1;r<=13;r++) {
    const group=ranks[r];
    if(!canGroup(v,r)||group.length<2 || melds.some(m=>m.kind==='set'&&m.cards.some(c=>rank(c)===r)))continue;
    // Consider subsets: a seven in a set might be the missing link in a run.
    function subsets(from,parts) {
      if(parts.length>=3)add(parts);
      if(parts.length>=2 && (parts.length===2 || parts.length>=6 || hand.length-parts.length<=2 || info.urgent))
        for(const c of wilds.slice(0,3))add([...parts,c]);
      for(let i=from;i<group.length;i++)subsets(i+1,[...parts,group[i]]);
    }
    subsets(0,[]);
  }
  // Grow an existing play at either end. Batch additions into one visible
  // action and explore replacing a wildcard before extending the next end.
  for(let i=0;i<melds.length;i++) {
    const base=melds[i],anchor=base.cards.find(c=>!isWild(c));
    const pool=hand.filter(c=>!isWild(c)&&(base.kind==='run'?sameSuit(c,anchor):rank(c)===rank(anchor)));
    pool.push(...wilds.slice(0,4));
    if(base.kind==='run')for(const c of wilds)if(sameSuit(c,anchor)&&!pool.includes(c))pool.push(c);
    const queue=[[]];
    for(let j=0;j<queue.length && j<64;j++){
      const batch=queue[j];
      for(const c of pool)if(!batch.includes(c)){
        const cards=[...batch,c];
        if(add(cards,i))queue.push(cards);
      }
    }
  }
  return options.sort((a,b)=>b.score-a.score);
}

// Taking the entire pile can give the other team a finished run even if
// the proposed discard doesn't fit their meld by itself. Try the visible
// additions in either order. Natural cards go first to preserve clean runs.
function grow(m,pile,variant) {
  while(m.bonus<200) {
    let next;
    for(const c of pile) {
      if(m.cards.includes(c))continue;
      next=makeMeld([c],variant,m);
      if(next)break;
    }
    if(!next)break;
    m=next;
  }
  return m;
}
function bridge(m,c) {
  if(m.kind!=='run'||m.bonus||isWild(c)||!sameSuit(c,m.cards.find(x=>!isWild(x))))return 0;
  const gap=r=>Math.max(m.start-r,r-m.start-m.cards.length+1);
  const d=rank(c)===1?Math.min(gap(1),gap(14)):gap(rank(c));
  return d===2?(m.cards.length>=5?12:5):0;
}
function exposure(v,info) {
  const other=v.melds[1-v.team],pile=v.pile.slice().sort((a,b)=>isWild(a)-isWild(b));
  const prepared=other.map(base=>({base,extended:grow(base,pile,v.variant)}));
  const setRanks=new Set(other.filter(m=>m.kind==='set').map(m=>rank(m.cards[0])));
  return c=>{
    let risk=isWild(c)?110:0;
    for(const {base,extended} of prepared) {
      // Only charge the *additional* bonus enabled by this discard.
      const next=makeMeld([c],v.variant,extended)||
        (extended!==base&&makeMeld([c],v.variant,base));
      if(next) {
        const after=grow(next,pile,v.variant);
        risk=Math.max(risk,29+Math.max(0,after.bonus-extended.bonus)*.55+
          (after.cards.length===6?17:0)+(info.othersClose?62:0));
      }else risk=Math.max(risk,bridge(extended,c));
    }
    if(pile.length<2||isWild(c))return risk;
    // A new group needs two compatible cards from the pile. Restrict
    // candidates to nearby ranks, then let the rules engine decide.
    const group=canGroup(v,rank(c))&&!setRanks.has(rank(c));
    const near=pile.filter(x=>isWild(x)||(group&&rank(x)===rank(c))||
      (sameSuit(c,x)&&distance(c,x)<=2));
    for(let i=1;i<near.length;i++)for(let j=0;j<i;j++) {
      const trio=makeMeld([c,near[i],near[j]],v.variant);
      if(!trio||trio.kind==='set'&&!group)continue;
      const bonus=pile.length>=6?grow(trio,pile,v.variant).bonus:0;
      risk=Math.max(risk,23+bonus*.55+(info.othersClose?40:0));
      if(pile.length<6||bonus===200)return risk;
    }
    return risk;
  };
}

// Value keeping connected cards over isolated high cards. Estimate danger from
// visible opponent melds and from combinations exposed in the discard pile.
function discardProfile(v,info) {
  const hand=v.hand,discard=v.pile;
  // Beginners organise their own hand. Regular players know direct
  // attachments, experts also anticipate what the whole pile enables.
  const feed=info.level===2?exposure(v,info):c=>{
    if(isWild(c))return 110;
    if(info.level===0)return 0;
    return v.melds[1-v.team].some(m=>makeMeld([c],v.variant,m))?30:0;
  };
  const visible=Array(14).fill(0);
  for(const c of discard.concat(...v.melds.flat().map(m=>m.cards)))visible[rank(c)]++;
  function link(a,b) {
    if(isWild(a)||isWild(b)) {
      const two=rank(a)===2?a:b,c=two===a?b:a;
      return rank(two)===2 && sameSuit(two,c) && (rank(c)===3||rank(c)===1)?3:0;
    }
    const group=rank(a)===rank(b)&&canGroup(v,rank(a));
    if(group) return visible[rank(a)]>4?1:3.8;
    if(!sameSuit(a,b))return 0;
    const d=distance(a,b);
    return d===1?6:d===2?3:0;
  }
  return hand.map((c,i)=>{
    const points=cardPoints(c);
    let danger=feed(c);
    const connections=discard.map(d=>link(c,d)).sort((a,b)=>b-a);
    danger+=.55*(connections[0]||0)+(connections[1]||0);
    const onTable=visible[rank(c)];
    if(onTable>3 && danger<20)danger-=2.2;
    // Do not break our best clean run just because the connecting card
    // hasn't arrived yet. Count a reachable ace at either end of the run.
    let potential=0;
    for(const m of v.melds[v.team])potential=Math.max(potential,bridge(m,c));
    const keep=potential+(isWild(c)?(info.urgent?-3:20):0)-points*(info.urgent ? .68 : .16);
    const legal=c!==v.blocked;
    return {i,c,keep,danger,legal,bonds:hand.map(d=>d===c?0:link(c,d))};
  });
}
function evaluate(view,info,node) {
  const hasPot=view.pots[view.team],n=node.left.length;
  if(!n)return hasPot?null:{...node,total:node.score+300,finish:'direct',remains:0};
  if(view.required && !node.first)return null;
  let discard=null,discardValue=-Infinity,keep=0,wilds=0;
  for(const entry of node.left) {
    if(isWild(entry.c))wilds++;
    let bonds=0;
    for(const other of node.left)bonds+=entry.bonds[other.i];
    bonds=Math.min(13,bonds);
    keep+=entry.keep+bonds*.5;
    if(!entry.legal || (hasPot && n===1 && (!node.qualified||isWild(entry.c))))continue;
    const score=-entry.keep-bonds-entry.danger;
    if(score>discardValue){discardValue=score;discard=entry;}
  }
  if(!discard)return null;
  const move=node.first||{type:'discard',card:discard.c};
  if(n===1) {
    if(hasPot)return {...node,first:move,total:node.score+600,finish:'close',remains:0};
    return {...node,first:move,total:node.score+234-Math.min(95,discard.danger),finish:'pot',remains:0};
  }
  // Hoarding a fistful of wilds creates dead hands and a large penalty
  // if the other team goes out. Always try to retain a legal closing card.
  const spares=wilds-Number(isWild(discard.c));
  const penalty=Math.max(0,spares-2)*43 + (spares===n-1?18:0)+
    (hasPot && n===2 && !node.qualified && !info.urgent?9:0);
  return {...node,first:move,total:node.score+keep+discardValue-penalty,finish:null,remains:n-1};
}
function bestPlan(view,info) {
  const choices=possibilities(view,info),profile=discardProfile(view,info);
  const root={spent:0n,used:0n,score:0,qualified:view.melds[view.team].filter(m=>ready(view,m)).length,
    left:profile,first:null,from:0};
  let best=evaluate(view,info,root);
  // A bounded beam explores disjoint combinations, instead of greedily
  // committing the largest group and stranding cards in two shorter runs.
  const width=[1,8,view.hand.length>18?12:32][info.level];
  let layer=[root],budget=[70,520,1700][info.level];
  while(layer.length && budget>0) {
    const next=[];
    for(const node of layer) {
      for(let j=node.from;j<choices.length&&budget>0;j++) {
        const op=choices[j];
        if((node.spent&op.bits)||(node.used&op.resource))continue;
        budget--;
        const left=node.left.filter(e=>!op.action.cards.includes(e.c));
        const child={spent:node.spent|op.bits,used:node.used|op.resource,left,
          qualified:node.qualified+op.qualify,score:node.score+op.score,
          first:node.first||op.action,from:j+1};
        const plan=evaluate(view,info,child);
        if(plan && (!best||plan.total>best.total))best=plan;
        if(left.length>0&&j+1<choices.length)next.push(child);
      }
    }
    if(info.level===0)break;
    layer=next.sort((a,b)=>b.score-a.score).slice(0,width);
  }
  return best;
}

function drawDecision(v,info) {
  const draw={type:'draw'},take={type:'take'};
  if(!v.pile.length||!canPlay(v,take))return draw;
  if(!canPlay(v,draw))return take;
  // Compare the entire pile to what can already be achieved without it.
  // Single-card collection cannot be used to pass the same discard back.
  const after=takeView(v);
  const pickup=bestPlan(after,info);
  if(!pickup)return draw;
  if(pickup.finish)return take;
  const baseline=bestPlan({...v,phase:'play',blocked:null,required:false},info);
  const burden=Math.max(0,pickup.remains-(baseline?.remains??v.hand.length)-1);
  // Deny the other team an immediate burraco when that costs just one
  // manageable card. Never do this at the price of an equally risky gift.
  if(info.level===2 && !v.stall && !burden && v.pile.length===1 && info.opponentSize<=4 &&
      v.melds[1-v.team].some(m=> {
        const upgrade=makeMeld(v.pile,v.variant,m);
        return upgrade && upgrade.bonus>m.bonus && (pickup.first.type!=='discard' ||
          !v.melds[1-v.team].some(base=>makeMeld([pickup.first.card],v.variant,base)));
      }))return take;
  // Prefer a blind draw to repeatedly cycling the pile without playing.
  if(pickup.first.type==='discard' && (v.stall>0||!v.pile.some(isWild)))return draw;
  const charge=(info.urgent?18:8)*burden + (v.pots[v.team]?10:6);
  return pickup.total-(baseline?.total??0)>charge?take:draw;
}
export function burracoBot(view,level=2) {
  if(view.phase==='finished' || view.turn!==view.players[view.you])return null;
  const info=stakes(view,level);
  if(view.phase==='draw')return drawDecision(view,info);
  const plan=bestPlan(view,info);
  if(plan?.first && canPlay(view,plan.first))return plan.first;
  const backup=firstPlay(view);
  if(backup)return backup;
  const card=view.hand.find(card=>canPlay(view,{type:'discard',card}));
  return card==null?null:{type:'discard',card};
}
