import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rank,suit,isWild,cardPoints,startBurraco,burracoView,burracoMove,
  makeMeld,canPlay,moveError,firstPlay,victoryPoints
} from '../app/src/main/assets/www/burraco.mjs';

const pair=['north','east'], table=[...pair,'south','west'];
const intl='international', classic='classic';
const play=(s,action)=>burracoMove(s,s.players[s.turn],action);
const view=s=>burracoView(s,s.players[s.turn]);
const draw={type:'draw'},take={type:'take'};
const discard=card=>({type:'discard',card});
const meld=(...cards)=>({type:'meld',cards});
const extend=(target,...cards)=>({type:'extend',target,cards});
const open=cards=>makeMeld(cards);
const clean=open([2,3,4,5,6,7,8]);
const dirty=open([2,3,4,104,6,7,8]);

// Small positions keep every contributing card and penalty visible.
function position(hand,overrides={}){
  return {...startBurraco(pair),turn:0,phase:'play',hands:[hand,[26]],
    stock:[33,44,55,66],pile:[23],reserves:[Array.from({length:11},(_,i)=>78+i),Array.from({length:11},(_,i)=>39+i)],
    ...overrides};
}
function inventory(s){
  const cards=[...s.stock,...s.pile,...s.hands.flat(),...s.reserves.flat(),...s.melds.flat().flatMap(m=>m.cards)];
  assert.deepEqual(cards.sort((a,b)=>a-b),Array.from({length:108},(_,i)=>i));
}

test('Burraco deals two real decks to two players or opposite partners, preserving privacy',()=>{
  assert.throws(()=>startBurraco(['a','a']),/minSeats/);
  assert.throws(()=>startBurraco(['a','b','c']),/minSeats/);
  for(const ids of [pair,table]){
    const s=startBurraco(ids);
    inventory(s);
    assert.deepEqual(s.hands.map(h=>h.length),ids.map(()=>11));
    assert.deepEqual(s.reserves.map(h=>h.length),[11,11]);
    assert.equal(s.stock.length,85-11*ids.length);
    assert.equal(s.pile.length,1);
    assert.throws(()=>burracoView(s,'unknown'),/wrong-seat/);
    const original=JSON.stringify(s);
    const d=play(s,draw);
    assert.equal(JSON.stringify(s),original);
    inventory(d);
    for(const [index,id] of ids.entries()){
      const v=burracoView(d,id);
      assert.equal(v.team,index%2);
      assert.deepEqual(v.hand,d.hands[index]);
      assert.equal(v.counts[d.turn],12);
      assert.equal(v.last.card,index===d.turn?s.stock.at(-1):undefined);
      for(const field of ['stock','reserves','hands','state'])assert.ok(!(field in v));
      v.hand.length=0;
      assert.ok(d.hands[index].length>=11);
    }
    assert.throws(()=>play(d,draw),/phase/);
    assert.throws(()=>burracoMove(d,ids[(d.turn+1)%ids.length],discard(0)),/turn/);
    assert.throws(()=>play(d,discard(d.stock[0])),/cards/);
    assert.throws(()=>play(d,meld(...d.stock.slice(0,3))),/cards/);
  }
});

test('Burraco uses physical card points and recognizes duplicates without reusing an ID',()=>{
  assert.deepEqual([0,1,2,6,7,12,52,53,103,104,107].map(cardPoints),[15,20,5,5,10,10,15,20,10,30,30]);
  assert.deepEqual([rank(104),suit(104),rank(53),suit(53),isWild(1),isWild(105)],[0,-1,2,0,true,true]);
  assert.equal(open([4,4,17]),null);
  assert.equal(open([4,56,17]).kind,'set');
  assert.equal(open([104,105,1]),null);
  assert.equal(open([4,56,104,105]),null);
  assert.equal(open([3,16,104,109]),null);
  assert.equal(open([0,13,26,39,52,65,78,91,104]).bonus,150);
});

