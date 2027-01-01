import test from 'node:test';
import assert from 'node:assert/strict';
import {unoDeck,unoColor,unoKind} from '../app/src/main/assets/www/uno-core.mjs';
import {unoSession} from '../app/src/main/assets/www/uno-session.mjs';

// Exercise the real session, host and guest paths with an in-memory relay.
// Delivery is intentionally ambiguous on the first guest action: the relay
// records the request, but the reply is lost. No actual radios are used.
function relay(transport){
  const guests=[],events=[],views={},receipts=new Map();
  let locked=false,failed=false,retries=0;
  async function send(body,channel){
    assert.equal(channel,transport);
    switch(body.op){
      case 'create':
        assert.equal(body.game,'uno');
        return {room:'table123',roomCode:'123456',hostToken:'host-token',invite:'host-only'};
      case 'join':{
        assert.equal(locked,false);
        assert.equal(channel==='nearby'?body.game:body.room,channel==='nearby'?'uno':'table123');
        const id='p'+(guests.length+1);
        guests.push({id,name:body.name,online:true,left:false});
        return {id,room:'table123',token:'token-'+id};
      }
      case 'poll':
        return {guests:structuredClone(guests),events:structuredClone(events.filter(e=>e.seq>body.ack))};
      case 'publish':
        locked=body.locked;
        Object.assign(views,structuredClone(body.views));
        return {};
      case 'move':{
        assert.ok(body.requestId);
        if(receipts.has(body.requestId)){
          retries++;
          return receipts.get(body.requestId);
        }
        const seq=events.length+1;
        events.push({seq,id:body.id,command:structuredClone(body.command)});
        receipts.set(body.requestId,{seq});
        if(!failed){failed=true;throw Error('offline')}
        return {seq};
      }
      case 'sync':
        return {view:structuredClone(views[body.id])};
      case 'leave':
        guests.find(seat=>seat.id===body.id).left=true;
        return {};
      case 'close':
        return {};
      default:throw Error(body.op);
    }
  }
  return {send,guests,events,views,get locked(){return locked},get retries(){return retries}};
}

// Deal a reproducible round with p1 first. Choose a numbered upcard
// matching the colour of the next draw to also test the private drawn ID.
function firstDeal(count){
  const deck=unoDeck();
  const available=deck.slice(0,-7*count),next=available.at(-1);
  const choices=available.filter(id=>unoKind(id)!==14);
  const top=14*unoColor(next)+2;
  assert.ok(choices.includes(top));
  let i=0;
  const random=()=>{
    if(++i===1)return 0;
    if(i<=deck.length)return .999999; // Fisher-Yates self-swaps
    return (choices.indexOf(top)+.5)/choices.length;
  };
  return {random,next,top};
}
function synchronized(tables){
  const host=tables[0].view().board;
  const ids=new Set();
  for(const [i,table] of tables.entries()){
    const {board,me}=table.view();
    assert.equal(me,'p'+i);
    assert.equal(board.stamp,host.stamp);
    assert.equal(board.top,host.top);
    assert.equal(board.color,host.color);
    assert.equal(board.turn,host.turn);
    assert.equal(board.players.length,tables.length);
    assert.deepEqual(board.players.map(p=>p.count),host.players.map(p=>p.count));
    assert.deepEqual(board.players.filter(p=>p.hand).map(p=>p.id),[me]);
    for(const key of ['stock','pile','proof','evidence','dispute'])assert.equal(key in board,false);
    if(i){
      assert.equal(table.view().pendingMove,false);
      assert.equal('invite' in table.view(),false);
    }
    const mine=board.players[i];
    assert.equal(mine.hand.length,mine.count);
    for(const id of mine.hand){
      assert.equal(ids.has(id),false);
      assert.notEqual(id,host.top);
      ids.add(id);
    }
  }
}

