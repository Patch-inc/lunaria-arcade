import {gameEntry} from './arcade-covers.mjs';
import {poolGuide as panelRules} from './table-guides.mjs';
import {chooseTransport,networkLabel} from './nearby-ui.mjs';
import {snookerKey,snookerInk} from './snooker-colours.mjs';
import {root,t,safe,icon,button,optionButtons,openSheet,dialog,read,save,say} from './ui.mjs';
import {TABLE,SNOOKER_TABLE,DT,rack,strike,step,moving,place,canPlace} from './physics.mjs';
import {newMatch,legalIds,beginShot,recordEvents,settle} from './rules.mjs';
import {makeTableView,advanceSurfaces,restoreSurfaces} from './table-view.mjs';
import {pairing} from './net-ui.mjs';
import {PoolRoom} from './pool-room.mjs';
import {currentRound} from './lounge.mjs';
import {roomRequest} from './room-transport.mjs';
import {planShot} from './bot.mjs';
import {bindFineAim,editSpin,playerGroups,positionSpot} from './pool-controls.mjs';
import {playPoolSound} from './game-audio.mjs';
const opt={variant:read('poolgame','eight'),op:read('poolop','cpu'),level:+read('poollevel','2')};
if(!['eight','nine','snooker','practice'].includes(opt.variant))opt.variant='eight';
if(!['cpu','same','wifi'].includes(opt.op))opt.op='cpu';
if(![1,2,3,4].includes(opt.level))opt.level=2;
let game=null,view=null,visible=false,link=null,frame=0,brain=null,botTimer=0,botFrame=0,rafTime=0,accum=0,boxObserver=null;
const $=sel=>root.querySelector(sel);
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const cap=(v,min,max)=>Math.max(min,Math.min(max,v));
const isChoice=(v,options)=>options.includes(v);
const mySeat=()=>link?.role==='guest'?1:0;
function localTurn(){return game&&!game.lost&&!game.pending&&!game.shot&&game.m.winner===null&&(game.mode==='same'||game.mode==='practice'||game.m.turn===(game.mode==='wifi'?mySeat():0));}
function needsPocket(){return game?.m.variant==='eight'&&!game.m.breakShot&&game.mode!=='practice'&&legalIds(game.m,game.balls).includes(8);}
function name(seat){if(game.mode==='same')return t('player',{n:seat+1});if(game.mode==='wifi')return t(seat===mySeat()?'you':'peer');return t(seat===0?'you':'cpu');}
function tearView(){view?.destroy();view=null;boxObserver?.disconnect();boxObserver=null;}
function stopBrain(){clearTimeout(botTimer);botTimer=0;cancelAnimationFrame(botFrame);botFrame=0;brain?.terminate();brain=null;if(game)game.botPose=null;}
function endGame(){stopBrain();cancelAnimationFrame(frame);frame=0;tearView();link?.close();link=null;game=null;}
function leaveRack(){
 if(link?.transport==='group'){location.hash='#home';return;}
 endGame();gameSetup();
}
// The lounge already paired the phones. Use the same authoritative rack and
// stroke protocol as an invited match, without opening the pairing dialog.
let groupTable=null;
function groupPool(round){
 const variant=['nine','snooker'].includes(round.variant)?round.variant:'eight';
 const waiting=()=>{
   root.innerHTML=gameEntry('pool','<p role="status">'+safe(t('connecting'))+'</p><a class="cue-mode" href="#home">'+safe(t('home'))+'</a>',
     'id="pool-rules"',{title:t(variant),variant,classes:'cue-choices'});
   $('#pool-rules').onclick=()=>panelRules(variant);
 };
 if(groupTable?.round===round.round){
   if(game)playScreen();else waiting();
   return;
 }
 // Keep an unfinished local rack, including any ball motion, out of the
 // network match. It can be resumed when this group goes back to the lobby.
 const parked=game?.mode!=='wifi'?game:null;
 endGame();
 const lost=()=>{
   if(link!==peer||!visible||currentRound('pool')?.round!==round.round)return;
   say(t('lost'));location.hash='#home';
 };
 const peer=new PoolRoom({
   transport:'group',
   onOpen(){
     if(link!==peer||!round.host)return;
     const seed=freshSeed();startGame(variant,'wifi',seed);
     peer.send({type:'start',seed,variant});sendState();
   },
   onData:o=>{if(link===peer)receiveNet(o);},onClose:lost,
   onConnection:retrying=>{
     if(link===peer&&game&&game.retrying!==retrying){game.retrying=retrying;refresh();}
   }
 });
 groupTable={round:round.round,parked};link=peer;waiting();
 (round.host?peer.offer():peer.answer(round.round)).catch(lost);
}
function releaseGroupPool(){
 if(!groupTable)return;
 const {parked}=groupTable;groupTable=null;endGame();
 game=parked;
 if(game?.shot){rafTime=performance.now();accum=0;frame=requestAnimationFrame(tick);}
}
function connectPool(variant,incoming=null,transport='wifi'){
 link?.close();link=pairing((c,role)=>{link=c;if(role==='host'){const seed=freshSeed();startGame(variant,'wifi',seed);link.send({type:'start',seed,variant});sendState();}},receiveNet,()=>{if(game){game.lost=true;game.pending=false;refresh();}else if(visible)say(t('lost'));},()=>link=null,incoming,retrying=>{
   if(game && game.mode==='wifi' && game.retrying!==retrying){game.retrying=retrying;refresh();}
 },transport);
}
function gameSetup(){
 if(!visible)return;tearView();
 const practice=opt.variant==='practice';
 root.innerHTML=gameEntry('pool',`<button id="start-pool" class="cue-choice main-choice">${icon(practice?'play':'stars',21)}${safe(t(practice?'start':'cpu'))}</button>
   ${practice?'':`<div class="cue-extra"><button class="cue-choice" data-op="same">${icon('people',20)}${safe(t('same'))}</button><button class="cue-choice" data-op="wifi">${icon('wifi',20)}${safe(networkLabel(t('wifi')))}</button></div><details><summary>${safe(t('difficulty'))} · <span id="level-name">${safe(t('level'+opt.level))}</span></summary>${optionButtons([1,2,3,4].map(n=>[n,t('level'+n)]),opt.level,'data-level')}</details>`}
   <a class="cue-mode" href="#pool/modes/pool">${safe(t('modes'))}</a>`,'id="pool-rules"',{title:t(opt.variant),variant:opt.variant,classes:'cue-choices'});
 $('#pool-rules').onclick=()=>panelRules(opt.variant);
 root.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{
   opt.level=Number(b.dataset.level);save('poollevel',opt.level);
   $('#level-name').textContent=t('level'+opt.level);
   root.querySelectorAll('[data-level]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
 });
 async function start(mode){
   if(mode==='wifi'){
     const transport=await chooseTransport();
     if(visible && transport)connectPool(opt.variant,null,transport);
   }else startGame(practice?'eight':opt.variant,mode,freshSeed());
 }
 $('#start-pool').onclick=()=>start(practice?'practice':'cpu');
 root.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>start(b.dataset.op));
}
function startGame(variant,mode,seed){stopBrain();cancelAnimationFrame(frame);frame=0;game={surfaces:new Map(),m:newMatch(variant,seed),balls:rack(variant,seed),mode,level:opt.level,angle:0,power:variant==='snooker' ? .45 : .85,top:0,side:0,called:null,placing:false,shot:null,pending:false,lost:false,remoteWait:false};if(game.m.ballInHand&&localTurn())beginPlacement();if(visible){playScreen();window.scrollTo(0,0);}}
function askEnd(){if(!game)return;const p=openSheet(t('leaveAsk'),'<div class="pair-actions"><button class="secondary" id="cancel-end">'+safe(t('cancel'))+'</button><button class="primary" id="really-end">'+safe(t('end'))+'</button></div>');p.querySelector('#cancel-end').onclick=()=>dialog.close();p.querySelector('#really-end').onclick=()=>{dialog.close();leaveRack();};}
function playScreen(){
 if(!visible||!game)return;tearView();const g=game;
 const geometry=g.m.variant==='snooker'?SNOOKER_TABLE:TABLE;
 root.innerHTML=`<section class="live-pool cue-room${g.mode==='practice'?' cue-practice':''}"><header class="cue-head"><a class="cue-icon brand" href="#home" aria-label="Lunaria Arcade · ${safe(t('home'))}"><img src="./art/mark.svg" alt="" width="44" height="44" draggable="false"></a><h1>${safe(t(g.mode==='practice'?'practice':g.m.variant))}</h1>
   ${button(t('rules'),'info','id="live-rules"','cue-icon')}${button(t('leave'),'close','id="leave-game"','cue-icon')}</header>
   <div class="cue-live"><div class="cue-score"><div id="rack-score" class="rack-score" hidden></div><div class="cue-status"><strong id="turn" role="status"></strong><span id="objective"></span></div><div id="pool-notice" aria-live="polite"></div></div>
   <div class="cue-bed"><canvas id="table" tabindex="0" aria-label="${safe(t('aimHint'))}"></canvas><button type="button" id="confirm-cue" hidden aria-label="${safe(t('confirmCue'))}">${icon('check',18)}</button></div>
   <div class="cue-console"><div id="called" class="called" hidden></div><div id="sn-colours" class="sn-colours" hidden></div>
   <div class="cue-adjust"><div class="fine-aim" dir="ltr">${button(t('fineLeft'),'minus','id="fine-l"','cue-icon')}<span>${safe(t('aim'))}</span>${button(t('fineRight'),'plus','id="fine-r"','cue-icon')}</div>
   <button id="spin-pad" aria-haspopup="dialog" aria-label="${safe(t('spin'))}"><span class="spin-ball" dir="ltr" aria-hidden="true"><i></i></span><span class="spin-label">${safe(t('spin'))}</span></button><button id="place-btn">${icon('hand',16)}<span>${safe(t('place'))}</span></button></div>
   <div class="cue-stroke"><div class="cue-force"><label for="power">${safe(t('power'))}</label><output id="power-value" for="power"></output><input type="range" min="1" max="100" id="power"></div><button id="shoot">${icon('play',19)}<span></span></button></div><p id="aim-hint"></p></div></div></section>`;
 $('#leave-game').onclick=()=>g.m.winner!==null||g.lost?leaveRack():askEnd();$('#live-rules').onclick=()=>panelRules(g.mode==='practice'?'practice':g.m.variant);
 const c=$('#table'),check=$('#confirm-cue');view=makeTableView(c,g.m.variant,g.surfaces);boxObserver=new ResizeObserver(draw);boxObserver.observe(c);
 let pointer=null;
 function openSpin(){if(localTurn()&&!g.placing)editSpin(g,(side,top)=>{if(game===g&&localTurn()){g.side=side;g.top=top;spinVisual();}})}
 function aim(p){const cue=g.balls[0];if(Math.hypot(p.x-cue.x,p.y-cue.y)>geometry.r*.55){g.angle=Math.atan2(p.y-cue.y,p.x-cue.x);draw()}}
 c.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||pointer||!localTurn())return;
   const at=view.world(e.clientX,e.clientY),cue=g.draft||g.balls[0],pos=view.screen(cue.x,cue.y),r=c.getBoundingClientRect();
   const near=pos&&Math.hypot(e.clientX-r.left-pos.x,e.clientY-r.top-pos.y)<=22;
   if(!g.placing&&needsPocket()){
     const pocket=TABLE.pockets.findIndex(h=>Math.hypot(h.x-at.x,h.y-at.y)<h.r*1.7);
     if(pocket>=0){g.called=pocket;refresh();return;}
   }
   pointer={id:e.pointerId,x:e.clientX,y:e.clientY,origin:{x:cue.x,y:cue.y},offset:near?{x:at.x-cue.x,y:at.y-cue.y}:{x:0,y:0},near,moved:false};
   c.setPointerCapture(e.pointerId);
   if(g.placing&&!near){g.dragging=true;g.draft=at;draw();}
   else if(!g.placing&&!near)aim(at);
 };
 function move(e){
   if(!pointer||e.pointerId!==pointer.id||!localTurn())return;
   if(!pointer.moved&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)<4)return;
   pointer.moved=true;const at=view.world(e.clientX,e.clientY);
   if(g.placing){g.dragging=true;g.draft={x:at.x-pointer.offset.x,y:at.y-pointer.offset.y};draw();}
   else aim(at);
 }
 c.onpointermove=move;
 function release(e,cancelled){
   if(!pointer||e.pointerId!==pointer.id)return;
   if(!cancelled)move(e);
   const p=pointer;pointer=null;
   if(g.placing){
     if(!cancelled&&!p.moved)g.draft=view.world(e.clientX,e.clientY);
     if(cancelled||!canPlace(g.balls,g.draft.x,g.draft.y,0))g.draft=p.origin;
     g.dragging=false;
     refresh();
   }
   else if(!cancelled&&p.near&&!p.moved)openSpin();
 }
 c.onpointerup=e=>release(e,false);c.onpointercancel=c.onlostpointercapture=e=>release(e,true);
 check.onclick=()=>{
   if(!localTurn()||!g.placing||g.dragging||!g.draft||!place(g.balls,0,g.draft.x,g.draft.y))return;
   g.placing=false;g.draft=null;refresh();c.focus({preventScroll:true});
 };
 c.onkeydown=e=>{
   if(!localTurn())return;
   if(g.placing){
     if(e.key==='Enter'){e.preventDefault();check.click();return}
     const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!delta)return;
     e.preventDefault();const p=view.screen(g.draft.x,g.draft.y),r=c.getBoundingClientRect();
     const target=view.world(r.left+p.x+delta[0]*5,r.top+p.y+delta[1]*5);
     if(canPlace(g.balls,target.x,target.y,0)){g.draft=target;draw();}
   }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();g.angle+=(e.key==='ArrowLeft'?-1:1)*.004;draw()}
   else if(e.key===' '){e.preventDefault();userShoot();}
 };
 const power=$('#power');power.value=Math.round(g.power*100);power.oninput=()=>{g.power=+power.value/100;$('#power-value').textContent=power.value+'%';draw();};
 for(const [id,delta] of [['#fine-l',-.004],['#fine-r',.004]]){
   bindFineAim($(id),()=>{
     if(game===g&&localTurn()&&!g.placing){g.angle+=delta;draw();}
   });
 }
 $('#spin-pad').onclick=openSpin;
 $('#place-btn').onclick=()=>{
   if(!localTurn())return;
   if(g.placing)check.click();
   else{beginPlacement();refresh();}
 };
 $('#shoot').onclick=()=>{if(g.m.winner!==null||g.lost)leaveRack();else userShoot();};refresh();draw();scheduleBot();
}
function spinVisual(){
 const pad=$('.spin-ball');if(pad&&game)positionSpot(pad,game.side,game.top);
}
function refreshGroups(){
 const board=$('#rack-score');if(!board||!game)return;
 if(game.m.variant==='snooker'){
   board.hidden=false;
   board.setAttribute('aria-label',t('snFrame'));
   board.innerHTML=game.m.scores.map((score,i)=>'<div class="rack-player sn-player" '+(game.m.turn===i?'aria-current="true"':'')+'><span>'+safe(name(i))+'</span><strong>'+score+'</strong></div>').join('');
   return;
 }
 board.hidden=game.mode==='practice'||game.m.variant!=='eight';
 if(!board.hidden)board.innerHTML=playerGroups(game.m,game.balls,name);
}
function beginPlacement(){
 const g=game;g.placing=true;g.draft={x:g.balls[0].x,y:g.balls[0].y};g.dragging=false;
}
function draw(){
 if(!visible||!view||!game)return;
 const g=game,bot=g.botPose,draft=g.placing?g.draft:null,valid=draft&&canPlace(g.balls,draft.x,draft.y,0);
 view.draw(g.balls,{angle:bot?.angle??g.angle,power:bot?.power??g.power,aim:!!bot||localTurn()&&!g.placing,
   botAiming:!!bot,previewCue:draft||bot?.cuePos,invalidPlacement:!!draft&&!valid,ballInHand:g.placing,calledPocket:g.called,callChoices:localTurn()&&!g.placing&&needsPocket()});
 const check=$('#confirm-cue');if(!check)return;
 check.hidden=!(localTurn()&&draft&&valid&&!g.dragging);
 $('#place-btn').disabled=g.placing&&check.hidden;
 if(check.hidden)return;
 const p=view.screen(draft.x,draft.y),canvas=$('#table');if(!p)return;
 check.style.left=cap(p.x,22,canvas.clientWidth-22)+'px';
 check.style.top=cap(p.y>53?p.y-32:p.y+32,22,canvas.clientHeight-22)+'px';
}
function snookerNotice(m){
 if(m.lastReason==='snTieBlack')return t('snTie');
 if(m.lastPenalty)return t('snFault',{n:m.lastPenalty,name:name(m.lastScorer)});
 if(m.lastPoints)return t('snScored',{n:m.lastPoints});
 if(m.winner!==null)return t('wins',{name:name(m.winner)});
 return m.shots?t('changeTurn'):t('snD');
}
function refresh(){
 if(!visible||!game||!$('#turn'))return;const g=game,m=g.m,local=localTurn(),finished=m.winner!==null,pr=g.mode==='practice',needs=needsPocket();
 $('#turn').textContent=g.lost?t('lost'):finished?t('wins',{name:name(m.winner)}):pr?t('practice'):t('turn',{name:name(m.turn)});
 $('#turn').hidden=pr&&!g.lost&&!finished;
 $('#pool-notice').textContent=g.lost||pr?'':g.retrying?t('wifiRetry'):g.shot?t('moving'):g.pending||g.remoteWait?t('waiting'):!local&&g.mode==='cpu'?t('thinking'):m.variant==='snooker'?snookerNotice(m):t(m.lastReason);
 const targets=legalIds(m,g.balls),objective=$('#objective');objective.hidden=pr||finished||!targets.length;
 objective.textContent=!pr&&targets.length&&!finished?(m.variant==='nine'||targets.length===1?t('target',{n:targets[0]}):m.groups[m.turn]?t(m.groups[m.turn]):''):'';
 const snooker=m.variant==='snooker', chooseColour=snooker&&m.phase==='colour'&&!finished;
 if(snooker&&!finished&&targets.length){
   const ballName=chooseColour&&!g.nomination?t('snColour'):t(snookerKey(chooseColour?g.nomination:targets[0]));
   objective.textContent=t('snBallOn')+' · '+ballName;
 }
 const choices=$('#sn-colours');
 choices.hidden=!chooseColour||!local;
 if(!choices.hidden){
   choices.innerHTML='<label>'+safe(t('snColour'))+'</label><div class="sn-picker">'+targets.map(id=>
     '<button type="button" data-colour="'+id+'" aria-pressed="'+(g.nomination===id)+'"><i style="--ball:'+snookerInk(id)+'"></i>'+
     safe(t(snookerKey(id)))+' · '+(id-14)+'</button>').join('')+'</div>';
   choices.querySelectorAll('button').forEach(b=>b.onclick=()=>{g.nomination=Number(b.dataset.colour);refresh();choices.querySelector('[data-colour="'+g.nomination+'"]')?.focus({preventScroll:true});});
 }
 $('#power-value').textContent=Math.round(g.power*100)+'%';$('#power').value=Math.round(g.power*100);$('#power').disabled=!local||g.placing;
 refreshGroups();
 for(const id of ['#fine-l','#fine-r','#spin-pad'])$(id).disabled=!local||g.placing;
 const placement=$('#place-btn');
 placement.hidden=!local||!(m.ballInHand||pr);
 placement.classList.toggle('confirming',g.placing);
 placement.setAttribute('aria-label',t(g.placing?'confirmCue':'place'));
 placement.innerHTML=icon(g.placing?'check':'hand',16)+'<span>'+safe(t(g.placing?'apply':'place'))+'</span>';
 $('#shoot').disabled=!(finished||g.lost||local&&!g.placing&&(!needs||g.called!==null)&&(!chooseColour||g.nomination!=null));$('#shoot span').textContent=t(finished||g.lost?(link?.transport==='group'?'home':'newRack'):'shoot');
 const hint=$('#aim-hint');
 hint.textContent=finished||g.lost?'':!local?'':g.placing?t(snooker?'snD':'placeHint'):needs&&g.called===null?t('needPocket'):t('aimHint');
 if(pr&&g.shot)hint.textContent=t('moving');
 const calls=$('#called');calls.hidden=!needs||!local;if(needs&&local){calls.innerHTML='<label>'+safe(t('pocket'))+'</label>'+optionButtons(Array.from({length:6},(_,i)=>[i,String(i+1)]),g.called??'','data-pocket');calls.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-label',t('pocketN',{n:+b.dataset.pocket+1}));b.onclick=()=>{g.called=+b.dataset.pocket;refresh();};});}
 spinVisual();draw();
}
function validShot(s){return s&&Number.isFinite(s.angle)&&Math.abs(s.angle)<1e5&&Number.isFinite(s.power)&&s.power>=.005&&s.power<=1&&Number.isFinite(s.side)&&Math.abs(s.side)<=1&&Number.isFinite(s.top)&&Math.abs(s.top)<=1&&(s.calledPocket==null||Number.isInteger(s.calledPocket)&&s.calledPocket>=0&&s.calledPocket<6);}
function userShoot(){const g=game;if(!localTurn()||g.placing||needsPocket()&&g.called===null)return;
 const s={angle:g.angle,power:g.power,side:g.side,top:g.top,calledPocket:g.called,nomination:g.nomination??null};if(g.m.ballInHand)s.cuePos={x:g.balls[0].x,y:g.balls[0].y};
 if(g.mode==='wifi'&&link.role==='guest'){g.pending=link.send({type:'play',seq:g.m.shots,s});refresh();return;}startShot(s);
}
function startShot(s,fromHost=false){
 const g=game;if(!g||g.shot||g.m.winner!==null||!validShot(s))return false;
 if(g.m.variant==='snooker' && g.m.phase==='colour' && !legalIds(g.m,g.balls).includes(s.nomination))return false;
 if(s.cuePos){if(!g.m.ballInHand||!canPlace(g.balls,s.cuePos.x,s.cuePos.y,0))return false;place(g.balls,0,s.cuePos.x,s.cuePos.y);}
 const report=beginShot(g.balls,s.calledPocket);report.nomination=s.nomination??null;if(!strike(g.balls,s))return false;
 g.listenForBreak=g.m.variant!=='snooker' && g.m.breakShot && s.power>.45;
 g.breakTailUntil=0;
 if(visible&&!document.hidden)playPoolSound('cue',s.power);
 if(g.mode==='wifi'&&link?.role==='host'&&!fromHost)link.send({type:'stroke',seq:g.m.shots,s});
 g.angle=s.angle;g.pending=false;g.placing=false;g.shot=report;g.remoteWait=false;rafTime=performance.now();accum=0;refresh();cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);return true;
}
function tick(now){
 frame=0;const g=game;if(!g?.shot)return;
 accum+=Math.min(.16,Math.max(0,(now-rafTime)/1000));rafTime=now;
 // A break can produce dozens of contacts within one display frame. Keep its strongest attack per material.
 const contacts={hit:0,rail:0,pot:0};
 let hits=0;
 while(accum>=DT&&moving(g.balls)){
   const events=step(g.balls,DT);recordEvents(g.shot,events);
   advanceSurfaces(g.surfaces,g.balls,DT);
   for(const event of events){
     if(event.type==='hit')hits++;
     contacts[event.type]=Math.max(contacts[event.type],event.speed);
   }
   accum-=DT;
 }
 const openedRack=g.listenForBreak && hits>=3 && contacts.hit>=1.2;
 if(hits)g.listenForBreak=false;
 if(visible&&!document.hidden){
   if(openedRack){
     playPoolSound('break',Math.min(1,contacts.hit/3.8));
     g.breakTailUntil=now+145;
   }
   for(const type of ['hit','rail','pot']){
     if(type==='hit' && now<g.breakTailUntil)continue;
     if(contacts[type]>.018)playPoolSound(type,Math.min(1,contacts[type]/3.8));
   }
   if(contacts.pot)refreshGroups();
 }
 draw();if(moving(g.balls)){frame=requestAnimationFrame(tick);return;}
 const report=g.shot;g.shot=null;
 if(g.mode==='wifi'&&link?.role==='guest'){g.remoteWait=true;g.pending=true;refresh();return;}
 if(g.mode==='practice'){const cue=g.balls[0];if(cue.out){outer:for(let x=TABLE.r*2;x<TABLE.w;x+=TABLE.r*2)for(let y=TABLE.r*2;y<TABLE.h;y+=TABLE.r*2)if(place(g.balls,0,x,y))break outer;}if(g.balls.slice(1).every(b=>b.out))g.balls=rack('eight',freshSeed());g.m.shots++;g.m.breakShot=false;}
 else g.m=settle(g.m,g.balls,report);
 afterTurn();if(g.mode==='wifi')sendState();scheduleBot();
}
function afterTurn(){const g=game;g.shot=null;g.called=null;g.nomination=null;g.side=0;g.top=0;g.pending=false;g.remoteWait=false;g.draft=null;g.placing=false;g.dragging=false;if(g.m.ballInHand&&localTurn())beginPlacement();refresh();}
function scheduleBot(){
 const g=game;if(!visible||!g||g.mode!=='cpu'||g.m.turn!==1||g.m.winner!==null||g.shot||brain||botTimer||botFrame)return;
 const serial=g.m.shots,current=()=>visible&&game===g&&g.m.shots===serial&&g.m.turn===1&&!g.shot;
 botTimer=setTimeout(()=>{
   botTimer=0;if(!current())return;
   const request={balls:g.balls,match:g.m,level:g.level,seed:(g.m.seed+serial*997)>>>0};
   const deliver=shot=>{
     brain?.terminate();brain=null;if(!current())return;
     if(!validShot(shot))shot=planShot(g.balls,g.m,1,request.seed);
     if(needsPocket()&&shot.calledPocket==null)shot.calledPocket=0;
     const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,start=performance.now(),duration=reduced?490:1780;
     const initial=g.angle,delta=Math.atan2(Math.sin(shot.angle-initial),Math.cos(shot.angle-initial)),from={x:g.balls[0].x,y:g.balls[0].y};
     function pose(now){
       botFrame=0;if(!current())return;
       const t=cap((now-start)/duration,0,1),u=reduced?1:cap(t/.62,0,1),ease=u*u*(3-2*u);
       let pull=.16;if(reduced)pull=.45;else if(t>.90)pull=1-(t-.90)/.10;else if(t>.66)pull+=.84*(t-.66)/.24;
       const cuePos=shot.cuePos?{x:from.x+(shot.cuePos.x-from.x)*ease,y:from.y+(shot.cuePos.y-from.y)*ease}:null;
       g.botPose={angle:initial+delta*ease,power:cap(pull*shot.power,0,1),cuePos};draw();
       if(t<1){botFrame=requestAnimationFrame(pose);return}
       g.botPose=null;startShot(shot);
     }
     botFrame=requestAnimationFrame(pose);
   };
   const fallback=()=>{if(current())deliver(planShot(g.balls,g.m,g.level,request.seed))};
   try{brain=new Worker(new URL('./ai-worker.mjs',import.meta.url),{type:'module'});brain.onmessage=e=>deliver(e.data);brain.onerror=fallback;brain.postMessage(request);}catch{fallback();}
 },600);
}
function sendState(){if(game&&link?.role==='host')link.send({type:'state',m:game.m,balls:game.balls,rotations:game.balls.map(b=>game.surfaces.get(b.id)?.q??null)});}
function validState(o,g){
 const m=o.m,balls=o.balls;
 if(m?.variant==='snooker'&&(!Array.isArray(m.scores)||m.scores.length!==2||!m.scores.every(x=>Number.isSafeInteger(x)&&x>=0)||!['reds','colour','clearance','tieBlack'].includes(m.phase)))return false;
 return m&&m.variant===g.m.variant&&m.seed===g.m.seed&&Number.isSafeInteger(m.shots)&&m.shots>=g.m.shots&&[0,1].includes(m.turn)&&[null,0,1].includes(m.winner)&&Array.isArray(m.groups)&&m.groups.length===2&&m.groups.every(v=>[null,'solids','stripes'].includes(v))&&Array.isArray(balls)&&balls.length===g.balls.length&&balls.every((b,i)=>b?.id===i&&typeof b.out==='boolean'&&['x','y','vx','vy','wx','wy','wz'].every(k=>Number.isFinite(b[k])&&Math.abs(b[k])<10000));}
