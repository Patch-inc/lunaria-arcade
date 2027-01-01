import {gameEntry} from './arcade-covers.mjs';
import {openGuide} from './guide-shell.mjs';
import {botPicker} from './bot-picker.mjs';
import {root,t,safe,locale,icon,button,openSheet,dialog,read,save} from './ui.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {cardText,winnerText} from './cards-i18n.mjs';
import {cardFace} from './card-faces.mjs';
import {prepareCardAudio,playCard,playPokerFoley} from './card-audio.mjs';
import {pokerAudioRouter} from './poker-audio-events.mjs';
import {stopGameSounds,playMaterial} from './game-audio.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';

const game='italianpoker';
const badges=[0,1,2,3,4,6,5,7,8];
const face=n=>({11:'J',12:'Q',13:'K'})[n]||n;
const action=(k,text,primary=false,disabled=false)=>'<button type="button" data-do="'+k+'" class="'+(primary?'primary':'secondary')+'" '+(disabled?'disabled':'')+'>'+(k==='solo'?icon('stars',21):k==='wifi'?icon('wifi',20):'')+safe(text)+'</button>';
const counter=(id,title,min,max,selected,offset=0)=>'<label class="table-count">'+safe(title)+'<select id="'+id+'">'+
  Array.from({length:max-min+1},(_,j)=>'<option value="'+(min+j)+'" '+(min+j===selected?'selected':'')+'>'+(min+j+offset)+'</option>').join('')+'</select></label>';

