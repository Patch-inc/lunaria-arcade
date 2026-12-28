import test from 'node:test';
import assert from 'node:assert/strict';
import {cahDecks} from '../app/src/main/assets/www/cah-decks.mjs';
import {cahPick,cahPacks,cahPrompt,cahSelection,parseCahFile,cahLine,haiku} from '../app/src/main/assets/www/cah-format.mjs';
import {startCah,cahStamp,moveCah,viewCah,botCah,cahWaiting,cahRules} from '../app/src/main/assets/www/cah-core.mjs';
import {cahSession} from '../app/src/main/assets/www/cah-session.mjs';

const seats=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:'Test '+i}));
function random(seed=87){let x=seed;return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)}
function fixture(config={},n=4){return startCah(seats(n),config,{},random())}
const act=(b,id,type,cards=[],bet=false)=>moveCah(b,id,{stamp:cahStamp(b,id),type,cards,bet});
const finishRound=b=>{for(let i=0;i<32&&b.phase!=='result';i++){
  const id=cahWaiting(b)[0];assert.ok(moveCah(b,id,botCah(b,id)));
}assert.equal(b.phase,'result')};

test('both languages cover every printed card and both optional packs with the correct number of blanks',()=>{
  assert.equal(haiku>=0,true);
  const defs={base:[90,460],after:[30,120],chat:[30,120]};
  for(const [id,p] of Object.entries(cahDecks)){
    assert.deepEqual([p.black.length,p.white.length],defs[id]);
    for(const [a,b,n] of p.black){
      for(const text of [a,b]){
        const count=(text.match(/___/g)||[]).length;
        assert.ok(count===0||count===n,text);
        assert.equal(text.includes('\\'),false);
      }
    }
  }
  assert.deepEqual([1,2,3].map(n=>cahDecks.base.black.filter(row=>row[2]===n).length),[76,12,2]);
  for(const kind of ['white','black'])for(const lang of [0,1]){
    const all=Object.values(cahDecks).flatMap(d=>d[kind].map(row=>row[lang].trim().toLowerCase()));
    assert.ok(all.every(Boolean));assert.equal(all.length,new Set(all).size);
  }
  assert.equal(cahPrompt(haiku,'it'),'Componi un haiku.');
  assert.equal(cahPick(haiku),3);
  assert.deepEqual(cahSelection(['after']).black,cahPacks.after.black);
});

test('the plain-text importer handles BOM, CRLF, questions, blank widths, duplicates, bracket choices and errors',()=>{
  const black=parseCahFile('\uFEFFWhy?\r\n__ and _\n_____ and ___\n_ + _ = _\n_ _ _ _\n','black');
  assert.deepEqual(black.cards,['Why?','___ and ___','___ + ___ = ___']);
  assert.deepEqual(black.cards.map(cahPick),[1,2,3]);
  assert.deepEqual(black.errors,[5]);assert.equal(black.duplicates,1);
  const white=parseCahFile('[a,the] cat\nA cat.\n  \n[the,my] dog\n'+'a'.repeat(117),'white');
  assert.deepEqual(white.cards,['a cat','the dog']);assert.deepEqual(white.errors,[5]);
  assert.equal(parseCahFile('a'.repeat(550000),'white').errors.length,1);
  const data={black:['___ + ___ = ___.'],white:Array.from({length:120},(_,i)=>'Card '+i)};
  const b=startCah(seats(8),{packs:['custom'],rando:true},data,random());
  assert.equal(b.pick,3);assert.equal(viewCah(b,'p7').hand.length,12);
  for(let i=0;i<4;i++){finishRound(b);assert.ok(act(b,'p0','next'))}
  assert.throws(()=>startCah(seats(3),{packs:['custom']},{white:[],black:['?']}),/deck-empty/);
});

test('ordered reading, Italian contractions and prompts with no slots retain all white cards',()=>{
  const line=(q,w,l='it')=>cahLine(q,w,l).map(part=>part.text).join('');
  assert.equal(line('Ci penso con ___ e parlo di ___.',['Una torta.','Il mare.']),'Ci penso con una torta e parlo del mare.');
  assert.equal(line('A ___ piace ___.',['L’orso.','La neve.']),'All’orso piace la neve.');
  assert.equal(line('Write a poem.',['Cat.','Dog.','Owl.'],'en'),'Write a poem.\nCat.\nDog.\nOwl.');
  assert.equal(line('My ___ loves ___.',['Old neighbor.','The ocean.'],'en'),'My Old neighbor loves the ocean.');
});