function receiveNet(o){if(!link||!o||typeof o!=='object')return;const guest=link.role==='guest';
 if(o.type==='start'&&guest&&!game&&isChoice(o.variant,['eight','nine','snooker'])&&Number.isSafeInteger(o.seed)){startGame(o.variant,'wifi',o.seed);return;}
 const g=game;if(!g||g.mode!=='wifi'||g.lost)return;
 if(o.type==='play'&&!guest&&g.m.turn===1&&!g.shot&&o.seq===g.m.shots){if(!startShot(o.s))sendState();}
 if(o.type==='stroke'&&guest&&o.seq===g.m.shots&&!g.shot)startShot(o.s,true);
 if(o.type==='state'&&guest&&validState(o,g)){cancelAnimationFrame(frame);frame=0;g.balls=o.balls;g.m=o.m;restoreSurfaces(g.surfaces,o.rotations,g.balls);afterTurn();}
}
export const poolVariants=['eight','nine','snooker','practice'];
export const activePoolVariant=()=>game?(game.mode==='practice'?'practice':game.m.variant):null;
export const selectedPoolVariant=()=>activePoolVariant()||opt.variant;

export function choosePoolVariant(variant,accept,back) {
 if(!poolVariants.includes(variant))return;
 const proceed=()=>{
   if(game&&activePoolVariant()!==variant)endGame();
   opt.variant=variant;save('poolgame',variant);accept(variant);
 };
 if(!game||activePoolVariant()===variant||game.m.winner!==null||game.lost){proceed();return;}
 const sheet=openSheet(t('leaveAsk'),'<div class="pair-actions"><button type="button" class="secondary" data-stay>'+
   safe(t('cancel'))+'</button><button type="button" class="primary" data-change>'+safe(t('end'))+'</button></div>');
 sheet.querySelector('[data-stay]').onclick=back;
 sheet.querySelector('[data-change]').onclick=proceed;
 sheet.querySelector('[data-stay]').focus();
}
export function poolScreen(choice){
 visible=true;
 const group=currentRound('pool');
 if(groupTable&&groupTable.round!==group?.round)releaseGroupPool();
 // A separate live invitation may still be playing in the background. Never
 // silently close it when the group owner switches everybody to billiards.
 let conflict=group&&!groupTable&&game?.mode==='wifi'&&!game.lost&&game.m.winner===null;
 if(conflict){
   const variant=game.m.variant;
   root.innerHTML=gameEntry('pool','<p>'+safe(t('leaveAsk'))+'</p>'+
     '<button class="cue-choice" data-keep-rack>'+safe(t('cancel'))+'</button>'+
     '<button class="cue-choice main-choice" data-replace-rack>'+safe(t('end'))+'</button>',
     'id="pool-rules"',{title:t(variant),variant,classes:'cue-choices'});
   $('#pool-rules').onclick=()=>panelRules(variant);
   $('[data-keep-rack]').onclick=()=>{location.hash='#home';};
   $('[data-replace-rack]').onclick=()=>{
     if(currentRound('pool')?.round!==group.round)return;
     conflict=false;groupPool(group);
   };
 }else if(group)groupPool(group);
 else if(game)playScreen();
 else{
   if(poolVariants.includes(choice))opt.variant=choice;
   if(choice==='duo'){opt.op='same';if(opt.variant==='practice')opt.variant='eight';}
   const invite=location.hash.match(/^#pool\/join\/([A-Za-z0-9_-]{16,96})$/);
   if(invite){gameSetup();connectPool(opt.variant,invite[1]);}
   else if(choice==='practice')startGame('eight','practice',freshSeed());
   else gameSetup();
 }
 return ()=>{
   visible=false;stopBrain();
   if(game?.dragging){game.dragging=false;game.draft={x:game.balls[0].x,y:game.balls[0].y};}
   tearView();
   // A forced screen redraw (e.g. changing the language) keeps the live rack.
   if(group&&(location.hash.split('/')[0]!=='#pool'||currentRound('pool')?.round!==group.round)){
     // Cancel or Back before attachment also releases the pending group round.
     if(conflict)roomRequest({op:group.host?'close':'leave',room:group.round},'group').catch(()=>{});
     releaseGroupPool();
   }
 };
}
