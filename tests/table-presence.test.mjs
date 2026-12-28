import test from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {createTableRegistry,enableLiveTables} from '../app/src/main/assets/www/table-presence.mjs';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';

function fixture(mode='host'){
  const registry=createTableRegistry();
  let view={me:'p0',phase:'playing',transport:'nearby',roomCode:'PAPER2',seats:[
    {id:'p0',online:true},{id:'g',online:true},{id:'b',bot:true},{id:'l',left:true}
  ],board:{turn:'p0'}};
  const calls={starts:0,redraws:0,stops:0,moves:[],notify:null};
  function start(game,join,notify){
    calls.starts++;calls.notify=notify;
    return {
      mode,room:join||'r',view:()=>view,
      refresh:async()=>notify(view,''),
      command:async op=>{calls.moves.push(op);if(op==='leave')notify(null,'')},
      dispose(){calls.stops++}
    };
  }
  return {registry,calls,view,open:(room=null)=>registry.attach('poker',room,()=>calls.redraws++,start)};
}

test('A parked table updates presence without repainting an old screen or leaking a hand',async()=>{
  const {registry:r,calls:c,open,view:v}=fixture();
  const events=[];
  const unsubscribe=r.watch(s=>events.push(s));
  const table=open();
  await table.refresh();
  assert.equal(c.redraws,1);
  table.dispose();table.dispose();
  const [s]=r.list();
  assert.deepEqual([s.hosting,s.people,s.online,s.turn,s.nearby,s.code],[true,2,2,true,true,'PAPER2']);
  assert.ok(!('board' in s)&&!('seats' in s));
  c.notify(v,'');
  assert.equal(events.length,2);
  v.seats[1].online=false;
  c.notify({...v,pendingMove:true},'nearby-offline');
  assert.equal(c.redraws,1);
  assert.equal(r.list()[0].turn,false);
  assert.equal(r.list()[0].online,1);
  assert.equal(r.list()[0].interrupted,true);
  unsubscribe();
  const resumed=open();
  await table.command('leave');
  assert.deepEqual(c.moves,[]);
  await resumed.refresh();
  assert.equal(c.redraws,2);
  assert.equal(c.starts,1);
  assert.equal(events.length,3);
  assert.equal(r.list().length,0);
  resumed.dispose();
  assert.equal(await r.leave(s),false);
  assert.equal(await r.leave(r.list()[0]),true);
  assert.deepEqual(c.moves,['leave']);
  assert.equal(c.stops,1);
  assert.equal(r.list().length,0);
});

test('Guest reconnects to the same table, a lost seat stops its loop',()=>{
  const {registry:r,open,calls:c}=fixture('guest');
  open('a').dispose();
  assert.equal(r.list()[0].hosting,false);
  open('a').dispose();
  assert.equal(c.starts,1);
  c.notify(null,'room-closed');
  assert.deepEqual(r.list(),[]);
  assert.equal(c.stops,1);
});

test('Local games release their timers when navigating home',()=>{
  for(const mode of ['local','solo',undefined]){
    const {open,registry:r,calls:c}=fixture(mode??'');
    open().dispose();
    assert.equal(c.stops,1);
    assert.deepEqual(r.list(),[]);
  }
});

test('An actual Wi-Fi host accepts new arrivals on the home screen and closes once',async t=>{
  const memory=()=>{const m=new Map();return {
    setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k)}};
  let guests=[],creates=0,closes=0,latest={};
  const globals={localStorage:memory(),sessionStorage:memory(),LunariaCards:{request(json){
    const req=JSON.parse(json);
    if(req.op==='create'){creates++;return JSON.stringify({room:'table1',hostToken:'host'})}
    if(req.op==='poll')return JSON.stringify({guests,events:[]});
    if(req.op==='publish')latest=req.views;
    if(req.op==='close')closes++;
    return '{}';
  }}};
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  const r=enableLiveTables(), open=()=>openCards('scopone',null,()=>{});
  let s=open();
  try{
    await s.start('host','Luna',0,{players:4});
    s.dispose();
    assert.equal(r.list()[0].people,1);
    guests=[{name:'Ada',id:'guest',online:true}];
    for(let i=0;i<80&&r.list()[0]?.online!==2;i++)await delay(25);
    assert.equal(r.list()[0].online,2);
    assert.equal(latest.guest.me,'guest');
    s=open();
    assert.equal(s.view().seats.filter(x=>!x.bot).length,2);
    assert.equal(s.room,'table1');
    assert.equal(creates,1);
    s.dispose();
    await r.leave(r.list()[0]);
    assert.deepEqual(r.list(),[]);
    assert.equal(closes,1);
    assert.equal(sessionStorage.getItem('lunaria.cardtable.v1.scopone'),null);
  }finally{
    s.dispose();
    for(const entry of r.list())await r.leave(entry);
  }
});