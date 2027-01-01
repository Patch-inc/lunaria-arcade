import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {categories,parseGiri,extendGiriBag,starter,newMatch,turnInfo,forbiddenCount,startTurn,expire,mark,pause,resume,correct,totals,confirm,validMatch} from '../app/src/main/assets/www/giri-core.mjs';

const fresh=(opts={})=>newMatch({...starter('it'),...opts},20);
function finish(g,...steps){
  assert.ok(startTurn(g,0));
  for(const s of steps)assert.ok(mark(g,s,30,g.serial));
  assert.ok(expire(g,90000));assert.ok(confirm(g));
}
test('every word card has five different exclusions and a unique target',()=>{
  for(const [lang,size] of [['it',1100],['en',1020]]){
    const cards=JSON.parse(readFileSync(new URL('../app/src/main/assets/www/giri-'+lang+'.json',import.meta.url)));
    const words=new Set();
    for(const category of categories){
      assert.equal(cards[category].length,lang==='en'&&categories.indexOf(category)<4?80:100);
      for(const row of cards[category]){
        assert.equal(row.length,6);
        assert.equal(new Set(row.map(w=>w.trim().normalize().toLowerCase())).size,6);
        assert.ok(row.every(word=>word.length && word===word.trim()));
        assert.ok(!words.has(row[0].toLowerCase()));words.add(row[0].toLowerCase());
      }
    }
    assert.equal(words.size,size);
  }
});
test('a pass and a fault each score for the opponents, no point at the deadline',()=>{
  const g=fresh();startTurn(g,0);assert.equal(forbiddenCount(g),5);
  for(const result of ['guess','fault','pass'])assert.ok(mark(g,result,23,g.serial));
  assert.equal(mark(g,'guess',60000,g.serial),false);
  assert.deepEqual(totals(g).score,[1,2]);assert.equal(g.phase,'review');
  assert.equal(g.log[3].result,'neutral');assert.ok(!expire(g,61000));
  assert.ok(correct(g,1,'guess'));assert.deepEqual(totals(g).score,[2,1]);
  assert.ok(confirm(g));assert.ok(!confirm(g));assert.deepEqual(g.score,[2,1]);
  assert.ok(!correct(g,0,'neutral'));assert.equal(turnInfo(g).team,1);
});
test('unequal teams rotate speakers fairly, and a tie needs two complete extra turns',()=>{
  const g=fresh({sizes:[2,3]});const who=[];
  for(let n=0;n<6;n++){
    who.push(turnInfo(g).speaker);finish(g,'guess');assert.equal(g.phase,'ready');
  }
  assert.deepEqual(who,[1,1,2,2,1,3]);assert.equal(turnInfo(g).extra,1);
  finish(g,'guess');assert.equal(g.phase,'ready');finish(g,'guess');assert.equal(turnInfo(g).extra,2);
  finish(g,'pass');assert.equal(g.phase,'ready');finish(g);
  assert.deepEqual(g.score,[4,5]);assert.equal(g.phase,'end');assert.ok(!startTurn(g,0));
  const next=newMatch(g.settings,g.size,g);assert.equal(turnInfo(next).team,1);assert.deepEqual(next.score,[0,0]);assert.deepEqual(next.bag,g.bag);
});
test('Eclipse streaks, invalidation and corrections recalculate from the complete turn',()=>{
  const g=fresh({mode:'eclipse'});startTurn(g,0);
  for(const n of [3,4,5,5,5,5]){assert.equal(forbiddenCount(g),n);mark(g,'guess',99,g.serial);}
  assert.deepEqual(totals(g).score,[8,0]);assert.equal(totals(g).bonus,2);
  expire(g,60000);correct(g,2,'pass');assert.deepEqual(totals(g).score,[6,1]);
  correct(g,2,'guess');assert.equal(totals(g).bonus,2);confirm(g);startTurn(g,80000);
  assert.equal(forbiddenCount(g),3);assert.equal(totals(g).streak,0);
});
test('pausing hides the card without spending time and invalidates remote input',()=>{
  const g=fresh({seconds:45});startTurn(g,200);const id=g.last,serial=g.serial;
  pause(g,30200);assert.equal(g.remaining,15000);assert.ok(!expire(g,70000));
  assert.ok(!mark(g,'fault',50000,serial));assert.ok(resume(g,95000));
  assert.equal(g.last,id);assert.ok(!mark(g,'fault',96000,serial));
  const current=g.serial;assert.ok(mark(g,'guess',109999,current));assert.ok(!mark(g,'fault',109999,current));
  expire(g,110000);assert.deepEqual(totals(g).score,[1,0]);
});
test('the draw bag finishes before repeats and a saved match restores safely',()=>{
  const g=fresh();startTurn(g,0);
  for(let batch=0;batch<12;batch++){
    const seen=new Set();
    for(let i=0;i<20;i++){
      const before=g.last;seen.add(before);mark(g,'pass',3000,g.serial);
      // A new, independent bag may start with the previous bag's final card.
      if(i<19)assert.notEqual(before,g.last);
      assert.ok(validMatch(JSON.parse(JSON.stringify(g)),20));
    }
    assert.equal(seen.size,20);
  }
  assert.equal(validMatch({...g,bag:[0,0]},20),false);
});

test('personal cards require five distinct exclusions and unique phrases',()=>{
  const text='Sorpresa, regalo, amici, festa, pacco, nascosto\nUna parola|rosso|verde|blu|rosa|giallo\nA,B,C,D,E\nB,B,C,D,E,F\nsorpresa,uno,due,tre,quattro,cinque';
  const data=parseGiri(text);assert.equal(data.cards.length,2);
  assert.deepEqual(data.errors,[3,4,5]);
  assert.equal(parseGiri('a,b,c,d,e,'+'x'.repeat(23)).cards.length,0);
  assert.ok(validMatch(newMatch({...starter('en'),theme:'custom'},2),2));
});
test('a saved 1.19 table keeps its hand, log, score and unseen words on upgrade',()=>{
  for(const [lang,size] of [['it',400],['en',320]]){
    const g=newMatch(starter(lang),size);startTurn(g,0);mark(g,'guess',225,g.serial);pause(g,400);
    const before=structuredClone(g);
    assert.ok(extendGiriBag(g,size+700));assert.ok(validMatch(g,size+700));
    for(const k of ['last','log','remaining','score','serial','phase'])assert.deepEqual(g[k],before[k]);
    assert.deepEqual(new Set(g.bag.filter(i=>i<size)),new Set(before.bag));
    assert.equal(g.bag.length,before.bag.length+700);
    assert.equal(extendGiriBag(g,size+700),false);
  }
});