test('Aces can be high or low without a wrap, and a natural deuce permits one wild',()=>{
  assert.deepEqual(open([0,12,11]).cards,[11,12,0]);
  assert.deepEqual(open([2,0,1]).cards,[0,1,2]);
  assert.equal(open([12,0,1]).start,12); // K, ace, deuce playing the queen
  assert.equal(open([12,0,2]),null);
  assert.equal(open([11,12,0,52]),null);
  assert.equal(open([2,16,4]),null);
  assert.equal(open([2,3,4,104,105]),null);
  assert.equal(open([1,2,3,4,5,6,7]).bonus,200);
  assert.equal(open([1,2,3,4,104,6,7]).wild,104);
  assert.equal(open([1,14,2]).wild,14);
  assert.equal(open([2,3,4,14,6,7,8,9]).bonus,100);
  assert.equal(open([1,2,3,4,5,6,7,8,104]).bonus,150);
  assert.equal(makeMeld([104,...clean.cards],intl).bonus,100);
  assert.equal(open([...Array.from({length:13},(_,i)=>i),104]).cards.length,14);
});

test('Wild replacement does not return the wild to the hand, or move a pinned deuce arbitrarily',()=>{
  const existing=open([2,3,1,5]);
  assert.deepEqual(existing.cards,[2,3,1,5]);
  assert.equal(existing.wild,1);
  assert.equal(makeMeld([104],classic,existing),null);
  const completed=makeMeld([4],classic,existing);
  assert.deepEqual(completed.cards,[1,2,3,4,5]);
  assert.equal(completed.wild,null);
  const existingJoker=open([3,4,104,6]);
  const next=makeMeld([5],classic,existingJoker);
  assert.deepEqual(next.cards,[104,3,4,5,6]);
  assert.equal(next.wild,104);
  assert.equal(makeMeld([5,6],classic,existingJoker),null);
});

test('International forbids sets except aces and threes, and requires opening on pickup',()=>{
  for(const r of [0,2])assert.equal(makeMeld([r,r+13,r+26],intl).kind,'set');
  const illegal=position([5,18,31,9],{variant:intl});
  assert.equal(moveError(view(illegal),meld(5,18,31)),'onlyA3');
  const empty=position([5,18,31],{phase:'draw',variant:intl,pile:[10]});
  assert.equal(moveError(view(empty),take),'needPlay');
  assert.ok(canPlay(view(empty),draw));
  const held=position([0,13,26,9],{phase:'draw',variant:intl,pile:[19]});
  const picked=play(held,take);
  assert.equal(picked.required,true);
  assert.throws(()=>play(picked,discard(9)),/needPlay/);
  const opened=play(picked,firstPlay(view(picked)));
  assert.equal(opened.required,false);
  assert.equal(view(opened).melds[0].length,1);
  assert.ok(canPlay(view(opened),discard(9)));
  const attach=position([42,51],{phase:'draw',variant:intl,pile:[9],melds:[[clean],[]]});
  const joined=play(attach,take);
  assert.deepEqual(firstPlay(view(joined)),extend(0,9));
  assert.equal(play(joined,extend(0,9)).required,false);
});

test('A single picked card cannot immediately be discarded without a physical twin',()=>{
  const picked=play(position([2,3,4],{phase:'draw',pile:[23]}),take);
  assert.equal(view(picked).blocked,23);
  assert.throws(()=>play(picked,discard(23)),/blocked/);
  assert.throws(()=>play(picked,meld(2,3,4)),/blocked/);
  const twin=play(position([2,3,4,75],{phase:'draw',pile:[23]}),take);
  assert.ok(canPlay(view(twin),discard(23)));
  const multi=play(position([2,3,4],{phase:'draw',pile:[23,24]}),take);
  assert.ok(canPlay(view(multi),discard(24)));
  // A blocked singleton may remain temporarily if it can be attached directly.
  const link=play(position([2,3,4],{phase:'draw',pile:[5]}),take);
  const almost=play(link,meld(2,3,4));
  assert.deepEqual(firstPlay(view(almost)),extend(0,5));
  assert.ok(play(almost,extend(0,5)).last.pot);
});

test('Reserve taken directly continues the turn, reserve taken by discard passes the turn',()=>{
  const s=position([2,3,4]);
  const direct=play(s,meld(2,3,4));
  assert.equal(direct.turn,0);
  assert.equal(direct.phase,'play');
  assert.deepEqual(direct.hands[0],s.reserves[0]);
  assert.deepEqual(direct.pots,[true,false]);
  assert.equal(direct.reserves.length,1);
  assert.equal(direct.last.pot,true);
  assert.throws(()=>play(direct,draw),/phase/);
  const delayed=play(position([104]),discard(104));
  assert.equal(delayed.turn,1);
  assert.equal(delayed.phase,'draw');
  assert.deepEqual(delayed.pots,[true,false]);
  assert.equal(delayed.hands[0].length,11);
});

