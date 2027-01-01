import {mahjongStart,mahjongMove,mahjongView,mahjongBot} from './mahjong-core.mjs';
import {randomIndex} from './deck.mjs';
import {currentRound} from './lounge.mjs';
import {attachTable} from './table-presence.mjs';
import {roomRequest} from './room-transport.mjs';
export {hasLan,roomRequest} from './room-transport.mjs';
import {botLevel} from './bot-level.mjs';
import {startBurraco,burracoMove,burracoView} from './burraco.mjs';
import {burracoBot} from './burraco-bot.mjs';
import {LINES,normalizeLinesLevel} from './lines-core.mjs';
import {DUELS,ITALIAN_GAMES,startDuel,duelView,duelMove,duelBot} from './duel-core.mjs';
import {savedGuestNonce,forgetGuest} from './guest-seat.mjs';
import {createBJ,nextBJ,actBJ,viewBJ,restoreBJ,blackjackBot} from './blackjack.mjs';
import {pokerStart,pokerNext,pokerMove,pokerView,pokerBot,pokerWithdraw} from './poker.mjs';

import {canastaStart,canastaMove,canastaView,canastaBot} from './canasta.mjs';
import {italianPokerStart,italianPokerMove,italianPokerView,italianPokerBot} from './italian-poker.mjs';
import {rummyStart,rummyMove,rummyView,rummyBot} from './rummy.mjs';

