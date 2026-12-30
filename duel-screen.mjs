import {gameEntry} from './arcade-covers.mjs';
import {openFleetGuide} from './guide-shell.mjs';
import {italianGuide} from './table-guides.mjs';
import {botPicker} from './bot-picker.mjs';
import {chessScreen} from './chess-screen.mjs';
import {italianMotion} from './italian-motion.mjs';
import {italianSummary,openItalianPile} from './italian-summary.mjs';
import {fleetScreen,fleetLobby} from './fleet-screen.mjs';
import {playBoardSound,stopGameSounds} from './game-audio.mjs';
import {root,t,safe,locale,icon,openSheet,dialog,read,save} from './ui.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {cardText,sideResult} from './cards-i18n.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {rankItalian,suitItalian,scopaCaptures,trickChoices,halfValue} from './italian-cards.mjs';
import {BAR,OFF} from './backgammon.mjs';
import {backgammonPanel} from './backgammon-guide.mjs';
import {pointIndex} from './backgammon-lessons.mjs';
import {diceTray,rollDice} from './backgammon-dice.mjs';
import {prepareCardAudio} from './card-audio.mjs';

const suitNames=['duCoins','duCups','duBlades','duClubs'];
const act=(key,title,css='secondary',disabled=false)=>'<button type="button" class="'+css+'" data-du="'+key+'" '+(disabled?'disabled':'')+'>'+safe(title)+'</button>';
const group=(title,body)=>'<div class="du-group"><h3>'+safe(title)+'</h3>'+body+'</div>';
const faces={1:'duAce',8:'duJack',9:'duKnight',10:'duKing'};
const cardName=c=>(faces[rankItalian(c)]?t(faces[rankItalian(c)]):rankItalian(c))+' · '+t(suitNames[suitItalian(c)]);
// Match the numeric corners of the cards. Keep the localized face and suit
// names for screen readers even when the visible mark is just rank + emblem.
function cardMark(c){
  const name=safe(cardName(c));
  return '<span class="it-mark" dir="ltr" role="img" aria-label="'+name+'" title="'+name+'">'+
    rankItalian(c)+'<i aria-hidden="true" data-suit="'+suitItalian(c)+'"></i></span>';
}
function tableAction(key,title,glyph){
  const text=safe(title);
  return '<button class="du-action" data-du="'+key+'" type="button" aria-label="'+text+'" title="'+text+'">'+
    icon(glyph,20)+'<span>'+text+'</span></button>';
}

function card(c,action='',disabled=false,selected=false) {
  if(c==null)return '<span class="du-card du-back" aria-hidden="true"></span>';
  const rank=rankItalian(c),suit=suitItalian(c);
  const el=action?'button':'span';
  const props=action?'type="button" data-'+action+'="'+c+'" aria-pressed="'+selected+'" '+(disabled?'disabled':''):'role="img"';
  return '<'+el+' class="du-card" data-face="'+c+'" '+props+' aria-label="'+safe(cardName(c))+'" style="--cx:'+((rank-1)*100/9)+'%;--cy:'+(suit*100/3)+'%"><i aria-hidden="true">'+rank+'</i></'+el+'>';
}