test('Only a matching team can extend a meld and the pot belongs to both partners',()=>{
  const s=position([],{players:table,hands:[[15],[42],[9,10],[45]],turn:2,pots:[true,false],melds:[[clean],[open([21,22,23])]]});
  assert.equal(view(s).team,0);
  assert.equal(moveError(view(s),extend(1,9)),'invalidMeld');
  assert.equal(moveError(view(s),extend(0,9,10)),'keepDiscard');
  const next=play(s,extend(0,9));
  assert.equal(next.melds[0][0].cards.length,8);
  assert.equal(next.melds[1][0].cards.length,3);
  assert.equal(s.melds[0][0].cards.length,7);
  const closed=play(next,discard(10));
  assert.equal(closed.result.closedBy,'south');
  assert.equal(closed.result.details[0].hand,5);
  assert.equal(closed.result.details[1].hand,10);
  assert.equal(closed.result.details[1].pot,100);
  assert.equal(closed.result.details[0].close,100);
});

test('Close needs a discard, non-wild final card, a reserve and a qualifying burraco',()=>{
  const closing={pots:[true,false],melds:[[dirty],[]]};
  assert.throws(()=>play(position([9],{pots:[true,false]}),discard(9)),/needBurraco/);
  assert.throws(()=>play(position([9],{...closing,variant:intl}),discard(9)),/needClean/);
  for(const c of [1,105])assert.throws(()=>play(position([c],closing),discard(c)),/wildEnd/);
  const last=position([8,10],{variant:intl,pots:[true,false],melds:[[open([2,3,4,5,6,7])],[]]});
  assert.equal(moveError(view(last),extend(0,8,10)),'invalidMeld');
  const finished=play(play(last,extend(0,8)),discard(10));
  assert.deepEqual(finished.result.details[0],{cards:45,bonus:200,close:100,hand:0,pot:0});
  assert.deepEqual(finished.result.points,[345,-115]);
  assert.throws(()=>play(finished,draw),/turn/);
  const classicDone=play(position([9],{...closing,totals:[1850,1800]}),discard(9));
  assert.equal(classicDone.matchDone,true);
  assert.equal(classicDone.result.vp,null);
});

test('An exhausted stock and repeated discard exchanges end hands without a closing bonus',()=>{
  const lastDraw=play(position([3],{phase:'draw',stock:[10,11,12]}),draw);
  assert.equal(lastDraw.result,null);
  const end=play(lastDraw,discard(12));
  assert.equal(end.result.reason,'stock');
  assert.equal(end.result.closedBy,null);
  assert.deepEqual(end.result.points,[-5,-15]);
  let s=position([],{phase:'draw',hands:[[3],[5]],pile:[6]});
  for(let turn=0;turn<4;turn++){
    const c=view(s).hand[0];s=play(play(s,take),discard(c));
  }
  assert.equal(s.result.reason,'stall');
  assert.equal(s.result.closedBy,null);
});

test('Three international deals rotate dealer and use the F.I.Bur. match-point thresholds',()=>{
  let s=startBurraco(table,intl);
  for(let n=1;n<=3;n++){
    const dealer=s.dealer;
    const played=play({...s,phase:'play',turn:0,hands:[[9],[15],[31],[44]],melds:[[clean],[]],pots:[true,true]},discard(9));
    assert.equal(played.number,n);
    assert.equal(played.matchDone,n===3);
    if(n===3){
      assert.deepEqual(played.result.vp,victoryPoints(played.totals));
      break;
    }
    const next=startBurraco(table,intl,played);
    assert.equal(next.dealer,(dealer+1)%4);
    assert.deepEqual(next.totals,played.totals);
    inventory(next);s=next;
  }
  for(const [diff,expected] of [[0,10],[50,10],[55,11],[150,11],[155,12],[505,15],[1000,17],[1005,18],[1500,19],[1505,20]]){
    assert.deepEqual(victoryPoints([diff,0]),[expected,20-expected]);
    assert.deepEqual(victoryPoints([0,diff]),[20-expected,expected]);
  }
});
