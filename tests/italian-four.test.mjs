import test from 'node:test';
import assert from 'node:assert/strict';
import {duelBot,duelMove,duelView,startDuel} from '../app/src/main/assets/www/duel-core.mjs';
import {startItalian,italianAction,italianView,italianBot,halfValue,scopaScores} from '../app/src/main/assets/www/italian-cards.mjs';

const ids=['south','east','north','west'];
const kinds=['briscola','scopa','scopone','tressette','sette'];
const play=(s,card,take=[])=>assert.equal(italianAction(s,{type:'card',card,take}),true);
const ask=(s,type)=>assert.equal(italianAction(s,{type}),true);
function verifyPack(t){
  const cards=[...t.hands.flat(),...t.taken.flat(),...t.table,...t.stock];
  assert.equal(cards.length,40);
  assert.equal(new Set(cards).size,40);
  assert.ok(cards.every(c=>Number.isInteger(c)&&c>=0&&c<40));
}

test('Italian seat sizes, first lead, private hands and packs per variant',()=>{
  assert.throws(()=>startDuel('scopone',ids.slice(0,2)));
  assert.throws(()=>startDuel('scopa',[...ids.slice(0,3),'south']));
  assert.throws(()=>startDuel('backgammon',ids));
  assert.throws(()=>startDuel('chess',ids));
  for(const [kind,count,table,stock] of [
    ['scopa',3,4,24],['scopone',10,0,0],['briscola',3,0,28],['tressette',10,0,0],['sette',1,0,36]
  ]){
    assert.throws(()=>startDuel(kind,ids.slice(0,3)));
    for(let dealer=0;dealer<4;dealer++){
      const s=startItalian(kind,dealer,4);
      verifyPack(s);
      assert.equal(s.turn,(dealer+1)%4);
      assert.equal(s.table.length,table);assert.equal(s.stock.length,stock);
      for(let i=0;i<4;i++){
        const v=italianView(s,i);
        assert.equal(v.team,i%2);
        assert.deepEqual(v.counts,[count,count,count,count]);
        assert.equal(v.stock,undefined);assert.equal(v.hands,undefined);
        assert.deepEqual(v.hand,s.hands[i]);
        if(kind==='sette'){
          for(let j=0;j<4;j++)assert.deepEqual(v.visibleHands[j],i===j?s.hands[j]:[null]);
        }else assert.equal(v.visibleHands,undefined);
      }
    }
  }
});

test('Scopa refills three cards per player only after a complete batch',()=>{
  const t=startItalian('scopa',1,4);
  t.stock=Array.from({length:24},(_,i)=>i);
  t.hands=[[28,29,30],[31,32,33],[34,35,36],[37,38,39]];
  t.table=[24,25,26,27];
  for(let i=0;i<12;i++){
    const p=(2+i)%4;
    assert.equal(t.turn,p);assert.equal(t.stock.length,24);
    const v=italianView(t,p);
    assert.ok(italianAction(t,italianBot(v,p,2)));
  }
  assert.equal(t.stock.length,12);
  assert.deepEqual(t.hands,[[21,17,13],[20,16,12],[23,19,15],[22,18,14]]);
  assert.equal(t.turn,2);verifyPack(t);
});

test('Scopone single priority, choices, team sweeps, final leftovers and no bonus on last play',()=>{
  const t=startItalian('scopone',1,4);
  Object.assign(t,{hands:[[14],[35],[2],[33]],table:[22,0,11],turn:2});
  const old=structuredClone(t);
  assert.equal(italianAction(t,{type:'card',card:2,take:[0,11]}),false);
  assert.deepEqual(t,old);
  play(t,2,[22]);assert.deepEqual(t.taken,[[2,22],[]]);
  play(t,33);play(t,14,[0,33]);assert.deepEqual(t.table,[11]);
  assert.equal(t.lastTaker,0);play(t,35);
  assert.deepEqual(t.taken,[[2,22,14,0,33,11,35],[]]);
  assert.deepEqual(t.sweeps,[0,0]);
  const final=startItalian('scopone',1,4);
  Object.assign(final,{hands:[[18],[28],[13],[23]],turn:2});
  play(final,13);play(final,23,[13]);assert.deepEqual(final.sweeps,[0,1]);
  play(final,18);play(final,28,[18]);
  assert.equal(final.last.sweep,false);assert.deepEqual(final.sweeps,[0,1]);
  assert.deepEqual(final.taken,[[],[23,13,28,18]]);
  assert.ok(final.result);
});