export function duelScreen(game) {
  const bg=game==='backgammon', naval=game==='battleship', c=(k,p)=>cardText(locale,k,p), format=new Intl.NumberFormat(locale);
  const part=location.hash.slice(1).split('/'), invite=part[1]==='join'?part[2]:null;
  const net=tableNetwork(c);
  let alive=true, session, view=null, previous='', previousRev=-1, busy=false;
  let pick=null, chosen=[], origin=null, filter=null, error='', dealing=false;
  const fleet=naval?fleetScreen(draw):null;
  const chess=game==='chess'?chessScreen(draw,send,c):null;
  const bgPanel=bg?backgammonPanel(c):null;
  const motion=bg||naval||chess?null:italianMotion(root,card);
  let nickname='',concealed=false;
  let seats=game==='scopone'||read(game+'.players')==='4'?4:2;
  const titleKey=game==='scopone'?'duScopone':game;
  const playerCount=()=>view?.board?.players.length??view?.players??seats;
  try{nickname=localStorage.getItem('lunaria.cards.nickname')||'';}catch{}
  const opponentName=(v,id)=>v.seats.find(p=>p.id===id)?.name||c('bot');
  const player=(v,seat)=>v.mode==='local'?t('player',{n:bg?v.seats.findIndex(s=>s.id===v.board.players[seat])+1:seat+1}):seat===v.board.you?c('me'):opponentName(v,v.board.players[seat]);
  function rules(){
    if(bg)return bgPanel.rules(view,invite);
    if(chess)return chess.rules();
    if(motion)return italianGuide(game,playerCount(),card);
    openFleetGuide();
  }
  function seatPicker(){
    if(game==='scopone')return `<div class="it-fixed-seats">${icon('people',20)} <b dir="ltr">2 vs 2</b>·<span>${safe(t('duTenCards'))}</span></div>`;
    return `<div class="it-seat-count" role="group" aria-label="${safe(c('players'))}">
      <span>${icon('people',19)}${safe(c('players'))}</span>
      <div dir="ltr">${[2,4].map(n=>`<button data-players="${n}" aria-pressed="${n===seats}">${n}</button>`).join('')}</div>
    </div>`;
  }
  function entry(){
    if(bg)return bgPanel.lobby({invite,net,nickname});
    if(chess)return chess.lobby({invite,net,nickname});
    if(naval)return fleetLobby({invite,net,nickname,c});
    const play=(key,label,glyph,accent=false)=>`<button type="button" class="${accent?'primary':'secondary'}" data-du="${key}">${icon(glyph,20)}<span>${safe(label)}</span></button>`;
    const name=`<label class="du-link">${safe(c('name'))}<input data-nick maxlength="24" autocomplete="off" placeholder="Luna" value="${safe(nickname)}"></label>`;
    let actions;
    if(invite)actions=name+play('join',c('join'),'wifi',true);
    else if(net.selected)actions=(net.canHost?seatPicker()+name+play('host',net.host,'wifi',true):'')+
      play(net.action,net.join,'enter')+'<p>'+safe(net.help)+'</p>'+play('network-back',c('back'),'back');
    else actions=seatPicker()+botPicker(game)+play('solo',c('solo'),'stars',true)+play('local',t('brLocal'),'people')+play('wifi',net.title,'wifi');
    return gameEntry(game,actions,'data-du="rules"',{classes:'du-entry-actions'});
  }
  function passScreen(v){
    const who=player(v,v.board.you);
    return `<section class="it-pass panel">
      <div class="du-intro-art du-fan" aria-hidden="true">${card(null).repeat(3)}</div>
      <h2>${safe(t('nvPass',{name:who}))}</h2>
      ${v.board.players.length===4&&game!=='sette'?`<p>${safe(t('brPartner'))} · ${safe(player(v,(v.board.you+2)%4))}</p>`:''}
      ${act('reveal',t('brReveal'),'primary')}</section>`;
  }
  function fourLobby(v,link){
    const host=v.me===v.host,partners=game!=='sette';
    const self=v.seats.findIndex(p=>p.id===v.me);
    const list=v.seats.map((p,i)=>{
      const ours=i===self,partner=partners&&i===(self+2)%4;
      const role=ours?c('me'):partner?t('brPartner'):t('opponent');
      const selectable=partners&&host&&!ours;
      const status=p.bot?c('bot'):!p.online?c('gone'):'';
      return `<button type="button" class="it-lobby-seat" data-it-partner="${safe(p.id)}" ${selectable?'':'disabled'} ${partners?'aria-pressed="'+partner+'"':''}>
        <b dir="auto">${safe(p.name)}</b><small>${safe(role)}${status?' · '+safe(status):''}</small>
        ${partner?icon('check',19):''}</button>`;
    }).join('');
    const ready=v.seats.length===4&&v.seats.slice(1).some(p=>!p.bot&&p.online);
    return `<section class="du-wait panel it-lobby"><h2>${safe(c('lobby'))} <small>${v.seats.filter(p=>!p.bot&&p.online).length} / 4</small></h2>
      ${host?'<p>'+safe(t(partners?'brBotFill':'duBotFill'))+'</p>':''}<div class="it-places">${list}</div>
      ${link}${host?act('start',c(ready?'start':'minSeats'),'primary',!ready):'<p role="status">'+safe(c('wait'))+'…</p>'}</section>`;
  }
  function waiting(v){
    const host=v.me===v.host,link=host&&v.invite?'<label class="du-link">'+safe(c('address'))+
      '<input data-inv readonly dir="ltr" value="'+safe(v.invite)+'"></label><div class="du-buttons">'+act('copy',t('copy'))+
      ((globalThis.LunariaInvites||navigator.share)?act('share',t('share')):'')+'</div>':nearbyLobby(v);
    if(motion&&v.players===4)return fourLobby(v,link);
    return '<section class="du-wait panel"><h2>'+safe(c('lobby'))+'</h2>'+(bg?bgPanel.badge(v):'')+'<p>'+safe(v.seats.map(p=>p.name).join(' · ')||c('wait'))+'</p>'+link+
      (host?act('start',c('start'),'primary',v.seats.length!==2):'<p role="status">'+safe(c('wait'))+'…</p>')+'</section>';
  }
  function outcome(v){
    const b=v.board, scores=b.matchDone?b.totals:b.result.points;
    const again=v.me===v.host||v.mode==='local'?act(b.matchDone?'rematch':'next',c(b.matchDone?'rematch':'next'),'primary'):'<p>'+safe(c('wait'))+'…</p>';
    if(motion)return italianSummary(v,{c,name:i=>player(v,i),card,cardMark,again});
    const side=scores[0]===scores[1]?null:scores[0]>scores[1]?0:1;
    const winner=sideResult(c,v,side,i=>player(v,i));
    if(bg&&v.mode==='local')return '<section class="du-result panel bg-final" role="status"><h2>'+safe(winner)+'</h2>'+again+sharedSeats(v)+'</section>';
    const summary=player(v,0)+' '+b.result.points[0]+' · '+player(v,1)+' '+b.result.points[1];
    return '<section class="du-result panel" role="status"><h2>'+safe(winner)+'</h2><p>'+safe(summary)+'</p>'+again+'</section>';
  }
  function cardsTable(v) {
    const b=v.board, mine=b.turn===v.me&&!b.result&&!v.pendingMove;
    const four=b.players.length===4, seven=game==='sette', fishing=game==='scopa'||game==='scopone';
    const name=i=>v.mode==='local'?t('player',{n:i+1}):player(v,i);
    const stockIcon='<i aria-hidden="true"></i>';
    const stock='<span class="it-stock">'+(game==='briscola'?'':stockIcon)+safe(t('clStock'))+
      ' <b>'+(game==='briscola'?stockIcon:'')+b.stockCount+'</b></span>';
    const trump=game==='briscola'?'<span class="it-trump">'+safe(t('duTrump'))+cardMark(b.trump)+'</span>':'';
    const fan=n=>{
      const backs=Array.from({length:n},(_,i)=>
        '<i style="--tilt:'+((i-(n-1)/2)*Math.min(5,20/n))+'deg"></i>').join('');
      return '<span class="it-count" role="img" aria-label="'+safe(t('duCards')+' · '+format.format(n))+'">'+
        '<span class="it-backs" dir="ltr" aria-hidden="true">'+backs+'</span><b>'+n+'</b></span>';
    };
    function badge(i){
      const seat=v.seats.find(p=>p.id===b.players[i]),avatar=Number.isInteger(seat?.avatar)?seat.avatar:0;
      const bot=seat&&!seat.bot&&(seat.left||seat.online===false)&&v.mode!=='local';
      const label=safe(name(i)+(bot?' · '+c('bot'):''));
      const portrait='<i class="it-portrait" aria-hidden="true" style="--ax:'+((avatar%4)*100/3)+'%;--ay:'+(Math.floor(avatar/4)*100/3)+'%"></i>';
      return '<div class="it-seat">'+portrait+'<strong dir="auto" title="'+label+'">'+label+'</strong></div>';
    }
    function sevenScore(hand){
      // Never show a partial total alongside a face-down card.
      return hand.length&&hand.every(n=>n!=null)?'<strong class="it-total">'+format.format(halfValue(hand)/2)+'</strong>':'';
    }
    function peer(step){
      const i=(b.you+step)%4, partner=!seven&&step===2, active=b.turn===b.players[i];
      let rack,role='';
      if(seven){
        const cards=b.visibleHands[i];
        const state=b.bust[i]?c('sevenBust'):i===b.dealer?c('dealer'):b.stands[i]?'✓':'';
        role='<span class="it-role">'+safe(state)+'</span><b class="it-balance">'+b.totals[i]+'</b>';
        rack='<div class="du-cards it-shown" data-pile="seat-'+i+'" dir="ltr" style="--held:'+cards.length+'">'+cards.map(x=>card(x)).join('')+'</div>'+sevenScore(cards);
      }else{
        if(partner)role='<span class="it-role">'+safe(t('brPartner'))+'</span>';
        rack=fan(b.counts[i]);
      }
      return '<article class="it-player it-place-'+step+(active?' it-current':'')+(partner?' it-ally':'')+
        '" data-it-seat="'+i+'"'+(active?' aria-current="true"':'')+'><div class="it-player-name">'+badge(i)+role+'</div>'+rack+'</article>';
    }
    let table='', other='', footer='';
    // Seats advance anti-clockwise. Our partner stays opposite regardless of
    // who is hosting and which of the four seats is viewing the board.
    if(four)other=[3,2,1].map(peer).join('');
    if(seven){
      if(four){
        table='<div class="it-bank-center">'+stock+'<span>'+safe(c('dealer'))+' · <bdi>'+safe(name(b.dealer))+'</bdi></span></div>';
      }else{
        other='<div class="it-rail">'+badge(1-b.you)+(b.dealer!==b.you?'<span class="it-bank">'+safe(c('dealer'))+'</span>':'')+sevenScore(b.other)+stock+'</div>';
        table='<div class="du-cards du-trick" data-pile="other" style="--held:'+b.other.length+'">'+b.other.map(x=>card(x)).join('')+'</div>';
      }
      if(!b.result)footer='<div class="du-buttons">'+act('hit',c('hit'),'secondary',!mine||halfValue(b.hand)>=15)+act('stand',c('stand'),'primary',!mine)+'</div>';
    }else{
      if(!four)other='<div class="it-rail">'+badge(1-b.you)+fan(b.otherCount)+stock+trump+'</div>';
      if(fishing){
        const options=pick==null?[]:scopaCaptures(b.table,pick);
        // Every highlighted card can be tapped directly. Offer whole-capture
        // shortcuts as well when there are few choices and space for them.
        const shortcuts=options.length<=4&&!chosen.length;
        const possible=new Set(options.filter(set=>chosen.every(c=>set.includes(c))).flat());
        const cells=b.table.map(x=>card(x,pick!=null?'table-card':'',!possible.has(x),chosen.includes(x)));
        const empty=four&&!cells.length?'<span class="it-place" aria-hidden="true"></span>':'';
        table=group(t('duTable'),'<div class="du-cards du-table-cards" data-pile="table" style="--held:'+cells.length+'">'+cells.join('')+empty+'</div>');
        if(pick!=null){
          const choices=!shortcuts?'':options.map((set,i)=>'<button type="button" class="it-choice" data-capture="'+i+
            '" aria-label="'+safe(set.map(cardName).join(' + '))+'">'+set.map(cardMark).join(' + ')+'</button>').join('');
          footer='<div class="it-choices"><p>'+safe(t('duTake'))+'</p>'+choices+act('cancel-pick',t('cancel'))+'</div>';
        }else if(b.last){
          const last=b.last,summary=(last.take.length?last.take:[last.card]).map(cardMark).join(' + ');
          footer='<div class="it-receipt" role="status"><span>'+safe(last.sweep?t('duSweep')+'!':last.take.length?t('duLast'):t('duTable'))+
            ' · '+safe(name(last.player))+'</span><strong>'+summary+'</strong></div>';
        }
      }else{
        const last=b.last,live=b.table.length>0;
        const show=live?b.table:(last?.cards||[]);
        const caption=!live&&last?t('duLast')+' · '+name(last.player):t('duTable');
        const trick=show.map((x,j)=>{
          if(!four)return card(x);
          const i=live?b.tableSeats[j]:(last.lead+j)%4,won=!live&&last.player===i;
          const label=safe(name(i));
          return '<span class="it-played'+(won?' it-taker':'')+'" data-it-by="'+i+'">'+card(x)+
            '<small dir="auto" title="'+label+'">'+label+'</small></span>';
        }).join('');
        table=group(caption,'<div class="du-cards du-trick" dir="ltr" data-pile="table">'+(trick||'<span class="it-place" aria-hidden="true"></span>')+'</div>');
        if(last?.drawn.length)footer='<p class="du-last">'+safe(t('duDrawn'))+' · '+
          last.drawn.map((x,i)=>'<bdi>'+safe(name(i))+'</bdi> '+cardMark(x)).join(' / ')+'</p>';
      }
    }
    const legal=game==='tressette'?trickChoices(game,b.hand,b.table[0]):b.hand;
    const hand=b.hand.map(x=>seven?card(x):card(x,'play-card',!mine||!legal.includes(x),x===pick)).join('');
    const handName=c('yours')+(seven?' · '+format.format(halfValue(b.hand)/2)+(b.dealer===b.you?' · '+c('dealer'):''):'');
    const turn=b.result?'':v.pendingMove?c('pending'):b.turn===v.me?c('yourTurn'):c('turn',{name:name(b.players.indexOf(b.turn))});
    const turnLabel=b.result?'':'<span class="it-turn" role="status"><i aria-hidden="true"></i>'+safe(turn)+'</span>';
    const team=b.you%2;
    const sweeps=fishing?'<span class="it-sweeps">'+safe(t('duSweep'))+' <b>'+b.sweeps[team]+' · '+b.sweeps[1-team]+'</b></span>':'';
    const status=four&&!seven&&game!=='tressette'?'<div class="it-info">'+(game==='scopone'?'':stock)+trump+sweeps+'</div>':'';
    const own=!hand&&b.result?'':'<section class="it-hand"><div class="it-handname"><h3>'+safe(handName)+'</h3>'+turnLabel+'</div>'+
      '<div class="du-cards du-hand'+(b.hand.length>5?' it-many':'')+'" data-pile="hand" style="--held:'+b.hand.length+'">'+hand+'</div>'+(seven?footer:'')+'</section>';
    return '<div class="du-felt it-felt it-'+game+(four?' it-four':'')+(b.result?' it-ended':'')+'">'+other+
      '<div class="it-center">'+status+table+'</div>'+(footer&&!seven?'<div class="it-actionstrip">'+footer+'</div>':'')+own+'</div>';
  }
  function sharedSeats(v){
    const b=v.board,own=b.players.indexOf('p0');
    return '<div class="bg-shared"'+(b.result?'':' role="status" aria-atomic="true"')+'>'+
      [own,1-own].map(i=>{
        const active=b.turn===b.players[i],label=player(v,i),color=t(i?'chBlack':'chWhite');
        return '<div class="bg-seat" data-bg-seat="'+b.players[i]+'" '+(active?'aria-current="true"':b.result?.points[i]?'data-win':'')+'>'+
          '<i aria-hidden="true" class="du-player-dot '+(i?'dark':'ivory')+'"></i>'+
          '<span><b>'+safe(label)+'</b><small>'+safe(color)+'</small></span>'+
          (b.result?'<strong aria-label="'+safe(c('points')+' '+b.result.points[i])+'">'+format.format(b.result.points[i])+'</strong>':active?'<span class="sr">'+safe(c('turn',{name:label}))+'</span>'+icon('play',15):'')+'</div>';
      }).join('')+'</div>';
  }
  function bgTable(v,turn){
    // Keep the board, each bar stack and the off counters in the same
    // place on a shared phone. Only the point labels follow the active side.
    const b=v.board, shared=v.mode==='local',own=shared?b.players.indexOf('p0'):b.you, mine=b.turn===v.me&&!b.result&&!v.pendingMove, all=mine?b.moves:[];
    const perspective=shared&&b.result?b.off.indexOf(15):b.you;
    const moves=filter==null?all:all.filter(m=>m.die===filter);
    const starts=new Set(moves.map(m=>m.from)), ends=new Set(moves.filter(m=>m.from===origin).map(m=>m.to));
    function point(number,upper){
      const i=pointIndex(number,own),n=b.board[i],count=Math.abs(n);
      const chips=Array.from({length:Math.min(count,5)},(_,j)=>'<i class="du-check '+(n>0?'ivory':'dark')+'">'+(j===4&&count>5?count:'')+'</i>').join('');
      const distance=own===perspective?number:25-number;
      const name=distance+(count?' · '+player(v,n>0?0:1)+' × '+count:'');
      return '<button type="button" data-point="'+i+'" aria-label="'+safe(name)+'" aria-pressed="'+(origin===i)+'" class="du-point '+(upper?'upper':'lower')+
        (number%2?' odd':'')+(starts.has(i)?' du-source':'')+(ends.has(i)?' du-dest':'')+'"><small>'+distance+'</small><span>'+chips+'</span></button>';
    }
    function bar(upper){
      const side=upper?1-own:own, count=b.bar[side];
      if(!count)return '<div class="du-spine" aria-hidden="true"></div>';
      const label=safe([t('duBar'),player(v,side),t(side?'chBlack':'chWhite'),count].join(' · '));
      const chips=Array.from({length:Math.min(count,5)},(_,i)=>
        '<i aria-hidden="true" class="du-check '+(side?'dark':'ivory')+'">'+(i===4&&count>5?count:'')+'</i>').join('');
      const anchor=upper?'away':'home';
      const pile=side!==b.you?'<span class="bg-bar-stack '+anchor+'" role="img" aria-label="'+label+'">'+chips+'</span>':
        '<button type="button" class="bg-bar-stack '+anchor+'" data-bar-entry aria-label="'+label+'" aria-pressed="'+(origin===BAR)+
        '" '+(starts.has(BAR)?'':'disabled')+'>'+chips+'</button>';
      return '<div class="du-spine" data-bar-side="'+side+'">'+pile+'</div>';
    }
    const row=(indices,upper)=>'<div class="du-bg-row">'+indices.map((i,k)=>(k===6?bar(upper):'')+point(i+1,upper)).join('')+'</div>';
    const top=Array.from({length:12},(_,i)=>i+12), bottom=Array.from({length:12},(_,i)=>11-i);
    function counter(label,values){
      return '<span class="du-counter-label">'+safe(label)+'</span><span class="du-counter-values">'+
        [own,1-own].map(i=>'<span class="du-counter" aria-label="'+safe(player(v,i)+' '+values[i])+'"><i aria-hidden="true" class="du-player-dot '+
          (i===0?'ivory':'dark')+'"></i>'+values[i]+'</span>').join('')+'</span>';
    }
    const roll=act('roll',t('duRoll'),'primary');
    const status=b.result?'':shared?sharedSeats(v):'<div class="du-bg-status"><p class="du-turn" role="status">'+
      '<i class="du-player-dot '+(b.turn===b.players[0]?'ivory':'dark')+'"></i>'+safe(turn)+'</p>'+
      '<span class="du-score">'+[own,1-own].map(i=>'<span class="bg-score-player"><i class="du-player-dot '+
        (i?'dark':'ivory')+'" role="img" aria-label="'+safe(t(i?'chBlack':'chWhite'))+'"></i><bdi>'+safe(player(v,i))+
        '</bdi> '+b.totals[i]+'</span>').join('')+'</span></div>';
    return '<div class="du-bg-game">'+status+
      '<div class="du-bg-board" dir="ltr">'+row(top,true)+row(bottom,false)+'</div>'+
      (shared&&b.result?'':diceTray(b,mine,filter,roll))+
      (b.passed!=null?'<p class="du-pass" role="status">'+safe(player(v,b.passed)+' · '+t('duBlocked'))+'</p>':'')+
      '<div class="du-bg-controls">'+
      '<button data-point="'+BAR+'" class="secondary" aria-pressed="'+(origin===BAR)+'" '+(starts.has(BAR)?'':'disabled')+'>'+counter(t('duBar'),b.bar)+'</button>'+
      '<button data-point="'+OFF+'" class="'+(ends.has(OFF)?'primary':'secondary')+'" '+(ends.has(OFF)?'':'disabled')+'>'+counter(t('duOff'),b.off)+'</button></div></div>';
  }
  function bgHeader(){
    const leave=c(view.mode==='host'&&view.me===view.host?'close':'leave');
    return '<header class="du-heading du-bg-heading"><h1>'+safe(t(game))+'</h1><div>'+
      '<button data-du="rules" aria-label="'+safe(t('rules'))+'">'+icon('info',21)+'</button>'+
      '<button data-du="leave" aria-label="'+safe(leave)+'">'+icon('close',21)+'</button></div></header>';
  }
  function board(v){
    if(naval)v=fleet.view;
    const b=v.board, turn=b.turn===v.me?c('yourTurn'):c('turn',{name:opponentName(v,b.turn)});
    const title=c('hand',{n:b.number});
    const four=b.players.length===4;
    const chips=four?(game==='sette'?[c('points')+' · '+b.totals[b.you]]:
      [t('brUs')+' '+b.totals[b.you%2],t('brThem')+' '+b.totals[1-b.you%2]]):
      b.totals.map((n,i)=>player(v,i)+' '+n);
    const away=!four&&['host','guest'].includes(v.mode)&&v.seats.find(p=>!p.bot&&p.id!==v.me&&!p.online);
    const note=away?'<div class="du-disconnect" role="status">'+safe(t(away.left?'duLeft':'wifiRetry'))+
      (away.left&&v.me===v.host?act('reopen',t('duReopen')):'')+'</div>':'';
    if(chess)return note+chess.render(v,player);
    if(naval){
      const turnText=v.mode==='local'?t('player',{n:b.you+1}):turn;
      return note+(b.result?outcome(v):'')+fleet.render(v,turnText);
    }
    if(bg)return note+(b.result?outcome(v):'')+bgTable(v,turn);
    if(b.result)return note+outcome(v);
    return '<div class="du-score'+(four?' it-four-score':'')+'"><span>'+safe(title)+'</span><span>'+safe(chips.join(' · '))+'</span></div>'+note+cardsTable(v);
  }
  function draw(){
    if(!alive)return;
    const leave=view?tableAction('leave',c(view.mode==='host'&&view.me===view.host?'close':'leave'),'close'):'';
    const active=document.activeElement;
    const attrs=bg?['data-die','data-point','data-bar-entry','data-side','data-du']:chess?['data-square','data-level','data-side','data-du','data-chess']:naval?['data-cell','data-ship','data-inspect','data-fleet','data-du']:['data-it-review','data-du'];
    const attr=active?.matches(':focus-visible')&&attrs.find(key=>active.hasAttribute(key));
    const focus=attr?'['+attr+'="'+CSS.escape(active.getAttribute(attr))+'"]:not(:disabled)':null;
    if(naval && !view?.board)fleet.idle();
    const home=chess&&view?.board?'<a class="ch-home" href="#home" aria-label="'+safe(t('home'))+'">'+icon('home',19)+'</a>':'';
    const header=bg&&view?.board?bgHeader():!view?'':'<header class="du-heading"><h1>'+home+safe(t(titleKey))+'</h1><div>'+tableAction('rules',t('rules'),'info')+leave+'</div></header>';
    root.innerHTML='<section class="du-layout'+(chess?' chess-room':naval?' nav-room':motion?' italian-room':'')+'">'+header+
      (view?(view.board?(concealed?passScreen(view):board(view)):waiting(view)):entry())+(error?'<p class="du-error" role="status">'+safe(error)+'</p>':'')+'</section>';
    chess?.mounted();
    if(focus)root.querySelector(focus)?.focus({preventScroll:true});
  }
  function message(err){
    if(!err)return '';
    if(err==='minSeats')return c('minSeats');
    if(err==='room-full')return t('duFull');
    if(err==='room-closed'||err==='already-started')return t('wifiExpired');
    if(view && ['host','guest'].includes(view.mode))return t('wifiRetry');
    if(err==='wifi-unavailable')return t('nvWifiOff');
    return c('offline');
  }
  function onChange(next,err){
    if(!alive)return;
    const key=JSON.stringify([next,err]);
    if(key===previous)return;
    const fresh=next?.board && (dealing || view!==null) &&
      (view?.board?.number!==next.board.number || (bg && !!view?.board?.result && next.board.opening));
    if(next?.board)dealing=false;
    if(next?.rev!==previousRev){pick=null;chosen=[];origin=null;filter=null;previousRev=next?.rev;}
    fleet?.update(next);
    const bgChanged=bg && next?.board && (fresh || (view?.board && next.rev!==view.rev));
    const rolled=bgChanged && (fresh || !view.board.dice.length);
    const hit=bgChanged&&!fresh&&bgPanel.capture(view.board,next.board);
    if(bgChanged)playBoardSound(game,rolled?'roll':'step');
    // Never mount the incoming hand or a deal animation before the device
    // has been passed. Hitting twice in the same seat needs no second reveal.
    const old=view;
    if(motion){
      const privateTurn=next?.mode==='local'&&next.board&&!next.board.result;
      concealed=!!privateTurn&&(concealed||!old?.board||!!old.board.result||old.me!==next.me||fresh);
    }
    const before=motion && !concealed && next?.board && (fresh||old?.rev!==next.rev)?motion.frame():null;
    chess?.update(next,old);
    previous=key;view=next;error=nearbyError(err)??message(err);draw();
    if(motion&&!!old?.board?.result!==!!next?.board?.result){
      if(dialog.open&&dialog.querySelector('.it-open-pile'))dialog.close();
      window.scrollTo(0,0);
    }
    if(bg&&next?.mode==='local'&&old?.board&&!!old.board.result!==!!next.board?.result)window.scrollTo(0,0);
    if(rolled)rollDice(root);
    if(hit)hit();
    if(before)motion.present(before,old,next,fresh);
  }
  async function send(move){
    if(concealed||!view?.board||view.board.turn!==view.me||view.pendingMove||busy)return;
    busy=true;try{await session.command('move',move,view.rev);}finally{busy=false;}
  }
  async function click(e){
    const btn=e.target.closest('button');
    if(!btn||btn.disabled||busy)return;
    const k=btn.dataset.du,b=view?.board;
    if(motion&&b?.result&&btn.hasAttribute('data-it-review')){
      openItalianPile(b,Number(btn.dataset.itReview),i=>player(view,i),card);
      return;
    }
    if(motion&&btn.dataset.players&&!view){
      nickname=root.querySelector('[data-nick]')?.value??nickname;
      seats=Number(btn.dataset.players);save(game+'.players',String(seats));draw();return;
    }
    if(btn.dataset.itPartner&&view?.phase==='waiting'){
      await session.command('partner',{id:btn.dataset.itPartner},view.rev);return;
    }
    if(k==='reveal'&&concealed){concealed=false;draw();return;}
    if(bg&&!view&&bgPanel.select(btn))return;
    if(chess && chess.click(btn))return;
    if(naval && await fleet.click(btn,view,send))return;
    if(btn.hasAttribute('data-play-card')&&b?.turn===view.me){
      const cardId=Number(btn.dataset.playCard);
      if(game==='scopa'||game==='scopone'){
        const choices=scopaCaptures(b.table,cardId);
        if(choices.length>1){pick=pick===cardId?null:cardId;chosen=[];draw();return;}
        await send({type:'card',card:cardId,take:choices[0]||[]});
      }else await send({type:'card',card:cardId});
      return;
    }
    if(btn.hasAttribute('data-capture') && pick!=null && b?.turn===view.me){
      const take=scopaCaptures(b.table,pick)[Number(btn.dataset.capture)];
      if(take)await send({type:'card',card:pick,take});
      return;
    }
    if(btn.hasAttribute('data-table-card')&&pick!=null){
      const id=Number(btn.dataset.tableCard);
      chosen=chosen.includes(id)?chosen.filter(c=>c!==id):[...chosen,id];
      const match=scopaCaptures(b.table,pick).find(set=>set.length===chosen.length&&set.every(c=>chosen.includes(c)));
      if(match)await send({type:'card',card:pick,take:match});else draw();
      return;
    }
    if(btn.hasAttribute('data-die')&&b){
      const value=Number(btn.dataset.die);
      filter=filter===value?null:value;
      if(filter!==null && !b.moves.some(m=>m.from===origin && m.die===filter))origin=null;
      draw();return;
    }
    if(bg&&(btn.hasAttribute('data-point')||btn.hasAttribute('data-bar-entry'))&&b?.turn===view.me){
      const point=btn.hasAttribute('data-bar-entry')?BAR:+btn.dataset.point, options=b.moves.filter(m=>filter==null||m.die===filter);
      const move=options.find(m=>m.from===origin&&m.to===point);
      if(move){await send({type:'step',...move});return;}
      origin=origin!==point&&options.some(m=>m.from===point)?point:null;draw();return;
    }
    if(k==='rules'){rules();return;}
    if(k==='cancel-pick'){pick=null;chosen=[];draw();return;}
    if(['hit','stand','roll'].includes(k)){await send({type:k});return;}
    if(k==='network-back'){nickname=root.querySelector('[data-nick]')?.value??nickname;net.reset();error='';previous=null;draw();return;}
    if(k==='wifi'){if(await net.choose())draw();return;}
    if(k==='paste'){pasteInvite();return;}
    if(k==='copy'){
      const input=root.querySelector('[data-inv]');
      try{await navigator.clipboard.writeText(input.value);btn.textContent=c('copied');}
      catch{input.select();if(document.execCommand('copy'))btn.textContent=c('copied');}
      return;
    }
    if(k==='share'){await shareInvite(view.invite).catch(()=>{});return;}
    if(k==='leave'){
      const panel=openSheet(c('confirmLeave'),'<div class="du-buttons">'+act('no',t('cancel'))+act('yes',c('yes'),'primary')+'</div>');
      panel.querySelector('[data-du=no]').onclick=()=>dialog.close();
      panel.querySelector('[data-du=yes]').onclick=async()=>{dialog.close();net.reset();fleet?.forget();await session.command('leave');if(invite)location.hash='#home';};
      return;
    }
    busy=true;
    try{
      if(['solo','local','host','join'].includes(k)){
        if(motion)prepareCardAudio('napoletane');
        dealing=k==='solo'||(bg&&k==='local');
        nickname=(root.querySelector('[data-nick]')?.value??nickname).trim().slice(0,24);
        if(nickname)try{localStorage.setItem('lunaria.cards.nickname',nickname);}catch{}
        await session.start(k==='join'?'guest':k,nickname||'Luna',k==='solo'?1:0,
          {...net.options,...(motion?{players:seats}:bg?bgPanel.options():chess?.options())});
      }else if(['start','next','rematch','reopen'].includes(k))await session.command(k,null,view.rev);
    }finally{busy=false;}
  }
  session=openCards(game,invite,onChange);onChange(session.view(),'');root.addEventListener('click',click);
  if(fleet)root.addEventListener('keydown',fleet.keys);
  return ()=>{alive=false;root.removeEventListener('click',click);session.dispose();
    motion?.dispose();
    chess?.dispose();
    if(fleet){root.removeEventListener('keydown',fleet.keys);fleet.dispose();}
    if(bg||naval||chess)stopGameSounds(game);
  };
}

