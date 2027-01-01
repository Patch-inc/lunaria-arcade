import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';

test('a guest retries a lost reply with the same id and waits for the host to consume the move',async()=>{
  function memory(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};}
  const old=Object.fromEntries(['localStorage','sessionStorage','LunariaCards'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  const props={localStorage:memory(),sessionStorage:memory()};
  const events=[];
  const observed={game:'battleship',me:'p1',host:'p0',phase:'playing',rev:5,ack:0,board:{turn:'p1'},seats:[]};
  let lose=true;
  props.LunariaCards={request(text){
    const body=JSON.parse(text);
    if(body.op==='join')return JSON.stringify({id:'p1',token:'guest'});
    if(body.op==='sync')return JSON.stringify({view:observed});
    if(body.op==='move'){
      events.push(body);
      if(lose){lose=false;throw Error('offline');}
      return JSON.stringify({ok:true,seq:4});
    }
    return '{}';
  }};
  let session;
  try {
    for(const [k,value] of Object.entries(props))Object.defineProperty(globalThis,k,{value,configurable:true});
    session=openCards('battleship','test-room',()=>{});
    await session.start('guest','Luna');
    await session.command('move',{type:'fire',cell:9},5);
    await session.refresh();
    await session.command('move',{type:'fire',cell:8},5);
    assert.equal(events.length,2);
    assert.equal(events[0].requestId,events[1].requestId);
    assert.deepEqual(events[1].command.move,{type:'fire',cell:9});
    session.dispose();
    session=openCards('battleship','test-room',()=>{});
    await session.command('move',{type:'fire',cell:6},5);
    assert.equal(events.length,2);
    observed.ack=4;await session.refresh();
    await session.command('move',{type:'fire',cell:7},5);
    assert.equal(events.length,3);assert.notEqual(events[0].requestId,events[2].requestId);
  } finally {
    session?.dispose();
    for(const [k,desc] of Object.entries(old)){if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];}
  }
});
