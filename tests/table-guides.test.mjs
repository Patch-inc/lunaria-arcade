import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {snookerSteps,sevenHand,sevenChoices,playSeven,captureLesson,primeLesson} from '../app/src/main/assets/www/table-lessons.mjs';
import {halfValue} from '../app/src/main/assets/www/italian-cards.mjs';
import {shotTable,spinSurface} from '../app/src/main/assets/www/table-illustrations.mjs';

test('snooker tutorial has five steps in each current locale, independent of the English fallback',()=>{
  const text=JSON.parse(readFileSync(new URL('../app/src/main/assets/www/strings.json',import.meta.url)));
  const languages=Object.keys(text);
  assert.equal(new Set(languages.map(snookerSteps)).size,languages.length);
  for(const language of languages){
    const steps=snookerSteps(language);
    assert.equal(steps.length,5,language);
    assert.ok(steps.every(s=>s.length>20&&!/[<>{}]/.test(s)),language);
  }
  assert.doesNotMatch(snookerSteps('it').join(' '),/imbchi/);
});

test('each shot illustration includes a cue and a pot, and only 9-ball uses a third ball',()=>{
  for(const mode of ['practice','snooker','eight','nine']){
    const table=shotTable(mode);
    assert.match(table,/tg-cue/);
    assert.match(table,/tg-pot/);
    assert.equal(table.includes('tg-one'),mode==='nine');
    assert.doesNotMatch(table,/undefined|NaN|https?:/);
  }
  assert.equal((spinSurface().match(/fill="#c33d41"/g)||[]).length,3);
});

test('Sette e mezzo practice respects bank ties, optional draws, automatic stop and immediate bust',()=>{
  const tie=sevenHand(),player=sevenHand(),perfect=sevenHand(),bust=sevenHand();
  assert.deepEqual(sevenChoices(tie),[null,17,1]);
  playSeven(tie,null);
  assert.equal(tie.result.winner,1);
  playSeven(player,17);
  assert.equal(halfValue(player.hands[0]),13);
  assert.equal(player.result,null);
  playSeven(player,null);
  assert.equal(player.result.winner,0);
  playSeven(perfect,17);
  playSeven(perfect,20);
  assert.equal(halfValue(perfect.hands[0]),15);
  assert.equal(perfect.result.winner,0);
  assert.equal(perfect.result.royal,false);
  assert.deepEqual(sevenChoices(perfect),[]);
  playSeven(bust,1);
  assert.equal(halfValue(bust.hands[0]),16);
  assert.equal(bust.result.winner,1);
  assert.equal(halfValue([12,9]),14);
  assert.equal(halfValue([26,9]),15);
});

test('Scopa lesson forces the matching seven before the sum and uses the actual primiera values',()=>{
  assert.deepEqual(captureLesson(true).taken,[16]);
  assert.equal(captureLesson(true).sweep,false);
  assert.deepEqual(captureLesson(false).taken,[2,23]);
  assert.equal(captureLesson(false).sweep,true);
  assert.deepEqual(primeLesson(),{cards:[6,16,26,35],values:[21,21,21,18],total:81});
});