test('Scopa and Scopone honour tied categories, settebello and a complete primiera',()=>{
  const partial=scopaScores([[6,16,26],[7,17,27,37]],[0,2]);
  assert.deepEqual(partial.points,[1,4]);
  assert.equal(partial.stats[1].prime,40);
  const tie=scopaScores([[6,18,25,30],[8,16,20,35]],[1,1]);
  assert.deepEqual(tie.points,[2,1]);
  assert.equal(tie.stats[0].prime,tie.stats[1].prime);
});

test('Briscola has four cards per trick, a second trump can overtake, winner draws first',()=>{
  const t=startItalian('briscola',0,4);
  Object.assign(t,{turn:1,hands:[[0],[30],[3],[19]],stock:[5,27,7,9],trump:5});
  play(t,30);play(t,3);play(t,19);
  assert.deepEqual(italianView(t,3).tableSeats,[1,2,3]);assert.equal(t.turn,0);
  assert.equal(t.stock.length,4);assert.deepEqual(t.taken,[[],[]]);
  play(t,0);
  assert.deepEqual(t.last,{player:0,cards:[30,3,19,0],lead:1,drawn:[]});
  assert.equal(t.turn,0);assert.deepEqual(t.hands,[[9],[7],[27],[5]]);
  assert.equal(t.trumpOwner,3);assert.deepEqual(t.taken,[[30,3,19,0],[]]);
  const v=italianView(t,2);
  assert.equal(v.stockCount,0);assert.deepEqual(v.last.drawn,[]);assert.deepEqual(v.other,[]);
});

test('Tressette requires following suit even in third or fourth seat and records public void suits',()=>{
  const t=startItalian('tressette',3,4);
  t.hands=[[10,20],[2,21],[11,22],[12,23]];
  play(t,10);play(t,2);
  assert.equal(t.voids[1]&(1<<1),2);
  for(const wrong of [22,23]){
    const before=structuredClone(t);
    assert.equal(italianAction(t,{type:'card',card:wrong}),false);assert.deepEqual(t,before);
    play(t,wrong===22?11:12);
  }
  assert.equal(t.turn,3);assert.deepEqual(t.last.cards,[10,2,11,12]);
  assert.deepEqual(t.last.drawn,[]);assert.deepEqual(t.taken,[[],[10,2,11,12]]);
  for(const c of [23,20,21,22])play(t,c);
  assert.equal(t.last.player,2);assert.deepEqual(t.result.points,[2,2]);
});

test('Sette e mezzo keeps private first cards hidden, even when the bank must decide',()=>{
  const t=startItalian('sette',3,4);
  Object.assign(t,{hands:[[4],[6],[12],[14]],stock:[17,1]});
  ask(t,'hit');ask(t,'stand');assert.equal(t.turn,1);
  assert.deepEqual(italianView(t,3).visibleHands,[[null,1],[null],[null],[14]]);
  ask(t,'hit');assert.equal(t.turn,2);
  assert.deepEqual(italianView(t,2).visibleHands,[[null,1],[6,17],[12],[null]]);
  ask(t,'stand');assert.equal(t.turn,3);
  assert.deepEqual(italianView(t,3).visibleHands,[[null,1],[6,17],[null],[14]]);
  assert.deepEqual(italianView(t,0).visibleHands,[[4,1],[6,17],[null],[14]]);
  ask(t,'stand');
  assert.deepEqual(t.result.points,[1,2,-1,-2]);assert.equal(t.result.nextDealer,1);
  assert.deepEqual(italianView(t,1).visibleHands,t.hands);
});

