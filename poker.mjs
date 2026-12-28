import {randomIndex, shuffledDeck} from './deck.mjs';
// No-limit Texas Hold’em for 2–8 seats. Each suit runs from ace (0) to king (12).
import {scoreHand} from './poker-strategy.mjs';
export {pokerBot} from './poker-strategy.mjs';
const isLive = player => player.inHand && !player.folded;
const canAct = player => isLive(player) && player.stack > 0;
// A withdrawn stack remains on the final ledger but cannot post blinds,
// receive new cards, affect the blind cap or win the tournament.
const funded = p => !p.withdrawn && p.stack > 0;
const copy = state => JSON.parse(JSON.stringify(state));

export function pokerRank(cards) {
  if (!Array.isArray(cards) || cards.length<5 || cards.length>7 ||
      new Set(cards).size!==cards.length || cards.some(card => !Number.isInteger(card) || card<0 || card>51)) {
    throw Error('cards');
  }
  return scoreHand(cards);
}

function nextSeat(state, after, matches) {
  const count = state.players.length;
  for (let step=1;step<=count;step++) {
    const seat = (after+step+count)%count;
    if (matches(state.players[seat])) return seat;
  }
  return -1;
}

function commit(player, amount) {
  const used = Math.min(player.stack, amount);
  player.stack -= used;
  player.bet += used;
  player.total += used;
}

export function pokerStart(ids, {stack=1000, blinds=[10,20], levelEvery=8, button}={}) {
  if (!Array.isArray(ids) || ids.length<2 || ids.length>8 ||
      ids.some(id => typeof id!=='string' || !id) || new Set(ids).size!==ids.length) throw Error('players');
  if (!Number.isSafeInteger(stack) || stack<1 || stack>1e8 ||
      !Array.isArray(blinds) || blinds.length!==2 || !blinds.every(b => Number.isSafeInteger(b) && b>0 && b<=1e8) ||
      blinds[1]<blinds[0] || !Number.isSafeInteger(levelEvery) || levelEvery<0) throw Error('options');
  if (button!==undefined && (!Number.isInteger(button) || button<0 || button>=ids.length)) throw Error('button');
  return pokerNext({
    players: ids.map(id => ({id,stack})), phase:'ready', round:0,
    baseBlinds:blinds, levelEvery, nextButton:button ?? randomIndex(ids.length)
  });
}

export function pokerNext(old) {
  const survivors = old.players.filter(funded).length;
  if (!['ready','finished'].includes(old.phase) || survivors<2) throw Error('next');
  const s=copy(old), previousBig=s.bigSeat;
  if (!s.round) {
    s.button = s.nextButton;
    s.smallSeat = survivors===2 ? s.button : nextSeat(s,s.button,funded);
    s.bigSeat = nextSeat(s,s.smallSeat,funded);
  } else {
    // Advance the big blind over empty seats. A busted prior big blind leaves a dead small blind.
    s.bigSeat = nextSeat(s,previousBig,funded);
    if (survivors===2) {
      s.button = nextSeat(s,s.bigSeat,funded);
      s.smallSeat = s.button;
    } else {
      s.smallSeat = funded(s.players[previousBig]) ? previousBig : -1;
      s.button = (previousBig-1+s.players.length)%s.players.length;
    }
  }
  s.round++;
  const level = s.levelEvery ? Math.floor((s.round-1)/s.levelEvery) : 0;
  const total = s.players.filter(funded).reduce((sum,p) => sum+p.stack, 0);
  const multiplier = 2 ** Math.min(30,level);
  s.small = Math.min(total,s.baseBlinds[0]*multiplier);
  s.big = Math.min(total,s.baseBlinds[1]*multiplier);
  s.deck=shuffledDeck(); s.board=[]; s.shown=[]; s.pots=[];
  s.aggressor=null; s.phase='preflop'; s.turn=null; s.price=s.big; s.step=s.big; s.champion=null;
  for (const p of s.players) {
    p.lastAction=null; p.inHand = funded(p); p.folded=false; p.hole=[]; p.bet=0; p.total=0; p.acted=null;
  }
  const first = nextSeat(s,s.button,funded);
  for (let pass=0;pass<2;pass++) {
    for (let i=0;i<s.players.length;i++) {
      const p=s.players[(first+i)%s.players.length];
      if (p.inHand) p.hole.push(s.deck.pop());
    }
  }
  if (s.smallSeat!==-1) commit(s.players[s.smallSeat],s.small);
  commit(s.players[s.bigSeat],s.big);
  settle(s,s.bigSeat);
  return s;
}

