import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LANGUAGES} from '../app/src/main/assets/www/flags.mjs';
import {bubbleTitles,gameTitles} from '../app/src/main/assets/www/game-titles.mjs';
import {DUELS} from '../app/src/main/assets/www/duel-core.mjs';

const strings=JSON.parse(readFileSync(new URL('../app/src/main/assets/www/strings.json',import.meta.url),'utf8'));
const locales=LANGUAGES.map(([lang])=>lang);

test('the 20 bubbles lead to 29 playable routes with stable identifiers',()=>{
  assert.equal(Object.keys(bubbleTitles).length,20);
  assert.deepEqual(Object.keys(gameTitles).sort(),[
    'mahjong','word','giri','cah','uno','prisma','sudoku','pool','blackjack','poker','burraco','klondike','spider','ramino','scala40','machiavelli','canasta','italianpoker',...DUELS
  ].sort());
  assert.equal(Object.keys(gameTitles).length,29);
});

test('each language has unique game and menu names without the Italian fallback',()=>{
  assert.equal(locales.length,18);
  assert.deepEqual(Object.keys(strings).sort(),[...locales].sort());
  for(const lang of locales){
    const labels=strings[lang];
    for(const keys of [Object.values(bubbleTitles),Object.values(gameTitles),
        ['eight','nine','snooker','practice'],['brClassic','brIntl']]){
      const seen=new Set();
      for(const key of keys){
        const label=labels[key];
        assert.ok(label?.trim(),lang+' missing '+key);
        const value=label.trim().normalize('NFKC').toLocaleLowerCase(lang);
        assert.ok(!seen.has(value),lang+' duplicate '+key+' ('+label+')');
        seen.add(value);
      }
    }
  }
});

test('word puzzles and team play use their recognizable names',()=>{
  const localTaboo={de:'Tabu',es:'Tabú',pt:'Tabú',ru:'Табу',uk:'Табу'};
  for(const lang of locales){
    const labels=strings[lang];
    for(const titles of [gameTitles,bubbleTitles]){
      assert.equal(labels[titles.word],'Wordle',lang);
      assert.equal(labels[titles.giri],localTaboo[lang]??'Taboo',lang);
    }
    for(const key of ['duSweep','duPrime','duSeven']) assert.ok(labels[key]?.trim());
    assert.match(labels.prTitle,/^Prisma$/);
  }
  assert.equal(strings.en[gameTitles.poker],'Texas Hold’em');
  assert.equal(strings.zh[gameTitles.poker],'德州扑克');
  assert.equal(strings.ja[gameTitles.blackjack],'ブラックジャック');
});
