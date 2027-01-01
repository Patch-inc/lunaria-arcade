import {root,t,safe,locale,icon,button,openSheet,dialog,read,save} from './ui.mjs';
import {gameEntry} from './arcade-covers.mjs';
import {openGuide} from './guide-shell.mjs';
import {botPicker} from './bot-picker.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {cardText} from './cards-i18n.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {stopGameSounds,playMahjong} from './game-audio.mjs';
import {tileFace} from './mahjong-art.mjs';
import {mahjongText} from './mahjong-text.mjs';
import {mahjongWaits} from './mahjong-core.mjs';
import {mountSolo} from './mahjong-solo.mjs';

const game='mahjong',text=k=>(mahjongText[locale]||mahjongText.en)[k];
const c=(k,p)=>cardText(locale,k,p);
const tileName=n=>{
  if(n==null)return '';
  const labels=text('tiles').split('|');
  return n<27?labels[Math.floor(n/9)]+' '+(n%9+1):n<34?labels[n-24]:labels[n<38?10:11]+' '+((n-34)%4+1);
};
const tile=(n,small=false)=>'<span class="mj-piece'+(n==null?' mj-back':'')+'" title="'+safe(tileName(n))+'" role="img" aria-label="'+safe(tileName(n))+'">'+(n===null?'':tileFace(n,small))+'</span>';
const row=(ns,small=false)=>'<span class="mj-set" dir="ltr">'+ns.map(n=>tile(n,small)).join('')+'</span>';
const groups=(gs,small=false)=>'<div class="mj-groups" dir="ltr">'+gs.map(g=>row(g,small)).join('')+'</div>';
const cap=s=>'<p>'+safe(s)+'</p>';
const act=(k,label,glyph='',main=false,disabled=false)=>'<button type="button" class="mj-btn '+(main?'primary':'secondary')+'" data-mj="'+k+'" '+(disabled?'disabled':'')+'>'+(glyph?icon(glyph,20):'')+safe(label)+'</button>';
const help=()=>act('rules',t('rules'),'info');