test('Sette e mezzo pays ties to the bank, accounts for prior busts and can end before the bank draws',()=>{
  const t=startItalian('sette',3,4);
  Object.assign(t,{hands:[[6],[16],[4],[26]],stock:[27,17,3]});
  ask(t,'hit');assert.deepEqual(italianView(t,1).bust,[true,false,false,false]);
  ask(t,'hit');ask(t,'stand');ask(t,'hit');
  assert.deepEqual(t.result.points,[-1,-2,-2,5]);assert.equal(t.result.nextDealer,3);
  const u=startItalian('sette',1,4);
  Object.assign(u,{hands:[[16],[3],[26],[36]],stock:[1,11,21]});
  ask(u,'hit');ask(u,'hit');ask(u,'hit');
  assert.deepEqual(u.result.points,[-1,3,-1,-1]);assert.equal(u.hands[1].length,1);
  assert.equal(italianAction(u,{type:'hit'}),false);
});

test('bank change follows play order, including a royal with the matta',()=>{
  const s=startDuel('sette',ids);
  s.table=startItalian('sette',2,4);
  Object.assign(s.table,{hands:[[16],[2],[4],[9]],stock:[27,17]});
  for(const type of ['hit','hit','stand','stand'])duelMove(s,ids[s.table.turn],{type});
  assert.equal(halfValue([9,17]),15);
  assert.deepEqual(s.result.points,[2,-1,-3,2]);
  assert.equal(s.result.nextDealer,3);
  const next=startDuel('sette',ids,s);
  assert.equal(next.table.dealer,3);assert.equal(next.table.turn,0);
  assert.deepEqual(next.totals,s.result.points);
});

test('a tied first place at five points requires another round, even when neither leader is in seat zero',()=>{
  const s=startDuel('sette',ids);
  s.table=startItalian('sette',0,4);
  Object.assign(s.table,{hands:[[2],[5],[6],[1]]});
  s.totals=[-4,4,4,-4];
  for(let i=0;i<4;i++)duelMove(s,ids[s.table.turn],{type:'stand'});
  assert.deepEqual(s.totals,[-5,5,5,-5]);
  assert.equal(s.matchDone,false);
});

test('partner-aware bots feed a winning partner and do not infer private first cards',()=>{
  const t=startItalian('briscola',3,4);
  Object.assign(t,{turn:3,table:[23,20,28],trump:6,hands:[[4,5],[2,19],[15,18],[0,10,7]]});
  const view=italianView(t,3);
  for(const level of [1,2]){
    assert.equal(italianBot(view,3,level).card,10);
  }
  const bank=startItalian('sette',3,4);
  Object.assign(bank,{turn:3,hands:[[5],[4],[3],[14]],stands:[true,true,true,false]});
  const a=italianView(bank,3);bank.hands[0]=[1];const b=italianView(bank,3);
  assert.deepEqual(a,b);assert.deepEqual(italianBot(a,3,2),italianBot(b,3,2));
});

for(const kind of kinds)test(kind+' four-seat matches at all three levels survive a saved-game round trip',()=>{
  const target={scopa:11,scopone:21,tressette:21,sette:5}[kind];
  for(const level of [0,1,2]){
    let s=startDuel(kind,ids),moves=0;
    while(!s.matchDone&&moves<1500){
      if(s.result){
        if(kind!=='sette')assert.equal(new Set(s.table.taken.flat()).size,40);
        if(kind==='tressette')assert.equal(s.result.points[0]+s.result.points[1],11);
        const prev=s;
        s=startDuel(kind,ids,s);
        assert.equal(s.table.dealer,kind==='sette'?prev.result.nextDealer:(prev.table.dealer+1)%4);
        continue;
      }
      const seat=s.table.turn,id=ids[seat];
      const v=duelView(s,id),cmd=duelBot(v,level);
      assert.equal(v.turn,id);assert.equal(v.stock,undefined);assert.equal(v.hands,undefined);
      assert.throws(()=>duelMove(s,ids[(seat+1)%4],cmd));
      if(moves%9===0)s=JSON.parse(JSON.stringify(s));
      duelMove(s,id,cmd);
      verifyPack(s.table);
      moves++;
    }
    assert.ok(s.matchDone);
    if(target)assert.ok(Math.max(...s.totals)>=target);
    if(kind==='briscola')assert.equal(s.totals[0]+s.totals[1],120);
    if(kind==='sette')assert.equal(s.totals.reduce((a,b)=>a+b,0),0);
  }
});
