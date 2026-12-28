import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLounge,limits} from '../app/src/main/assets/www/lounge.mjs';
import {loungeText} from '../app/src/main/assets/www/lounge-text.mjs';
import {LANGUAGES} from '../app/src/main/assets/www/flags.mjs';
import {bubbleTitles,gameTitles} from '../app/src/main/assets/www/game-titles.mjs';
import {atmosphereFor,mixerGroup} from '../app/src/main/assets/www/table-atmosphere.mjs';
import {renderField} from '../app/src/main/assets/www/field-voice.mjs';

function relay(){
  let seq=0,locked=false,views={},i=0;
  const requests=[],guests=[],events=[];
  const send=async q=>{
    requests.push(q);
    switch(q.op){
      case 'create':return {room:'original',hostToken:'secret'};
      case 'join':{
        assert.ok(!locked);
        const id='p'+(guests.length+1);guests.push({id,name:q.name,online:true});
        return {room:'original',id,token:'seat-'+id};
      }
      case 'poll':return {guests,events:events.filter(e=>e.seq>q.ack)};
      case 'publish':locked=q.locked;Object.assign(views,q.views);return {ok:true};
      case 'sync':return {view:views[q.id]};
      case 'move':events.push({id:q.id,seq:++seq,command:q.command});return {seq};
      case 'leave':guests.find(p=>p.id===q.id).left=true;return {};
      case 'close':return {};
      default:throw Error(q.op);
    }
  };
  const make=()=>makeLounge(send,{automatic:false,random:()=>(++i).toString(16).padStart(32,'0')});
  return {make,requests,guests,views,events,locked:()=>locked};
}
async function group(size){
  const r=relay(),h=r.make(),players=[];
  await h.connect(true,'Michele','nearby');
  for(let i=1;i<size;i++){
    const g=r.make();players.push(g);
    await g.connect(false,'Friend '+i,'nearby');
  }
  await h.refresh();return {...r,h,players};
}
test('A group holds one connection across games and rejects late moves and close packets',async()=>{
  const {h,players:[g],requests}=await group(2);
  await h.launch('four');await g.refresh();
  const a=g.roundFor('four').round;
  await g.adapter({op:'move',room:a,requestId:'old',command:{col:5}});
  assert.equal((await h.adapter({op:'poll',room:a,ack:0})).events[0].command.col,5);
  await h.launch('scopa');const b=h.roundFor('scopa').round;
  assert.notEqual(a,b);
  await g.adapter({op:'move',room:a,requestId:'delayed',command:{col:3}});
  assert.deepEqual((await h.adapter({op:'poll',room:b,ack:0})).events,[]);
  assert.equal((await h.adapter({op:'close',room:a})).error,'room-closed');
  await g.refresh();assert.equal(g.roundFor('scopa').round,b);
  await h.finish();await g.refresh();assert.equal(g.snapshot().current,null);
  assert.equal(g.snapshot().people.length,2);
  await h.launch('pool','nine');await g.refresh();assert.equal(g.roundFor('pool').variant,'nine');
  await h.leave();
  assert.deepEqual(requests.filter(q=>['create','join','close','leave'].includes(q.op)).map(q=>q.op),['create','join','close']);
});
test('Each seat receives only its own view and a new round clears private cards',async()=>{
  const {h,players,views}=await group(8);
  await h.launch('poker');const room=h.roundFor('poker').round;
  const hands=Object.fromEntries(players.map((_,i)=>['p'+(i+1),{hand:[i]}]));
  await h.adapter({op:'publish',room,views:hands});
  for(const [i,p] of players.entries()){
    await p.refresh();const id='p'+(i+1);
    assert.deepEqual((await p.adapter({op:'sync',room})).view,{hand:[i]});
    assert.doesNotMatch(JSON.stringify(views[id]),/secret|hostToken|seat-p/);
  }
  await assert.rejects(h.launch('chess'),/minSeats/);
  assert.equal(h.roundFor('poker').round,room);
  await h.launch('uno');
  for(const v of Object.values(views))assert.equal(v.table,null);
});
test('Four-player variants, offline seats and late joins respect the sealed roster',async()=>{
  const {h,guests,locked,players}=await group(3);
  await assert.rejects(h.launch('pool'),/minSeats/);assert.equal(locked(),false);
  guests[1].online=false;await assert.rejects(h.launch('uno'),/offline/);
  guests[1].online=true;
  await h.launch('burraco','international');assert.equal(h.roundFor('burraco').players,4);
  await players[0].leave();
  await h.launch('backgammon');
  const current=h.roundFor('backgammon');
  assert.equal(current.players,2);
  assert.deepEqual((await h.adapter({op:'poll',room:current.round})).guests.map(g=>g.id),['p2']);
});
test('18+ requires all guests before dispatch and a refusal retains the group',async()=>{
  const {h,players:[g1,g2],views}=await group(3);
  await h.launch('cah');await g1.refresh();await g2.refresh();await g1.answer(true);await h.refresh();
  assert.equal(h.roundFor('cah'),null);assert.equal(views.p1.table,null);
  await g2.answer(false);await h.refresh();assert.equal(h.snapshot().current,null);assert.equal(h.snapshot().people.length,3);
  await h.launch('cah');for(const g of [g1,g2]){await g.refresh();await g.answer(true)}
  await h.refresh();assert.ok(h.roundFor('cah'));
});
test('Every multiplayer game has a size limit and all locales include lobby and sound controls',()=>{
  assert.equal(Object.keys(limits).length,23);
  for(const k of Object.keys(limits))assert.ok(gameTitles[k]);
  for(const [lang] of LANGUAGES)for(const key of 'title intro host join select switch ask idle quit end ambience touch finish'.split(' ')){
    assert.ok(loungeText(lang,key)?.trim(),lang+' '+key);
  }
});
test('All games have a quiet stereo field with smooth edges and changing texture',()=>{
  const fields=new Set();
  for(const k of Object.keys(gameTitles)){
    const field=atmosphereFor(k);
    assert.ok(field,k);fields.add(field);assert.ok(bubbleTitles[mixerGroup(k)]||gameTitles[mixerGroup(k)]);
  }
  assert.equal(fields.size,6);assert.equal(atmosphereFor('home'),undefined);
  for(const f of fields){
    const [l,r]=renderField(f,41),[other]=renderField(f,42);
    assert.notDeepEqual(l,other);assert.notDeepEqual(l,r);
    for(const channel of [l,r]){
      let peak=0;for(const sample of channel)peak=Math.max(peak,Math.abs(sample));
      assert.ok(peak>.001&&peak<.04,f);
      assert.equal(Math.abs(channel[0])+Math.abs(channel.at(-1)),0);
    }
  }
});