function amountToMatch(s, p) {
  if (s.players.some(q => q!==p && canAct(q))) return s.price;
  const opponents = s.players.filter(q => q!==p && isLive(q));
  return Math.min(s.price, Math.max(0, ...opponents.map(q => q.bet)));
}

function available(s, p) {
  const price=amountToMatch(s,p), owed=Math.max(0,price-p.bet), cap=p.stack+p.bet;
  const reopened = p.acted===null || s.price-p.acted>=s.step;
  const raise = reopened && cap>s.price && s.players.some(q => q!==p && canAct(q));
  return {check:owed===0, call:Math.min(p.stack,owed), fold:true, raise,
    minTo:s.price+s.step, maxTo:cap, allin:cap<=price || raise};
}

export function pokerMove(old, id, move) {
  const s=copy(old), seat=s.turn, p=s.players[seat];
  if (!p || p.id!==id || !canAct(p) || !move) throw Error('turn');
  const actions=available(s,p);
  const before=s.players.reduce((sum,q)=>sum+q.total,0), previousBet=p.bet;
  if (move.type==='fold') {
    p.folded=true;
  } else if (move.type==='check' && actions.check) {
    p.acted=s.price;
  } else if ((move.type==='call' && actions.call>0) ||
             (move.type==='allin' && actions.allin && !actions.raise)) {
    commit(p,actions.call); p.acted=s.price;
  } else if ((move.type==='raise' || move.type==='allin') && actions.raise) {
    const to=move.type==='allin' ? actions.maxTo : move.to;
    if (!Number.isSafeInteger(to) || to<=s.price || to>actions.maxTo ||
        (to<actions.minTo && to!==actions.maxTo)) throw Error('raise');
    const increment=to-s.price;
    if (increment>=s.step) s.step=increment;
    commit(p,to-p.bet); s.price=to; p.acted=to;
  } else throw Error('move');
  const stats=p.reads || (p.reads={decisions:0,overbets:0,faced:0,folds:0});
  stats.decisions++;
  if(actions.call>0)stats.faced++;
  if(move.type==='fold'&&actions.call>0)stats.folds++;
  if(p.bet-previousBet>actions.call){
    s.aggressor=id;
    if(p.bet-previousBet-actions.call>=Math.max(s.big,before+actions.call))stats.overbets++;
  }
  p.lastAction={type:move.type,amount:p.bet-previousBet};
  settle(s,seat);
  return s;
}

function settle(s, start) {
  while (true) {
    const active=s.players.filter(isLive), acting=s.players.filter(canAct);
    if (active.length===1) { finish(s,false); return; }
    const next=nextSeat(s,start,p => canAct(p) && (p.bet<amountToMatch(s,p) || (acting.length>1 && p.acted===null)));
    if (next!==-1) { s.turn=next; return; }
    if (s.board.length===5) { finish(s,true); return; }
    s.deck.pop();  // burn before flop, turn and river
    const count=s.board.length===0 ? 3 : 1;
    for (let i=0;i<count;i++) s.board.push(s.deck.pop());
    s.phase=s.board.length===3 ? 'flop' : s.board.length===4 ? 'turn' : 'river';
    s.aggressor=null; s.price=0; s.step=s.big; start=s.button;
    for (const p of s.players) { p.bet=0; p.acted=null; p.lastAction=null; }
  }
}

