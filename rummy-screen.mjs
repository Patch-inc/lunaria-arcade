import {gameEntry} from './arcade-covers.mjs';
import {meldGuide} from './meld-guide.mjs';
import {botPicker} from './bot-picker.mjs';
import {discardTrail,preserveTrail,closedHand} from './card-table.mjs';
import {root,t,safe,locale,icon,button,openSheet,dialog,read,save} from './ui.mjs';
import {cardText,winnerText} from './cards-i18n.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {playCard,prepareCardAudio} from './card-audio.mjs';
import {stopGameSounds} from './game-audio.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {rmRank,rmSuit,rmMeld,rmExtend,rmOpening,rmValidate,rummyBot} from './rummy.mjs';

const c=(key,p)=>cardText(locale,key,p),L=k=>safe(t(k));
const suits=['♣','♦','♥','♠'],faces=['✦','A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const cardName=x=>rmRank(x)?faces[rmRank(x)]+suits[rmSuit(x)]:t('brJoker');
function face(x){
  const rank=rmRank(x),suit=rmSuit(x),pip=rank?suits[suit]:'★';
  return '<span dir="ltr" class="rm-face '+(!rank?'rm-wild':suit===1||suit===2?'rm-red':'')+'">'+
    '<b>'+faces[rank]+'</b><i>'+pip+'</i><em>'+pip+'</em><small>'+faces[rank]+'</small></span>';
}
const action=(key,content,cls='',off=false,attrs='')=>'<button type="button" class="rm-button '+cls+'" data-rm="'+key+'" '+attrs+(off?' disabled':'')+'>'+content+'</button>';
const tool=(key,label,glyph,cls='')=>button(label,glyph,'data-rm="'+key+'"','rm-tool '+cls);
const errText={'room-closed':'wifiExpired','wrong-seat':'wifiExpired','already-started':'duFull','room-full':'duFull','wifi-unavailable':'nvWifiOff'};

export function rummyScreen(game){
  const [,join,code]=location.hash.slice(1).split('/'),invitation=join==='join'?code:null;
  const mach=game==='machiavelli',scala=game==='scala40';
  const net=tableNetwork(c);
  let alive=true,session,view=null,signature=null,busy=false,error='',message='';
  let chosen=[],table=[],take=false,history=[],incoming=[],order=read('rm.order','suit');
  let bots=1,nickname=read('cards.nickname','');
  const host=()=>view.me===view.host;
  const moveAllowed=()=>view?.board?.turn===view.me&&!view.pendingMove;
  const player=id=>safe(id===view.me?c('me'):view.seats.find(p=>p.id===id)?.name||c('bot'));
  const speak=(key,style='rm-hint')=>'<p class="'+style+'" role="status">'+L(key)+'</p>';

  function header(){
    if(!view)return '';
    return '<header class="rm-head"><a class="brand" href="#home" aria-label="Lunaria Arcade · '+L('home')+'">'+
      '<img src="./art/mark.svg" alt="" width="42" height="42" draggable="false"></a><h1>'+L(game)+'</h1>'+
      tool('rules',c('rules'),'info','table-help')+
      (view?tool('leave',c(host()&&view.mode==='host'?'close':'leave'),'close','table-exit'):tool('settings',t('settings'),'settings'))+'</header>';
  }
  function rules(){
    meldGuide(game);
  }
  function seats(count,min,max){
    const val=Array.from({length:max-min+1},(_,i)=>min+i).map(n=>action('seats',n,'',false,'data-count="'+n+'" aria-pressed="'+(count===n)+'"')).join('');
    return '<div class="rm-stepper"><span>'+safe(c('computerSeats'))+'</span><div dir="ltr">'+val+'</div></div>';
  }
  function entrance(){
    const nick='<label class="rm-field">'+safe(c('name'))+'<input autocomplete="nickname" data-nick maxlength="24" placeholder="Luna" value="'+safe(nickname)+'"></label>';
    let body;
    if(invitation)body=nick+action('join',icon('wifi',19)+safe(c('join')),'rm-gold');
    else if(net.selected)body='<p>'+safe(net.help)+'</p>'+
      (net.canHost?nick+action('host',icon('wifi',19)+safe(net.host),'rm-gold'):'')+
      action(net.action,safe(net.join))+action('back',icon('back',17)+safe(c('back')),'rm-quiet');
    else body=seats(bots,1,3)+botPicker(game)+action('solo',icon('stars',21)+safe(c('solo')),'rm-gold')+
      action('wifi',icon('wifi',20)+safe(net.title));
    return gameEntry(game,body,'data-rm="rules"');
  }
  function waiting(){
    if(!view.seats.length)return '<p>'+safe(c('pending'))+'</p>';
    const humans=view.seats.filter(p=>!p.bot).length;
    const users=view.seats.map(p=>'<li>'+safe(p.name)+'<span>'+(p.id===view.me?safe(c('me')):p.bot?safe(c('bot')):'')+'</span></li>').join('');
    return '<section class="rm-lobby"><h2>'+safe(c('lobby'))+'</h2><ul>'+users+'</ul>'+nearbyLobby(view)+
      (host()?seats(view.seats.length-humans,0,4-humans)+
        (view.invite?'<input dir="ltr" data-inv readonly value="'+safe(view.invite||'')+'" aria-label="'+safe(c('address'))+'">'+
        '<div class="rm-pair">'+action('copy',safe(c('invite')))+((navigator.share||globalThis.LunariaInvites)?action('share',L('share')):'')+'</div>':'')+
        action('start',safe(c(view.seats.length<2?'minSeats':'start')),'rm-gold',view.seats.length<2)
        :'<p>'+safe(c('wait'))+'…</p>')+'</section>';
  }
  function reset(){
    table=(view?.board?.table||[]).map(g=>g.slice());chosen=[];take=false;history=[];message='';incoming=[];
  }
  function stage(next,nextTake=take){
    history.push({table,take});table=next;take=nextTake;chosen=[];message='';playCard('slide',game);
  }
  function available(b){
    const used=new Set(table.flat()),all=[...b.hand,...b.table.flat()];
    if(take)all.push(b.top);
    return all.filter(x=>!used.has(x)).sort((a,b)=>{
      if(a>=104||b>=104)return a-b;
      return order==='suit'?rmSuit(a)-rmSuit(b)||rmRank(a)-rmRank(b):rmRank(a)-rmRank(b)||rmSuit(a)-rmSuit(b);
    });
  }
  function hands(b){
    const hand=available(b),enabled=moveAllowed()&&(b.phase==='play'||take);
    const cards=hand.map(x=>'<button type="button" class="rm-held'+(incoming.includes(x)?' rm-in':'')+'" data-held="'+x+'" '+
      'aria-label="'+safe(cardName(x))+'" aria-pressed="'+chosen.includes(x)+'" '+(enabled?'':'disabled')+'>'+face(x)+'</button>');
    return '<div class="rm-rack" dir="ltr" style="--count:'+Math.max(1,hand.length)+';--compact:'+(hand.length<=10?5:7)+'">'+cards.join('')+'</div>';
  }
  function attachment(index,exchange=false){
    const b=view.board;
    if(!chosen.length||!moveAllowed()||!mach&&b.phase==='draw'&&!take)return null;
    if(index<b.table.length&&!b.opened[b.you]&&rmOpening(b,table)<40)return null;
    if(mach){
      if(chosen.some(x=>table[index].includes(x)))return null;
      const next=table.map((g,i)=>i===index?[...g,...chosen]:g.filter(x=>!chosen.includes(x)));
      const formed=rmMeld(next[index]);if(!formed)return null;
      next[index]=formed.cards;
      return next.filter(g=>g.length);
    }
    const before=table[index];
    if(exchange&&!before.some(x=>x>=104))return null;
    const merged=rmExtend(before,chosen,exchange);
    if(!merged)return null;
    return table.map((g,i)=>i===index?merged:g);
  }
  function surface(){
    const selectable=mach&&moveAllowed();
    if(!table.length){
      // A playable example of a run, a group or a 40-point opening.
      const sample=scala?['10♣','10♦','10♠','10♥']:mach?['7♦','7♣','7♥']:['7♥','8♥','9♥'];
      return '<div class="rm-empty"><div class="rm-example" dir="ltr" aria-hidden="true">'+
        sample.map((card,i)=>'<i style="--fan:'+(i-(sample.length-1)/2)+'">'+card+'</i>').join('')+
        '</div><strong>'+L('duTable')+'</strong><span>'+L('rmGroups')+'</span></div>';
    }
    return table.map((g,i)=>{
      const parsed=rmMeld(g),canAdd=!!attachment(i),canSwap=!mach&&!!attachment(i,true);
      const cards=g.map(x=>{
        const extra=x>=104&&parsed?'<small class="rm-as">'+faces[parsed.as===14?1:parsed.as]+'</small>':'';
        const body=face(x)+extra;
        return selectable?'<button type="button" data-held="'+x+'" aria-label="'+safe(cardName(x))+'" aria-pressed="'+chosen.includes(x)+'">'+body+'</button>':
          '<span class="'+(incoming.includes(x)?'rm-in':'')+'">'+body+'</span>';
      }).join('');
      return '<div class="rm-group'+(parsed?'':' rm-incomplete')+'"><div class="rm-cards" dir="ltr">'+cards+'</div>'+
        '<div class="rm-add">'+(canAdd?action('attach',icon('plus',17)+L('brLink'), 'rm-hot',false,'data-index="'+i+'"'):'')+
        (canSwap?action('exchange',icon('shuffle',16)+L('brJoker'),'rm-hot',false,'data-index="'+i+'"'):'')+
        (!canAdd&&!canSwap&&(!mach||!parsed)?'<b>'+(parsed?parsed.value:'!')+'</b>':'')+'</div></div>';
    }).join('');
  }
  function status(b){
    const others=Array.from({length:b.players.length-1},(_,step)=>{
      const i=(b.you+1+step)%b.players.length,id=b.players[i];
      const seat=view.seats.find(p=>p.id===id),a=seat?.avatar||0;
      return '<span class="'+(id===b.turn?'rm-active':'')+'"><i class="seat-avatar" aria-hidden="true" style="--avatar-x:'+a%4*100/3+'%;--avatar-y:'+Math.floor(a/4)*100/3+'%"></i>'+
        '<span>'+player(id)+(!seat?.online?' · '+safe(c('gone')):'')+'</span>'+closedHand(b.counts[i])+'</span>';
    }).join('');
    const turn=moveAllowed()?safe(c('yourTurn')):view.pendingMove?safe(c('pending')):safe(c('turn',{name:view.seats.find(p=>p.id===b.turn)?.name||'–'}));
    const pts=scala&&!b.opened[b.you]?'<b class="rm-progress">'+rmOpening(b,table)+' / 40</b>':'';
    return '<div class="rm-opponents">'+others+'</div><div class="rm-line"><span role="status">'+turn+'</span>'+pts+
      '<span class="rm-count">'+icon('shuffle',15)+b.stock+'</span></div>';
  }
  function controls(b){
    const active=moveAllowed(),drawing=b.phase==='draw'&&!take,hand=available(b);
    const picking=active&&drawing;
    const sort=tool('sort',t('brSort'),'shuffle');
    const undo=tool('undo',t('clUndo'),'restart');
    let body='';
    if(!active)body='';
    else if(picking)body=action('draw',icon('download',19)+L('brDraw'),'rm-gold')+
      action('take',(b.top==null?'':face(b.top))+L('brTake'),'rm-take',b.top==null);
    else{
      const changed=table.flat().length>b.table.flat().length;
      const canPlay=!!rmMeld(chosen);
      const discard=chosen.length===1&&hand.includes(chosen[0]);
      const done=mach?changed?'commit':'draw':'commit';
      const text=mach?(changed?'giNext':b.stock?'brDraw':'giPass'):'brDiscard';
      body=action('lay',L('brPlay')+(chosen.length?' · '+chosen.length:''),canPlay?'rm-gold':'',!canPlay)+
        action(done,L(text),mach||discard?'rm-gold':'',mach?!changed&&history.length>0:!discard);
    }
    const help=message||(active?drawing?scala&&!b.opened[b.you]?'rmDraw40':'rmDraw':mach?'rmNeed':take&&scala?'rmPickup':'brPlayHint':'');
    return '<div class="rm-lower">'+
      '<div class="rm-tools">'+sort+'<strong>'+safe(c('yours'))+' · '+hand.length+'</strong>'+
      (active&&!drawing?tool('hint',t('brHint'),'stars'):'')+(active&&(history.length||chosen.length)?undo:'')+'</div>'+
      hands(b)+(help?speak(help,message?'rm-alert':'rm-hint'):'')+'<div class="rm-pair">'+body+'</div></div>';
  }
  function result(b){
    const win=b.result.winner;
    const score=b.players.map((id,i)=>'<li><span>'+player(id)+'</span><b>'+b.result.points[i]+'</b></li>').join('');
    const headline=win?winnerText(c,view,win,view.seats.find(p=>p.id===win)?.name||'–'):t('brStall');
    return '<section class="rm-lobby"><h2>'+safe(headline)+'</h2><p>'+L('brCardLeft')+' · '+safe(c('points'))+'</p>'+
      '<ul>'+score+'</ul>'+action('review',safe(c('review')))+
      (host()?action('rematch',safe(c('rematch')),'rm-gold'):'<p>'+safe(c('wait'))+'…</p>')+'</section>';
  }
  function render(){
    if(!alive)return;
    const b=view?.board;
    const scroll=name=>root.querySelector(name)?.scrollTop||0;
    const restore=preserveTrail(root);
    const y=scroll('.rm-table'),h=scroll('.rm-rack'),z=scroll('.rm-room');
    const body=!view?entrance():!b?waiting():b.result?result(b):
      '<div class="rm-game">'+status(b)+'<div class="rm-table">'+surface()+'</div>'+
      (mach?'':discardTrail(take?b.pile?.slice(0,-1):(b.pile??(b.top==null?[]:[b.top])),rmRank,rmSuit))+controls(b)+'</div>';
    const problem=nearbyError(error)??(!error?'':errText[error]?t(errText[error]):error==='minSeats'?c('minSeats'):t('wifiRetry'));
    root.innerHTML='<section class="rm-room salon">'+header()+(problem?'<p role="status" class="rm-alert">'+safe(problem)+'</p>':'')+body+'</section>';
    restore();
    const board=root.querySelector('.rm-table'),rack=root.querySelector('.rm-rack');
    if(board)board.scrollTop=y;if(rack)rack.scrollTop=h;
    root.querySelector('.rm-room').scrollTop=z;
  }
  function changed(next,problem){
    const key=JSON.stringify([next,problem]);
    if(key===signature||!alive)return;
    const old=view,change=next?.rev!==old?.rev||!!next?.board!==!!old?.board;
    view=next;signature=key;error=problem;
    if(change){
      reset();
      if(view?.board&&!old?.board)playCard('shuffle',game);
      else if(view?.board){
        const b=view.board;
        incoming=[...b.hand.filter(x=>!old.board.hand.includes(x)),...(b.last?.added||[])];
        playCard(b.last?.type==='draw'?'slide':'deal',game);
      }
    }
    render();
  }
  function confirmLeave(){
    const area=openSheet(c('confirmLeave'),(view.mode==='guest'?'<p>'+L('brReplace')+'</p>':'')+
      '<div class="rm-pair"><button class="secondary" data-no>'+safe(c('cancel'))+'</button><button class="primary" data-du="yes">'+safe(c('yes'))+'</button></div>');
    area.querySelector('[data-no]').onclick=()=>dialog.close();
    area.querySelector('[data-du=yes]').onclick=async()=>{
      dialog.close();net.reset();await session.command('leave');if(invitation)location.hash='#home';
    };
  }
  async function send(move){
    const reason=move.type==='commit'?rmValidate(view.board,move):null;
    if(reason){message=reason;render();return}
    busy=true;
    try{await session.command('move',move,view.rev)}finally{busy=false}
  }
  function stageHint(b){
    if(history.length>(take?1:0)){message='rmUndo';return}
    const suggestion=rummyBot(b);
    if(suggestion.type==='draw'){message='brNoPlay';return}
    const next=suggestion.table;
    if(!mach&&next.flat().length===b.table.flat().length){
      chosen=[suggestion.discard];return;
    }
    stage(next,!!suggestion.take);
    chosen=mach?[]:[suggestion.discard];
  }
  async function click(e){
    const btn=e.target.closest('button');
    if(!btn||btn.disabled||busy)return;
    const k=btn.dataset.rm,b=view?.board;
    if(k==='settings'){document.querySelector('#settings').click();return}
    if(k==='rules'){rules();return}
    if(k==='review'){openSheet(c('review'),'<div class="rm-review">'+surface()+'</div>');return}
    if(k==='leave'){confirmLeave();return}
    if(k==='paste'){pasteInvite();return}
    if(k==='share'){await shareInvite(view.invite).catch(()=>{});return}
    if(k==='copy'){
      try{await navigator.clipboard.writeText(view.invite);btn.textContent=c('copied')}
      catch{root.querySelector('[data-inv]').select();if(document.execCommand('copy'))btn.textContent=c('copied')}
      return;
    }
    if(k==='wifi'){if(await net.choose())render();return}
    if(k==='back'){net.reset();error='';signature=null;render();return}
    if(k==='seats'){
      if(view)await session.command('bots',{count:+btn.dataset.count},view.rev);
      else{bots=+btn.dataset.count;render()}
      return;
    }
    if(['solo','host','join','start','rematch'].includes(k)){
      busy=true;
      try{
        prepareCardAudio(game);
        if(k==='start'||k==='rematch')await session.command(k,null,view.rev);
        else{
          nickname=(root.querySelector('[data-nick]')?.value??nickname).trim().slice(0,24);
          if(nickname)save('cards.nickname',nickname);
          await session.start(k==='join'?'guest':k,nickname||'Luna',k==='solo'?bots:0,net.options);
        }
      }finally{busy=false}
      return;
    }
    if(!b)return;
    incoming=[];message='';
    if(k==='sort'){order=order==='suit'?'rank':'suit';save('rm.order',order);render();return}
    if(!moveAllowed())return;
    if(k==='draw')return send({type:'draw'});
    if(k==='commit')return send({type:'commit',table,discard:mach?null:chosen[0],take});
    if(k==='take'){stage(table,true);incoming=[b.top]}
    if(k==='undo'){
      if(chosen.length)chosen=[];
      else if(history.length){const prior=history.pop();table=prior.table;take=prior.take}
    }
    if(k==='hint')stageHint(b);
    if(k==='lay'){
      const g=rmMeld(chosen);
      if(!g)return;
      const next=mach?table.map(group=>group.filter(x=>!chosen.includes(x))).filter(group=>group.length):table.slice();
      stage([...next,g.cards]);
    }
    if(k==='attach'||k==='exchange'){
      const next=attachment(+btn.dataset.index,k==='exchange');
      if(!next)return;
      if(k==='exchange')incoming=table[+btn.dataset.index].filter(x=>x>=104);
      stage(next);
      if(k==='exchange')message='rmJoker';
    }
    if(btn.hasAttribute('data-held')){
      const x=+btn.dataset.held;
      chosen=chosen.includes(x)?chosen.filter(y=>y!==x):[...chosen,x];
      playCard('slide',game);
    }
    render();
    if(k==='lay'||k==='hint'){
      const tray=root.querySelector('.rm-table');
      const target=tray?.querySelector('.rm-hot');
      if(target)target.scrollIntoView({block:'nearest'});
      else if(tray&&(!chosen.length||history.length))tray.scrollTop=tray.scrollHeight;
      if(k==='hint')root.querySelector('.rm-held[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    }
  }
  session=openCards(game,invitation,changed);
  changed(session.view(),'');
  root.addEventListener('click',click);
  return ()=>{alive=false;root.removeEventListener('click',click);session.dispose();stopGameSounds(game)};
}

