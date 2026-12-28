import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';
import {duelBot} from '../app/src/main/assets/www/duel-core.mjs';

function table(t,request){
  const sessionStorage=new Map(),localStorage=new Map();
  const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
  const env={sessionStorage:storage(sessionStorage),localStorage:storage(localStorage)};
  if(request)env.LunariaCards={request:text=>JSON.stringify(request(JSON.parse(text)))};
  for(const [key,value] of Object.entries(env)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,key,old);else delete globalThis[key];});
  }
  const errors=[];
  function open(){
    const session=openCards('backgammon',null,(_,err)=>{if(err)errors.push(err);});
    t.after(()=>session.dispose());
    return session;
  }
  t.after(()=>assert.deepEqual(errors,[]));
  return {open,sessionStorage,localStorage};
}

function opening(v,own,other){
  const b=v.board;
  assert.equal(v.host,'p0');
  assert.equal(v.seats[0].id,'p0');
  assert.equal(v.bgSide,own);
  assert.equal(b.you,own);
  assert.equal(b.players[own],v.me);
  assert.equal(b.players[1-own],other);
  assert.equal(b.opening,true);
  assert.notEqual(b.roll[0],b.roll[1]);
  assert.deepEqual(b.dice,b.roll);
  assert.equal(b.turn,b.players[b.roll[0]>b.roll[1]?0:1]);
  assert.equal(b.moves.length>0,b.turn===v.me);
}

for(const black of [false,true])test('backgammon solo as '+(black?'black':'white')+' survives reload, bot turns, scoring and rematch',async t=>{
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const {open,sessionStorage}=table(t);
  const first=open();
  await first.start('solo','Luna',1,{black});
  const start=first.view();
  opening(start,+black,'b0');
  first.dispose();
  sessionStorage.clear();
  const session=open();
  assert.deepEqual(session.view().board,start.board);
  let v=session.view();
  for(let n=0;v.phase==='playing'&&n<4000;n++){
    if(v.board.turn===v.me)await session.command('move',duelBot(v.board),v.rev);
    else {now+=2000;await session.refresh();}
    const next=session.view();
    assert.equal(next.rev,v.rev+1);
    v=next;
  }
  assert.equal(v.phase,'finished');
  const winner=v.board.off.indexOf(15);
  assert.ok(v.board.result.points[winner]>0);
  assert.equal(v.board.totals[1-winner],0);
  assert.equal(v.board.players[winner],winner===+black?'p0':'b0');
  await session.command('rematch',null,v.rev);
  opening(session.view(),+black,'b0');
  assert.deepEqual(session.view().board.totals,[0,0]);
});

test('a saved table from before the color picker defaults to white',async t=>{
  const {open,sessionStorage,localStorage}=table(t);
  const first=open();
  await first.start('solo','Luna');
  first.dispose();
  sessionStorage.clear();
  const key='lunaria.cardtable.v1.backgammon.solo',data=JSON.parse(localStorage.get(key));
  delete data.black;
  localStorage.set(key,JSON.stringify(data));
  opening(open().view(),0,'b0');
});

for(const black of [false,true])test('backgammon Wi-Fi host as '+(black?'black':'white')+' assigns the opposite side to the guest',async t=>{
  const events=[];
  let guest;
  const {open}=table(t,body=>{
    if(body.op==='create')return {room:'test',hostToken:'host'};
    if(body.op==='poll')return {guests:[{id:'p1',name:'Iris',online:true}],events:events.splice(0)};
    if(body.op==='publish'){guest=body.views.p1;return {};}
    throw Error('unexpected command');
  });
  const initial=open();
  await initial.start('host','Luna',0,{black});
  await initial.refresh();
  assert.equal(initial.view().bgSide,+black);
  assert.equal(guest.bgSide,1-black);
  initial.dispose();
  const session=open();
  await session.command('start',null,session.view().rev);
  opening(session.view(),+black,'p1');
  opening(guest,1-black,'p0');
  let seq=0;
  const played=new Set();
  for(let n=0;played.size<2&&n<10;n++){
    const host=session.view(),v=host.board.turn===host.me?host:guest;
    const move=duelBot(v.board);
    if(v===guest){
      events.push({seq:++seq,id:v.me,command:{move,rev:v.rev}});
      await session.refresh();
      assert.equal(guest.ack,seq);
    }else await session.command('move',move,v.rev);
    assert.equal(guest.rev,v.rev+1);
    assert.deepEqual(guest.board.board,session.view().board.board);
    assert.equal(guest.board.turn,session.view().board.turn);
    if(move.type==='step')played.add(v.me);
  }
  assert.deepEqual(played,new Set(['p0','p1']));
});