export function italianPokerScreen(){
  const fragments=location.hash.slice(1).split('/'),invite=fragments[1]==='join'?fragments[2]:null;
  const c=(k,p)=>cardText(locale,k,p);
  const title=safe(t(game)),num=n=>Number(n).toLocaleString(locale);
  const rankName=score=>score==null?'':c('rank'+badges[score]);
  const net=tableNetwork(c);
  const pokerSounds=pokerAudioRouter({playCard,playPokerFoley,playMaterial});
  let alive=true,busy=false,session,prior=null,signature='',bots=3;
  const selected=new Set();
  let nick=read('cards.nickname','');
  const player=(v,id)=>id===v.me?c('me'):v.seats.find(p=>p.id===id)?.name||c('bot');
  function avatar(v,id){
    const i=v.seats.find(p=>p.id===id)?.avatar||0;
    return '<span class="seat-avatar" aria-hidden="true" style="--avatar-x:'+i%4*100/3+'%;--avatar-y:'+Math.floor(i/4)*100/3+'%"></span>';
  }
  function rules(){
    // Four-handed examples. All suits and ranks use actual card IDs, including
    // the low seven for a four-player table and the exceptional low vs high run.
    const demo=notation=>'<span class="ip-demo" dir="ltr">'+notation.split(' ').map((card,i)=>
      cardFace('A23456789TJQK'.indexOf(card[0])+'cdhs'.indexOf(card[1])*13,i)).join('')+'</span>';
    const examples=['Th Jh Qh Kh Ah','Kd Ks Kc Kh 7c','Ah Jh Th 8h 7h','Qc Qd Qh 8s 8h',
      'Jc Th 9d 8h 7c','Js Jc Jh 9d 7s','Ac Ad 9c 9s 7d','Kh Kd Qh 9c 8c','As Qc Jh 9c 8h'];
    const order=badges.slice().reverse().map((n,i)=>'<li><b>'+(i+1)+' · '+safe(c('rank'+n))+'</b>'+demo(examples[i])+'</li>').join('');
    const paragraph=key=>'<p>'+safe(t(key))+'</p>';
    const section=(name,body)=>'<h3>'+safe(name)+'</h3>'+body;
    const opening=demo('Jc Jh 9s 8s Ad')+demo('7h 8h 9h Th Qs');
    openGuide('italianpoker',null,'<article class="ip-guide">'+
      paragraph('ipRules1')+'<div class="ip-chart" dir="ltr">'+
        [2,3,4,5,6].map(n=>'<span>'+icon('people',16)+n+'<b>'+(11-n)+'–A</b></span>').join('')+'</div>'+
      section(t('ipOpen'),paragraph('ipRules2')+'<div class="ip-pairs">'+opening+'</div>')+
      section(t('ipChange'),paragraph('ipSelect')+paragraph('ipRules3'))+
      section(c('showdown')+' · '+c('players')+' 4','<ol>'+order+'</ol>')+
      section(c('rank8'),'<div class="ip-exception" dir="ltr">'+demo('As 7s 8s 9s Ts')+'<b>&gt;</b>'+demo('Th Jh Qh Kh Ah')+'</div>'+paragraph('ipException'))+
      '<p>'+safe(c('stakes'))+'</p></article>');
    dialog.scrollTop=0;
  }
  function header(v){
    if(!v)return '';
    const home='<a class="card-icon brand" href="#home" aria-label="Lunaria Arcade · '+safe(t('home'))+'"><img width="44" height="44" alt="" src="./art/mark.svg"></a>';
    return '<header class="card-title">'+home+'<h1>'+title+'</h1><div>'+
      button(c('rules'),'info','data-do="rules"','card-icon')+
      (v?button(c(v.me===v.host&&v.mode==='host'?'close':'leave'),'close','data-do="leave"','card-icon'):'')+'</div></header>';
  }
  function entry(){
    const field='<label class="ip-nick">'+safe(c('name'))+'<input autocomplete="nickname" value="'+safe(nick)+'" id="ip-name" maxlength="24" placeholder="Luna"></label>';
    const choices=invite?field+action('join',c('join'),true):net.selected?
      field+'<p>'+safe(net.help)+'</p>'+(net.canHost?action('host',net.host,true):'')+
      action(net.action,net.join)+action('back',c('back')):
      counter('ip-count',c('players'),1,5,bots,1)+botPicker(game)+action('solo',c('solo'),true)+action('wifi',net.title);
    return gameEntry(game,choices,'data-do="rules"',{classes:'card-entry-controls'});
  }
  function lobby(v){
    const host=v.me===v.host,n=v.seats.filter(s=>s.bot).length;
    const people=v.seats.map(s=>'<li>'+avatar(v,s.id)+'<b>'+safe(s.name)+'</b><small>'+safe(s.id===v.me?c('me'):s.bot?c('bot'):s.online?'':c('gone'))+'</small></li>').join('');
    const link=host&&v.invite?'<label>'+safe(c('address'))+'<input dir="ltr" id="ip-url" readonly value="'+safe(v.invite)+'"></label>'+
      '<div class="ip-actions">'+action('copy',c('invite'))+((globalThis.LunariaInvites||navigator.share)?action('share',t('share')):'')+'</div>':nearbyLobby(v);
    const controls=host?counter('ip-bots',c('computerSeats'),0,6-v.seats.length+n,n)+
      action('start',c('start'),true,v.seats.length<2):'<p role="status">'+safe(c('wait'))+'…</p>';
    return '<div class="card-scroll card-entry"><section class="ct-lobby"><h2>'+safe(c('lobby'))+'</h2>'+link+
      '<ol class="ct-roster">'+people+'</ol>'+controls+'</section></div>';
  }
  function peer(v,p,i,place){
    const active=p.id===v.board.turn,paid=v.board.result?.wins[i]||0;
    const name=player(v,p.id);
    const status=p.out?'—':p.folded?c('folded'):paid?'+'+num(paid):p.cards.length?rankName(p.score):p.changed!=null?t('ipChange')+' '+p.changed:p.paid?'◉ '+num(p.paid):'';
    // The guest view only includes playable faces at showdown. Leave the seat
    // in the same position if the player folds or runs out of chips.
    const cards=p.out||p.folded?'':(p.cards.length?p.cards:Array(5).fill(null)).map(cardFace).join('');
    return '<li data-place="'+place+'" class="ip-peer'+(active?' live':'')+(p.folded||p.out?' inactive':'')+'">'+
      '<span>'+avatar(v,p.id)+'<bdi title="'+safe(name)+'">'+safe(name)+'</bdi>'+(i===v.board.dealer?dealer():'')+'</span>'+
      '<b>'+num(p.stack)+'</b><div class="ip-fan" dir="ltr">'+cards+'</div><small>'+safe(status)+'</small></li>';
  }
  function options(v){
    const b=v.board,a=b.actions;
    if(b.result)return v.me===v.host?action(b.matchDone?'rematch':'next',c(b.matchDone?'rematch':'next'),true):'';
    if(v.pendingMove||v.me!==b.turn)return '';
    if(a.draw)return action('move-draw',selected.size?t('ipChange')+' '+selected.size:t('ipPat'),true);
    const raiseText=!b.price?t(b.phase==='first'?'ipOpen':'ipBet'):c('raise');
    return (a.check?action('move-check',b.phase==='first'?t('ipWait'):t('ipKnock'),!a.raise||b.phase==='last'):'')+
      (a.call?action('move-call',c('call')+' '+num(a.call),true):'')+
      (a.raise?action('move-raise',raiseText+' '+num(a.raise),!a.call&&b.phase==='first'):'')+
      (a.fold?action('move-fold',c('fold')):'');
  }
  function status(v){
    const b=v.board;
    if(b.result){
      if(b.result.unopened)return t('ipCarry');
      const winners=b.players.flatMap((p,i)=>b.result.wins[i]?[player(v,p.id)+' +'+num(b.result.wins[i])]:[]);
      if(!b.matchDone)return winners.join(' · ');
      const champion=b.players.find(p=>p.stack>0).id;
      return winnerText(c,v,champion,player(v,champion),true);
    }
    if(v.pendingMove)return c('pending');
    if(v.me!==b.turn)return c('turn',{name:player(v,b.turn)});
    if(b.phase==='draw')return t('ipSelect');
    if(b.phase==='first'&&!b.price&&!b.actions.raise)return t('ipMinimum',{n:face(b.minimum)});
    return c('yourTurn');
  }
  // Scale the two chip stacks with the pot in multiples of the opening ante.
  function stacks(b){
    const count=Math.max(0,Math.min(12,Math.ceil(b.pot/Math.max(1,b.ante))));
    const stack=n=>Array.from({length:n},()=>'<i></i>').join('');
    return '<div class="ip-chips" aria-hidden="true"><div>'+stack(Math.ceil(count/2))+'</div><div>'+stack(Math.floor(count/2))+'</div></div>';
  }
  const dealer=()=>'<i class="ip-dealer" role="img" aria-label="'+safe(c('pokerDealer'))+'" title="'+safe(c('pokerDealer'))+'">D</i>';
  function board(v){
    const b=v.board,me=b.players[b.me];
    // Walk the actual playing order from the local seat, including on guests.
    const places=[[],['north'],['west-top','east-top'],['west','north','east'],
      ['west','west-top','east-top','east'],['west','west-top','north','east-top','east']][b.players.length-1];
    const peers=places.map((place,j)=>{
      const i=(b.me+j+1)%b.players.length;
      return peer(v,b.players[i],i,place);
    }).join('');
    const pick=b.actions.draw&&!v.pendingMove;
    const cards=me.cards.map((n,i)=>'<button type="button" class="ip-tile" data-card="'+n+'" aria-pressed="'+selected.has(n)+'" '+(pick?'':'disabled')+'>'+cardFace(n,i)+'</button>').join('');
    const stage=b.phase==='first'?t('ipOpen')+' · '+face(b.minimum)+face(b.minimum)+'+':b.phase==='draw'?t('ipChange'):b.phase==='last'?t('ipBet'):c('showdown');
    const mine=me.out?c('spectator'):me.folded?c('folded'):rankName(me.score);
    return '<div class="card-scroll"><div class="ip-surface"><div class="card-caption"><b>'+safe(c('hand',{n:b.number}))+'</b><span>'+safe(stage)+'</span></div>'+
      '<div class="ip-felt" data-peers="'+places.length+'"><ol class="ip-opponents">'+peers+'</ol>'+
      '<div class="ip-pot">'+stacks(b)+'<span class="pk-pot">'+safe(c('pot'))+' <b>'+num(b.pot)+'</b></span><small>'+safe(t('ipAnte'))+' '+num(b.ante)+'</small></div>'+
      '<div class="ip-player"><div class="ip-own"><div>'+(b.me===b.dealer?dealer():'')+safe(mine)+'</div><strong>'+safe(c('chips'))+' '+num(me.stack)+'</strong></div>'+
      '<div class="ip-hand" dir="ltr">'+cards+'</div></div></div></div></div>'+
      '<footer class="ip-bar"><strong role="status">'+safe(status(v))+'</strong><div class="ip-actions">'+options(v)+'</div></footer>';
  }
  function update(v,err=''){
    if(!alive)return;
    const key=JSON.stringify([v,err,net.selected,net.canHost]);
    if(key===signature)return;
    signature=key;
    const b=v?.board,fresh=b&&b.number!==prior?.number;
    if(!b?.actions.draw||fresh)selected.clear();
    const scroll=root.querySelector('.card-scroll')?.scrollTop||0;
    const error=nearbyError(err)??(err==='minSeats'?c('minSeats'):/expired|closed/.test(err)?c('expired'):/started|locked/.test(err)?c('started'):/full/.test(err)?t('duFull'):c('offline'));
    root.innerHTML='<section class="card-room ip-room salon">'+header(v)+(err&&error?'<p role="alert">'+safe(error)+'</p>':'')+
      (!v?entry():!b?lobby(v):board(v))+'</section>';
    if(!fresh&&v)root.querySelector('.card-scroll').scrollTop=scroll;
    let cardSound=null;
    if(b){
      const previousCards=prior?.players[prior.me]?.cards||[];
      const changed=[...root.querySelectorAll('[data-card]')].filter(el=>fresh||!previousCards.includes(+el.dataset.card));
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        changed.forEach((el,i)=>{const card=el.querySelector('.ct-card');card.classList.add('ct-dealt');card.style.setProperty('--delay',i*65+'ms')});
      }
      if(changed.length)cardSound=fresh?'shuffle':'deal';
      else if(prior?.phase==='draw'&&b.phase!=='draw')cardSound='slide';
    }
    pokerSounds(v,cardSound);
    prior=b;
  }
  session=openCards(game,invite,update);update(session.view());
  async function leave(){
    if(net.multiple)net.reset();
    await session.command('leave');
    if(invite)location.hash='#home';
  }
  async function click(e){
    const el=e.target.closest('button');
    if(!el||el.disabled||busy)return;
    const view=session.view(),k=el.dataset.do;
    if(el.hasAttribute('data-card')&&view?.board?.actions.draw){
      const n=Number(el.dataset.card);
      if(selected.has(n))selected.delete(n);else if(selected.size<4)selected.add(n);else return;
      el.setAttribute('aria-pressed',String(selected.has(n)));
      root.querySelector('.ip-actions').innerHTML=options(view);
      playCard('slide',game);return;
    }
    if(!k)return;
    if(k==='rules'){rules();return}
    if(k==='leave'){
      const panel=openSheet(c('confirmLeave'),'<div class="du-buttons">'+action('no',c('cancel'))+action('yes',c('yes'),true)+'</div>');
      panel.querySelector('[data-do=no]').onclick=()=>dialog.close();
      panel.querySelector('[data-do=yes]').onclick=()=>{dialog.close();leave()};
      return;
    }
    if(k==='paste'){pasteInvite();return}
    if(k==='copy'){
      const input=root.querySelector('#ip-url');
      try{await navigator.clipboard.writeText(input.value);el.textContent=c('copied')}
      catch{input.select();if(document.execCommand('copy'))el.textContent=c('copied')}
      return;
    }
    if(k==='share'){await shareInvite(view.invite).catch(()=>{});return}
    busy=true;el.disabled=true;
    try{
      nick=root.querySelector('#ip-name')?.value.trim().slice(0,24)??nick;
      if(k==='wifi'||k==='back'){
        if(k==='back')net.reset();else if(!await net.choose())return;
        update(view);return;
      }
      if(['solo','join','host'].includes(k)){
        prepareCardAudio(game);save('cards.nickname',nick);
        await session.start(k==='join'?'guest':k,nick||'Luna',k==='solo'?bots:0,net.options);
      }else if(k.startsWith('move-')){
        const move={type:k.slice(5)};
        if(move.type==='draw')move.cards=[...selected];
        await session.command('move',move,view.rev);
      }else await session.command(k,null,view?.rev);
    }finally{busy=false;if(el.isConnected)el.disabled=false}
  }
  function change(e){
    if(e.target.id==='ip-count')bots=Number(e.target.value);
    if(e.target.id==='ip-bots')session.command('bots',{count:+e.target.value},session.view().rev);
  }
  root.addEventListener('change',change);
  root.addEventListener('click',click);
  return ()=>{alive=false;session.dispose();stopGameSounds(game);root.removeEventListener('change',change);root.removeEventListener('click',click)};
}
