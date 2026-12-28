import test from 'node:test';
import assert from 'node:assert/strict';
import {startBurraco,burracoView,burracoMove,makeMeld,canPlay,isWild} from '../app/src/main/assets/www/burraco.mjs';
import {burracoBot} from '../app/src/main/assets/www/burraco-bot.mjs';

const cards=s=>s?s.split(' ').map(token=>token[0]==='*'?104+Number(token[1]||0):
 'A23456789TJQK'.indexOf(token[0])+13*'cdhs'.indexOf(token[1])+(token[2]?52:0)):[];
function situation(hand,{own=[],other=[],variant='classic',phase='play',pile='',pots=[false,false],
    stockCount=44,counts=[9,8],blocked=null,required=false}={}) {
  const players='ABCD'.slice(0,counts.length).split(''),mine=cards(hand);
  const melds=[own,other].map(team=>team.map(s=>{
    const meld=makeMeld(cards(s),variant);
    assert.ok(meld,s);
    return meld;
  }));
  const all=mine.concat(...melds.flat().map(m=>m.cards),cards(pile));
  assert.equal(new Set(all).size,all.length);
  return {variant,turn:'A',you:0,team:0,phase,players,hand:mine,melds,pile:cards(pile),pots,
    stockCount,counts:[mine.length,...counts.slice(1)],blocked,required,stall:0};
}
function action(view) {
  const original=structuredClone(view);
  const move=burracoBot(view);
  assert.deepEqual(view,original);
  assert.ok(canPlay(view,move),JSON.stringify(move));
  return move;
}
test('chooses a natural seven-card run over a competing set, reserving the joker',()=>{
  const move=action(situation('3h 4h 5h 6h 7h 8h 9h 8d 8c Kd *'));
  assert.equal(move.type,'meld');
  assert.deepEqual(move.cards,cards('3h 4h 5h 6h 7h 8h 9h'));
});

test('plans two non-overlapping melds to take the reserve in the same turn',()=>{
  let s=startBurraco(['A','B']);
  // Arrange a valid deck in which the fourth four is needed in the run.
  const goal=cards('3c 4c 5c 4h 4d 4s');
  const rest=Array.from({length:108},(_,c)=>c).filter(c=>!goal.includes(c));
  s={...s,turn:0,phase:'play',hands:[goal,rest.splice(0,11)],pile:rest.splice(0,1),
    reserves:[rest.splice(0,11),rest.splice(0,11)],stock:rest};
  for(let i=0;i<2;i++) {
    const move=action(burracoView(s,'A'));
    assert.equal(move.type,'meld');
    s=burracoMove(s,'A',move);
  }
  assert.ok(s.pots[0]);
  assert.equal(s.hands[0].length,11);
  assert.equal(s.turn,0);
  assert.equal(s.phase,'play');
});

test('international: secures the team clean burraco and closes in the correct order',()=>{
  const variant='international';
  const v=situation('7h 8h 9h 7d 7s 7c Kd',{variant,own:['3h 4h 5h 6h'],pots:[true,true],counts:[7,4,2,6]});
  const move=action(v);
  assert.equal(move.type,'extend');
  assert.equal(move.target,0);
  assert.deepEqual(move.cards,cards('7h 8h 9h'));
  const close=action(situation('7h 8h 9h Kd',{variant,own:['3h 4h 5h 6h'],pots:[true,true],counts:[4,4,2,6]}));
  assert.equal(close.type,'extend');
  assert.deepEqual(close.cards,cards('7h 8h 9h'));
  const out=action(situation('Kd',{variant,own:['3h 4h 5h 6h 7h 8h 9h'],pots:[true,true]}));
  assert.deepEqual(out,{type:'discard',card:cards('Kd')[0]});
});

test('preserves a promising clean run in international but closes with a wildcard in classic',()=>{
  const hand='9h * 8s',opts={own:['3h 4h 5h 6h 7h'],pots:[true,true]};
  const a=action(situation(hand,opts));
  assert.equal(a.type,'extend');
  assert.deepEqual(new Set(a.cards),new Set(cards('9h *')));
  const b=action(situation(hand,{...opts,variant:'international'}));
  assert.deepEqual(b,{type:'discard',card:cards('8s')[0]});
});

test('protects the team from feeding a seventh card to a short-handed opponent',()=>{
  const opts={other:['3h 4h 5h 6h 7h 8h'],pots:[true,true],counts:[4,1,6,9]};
  const move=action(situation('9h 8d 8c Kd',opts));
  assert.deepEqual(move,{type:'discard',card:cards('Kd')[0]});
  const deny=action(situation('3d 4s 7s 8s',{...opts,phase:'draw',pile:'9h'}));
  assert.equal(deny.type,'take');
});

test('examines every discarded card and the burden of taking the whole pile',()=>{
  const normal={phase:'draw',variant:'international',own:['3h 4h 5h 6h 7h 8h']};
  assert.equal(action(situation('4c 8d Ks 9s',{...normal,pile:'9h 8s'})).type,'take');
  assert.equal(action(situation('4c 8d Ks 9s',{...normal,pile:'5d'})).type,'draw');
  assert.equal(action(situation('4c 6s 7s',{phase:'draw',pile:'3h 4h 9c Js Ks 5d',pots:[true,true],
    counts:[3,2],own:['2h 3h+ 4h+ 5h 6h 7h 8h']})).type,'draw');
});

test('a sole pickup is protected and international collection must be followed by a play',()=>{
  const v=situation('4c 8d Ks 9s 6h',{variant:'international',own:['3h 4h 5h'],
    blocked:cards('6h')[0],required:true});
  assert.deepEqual(action(v),{type:'extend',target:0,cards:cards('6h')});
  const card=action(situation('As 8s 2c',{blocked:cards('As')[0]}));
  assert.equal(card.type,'discard');
  assert.ok(!isWild(card.card));
  assert.equal(card.card,cards('8s')[0]);
});

test('bot cannot see a shuffled opponent, unseen stock or either reserve',()=>{
  const s=startBurraco(['A','B','C','D'],'international'),id=s.players[s.turn];
  const a=burracoView(s,id),other=(s.turn+1)%4;
  const swap=(x,y)=>{const t=x[0];x[0]=y[0];y[0]=t;};
  swap(s.hands[other],s.stock);swap(s.reserves[0],s.reserves[1]);
  const b=burracoView(s,id);
  assert.deepEqual(a,b);
  assert.deepEqual(action(a),action(b));
  assert.equal(burracoBot(burracoView(s,s.players[other])),null);
});

test('all bots finish legal deals in both formats and both rulesets',()=>{
  for(const variant of ['classic','international'])for(const players of [['A','B'],['A','B','C','D']]){
    let s=startBurraco(players,variant);
    for(let i=0;i<500 && !s.result;i++){
      const who=s.players[s.turn],v=burracoView(s,who),a=burracoBot(v);
      assert.ok(canPlay(v,a),JSON.stringify({v,a}));
      s=burracoMove(s,who,a);
    }
    assert.ok(s.result);
    assert.equal(burracoBot(burracoView(s,players[0])),null);
    const all=[...s.stock,...s.pile,...s.reserves.flat(),...s.hands.flat(),...s.melds.flat().flatMap(m=>m.cards)];
    assert.equal(all.length,108);
    assert.equal(new Set(all).size,108);
  }
});
