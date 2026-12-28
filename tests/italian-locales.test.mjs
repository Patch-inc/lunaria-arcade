import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGUAGES} from '../app/src/main/assets/www/flags.mjs';
import {ITALIAN_GAMES} from '../app/src/main/assets/www/duel-core.mjs';
import {bubbleTitles, gameTitles} from '../app/src/main/assets/www/game-titles.mjs';

const strings=JSON.parse(readFileSync(new URL('../app/src/main/assets/www/strings.json',import.meta.url),'utf8'));

test('each four-seat game has localized rules distinct from the original duel',()=>{
  const targets={briscola:61,scopa:11,scopone:21,tressette:21,sette:5};
  for(const [lang] of LANGUAGES){
    const labels=strings[lang];
    for(const id of ITALIAN_GAMES){
      const text=labels['duRules4_'+id],context=lang+' '+id;
      assert.ok(text?.trim(),context);
      assert.doesNotMatch(text,/[{}@�]/,context);
      assert.notEqual(text,labels['duRule_'+id],context);
      assert.ok(text.includes(String(targets[id])),context+' missing target');
    }
    assert.ok(labels.duRules4_scopone.includes('10'),lang+' ten cards each');
    assert.match(labels.duTenCards,/10/);
    assert.match(labels.nvPass,/\{name\}/);
    for(const key of ['brLocal','brReveal','duBotFill','brBotFill','duTwoOrFour'])assert.ok(labels[key]?.trim(),lang+' '+key);
  }
});

test('the Burraco and Canasta launcher label includes both individual game titles',()=>{
  for(const [lang] of LANGUAGES){
    const labels=strings[lang], combined=labels[bubbleTitles.burraco];
    for(const game of ['burraco','canasta']){
      const single=labels[gameTitles[game]];
      assert.notEqual(combined,single,lang);
      assert.ok(combined.includes(single),lang+' '+game);
    }
  }
  assert.equal(strings.it[bubbleTitles.burraco],'Burraco e Canasta');
  assert.equal(strings.it[gameTitles.scopone],'Scopone');
});
