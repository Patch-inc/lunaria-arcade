import {secureUnit} from './deck.mjs';
import {attachTable} from './table-presence.mjs';
import {roomRequest} from './room-transport.mjs';
import {savedGuestNonce,forgetGuest} from './guest-seat.mjs';
import {randomKey} from './giri-link.mjs';
// Shared room transport for party games. Engines supply a filtered view for
// each seat. The full draw pile only exists on the host or in the local save.
export function partySession(gameId,engine){
const {start:beginGame,move:applyMove,view:project,bot:autoPlay,waiting,delay,resetClock,valid,max=8}=engine;
const saved='lunaria.'+gameId+'.local.v1',names=['Iris','Olmo','Ada','Milo','Nora','Teo','Luce','Nilo','Liv'];
const nameOf=(v,fallback)=>Array.from(String(v||'').trim()).slice(0,24).join('')||fallback;
function local(){
  try{
    const v=JSON.parse(localStorage.getItem(saved));
    if(v?.mode==='local'&&Array.isArray(v.seats)&&v.board?.players?.length&&valid(v.board)){
      v.board.random=secureUnit;
      return v;
    }
  }catch{}
  return null;
}
function saveLocal(s){
  try{if(s)localStorage.setItem(saved,JSON.stringify(s));else localStorage.removeItem(saved)}catch{}
}
function roster(s,guests){
  if(s.board){
    for(const seat of s.seats.slice(1)){
      if(seat.bot)continue;
      const guest=guests.find(g=>g.id===seat.id);
      seat.online=!!guest?.online;
      seat.left=!!guest?.left||!guest;
    }
    return;
  }
  s.seats=[s.seats[0],...guests.filter(g=>!g.left).map(g=>({id:g.id,name:g.name,online:g.online}))];
  for(let i=0;i<s.bots&&s.seats.length<(s.mode==='local'?max:8);i++)s.seats.push({id:'b'+i,name:names[i],bot:true,online:true});
  const seen=new Set();
  for(const seat of s.seats){
    const base=seat.name;
    for(let i=2;seen.has(seat.name);i++)seat.name=base+' · '+i;
    seen.add(seat.name);
  }
}
function hotSeat(s){
  if(s.mode!=='local'||!s.board)return 'p0';
  return waiting(s.board).find(id=>s.seats.some(p=>p.id===id&&!p.bot))||'p0';
}
function projection(s,me){
  const host=me==='p0';
  return {game:gameId,mode:host||s.mode==='local'?s.mode:'guest',host:'p0',me,
    ...(host?{invite:s.invite}:{}),roomCode:s.roomCode,transport:s.transport,
    phase:s.board?'playing':'waiting',ack:s.ack,lang:s.lang,
    options:s.board?.options||s.options,
    seats:s.seats.map(p=>({...p})),bots:s.bots,
    board:s.board?project(s.board,me):null};
}
function open(room,render){
  return attachTable(gameId,room,render,session);
}
function session(game,joinRoom,render,send=roomRequest,now=Date.now,source=secureUnit){
  let s=null,timer,active=true,queue=Promise.resolve(),error='',last='',published='',moveAt=0;
  function view(){
    if(!s)return null;
    if(s.mode==='guest')return {...(s.view||{game:gameId,mode:'guest',me:s.auth.id,host:'p0',
      phase:'waiting',transport:s.transport,roomCode:s.roomCode,seats:[],board:null}),pendingMove:!!s.pending};
    return projection(s,hotSeat(s));
  }
  function notify(){
    if(!active)return;
    const v=view(),sig=JSON.stringify([v,error]);
    if(sig!==last){last=sig;render(v,error)}
  }
  function commit(resetClock=true){
    if(resetClock)moveAt=now();
    if(s.mode==='local')saveLocal(s);
  }
  function serial(work){
    const task=queue.then(async()=>{
      if(!active)return false;
      try{
        const result=await work();error='';return result??true;
      }catch(e){
        error=e?.message||'offline';
        if(s&&['room-closed','wrong-seat'].includes(error)){
          if(s.mode==='guest'&&s.transport==='wifi')forgetGuest('lunaria.card.join.'+s.auth.room);
          s=null;
        }
        return false;
      }finally{notify();schedule()}
    });
    queue=task.catch(()=>{});return task;
  }
  const request=body=>send({...body,...s.auth},s.transport);
  function schedule(){
    clearTimeout(timer);
    if(!active||!s)return;
    const local=s.mode==='local';
    if(local&&!waiting(s.board).some(id=>s.seats.find(p=>p.id===id)?.bot))return;
    timer=setTimeout(()=>serial(tick),error?1150:local?175:s.transport==='nearby'?200:385);
  }
  async function publish(force=false){
    if(s.mode!=='host')return;
    const sig=JSON.stringify([s.ack,s.seats,!!s.board,s.bots,s.options?.first,s.revision]);
    if(!force&&sig===published)return;
    const views={};
    for(const p of s.seats.slice(1))if(!p.bot&&!p.left)views[p.id]=projection(s,p.id);
    await request({op:'publish',locked:!!s.board,views});
    published=sig;
  }
  function execute(id,cmd){
    if(!s.board)return false;
    const before=s.board.phase;
    if(!applyMove(s.board,id,cmd))return false;
    s.revision++;commit(resetClock(s.board,before));return true;
  }
  async function poll(){
    const r=await request({op:'poll',ack:s.ack});
    roster(s,r.guests);
    for(const ev of r.events){
      if(ev.seq<=s.ack)continue;
      s.ack=ev.seq;
      if(s.seats.some(p=>p.id===ev.id&&!p.left&&!p.bot&&p.id!=='p0'))execute(ev.id,ev.command);
    }
  }
  async function tick(){
    if(!s)return;
    if(s.mode==='guest'){
      if(s.pending&&!s.pending.seq){
        const result=await request({op:'move',...s.pending});
        s.pending.seq=result.seq;
      }
      const result=await request({op:'sync'});
      if(result.view?.game===gameId&&result.view.me===s.auth.id){
        s.view=result.view;
        if(s.pending&&s.view.ack>=s.pending.seq)s.pending=null;
      }
      return;
    }
    if(s.mode==='host')await poll();
    if(s.board){
      const ids=waiting(s.board).filter(id=>{
        const p=s.seats.find(seat=>seat.id===id);
        return p&&(p.bot||p.left||!p.online);
      });
      const due=delay(s.board);
      if(ids.length&&now()-moveAt>=due){
        // Bots think at the same time. Never allow one automatic action to
        // continue straight through a phase change on the same screen.
        for(const id of ids)execute(id,autoPlay(s.board,id,s.lang));
      }
    }
    await publish();
  }
  function begin(){
    s.board=beginGame(s.seats,s.options,s.custom,source,s.board);
    s.revision++;commit();
  }
  async function start(mode,cfg={}){
    if(s)return false;
    error='';published='';
    if(mode==='resume'){
      s=local();moveAt=now();
      if(!s)throw Error('missing');
      return;
    }
    const name=nameOf(cfg.name,'Luna'),transport=cfg.transport||'wifi';
    if(mode==='guest'){
      const nearby=transport==='nearby',group=transport==='group';
      const requestId=nearby||group?randomKey():await savedGuestNonce('lunaria.card.join.'+joinRoom);
      const r=await send({op:'join',...(group?{game,room:joinRoom.slice(6)}:nearby?{game}:{room:joinRoom}),requestId,name},transport);
      s={mode,transport,auth:{room:r.room||joinRoom,id:r.id,token:r.token},roomCode:r.roomCode};
      if(!active)return close();
      notify();await tick();return;
    }
    const state={mode,lang:cfg.lang==='it'?'it':'en',options:cfg.options||{},custom:cfg.custom||{},bots:cfg.bots||0,
      seats:[{name,id:'p0',online:true}],board:null,revision:0,ack:0};
    if(mode==='host'){
      const r=await send({op:'create',game,...(transport==='group'?{room:joinRoom.slice(6)}:{})},transport);
      s={...state,transport,invite:r.invite,roomCode:r.roomCode,auth:{room:r.room,hostToken:r.hostToken}};
      if(!active)return close();
      await tick();
    }else{
      s=state;
      try{
        const more=(cfg.names||[]).slice(1,max).map((v,i)=>({id:'p'+(i+1),name:nameOf(v,'P'+(i+2)),online:true}));
        roster(s,more);begin();
      }catch(e){s=null;throw e}
    }
  }
  async function close(){
    if(!s)return;
    const state=s;s=null;published='';clearTimeout(timer);
    if(state.mode==='local'){saveLocal(null);return}
    const guest=state.mode==='guest';
    if(guest&&state.transport==='wifi')forgetGuest('lunaria.card.join.'+state.auth.room);
    await send({op:guest?'leave':'close',...state.auth},state.transport).catch(()=>{});
  }
  async function command(type,payload){
    if(!s)return false;
    if(type==='leave')return close();
    if(s.mode==='guest'){
      if(type!=='move'||s.pending||payload?.stamp!==s.view?.board?.stamp)return false;
      s.pending={requestId:randomKey(),command:payload};
      notify();await tick();return true;
    }
    if(!s.board&&s.mode==='host'){
      if(type==='bots'||type==='first'&&engine.first){
        if(type==='bots')s.bots=Math.min(7,Math.max(0,Math.floor(payload)));
        else s.options={...s.options,first:payload};
        await tick();return;
      }
      if(type!=='begin')return false;
      await request({op:'publish',locked:true,views:{}});
      try{
        await poll();
        if(s.seats.some(p=>!p.bot&&!p.online))throw Error('offline');
        begin();
      }catch(e){await publish(true);throw e}
    }else if(type==='move'){
      if(!execute(hotSeat(s),payload))return false;
    }else if(type==='again'&&s.board?.finished)begin();
    else return false;
    await publish();return true;
  }
  return {get mode(){return s?.mode},get room(){return s?.auth?.room},view,refresh:()=>serial(tick),
    start:(...args)=>serial(()=>start(...args)),command:(...args)=>serial(()=>command(...args)),
    dispose(){active=false;clearTimeout(timer)}};
}
return {open,local,session};
}
