import {gameEntry} from './arcade-covers.mjs';
import {meldGuide} from './meld-guide.mjs';
import {botPicker} from './bot-picker.mjs';
import {meldPack,layoutSwitch,toggleMelds,verticalMelds,revealInRack,discardTrail,preserveTrail,closedHand} from './card-table.mjs';
import {root,locale,safe,icon,button,t,openSheet,dialog,read,save} from './ui.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {cardText,sideResult} from './cards-i18n.mjs';
import {playCard,prepareCardAudio} from './card-audio.mjs';
import {stopGameSounds} from './game-audio.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {burracoBot} from './burraco-bot.mjs';
import {rank,suit,moveError} from './burraco.mjs';

const c=(key,p)=>cardText(locale,key,p);
const suits=['♣','♦','♥','♠'], ranks=['✦','A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const cardName=x=>rank(x)?ranks[rank(x)]+suits[suit(x)]:t('brJoker');
const jester='<svg viewBox="0 0 42 36" width="32" height="27" aria-hidden="true"><g stroke="#61381c" stroke-width="1.2"><path fill="#224774" d="M7 25Q6 10 2 12Q8 5 16 15Q17 5 24 3L25 20L33 24Z"/><path fill="#ae2637" d="M9 25Q10 10 24 3Q19 11 23 14Q37 3 39 15Q35 13 32 25Z"/><path fill="#e2aa42" d="M8 24Q20 19 33 24L32 30Q20 25 9 30Z"/><g fill="#f3c050"><circle cx="3" cy="14" r="2.4"/><circle cx="25" cy="3" r="2.4"/><circle cx="39" cy="16" r="2.4"/></g></g></svg>';
const card=x=>{
  const n=rank(x),s=suit(x),mark=suits[s]||'★';
  return `<span dir="ltr" class="br-card${n===0?' br-joker':s===1||s===2?' br-red':''}" aria-label="${safe(cardName(x))}" role="img"><b>${ranks[n]}</b><i>${mark}</i><em>${n?mark:jester}</em></span>`;
};
const act=(key,text,cl='',attrs='')=>`<button type="button" class="br-btn ${cl}" data-br="${key}" ${attrs}>${text}</button>`;
const mini=(key,label,name,cl='')=>button(label,name,`data-br="${key}"`,'br-mini '+cl);
const nameOf=v=>t(v==='international'?'brIntl':'brClassic');
const disabled=value=>value?'disabled':'';
const bonusName=m=>t(({200:'brClean',150:'brHalf',100:'brDirty'})[m.bonus]||'burraco');
const alerts={blocked:'brBlocked',onlyA3:'brOnlyA3',keepDiscard:'brKeep',wildEnd:'brWildEnd',needClean:'brNeedClean',needBurraco:'brNeedBurraco',needPlay:'brNeedPlay',duplicateSet:'brAttachHint',invalidMeld:'brInvalid'};
const errors={'room-closed':'wifiExpired','wrong-seat':'wifiExpired','already-started':'duFull','room-full':'duFull','wifi-unavailable':'nvWifiOff'};
const pointLabel=x=>x>0?'+'+x:String(x);
export function burracoScreen(){
  const parts=location.hash.slice(1).split('/'), invitation=parts[1]==='join'?parts[2]:null;
  let variant=read('burraco.variant')==='international'?'international':'classic';
  let players=read('burraco.players')==='4'?4:2;
  let order=read('burraco.order','suit'), nickname=read('cards.nickname','');
  const net=tableNetwork(c);
  let session,view,signature='',alive=true,busy=false;
  let recommendation=null,selected=[],revealed=null,error='',hint='',lastIncoming=[];
  const name=id=>{
    const seat=view.seats.find(p=>p.id===id);
    if(view.mode==='local')return t('player',{n:view.seats.indexOf(seat)+1});
    return id===view.me?c('me'):seat?.name||'–';
  };
  const host=()=>view?.mode==='host'&&view.me===view.host;
  function header(){
    if(!view)return '';
    const active=view?.board;
    return `<header class="br-bar"><a class="brand" href="#home" aria-label="Lunaria Arcade · ${safe(t('home'))}"><img src="./art/mark.svg" width="44" height="44" alt="" draggable="false"></a>
      <h1>${safe(t('burraco'))}</h1><span>${active?safe(c('hand',{n:active.number}))+(active.variant==='international'?' / 3':''):''}</span>
      ${active?mini('summary',c('points'),'scores','br-summary'):''}
      ${mini('help',c('rules'),'info','table-help')}
      ${view?mini('leave',host()?c('close'):c('leave'),'close','table-exit'):mini('prefs',t('settings'),'settings')}</header>`;
  }
  function rules(){
    meldGuide('burraco',view?.board?.variant??variant);
  }
  function setup(){
    let actions;
    if(net.selected||invitation){
      const input=`<label class="br-field">${safe(c('name'))}<input data-nick maxlength="24" autocomplete="off" placeholder="Luna" value="${safe(nickname)}"></label>`;
      actions=invitation?input+act('join',c('join'),'br-gold'):
        (net.canHost?input:'')+`<p>${safe(net.help)}</p>`+
        (net.canHost?act('host',safe(net.host)+' · '+players/2+'v'+players/2,'br-gold'):'')+act(net.action,safe(net.join))+act('back',c('back'),'br-plain');
    }else{
      const opt=(key,label,current)=>act(key,safe(label),'',`aria-pressed="${current}"`);
      actions=`<div class="br-switch">${opt('classic',t('brClassic'),variant==='classic')}${opt('international',t('brIntl'),variant==='international')}</div>
        <p class="br-description">${safe(t(variant==='classic'?'brClassicNote':'brIntlNote'))}</p>
        <div class="br-switch" dir="ltr">${opt('two','1 vs 1',players===2)}${opt('four','2 vs 2',players===4)}</div>
        ${botPicker('burraco')}
        ${act('solo',icon('stars',21)+safe(c('solo')),'br-gold')}
        ${act('wifi',icon('wifi',20)+safe(net.title))}
        ${act('local',icon('people',20)+safe(t('brLocal')),'br-plain')}`;
    }
    return gameEntry('burraco',actions,'data-br="help"',{classes:'br-actions'});
  }
  function lobby(){
    if(!view.seats.length)return `<p role="status">${safe(c('pending'))}</p>`;
    const teams=view.seats.length===4;
    const choose=teams&&host();
    const self=view.seats.findIndex(p=>p.id===view.me);
    const rows=view.seats.map((p,i)=>{
      const label=`<span>${safe(p.name)}${p.bot?' · '+safe(c('bot')):p.online?'':' · '+safe(c('gone'))}</span>`;
      const partner=i!==self && i%2===self%2;
      const badge=`<small>${safe(i===self?c('me'):partner?t('brPartner'):c('opponents'))}</small>`;
      return `<button type="button" class="br-seat-option" data-partner="${safe(p.id)}" aria-pressed="${partner}" ${disabled(!choose||!i)}>${label}${badge}</button>`;
    }).join('');
    let invitationBox='';
    if(host()){
      const ready=view.seats.slice(1).some(p=>!p.bot&&p.online);
      const share=(navigator.share||globalThis.LunariaInvites?.share)?act('share',t('share')):'';
      invitationBox=(view.invite?`<input aria-label="${safe(c('address'))}" data-inv dir="ltr" readonly value="${safe(view.invite)}"><div class="br-pair">${act('copy',c('invite'))}${share}</div>`:'')+
        act('start',ready?c('start'):c('minSeats'),'br-gold',disabled(!ready));
    }
    return `<section class="br-lobby br-actions"><h2>${safe(c('lobby'))}</h2><p>${safe(nameOf(view.variant))} · ${teams?'2 vs 2':'1 vs 1'}</p>
      ${choose?`<p>${safe(t('brBotFill'))}</p>`:''}<div class="br-lobby-list">${rows}</div>
      ${nearbyLobby(view)}${invitationBox||`<p>${safe(c('wait'))}…</p>`}</section>`;
  }
  function playerBar(b){
    const peers=Array.from({length:b.players.length-1},(_,step)=>{
      const i=(b.you+1+step)%b.players.length;
      return {id:b.players[i],i};
    });
    return `<div class="br-seats">${peers.map(({id,i})=>{
      const seat=view.seats.find(p=>p.id===id);
      const team=(i%2===b.team);
      const short=view.mode==='local'?'#'+(i+1):name(id);
      return `<div aria-label="${safe(name(id))}" data-seat="${i}" class="br-seat ${id===b.turn?'current':''} ${team?'ally':''}">
        <i class="seat-avatar" aria-hidden="true" style="--avatar-x:${(seat.avatar||0)%4*100/3}%;--avatar-y:${Math.floor((seat.avatar||0)/4)*100/3}%"></i>
        <span>${team?'✦ ':''}${safe(short)}</span>${closedHand(b.counts[i])}
        <small>${safe(seat.left?c('bot'):!seat.online?c('gone'):team?t('brPartner'):c('opponents'))}</small></div>`;
    }).join('')}</div>`;
  }
  function side(b,team,targets){
    const ours=team===b.team;
    const label=b.players.length===2?(view.mode==='local'?'#'+(team+1):name(b.players[team])):t(ours?'brUs':'brThem');
    const groups=b.melds[team].map((m,i)=>{
      const link=ours&&targets.includes(i);
      return `<button class="br-group ${m.cards.length>3?'long':''} ${link?'can-add':''} ${link&&recommendation?.type==='extend'&&recommendation.target===i?'preferred':''}" data-meld="${i}" data-team="${team}" aria-label="${safe((link?t('brLink'):t('duCards'))+' '+m.cards.map(cardName).join(' '))}">
        ${meldPack(m.cards,card)}${m.bonus?`<span class="br-bonus">${safe(bonusName(m))} +${m.bonus}</span>`:''}</button>`;
    }).join('');
    return `<section class="br-side ${ours?'our':''}"><div class="br-score"><b>${safe(label)}</b><strong>${b.totals[team]}</strong></div>
      <span class="br-pot ${b.pots[team]?'got':''}">${b.pots[team]?'✓':'◇'} ${safe(t('brPot'))}</span>
      <div class="br-groups ${Object.keys(b.melds[team]).length>=4?'many':''}" data-stack="${team}">${groups?'<div class="br-spread">'+groups+'</div>':`<i aria-hidden="true">${ours?'♠':'♣'}</i>`}</div></section>`;
  }
  function drawArea(b,canDraw){
    const blocked=canDraw&&moveError(b,{type:'take'});
    const stock=`<span class="br-back" dir="ltr">✧</span><span>${safe(t('brDraw'))}<small>${safe(t('clStock'))} · ${b.stockCount}</small></span>`;
    const pile=icon('download',18)+safe(t('brTake'));
    return `<div class="br-market">${act('draw',stock,canDraw?'br-ready':'',disabled(!canDraw))}
      ${act('take',pile,canDraw&&!blocked?'br-ready':'',disabled(!canDraw||!b.pile.length))}
      ${layoutSwitch('burraco','data-br')}</div>`;
  }
  function sorted(cards){
    const value=x=>rank(x)===0?999:order==='suit'?suit(x)*13+rank(x):rank(x)*4+suit(x);
    return cards.slice().sort((x,y)=>value(x)-value(y)||x-y);
  }
  function hand(b,canPlay){
    const list=sorted(b.hand);
    const rows=Math.ceil(list.length/13),perRow=Math.ceil(list.length/rows);
    let html='';
    for(let i=0;i<list.length;i+=perRow){
      const items=list.slice(i,i+perRow);
      html+=`<div class="br-hand-row" dir="ltr">${items.map(x=>`<button type="button" class="br-held ${lastIncoming.includes(x)?'fresh':''}" data-card="${x}" aria-label="${cardName(x)}" aria-pressed="${selected.includes(x)}" ${disabled(!canPlay)}>${card(x)}</button>`).join('')}</div>`;
    }
    return `<div class="br-hand ${rows>1?'several':''}" data-stack="hand" aria-label="${safe(c('yours'))}">${html}</div>`;
  }
  function table(b){
    const mine=b.turn===view.me&&!view.pendingMove;
    const play=mine&&b.phase==='play',n=selected.length;
    const targets=[];
    if(play&&n)b.melds[b.team].forEach((_,i)=>{
      if(!moveError(b,{type:'extend',target:i,cards:selected}))targets.push(i);
    });
    const meldErr=n>=3?moveError(b,{type:'meld',cards:selected}):'invalidMeld';
    const discardErr=n===1?moveError(b,{type:'discard',card:selected[0]}):null;
    let message=mine?t(play?(b.required?'brNeedPlay':'brPlayHint'):'brDrawHint'):c('turn',{name:name(b.turn)});
    if(targets.length)message=t('brAttachHint');
    else if(play&&n>=3&&meldErr)message=t(alerts[meldErr]||'brInvalid');
    else if(discardErr)message=t(alerts[discardErr]||'brInvalid');
    else if(play&&n)message=selected.map(cardName).join('  ·  ');
    if(b.last?.pot&&!mine)message=name(b.last.player)+' · '+t('brPot')+' ✓';
    if(view.pendingMove)message=c('pending');
    const recommended=recommendation?.type==='extend'&&targets.includes(recommendation.target);
    if(recommendation){
      const what={extend:'brLink',meld:'brPlay',discard:'brDiscard',take:'brTake',draw:'brDraw'}[recommendation.type];
      hint=t('brHint')+' · '+t(what)+(recommendation.type==='discard'?' '+cardName(recommendation.card):'');
    }
    const attach=recommended||(targets.length===1&&meldErr);
    const combine=attach?act('attach',t('brLink'),'br-gold',`data-target="${recommended?recommendation.target:targets[0]}"`):act('meld',t('brPlay')+(n?' · '+n:''),'br-gold',disabled(!play||meldErr));
    return `<section class="br-live ${verticalMelds('burraco')?'br-vertical':''}">
      <div class="br-fieldside">${playerBar(b)}
        <div class="br-felt">${side(b,b.team,targets)}${side(b,1-b.team,targets)}</div>
      </div>
      <div class="br-console">
        ${discardTrail(b.pile,rank,suit)}
        ${drawArea(b,mine&&!play)}
        <div class="br-guide">${mini('sort',t('brSort'),'shuffle')}<span role="status">${safe(hint||message)}</span>${mine?mini('hint',t('brHint'),'stars'):'<span class="br-balance"></span>'}</div>
        ${hand(b,play)}
        <div class="br-commands">${mini('reset',c('cancel'),'close')}${combine}
          ${act('discard',t('brDiscard'),'br-light',disabled(!play||n!==1||discardErr))}</div>
      </div>
    </section>`;
  }
  function summary(b){
    const teams=[b.team,1-b.team],res=b.result;
    const row=(label,cells,cl='')=>`<tr class="${cl}"><th>${safe(label)}</th>${teams.map(i=>`<td>${safe(cells[i])}</td>`).join('')}</tr>`;
    const names=b.players.length===2?b.players.map(name):[0,1].map(i=>t(i===b.team?'brUs':'brThem'));
    const marks=res?.vp||(b.matchDone?b.totals:res?.points);
    const first=!marks||marks[0]===marks[1]?null:marks[0]>marks[1]?0:1;
    const winner=marks?sideResult(c,view,first,i=>name(b.players[i])):'';
    const details=res?[[t('duCards'),'cards',1],[t('burraco'),'bonus',1],[t('brFinish'),'close',1],[t('brCardLeft'),'hand',-1],[t('brPot'),'pot',-1]]
      .map(([label,key,sign])=>row(label,res.details.map(d=>pointLabel(sign*d[key])))).join('')+row(c('hand',{n:b.number}),res.points,'br-sub'):'';
    const reason=res?.reason==='stock'?t('brStockEnd'):res?.reason==='stall'?t('brStall'):'';
    return `<div class="br-results"><h2>${safe(winner||nameOf(b.variant))}</h2>${reason?`<p>${safe(reason)}</p>`:''}
      <table>${row(nameOf(b.variant),names)}${details}${row(t('brTotal'),b.totals,'br-sub')}${res?.vp?row('VP',res.vp,'br-sub'):''}</table></div>`;
  }
  function board(b){
    if(b.result){
      const next=b.matchDone?'rematch':'next';
      return `<section class="br-actions br-end">${summary(b)}${view.me===view.host?act(next,c(next),'br-gold'):safe(c('wait'))+'…'}</section>`;
    }
    if(view.mode==='local'&&revealed!==view.me){
      return `<div class="br-pass br-actions">${icon('people',49)}<h2>${safe(t('nvPass',{name:name(view.me)}))}</h2>${act('reveal',t('brReveal'),'br-gold')}</div>`;
    }
    return table(b);
  }
  function draw(){
    if(!alive)return;
    const restore=preserveTrail(root);
    const scroll=[...root.querySelectorAll('[data-stack]')].map(e=>[e.dataset.stack,e.scrollTop]);
    const problem=nearbyError(error)??(error==='minSeats'?c('minSeats'):error?t(errors[error]||'wifiRetry'):'');
    root.innerHTML=`<div class="br-room salon">${header()}${problem?`<div role="alert" class="br-error">${safe(problem)}</div>`:''}${!view?setup():view.board?board(view.board):lobby()}</div>`;
    restore();
    if(recommendation){
      const k=({extend:'attach',discard:'discard',draw:'draw',take:'take',meld:'meld'})[recommendation.type];
      root.querySelector('[data-br="'+k+'"]')?.classList.add('suggested');
    }
    for(const [key,y] of scroll){
      const node=root.querySelector(`[data-stack="${key}"]`);
      if(node)node.scrollTop=y;
    }
    if(lastIncoming.length)revealInRack(root.querySelector('.br-held.fresh'),'.br-hand');
    if(hint&&selected.length)revealInRack(root.querySelector('.br-held[aria-pressed=true]'),'.br-hand');
    revealInRack(root.querySelector('.br-group.preferred')||root.querySelector('.br-group.can-add'),'.br-groups');
  }
  function animateMove(b,src){
    const last=b.last;
    if(!last||!src||!root.querySelector('.br-live'))return;
    const side=b.players.indexOf(last.player)%2;
    const target=last.type==='discard'?'.dt-card:last-child':
      last.type==='extend'||last.type==='meld'?`[data-team="${side}"][data-meld="${last.target}"]`:
      last.player===view.me?'.br-held.fresh':`[data-seat="${b.players.indexOf(last.player)}"]`;
    const el=root.querySelector(target);
    if(!el)return;
    if(el.matches('[data-team]'))el.scrollIntoView({block:'nearest'});
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||!el.animate)return;
    const to=el.getBoundingClientRect();
    const ghost=document.createElement('div');
    ghost.className='br-flight';
    const x=last.type==='take'?last.cards?.at(-1):last.card??last.cards?.[0];
    ghost.innerHTML=x==null?'<span class="br-back">✧</span>':card(x);
    root.querySelector('.br-room').append(ghost);
    const move=(r,angle)=>`translate3d(${r.x+r.width/2-21}px,${r.y+r.height/2-29}px,0) rotate(${angle}deg)`;
    const anim=ghost.animate([{transform:move(src,-7),opacity:.86},{opacity:1,offset:.7},{transform:move(to,4),opacity:0}],{duration:340,easing:'cubic-bezier(.25,.72,.3,1)'});
    anim.finished.then(()=>ghost.remove(),()=>ghost.remove());
  }
  function changed(next,problem){
    if(!alive)return;
    const key=JSON.stringify([next,problem]);
    if(key===signature)return;
    const old=view, b=next?.board, last=b?.last;
    const update=old?.rev!==next?.rev||old?.me!==next?.me;
    const fresh=b && old?.board?.number!==b.number;
    let src=null;
    if(update||!next){
      recommendation=null;selected=[];hint='';lastIncoming=[];
      if(next?.mode==='local'&&(fresh||old?.me!==next.me||!b))revealed=null;
      if(b&&!fresh&&last){
        const from=last.type==='draw'?'[data-br=draw]':last.type==='take'?'.dt-card:last-child':
          last.player===old?.me?'.br-held[aria-pressed=true]':`[data-seat="${b.players.indexOf(last.player)}"]`;
        src=root.querySelector(from)?.getBoundingClientRect();
        lastIncoming=b.hand.filter(x=>!old?.board?.hand.includes(x));
      }
    }
    signature=key;view=next;error=problem;
    draw();
    if(update&&b){
      if(fresh&&old!==undefined)playCard('shuffle','burraco');
      else if(last&&!fresh){
        playCard(last.pot?'shuffle':['draw','take'].includes(last.type)?'slide':'deal','burraco');
        animateMove(b,src);
      }
    }
  }
  function showMoves(cards,label){
    openSheet(label,`<div class="br-detail" dir="ltr">${cards.map(card).join('')}</div>`);
  }
  async function send(action){
    if(!view?.board||view.pendingMove||busy)return;
    const problem=moveError(view.board,action);
    if(problem){hint=t(alerts[problem]||'brInvalid');draw();return;}
    busy=true;
    try{await session.command('move',action,view.rev);}finally{busy=false;}
  }
  function confirmLeave(){
    const warn=view.mode==='guest'?`<p>${safe(t('brReplace'))}</p>`:'';
    const panel=openSheet(c('confirmLeave'),warn+`<div class="br-pair"><button class="secondary" data-no>${c('cancel')}</button><button class="primary" data-du="yes">${c('yes')}</button></div>`);
    panel.querySelector('[data-no]').onclick=()=>dialog.close();
    panel.querySelector('[data-du=yes]').onclick=async()=>{
      dialog.close();net.reset();revealed=null;
      await session.command('leave');
      if(invitation)location.hash='#home';
    };
  }
  async function click(e){
    const btn=e.target.closest('button');
    if(!btn||btn.disabled||busy)return;
    const k=btn.dataset.br,b=view?.board;
    if(k==='prefs'){document.querySelector('#settings').click();return;}
    if(k==='help'){rules();return;}
    if(k==='leave'){confirmLeave();return;}
    if(k==='paste'){pasteInvite();return;}
    if(k==='share'){await shareInvite(view.invite).catch(()=>{});return;}
    if(k==='copy'){
      const input=root.querySelector('[data-inv]');
      try{await navigator.clipboard.writeText(input.value);btn.textContent=c('copied');}
      catch{input.select();if(document.execCommand('copy'))btn.textContent=c('copied');}
      return;
    }
    if(k==='wifi'){if(await net.choose())draw();return;}
    if(k==='back'){net.reset();error='';signature=null;draw();return;}
    if(k==='classic'||k==='international'){variant=k;save('burraco.variant',k);draw();return;}
    if(k==='two'||k==='four'){players=k==='four'?4:2;save('burraco.players',players);draw();return;}
    if(['solo','local','host','join','start','next','rematch'].includes(k)||btn.hasAttribute('data-partner')){
      busy=true;
      try{
        prepareCardAudio('burraco');
        if(btn.hasAttribute('data-partner'))await session.command('partner',{id:btn.dataset.partner},view.rev);
        else if(['start','next','rematch'].includes(k))await session.command(k,null,view.rev);
        else {
          nickname=(root.querySelector('[data-nick]')?.value??nickname).trim().slice(0,24);
          if(nickname)save('cards.nickname',nickname);
          await session.start(k==='join'?'guest':k,nickname||'Luna',players-1,{...net.options,players,variant});
        }
      }finally{busy=false;}
      return;
    }
    if(!b)return;
    if(k==='layout'){toggleMelds('burraco');draw();return;}
    if(k==='reveal'){revealed=view.me;lastIncoming=[];draw();return;}
    if(k==='summary'){openSheet(c('points'),summary(b));return;}
    hint='';lastIncoming=[];if(!['sort','layout'].includes(k))recommendation=null;
    if(k==='draw'||k==='take')return send({type:k});
    if(k==='discard')return send({type:k,card:selected[0]});
    if(k==='meld')return send({type:k,cards:selected});
    if(k==='attach')return send({type:'extend',cards:selected,target:+btn.dataset.target});
    if(btn.hasAttribute('data-meld')){
      const target=+btn.dataset.meld,team=+btn.dataset.team;
      if(team===b.team&&selected.length)return send({type:'extend',cards:selected,target});
      const m=b.melds[team][target];
      showMoves(m.cards,m.bonus?bonusName(m)+' +'+m.bonus:t('duTable'));return;
    }
    if(k==='sort'){order=order==='suit'?'rank':'suit';save('burraco.order',order);}
    if(k==='reset')selected=[];
    if(k==='hint'){
      const best=burracoBot(b);
      recommendation=best;
      selected=best?.type==='discard'?[best.card]:best?.cards||[];
      if(!best)hint=t('brNoPlay');
    }
    if(btn.hasAttribute('data-card')){
      const id=+btn.dataset.card;
      selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];
      playCard('slide','burraco');
    }
    draw();
  }
  session=openCards('burraco',invitation,changed);
  changed(session.view(),'');
  root.addEventListener('click',click);
  return ()=>{alive=false;root.removeEventListener('click',click);session.dispose();stopGameSounds('burraco');};
}
