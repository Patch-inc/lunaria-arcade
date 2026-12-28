import test from 'node:test';
import assert from 'node:assert/strict';
import {LANGUAGES} from '../app/src/main/assets/www/flags.mjs';
import {cardText,sideResult,winnerText,seatAction,seatDescription} from '../app/src/main/assets/www/cards-i18n.mjs';

const text=lang=>(key,params)=>cardText(lang,key,params);
const en=text('en'), it=text('it');
const table={mode:'solo',me:'p0',board:{players:['b0','p0']}};

test('a win follows the seat, including reversed chess colours, guest and local views',()=>{
  const seats=i=>['Ada','You'][i];
  assert.equal(sideResult(en,table,1,seats),'You win!');
  assert.equal(sideResult(en,table,0,seats),'Ada wins');
  const guest={...table,mode:'guest',me:'b0'};
  assert.equal(sideResult(en,guest,0,i=>['You','Luna'][i]),'You win!');
  assert.equal(sideResult(en,guest,1,i=>['You','Luna'][i]),'Luna wins');
  const local={...table,mode:'local'};
  assert.equal(sideResult(en,local,1,i=>'Player '+(i+1)),'Player 2 wins');
  assert.equal(sideResult(it,table,1,i=>['Ada','Tu'][i]),'Hai vinto!');
  assert.equal(sideResult(it,table,0,i=>['Ada','Tu'][i]),'Vince Ada');
});

test('named players, private table nicknames and tournament champions use the right person',()=>{
  assert.equal(winnerText(en,table,'p0','Luna'),'You win!');
  assert.equal(winnerText(en,table,'p0','You',true),'You win the tournament!');
  assert.equal(winnerText(it,table,'p0','Tu',true),'Hai vinto il torneo!');
  assert.equal(winnerText(en,table,'b0','Ada',true),'Ada wins the tournament');
  assert.equal(winnerText(en,table,'b0','You'),'“You” wins');
  assert.equal(en('yourTurn'),'Your turn');
  assert.equal(en('turn',{name:'Ada'}),'Ada’s turn');
});

test('opposite partners share the win and a draw is distinct from a blackjack push',()=>{
  const teams={...table,board:{players:['p0','b0','b1','b2']}};
  const name=i=>['You','Ada','Olmo','Luce'][i];
  assert.equal(sideResult(en,teams,0,name),'Winners · You + Olmo');
  assert.equal(sideResult(en,teams,1,name),'Winners · Ada + Luce');
  assert.equal(sideResult(en,teams,null,name),'Draw');
  assert.equal(sideResult(en,table,null,name),'Draw');
  assert.equal(en('push'),'Push');
});

test('seat descriptions agree with the number of bots and completed actions differ from commands',()=>{
  assert.equal(seatDescription('en',0),'1 · You');
  assert.equal(seatDescription('en',1),'2 · You + 1 bot');
  assert.equal(seatDescription('en',7),'8 · You + 7 bots');
  assert.equal(seatDescription('en-GB',7),'8 · You + 7 bots');
  assert.equal(seatDescription('pl',3),'4 · Ty + 3 komputery');
  assert.equal(seatDescription('pl',5),'6 · Ty + 5 komputerów');
  assert.deepEqual(['check','call','fold','raise','allin'].map(k=>seatAction(en,k)),['Checked','Called','Folded','Raised','All-in']);
  assert.equal(en('raise'),'Raise to');
  assert.equal(en('fold'),'Fold');
});

test('all supported languages have complete self, opponent, tournament, draw and team announcements',()=>{
  for(const [lang] of LANGUAGES){
    const c=text(lang);
    const name=i=>['Ada',c('me')][i];
    for(const result of [
      sideResult(c,table,0,name),sideResult(c,table,1,name),sideResult(c,table,null,name),
      winnerText(c,table,'b0','Ada',true),winnerText(c,table,'p0',c('me'),true),
      c('teamWin',{name:'Ada + Teo'}),...Array.from({length:8},(_,n)=>seatDescription(lang,n))
    ]){
      assert.ok(result?.trim(),lang);
      assert.doesNotMatch(result,/\{\w+\}|undefined|You wins|Vince Tu|Tu vince/);
    }
    assert.ok(c('teamWin',{name:'Ada + Teo'}).includes('Ada + Teo'));
    if(lang!=='en')assert.notEqual(c('youChampion'),en('youChampion'),lang);
  }
});