for(const black of [false,true])test('shared backgammon, player 1 as '+(black?'black':'white')+': manual turns, resume and rematch',async t=>{
  const {open,sessionStorage}=table(t);
  let session=open();
  await session.start('local','Luna',0,{black});
  const seats=black?['p1','p0']:['p0','p1'];
  const checkOpening=()=>{
    const v=session.view(),b=v.board;
    assert.deepEqual(v.seats.map(s=>s.id),['p0','p1']);
    assert.deepEqual(b.players,seats);
    assert.equal(b.opening,true);
    assert.notEqual(b.roll[0],b.roll[1]);
    assert.equal(v.me,seats[b.roll[0]>b.roll[1]?0:1]);
    assert.deepEqual(b.dice,b.roll);
  };
  checkOpening();
  let v=session.view();
  const played=new Set();
  for(let n=0;v.phase==='playing'&&n<4000;n++){
    const b=v.board;
    assert.equal(v.mode,'local');
    assert.deepEqual(b.players,seats);
    assert.equal(v.me,b.turn);
    assert.equal(seats[b.you],v.me);
    assert.equal(v.bgSide,b.you);
    if(!played.has(v.me)){
      if(played.size===1){
        session.dispose();
        sessionStorage.clear();
        session=open();
        assert.deepEqual(session.view().board,b);
      }
      await session.refresh();
      assert.equal(session.view().rev,v.rev);
      played.add(v.me);
    }
    // Both seats must submit their own input. Use the planner only to choose legal test moves.
    await session.command('move',duelBot(b),v.rev);
    const next=session.view();
    assert.equal(next.rev,v.rev+1);
    v=next;
  }
  assert.deepEqual(played,new Set(seats));
  assert.equal(v.phase,'finished');
  const winner=v.board.off.indexOf(15);
  assert.ok(v.board.result.points[winner]>0);
  assert.equal(v.board.totals[1-winner],0);
  await session.command('rematch',null,v.rev);
  checkOpening();
  assert.deepEqual(session.view().board.totals,[0,0]);
});

test('shared backgammon, both on bar: player 2 must enter before moving other checkers',async t=>{
  const {open,sessionStorage}=table(t),first=open();
  await first.start('local','Luna',0,{black:true});
  first.dispose();
  const key='lunaria.cardtable.v1.backgammon',data=JSON.parse(sessionStorage.get(key));
  const board=Array(24).fill(0);
  board[5]=14;board[18]=-14;
  Object.assign(data.state.table,{turn:0,board,bar:[1,1],off:[0,0],opening:false,dice:[3,2],roll:[3,2]});
  sessionStorage.set(key,JSON.stringify(data));
  const session=open();
  let v=session.view();
  assert.equal(v.me,'p1');
  assert.ok(v.board.moves.every(m=>m.from===24));
  await session.command('move',{type:'step',from:24,to:21,die:3},v.rev);
  v=session.view();
  assert.equal(v.me,'p1');
  assert.deepEqual(v.board.bar,[0,1]);
  await session.command('move',{type:'step',from:5,to:3,die:2},v.rev);
  assert.equal(session.view().me,'p0');
  assert.deepEqual(session.view().board.dice,[]);
});

test('offline Android backgammon restores the latest move, migrates older saves and honors explicit leave',async t=>{
  const {open,sessionStorage,localStorage}=table(t);
  const key='lunaria.cardtable.v1.backgammon.solo';
  const old=Object.getOwnPropertyDescriptor(globalThis,'LunariaBoardSave');
  let stored=null;
  const native={load:()=>stored,store:s=>{stored=s;return true;}};
  Object.defineProperty(globalThis,'LunariaBoardSave',{value:native,configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'LunariaBoardSave',old);else delete globalThis.LunariaBoardSave;});
  const first=open();
  await first.start('local','Luna',0,{black:true});
  const before=localStorage.get(key),v=first.view();
  await first.command('move',duelBot(v.board),v.rev);
  const after=first.view();
  first.dispose();
  sessionStorage.clear();
  localStorage.set(key,before);
  const restored=open();
  assert.deepEqual(restored.view().board,after.board);
  await restored.command('leave');
  restored.dispose();
  assert.equal(stored,'');
  assert.equal(localStorage.has(key),false);
  localStorage.set(key,before);
  assert.equal(open().view(),null);
  stored=null;
  const legacy=open();
  assert.deepEqual(legacy.view().board,v.board);
  assert.equal(JSON.parse(stored).mode,'local');
  await legacy.command('leave');
  await legacy.start('solo','Luna',1,{black:false});
  assert.equal(JSON.parse(stored).mode,'solo');
});

test('a Wi-Fi backgammon host cannot replace a saved offline board',async t=>{
  const {open}=table(t,body=>{
    if(body.op==='create')return {room:'test',hostToken:'host'};
    if(body.op==='publish')return {};
    if(body.op==='poll')return {guests:[],events:[]};
    throw Error('unexpected command');
  });
  const old=Object.getOwnPropertyDescriptor(globalThis,'LunariaBoardSave');
  const writes=[];
  Object.defineProperty(globalThis,'LunariaBoardSave',{value:{load:()=>null,store:s=>writes.push(s)},configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'LunariaBoardSave',old);else delete globalThis.LunariaBoardSave;});
  const host=open();
  await host.start('host','Luna');
  await host.refresh();
  assert.deepEqual(writes,[]);
});
