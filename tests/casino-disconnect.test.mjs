import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards,casinoReady} from '../app/src/main/assets/www/card-session.mjs';
import {pokerStart,pokerNext,pokerMove,pokerWithdraw,pokerView} from '../app/src/main/assets/www/poker.mjs';

const chips=s=>s.players.reduce((sum,p)=>sum+p.stack+(s.phase==='finished'?0:p.total),0);
const first=(ids=['a','b'])=>pokerStart(ids,{button:0,levelEvery:0});

test('heads-up withdrawal decides the hand even while it is the other player’s turn',()=>{
  for(const id of ['a','b']){
    const s=first(),before=JSON.stringify(s);
    const result=pokerWithdraw(s,[id]);
    assert.equal(JSON.stringify(s),before);
    assert.equal(result.phase,'finished');
    assert.equal(result.champion,id==='a'?'b':'a');
    assert.equal(result.tournamentOver,true);
    assert.deepEqual(result.shown,[]);
    assert.equal(chips(result),2000);
    assert.throws(()=>pokerNext(result),/next/);
    assert.equal(pokerWithdraw(result,[id]),result);
  }
});

test('departing all-in hand keeps the right to its pot, without creating a rematch deadlock',()=>{
  let s=first();
  // Two aces beat two kings on this board. Host b will lose the last of their chips.
  s.players[0].hole=[0,13];s.players[1].hole=[12,25];
  s.deck=[1,16,30,46,9,10,22,32].reverse();
  s=pokerMove(s,'a',{type:'allin'});
  s=pokerWithdraw(s,['a']);
  assert.equal(s.players[0].folded,false);
  assert.equal(s.players[s.turn].id,'b');
  s=pokerMove(s,'b',{type:'call'});
  assert.equal(s.phase,'finished');assert.equal(s.tournamentOver,true);
  assert.deepEqual(s.players.map(p=>p.stack),[2000,0]);assert.equal(s.champion,null);
  assert.throws(()=>pokerNext(s),/next/);
});

test('no retired stack is dealt cards, charged blinds or counted as a contender',()=>{
  let s=first(['a','b','c','d']);
  const actor=s.players[s.turn].id;
  s=pokerWithdraw(s,['b']);
  assert.equal(s.players[s.turn].id,actor);
  const stack=s.players[1].stack;
  while(s.phase!=='finished'){
    const id=s.players[s.turn].id;
    const type=id==='b'?'fold':pokerView(s,id).actions.check?'check':'call';
    s=pokerMove(s,id,{type});
  }
  assert.equal(chips(s),4000);
  s=pokerWithdraw(s,['c']);
  for(let i=0;i<5;i++){
    s=pokerNext(s);
    assert.equal(s.players[1].stack,stack);
    assert.ok([0,3].includes(s.smallSeat)&&[0,3].includes(s.bigSeat));
    for(const k of [1,2]){
      assert.deepEqual(s.players[k].hole,[]);
      assert.equal(s.players[k].bet,0);assert.equal(s.players[k].inHand,false);
    }
    s=pokerMove(s,s.players[s.turn].id,{type:'fold'});
    assert.equal(chips(s),4000);
  }
  const done=pokerWithdraw(s,['d']);
  assert.equal(done.champion,'a');assert.equal(done.tournamentOver,true);
});

function host(t,game,transport){
  const mem=()=>{
    const m=new Map();
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  };
  const relay={guests:[],events:[],errors:[],views:{},locked:false};
  const request=b=>{
    if(b.op==='create')return {room:'test',hostToken:'host'};
    if(b.op==='poll')return {guests:relay.guests,events:relay.events.splice(0)};
    if(b.op==='publish'){relay.views=b.views;relay.locked=b.locked;return {}}
    if(b.op==='close')return {};
    throw Error('unexpected '+b.op);
  };
  const env={sessionStorage:mem(),localStorage:mem()};
  if(transport==='nearby')env.LunariaNearby={postMessage(raw){
    const {id,body}=JSON.parse(raw);
    queueMicrotask(()=>this.onmessage({data:JSON.stringify({id,reply:request(body)})}));
  }};
  else env.LunariaCards={request:raw=>JSON.stringify(request(JSON.parse(raw)))};
  for(const [k,value] of Object.entries(env)){
    const old=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else delete globalThis[k]});
  }
  t.mock.method(globalThis,'setTimeout',()=>undefined);
  const s=openCards(game,null,(_,err)=>{if(err)relay.errors.push(err)});
  t.after(()=>s.dispose());
  return {s,relay,start:()=>s.start('host','Luna',0,transport==='nearby'?{transport}:{})};
}

for(const network of ['wifi','nearby']){
  for(const game of ['poker','blackjack'])test(network+' '+game+' cannot start with a disconnected guest',async t=>{
    const {s,relay:r,start}=host(t,game,network);
    r.guests.push({id:'p1',name:'Iris',online:false});
    await start();await s.refresh();
    assert.equal(casinoReady(game,s.view().seats),false);
    await s.command('start',null,s.view().rev);
    assert.deepEqual(r.errors,['minSeats']);assert.equal(r.locked,false);
    assert.equal(s.view().phase,'waiting');assert.equal(s.view().board,null);
    r.guests[0].online=true;
    await s.refresh();assert.equal(casinoReady(game,s.view().seats),true);
    await s.command('start',null,s.view().rev);
    assert.equal(r.locked,true);assert.ok(s.view().board);
  });
  test(network+' host keeps a temporary absence and closes a heads-up tournament on permanent departure',async t=>{
    const {s,relay:r,start}=host(t,'poker',network);
    const g={id:'p1',name:'Iris',online:true};
    r.guests.push(g);await start();await s.refresh();
    await s.command('start',null,s.view().rev);
    const prior=s.view(),cards=r.views.p1.board.players[1].hole;
    g.online=false;await s.refresh();assert.equal(s.view().phase,'playing');
    g.online=true;await s.refresh();
    assert.deepEqual(s.view().board,prior.board);
    assert.deepEqual(r.views.p1.board.players[1].hole,cards);
    g.left=true;g.online=false;await s.refresh();
    const result=s.view();
    assert.equal(result.phase,'finished');assert.equal(result.board.champion,'p0');
    assert.equal(result.board.players.reduce((sum,p)=>sum+p.stack,0),2000);
    assert.deepEqual(r.views,{});
    await s.command('rematch',null,result.rev);
    assert.equal(s.view().phase,'waiting');assert.equal(r.locked,false);
    assert.equal(s.view().seats.length,1);assert.deepEqual(r.errors,[]);
  });
  for(const game of ['canasta','burraco'])test(network+' '+game+' two-player lobby waits for a real partner',async t=>{
    const {s,relay:r,start}=host(t,game,network);await start();
    assert.equal(s.view().players,2);assert.equal(s.view().seats.length,1);
    r.guests.push({id:'p1',name:'Iris',online:true});await s.refresh();
    assert.deepEqual(s.view().seats.map(p=>p.id),['p0','p1']);
    await s.command('start',null,s.view().rev);
    assert.equal(s.view().phase,'playing');assert.deepEqual(r.errors,[]);
  });
}