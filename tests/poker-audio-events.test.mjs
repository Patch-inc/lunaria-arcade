import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';
import {pokerAudioRouter} from '../app/src/main/assets/www/poker-audio-events.mjs';
import {pokerStart,pokerNext,pokerMove,pokerView,pokerBot,pokerWithdraw} from '../app/src/main/assets/www/poker.mjs';
import {italianPokerStart,italianPokerMove,italianPokerView} from '../app/src/main/assets/www/italian-poker.mjs';

// Each device gets only its own player projection, as it would over Wi-Fi or Nearby.
function listener(game,me){
  const events=[];
  function note(kind,group,delay=0){
    assert.equal(group,game);
    if(kind==='collect')assert.ok(delay>=.4);
    events.push(kind);
  }
  const receive=pokerAudioRouter({playCard:note,playPokerFoley:note,playMaterial:(group,kind)=>note(kind,group)});
  const project=game==='poker'?pokerView:italianPokerView;
  return (state,rev,cardSound)=>{
    const view=JSON.parse(JSON.stringify({game,me,rev,board:project(state,me)}));
    const saved=structuredClone(view);
    receive(view,cardSound);
    receive({...view,pendingMove:true},cardSound);
    receive({...view,ack:42},cardSound);
    assert.deepEqual(view,saved);
    return events.splice(0);
  };
}
const texas=()=>pokerStart(['p0','p1'],{button:0});
function italian(){
  const s=italianPokerStart(['p0','p1']);
  s.dealer=1;s.pending=[0,1];s.turn=0;
  s.hands=[[0,13,25,11,10],[8,21,35,49,37]];
  return s;
}

test('Hold’em hears each confirmed check, even across a street reset, and collects only the losing hand',()=>{
  let s=texas(),rev=1;
  const host=listener('poker','p0'),guest=listener('poker','p1');
  function both(sounds,cardSound){
    assert.deepEqual(host(s,rev,cardSound),sounds);
    assert.deepEqual(guest(s,rev,cardSound),sounds);
  }
  both([],'deal'); // Restoring an existing board is silent.
  s=pokerMove(s,'p0',{type:'call'});rev++;both(['chips']);
  const preflop=s;
  const bot=pokerBot(pokerView(s,'p1'),()=>.95,0);
  assert.equal(bot.type,'check');
  s=pokerMove(s,'p1',bot);rev++;
  assert.equal(s.phase,'flop');assert.equal(s.players[1].lastAction,null);
  both(['check'],'deal');
  assert.deepEqual(guest(preflop,rev-1,'deal'),[]); // Old relay snapshot.
  assert.deepEqual(guest(s,rev,'deal'),[]);
  while(s.phase!=='river'){
    s=pokerMove(s,s.players[s.turn].id,{type:'check'});rev++;
    both(['check'],s.turn===1?'slide':null);
  }
  s.board=[1,15,29,43,7];s.players[0].hole=[0,13];s.players[1].hole=[8,21];
  s=pokerMove(s,'p1',{type:'check'});rev++;both(['check']);
  s=pokerMove(s,'p0',{type:'check'});rev++;
  assert.equal(s.phase,'finished');
  assert.deepEqual(host(s,rev,'deal'),['check']);
  assert.deepEqual(guest(s,rev,'deal'),['check','collect']);
  s=pokerNext(s);rev++;both(['shuffle'],'shuffle');
});

test('A fold ending the pot is one slide on both devices, with no losing showdown or false knock',()=>{
  for(const game of ['poker','italianpoker']){
    let s=game==='poker'?texas():italian();
    const host=listener(game,'p0'),guest=listener(game,'p1');
    const move=game==='poker'?pokerMove:italianPokerMove;
    if(game==='italianpoker')s=move(s,'p0',{type:'raise'});
    host(s,2);guest(s,2);
    s=move(s,game==='poker'?'p0':'p1',{type:'fold'});
    assert.deepEqual(host(s,3,'slide'),['fold']);
    assert.deepEqual(guest(s,3,'slide'),['fold']);
  }
  const s=texas(),host=listener('poker','p0');
  host(s,1);
  assert.deepEqual(host(pokerWithdraw(s,['p1']),2),[]);
});