function finish(s, showdown) {
  s.phase='finished'; s.turn=null;
  const players=s.players, alive=players.filter(isLive), scores=new Map();
  if (showdown) for (const p of alive) {
    scores.set(p.id,pokerRank([...p.hole,...s.board]));
    s.shown.push(p.id);
  }
  const levels=[...new Set(players.map(p=>p.total).filter(Boolean))].sort((a,b)=>a-b);
  let previous=0;
  for (const level of levels) {
    const paid=players.filter(p=>p.total>=level), amount=(level-previous)*paid.length;
    previous=level;
    let winners;
    if (paid.length===1) winners=paid;  // uncalled excess
    else if (alive.length===1) winners=alive;
    else {
      const eligible=paid.filter(isLive);
      const best=Math.max(...eligible.map(p=>scores.get(p.id)));
      winners=eligible.filter(p=>scores.get(p.id)===best);
    }
    if (!winners.length) throw Error('pot');
    const split=Math.floor(amount/winners.length);
    let odd=amount%winners.length;
    const payouts=[];
    for (let i=1;i<=players.length;i++) {
      const p=players[(s.button+i)%players.length];
      if (!winners.includes(p)) continue;
      const value=split+(odd>0 ? 1 : 0);
      if (odd>0) odd--;
      p.stack+=value; payouts.push({id:p.id,amount:value});
    }
    s.pots.push({amount,winners:payouts,refund:paid.length===1});
  }
  tournamentResult(s);
}

function tournamentResult(s) {
  const contenders=s.players.filter(funded);
  s.champion=contenders.length===1 ? contenders[0].id : null;
  // A departed all-in player can still win the last pot. Do not invent a
  // champion if everybody else has busted, or offer an impossible next deal.
  s.tournamentOver=contenders.length<=1;
}

// Only permanent departures reach this function. Brief radio failures must
// preserve the seat. Keep committed chips and eligible all-ins in the hand.
export function pokerWithdraw(old,ids) {
  if(old.tournamentOver || old.champion ||
     !old.players.some(p=>!p.withdrawn && ids.includes(p.id)))return old;
  const s=copy(old);
  for(const p of s.players)if(ids.includes(p.id))p.withdrawn=true;
  if(s.phase==='finished'){
    tournamentResult(s);
  }else{
    const live=s.players.filter(isLive);
    const leaving=live.find(p=>p.withdrawn && canAct(p));
    if(live.length===2 && leaving && live.some(p=>!p.withdrawn)){
      // End an abandoned heads-up contest without making the other player
      // pay or fold. In a multi-way pot departures fold in turn.
      leaving.folded=true;
      leaving.lastAction={type:'fold',amount:0};
      finish(s,false);
    }
  }
  return s;
}

export function pokerView(s, id) {
  const actor=s.players[s.turn], ended=s.phase==='finished';
  return {
    round:s.round, phase:s.phase, turn:actor?.id??null, button:s.button, smallSeat:s.smallSeat,
    bigSeat:s.bigSeat, small:s.small, big:s.big, board:[...s.board], pot:s.players.reduce((n,p)=>n+p.total,0),
    price:s.price, aggressor:s.aggressor??null, pots:copy(s.pots), champion:s.champion??null,
    players:s.players.map(p=>({
      id:p.id,stack:p.stack,withdrawn:!!p.withdrawn,reads:{...p.reads},lastAction:p.lastAction?{...p.lastAction}:null,inHand:p.inHand,folded:p.folded,bet:p.bet,total:p.total,
      allin:p.inHand && !p.folded && p.stack===0 && !ended,
      hole:p.id===id || (ended && s.shown.includes(p.id)) ? [...p.hole] : p.hole.map(()=>null)
    })),
    actions:actor?.id===id && actor ? available(s,actor) : null
  };
}
