import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';
import {ITALIAN_GAMES,duelBot} from '../app/src/main/assets/www/duel-core.mjs';

function memory(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
function table(t,kind){
  const relay={guests:[],events:[],views:{}};
  const globals={localStorage:memory(),sessionStorage:memory(),LunariaCards:{request(json){
    const req=JSON.parse(json);
    if(req.op==='create'){relay.size=req.players;return JSON.stringify({room:'room',hostToken:'host',invite:'invite'})}
    if(req.op==='publish'){relay.views=req.views;relay.locked=req.locked}
    if(req.op==='poll')return JSON.stringify({guests:relay.guests,events:relay.events.splice(0)});
    return '{}';
  }}};
  for(const [name,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]});
  }
  const open=()=>openCards(kind,null,(_,err)=>{relay.error=err});
  let session=open();
  t.after(()=>session.dispose());
  return {session,relay,restore(){session.dispose();session=open();return session}};
}

for(const game of ITALIAN_GAMES){
  test(game+' four seats pass to the person on turn, even after reloading',async t=>{
    const f=table(t,game);
    let s=f.session;
    await s.start('local','Luna',0,{players:4});
    const seen=new Set();
    for(let k=0;k<45&&s.view().phase==='playing';k++){
      if(k===1)s=f.restore();
      const v=s.view();
      assert.equal(v.players,4);
      assert.equal(v.seats.filter(p=>p.bot).length,0);
      assert.equal(v.board.turn,v.me);
      assert.equal(v.board.players[v.board.you],v.me);
      seen.add(v.me);
      const mv=game==='sette'?{type:'stand'}:duelBot(v.board,1);
      await s.command('move',mv,v.rev);
      assert.equal(s.view().rev,v.rev+1);
    }
    assert.equal(seen.size,4);
    assert.ok(s.view().board.result);
    if(s.view().phase==='between'){
      await s.command('next',null,s.view().rev);
      assert.equal(s.view().board.number,2);
      assert.equal(s.view().me,s.view().board.turn);
    }
    await s.command('leave');
    assert.equal(f.restore().view(),null);
  });
  test(game+' Wi-Fi fills open seats and publishes a different private view for each guest',async t=>{
    const {session:s,relay:r}=table(t,game);
    await s.start('host','Luna',0,{players:4});
    assert.equal(r.size,4);assert.equal(s.view().seats.filter(p=>p.bot).length,3);
    await s.command('start',null,s.view().rev);
    assert.equal(r.error,'minSeats');assert.equal(r.locked,false);
    r.guests.push({id:'p1',name:'Leo',online:true});await s.refresh();
    await s.command('partner',{id:'p1'},s.view().rev);
    assert.equal(s.view().seats[game==='sette'?1:2].id,'p1');
    for(const id of ['p2','p3']){r.guests.push({id,name:id,online:true});await s.refresh()}
    assert.equal(s.view().seats.filter(p=>p.bot).length,0);
    assert.equal(s.view().seats[game==='sette'?1:2].id,'p1');
    await s.command('start',null,s.view().rev);assert.equal(r.locked,true);
    const v=s.view(),views=[v,...Object.values(r.views)];
    assert.equal(views.length,4);
    for(const x of views){
      assert.equal(x.board.players[x.board.you],x.me);
      assert.ok(!x.board.hands&&!x.board.stock&&!x.state);
      assert.equal(x.board.counts[x.board.you],x.board.hand.length);
    }
    const hands=views.flatMap(x=>x.board.hand);
    assert.equal(new Set(hands).size,hands.length);
    const act=views.find(x=>x.me===v.board.turn);
    const move=duelBot(act.board,1);
    if(act.me==='p0')await s.command('move',move,v.rev);
    else {r.events.push({id:act.me,seq:1,command:{rev:v.rev,move}});await s.refresh()}
    assert.equal(s.view().rev,v.rev+1);
    await s.command('move',move,v.rev);assert.equal(s.view().rev,v.rev+1);
    r.guests[0].left=true;r.guests[0].online=false;await s.refresh();
    assert.ok(!r.views.p1);
    assert.deepEqual(s.view().board.players,v.board.players);
  });
}

test('Italian seat preference preserves heads-up rooms and Scopone always uses four',async t=>{
  const {session:s,relay:r}=table(t,'briscola');
  await s.start('host','Luna',0,{players:2});
  assert.equal(s.view().seats.length,1);assert.equal(r.size,2);
  r.guests.push({id:'p1',name:'Leo',online:true});await s.refresh();
  await s.command('start',null,s.view().rev);
  assert.equal(s.view().board.players.length,2);
  await s.command('leave');
  const sc=openCards('scopone',null,()=>{});
  t.after(()=>sc.dispose());
  await sc.start('solo','Luna',1,{players:2});
  assert.equal(sc.view().board.players.length,4);assert.equal(sc.view().seats.filter(s=>s.bot).length,3);
});