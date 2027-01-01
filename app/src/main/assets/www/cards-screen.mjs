import {gameEntry} from './arcade-covers.mjs';
import {recapLabel,reviewHand,blackjackGuide} from './casino-guide.mjs';
import {botPicker} from './bot-picker.mjs';
import {root,safe,locale,openSheet,icon,button,dialog,t} from './ui.mjs';
import {cardText,winnerText,seatAction,seatDescription} from './cards-i18n.mjs';
import {openCards,casinoReady} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {stopGameSounds,playMaterial} from './game-audio.mjs';
import {playCard,prepareCardAudio,playPokerFoley} from './card-audio.mjs';
import {pokerAudioRouter} from './poker-audio-events.mjs';
import {pokerRank} from './poker.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {holdemGuide} from './holdem-guide.mjs';
import {cardFace,tableSeats} from './card-faces.mjs';

const cards=(list,slot,spaces=0)=>`<div class="ct-fan" data-slot="${safe(slot)}" dir="ltr" style="--n:${Math.max(list.length,spaces,1)}">${list.map(cardFace).join('')}${Array.from({length:Math.max(0,spaces-list.length)},()=>'<span class="card-space" aria-hidden="true">·</span>').join('')}</div>`;
const chip=n=>Number(n).toLocaleString(locale);
const cash=n=>(n>0?'+':'')+chip(n);

