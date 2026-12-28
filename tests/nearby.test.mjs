import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {hasNearby,roomRequest} from '../app/src/main/assets/www/room-transport.mjs';

// Simulate the asynchronous WebMessageListener interface, with deliberately
// different delays per peer. The workers run the real JS transport, sessions,
// game, move validation and per-seat projections. No HTTP, radio or Play Services.
function channel(){
  const room='QWERTYabcdefghij01234567',roomCode='QWERTY';
  const guests=[],history=new Map(),moves=[];
  let views={},events=[],seq=0,locked=false,closed=false;
  return {moves,guests,dropNextAck:false,
    receive(peer,q){
      if(closed)return {error:'room-closed'};
      if(q.op==='create'||q.op==='join')assert.equal(q.game,'poker');
      else assert.equal(q.room,room);
      if(peer==='p0'){
        if(q.op==='create')return {room,roomCode,hostToken:'owner'};
        assert.equal(q.hostToken,'owner');
        if(q.op==='poll'){
          events=events.filter(e=>e.seq>q.ack);
          return {guests,events,locked};
        }
        if(q.op==='publish'){views=q.views;locked=q.locked;return {ok:true}}
        if(q.op==='close'){closed=true;return {ok:true}}
      }else{
        if(q.op==='join'){
          if(locked)return {error:'already-started'};
          if(guests.length===7)return {error:'room-full'};
          assert.ok(q.requestId);
          guests.push({id:peer,name:q.name,online:true,left:false});
          return {room,roomCode,id:peer,token:'seat-'+peer};
        }
        assert.equal(q.id,peer);
        assert.equal(q.token,'seat-'+peer);
        if(!guests.find(g=>g.id===peer).online)return {error:'nearby-offline'};
        if(q.op==='sync')return {view:views[peer]??null};
        if(q.op==='move'){
          moves.push(q);
          assert.ok(q.requestId);
          if(!history.has(q.requestId)){
            history.set(q.requestId,++seq);
            events.push({seq,id:peer,command:q.command});
          }
          if(this.dropNextAck){this.dropNextAck=false;return {error:'nearby-offline'}}
          return {ok:true,seq:history.get(q.requestId)};
        }
      }
      assert.fail('Unexpected '+q.op+' from '+peer);
    },
    inject(id,command){events.push({seq:++seq,id,command})}
  };
}

function device(t,link,index){
  const seat='p'+index;
  const worker=new Worker(new URL('./nearby-device.mjs',import.meta.url),{workerData:seat});
  t.after(()=>worker.terminate());
  return {seat,async run(action,...args){
    worker.postMessage({action,args});
    for(;;){
      const [{request,view,error}]=await once(worker,'message');
      if(!request){this.view=view;return error}
      const {id,body}=request;
      const reply=link.receive(seat,body);
      if(index)await delay([1,3,7][index%3]);
      worker.postMessage({response:{id,reply}});
    }
  }};
}

function verify(devices){
  const host=devices[0].view,privateCards=[];
  for(const {seat,view:v} of devices){
    assert.equal(v.me,seat);
    assert.equal(v.transport,'nearby');
    assert.equal(v.roomCode,'QWERTY');
    assert.equal(v.rev,host.rev);
    assert.equal(v.phase,host.phase);
    assert.deepEqual(v.seats,host.seats);
    assert.ok(!v.invite&&!v.hostToken&&!v.token);
    if(!host.board)continue;
    const b=v.board;
    assert.equal(b.turn,host.board.turn);
    assert.equal(b.pot,host.board.pot);
    assert.deepEqual(b.board,host.board.board);
    assert.equal(Boolean(b.actions),b.turn===seat);
    assert.ok(!('deck' in b));
    for(const p of b.players){
      if(p.id===seat){
        assert.ok(p.hole.every(Number.isInteger));
        privateCards.push(...p.hole);
      }else if(v.phase==='playing')assert.deepEqual(p.hole,[null,null]);
    }
    if(v.phase==='between')assert.deepEqual(b,host.board);
  }
  if(host.board)assert.equal(new Set(privateCards).size,devices.length*2);
}

