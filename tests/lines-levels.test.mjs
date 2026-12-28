import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startLines,linesView,linesAction,linesBot,normalizeLinesLevel,linesLevelCount
} from '../app/src/main/assets/www/lines-core.mjs';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';

function position(level,columns,dealer=0){
  const t=startLines('four',level,dealer);
  for(const column of columns)assert.ok(linesAction(t,{type:'play',index:Number(column)}));
  return t;
}

test('Four adds two difficulty IDs without changing old IDs or the Tris family',()=>{
  for(const kind of ['four','tris','megatris']){
    const count=kind==='four'?5:3;
    assert.equal(linesLevelCount(kind),count);
    for(let i=0;i<count;i++)assert.equal(startLines(kind,i).level,i);
    for(const bad of [null,NaN,undefined,-1,1.5,'0',count,Infinity])assert.equal(normalizeLinesLevel(kind,bad),1);
  }
});

test('All five levels recognise a direct win, a forced block and unsafe support',()=>{
  for(let level=0;level<5;level++)for(const dealer of [0,1]){
    for(const [columns,expected] of [['061626',3],['06162',3],['0112322353',3]]){
      const t=position(level,columns,dealer);
      const v=linesView(t,t.turn);
      v.turn='seat-id';
      const original=structuredClone(v);
      assert.deepEqual(linesBot(v),{type:'play',index:expected});
      assert.deepEqual(v,original);
    }
    // A disc in column 3 would support the opponent's fourth on row 2.
    const t=position(level,'00226151',dealer);
    assert.notEqual(linesBot(linesView(t,t.turn)).index,3);
  }
});

test('A forced fork is worth more than a single threat on the next turn',()=>{
  for(const level of [1,2,3,4]){
    const t=position(level,'1626');
    // 1, 2, 3 opens both ends. The opponent can cover just one.
    assert.equal(linesBot(linesView(t,t.turn)).index,3);
  }
});

test('Legend finds the only winning or drawing move with ten squares left, also mirrored',t=>{
  // Freeze the wall clock so heavy concurrent test runs exercise the same node budget.
  t.mock.method(performance,'now',()=>0);
  for(const [columns,best] of [
    ['36663545354306160251411020535162',4],
    ['55632054142556423153263461606300',3],
    ['43321213021525425341155324463661',6]
  ])for(const mirror of [false,true]){
    const table=position(4,mirror?Array.from(columns,c=>6-Number(c)):columns,mirror?1:0);
    const v=linesView(table,table.turn);
    assert.equal(linesBot(v).index,mirror?6-best:best);
  }
});

test('A slow device uses a completed safe move without changing the table',t=>{
  let time=0;
  t.mock.method(performance,'now',()=>time+=1000);
  const table=position(4,'3241');
  const v=linesView(table,table.turn),before=structuredClone(v);
  assert.ok(v.moves.includes(linesBot(v).index));
  assert.deepEqual(v,before);
});

test('A solo match retains the new level across table restoration',async t=>{
  const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  for(const key of ['localStorage','sessionStorage']){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value:storage});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  }
  t.mock.method(globalThis,'setTimeout',()=>undefined);
  const open=()=>openCards('four',null,(_,err)=>assert.ok(!err));
  let session=open();
  t.after(()=>session.dispose());
  for(const level of [3,4]){
    await session.start('solo','Luna',1,{level});
    assert.equal(session.view().board.level,level);
    session.dispose();
    session=open();
    assert.equal(session.view().board.level,level);
    await session.command('leave');
  }
});