const rummyRules=kind=>({
  start:(ids,s)=>rummyStart(kind,ids,s.state), move:rummyMove, view:rummyView, bot:rummyBot, capacity:4
});
// A table publishes a separate view per seat. Bot turns use that same view.
const cardRules={
  mahjong:{start:(ids,s)=>mahjongStart(ids,s.state),move:mahjongMove,view:mahjongView,bot:mahjongBot,capacity:4},
  burraco:{start:(ids,s)=>startBurraco(ids,s.variant,s.state),move:burracoMove,view:burracoView,bot:burracoBot,teams:true},
  canasta:{start:(ids,s)=>canastaStart(ids,s.state),move:canastaMove,view:canastaView,bot:canastaBot,teams:true},
  italianpoker:{start:(ids,s)=>italianPokerStart(ids,s.state),move:italianPokerMove,view:italianPokerView,bot:italianPokerBot,capacity:6},
  ramino:rummyRules('ramino'),scala40:rummyRules('scala40'),machiavelli:rummyRules('machiavelli')
};
const teams=game=>cardRules[game]?.teams;
const regional=game=>ITALIAN_GAMES.includes(game);
const sized=game=>teams(game)||regional(game);
const partnered=game=>teams(game)||(regional(game)&&game!=='sette');
const italianFour=s=>regional(s.game)&&s.players===4;
const botNames=['Iris','Olmo','Ada','Milo','Luce','Nora','Teo'];
const persistent=g=>!!cardRules[g]||DUELS.includes(g);
const SIX_HOURS=6*3600_000;
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const key=g=>'lunaria.cardtable.v1.'+g;
// Android WebView may still have the last offline move buffered on process exit.
// An empty native record means "left the table", null means an older install.
function offlineTable(g){
  if(g==='backgammon'){
    try{
      const raw=globalThis.LunariaBoardSave?.load();
      if(raw==='')return null;
      if(raw){
        const s=JSON.parse(raw);
        if(s?.game===g && ['solo','local'].includes(s.mode) && s.state?.kind===g &&
           s.state.table?.board?.length===24 && s.seats?.length===2)return s;
      }
    }catch{}
  }
  try{return JSON.parse(localStorage.getItem(key(g)+'.solo'));}catch{return null}
}
function saveOffline(g,text){
  if(g==='backgammon'){
    try{globalThis.LunariaBoardSave?.store(text??'');}catch{}
  }
  try{
    if(text==null)localStorage.removeItem(key(g)+'.solo');
    else localStorage.setItem(key(g)+'.solo',text);
  }catch{}
}
function read(g,joinRoom){
  let active;
  try{active=JSON.parse(sessionStorage.getItem(key(g)));}catch{}
  if(active || joinRoom || !persistent(g))return active??null;
  return offlineTable(g);
}
function save(g,data){
  const text=data?JSON.stringify(data):null;
  try{if(data)sessionStorage.setItem(key(g),text);else sessionStorage.removeItem(key(g));}catch{}
  if(data && ['solo','local'].includes(data.mode) && persistent(g))saveOffline(g,text);
}
function networkInfo(s){return s.transport?{transport:s.transport,roomCode:s.roomCode}:{}}
function projection(s,id){
  const board=s.state ? (cardRules[s.game]?cardRules[s.game].view(s.state,id):DUELS.includes(s.game)?duelView(s.state,id):s.game==='blackjack'?viewBJ(s.state,id):pokerView(s.state,id)) : null;
  const hostSide=s.black?1:0;
  return {game:s.game,mode:s.mode==='host'&&id!=='p0'?'guest':s.mode,me:id,...networkInfo(s),...(sized(s.game)?{variant:s.variant,players:s.players??2}:{}),
    ...(s.game==='backgammon'?{bgSide:board?.you??(id==='p0'?hostSide:1-hostSide)}:{}),
    host:'p0',rev:s.rev,phase:s.phase,board,...(s.mode==='host' && id!=='p0'?{ack:s.ack}:{}),seats:s.seats.map(p=>({...p})),...(id==='p0'?{invite:s.invite||''}:{})};
}
// Do not lock a disconnected guest into a new hand before they reconnect.
// Preserve the existing option to start a LAN table using bots.
export function casinoReady(game,seats){
  return (game!=='poker'||seats.length>=2) && seats.every(p=>p.bot||(!p.left&&p.online!==false));
}
function advance(s){
  const ids=s.seats.filter(p=>!p.left||cardRules[s.game]||italianFour(s)).map(p=>p.id);
  // The host stays in seat p0. Only the board's [white, black] order changes.
  if(s.black && (s.game==='backgammon' || (s.game==='chess' && s.mode==='solo')))ids.reverse();
  if(cardRules[s.game])s.state=cardRules[s.game].start(ids,s);
  else if(DUELS.includes(s.game)){
    s.state=startDuel(s.game,ids,s.state,s.level,s.previousStarter);
    delete s.previousStarter;
  }
  else if(!s.state)s.state=s.game==='poker'?pokerStart(ids):nextBJ(createBJ(ids));
  else s.state=s.game==='poker'?pokerNext(s.state):nextBJ(s.state,ids);
  update(s);
}
function update(s){
  if(persistent(s.game))s.phase=s.state.matchDone?'finished':s.state.result?'between':'playing';
  else s.phase=s.game==='poker'?((s.state.champion||s.state.tournamentOver)?'finished':s.state.phase==='finished'?'between':'playing'):(s.state.phase==='result'?'between':'playing');
  s.rev++;s.turnAt=Date.now();
}
function makeMove(s,id,command){
  if(s.phase!=='playing'||s.rev!==command.rev)return false;
  const v=projection(s,id).board;
  if(v.turn!==id || !command.move || typeof command.move.type!=='string')return false;
  try{
    if(cardRules[s.game])s.state=cardRules[s.game].move(s.state,id,command.move)??s.state;
    else if(DUELS.includes(s.game))s.state=duelMove(s.state,id,command.move);
    else if(s.game==='poker')s.state=pokerMove(s.state,id,command.move);
    else s.state=actBJ(s.state,id,command.move.type,command.move.handIndex);
    update(s);return true;
  }catch{return false}
}
const capacity = s => sized(s.game)?(s.players??2):DUELS.includes(s.game)?2:(cardRules[s.game]?.capacity??8);
// A seat opposite the host is their partner. Reapply the choice when
// guests replace the provisional computer seats in a Wi-Fi lobby.
function arrangeTeams(s){
  if(s.players!==4)return;
  const i=s.seats.findIndex(p=>p.id===s.partner);
  if(i>0 && i!==2)[s.seats[2],s.seats[i]]=[s.seats[i],s.seats[2]];
}
function assignAvatars(seats) {
  const available=Array.from({length:16},(_,i)=>i), missing=[];
  for(const p of seats){
    const index=available.indexOf(p.avatar);
    if(index>=0)available.splice(index,1);else missing.push(p);
  }
  for(const p of missing){
    p.avatar=available.splice(randomIndex(available.length),1)[0];
  }
}
function roster(s,guests) {
  const before=JSON.stringify(s.seats);
  if(s.phase==='waiting'){
    const prior=new Map(s.seats.map(p=>[p.id,p]));
    const humans=guests.filter(g=>!g.left).slice(0,capacity(s)-1).map(g=>({
      ...prior.get(g.id),id:g.id,name:g.name,online:!!g.online,left:false
    }));
    s.seats=[s.seats[0],...humans];
    const count=Math.min(s.botCount||0,capacity(s)-s.seats.length);
    for(let i=0;i<count;i++){
      const id='b'+i;
      s.seats.push(prior.get(id)||{id,name:botNames[i],online:true,bot:true});
    }
    if(partnered(s.game))arrangeTeams(s);
    assignAvatars(s.seats);
  }else for(const seat of s.seats.slice(1)){
    if(seat.bot)continue;
    const remote=guests.find(g=>g.id===seat.id);
    seat.online=!!remote?.online;seat.left=!remote||!!remote.left;
  }
  return before!==JSON.stringify(s.seats);
}

