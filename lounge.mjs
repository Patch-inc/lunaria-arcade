import {roomRequest,setGroupTransport} from './room-transport.mjs';
import {savedGuestNonce,forgetGuest} from './guest-seat.mjs';

export const limits=Object.freeze({
  poker:8,blackjack:8,uno:8,cah:8,italianpoker:6,mahjong:4,burraco:4,canasta:4,ramino:4,scala40:4,machiavelli:4,
  scopa:4,briscola:4,scopone:4,sette:4,tressette:4,chess:2,backgammon:2,battleship:2,four:2,tris:2,megatris:2,pool:2,giri:2
});
export const fourPlayer=['scopa','briscola','tressette','sette','burraco','canasta'];
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const clean=name=>Array.from(String(name||'').trim()).slice(0,24).join('')||'Luna';
function require(ok,code='room-closed'){if(!ok)throw Error(code)}
const same=(a,b)=>a?.round===b?.round;

// The owner of a connection is the group, not a game's screen. Commands keep
// the relay's monotonically increasing sequence and carry an opaque round ID.
// A delayed packet from an earlier hand can never act on the next game.
export function makeLounge(send=roomRequest,{automatic=true,random=key}={}){
  let s=null,queue=Promise.resolve(),timer,pending=false,last='';
  const listeners=new Set();
  function snapshot(){
    if(!s)return null;
    return {host:s.host,name:s.name,id:s.id,transport:s.transport,invite:s.invite,code:s.code,
      people:s.people.map(p=>({...p})),current:s.current?{...s.current}:null,
      away:s.away,waiting:s.waiting,problem:s.problem};
  }
  function notify(){
    const next=snapshot(),sig=JSON.stringify(next);
    if(sig===last)return;
    last=sig;for(const fn of listeners)fn(next);
  }
  function watch(fn){listeners.add(fn);fn(snapshot());return ()=>listeners.delete(fn)}
  function reset(){
    clearTimeout(timer);
    s=null;
  }
  function request(q){return send({...q,...s.auth},s.transport)}
  function run(f){
    const task=queue.then(async()=>{
      try{return await f()}
      catch(e){
        if(s&&['room-closed','wrong-seat','nearby-closed'].includes(e.message))reset();
        else if(s&&['offline','nearby-timeout','nearby-offline','Failed to fetch','network','timeout'].includes(e.message))s.problem=true;
        throw e;
      }finally{notify()}
    });
    queue=task.catch(()=>{});return task;
  }
  function schedule(){
    clearTimeout(timer);
    if(!s||!automatic)return;
    timer=setTimeout(async()=>{
      try{
        // During play the game already polls. Only supply a heartbeat if
        // the screen hasn't done so recently (also covers the consent sheet).
        if(s&&Date.now()-s.checked>=(s.current?680:360))await refresh();
      }catch{}
      schedule();
    },s.problem?1250:s.current?450:470);
  }
  function change(round){
    s.current=round;s.participants=new Set(s.people.filter(p=>!p.left).map(p=>p.id));s.views={};s.events=[];s.excluded=new Set();s.approved=new Set();
    s.waiting=round?.game==='cah';s.away=false;s.sent='';s.mine=null;
  }
  function guests(){
    return s.people.slice(1).filter(p=>s.participants.has(p.id)).map(p=>({...p,left:p.left||s.excluded.has(p.id)}));
  }
  async function publish(force=false){
    const seats=s.people.filter(p=>!p.left);
    const meta={v:1,ack:s.ack,people:seats,current:s.current,waiting:s.waiting};
    const sig=JSON.stringify(meta);
    if(!force&&sig===s.sent)return;
    const views={};
    for(const seat of seats.slice(1)){
      const away=s.excluded.has(seat.id);
      views[seat.id]={...meta,away,for:seat.id,
        table:!s.current||away||s.waiting?null:s.views[seat.id]??null};
    }
    await request({op:'publish',locked:!!s.current,views});
    s.sent=sig;s.problem=false;
  }
  function readEvents(result){
    const roster=result.guests.map(({id,name,online,left})=>({id,name:clean(name),online:!!online,left:!!left}));
    s.people=[{id:'p0',name:s.name,online:true},...roster];
    for(const e of result.events){
      if(e.seq<=s.ack)continue;
      s.ack=e.seq;
      if(!s.current||s.current.round!==e.command?.round||!s.participants.has(e.id)||s.excluded.has(e.id)||
        !roster.some(p=>p.id===e.id&&!p.left))continue;
      if(e.command.exit===true)s.excluded.add(e.id);
      else if(e.command.approve===true)s.approved.add(e.id);
      else if(!s.waiting&&e.command.move&&typeof e.command.move==='object'){
        if(s.events.length<112)s.events.push({seq:e.seq,id:e.id,command:e.command.move});
      }
    }
    if(!s.current)return;
    const seated=guests().filter(p=>!p.left);
    if(!seated.length||(s.waiting&&seated.length!==s.participants.size-1)){change(null);return}
    if(s.waiting&&seated.every(p=>s.approved.has(p.id)))s.waiting=false;
  }
  async function poll(){
    if(!s)return;
    if(s.host){
      const result=await request({op:'poll',ack:s.ack});
      readEvents(result);
      await publish();
    }else{
      const {view}=await request({op:'sync'});
      if(view){
        require(view.v===1&&view.for===s.id&&Array.isArray(view.people)&&view.people.length<=8,'invalid-group');
        const next=view.current;
        if(next)require(Object.hasOwn(limits,next.game)&&/^[a-f0-9]{32}$/.test(next.round),'invalid-group');
        if(!same(next,s.current))change(next);
        s.people=view.people.map(p=>({id:p.id,name:clean(p.name),online:!!p.online}));
        s.mine=view.table;s.waiting=!!view.waiting;s.away=!!view.away;
      }
    }
    s.checked=Date.now();s.problem=false;
  }
  const refresh=()=>run(poll);
  const connect=(host,name,transport='wifi',room='')=>run(async()=>{
    require(!s&&!pending,'nearby-busy');pending=true;
    name=clean(name);
    try{
      const nearby=transport==='nearby';
      const requestId=host||nearby?random():await savedGuestNonce('lunaria.card.join.'+room);
      const data=await send(host?{op:'create',game:'lounge'}:{op:'join',name,requestId,...(nearby?{game:'lounge'}:{room})},transport);
      room=data.room||room;
      const auth=host?{room,hostToken:data.hostToken}:{room,id:data.id,token:data.token};
      s={host,transport,name,auth,id:host?'p0':data.id,code:data.roomCode||'',invite:data.invite||'',
        people:host?[{name,id:'p0',online:true}]:[],checked:0,ack:0,problem:false};
      change(null);schedule();
      try{await poll()}catch(e){if(['room-closed','wrong-seat'].includes(e.message))throw e;s.problem=true}
    }finally{pending=false}
  });
  const leave=()=>run(async()=>{
    if(!s)return;
    try{await request({op:s.host?'close':'leave'})}
    finally{
      if(!s.host&&s.transport==='wifi')forgetGuest('lunaria.card.join.'+s.auth.room);
      reset();
    }
  });
  const launch=(game,variant='')=>run(async()=>{
    require(s?.host&&Object.hasOwn(limits,game),'host-only');
    // Seal the roster before counting it. A last-moment join is either
    // seated in this round or gets a clear "already started" response.
    await request({op:'publish',locked:true,views:{}});
    try{
      readEvents(await request({op:'poll',ack:s.ack}));
      const seats=s.people.filter(p=>!p.left);
      require(seats.length>=2&&seats.length<=limits[game],'minSeats');
      require(seats.every(p=>p.online),'offline');
      const players=game==='scopone'||game==='mahjong'||(fourPlayer.includes(game)&&(seats.length>2||variant==='four'))?4:seats.length;
      const next={game,round:random(),players,variant};
      change(next);
      await publish(true);
    }catch(e){if(!s.current)await publish(true);throw e}
  });
  async function end(){
    require(s?.host,'host-only');
    change(null);await publish(true);
  }
  function control(extra){
    return request({op:'move',command:{round:s.current.round,...extra},requestId:random()});
  }
  const answer=accept=>run(async()=>{
    if(!s?.current||s.host||!s.waiting)return;
    await control(accept?{approve:true}:{exit:true});
    await poll();
  });
  function roundFor(game){
    if(!s||s.away||s.waiting||s.current?.game!==game)return null;
    return {...s.current,host:s.host,name:s.name,id:s.id,count:s.people.filter(p=>!p.left).length};
  }
  function adapter(body){
    // Bind a queued operation to *this* round even if its table disappears
    // before the network queue gets to run it.
    const expected=s?.current?.round;
    return run(async()=>{
      if(!expected||expected!==s?.current?.round||s.waiting||s.away||
         (body.room&&body.room!==expected)||(body.game&&body.game!==s.current.game))return {error:'room-closed'};
      if(s.host){
        if(body.op==='create')return {room:expected,hostToken:expected};
        if(body.op==='close'){await end();return {ok:true}}
        if(body.op==='poll'){
          await poll();
          if(s.current?.round!==expected)return {error:'room-closed'};
          s.events=s.events.filter(e=>e.seq>(body.ack||0));
          return {guests:guests(),events:s.events.slice()};
        }
        if(body.op==='publish'){
          // Empty publish is a start barrier. The previous safe snapshots
          // remain available until the engine sends a complete replacement.
          if(Object.keys(body.views).length)s.views=body.views;
          await publish(true);return {ok:true};
        }
      }else{
        if(body.op==='join')return {room:expected,id:s.id,token:expected};
        if(body.op==='leave'){
          await control({exit:true});s.away=true;s.mine=null;return {ok:true};
        }
        if(body.op==='move')return request({op:'move',requestId:body.requestId,command:{round:expected,move:body.command}});
        if(body.op==='sync'){
          await poll();
          return s.current?.round===expected&&!s.away?{view:s.mine}:{error:'room-closed'};
        }
      }
      return {error:'wrong-seat'};
    });
  }
  return {watch,snapshot,connect,refresh,launch,answer,leave,finish:()=>run(end),adapter,roundFor};
}
export const lounge=makeLounge();
export const currentRound=game=>lounge.roundFor(game);
export function enableLounge(){setGroupTransport(lounge.adapter)}