for(const channel of ['wifi','nearby'])for(const count of [2,4,8]){
  test('UNO '+channel+' · '+count+' seats including host, private views, lost acknowledgement, reconnection and bot substitute',async t=>{
    const room=relay(channel),deal=firstDeal(count);
    let now=0;
    const tables=Array.from({length:count},(_,i)=>
      unoSession('uno',i?'table123':null,()=>{},room.send,()=>now,deal.random));
    t.after(()=>tables.forEach(table=>table.dispose()));
    const [host,...guests]=tables,first=guests[0];
    const sync=async()=>{
      assert.ok(await host.refresh());
      for(const guest of guests)assert.ok(await guest.refresh());
      synchronized(tables);
    };
    assert.ok(await host.start('host',{name:'Host',transport:channel,options:{teams:count===4}}));
    for(const [i,guest] of guests.entries())assert.ok(await guest.start('guest',{name:'Guest '+i,transport:channel}));
    assert.ok(await host.refresh());
    t.mock.method(Math,'random',()=>{throw Error('weak source used during deal')});
    assert.ok(await host.command('begin'));
    t.mock.restoreAll();
    assert.equal(room.locked,true);
    await sync();
    const start=host.view().board;
    assert.equal(start.top,deal.top);
    assert.equal(start.turn,'p1');
    assert.equal(start.options.teams,count===4);
    assert.deepEqual(start.players.map(p=>p.count),Array(count).fill(7));
    assert.deepEqual(Object.keys(room.views).sort(),guests.map(g=>g.view().me).sort());
    for(const [id,v] of Object.entries(room.views)){
      assert.equal(v.me,id);
      assert.deepEqual(v.board.players.filter(p=>p.hand).map(p=>p.id),[id]);
      assert.equal('invite' in v,false);
      assert.equal('auth' in v,false);
    }

    const command={type:'draw',stamp:start.stamp};
    assert.equal(await host.command('move',command),false);
    assert.equal(await first.command('move',command),false);
    assert.equal(first.view().pendingMove,true);
    assert.equal(await first.command('move',command),false);
    assert.ok(await first.refresh());
    assert.equal(room.retries,1);
    assert.equal(room.events.length,1);
    await sync();
    const after=host.view().board;
    assert.notEqual(after.stamp,start.stamp);
    assert.equal(after.turn,'p1');
    assert.equal(after.players[1].count,8);
    assert.equal(after.remaining,start.remaining-1);
    assert.equal(first.view().board.drawn,deal.next);
    for(const table of tables)if(table!==first)assert.equal(table.view().board.drawn,null);
    assert.equal(await first.command('move',command),false);

    // Replayed stale commands under a new delivery number must not draw twice.
    room.events.push({...room.events[0],seq:2});
    await sync();
    assert.equal(host.view().board.stamp,after.stamp);
    assert.equal(host.view().board.players[1].count,8);

    // A quick reconnect keeps the drawn card and the same turn.
    room.guests[0].online=false;
    assert.ok(await host.refresh());
    assert.equal(host.view().seats[1].online,false);
    room.guests[0].online=true;
    await sync();
    assert.equal(first.view().board.drawn,deal.next);
    assert.equal(first.view().board.stamp,after.stamp);

    // If still offline when the turn is due, one bot action advances it.
    room.guests[0].online=false;
    now+=5000;
    assert.ok(await host.refresh());
    const advanced=host.view().board;
    assert.notEqual(advanced.stamp,after.stamp);
    assert.equal(advanced.top,deal.next);
    room.guests[0].online=true;
    await sync();
    assert.equal(first.view().board.stamp,advanced.stamp);
    assert.equal(first.view().board.drawn,null);
    assert.equal(first.view().board.players[1].count,7);
    assert.equal(host.view().seats[1].online,true);
    assert.ok(await first.command('leave'));
    assert.ok(await host.refresh());
    assert.equal(host.view().seats[1].left,true);
    assert.ok(await host.command('leave'));
  });
}