function howTo(mode){
  const target=mode==='solo'?'solo':'four';
  const panel=openGuide(game,null,'<article class="mj-guide"><nav>'+['four','solo'].map(x=>'<button data-lesson="'+x+'">'+safe(text(x))+'</button>').join('')+'</nav><div class="mj-lesson"></div></article>');
  const part=(title,body,sample='')=>'<section><h3>'+safe(title)+'</h3>'+sample+cap(body)+'</section>';
  const chart=(title,items,k)=>part(title,text(k),groups(items));
  const demo=[[1,2,3],[11,11,11],[21,22,23],[31,31,31],[27,27]];
  function legend(solo){
    const labels=text('tiles').split('|');
    const sets=[[0,1,2],[9,10,11],[18,19,20],[27],[28],[29],[30],[31],[32],[33]];
    if(solo)sets.push([34,35],[38,39]);
    return '<details class="mj-legend"><summary>'+safe(text('legend'))+'</summary><div>'+
      sets.map((tiles,i)=>'<div>'+row(tiles)+'<span>'+safe(labels[i])+'</span></div>').join('')+'</div></details>';
  }
  function show(which){
    panel.querySelectorAll('[data-lesson]').forEach(n=>n.setAttribute('aria-pressed',String(n.dataset.lesson===which)));
    const quiz='<section class="mj-q"><h3>'+safe(text('practice'))+'</h3><div class="mj-groups" dir="ltr">'+tile(21)+'<b>?</b>'+tile(23)+'</div><div class="mj-answers" dir="ltr">'+
      [4,22,24].map(n=>'<button type="button" data-answer="'+n+'" aria-label="'+safe(tileName(n))+'">'+tile(n)+'</button>').join('')+'</div><p role="status"></p></section>';
    panel.querySelector('.mj-lesson').innerHTML=which==='solo'?
      chart(text('pair'),[[19,19],[15,15]],'goal')+legend(true)+
      part(text('freeTiles'),text('edges'),'<div class="mj-edges" dir="ltr"><i>←</i>'+tile(31)+tile(2)+tile(31)+'<i>→</i></div>')+
      chart(text('bonus'),[[34,36],[38,41]],'flowers')+
      part(text('noPairs'),text('stuck')):
      chart(text('standard'),demo,'sets')+legend(false)+
      part(text('four'),text('turns'))+
      chart('Chow',[[2,3,4]],'chow')+quiz+
      chart('Pung',[[28,28,28]],'pung')+chart('Kong',[[9,9,9,9]],'kong')+
      part(text('discards'),text('priority'))+
      chart(text('seven')+' · '+text('orphans'),[[0,0],[4,4],[12,12],[18,18],[22,22],[27,27],[32,32]],'extra')+
      groups([[0,8],[9,17],[18,26],[27,28,29,30],[31,32,33,33]])+
      part(text('table')+' · Lunaria',text('format'));
    dialog.scrollTop=0;
  }
  show(target);
  panel.querySelector('.mj-guide').onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.lesson)show(b.dataset.lesson);
    if(b.hasAttribute('data-answer')){
      const ok=b.dataset.answer==='22';
      b.dataset.correct=String(ok);
      const q=panel.querySelector('.mj-q');
      q.querySelector('p').textContent=text(ok?'yes':'no');
      if(ok){
        q.querySelector('.mj-groups').innerHTML=row([21,22,23]);
        q.querySelectorAll('button').forEach(answer=>answer.disabled=true);
      }
      playMahjong(ok?'place':'reject');
    }
  };
}
export function mahjongScreen(){
  const hash=location.hash.slice(1).split('/'),invite=hash[1]==='join'?hash[2]:null;
  const net=tableNetwork(c);
  let page=invite?'net':'entry',nick=read('cards.nickname',''),session,soloCleanup,prior,signature,choice=-1,alive=true,busy=false;
  const who=(v,id)=>id===v.me?c('me'):v.seats.find(s=>s.id===id)?.name||c('bot');
  function entry(){
    const field='<label class="mj-name">'+safe(c('name'))+'<input autocomplete="nickname" value="'+safe(nick)+'" id="mj-name" maxlength="24" placeholder="Luna"></label>';
    const controls=invite?field+act('join',c('join'),'wifi',true):
      net.selected?field+cap(net.help)+(net.canHost?act('host',net.host,'wifi',true):'')+act(net.action,net.join,'people')+act('back',c('back'),'back'):
      page==='four'?botPicker(game)+act('bots',c('solo'),'stars',true)+act('wifi',net.title,'wifi')+act('back',c('back'),'back'):
      [['solo',[9,9]],['four',[18,19,20]]].map(([key,types])=>
        '<button type="button" data-mj="'+key+'" class="mj-choice secondary">'+row(types)+'<span>'+safe(text(key))+'</span>'+icon('next',20)+'</button>').join('');
    return gameEntry(game,controls,'data-mj="rules"',{classes:'mj-choices'});
  }
  function head(v){
    return '<header class="mj-head"><h1>'+safe(t(game))+'</h1>'+help()+(v?button(c(v.me===v.host&&v.mode==='host'?'close':'leave'),'close','data-mj="leave"','mj-exit'):'')+'</header>';
  }
  function lobby(v){
    const host=v.me===v.host;
    const link=host&&v.invite?'<label class="mj-name">'+safe(c('address'))+'<input dir="ltr" id="mj-url" readonly value="'+safe(v.invite)+'"></label><div class="mj-buttons">'+act('copy',c('invite'))+((globalThis.LunariaInvites||navigator.share)?act('share',t('share')):'')+'</div>':nearbyLobby(v);
    return '<section class="mj-lobby"><h2>'+safe(c('lobby'))+'</h2>'+link+
      v.seats.map(s=>'<div class="mj-human">'+icon(s.bot?'stars':'people',21)+'<b>'+safe(s.name)+'</b><small>'+safe(s.id===v.me?c('me'):s.bot?c('bot'):s.online?'':c('gone'))+'</small></div>').join('')+
      (host?act('start',c('start'),'check',true,v.seats.length!==4||v.seats.some(s=>!s.bot&&s.online===false)):cap(c('wait')+'…'))+'</section>';
  }
  function review(v){
    const board=v.board;
    const draw=()=>board.players.map(p=>'<section class="mj-player-log"><h3>'+safe(who(v,p.id))+' · '+safe(tileName(p.wind+27))+'</h3>'+
      (p.melds.length?cap(text('open'))+groups(p.melds.map(m=>m.tiles)):'')+
      (board.result?cap(text('hands'))+groups(p.hand.map(n=>[n])):'')+
      cap(text('discards')+' · '+p.discards.length)+groups(p.discards.map(n=>[n]))+'</section>').join('');
    openSheet(text('table'),'<div class="mj-log">'+draw()+'</div>');
  }
  function summary(v){
    const b=v.board,r=b.result;
    const title=r.winner?text('winner')+' · '+who(v,r.winner):text('draw');
    return '<div class="mj-summary"><div class="mj-win"><small>'+safe(c('hand',{n:b.number}))+'</small><h2>'+safe(title)+'</h2>'+
      (r.winner?'<strong>'+safe(text(r.kind==='pairs'?'seven':r.kind))+'</strong>'+groups(r.groups)+
       '<div class="mj-won">'+tile(r.tile)+safe(r.from?(r.rob?'Kong':'')+' '+text('taken')+' · '+who(v,r.from):text('self'))+'</div>':row([27,28,29,30]))+'</div>'+
      '<h3>'+safe(text('wins'))+'</h3>'+b.players.map((p,i)=>'<div class="mj-human">'+tile(27+p.wind)+'<b>'+safe(who(v,p.id))+'</b><strong>'+b.scores[i]+'</strong></div>').join('')+
      '<div class="mj-buttons">'+act('history',text('hands'))+(v.me===v.host?act('next',c('next'),'next',true):cap(c('wait')+'…'))+'</div></div>';
  }
  function board(v){
    const b=v.board;
    if(b.result)return summary(v);
    const mine=b.players[b.me],turn=b.turn===v.me&&!v.pendingMove;
    const prompt=turn?text(b.pending?'claim':'yourTurn'):v.pendingMove?c('pending'):c('turn',{name:who(v,b.turn)});
    const own=mine.hand.slice();
    if(b.drawn!=null){own.splice(own.indexOf(b.drawn),1);own.push(b.drawn);}
    const chosen=own[choice],mayDiscard=turn&&b.phase==='discard';
    const available=mahjongWaits(b,chosen);
    const last=b.pending||b.last;
    function peer(distance){
      const p=b.players[(b.me+distance)%4];
      return '<button class="mj-peer '+(p.id===b.turn?'mj-live':'')+'" data-mj="history"><div>'+tile(p.wind+27,true)+'<b>'+safe(who(v,p.id))+'</b></div>'+
        (p.melds.length?groups(p.melds.map(m=>m.tiles),true):
        '<div class="mj-stack" aria-hidden="true">'+Array.from({length:p.count},()=>'<i></i>').join('')+'</div>')+
        '<div class="mj-river">'+row(p.discards.slice(-5),true)+'</div></button>';
    }
    const status='<div class="mj-counter"><b>'+safe(c('hand',{n:b.number}))+'</b><span>'+safe(text('wall'))+' <b>'+b.wall+'</b></span>'+
      '<button data-mj="history">'+safe(text('discards'))+icon('next',16)+'</button></div>';
    const racks='<div class="mj-peers">'+[3,2,1].map(peer).join('')+'</div>';
    const discards='<div class="mj-tray"><div class="mj-recent">'+(last?tile(last.tile)+'<div><small>'+safe(last.rob?'Kong':text('discards'))+'</small><b>'+safe(who(v,last.from))+'</b></div>':row([null,null,null]))+'</div>'+
      '<div class="mj-self"><small>'+safe(c('me'))+' · '+safe(tileName(mine.wind+27))+'</small>'+row(mine.discards.slice(-7),true)+'</div></div>';
    const detail=available.length?'<div class="mj-wait">'+safe(text('waits'))+row(available,true)+'</div>':'';
    const hand='<div dir="ltr" class="mj-hand">'+own.map((n,i)=>{
      const fresh=b.drawn!=null&&i===own.length-1;
      return '<button class="'+(fresh?'mj-fresh':'')+'" data-pick="'+i+'" aria-pressed="'+(choice===i)+'" aria-label="'+safe(tileName(n)+(fresh?', '+text('drawn'):''))+'" '+(mayDiscard?'':'disabled')+'>'+tile(n)+'</button>';
    }).join('')+'</div>';
    const exposed=mine.melds.length?'<div class="mj-exposed">'+groups(mine.melds.map(m=>m.tiles))+'</div>':'';
    const other=turn?b.actions.map((a,i)=>{
      const name={pass:text('pass'),win:'Mahjong',kong:'Kong',add:'Kong +',chow:'Chow',pung:'Pung'}[a.type];
      if(!name)return '';
      const sample=a.type==='chow'?[a.tile,a.tile+1,a.tile+2]:a.type==='kong'||a.type==='add'?[a.tile]:[];
      return '<button class="mj-btn '+(a.type==='win'?'primary':'secondary')+'" data-mj="m'+i+'">'+safe(name)+(sample.length?row(sample,true):'')+'</button>';
    }).join(''):'';
    const discard=mayDiscard?act('discard',text('discard')+(choice<0?'':' · '+tileName(chosen)),'check',true,choice<0):'';
    return '<div class="mj-table'+(choice>=0?' mj-selecting':'')+'">'+status+racks+discards+'<div class="mj-message '+(turn?'mj-mine':'')+'" aria-live="polite">'+safe(prompt)+'</div>'+
      (other?'<div class="mj-buttons">'+other+'</div>':'')+detail+exposed+hand+
      '<div class="mj-bottom">'+discard+'</div></div>';
  }
  function update(v,err='',force=false){
    if(!alive)return;
    const key=JSON.stringify([v,err,net.selected,page]);
    if(!force&&key===signature)return;
    if(soloCleanup&&!v)return;
    if(v&&soloCleanup){soloCleanup();soloCleanup=null;}
    signature=key;
    if(v?.rev!==prior?.rev)choice=-1;
    const b=v?.board,a=prior?.board;
    if(b&&(!a||b.number!==a.number))playMahjong('shuffle');
    else if(b&&v?.rev!==prior?.rev){
      if(b.result&&!a?.result)playMahjong(b.result.winner===v.me?'win':'place');
      else if(b.last&&(b.last.from!==a?.last?.from||b.last.tile!==a?.last?.tile))playMahjong(b.last.from===v.me?'place':'other');
      else if(b.players.some((p,i)=>p.melds.length!==a?.players[i].melds.length))playMahjong('place');
    }
    prior=v;
    if(!v&&page==='playing')page='entry';
    if(v)page='playing';
    signature=JSON.stringify([v,err,net.selected,page]);
    const message=nearbyError(err)??(err==='minSeats'?c('minSeats'):/expired|closed/.test(err)?c('expired'):/started|locked/.test(err)?c('started'):/full/.test(err)?t('duFull'):c('offline'));
    root.innerHTML='<section class="mj-room">'+(err?'<p role="alert">'+safe(message)+'</p>':'')+
      (!v?entry():head(v)+(b?board(v):lobby(v)))+'</section>';
  }
  function solo(){
    page='solo';
    root.innerHTML='<section class="mj-room mj-solo">'+head(null)+'<div class="mj-mount"></div></section>';
    soloCleanup=mountSolo(root.querySelector('.mj-mount'),{
      back(){soloCleanup?.();soloCleanup=null;page='entry';update(null,'',true);},
      guide:()=>howTo('solo'),sound:playMahjong,text,tileName
    });
  }
  session=openCards(game,invite,update);update(session.view());
  async function click(e){
    const el=e.target.closest('button[data-mj],button[data-pick]');
    if(!el||el.disabled||busy)return;
    const v=session.view(),b=v?.board;
    let key=el.dataset.mj;
    if(key==='rules'){howTo(page);return;}
    if(key==='history'&&b){review(v);return;}
    if(key==='solo'){solo();return;}
    if(key==='four'){page='four';update(null);return;}
    if(key==='leave'){
      const panel=openSheet(c('confirmLeave'),'<div class="mj-buttons">'+act('no',c('cancel'))+act('yes',c('yes'),'check',true)+'</div>');
      panel.querySelector('[data-mj=no]').onclick=()=>dialog.close();
      panel.querySelector('[data-mj=yes]').onclick=async()=>{
        dialog.close();net.reset();await session.command('leave');
        if(invite)location.hash='#home';
      };
      return;
    }
    if(key==='paste'){pasteInvite();return;}
    if(key==='share'){await shareInvite(v.invite).catch(()=>{});return;}
    if(key==='copy'){
      const input=root.querySelector('#mj-url');
      try{await navigator.clipboard.writeText(input.value);el.textContent=c('copied');}
      catch{input.select();if(document.execCommand('copy'))el.textContent=c('copied');}
      return;
    }
    if(el.hasAttribute('data-pick')){
      if(!b||b.turn!==v.me||b.phase!=='discard'||v.pendingMove)return;
      const i=+el.dataset.pick;
      if(choice!==i){
        choice=i;playMahjong('pick');update(v,'',true);
        root.querySelector('[data-pick="'+i+'"]')?.focus({preventScroll:true});
        return;
      }
      key='discard';
    }
    busy=true;el.disabled=true;
    try{
      nick=root.querySelector('#mj-name')?.value.trim().slice(0,24)??nick;
      if(key==='wifi'||key==='back'){
        if(key==='back'){page=net.selected?'four':'entry';net.reset();}
        else if(!await net.choose())return;
        update(v,'',true);
      }else if(['bots','host','join'].includes(key)){
        save('cards.nickname',nick);
        await session.start(key==='join'?'guest':key==='bots'?'solo':'host',nick||'Luna',3,net.options);
      }else if(key==='start'||key==='next')await session.command(key,null,v.rev);
      else if(b&&prior.rev===v.rev&&b.turn===v.me&&!v.pendingMove){
        let move;
        if(key==='discard'){
          const hand=b.players[b.me].hand.slice();
          if(b.drawn!=null){hand.splice(hand.indexOf(b.drawn),1);hand.push(b.drawn);}
          move=b.actions.find(a=>a.type==='discard'&&a.tile===hand[choice]);
        }else if(/^m\d+$/.test(key))move=b.actions[+key.slice(1)];
        if(move)await session.command('move',move,v.rev);
      }
    }finally{busy=false;if(el.isConnected)el.disabled=false;}
  }
  root.addEventListener('click',click);
  return ()=>{alive=false;soloCleanup?.();session.dispose();stopGameSounds(game);root.removeEventListener('click',click);};
}