test('Italian draw poker distinguishes bets, stand pat and showdown from a check',()=>{
  const s=italian(),host=listener('italianpoker','p0'),guest=listener('italianpoker','p1');
  host(s,1);guest(s,1);
  let rev=1;
  for(const [id,type,sounds,cardSound] of [
    ['p0','raise',['chips']],['p1','call',['chips']],['p0','draw',[]],
    ['p1','draw',['slide'],'slide'],['p0','check',['check']]
  ]){
    italianPokerMove(s,id,{type,cards:[]});rev++;
    assert.deepEqual(host(s,rev,cardSound),sounds);
    assert.deepEqual(guest(s,rev,cardSound),sounds);
  }
  italianPokerMove(s,'p1',{type:'check'});rev++;
  assert.deepEqual(host(s,rev),['check']);
  assert.deepEqual(guest(s,rev),['check','collect']);
});

test('Passing without opening the Italian pot knocks but does not collect, and catch-up never guesses past gestures',()=>{
  const s=italian(),host=listener('italianpoker','p0'),guest=listener('italianpoker','p1');
  host(s,1);guest(s,1);
  italianPokerMove(s,'p0',{type:'check'});
  assert.deepEqual(host(s,2),['check']);
  italianPokerMove(s,'p1',{type:'check'});
  assert.equal(s.result.unopened,true);
  assert.deepEqual(host(s,3),['check']);
  assert.deepEqual(guest(s,3),[]);
});

test('No collection on a split or a side pot win. A returned uncalled bet alone is not a win',()=>{
  for(const mode of ['split','side','refund']){
    const s=texas(),guest=listener('poker','p1');
    guest(s,1);
    const win=id=>({id,amount:10});
    s.turn=null;s.phase='finished';
    s.pots=[{winners:mode==='split'?[win('p0'),win('p1')]:[win('p0')]}];
    if(mode!=='split')s.pots.push({refund:mode==='refund',winners:[win('p1')]});
    assert.deepEqual(guest(s,2),mode==='refund'?['collect']:[]);
  }
});

test('Guest sync waits for authoritative move, ignores repeated acknowledgement and stale revision',async t=>{
  const events=[];
  const receive=pokerAudioRouter({
    playCard:kind=>events.push(kind),playPokerFoley:kind=>events.push(kind),playMaterial:(_,kind)=>events.push(kind)
  });
  const s=pokerMove(texas(),'p0',{type:'call'});
  const before={game:'poker',host:'p0',me:'p1',mode:'guest',rev:2,phase:'playing',board:pokerView(s,'p1'),ack:0,seats:[]};
  const after={...before,rev:3,ack:1,board:pokerView(pokerMove(s,'p1',{type:'check'}),'p1')};
  let view=before;
  const memory=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
  const bridge={request(text){
    const req=JSON.parse(text);
    if(req.op==='join')return JSON.stringify({id:'p1',token:'guest'});
    if(req.op==='sync')return JSON.stringify({view});
    if(req.op==='move')return JSON.stringify({ok:true,seq:1});
    return '{}';
  }};
  for(const [key,value] of Object.entries({localStorage:memory(),sessionStorage:memory(),LunariaCards:bridge})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
  }
  const session=openCards('poker','test-room',v=>receive(v,null));
  try{
    await session.start('guest','Luna');
    await session.command('move',{type:'check'},2);
    assert.equal(session.view().pendingMove,true);
    await session.refresh();
    assert.deepEqual(events,[]);
    view=after;await session.refresh();
    assert.deepEqual(events,['check']);
    view=before;await session.refresh();
    view=after;await session.refresh();await session.refresh();
    assert.deepEqual(events,['check']);
  }finally{session.dispose()}
});
