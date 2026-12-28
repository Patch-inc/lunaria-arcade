import test from 'node:test';
import assert from 'node:assert/strict';
import {pokerStart, pokerNext, pokerMove, pokerView, pokerRank, pokerBot} from '../app/src/main/assets/www/poker.mjs';

const cards = notation => notation.split(' ').map(token =>
  'A23456789TJQK'.indexOf(token[0]) + 13 * 'cdhs'.indexOf(token[1]));
const category = notation => Math.floor(pokerRank(cards(notation))/15**5);
const basic = (ids, options={}) => pokerStart(ids,{button:0,levelEvery:0,...options});
const current = state => state.players[state.turn].id;
const play = (state, type, to) => pokerMove(state, current(state), {type,to});

test('ranks all categories, picks the best five of seven and handles the ace-low straight', () => {
  const examples=['As Kd 9c 8h 4d','5d 5h As Th 4d','3h 3s 4c 4d Qc','2h 2s 2c 6s 8c','Ad 2h 3c 4s 5d',
    'Qh Th 7h 4h 2h','3c 3h 3d 9c 9s','Ac Ah Ad As 5s','9c 8c 7c 6c 5c'];
  assert.deepEqual(examples.map(category),[0,1,2,3,4,5,6,7,8]);
  assert.ok(pokerRank(cards('Ad 2h 3c 4s 5d'))<pokerRank(cards('2d 3h 4c 5s 6d')));
  assert.equal(pokerRank(cards('As Ks Qs Js Ts 2c 3d')),pokerRank(cards('As Ks Qs Js Ts 2s 9c')));
  assert.ok(pokerRank(cards('As Ac Ad 5d 5s 5c 2c'))>pokerRank(cards('5d 5h 5s Ah As 2d 3s')));
  assert.throws(()=>pokerRank(cards('Ac Ac Qs 5h 6h')),/cards/);
});

test('a table uses 2–8 distinct seats; heads-up button posts small, acts first preflop and last afterwards', () => {
  assert.throws(()=>basic(['A']),/players/);
  assert.throws(()=>basic(['A','A']),/players/);
  assert.throws(()=>basic('ABCDEFGHI'.split('')),/players/);
  let s=basic(['A','B']);
  assert.deepEqual([current(s),s.smallSeat,s.bigSeat],['A',0,1]);
  assert.deepEqual(s.players.map(p=>p.bet),[10,20]);
  s=play(s,'call'); assert.equal(current(s),'B');
  s=play(s,'check'); assert.deepEqual([current(s),s.phase],['B','flop']);
  assert.equal(s.board.length,3);
  s=play(s,'fold');
  assert.equal(s.phase,'finished');
  assert.deepEqual(pokerView(s,'B').players[0].hole,[null,null]);
  s=pokerNext(s);
  assert.deepEqual([current(s),s.smallSeat,s.bigSeat],['B',1,0]);
});

test('the deck has 52 distinct cards, no external mutation, private hands stay private except at showdown', () => {
  const s=basic(['A','B','C']);
  assert.equal(new Set([...s.deck,...s.players.flatMap(p=>p.hole)]).size,52);
  const publicView=pokerView(s,'unknown');
  assert.ok(!('deck' in publicView));
  assert.equal(publicView.actions,null);
  for(const p of publicView.players) assert.deepEqual(p.hole,[null,null]);
  const self=pokerView(s,'A');
  const original=s.players[0].hole[0];self.players[0].hole[0]=999;
  assert.equal(s.players[0].hole[0],original);
  assert.throws(()=>pokerMove(s,'C',{type:'fold'}),/turn/);
  assert.equal(pokerMove(s,'A',{type:'fold'}).players[0].folded,true);
  assert.equal(s.players[0].folded,false);
  assert.throws(()=>pokerNext(s),/next/);
});

test('enforces minimum raises and rejects checks facing a bet', () => {
  let s=basic(['A','B','C']);
  for(const to of [21,38,39,1001,40.5,NaN])assert.throws(()=>play(s,'raise',to),/raise/);
  assert.throws(()=>play(s,'check'),/move/);
  s=play(s,'raise',45);
  const a=pokerView(s,current(s)).actions;
  assert.equal(a.minTo,70);
  assert.equal(a.call,35);
});

test('a single short all-in does not reopen a raise, but cumulative full action does', () => {
  function fixture(lastTo) {
    let s=basic(['A','B','C','D']);
    s.players[1].stack=150-s.players[1].bet;
    s.players[2].stack=lastTo-s.players[2].bet;
    // D opens 100, A calls, B shoves 150, C shoves more with a short raise.
    s=play(s,'raise',100);s=play(s,'call');s=play(s,'allin');s=play(s,'allin');
    return s;
  }
  let s=fixture(190);
  assert.equal(current(s),'D');
  assert.equal(s.step,80); // original increment from 20 to 100
  assert.equal(pokerView(s,'D').actions.raise,true);
  s=fixture(175);
  assert.equal(pokerView(s,'D').actions.raise,false);
  assert.throws(()=>play(s,'raise',400),/move/);
  const called=play(s,'call');
  assert.equal(pokerView(called,'A').actions.raise,false);
});

function finishFixture(stacks,hands,board,button,folded=[]) {
  const ids=stacks.map((x,i)=>String.fromCharCode(65+i));
  const s=basic(ids);
  Object.assign(s,{phase:'river',price:0,step:20,board:cards(board),turn:0,button});
  s.players.forEach((p,i)=>Object.assign(p,{
    total:stacks[i],bet:0,stack:i===0?30:i===1?30:0,hole:cards(hands[i]),
    acted:i===0?null:0,folded:folded.includes(i)
  }));
  return play(s,'check');
}