test('concurrent players can submit from one snapshot. Ownership stays hidden until the award',()=>{
  const b=fixture({},8);
  const commands=new Map(cahWaiting(b).map(id=>[id,botCah(b,id)]));
  const czar=viewCah(b,'p0');
  assert.deepEqual(czar.hand,[]);assert.deepEqual(czar.entries,[]);
  for(const [id,cmd] of commands){
    assert.equal(moveCah(b,id,{...cmd,cards:[9999]}),false);
    assert.ok(moveCah(b,id,cmd));assert.equal(moveCah(b,id,cmd),false);
    const v=viewCah(b,id);assert.deepEqual(v.hand,[]);
    if(v.phase==='play')assert.deepEqual(v.entries,[]);
  }
  const v=viewCah(b,'p0');assert.equal(v.entries.length,7);
  assert.ok(v.entries.every(entry=>!('owner'in entry)&&!('mine'in entry)));
  assert.equal(act(b,'p3','judge',[0]),false);
  assert.ok(act(b,'p0','judge',[0]));
  assert.ok(viewCah(b,'p7').entries.every(e=>e.owner));
  assert.equal(act(b,'p5','next'),false);assert.ok(act(b,'p0','next'));
  assert.equal(b.czar,'p1');
  for(const [id,cmd] of commands)assert.equal(moveCah(b,id,cmd),false);
});

test('independent wager, exchange rules, stale hands, reserve haiku and rematch',()=>{
  const b=fixture({happy:true,explain:true,trade:true,target:0,heat:true});
  while(b.pick!==1){finishRound(b);act(b,'p0','next')}
  assert.notEqual(b.black,haiku);assert.ok(!b.stock.black.includes(haiku));
  const id=cahWaiting(b)[0],p=b.players.find(p=>p.id===id);p.points=3;
  const old=botCah(b,id);
  const gone=p.hand[0];assert.equal(act(b,id,'explain',[0]),true);assert.ok(!p.hand.includes(gone));
  assert.equal(moveCah(b,id,old),false);assert.equal(act(b,id,'explain',[1]),false);
  assert.equal(act(b,id,'exchange',[1,1]),false);assert.ok(act(b,id,'exchange',[0,1]));
  assert.equal(p.points,2);assert.ok(act(b,id,'play',[2,0],true));
  assert.equal(viewCah(b,b.czar).score[id],2);
  while(b.phase==='play'){const next=cahWaiting(b)[0];moveCah(b,next,botCah(b,next))}
  assert.equal(b.entries.filter(a=>a.owner===id).length,2);
  assert.ok(act(b,b.czar,'judge',[b.entries.findIndex(a=>a.owner===id)]));
  assert.equal(p.points,3);assert.ok(act(b,'p0','finale'));assert.equal(b.black,haiku);
  assert.ok(b.players.every(p=>p.hand.length===(b.czar===p.id?10:12)));
  finishRound(b);assert.ok(b.finished);assert.equal(act(b,'p0','next'),false);
  const oldstock=new Set(b.stock.white);
  const rematch=startCah(seats(4),b.options,{},random(),b);
  assert.ok(rematch.players.every(p=>p.hand.every(c=>oldstock.has(c))));
  assert.equal(moveCah(rematch,id,old),false);
});
test('all rule sets, even with a blind entrant, preserve the deck beyond a reshuffle',()=>{
  for(const judge of cahRules)for(const n of [2,3,4,8]){
    const b=fixture({judge,rando:n===2||n===8,heat:true,happy:true,trade:true,target:0},n);
    const prompts=new Set();
    for(let i=1;i<=110;i++){
      if(i<=89){assert.ok(!prompts.has(b.black));prompts.add(b.black)}
      finishRound(b);
      if(judge==='rank')assert.deepEqual(b.prizes.map(p=>p.points),[3,2,1].slice(0,b.entries.length));
      if(judge==='vote')for(const [id,vote] of Object.entries(b.votes))assert.notEqual(b.entries[vote].owner,id);
      const cards=[...b.stock.white,...b.discard.white,...b.players.flatMap(p=>p.hand),...b.entries.flatMap(p=>p.cards)];
      assert.equal(cards.length,460);assert.equal(new Set(cards).size,460);
      if(i<110)assert.ok(act(b,'p0',i===109?'finale':'next'));else assert.ok(b.finished);
    }
  }
});