for(const count of [2,4,8]){
  test('Nearby simulation: '+count+' poker devices, sync, private hands and lost ACK', {timeout:120000},async t=>{
    const link=channel(),devices=[];
    for(let i=0;i<count;i++){
      const d=device(t,link,i);
      assert.equal(await d.run('startSession'),'');
      devices.push(d);
    }
    if(count===8){
      const extra=device(t,link,8);
      assert.equal(await extra.run('startSession'),'room-full');
      assert.equal(extra.view,null);
    }
    const [host,...clients]=devices;
    async function sync(){
      assert.equal(await host.run('refresh'),'');
      await Promise.all(clients.map(async d=>assert.equal(await d.run('refresh'),'')));
      verify(devices);
    }
    await sync();
    assert.equal(host.view.seats.length,count);
    assert.equal(await host.run('start',null,host.view.rev),'');
    await sync();

    // Play a complete hand through showdown. No one folds or goes all in.
    let dropped=false;
    for(let step=0;step<4*count;step++){
      const {rev,board}=host.view;
      const actor=devices.find(d=>d.seat===board.turn);
      const move={type:actor.view.board.actions.check?'check':'call'};
      if(!dropped&&actor!==host){
        // Valid action for the right player, but an obsolete revision.
        link.inject(actor.seat,{rev:rev-1,move});
        await sync();
        assert.equal(host.view.rev,rev);

        // ACK lost after receipt. The host applies the move without the player
        // connected. Reopen the session with the original pending request.
        link.dropNextAck=true;
        assert.equal(await actor.run('move',move,rev),'nearby-offline');
        const guest=link.guests.find(g=>g.id===actor.seat);
        guest.online=false;
        assert.equal(await host.run('refresh'),'');
        assert.equal(host.view.rev,rev+1);
        assert.equal(host.view.seats.find(s=>s.id===actor.seat).online,false);
        assert.equal(await actor.run('refresh'),'nearby-offline');
        await actor.run('reopen');
        guest.online=true;
        assert.equal(await actor.run('refresh'),'');
        assert.equal(link.moves.length,2);
        assert.deepEqual(link.moves[1],link.moves[0]);
        assert.equal(actor.view.pendingMove,undefined);
        dropped=true;
      }else assert.equal(await actor.run('move',move,rev),'');
      await sync();
      assert.equal(host.view.rev,rev+1);
    }
    assert.ok(dropped);
    assert.equal(host.view.phase,'between');
    assert.equal(host.view.board.players.reduce((sum,p)=>sum+p.stack,0),1000*count);
    assert.equal(await host.run('next',null,host.view.rev),'');
    await sync();
    assert.equal(host.view.board.round,2);
    assert.equal(await host.run('leave'),'');
    for(const d of clients){
      assert.equal(await d.run('refresh'),'room-closed');
      assert.equal(d.view,null);
    }
  });
}

test('Nearby bridge isolates replies, ignores expired requests and never redirects to Wi-Fi',async t=>{
  const sent=[],timeouts=[];
  let wifiCalls=0;
  globalThis.LunariaCards={request(){wifiCalls++;return '{"ok":true}'}};
  t.after(()=>{delete globalThis.LunariaCards;delete globalThis.LunariaNearby});
  const sync=()=>roomRequest({op:'sync',room:'test'},'nearby');
  assert.equal(hasNearby(),false);
  await assert.rejects(sync(),/nearby-unavailable/);
  globalThis.LunariaNearby={postMessage:s=>sent.push(JSON.parse(s))};
  assert.equal(hasNearby(),true);
  t.mock.method(globalThis,'setTimeout',fn=>{timeouts.push(fn)});
  function reply(index,rev){
    const data=JSON.stringify({id:sent[index].id,reply:{view:{rev}}});
    globalThis.LunariaNearby.onmessage({data});
  }
  const stale=sync();
  timeouts[0]();
  await assert.rejects(stale,/nearby-timeout/);
  const first=sync(),second=sync();
  reply(0,0);
  reply(2,2);
  reply(2,9);
  reply(1,1);
  assert.deepEqual(await Promise.all([first,second]),[{view:{rev:1}},{view:{rev:2}}]);
  assert.equal(wifiCalls,0);
  assert.deepEqual(await roomRequest({op:'sync',room:'lan'}),{ok:true});
  assert.equal(wifiCalls,1);
});
