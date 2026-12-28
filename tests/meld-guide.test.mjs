import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {examples,lessons} from '../app/src/main/assets/www/meld-examples.mjs';
import {meldTip} from '../app/src/main/assets/www/meld-tips.mjs';
import {makeMeld} from '../app/src/main/assets/www/burraco.mjs';
import {bonus,legal,rank,threshold} from '../app/src/main/assets/www/canasta.mjs';
import {rmValidate,rmOpening} from '../app/src/main/assets/www/rummy.mjs';

test('Guide frames keep the same physical cards and have localized instructions',()=>{
  const text=JSON.parse(readFileSync(new URL('../app/src/main/assets/www/strings.json',import.meta.url),'utf8'));
  assert.deepEqual(new Set(Object.values(lessons).flat()),new Set(Object.keys(examples)));
  for(const [key,{before,after}] of Object.entries(examples)){
    assert.deepEqual(before.flat(2).sort(),after.flat(2).sort(),key);
    assert.equal(new Set(before.flat(2)).size,before.flat(2).length,key);
    for(const [lang,strings] of Object.entries(text)){
      assert.ok(meldTip(lang,key)?.length>10,lang+' '+key);
      if(lang!=='en')assert.notEqual(meldTip(lang,key),meldTip('en',key),lang+' '+key);
      for(const field of ['bgDemo','bgAgain','caMin','brLink','brJoker'])assert.ok(strings[field],lang+' '+field);
    }
  }
});

test('Both Burraco variants award the illustrated bonuses',()=>{
  for(const mode of ['classic','international']){
    for(const key of lessons.burraco){
      const {before,after,value}=examples[key];
      const base=before.length===2?makeMeld(before[0][0],mode):null;
      const result=makeMeld(before.at(-1)[0],mode,base);
      assert.deepEqual(result.cards,after[0][0]);
      if(base)assert.equal(result.bonus,Number(value));
    }
  }
});

test('Canasta opening, frozen pick-up and mixed bonus use legal moves for two and four players',()=>{
  for(const players of [['a','b'],['a','b','c','d']]){
    const v={players,turn:'a',you:0,team:0,canastas:[0,0],need:players.length===2?2:1,phase:'play',min:0};
    const groups=cards=>cards.map(cards=>({rank:rank(cards[0]),cards}));
    const {kings,frozen,mixed}=examples;
    const opening={...v,hand:[...kings.before.flat(2),9,10],melds:[{},{}],min:threshold(0)};
    const play={type:'meld',groups:groups(kings.after.flat())};
    assert.ok(legal(opening,play));
    assert.ok(!legal({...opening,min:61},play));
    assert.ok(legal({...opening,min:60},play));
    const pick={...v,phase:'draw',top:frozen.before[0][0][0],pileCount:3,pileReds:0,frozen:true,
      hand:[...frozen.before[1][0],9,10],melds:[{8:kings.after[0][1]},{}]};
    assert.ok(legal(pick,{type:'take',groups:groups(frozen.after.flat())}));
    const add={...v,hand:[...mixed.before[1][0],9,10],melds:[{13:mixed.before[0][0]},{}]};
    assert.ok(legal(add,{type:'meld',groups:[{rank:13,cards:mixed.before[1][0]}]}));
    assert.equal(bonus(mixed.after[0][0]),Number(mixed.value));
  }
});

test('Ramino, Scala 40 and Machiavelli allow the rearrangements shown',()=>{
  for(const kind of ['ramino','scala40','machiavelli']){
    for(const key of lessons[kind]){
      const {before,after}=examples[key];
      const v={kind,table:before.slice(0,-1).flat(),hand:[...before.at(-1).flat(),11,12],
        you:0,phase:'play',opened:[key!=='opening',true],players:['a','b'],turns:4};
      const table=after.flat();
      if(key==='opening')assert.equal(rmOpening(v,table),42);
      assert.equal(rmValidate(v,{type:'commit',table,discard:11}),null,kind+' '+key);
    }
  }
});