for(const channel of ['wifi','nearby'])for(const count of [2,4,8]){
  test(channel+' table with '+count+' clients including host: concurrent answers, lost reply, reconnect, single award',async()=>{
    const roster=[],events=[],views={},requests=new Map();
    let seq=0,now=0,fail=true,locked=false;
    const send=async(body,transport)=>{
      assert.equal(channel,transport);
      switch(body.op){
        case 'create':return {room:'table123',hostToken:'host'};
        case 'join':{
          assert.equal(locked,false);
          assert.equal(channel==='nearby'?body.game:body.room,channel==='nearby'?'cah':'table123');
          const id='p'+(roster.length+1);roster.push({id,name:body.name,online:true,left:false});
          return {id,room:'table123',token:'secret'+id};
        }
        case 'publish':locked=body.locked;Object.assign(views,structuredClone(body.views));return {};
        case 'poll':return {guests:structuredClone(roster),events:events.filter(e=>e.seq>body.ack)};
        case 'move':{
          if(requests.has(body.requestId))return requests.get(body.requestId);
          const event={seq:++seq,id:body.id,command:body.command};events.push(event);
          requests.set(body.requestId,{seq});
          if(fail){fail=false;throw Error('offline')}
          return {seq};
        }
        case 'sync':return {view:structuredClone(views[body.id])};
        case 'leave':roster.find(p=>p.id===body.id).left=true;return {};
        case 'close':return {};
        default:throw Error(body.op);
      }
    };
    const tables=Array.from({length:count},(_,i)=>cahSession('cah',i?'table123':null,()=>{},send,()=>now));
    try{
      const [host,...others]=tables;
      assert.ok(await host.start('host',{name:'Host',options:{packs:['base'],target:5},bots:count===2?1:0,transport:channel}));
      for(const [i,t] of others.entries())assert.ok(await t.start('guest',{name:'G'+i,transport:channel}));
      assert.ok(await host.refresh());assert.ok(await host.command('begin'));
      assert.ok(locked);assert.equal(host.view().board.hand.length,0);
      await Promise.all(others.map(t=>t.refresh()));
      const hands=others.flatMap(t=>t.view().board.hand);
      assert.equal(hands.length,new Set(hands).size);
      await Promise.all(others.map(t=>{
        const {board}=t.view();assert.ok(board.hand.length>=10);
        return t.command('move',{type:'play',cards:Array.from({length:board.pick},(_,i)=>i),stamp:board.stamp});
      }));
      assert.ok(others[0].view().pendingMove);
      await others[0].refresh();
      assert.equal(events.length,count-1);now+=1200;
      assert.ok(await host.refresh());await Promise.all(others.map(t=>t.refresh()));
      assert.equal(host.view().board.phase,'judge');
      for(const t of others){
        assert.equal(t.view().board.hand.length,0);assert.ok(!t.view().pendingMove);
        assert.equal(t.view().board.entries.some(e=>e.owner),false);
      }
      const cmd={type:'judge',cards:[0],stamp:host.view().board.stamp};
      assert.ok(await host.command('move',cmd));assert.equal(await host.command('move',cmd),false);
      assert.equal(Object.values(host.view().board.score).reduce((a,c)=>a+c),1);
      assert.ok(await host.command('move',{type:'next',stamp:host.view().board.stamp}));
      assert.equal(host.view().board.czar,'p1');
      roster[0].online=false;await host.refresh();assert.equal(host.view().seats[1].online,false);
      roster[0].online=true;await host.refresh();await others[0].refresh();
      assert.equal(others[0].view().board.czar,others[0].view().me);
      assert.equal(others[0].view().board.round,2);
      assert.equal(others[0].view().board.hand.length,0);
      assert.ok(await others[0].command('leave'));assert.ok(await host.refresh());
      assert.equal(host.view().seats[1].left,true);
      assert.ok(await host.command('leave'));
    }finally{tables.forEach(t=>t.dispose())}
  });
}
