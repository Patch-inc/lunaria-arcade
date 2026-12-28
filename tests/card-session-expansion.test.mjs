import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';

const games={ramino:10,scala40:13,machiavelli:13,canasta:15,italianpoker:5};

// The host publishes the guest's actual JSON payload. Poll manually so no
// timer or real network can race a turn or advance a bot during a reload.
function fixture(t,game){
  const events=[],errors=[];
  let guest,seq=0;
  const storage=()=>{
    const m=new Map();
    return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k),clear:()=>m.clear()};
  };
  function request(raw){
    const body=JSON.parse(raw);
    switch(body.op){
      case 'create':
        assert.equal(body.game,game);
        return JSON.stringify({room:'table',hostToken:'host'});
      case 'poll':
        return JSON.stringify({guests:[{id:'p1',name:'Iris',online:true}],events:events.splice(0)});
      case 'publish':
        guest=body.views.p1;
        return '{}';
      default:throw Error('unexpected request '+body.op);
    }
  }
  const env={sessionStorage:storage(),localStorage:storage(),LunariaCards:{request}};
  for(const [key,value] of Object.entries(env)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key]});
  }
  t.mock.method(globalThis,'setTimeout',()=>undefined);
  t.after(()=>assert.deepEqual(errors,[]));
  function open(){
    const table=openCards(game,null,(_,err)=>{if(err)errors.push(err)});
    t.after(()=>table.dispose());
    return table;
  }
  async function send(table,id,rev,move){
    if(id==='p0')return table.command('move',move,rev);
    events.push({seq:++seq,id,command:{rev,move}});
    await table.refresh();
    assert.equal(guest.ack,seq);
  }
  return {open,send,guest:()=>guest,clearSession:()=>env.sessionStorage.clear()};
}

function privateHand(v){
  const b=v.board;
  for(const key of ['hands','deck','exchanges'])assert.equal(key in b,false);
  assert.equal(Array.isArray(b.stock),false);
  if(v.game==='italianpoker'){
    assert.equal(b.players[b.me].id,v.me);
    const other=b.players[1-b.me];
    assert.deepEqual(other.cards,[]);
    assert.equal(other.score,null);
    if(b.turn!==v.me)assert.deepEqual(b.actions,{});
    return b.players[b.me].cards;
  }
  assert.equal(b.players[b.you],v.me);
  assert.equal(b.counts[b.you],b.hand.length);
  return b.hand;
}

function checkViews(host,guest){
  assert.equal(host.me,'p0');
  assert.equal(guest.me,'p1');
  assert.equal(host.rev,guest.rev);
  assert.equal(host.phase,guest.phase);
  assert.equal(host.board.turn,guest.board.turn);
  assert.equal('hostToken' in guest,false);
  const a=privateHand(host),b=privateHand(guest);
  assert.equal(new Set([...a,...b]).size,a.length+b.length);
  if(host.game!=='italianpoker'){
    assert.deepEqual(host.board.counts,[a.length,b.length]);
    assert.deepEqual(guest.board.counts,[a.length,b.length]);
  }
}

function action(game,b){
  if(game==='italianpoker')return {type:'check'};
  if(game==='machiavelli'||b.phase==='draw')return {type:'draw'};
  if(game==='canasta')return {type:'discard',card:b.hand[0]};
  return {type:'commit',table:b.table,discard:b.hand[0]};
}

for(const [game,size] of Object.entries(games)){
  test(game+' Wi-Fi hides other hands and accepts each seat only on the current revision',async t=>{
    const f=fixture(t,game),table=f.open();
    await table.start('host','Luna');
    await table.refresh();
    await table.command('start',null,table.view().rev);
    assert.equal(table.view().phase,'playing');
    assert.equal(privateHand(table.view()).length,size);
    assert.equal(privateHand(f.guest()).length,size);
    checkViews(table.view(),f.guest());
    const played=new Set();
    for(let i=0;i<4&&played.size<2;i++){
      const host=table.view(),guest=f.guest();
      const v=host.board.turn===host.me?host:guest;
      const move=action(game,v.board);
      // This move would be legal right now. Only its revision is wrong.
      await f.send(table,v.me,v.rev-1,move);
      assert.deepEqual(table.view(),host);
      assert.deepEqual(f.guest().board,guest.board);
      assert.equal(f.guest().rev,v.rev);
      await f.send(table,v.me,v.rev,move);
      assert.equal(table.view().rev,v.rev+1);
      checkViews(table.view(),f.guest());
      played.add(v.me);
    }
    assert.deepEqual(played,new Set(['p0','p1']));
  });

  test(game+' solo recovers the exact deal and turn after losing session storage',async t=>{
    const f=fixture(t,game),first=f.open();
    await first.start('solo','Luna',1);
    const initial=first.view();
    assert.equal(initial.phase,'playing');
    assert.equal(privateHand(initial).length,size);
    first.dispose();
    f.clearSession();
    const resumed=f.open();
    assert.deepEqual(resumed.view(),initial);
    if(initial.me===initial.board.turn){
      await resumed.command('move',action(game,initial.board),initial.rev);
    }else{
      const later=Date.now()+2500;
      t.mock.method(Date,'now',()=>later);
      await resumed.refresh();
    }
    assert.equal(resumed.view().rev,initial.rev+1);
  });
}
