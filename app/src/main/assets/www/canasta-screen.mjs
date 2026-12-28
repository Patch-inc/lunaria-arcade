import {gameEntry} from './arcade-covers.mjs';
import {meldGuide} from './meld-guide.mjs';
import {botPicker} from './bot-picker.mjs';
import {meldPack,layoutSwitch,toggleMelds,verticalMelds,revealInRack,closedHand} from './card-table.mjs';
import {root,locale,safe,icon,button,t,openSheet,dialog,read,save} from './ui.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {cardText,sideResult} from './cards-i18n.mjs';
import {playCard,prepareCardAudio} from './card-audio.mjs';
import {stopGameSounds} from './game-audio.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {rank,suit,wild,plan,legal,bonus,canastaBot} from './canasta.mjs';

const c=(key,p)=>cardText(locale,key,p);
const suits=['♣','♦','♥','♠'], ranks=['✦','A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const cardName=x=>rank(x)?ranks[rank(x)]+suits[suit(x)]:t('brJoker');
const jester='<svg viewBox="0 0 42 36" width="32" height="27" aria-hidden="true"><g stroke="#61381c" stroke-width="1.2"><path fill="#224774" d="M7 25Q6 10 2 12Q8 5 16 15Q17 5 24 3L25 20L33 24Z"/><path fill="#ae2637" d="M9 25Q10 10 24 3Q19 11 23 14Q37 3 39 15Q35 13 32 25Z"/><path fill="#e2aa42" d="M8 24Q20 19 33 24L32 30Q20 25 9 30Z"/><g fill="#f3c050"><circle cx="3" cy="14" r="2.4"/><circle cx="25" cy="3" r="2.4"/><circle cx="39" cy="16" r="2.4"/></g></g></svg>';
const card=x=>{
  const n=rank(x),s=suit(x),mark=suits[s]||'★';
  return `<span dir="ltr" class="br-card${n===0?' br-joker':s===1||s===2?' br-red':''}" aria-label="${safe(cardName(x))}" role="img"><b>${ranks[n]}</b><i>${mark}</i><em>${n?mark:jester}</em></span>`;
};
const act=(key,text,cl='',attrs='')=>`<button type="button" class="br-btn ${cl}" data-ca="${key}" ${attrs}>${text}</button>`;
const mini=(key,label,name,cl='')=>button(label,name,`data-ca="${key}"`,'br-mini '+cl);
const disabled=value=>value?'disabled':'';
const errors={'room-closed':'wifiExpired','wrong-seat':'wifiExpired','already-started':'duFull','room-full':'duFull','wifi-unavailable':'nvWifiOff'};
const pointLabel=x=>x>0?'+'+x:String(x);
export function canastaScreen(){
  const parts=location.hash.slice(1).split('/'), invitation=parts[1]==='join'?parts[2]:null;
  let players=read('canasta.players')==='4'?4:2;
  let order=read('canasta.order','rank'), nickname=read('cards.nickname','');
  const net=tableNetwork(c);
  let session,view,signature='',alive=true,busy=false;
  let selected=[],revealed=null,error='',hint='',lastIncoming=[];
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
      <h1>${safe(t('canasta'))}</h1><span>${active?safe(c('hand',{n:active.number})):''}</span>
      ${active?mini('summary',c('points'),'scores','br-summary'):''}
      ${mini('help',c('rules'),'info','table-help')}
      ${view?mini('leave',host()?c('close'):c('leave'),'close','table-exit'):mini('prefs',t('settings'),'settings')}</header>`;
  }
  function rules(){
    meldGuide('canasta',view?.board?.players?.length??players);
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
      actions=`<p class="br-description">${safe(t(players===2?'caSolo':'caDuo'))}</p>
        <div class="br-switch" dir="ltr">${opt('two','1 vs 1',players===2)}${opt('four','2 vs 2',players===4)}</div>
        ${botPicker('canasta')}
        ${act('solo',icon('stars',21)+safe(c('solo')),'br-gold')}
        ${act('wifi',icon('wifi',20)+safe(net.title))}
        ${act('local',icon('people',20)+safe(t('brLocal')),'br-plain')}`;
    }
    return gameEntry('canasta',actions,'data-ca="help"',{classes:'br-actions'});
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
    return `<section class="br-lobby br-actions"><h2>${safe(c('lobby'))}</h2><p>${safe(t('canasta'))} · ${teams?'2 vs 2':'1 vs 1'}</p>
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
    const label=b.players.length===2?name(b.players[team]):t(ours?'brUs':'brThem');
    const groups=Object.entries(b.melds[team]).map(([k,cards])=>{
      const link=ours&&targets.includes(+k),points=bonus(cards);
      return `<button class="br-group ${cards.length>3?'long':''} ${link?'can-add':''}" data-meld="${k}" data-team="${team}" aria-label="${safe((link?t('brLink'):t('duCards'))+' '+cards.map(cardName).join(' '))}">
        ${meldPack(cards,card)}${points?`<span class="br-bonus">${safe(t(points===500?'caClean':'caMixed'))} +${points}</span>`:''}</button>`;
    }).join('');
    return `<section class="br-side ${ours?'our':''}"><div class="br-score"><b>${safe(label)}</b><strong>${b.totals[team]}</strong></div>
      <span class="br-pot" dir="ltr">${safe(t('canasta'))} ${b.canastas[team]}/${b.need} · <b>3♥</b> ×${b.reds[team]}</span>
      <div class="br-groups ${Object.keys(b.melds[team]).length>=4?'many':''}" data-stack="${team}">${groups?'<div class="br-spread">'+groups+'</div>':`<i aria-hidden="true">${ours?'♥':'♣'}</i>`}</div></section>`;
  }
  function drawArea(b,canDraw,take){
    const stock=`<span class="br-back" dir="ltr">✧</span><span>${safe(t('brDraw'))}<small>${b.stockCount?safe(t('clStock'))+' · '+b.stockCount:safe(t('brStockEnd'))}</small></span>`;
    const pile=`${b.top==null?'':card(b.top)}<span>${safe(t('brTake'))}<small>${safe(t(b.frozen?'caFrozen':'clWaste'))} · ${b.pileCount}</small></span>`;
    return `<div class="br-market">${act('draw',stock,canDraw&&!b.forced?'br-ready':'',disabled(!canDraw||b.forced))}
      ${act('take',pile,take?'br-ready':'',disabled(!take))}
      ${layoutSwitch('canasta','data-ca')}</div>`;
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
    const take=mine&&!play?plan(b):null;
    const meld=play&&n?plan(b,selected):null;
    const targets=play&&n?Object.keys(b.melds[b.team]).map(Number).filter(k=>meld?.groups.some(g=>g.rank===k)||
      selected.every(wild)&&plan(b,selected,k)):[];
    const discard=play&&n===1&&legal(b,{type:'discard',card:selected[0]});
    let message=mine?t(play?'brPlayHint':take?'brDrawHint':'brDraw'):c('turn',{name:name(b.turn)});
    if(mine&&b.forced)message=t('brTake');
    if(play&&n>1&&!meld)message=t('caInvalid');
    if(play&&targets.length)message=t('brAttachHint');
    if(play&&b.min&&!meld)message=t('caMin')+' '+b.min+' · '+message;
    if(view.pendingMove)message=c('pending');
    const attach=meld&&meld.groups.every(g=>b.melds[b.team][g.rank]);
    const combine=act('meld',t(attach?'brLink':'brPlay')+(n?' · '+n:''),'br-gold',disabled(!meld));
    return `<section class="br-live ${verticalMelds('canasta')?'br-vertical':''}">
      <div class="br-fieldside">${playerBar(b)}
        <div class="br-felt">${side(b,b.team,targets)}${side(b,1-b.team,[])}</div>
      </div>
      <div class="br-console">
        ${drawArea(b,mine&&!play,take)}
        <div class="br-guide">${mini('sort',t('brSort'),'shuffle')}<span role="status">${safe(hint||message)}</span>${play?mini('hint',t('brHint'),'stars'):'<span class="br-balance"></span>'}</div>
        ${hand(b,play)}
        <div class="br-commands">${mini('reset',c('cancel'),'close')}${combine}
          ${act('discard',t('brDiscard'),'br-light',disabled(!discard))}</div>
      </div>
    </section>`;
  }
  function summary(b){
    const teams=[b.team,1-b.team],res=b.result;
    const row=(label,cells,cl='')=>`<tr class="${cl}"><th>${safe(label)}</th>${teams.map(i=>`<td>${safe(cells[i])}</td>`).join('')}</tr>`;
    const names=b.players.length===2?b.players.map(name):[0,1].map(i=>t(i===b.team?'brUs':'brThem'));
    const marks=b.matchDone?b.totals:res?.points;
    const first=!marks||marks[0]===marks[1]?null:marks[0]>marks[1]?0:1;
    const winner=marks?sideResult(c,view,first,i=>name(b.players[i])):'';
    const details=res?[[t('duCards'),'cards',1],[t('canasta'),'bonus',1],[t('brFinish'),'close',1],[t('brCardLeft'),'hand',-1],['3♥ 3♦','reds',1]]
      .map(([label,key,sign])=>row(label,res.details.map(d=>pointLabel(sign*d[key])))).join('')+row(c('hand',{n:b.number}),res.points,'br-sub'):'';
    const reason=res?.reason==='stock'?t('brStockEnd'):res?.reason==='stall'?t('brStall'):'';
    return `<div class="br-results"><h2>${safe(winner||t('canasta'))}</h2>${reason?`<p>${safe(reason)}</p>`:''}
      <table>${row(t('canasta'),names)}${details}${row(t('brTotal'),b.totals,'br-sub')}</table></div>`;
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
    const scroll=[...root.querySelectorAll('[data-stack]')].map(e=>[e.dataset.stack,e.scrollTop]);
    const problem=nearbyError(error)??(error==='minSeats'?c('minSeats'):error?t(errors[error]||'wifiRetry'):'');
    root.innerHTML=`<div class="ca-room br-room salon">${header()}${problem?`<div role="alert" class="br-error">${safe(problem)}</div>`:''}${!view?setup():view.board?board(view.board):lobby()}</div>`;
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
    const target=last.type==='discard'?'[data-ca=take]':
      last.type==='extend'||last.type==='meld'?`[data-team="${side}"][data-meld="${last.ranks?.[0]}"]`:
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
      selected=[];hint='';lastIncoming=[];
      if(next?.mode==='local'&&(fresh||old?.me!==next.me||!b))revealed=null;
      if(b&&!fresh&&last){
        const from=last.type==='draw'?'[data-ca=draw]':last.type==='take'?'[data-ca=take]':
          last.player===old?.me?'.br-held[aria-pressed=true]':`[data-seat="${b.players.indexOf(last.player)}"]`;
        src=root.querySelector(from)?.getBoundingClientRect();
        lastIncoming=b.hand.filter(x=>!old?.board?.hand.includes(x));
      }
    }
    signature=key;view=next;error=problem;
    draw();
    if(update&&b){
      if(fresh&&old!==undefined)playCard('shuffle','canasta');
      else if(last&&!fresh){
        playCard(['draw','take'].includes(last.type)?'slide':'deal','canasta');
        animateMove(b,src);
      }
    }
  }
  function showMoves(cards,label){
    openSheet(label,`<div class="br-detail" dir="ltr">${cards.map(card).join('')}</div>`);
  }
  async function send(action){
    if(!view?.board||view.pendingMove||busy)return;
    if(!legal(view.board,action)){hint=t('caInvalid');draw();return;}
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
    const k=btn.dataset.ca,b=view?.board;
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
    if(k==='two'||k==='four'){players=k==='four'?4:2;save('canasta.players',players);draw();return;}
    if(['solo','local','host','join','start','next','rematch'].includes(k)||btn.hasAttribute('data-partner')){
      busy=true;
      try{
        prepareCardAudio('canasta');
        if(btn.hasAttribute('data-partner'))await session.command('partner',{id:btn.dataset.partner},view.rev);
        else if(['start','next','rematch'].includes(k))await session.command(k,null,view.rev);
        else {
          nickname=(root.querySelector('[data-nick]')?.value??nickname).trim().slice(0,24);
          if(nickname)save('cards.nickname',nickname);
          await session.start(k==='join'?'guest':k,nickname||'Luna',players-1,{...net.options,players});
        }
      }finally{busy=false;}
      return;
    }
    if(!b)return;
    if(k==='layout'){toggleMelds('canasta');draw();return;}
    if(k==='reveal'){revealed=view.me;lastIncoming=[];draw();return;}
    if(k==='summary'){openSheet(c('points'),summary(b));return;}
    hint='';lastIncoming=[];
    if(k==='draw')return send({type:k});
    if(k==='take'){
      const m=plan(b);
      if(!m)return;
      const panel=openSheet(t('brTake'),'<div class="br-rules"><p>'+safe(t('caPile'))+'</p></div>'+
        m.groups.map(g=>'<div class="br-detail" dir="ltr">'+g.cards.map(card).join('')+'</div>').join('')+
        '<div class="br-pair"><button class="secondary" data-no>'+safe(c('cancel'))+'</button><button class="primary" data-take>'+safe(c('yes'))+'</button></div>');
      panel.querySelector('[data-no]').onclick=()=>dialog.close();
      panel.querySelector('[data-take]').onclick=()=>{dialog.close();if(view?.board===b||view?.board?.top===b.top)send(m)};
      return;
    }
    if(k==='discard')return send({type:k,card:selected[0]});
    if(k==='meld')return send(plan(b,selected));
    if(btn.hasAttribute('data-meld')){
      const target=+btn.dataset.meld,team=+btn.dataset.team;
      if(team===b.team&&selected.length&&btn.classList.contains('can-add')){
        return send(plan(b,selected,selected.every(wild)?target:null));
      }
      const cards=b.melds[team][target];
      showMoves(cards,t('duCards')+' · '+cards.length);return;
    }
    if(k==='sort'){order=order==='suit'?'rank':'suit';save('canasta.order',order);}
    if(k==='reset')selected=[];
    if(k==='hint'){
      const best=canastaBot(b);
      selected=best.groups?.flatMap(g=>g.cards)??[best.card];
      hint=t('brHint')+' · '+(best.type==='discard'?t('brDiscard')+' '+cardName(best.card):t('brPlay'));
    }
    if(btn.hasAttribute('data-card')){
      const id=+btn.dataset.card;
      selected=selected.includes(id)?selected.filter(x=>x!==id):[...selected,id];
      playCard('slide','canasta');
    }
    draw();
  }
  session=openCards('canasta',invitation,changed);
  changed(session.view(),'');
  root.addEventListener('click',click);
  return ()=>{alive=false;root.removeEventListener('click',click);session.dispose();stopGameSounds('canasta');};
}