export function cardScreen(game){
  const pk=game==='poker', title=t(pk?'ctHoldem':'ctBlackjack'), c=(k,p)=>cardText(locale,k,p);
  const net=tableNetwork(c);
  const pokerSounds=pk&&pokerAudioRouter({playCard,playPokerFoley,playMaterial});
  const nameKey='lunaria.cards.nickname';
  const seg=location.hash.slice(1).split('/');
  const inviteRoom=seg[1]==='join'?seg[2]:null;
  let alive=true,session,last='',oldTiles=new Map(),priorBoard=null,busy=false,unlock=0,lockedUntil=0;
  let latest=null,sending=false,recovering=false;
  const act=(label,action,kind='secondary',other='')=>'<button type="button" class="'+kind+'" data-do="'+action+'" '+other+'>'+(action==='solo'?icon('stars',21):action==='wifi'?icon('wifi',19):'')+safe(label)+'</button>';
  function rules(){return pk?holdemGuide(c):blackjackGuide(c)}
  function header(v){
    if(!v)return '';
    return `<header class="card-title"><a class="card-icon brand" href="#home" aria-label="Lunaria Arcade · ${safe(t('home'))}"><img src="./art/mark.svg" alt="" width="44" height="44" draggable="false"></a><h1>${safe(title)}</h1><div>${button(c('rules'),'info','data-do="rules"','card-icon')}${v?button(c(v.me===v.host&&v.mode!=='solo'?'close':'leave'),'close','data-do="leave"','card-icon'):''}</div></header>`;
  }
  function avatar(v,id){
    const seat=v.seats.find(p=>p.id===id);
    const index=Number.isInteger(seat?.avatar)?seat.avatar:Math.max(0,v.seats.indexOf(seat));
    return `<span class="seat-avatar" aria-hidden="true" style="--avatar-x:${index%4*100/3}%;--avatar-y:${Math.floor(index/4)*100/3}%"></span>`;
  }
  function seatCount(id,label,min,max,value,solo=false){
    const options=Array.from({length:max-min+1},(_,i)=>{
      const bots=min+i;
      const description=solo?seatDescription(locale,bots):String(bots);
      return `<option value="${bots}" ${bots===value?'selected':''}>${safe(description)}</option>`;
    });
    return `<label class="table-count" for="${id}"><span>${safe(label)}</span><select id="${id}">${options.join('')}</select></label>`;
  }
  function welcome(error){
    let nick='';try{nick=localStorage.getItem(nameKey)||''}catch{}
    const field=`<label>${safe(c('name'))}<input id="ct-name" maxlength="24" placeholder="Luna" autocomplete="off" value="${safe(nick)}"></label>`;
    const networkForm=net.selected&&net.multiple;
    const opponents=inviteRoom||networkForm?'':seatCount('ct-bots',c('players'),pk?1:0,7,pk?1:0,true);
    const choices=networkForm?'':inviteRoom?act(c('join'),'join','primary'):act(c('solo'),'solo','primary')+act(net.title,'wifi');
    return gameEntry(game,`${opponents}${inviteRoom||networkForm?'':botPicker(game,pk?t('difficulty'):t('difficulty')+' · '+c('bot'))}${choices}
      ${networkForm?'<div class="card-options">'+field+'</div>':''}
      ${net.selected?'<p>'+safe(net.help)+'</p>'+(net.canHost?act(net.host,'host','primary'):'')+act(net.join,net.action):''}
      ${networkForm?act(c('back'),'back'):'<details class="card-options"><summary>'+icon('settings',20)+'<span>'+safe(t('settings'))+'</span>'+icon('down',17)+'</summary>'+field+'</details>'}
      ${error?'<p role="status">'+safe(nearbyError(error)??message(error))+'</p>':''}`, 'data-do="rules"',{classes:'card-entry-controls'});
  }
  function message(e){
    if(e==='minSeats')return c('minSeats');
    if(/full/i.test(e))return c('full');
    if(/lock|started|playing/i.test(e))return c('started');
    if(/closed|expired/i.test(e))return c('expired');
    return c('offline');
  }
  function people(v){return '<ol class="ct-roster">'+v.seats.map(p=>'<li>'+avatar(v,p.id)+'<b>'+safe(p.name)+'</b><small>'+safe(p.id===v.me?c('me'):p.bot?c('bot'):p.left||!p.online?c('gone'):'')+'</small></li>').join('')+'</ol>'}
  function playerName(v,id){return v.seats.find(p=>p.id===id)?.name||id||'—'}
  function pokerSeat(v,p,own){
    const b=v.board,index=b.players.indexOf(p);
    const badge=index===b.button?'D':index===b.smallSeat?'SB':index===b.bigSeat?'BB':'';
    let desc=p.withdrawn?c('gone'):p.folded?c('folded'):p.allin?c('allin'):!p.inHand?c('spectator'):'';
    if(!desc && b.phase!=='finished' && p.lastAction)desc=seatAction(c,p.lastAction.type);
    if(b.phase==='finished'&&!p.folded&&p.hole.length===2&&p.hole.every(Number.isInteger)&&b.board.length===5&&b.players.filter(q=>q.inHand&&!q.folded).length>1)desc=c('rank'+Math.floor(pokerRank([...p.hole,...b.board])/15**5));
    const label=own?c('yourCards'):playerName(v,p.id);
    return `<article class="pk-seat ${own?'own':'ct-guest'} ${b.turn===p.id?'on-turn':''} ${p.folded||!p.inHand?'sitting-out':''}">
      <div class="seat-name">${avatar(v,p.id)}<b dir="auto" title="${safe(label)}">${safe(label)}</b>${badge?'<i>'+badge+'</i>':''}</div>
      ${cards(p.hole,p.id)}<footer><span class="pk-stack"><span class="${own?'':'sr'}">${safe(c('chips'))} </span><b>${chip(p.stack)}</b>${p.bet?' · '+chip(p.bet):''}</span>${desc?'<span class="pk-move">'+safe(desc)+'</span>':''}</footer></article>`;
  }
  // Keep the same elements on resize so cards do not deal again.
  function ring(v,players,render){
    const places=Object.entries(tableSeats(players,v.me,pk)).filter(([,row])=>row.length);
    const total=places.reduce((sum,[,row])=>sum+row.length,0);
    if(!total)return '';
    const cols=total===5||total===6?3:Math.min(4,total);
    return `<div class="ct-ring ${pk?'pk-rail':'bj-peers'}" role="group" aria-label="${safe(c('seatList'))}" style="--places:${total};--cols:${cols}">${places.map(([where,row])=>
      `<div class="ct-${where}">${row.map(p=>render(v,p,false)).join('')}</div>`).join('')}</div>`;
  }
  function pokerTable(v){
    const b=v.board,own=b.players.find(p=>p.id===v.me);
    return `<div class="ct-arena">${ring(v,b.players.filter(p=>!p.withdrawn||p.inHand),pokerSeat)}
      <div class="pk-felt"><div class="pk-pot"><i aria-hidden="true"></i>${safe(c('pot'))} <b>${chip(b.pot)}</b></div>
      <div aria-label="${safe(c('commonCards'))}">${cards(b.board,'community',5)}</div><small>${safe(c('blinds'))} · ${chip(b.small)} / ${chip(b.big)}</small></div>
      ${own?pokerSeat(v,own,true):''}</div>`;
  }
  function pokerOutcome(v){
    const b=v.board;
    if(b.phase!=='finished')return '';
    const pots=b.pots.filter(p=>!p.refund), awards=new Map();
    for(const pot of pots)for(const {id,amount} of pot.winners)awards.set(id,(awards.get(id)||0)+amount);
    const contested=b.players.filter(p=>p.inHand&&!p.folded).length>1;
    const rows=[...awards].map(([id,amount])=>{
      const player=b.players.find(p=>p.id===id);
      let reason=c('foldEnd');
      if(contested&&b.board.length===5&&player.hole.length===2&&player.hole.every(Number.isInteger))
        reason=c('rank'+Math.floor(pokerRank([...player.hole,...b.board])/15**5));
      return `<li><div><b>${safe(winnerText(c,v,id,playerName(v,id)))}</b><small>${safe(reason)}</small></div><strong>${chip(amount)} ${safe(c('chips'))}</strong></li>`;
    }).join('');
    const heading=pots.some(p=>p.winners.length>1)?c('splitPot'):c('showdown');
    return `<section class="pk-outcome" role="status"><h2>${safe(heading)}</h2><ul>${rows}</ul>${b.champion?'<p>'+safe(winnerText(c,v,b.champion,playerName(v,b.champion),true))+'</p>':''}</section>`;
  }
  function guestHand(v,p){
    const b=v.board,label=safe(playerName(v,p.id)),turn=p.id===b.turn;
    return `<article class="bj-peer ct-guest ${turn?'on-turn':''}">
      <div class="seat-name">${avatar(v,p.id)}<b dir="auto" title="${label}">${label}</b></div>
      <div class="bj-peek">${p.hands.map((h,i)=>{
        const active=turn&&b.handIndex===i;
        return `<div class="bj-mini" ${active?'aria-current="true"':''}>
          ${cards(h.cards,p.id+'-'+i)}
          <span class="bj-peer-score ${h.value.total>21?'over':h.value.total===21?'perfect':''}">${h.value.total}${h.stake===2?'<small>×2</small>':''}</span></div>`;
      }).join('')}</div></article>`;
  }
  function blackjackTable(v){
    const b=v.board,own=b.seats.find(p=>p.id===v.me);
    const hands=own?.hands.map((h,i)=>{
      const active=b.turn===own.id&&b.handIndex===i,split=own.hands.length>1;
      const title=split?c('splitNumber',{n:i+1,count:own.hands.length}):c('yourCards');
      const status=h.result?c(h.result)+' '+cash(h.points):split?c(active?'playingHand':h.done?'closedHand':'queuedHand'):'';
      return `<article class="bj-hand ${active?'active':''}" ${active?'aria-current="true"':''}><div class="bj-line"><b>${safe(title)}</b><strong>${h.value.total}${h.stake===2?' ×2':''}</strong></div>
        ${cards(h.cards,own.id+'-'+i)}<div class="bj-state">${safe(status)}</div></article>`;
    }).join('')||'';
    return `<div class="ct-arena"><div class="bj-house"><span>${safe(c('dealer'))} <b>${b.dealerValue.total}</b></span>${cards(b.dealer,'dealer')}<div class="bj-pays" aria-hidden="true">Blackjack&nbsp; 3 : 2</div></div>
      ${ring(v,b.seats,guestHand)}
      <div class="bj-self"><div class="bj-person">${avatar(v,v.me)}<b dir="auto">${safe(playerName(v,v.me))}</b><span>${safe(c('points'))} ${chip(own?.score||0)}</span></div>
      <div class="bj-hands ${own?.hands.length>1?'split':''}">${hands}</div></div></div>`;
  }
  function turnLabel(v){
    const id=v.board.turn;
    if(sending||recovering||v.pendingMove)return recovering?c('pending'):c('wait')+'…';
    return !id?c('showdown'):id===v.me?c('yourTurn'):c('turn',{name:playerName(v,id)});
  }
  function gameTable(v){
    const b=v.board;
    const humans=v.seats.filter(p=>!p.bot).length;
    if(!b)return `<div class="card-scroll card-entry"><section class="ct-lobby"><h2>${safe(c('lobby'))} <small class="occupancy">${v.seats.length} / 8</small></h2>${v.transport==='group'?'':nearbyLobby(v)||'<p>'+safe(c('friends'))+'</p>'}${people(v)}
      ${v.me===v.host?seatCount('ct-lobby-bots',c('computerSeats'),0,8-humans,v.seats.length-humans):''}
      ${v.me===v.host&&v.invite?'<label>'+safe(c('address'))+'<input id="ct-invite" readonly value="'+safe(v.invite)+'"></label>'+act(t('copy'),'copy')+((globalThis.LunariaInvites||navigator.share)?act(t('share'),'share'):''):''}
      ${v.me===v.host?act(c('start'),'start','primary',casinoReady(game,v.seats)?'':'disabled'):'<p>'+safe(c('wait'))+'…</p>'}</section></div>`;
    const stage=pk?c(b.phase==='turn'?'turnCard':b.phase==='finished'?'showdown':b.phase):c('shoe',{n:b.shoeNo,left:b.remaining});
    const who=turnLabel(v);
    return `<div class="card-scroll"><div class="card-surface"><div class="card-caption"><b>${safe(c('hand',{n:b.round}))}</b><span>${safe(stage)}</span></div>${pk?pokerTable(v):blackjackTable(v)}</div></div>
      <footer class="ct-playbar">${pk&&b.phase==='finished'?pokerOutcome(v):'<strong role="status">'+safe(who)+'</strong>'}<div class="ct-actions">${actions(v)}</div></footer>`;
  }
  function actions(v){
    const b=v.board;
    if(v.phase==='between'||v.phase==='finished'){
      const again=v.phase==='finished'?'rematch':'next';
      return act(recapLabel(),'recap')+(v.me===v.host?act(c(again),again,'primary'):'');
    }
    if(b.turn!==v.me)return '';
    if(!pk)return b.actions.map(k=>act(c(k),'move-'+k,k==='hit'?'primary':'secondary')).join('');
    const a=b.actions;if(!a)return '';
    return (a.check?act(c('check'),'move-check','primary'):act(c('call')+' '+chip(a.call),'move-call','primary'))+
      (a.raise&&a.minTo<=a.maxTo?act(c('raise'),'raise-panel','accent-action'):'')+act(c('fold'),'move-fold')+
      (a.allin?act(c('allin'),'move-allin'):'');
  }
  function raisePanel(v){
    const a=v.board.actions;
    const contents=openSheet(c('raise'),`<form class="card-raise"><label>${safe(c('raise'))}<input id="ct-raise" type="number" inputmode="numeric" step="1" min="${a.minTo}" max="${a.maxTo}" value="${a.minTo}" required></label>
      <input type="range" min="${a.minTo}" max="${a.maxTo}" value="${a.minTo}" aria-label="${safe(c('raise'))}"><button type="submit" class="primary">${safe(t('apply'))}</button></form>`);
    const amount=contents.querySelector('#ct-raise'),slider=contents.querySelector('[type=range]');
    slider.oninput=()=>amount.value=slider.value;amount.oninput=()=>slider.value=amount.value;
    contents.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      if(!amount.reportValidity()||movePending())return;
      dialog.close();submitMove({type:'raise',to:amount.valueAsNumber},v.rev);
    };
  }
  const movePending=()=>sending||recovering||!!latest?.pendingMove;
  async function submitMove(move,rev){
    if(!alive||movePending()||latest?.rev!==rev)return;
    sending=true;updateButtons();
    try{await session.command('move',move,rev);}
    finally{sending=false;if(alive)updateButtons();}
  }
  function updateButtons(){
    const bar=root.querySelector('.ct-playbar');
    if(!bar||!latest?.board)return;
    const pending=movePending(),locked=pending||performance.now()<lockedUntil;
    bar.setAttribute('aria-busy',String(pending));
    const status=bar.querySelector(':scope > strong'),label=turnLabel(latest);
    if(status&&status.textContent!==label)status.textContent=label;
    for(const el of bar.querySelectorAll('.ct-actions button'))el.disabled=locked;
    const apply=dialog.querySelector('.card-raise button[type=submit]');
    if(apply)apply.disabled=pending;
  }
  function connectionStatus(v,error){
    if(!v)return '';
    if(v.transport!=='nearby')return error?'<p role="status">'+safe(message(error))+'</p>':'';
    const away=v.board?v.seats.filter(p=>p.id!==v.me&&!p.bot&&!(pk&&p.left)&&(p.left||p.online===false)):[];
    const note=error?safe(nearbyError(error)??message(error)):away.map(p=>
      '<bdi>'+safe(p.name)+'</bdi> · '+safe(c('gone'))).join(' / ');
    return note?'<p class="nearby-status" role="status">'+note+'</p>':'';
  }
  function draw(v,error=''){
    if(!alive)return;
    const signature=JSON.stringify([v,error,net.selected,net.canHost]);
    if(last===signature)return;last=signature;
    latest=v;
    recovering=!!v&&v.me!==v.host&&['offline','nearby-offline','nearby-timeout'].includes(error);
    const nick=root.querySelector('#ct-name')?.value,bots=root.querySelector('#ct-bots')?.value,expanded=root.querySelector('details.card-options')?.open;
    const scroll=root.querySelector('.card-scroll')?.scrollTop||0;
    const nextRound=v?.board?.round!==priorBoard?.round;
    if(nextRound&&dialog.open&&dialog.querySelector('.cg-recap'))dialog.close();
    const dealerFinish=!pk&&priorBoard?.phase==='playing'&&v?.board?.phase==='result';
    root.innerHTML=`<section class="card-room ${pk?'poker-room':'blackjack-room'}">${header(v)}${v?gameTable(v):welcome(error)}${connectionStatus(v,error)}</section>`;
    if(root.querySelector('#ct-name')&&nick!=null)root.querySelector('#ct-name').value=nick;
    if(root.querySelector('#ct-bots')&&bots)root.querySelector('#ct-bots').value=bots;
    if(expanded&&root.querySelector('details.card-options'))root.querySelector('details.card-options').open=true;
    if(!nextRound&&root.querySelector('.card-scroll'))root.querySelector('.card-scroll').scrollTop=scroll;
    // A very tall split hand can still exceed a short phone's viewport.
    // Move only the inner cloth, and only far enough to see the active hand.
    const cloth=root.querySelector('.card-surface')?.parentElement;
    if(cloth && cloth.scrollHeight>cloth.clientHeight){
      const focus=cloth.querySelector('.bj-hand.active,.bj-mini[aria-current],.pk-seat.on-turn')||
        cloth.querySelector('.bj-self,.pk-seat.own');
      if(focus){
        const edge=cloth.getBoundingClientRect(),item=focus.getBoundingClientRect();
        if(item.bottom>edge.bottom)cloth.scrollTop+=item.bottom-edge.bottom+4;
        else if(item.top<edge.top)cloth.scrollTop-=edge.top-item.top+4;
      }
    }
    let added=0,duration=0;const tiles=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    for(const fan of root.querySelectorAll('[data-slot]')){
      const row=[];
      for(const [i,tile] of [...fan.querySelectorAll('[data-tile]')].entries()){
        const old=nextRound?null:oldTiles.get(fan.dataset.slot)?.[i];
        if(old&&old.dataset.tile===tile.dataset.tile){tile.replaceWith(old);row.push(old);continue;}
        const flip=old?.dataset.tile.startsWith('back'),delay=dealerFinish&&fan.dataset.slot==='dealer'?Math.max(0,i-1)*420:Math.min(added,6)*88;
        tile.classList.add(flip?'ct-flip':'ct-dealt');tile.style.setProperty('--delay',delay+'ms');
        tile.addEventListener('animationend',()=>tile.classList.remove('ct-flip','ct-dealt'),{once:true});
        added++;duration=Math.max(duration,delay+(flip?620:540));row.push(tile);
      }
      tiles.set(fan.dataset.slot,row);
    }
    const cardSound=added?(nextRound&&priorBoard?'shuffle':added===1?'slide':'deal'):null;
    if(pk)pokerSounds(v,cardSound);
    else{
      if(v?.board&&priorBoard&&!nextRound&&v.board.seats.some((s,i)=>
        s.hands.some((hand,j)=>hand.stake>priorBoard.seats[i]?.hands[j]?.stake)))
        playMaterial(game,'chips',added ? .24 : .42,0,.96+Math.random()*.08);
      if(cardSound)playCard(cardSound,game);
    }
    if(added)lockedUntil=performance.now()+(reduce?100:duration);
    if(v?.board&&priorBoard&&!pk&&priorBoard.handIndex!==v.board.handIndex)lockedUntil=Math.max(lockedUntil,performance.now()+(reduce?160:440));
    if(pk&&v?.board?.phase==='finished'&&priorBoard?.phase!=='finished')
      lockedUntil=Math.max(lockedUntil,performance.now()+800);
    clearTimeout(unlock);updateButtons();unlock=setTimeout(updateButtons,Math.max(0,lockedUntil-performance.now())+16);
    oldTiles=tiles;priorBoard=v?.board;
  }
  session=openCards(game,inviteRoom,draw);draw(session.view());
  const click=async e=>{
    const target=e.target.closest('button[data-do]');if(!target||busy)return;
    const k=target.dataset.do,view=session.view();
    if(k==='rules'){rules();return}
    if(target.closest('.ct-actions')&&(movePending()||performance.now()<lockedUntil))return;
    if(k==='recap'){reviewHand(view,pk,c);return}
    if(k.startsWith('move-')){
      const move={type:k.slice(5)};
      if(!pk)move.handIndex=view.board.handIndex;
      return submitMove(move,view.rev);
    }
    if(k==='raise-panel'){raisePanel(view);return}
    if(k==='wifi'){if(await net.choose())draw(session.view());return}
    if(k==='back'){net.reset();draw(session.view());return}
    if(k==='paste'){pasteInvite();return;}
    if(k==='share'){const input=root.querySelector('#ct-invite');if(input)await shareInvite(input.value).catch(()=>{});return;}
    if(k==='copy'){
      const input=root.querySelector('#ct-invite');if(!input)return;
      try{await navigator.clipboard.writeText(input.value);target.textContent=c('copied')}catch{input.select();if(document.execCommand('copy'))target.textContent=c('copied')}return;
    }
    if(k==='leave'){if(!confirm(c('confirmLeave')))return;if(net.multiple)net.reset();}
    busy=true;target.disabled=true;
    try{
      if(['solo','host','join'].includes(k)){
        prepareCardAudio(game);
        const nick=root.querySelector('#ct-name').value;try{localStorage.setItem(nameKey,nick)}catch{}
        await session.start(k==='join'?'guest':k,nick,k==='solo'?Number(root.querySelector('#ct-bots').value):0,net.options);
      }else{
        await session.command(k,null,view?.rev);
        if(k==='leave'&&inviteRoom)location.hash='#home';
      }
    }finally{busy=false;if(target.isConnected)target.disabled=false}
  };
  const change=e=>{
    if(e.target.id==='ct-lobby-bots')session.command('bots',{count:Number(e.target.value)},session.view().rev);
  };
  root.addEventListener('change',change);
  root.addEventListener('click',click);
  return ()=>{alive=false;stopGameSounds(game);clearTimeout(unlock);session.dispose();root.removeEventListener('change',change);root.removeEventListener('click',click)};
}
