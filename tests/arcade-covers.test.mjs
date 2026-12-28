import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {LANGUAGES} from '../app/src/main/assets/www/flags.mjs';
import {gameTitles,bubbleTitles} from '../app/src/main/assets/www/game-titles.mjs';
import {coverDeck} from '../app/src/main/assets/www/cover-decks.mjs';
import {coverCopy} from '../app/src/main/assets/www/cover-copy.mjs';

test('All illustrated help thumbnails are packaged, except UNO which uses the game atlas',()=>{
  for(const game of Object.keys({...gameTitles,...bubbleTitles})){
    if(game==='uno')continue;
    assert.ok(existsSync(new URL('../app/src/main/assets/www/art/covers/'+game+'.webp',import.meta.url)),game);
  }
});

test('Cover fans keep the full hand, a centered spread and a fixed orientation in RTL',()=>{
  const sizes={poker:2,italianpoker:5,blackjack:2,napoletane:3,briscola:3,scopa:3,scopone:4,
    tressette:3,sette:2,patience:3,klondike:3,spider:4,burraco:3,canasta:3,ramino:3,scala40:4,machiavelli:3};
  for(const [game,n] of Object.entries(sizes)){
    const hand=coverDeck(game);
    assert.match(hand,/dir="ltr" aria-hidden="true"/);
    assert.doesNotMatch(hand,/NaN|undefined/);
    const angles=Array.from(hand.matchAll(/--fan-angle:([\d.-]+)deg/g),m=>Number(m[1]));
    assert.equal(angles.length,n,game);
    assert.equal(angles[0],-angles.at(-1),game);
    assert.ok(angles.every((a,i)=>!i||a>angles[i-1]));
  }
  assert.equal(coverDeck('chess'),'');
});

test('Every short game objective is available across all app languages and pool modes',()=>{
  const keys=Object.keys(gameTitles).filter(k=>!['word','prisma','giri','cah','uno','spider','klondike','pool'].includes(k));
  for(const game of [...keys,'eight','nine','snooker','practice']){
    const en=coverCopy(game,'en');
    for(const [lang] of LANGUAGES){
      const goal=coverCopy(game,lang);
      assert.ok(goal.trim(),game+' '+lang);
      assert.equal(coverCopy(game,lang+'-XX'),goal);
      if(lang!=='en')assert.notEqual(goal,en,game+' '+lang);
    }
  }
  assert.equal(coverCopy('nine','unknown'),coverCopy('nine','en'));
});