test('side pots have distinct eligible players and uncalled excess is refunded', () => {
  const s=finishFixture([60,80,120],['As Ah','Qs Qh','Ts 6h'],'2c 7h 9s Jd 4c',2);
  assert.equal(s.phase,'finished');
  assert.deepEqual(s.pots.map(p=>p.amount),[180,40,40]);
  assert.deepEqual(s.pots.map(p=>p.refund),[false,false,true]);
  assert.deepEqual(s.players.map(p=>p.stack),[210,70,40]);
  assert.deepEqual(pokerView(s,'A').players[1].hole,cards('Qs Qh'));
});

test('a tied pot assigns odd chips left of the button; folded cards remain hidden', () => {
  const s=finishFixture([1,1,1],['As Kh','Ad Ks','3s 4d'],'2c 7h 9s Jd 4c',0,[2]);
  assert.deepEqual(s.players.map(p=>p.stack),[31,32,0]);
  assert.deepEqual(pokerView(s,'A').players[2].hole,[null,null]);
});

test('all-in blinds always deal the complete board, tournament ends when one stack survives', () => {
  let s=basic(['A','B'],{stack:8,blinds:[10,20]});
  for(let hand=0;hand<200 && !s.champion;hand++){
    assert.equal(s.phase,'finished');assert.equal(s.board.length,5);
    s=pokerNext(s);
  }
  assert.ok(s.champion);
  assert.throws(()=>pokerNext(s),/next/);
  const reset=basic(['A','B'],{stack:1000});
  assert.deepEqual(reset.players.map(p=>p.stack+p.total),[1000,1000]);
  assert.equal(reset.round,1);
});

test('dead small blind and transition to heads-up keep the next big blind clockwise', () => {
  let t=basic(['A','B','C','D'],{button:0});
  t.phase='finished';t.players.forEach((p,i)=>{p.stack=i===2?0:300;});
  const s=pokerNext(t);
  assert.deepEqual([s.smallSeat,s.bigSeat],[-1,3]);
  s.phase='finished';s.players.forEach((p,i)=>{p.stack=i===0||i===3?300:0;});
  const hu=pokerNext(s);
  assert.deepEqual([hu.button,hu.smallSeat,hu.bigSeat],[3,3,0]);
});

test('bot tables reach a champion with chip conservation, no deadlocks and no leaked cards for 2–8 seats', () => {
  let seed=468, hands=0, actions=0;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let count=2;count<=8;count++) for(let sim=0;sim<5;sim++) {
    let s=basic(Array.from({length:count},(_,i)=>String.fromCharCode(65+i)),{stack:300,levelEvery:4});
    while(true) {
      hands++;
      for(let step=0;s.phase!=='finished';step++){
        assert.ok(step<500);const id=current(s),v=pokerView(s,id);
        assert.ok(v.actions);
        for(const p of v.players)if(p.id!==id)assert.ok(p.hole.every(c=>c===null));
        s=pokerMove(s,id,pokerBot(v,rng));actions++;
        assert.equal(s.players.reduce((n,p)=>n+p.stack+(s.phase==='finished'?0:p.total),0),count*300);
      }
      if(s.champion)break;
      assert.ok(s.round<300);
      s=pokerNext(s);
    }
  }
  assert.ok(hands>=35&&actions>=35);
});

function riverDecision(hole,reads={},options={}){
  const guest={id:'human',inHand:true,bet:900,total:1000,stack:0,reads,
    get hole(){throw Error('opponent cards are private')}};
  return {board:cards('Kd Jc 8d 4s 2c'),big:20,turn:'cpu',button:0,price:900,aggressor:'human',
    players:[{id:'cpu',inHand:true,hole:cards(hole),bet:0,total:100,stack:1000},guest],
    actions:{call:900,raise:false,check:false},...options};
}
test('heads-up bot widens a river call against a frequent overbettor but still discards air',()=>{
  const reads={decisions:20,overbets:16};
  assert.equal(pokerBot(riverDecision('3c 3h'),()=>.5).type,'fold');
  assert.equal(pokerBot(riverDecision('3c 3h',reads),()=>.5).type,'call');
  assert.equal(pokerBot(riverDecision('6c 3h',reads),()=>.5).type,'fold');
  assert.equal(pokerBot(riverDecision('Ks Kh'),()=>.5).type,'call');
});
test('the same missed draw in position can bluff or check; hole cards stay private',()=>{
  const v=riverDecision('6c 3h',{}, {price:0,actions:{call:0,raise:true,check:true,minTo:20,maxTo:1000}});
  v.players[1].bet=0;
  assert.equal(pokerBot(v,()=>.04).type,'raise');
  assert.deepEqual(pokerBot(v,()=>.92),{type:'check'});
});
test('an all-in on a shared royal flush is called',()=>{
  const v=riverDecision('6c 3h',{}, {board:cards('As Ks Qs Js Ts')});
  assert.equal(pokerBot(v,()=>.5).type,'call');
});
test('public reads carry over and uncalled excess is a refund',()=>{
  let s=basic(['A','B']);
  s=play(s,'raise',220);
  s=play(s,'fold');
  assert.deepEqual(s.pots.map(p=>[p.amount,p.refund]),[[40,false],[200,true]]);
  assert.equal(pokerView(s,'B').players[0].reads.overbets,1);
  assert.deepEqual(pokerView(s,'B').players[0].hole,[null,null]);
  assert.equal(pokerView(pokerNext(s),'B').players[1].reads.folds,1);
});
