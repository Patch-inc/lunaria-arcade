import test from 'node:test';
import assert from 'node:assert/strict';
import {saveBotLevel,botLevel} from '../app/src/main/assets/www/bot-level.mjs';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';
import {rummyStart,rummyView,rummyBot,rmValidate} from '../app/src/main/assets/www/rummy.mjs';
import {italianBot,halfValue} from '../app/src/main/assets/www/italian-cards.mjs';
import {blackjackBot,bjValue} from '../app/src/main/assets/www/blackjack.mjs';
import {startDuel,duelMove,duelBot,duelView} from '../app/src/main/assets/www/duel-core.mjs';
import {burracoBot} from '../app/src/main/assets/www/burraco-bot.mjs';
import {makeMeld,canPlay} from '../app/src/main/assets/www/burraco.mjs';

test('Independent pregame choices, restored sessions and five-level Four',async()=>{
  const storage=new Map();
  globalThis.sessionStorage=globalThis.localStorage={
    getItem:key=>storage.get(key)??null,setItem:(key,v)=>storage.set(key,v),removeItem:key=>storage.delete(key)
  };
  try{
    saveBotLevel('scala40',0);saveBotLevel('ramino',2);saveBotLevel('ramino',-1);
    assert.deepEqual(['scala40','canasta','ramino'].map(botLevel),[0,1,2]);
    for(const [game,level] of [['scala40',0],['ramino',2],['canasta',1],['four',4],['battleship',2]]){
      const params=['four','battleship'].includes(game)?{level}:{};
      const table=openCards(game,null,()=>{});
      try{
        await table.start('solo','Luna',1,params);
        assert.equal(JSON.parse(storage.get('lunaria.cardtable.v1.'+game)).level,level);
        if(game==='four')assert.equal(table.view().board.level,4);
      }finally{table.dispose()}
      saveBotLevel(game,1);
      const resume=openCards(game,null,()=>{});
      try{
        assert.equal(JSON.parse(storage.get('lunaria.cardtable.v1.'+game)).level,level);
        await resume.command('leave');
      }finally{resume.dispose()}
    }
  }finally{delete globalThis.sessionStorage;delete globalThis.localStorage}
});

test('Scala 40 and Rummy can count both copies on hard. Hints retain full strength',()=>{
  for(const kind of ['scala40','ramino']){
    const s=Object.assign(rummyStart(kind,['a','b']),{turn:0,turns:5,phase:'play',
      hands:[[10,49],[15,26,38]],pile:[50,102,48,100],opened:[true,true]});
    const v=rummyView(s,'a');
    const plays=[0,1,2].map(n=>rummyBot(v,n));
    for(const m of plays)assert.equal(rmValidate(v,m),null);
    assert.deepEqual(plays.map(m=>m.discard),[10,10,49]);
    assert.deepEqual(rummyBot(v),plays[2]);
    s.hands[1]=[13,14,15];
    assert.deepEqual(plays,[0,1,2].map(n=>rummyBot(rummyView(s,'a'),n)));
  }
});
test('Machiavelli can split a seven-card run on hard while keeping both ends valid',()=>{
  const s=Object.assign(rummyStart('machiavelli',['a','b']),{turn:0,table:[[0,1,2,3,4,5,6]],hands:[[16,29],[30]]});
  const v=rummyView(s,'a');
  for(const level of [0,1])assert.equal(rummyBot(v,level).type,'draw');
  const move=rummyBot(v,2);
  assert.equal(move.type,'commit');
  assert.equal(rmValidate(v,move),null);
  assert.deepEqual(move.table.map(a=>a.length),[3,3,3]);
});
test('Burraco expert considers the whole discard pile when protecting a clean run',()=>{
  const v={variant:'classic',players:['a','b'],you:0,team:0,turn:'a',phase:'play',hand:[34,19,20],
    melds:[[],[makeMeld([28,29,30,31,32])]],pile:[33],counts:[3,6],stockCount:30,pots:[true,true],blocked:null,required:false};
  for(const level of [0,1,2])assert.ok(canPlay(v,burracoBot(v,level)));
  assert.equal(burracoBot(v,0).card,34);
  assert.notEqual(burracoBot(v,2).card,34);
  assert.deepEqual(burracoBot(v),burracoBot(v,2));
});
test('Blackjack levels affect only the optional computer player seats',()=>{
  const turn='b0';
  const ask=(cards,dealer,level)=>blackjackBot({turn,handIndex:0,actions:['hit','stand','double'],
    dealer:[dealer,null],seats:[{id:turn,hands:[{cards,value:bjValue(cards)}]}]},level).type;
  assert.deepEqual([0,1,2].map(l=>ask([9,4],5,l)),['hit','stand','stand']);
  assert.deepEqual([0,1,2].map(l=>ask([0,5],5,l)),['stand','hit','double']);
});
test('Sette e mezzo respects the tie, the matta, and forced stops',()=>{
  const v={kind:'sette',dealer:1,hand:[4],table:[],other:[null]};
  assert.equal(italianBot(v,0,0).type,'stand');
  assert.equal(italianBot(v,0,1).type,'hit');
  for(const level of [0,1,2]){
    assert.equal(italianBot({...v,hand:[6,7]},0,level).type,'stand');
    assert.equal(italianBot({...v,hand:[9,17],other:[6,7]},1,level).type,'stand');
  }
  assert.equal(halfValue([9,17]),15);
  for(const x of [0,1,2,3,4,5,6,7,9])assert.ok(['hit','stand'].includes(italianBot({...v,hand:[x]},0,2).type));
});
test('All three duel strengths play legal turns with only seat information',()=>{
  for(const kind of ['scopa','sette','briscola','tressette','battleship','backgammon']){
    for(const level of [0,1,2]){
      const game=startDuel(kind,['a','b']);
      for(let n=0;n<1500&&!game.result;n++){
        const id=game.players[game.table.turn],v=duelView(game,id);
        assert.equal(v.hands,undefined);
        const m=duelBot(v,level);
        duelMove(game,id,m);
      }
      assert.ok(game.result,kind+' level '+level);
    }
  }
});
