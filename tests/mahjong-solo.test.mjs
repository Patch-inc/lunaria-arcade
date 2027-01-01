import test from 'node:test';
import assert from 'node:assert/strict';
import {positions,face,createSolo,restoreSolo,analyse,hint,removePair,shuffleRemaining,undo,unlocked,matches} from '../app/src/main/assets/www/mahjong-solitaire.mjs';

const index=(x,y,z=0)=>positions('turtle').findIndex(c=>c.x===x&&c.y===y&&c.z===z);
function fixture(entries){
  const tiles=Array(144).fill(-1);
  for(const [x,y,z,id] of entries)tiles[index(x,y,z)]=id;
  return {layout:'turtle',tiles,past:[]};
}
test('Real Mahjong sets use unique physical tiles, paired flowers and seasons and native unbiased shuffle',()=>{
  const rand=Math.random;
  Math.random=()=>{throw Error('weak randomness');};
  try{
    for(const [form,size,initial] of [['compact',48,18],['turtle',144,35]]){
      const board=createSolo(form);
      assert.equal(analyse(board).free.length,initial);
      assert.equal(new Set(board.tiles).size,size);
      assert.deepEqual(board.tiles.filter(n=>n>=136).sort(),[136,137,138,139,140,141,142,143]);
      const ids=board.tiles.map(face);
      for(const type of new Set(ids))assert.equal(ids.filter(n=>n===type).length,type>=34?1:4);
      assert.deepEqual(shuffleRemaining(board).tiles.toSorted(),board.tiles.toSorted());
    }
  }finally{Math.random=rand;}
  assert.ok(matches(0,3)&&matches(136,139)&&matches(140,142));
  assert.ok(!matches(3,4)&&!matches(139,140)&&!matches(125,133)&&!matches(14,14));
});
test('Half-width cap overlaps four corners. A wing touching either half of a side counts as a neighbour',()=>{
  const b=fixture([[6,3,3,0],[6,4,3,1],[7,3,3,2],[7,4,3,3],[6.5,3.5,4,4]]);
  assert.deepEqual(analyse(b).free,[index(6.5,3.5,4)]);
  b.tiles[index(6.5,3.5,4)]=-1;
  assert.equal(analyse(b).free.length,4);
  const c=fixture([[0,3.5,0,0],[1,3,0,1],[1,4,0,2],[2,3,0,3],[2,4,0,4]]);
  for(const y of [3,4])assert.equal(unlocked(c,index(1,y)),false);
  c.tiles[index(0,3.5)]=-1;
  for(const y of [3,4])assert.equal(unlocked(c,index(1,y)),true);
});
test('A matching pair must be free simultaneously. Hints, win, undo, manual shuffling and stuck states agree',()=>{
  const b=fixture([[1,0,0,0],[2,0,0,1],[3,0,0,5],[4,0,0,4]]);
  assert.equal(hint(b),null);
  assert.equal(removePair(b,index(1,0),index(2,0)),null);
  const mixed=shuffleRemaining(b);
  assert.deepEqual(undo(mixed),b);
  assert.deepEqual(mixed.tiles.map(t=>t===-1),b.tiles.map(t=>t===-1));
  assert.deepEqual(mixed.tiles.toSorted(),b.tiles.toSorted());
  const c=fixture([[1,0,0,0],[2,0,0,4],[3,0,0,5],[4,0,0,1]]);
  const next=removePair(c,...hint(c));
  assert.equal(analyse(next).count,2);
  assert.deepEqual(undo(next),c);
  const end=removePair(next,...hint(next));
  assert.equal(analyse(end).count,0);
  assert.deepEqual(restoreSolo('turtle',JSON.stringify(end)),end);
  assert.equal(shuffleRemaining(end),null);
  assert.equal(shuffleRemaining(fixture([[6,3,3,0],[6.5,3.5,4,1]])),null);
});
test('Restoring a game validates the board, physical identities and all reversible moves',()=>{
  for(const layout of ['compact','turtle']){
    let board=createSolo(layout);
    for(let i=0;i<32;i++){
      const pair=hint(board),next=pair?removePair(board,...pair):shuffleRemaining(board);
      if(!next)break;
      assert.deepEqual(undo(next),board);
      board=next;
    }
    assert.deepEqual(restoreSolo(layout,JSON.stringify(board)),board);
    board.past[0][0]=board.past[0][1];
    assert.equal(restoreSolo(layout,JSON.stringify(board)),null);
    assert.equal(restoreSolo(layout,'{"tiles": [0]}'),null);
    assert.equal(restoreSolo(layout,'{'),null);
  }
});
