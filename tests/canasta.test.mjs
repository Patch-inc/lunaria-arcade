import test from 'node:test';
import assert from 'node:assert/strict';
import {canastaStart as start,canastaView as view,canastaMove as move,canastaBot as bot,plan,legal,threshold,rank,suit} from '../app/src/main/assets/www/canasta.mjs';

const ids=['a','b','c','d'];
function sample(hand,phase='play',n=4){
  const s=start(ids.slice(0,n));
  s.turn=0;s.phase=phase;s.melds=[{},{}];s.reds=[[],[]];s.original=[];s.hands[0]=hand;
  s.stock=[18,19,20];s.pile=[9];
  return s;
}
function conserved(s){
  const cards=[...s.stock,...s.pile,...s.hands.flat(),...s.reds.flat(),...s.melds.flatMap(o=>Object.values(o).flat())];
  assert.equal(cards.length,108);
  assert.equal(new Set(cards).size,108);
  assert.ok(cards.every(x=>Number.isInteger(x)&&x>=0&&x<108));
}
test('Canasta deals two complete packs, replaces red threes, and projects only the viewer hand',()=>{
  for(const n of [2,4]){
    const s=start(ids.slice(0,n)),v=view(s,'a');
    assert.equal(v.need,n===2?2:1);
    assert.ok(s.hands.every(h=>h.length===(n===2?15:11)&&h.every(x=>rank(x)!==3||![1,2].includes(suit(x)))));
    assert.equal(v.stock,undefined);assert.equal(v.hands,undefined);assert.equal(v.pile,undefined);
    assert.throws(()=>view(s,'z'));conserved(s);
    const p=s.players[s.turn],count=s.hands[s.turn].length;
    move(s,p,{type:'draw'});
    assert.equal(s.hands[s.turn].length,count+v.need);conserved(s);
  }
});
test('Canasta opening uses cumulative thresholds and validates multiple sets atomically',()=>{
  assert.deepEqual([-5,0,1495,1500,2995,3000].map(threshold),[15,50,50,90,90,120]);
  const s=sample([9,22,35,10,23,36,5,6]);
  const v=view(s,'a');
  assert.equal(plan(v,[9,22,35]),null);
  const a=plan(v,[9,22,35,10,23,36]);
  assert.equal(a.groups.length,2);
  const before=JSON.stringify(s);
  assert.throws(()=>move(s,'a',{type:'meld',groups:[...a.groups,{rank:8,cards:[5,5,5]}]}));
  assert.throws(()=>move(s,'b',a));assert.equal(JSON.stringify(s),before);
  move(s,'a',a);assert.equal(view(s,'c').min,0);
});
test('Taking a frozen discard needs a natural pair. Buried cards cannot open a hand',()=>{
  const s=sample([9,1,6,7,5],'draw');
  s.pile=[22,14,35];
  assert.equal(plan(view(s,'a')),null);
  s.hands[0].push(48);
  const take=plan(view(s,'a'));assert.equal(take.type,'take');
  move(s,'a',take);assert.ok(s.melds[0][10].includes(35));
  assert.ok(s.hands[0].includes(22));assert.equal(s.pile.length,0);
  for(const top of [52,1,2,41]){
    s.phase='draw';s.pile=[top];assert.equal(plan(view(s,'a')),null);
  }
});
test('Canasta enforces at most three wild cards and accepts a single-card extension',()=>{
  const s=sample([52,48,3,7]);s.melds[0][10]=[9,22,35,1,14,27];
  assert.equal(plan(view(s,'a'),[52]),null);
  move(s,'a',plan(view(s,'a'),[48]));assert.equal(view(s,'a').canastas[0],1);
});
test('Black threes can be laid on going out, a whole concealed canasta earns both bonuses',()=>{
  const s=sample([9,22,35,48,63,76,89,2,41,56]);
  s.hands[2]=[52];s.pile=[8];s.reds[0]=[15,28,69,82];s.totals[0]=4800;
  assert.equal(plan(view(s,'a'),[2,41,56]),null);
  move(s,'a',plan(view(s,'a'),s.hands[0]));
  assert.deepEqual(s.result.details[0],{cards:85,bonus:500,close:200,reds:800,hand:50});
  assert.equal(s.matchDone,true);
});
test('A red three with no replacement ends the deal and red threes without a meld cost points',()=>{
  const s=sample([9,22,35],'draw');s.stock=[15];
  move(s,'a',{type:'draw'});
  assert.equal(s.result.reason,'stock');assert.equal(s.result.details[0].reds,-100);
});
test('Empty stock requires a matching open discard and the normal turn cannot run out of cards prematurely',()=>{
  const s=sample([5,6],'draw');s.stock=[];s.melds[0][10]=[22,35,48];
  const v=view(s,'a');assert.ok(v.forced);assert.equal(legal(v,{type:'draw'}),false);
  move(s,'a',bot(v));assert.equal(s.melds[0][10].length,4);
  assert.equal(plan(view(s,'a'),[5]),null);
});
test('Canasta robots complete 1v1 and 2v2 matches from restricted views without losing cards',()=>{
  for(const n of [2,4]){
    let s=null;
    for(let i=0;i<20&&!s?.matchDone;i++){
      const before=s?.totals??[0,0];
      s=start(ids.slice(0,n),s);
      for(let j=0;j<600&&!s.result;j++){
        const player=s.players[s.turn],v=view(s,player),action=bot(v);
        assert.ok(legal(v,action));
        move(s,player,action);
        conserved(s);
      }
      assert.ok(s.result);
      assert.deepEqual(s.totals,s.result.points.map((p,k)=>before[k]+p));
    }
    assert.ok(s.matchDone);
  }
});