export function openCards(game,joinRoom,onChange){
  const table=attachTable(game,joinRoom,onChange,startSession);
  const group=!joinRoom&&currentRound(game);
  if(group&&!table.mode){
    const options={transport:'group',players:group.players,variant:group.variant,black:group.variant==='black'};
    table.start(group.host?'host':'guest',group.name,0,options);
  }
  return table;
}
function startSession(game,joinRoom,onChange){
  const group=joinRoom?.startsWith('group:');
  let s=group?null:read(game,joinRoom), error='', timer, active=true, queue=Promise.resolve();
  if(s && ((s.mode==='solo' && !persistent(game) && Date.now()-s.savedAt>SIX_HOURS) || (joinRoom && joinRoom!==s.room)))s=null;
  if(!s&&!group)save(game,null);
  else if(s?.seats){assignAvatars(s.seats);save(game,s)}
  if(s && game==='blackjack' && s.mode!=='guest' && restoreBJ(s.state)){update(s);save(game,s)}
  const request=data=>roomRequest(data,s?.transport);
  function remember(){if(group)return;if(s)s.savedAt=Date.now();save(game,s)}
  function activeSeat(){return s.mode==='local' && s.state && !s.state.result?s.state.players[teams(game)?s.state.turn:s.state.table.turn]:'p0'}
  function view(){return !s?null:s.mode==='guest'?(s.view?(s.pending?{...s.view,pendingMove:true}:s.view):{game,mode:'guest',...networkInfo(s),me:s.id,host:'p0',phase:'waiting',seats:[],rev:0,board:null}):projection(s,activeSeat())}
  function notify(){if(active)onChange(view(),error)}
  function serial(fn){
    const task=queue.then(async()=>{if(!active)return;try{await fn();error=''}catch(e){error=e.message==='nearby-cancelled'?'':e.message||'offline';
      if(s && s.mode!=='solo' && ['room-closed','wrong-seat'].includes(error)){
        if(s.mode==='guest'&&!s.transport)forgetGuest('lunaria.card.join.'+s.room);
        s=null;remember();
      }
    }notify()});
    queue=task.catch(()=>{});return task;
  }
  let published;
  async function publish(){
    if(s?.mode!=='host')return;
    // The local relay keeps every private snapshot. Avoid rebuilding and crossing
    // the UI bridge with all seven hands on every idle heartbeat.
    const signature=s.transport?JSON.stringify([s.room,s.rev,s.ack,s.phase,s.seats]):null;
    if(signature&&signature===published)return;
    const views={};for(const p of s.seats.slice(1))if(!p.left&&!p.bot)views[p.id]=projection(s,p.id);
    await request({op:'publish',room:s.room,hostToken:s.hostToken,locked:s.phase!=='waiting',views});
    published=signature;
  }
  async function syncHost(){
    const r=await request({op:'poll',room:s.room,hostToken:s.hostToken,ack:s.ack});
    const changed=roster(s,r.guests);
    for(const event of r.events){
      if(event.seq<=s.ack)continue;
      if(event.command && s.seats.some(p=>p.id===event.id&&!p.left))makeMove(s,event.id,event.command);
      s.ack=event.seq;
    }
    if(game==='poker' && s.state && s.seats.some(p=>p.left)){
      const before=s.state;
      s.state=pokerWithdraw(before,s.seats.filter(p=>p.left).map(p=>p.id));
      // Leave unrelated in-flight decisions valid if only a seat label changed.
      if(s.state!==before && (s.state.phase!==before.phase || s.state.tournamentOver))update(s);
    }
    if(changed||r.events.length)remember();
  }
  async function tick(){
    if(!s)return;
    if(s.mode==='guest'){
      if(s.pending && !s.pending.seq){
        const {requestId,command}=s.pending;
        const ack=await request({op:'move',room:s.room,id:s.id,token:s.token,requestId,command});
        s.pending.seq=ack.seq;remember();
      }
      const r=await request({op:'sync',room:s.room,id:s.id,token:s.token});
      if(r.view?.me===s.id&&r.view.game===game){
        s.view=r.view;
        if(s.pending && (r.view.ack>=s.pending.seq || r.view.rev!==s.pending.command.rev))delete s.pending;
      }
      remember();return;
    }
    if(s.mode==='local')return;
    if(s.mode==='host')await syncHost();
    if(s.phase==='playing'){
      const id=projection(s,'p0').board.turn,p=s.seats.find(p=>p.id===id);
      const botDelay=LINES.includes(game)?540:game==='battleship' && s.state.table.ready.every(Boolean)?1800:1450;
      if(cardRules[game]||italianFour(s)){
        const elapsed=Date.now()-s.turnAt;
        const think=italianFour(s)?(game==='sette'?1150:1350):game==='burraco'?(s.state.phase==='draw'?600:420):game==='italianpoker'?940:game==='mahjong'?920:650;
        // The relay already gives a guest 35 seconds before marking them offline.
        // Do not wait again on each draw, meld and discard. Reconnection
        // hands control back at the following server snapshot.
        const auto=p?.bot||p?.left||!p?.online;
        if(p && auto && elapsed>=think){
          // An offline guest gets the regular substitute. Only computer
          // seats use the strength selected when the table was created.
          const bot=italianFour(s)?duelBot:cardRules[game].bot;
          const move=bot(projection(s,id).board,p.bot?s.level:undefined);
          if(makeMove(s,id,{rev:s.rev,move}))remember();
        }
      }else if(p && ((p.bot && Date.now()-s.turnAt>=botDelay)||(!DUELS.includes(game) && ((!p.online && Date.now()-s.turnAt>35000)||p.left)))){
        const board=projection(s,id).board;
        const move=p.bot?(DUELS.includes(game)?duelBot(board,s.level):game==='blackjack'?blackjackBot(board,s.level):pokerBot(board,undefined,s.level)):{type:game==='blackjack'?'stand':!p.left&&board.actions?.check?'check':'fold'};
        if(makeMove(s,id,{rev:s.rev,move}))remember();
      }
    }
    await publish();
  }
  async function loop(){if(s)await serial(tick);if(active)timer=setTimeout(loop,s?.transport==='nearby'?180:LINES.includes(game)?(s?.mode==='solo'?160:350):(cardRules[game]||regional(game))?(s?.mode==='solo'?200:350):800)}
  timer=setTimeout(loop,20);
  return {view, get room(){return s?.room}, get mode(){return s?.mode},refresh:()=>serial(tick),
    start:(mode,name,bots=game==='poker'?1:0,options={})=>serial(async()=>{
      if(s)return;
      name=String(name||'Luna').trim().slice(0,24)||'Luna';
      const transport=options.transport;
      if(mode==='guest'){
        const nonce=transport?randomId():await savedGuestNonce('lunaria.card.join.'+joinRoom);
        if(!active)return;
        const r=await roomRequest({op:'join',...(group?{game,room:joinRoom.slice(6)}:transport?{game}:{room:joinRoom}),requestId:nonce,name},transport);
        const room=r.room||joinRoom;
        if(!active&&transport){await roomRequest({op:'leave',room,id:r.id,token:r.token},transport);return;}
        s={game,room,mode,id:r.id,token:r.token,transport,roomCode:r.roomCode};remember();await tick();return;
      }
      const players=game==='scopone'||options?.players===4?4:2;
      const props=mode==='host'?await roomRequest({op:'create',game,...(group?{room:joinRoom.slice(6)}:{}),...(sized(game)?{players}:{})},transport):{};
      if(!active&&transport){await roomRequest({op:'close',room:props.room,hostToken:props.hostToken},transport);return;}
      if(mode==='host'&&transport)props.transport=transport;
      s={...props,game,mode,ack:0,rev:0,phase:'waiting',turnAt:0,seats:[{id:'p0',name,online:true}],state:null};
      const requested=Math.max(0,Math.min(7,Math.trunc(Number(bots))||0));
      s.botCount=game==='mahjong'?3:DUELS.includes(game)?Number(mode==='solo'):mode==='solo'&&(game==='poker'||cardRules[game])?Math.max(1,requested):requested;
      if(sized(game)){
        if(game==='burraco')s.variant=options?.variant==='international'?'international':'classic';
        s.players=players;
        s.botCount=mode==='host'&&players===2?0:players-1;
      }
      if(LINES.includes(game))s.level=normalizeLinesLevel(game,options.level);
      else if(game!=='chess' && mode!=='local')s.level=[0,1,2].includes(options?.level)?options.level:botLevel(game);
      if(game==='chess' && mode==='solo'){
        s.level=options.level;s.black=options.black;
      }
      if(game==='backgammon' && ['solo','host','local'].includes(mode))s.black=options?.black===true;
      if(mode==='local' && sized(game)){
        for(let i=1;i<players;i++)s.seats.push({id:'p'+i,name:String(i+1),online:true});
        assignAvatars(s.seats);
      }else if(mode==='local' && (game==='backgammon'||game==='battleship'||game==='chess'||LINES.includes(game))){
        s.seats.push({id:'p1',name:'2',online:true});assignAvatars(s.seats);
      }else roster(s,[]);
      if(mode==='solo'||mode==='local')advance(s);
      remember();await publish();
    }),
    command:(kind,move,expected)=>serial(async()=>{
      if(!s)return;
      if(kind==='leave'){
        if(['solo','local'].includes(s.mode) && persistent(game))saveOffline(game,null);
        try{if(s.mode==='host')await request({op:'close',room:s.room,hostToken:s.hostToken});if(s.mode==='guest')await request({op:'leave',room:s.room,id:s.id,token:s.token})}
        finally{if(s.mode==='guest'&&!s.transport)forgetGuest('lunaria.card.join.'+s.room);s=null;remember()}return;
      }
      if(s.mode==='guest'){
        if(kind==='move'&&!s.pending&&s.view?.me===s.view?.board?.turn&&expected===s.view.rev){s.pending={requestId:randomId(),command:{rev:expected,move}};remember();await tick()}return;
      }
      if(s.mode==='host')await syncHost();
      if(s.rev!==expected)return;
      if(kind==='partner'&&partnered(game)&&s.mode==='host'&&s.phase==='waiting'&&s.players===4){
        if(!s.seats.slice(1).some(p=>p.id===move?.id))return;
        s.partner=move.id;arrangeTeams(s);s.rev++;
      }else if(kind==='bots'&&game!=='mahjong'&&!sized(game)&&s.mode==='host'&&s.phase==='waiting'){
        const humans=s.seats.filter(p=>!p.bot);
        s.botCount=Math.max(0,Math.min(capacity(s)-humans.length,Math.trunc(Number(move?.count))||0));
        roster(s,humans.slice(1));s.rev++;
      }else if(kind==='start'&&s.phase==='waiting'){
        if(DUELS.includes(game)&&s.seats.length!==capacity(s))throw Error('minSeats');
        if(s.mode==='host'){
          published=null;
          await request({op:'publish',room:s.room,hostToken:s.hostToken,locked:true,views:{}});
          await syncHost();
        }
        if((game==='mahjong'&&(s.seats.length!==4||!casinoReady(game,s.seats))) ||
           ((game==='poker'||game==='blackjack') && !casinoReady(game,s.seats)) ||
           (persistent(game) && s.seats.length<2)){
          await publish();throw Error('minSeats');
        }
        if(sized(game) && (s.seats.length!==capacity(s) || (s.mode==='host'&&!s.seats.slice(1).some(p=>!p.bot&&p.online)))){
          await publish();throw Error('minSeats');
        }
        advance(s);
      }else if(kind==='move')makeMove(s,activeSeat(),{rev:expected,move});
      else if(kind==='next'&&s.phase==='between')advance(s);
      else if((kind==='rematch'&&(s.phase==='finished'||(s.game==='blackjack'&&s.phase==='between'))) ||
        (kind==='reopen'&&s.mode==='host'&&DUELS.includes(s.game)&&s.seats.some(p=>p.left))){
        s.seats=s.seats.filter(p=>!p.left);
        if(LINES.includes(game)&&kind==='rematch')s.previousStarter=s.state.table.dealer;
        s.state=null;s.phase='waiting';
        if(sized(game) && s.mode==='host')roster(s,s.seats.slice(1).filter(p=>!p.bot));
        s.rev++;if(s.mode==='solo'||s.mode==='local')advance(s);
      }
      remember();await publish();
    }),
    dispose(){active=false;clearTimeout(timer)}
  };
}
