import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lessons,pointIndex} from '../app/src/main/assets/www/backgammon-lessons.mjs';
import {BAR,backgammonMoves,backgammonAction,startingPoints} from '../app/src/main/assets/www/backgammon.mjs';
import {lessonMap,routeMap} from '../app/src/main/assets/www/backgammon-diagrams.mjs';

for (const side of [0,1]){
  const index=n=>pointIndex(n,side);
  test('Diagram orientation for '+(side?'black':'white'),()=>{
    assert.equal(routeMap(side).match(/<text /g).length,24);
    const start=startingPoints();
    assert.deepEqual([24,13,8,6].map(n=>start[index(n)]*(side?-1:1)),[2,5,3,5]);
  });
  for (const scene of lessons) test('Guide '+scene.id+' is legal for seat '+side,()=>{
    const s={board:Array(24).fill(0),bar:[0,0],off:[0,0],turn:side,dice:[...scene.dice]};
    if(scene.dice[0]===scene.dice[1])s.dice.push(...scene.dice);
    const sign=side?-1:1;
    let left=15,other=15;
    for(const [key,n] of Object.entries(scene.piles)){
      if(index(+key)===BAR)s.bar[side]=n;
      else s.board[index(+key)]=sign*n;
      if(n>0)left-=n;else other+=n;
    }
    if(scene.id==='Off')s.off[side]=left;
    else s.board[index(13)]=sign*left;
    s.board[index(16)]=-sign*other;
    assert.ok(!lessonMap(scene,side).match(/NaN|undefined/));
    if(scene.blocked)assert.ok(backgammonMoves(s).every(m=>m.to!==index(scene.blocked)));
    for(const [a,b,d] of scene.steps){
      assert.ok(backgammonAction(s,{type:'step',from:index(a),to:index(b),die:d}));
    }
    if(scene.id==='Enter')assert.equal(s.bar[side],0);
    if(scene.id==='Hit')assert.equal(s.bar[1-side],1);
    if(scene.id==='Off')assert.equal(s.off[side],15);
  });
}
test('Backgammon guide is complete in all 18 locales',()=>{
  const texts=JSON.parse(readFileSync(new URL('../app/src/main/assets/www/strings.json',import.meta.url)));
  const keys=Object.keys(texts.it).filter(k=>k.startsWith('bg'));
  assert.ok(keys.length>=21);
  for(const d of Object.values(texts)){
    for(const key of keys)assert.ok(d[key]?.trim());
    assert.match(d.bgEnterText,/{bar}/);
    assert.match(d.bgOffText,/{off}/);
  }
});
