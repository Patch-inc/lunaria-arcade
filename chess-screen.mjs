import {gameEntry} from './arcade-covers.mjs';
import {openGuide} from './guide-shell.mjs';
import {root,t,safe,icon,read,save,openSheet,dialog,optionButtons} from './ui.mjs';
import {playBoardSound} from './game-audio.mjs';
import {sideResult} from './cards-i18n.mjs';

const types='KQBNRP';
const files='abcdefgh';
const squareName=i=>files[i%8]+(8-Math.floor(i/8));
const side=piece=>piece===piece.toUpperCase()?0:1;
const colour=p=>t(p?'chBlack':'chWhite');
const nameOf=piece=>t('chPieces').split('|')[types.indexOf(piece.toUpperCase())];
function pieceImage(piece) {
  if(!piece)return '';
  const column=types.indexOf(piece.toUpperCase());
  return '<i class="ch-man" aria-hidden="true" style="--column:'+column+';--row:'+side(piece)+'"></i>';
}
function mode(action,label,symbol,primary=false){
  return '<button class="ch-mode'+(primary?' ch-play':'')+'" data-du="'+action+'">'+icon(symbol,20)+
    '<span>'+safe(label)+'</span>'+icon('next',16)+'</button>';
}
function rules(){
  const examples=[...types].map(piece=>{
    let cells='';
    for(let i=0;i<25;i++){
      const x=Math.abs(i%5-2),y=Math.abs(Math.floor(i/5)-2);
      const straight=x===0||y===0, diagonal=x===y;
      const reaches={K:Math.max(x,y)===1,Q:straight||diagonal,B:diagonal,N:x*y===2,R:straight,P:i===7};
      const mark=i===12?'center':piece==='P'&&(i===6||i===8)?'take':reaches[piece]?'go':'';
      cells+='<i class="'+mark+'">'+(i===12?pieceImage(piece):'')+'</i>';
    }
    return '<div><div class="ch-diagram" aria-hidden="true">'+cells+'</div>'+safe(nameOf(piece))+'</div>';
  }).join('');
  openGuide('chess',null,'<p>'+safe(t('duRule_chess'))+'</p><div class="ch-examples">'+examples+'</div><p>'+safe(t('chSpecial'))+'</p>');
}

export function chessScreen(redraw,send,c){
  const stored=Number(read('chess.level','1'));
  let level=[0,1,2].includes(stored)?stored:1,black=read('chess.side')==='1';
  let view=null,selected=null,flipped=false,drag=null,animation=null,skipClick=false,dropped=null;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cell=i=>root.querySelector('[data-square="'+i+'"]');
  const canPlay=()=>view?.board && view.me===view.board.turn && !view.pendingMove && !view.board.result;
  const movable=i=>canPlay()&&view.board.moves.some(m=>m.from===i);
  function lobby({invite,net,nickname}){
    let choices;
    if(net.selected||invite){
      const name='<label class="du-link">'+safe(c('name'))+'<input data-nick maxlength="24" autocomplete="off" placeholder="Luna" value="'+safe(nickname)+'"></label>';
      choices=name+(invite?mode('join',c('join'),'wifi',true):
        '<p>'+safe(net.help)+'</p>'+(net.canHost?mode('host',net.host,'wifi',true):'')+
        mode(net.action,net.join,'people')+'<button class="ch-back" data-du="network-back">'+icon('back',16)+safe(t('back'))+'</button>');
    }else{
      const sides=[0,1].map(p=>'<button data-side="'+p+'" aria-pressed="'+(Number(black)===p)+'">'+
        pieceImage(p?'k':'K')+safe(colour(p))+'</button>').join('');
      choices='<div class="ch-options"><h2>'+safe(t('difficulty'))+'</h2>'+
        optionButtons([0,1,2].map(n=>[n,t('level'+(n+1))]),level,'data-level')+
        '<div class="ch-sides">'+sides+'</div></div>'+
        mode('solo',c('solo'),'stars',true)+mode('local',t('nvLocal'),'people')+mode('wifi',net.title,'wifi');
    }
    return gameEntry('chess',choices,'data-du="rules"',{classes:'ch-choices'});
  }
  function update(next,old){
    const board=next?.board,before=old?.board;
    if(!before||!board||next.rev!==old.rev){
      cancelDrag();selected=null;
      if(!before||!board||!board.history.length)flipped=next?.mode!=='local'&&board?.you===1;
      if(board?.last && before && board.history.length===before.history.length+1){
        animation={...board.last,settle:dropped===board.last.to};
        dropped=null;
        playBoardSound('chess',board.last.capture?'capture':'step');
      }
    }
    view=next;
  }
  function render(v,player){
    const b=v.board;
    const turn=b.players.indexOf(b.turn);
    const bottom=Number(flipped);
    const label=p=>v.mode==='local'?colour(p):v.mode==='solo'&&p!==b.you?t('level'+(b.level+1)):player(v,p);
    function rail(p){
      const captured=b.captured.filter(man=>side(man)!==p).map(pieceImage).join('');
      const status=b.check?t('chCheck'):v.mode==='local'?t('player',{n:p+1}):p===b.you?c('yourTurn'):c('turn',{name:label(p)});
      const active=turn===p&&!b.result;
      const name=label(p);
      return '<div class="ch-rail'+(active?' active':'')+'">'+
        '<span class="ch-side" aria-label="'+safe(colour(p))+'">'+pieceImage(p?'k':'K')+'</span>'+
        '<strong dir="auto">'+safe(name)+'</strong><span class="ch-taken">'+captured+'</span>'+
        (active?'<span class="ch-status'+(b.check?' check':'')+'" role="status">'+safe(status)+'</span>':'')+'</div>';
    }
    let cells='';
    const focus=selected??b.moves[0]?.from??(flipped?7:56);
    const starts=new Set(b.moves.map(m=>m.from));
    const checked=b.check?(b.history.length%2?'k':'K'):'';
    for(let n=0;n<64;n++){
      const i=flipped?63-n:n,man=b.board[i],pos=squareName(i);
      const last=b.last&&(b.last.from===i||b.last.to===i);
      const classes=['ch-cell',(i%8+Math.floor(i/8))%2?'dark':'light',last?'last':'',man&&man===checked?'checked':''];
      const description=man?pos+' · '+nameOf(man)+' · '+colour(side(man)):pos;
      cells+='<button type="button" class="'+classes.join(' ')+'" data-square="'+i+'" tabindex="'+(i===focus?0:-1)+
        '" aria-label="'+safe(description)+'"'+(canPlay()&&starts.has(i)?' data-movable':'')+'>'+
        (n%8===0?'<small class="ch-rank">'+pos[1]+'</small>':'')+(n>=56?'<small class="ch-file">'+pos[0]+'</small>':'')+pieceImage(man)+'</button>';
    }
    const result=b.result;
    let message='';
    if(result){
      const desc=sideResult(c,v,result.winner,label);
      message='<div class="ch-result" role="status"><div><strong>'+safe(t('chEnd_'+result.reason))+'</strong><span>'+safe(desc)+'</span></div>'+
        (v.me===v.host?'<button class="primary" data-du="rematch">'+safe(c('rematch'))+'</button>':'<span>'+safe(c('wait'))+'</span>')+'</div>';
    }
    const recent=b.history.slice(-4).map((move,j)=>{
      const index=Math.max(0,b.history.length-4)+j;
      return (index%2?'':(index/2+1)+'. ')+safe(move);
    }).join(' ');
    const log='<button data-chess="history" '+(b.history.length?'':'disabled')+'><span>'+safe(t('prMoves'))+
      '</span><bdi dir="ltr">'+recent+'</bdi>'+icon('next',16)+'</button>';
    const controls='<div class="ch-tools"><button data-chess="flip">'+icon('restart',17)+safe(t('chFlip'))+'</button>'+
      (canPlay()?'<button data-chess="resign">'+safe(t('chResign'))+'</button>':'')+'</div>';
    return '<div class="ch-game">'+message+rail(1-bottom)+'<div class="ch-frame"><div class="ch-board" dir="ltr">'+cells+'</div></div>'+
      rail(bottom)+'<div class="ch-log">'+log+'</div>'+controls+'</div>';
  }
  function highlight(){
    if(!view?.board)return;
    const options=view.board.moves.filter(m=>m.from===selected);
    for(const node of root.querySelectorAll('[data-square]')){
      const i=+node.dataset.square,legal=options.some(m=>m.to===i);
      node.classList.toggle('picked',i===selected);
      node.classList.toggle('target',legal);
      const passant=i===view.board.ep&&view.board.board[selected]?.toLowerCase()==='p';
      node.classList.toggle('take',legal&&(!!view.board.board[i]||passant));
      node.setAttribute('aria-pressed',String(i===selected));
    }
  }
  function mounted(){
    if(drag)cancelDrag();
    if(selected!=null)highlight();
    if(!animation)return;
    const {from,to,piece,settle}=animation;
    animation=null;
    if(reduced.matches)return;
    function slide(start,end){
      const src=cell(start),dest=cell(end)?.querySelector('.ch-man');
      if(!src||!dest)return;
      if(settle&&end===to){
        dest.animate([{transform:'translateY(-10%) scale(1.13)'},{transform:'none'}],{duration:165,easing:'ease-out'});
        return;
      }
      const a=src.getBoundingClientRect(),b=cell(end).getBoundingClientRect();
      dest.animate([{transform:'translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px)'},{transform:'translate(0,0)'}],
        {duration:255,easing:'cubic-bezier(.2,.72,.24,1)'});
    }
    slide(from,to);
    if(piece?.toLowerCase()==='k'&&Math.abs(to-from)===2)slide(to>from?from+3:from-4,(from+to)/2);
  }
  function play(from,to){
    if(!canPlay())return false;
    const options=view.board.moves.filter(m=>m.from===from&&m.to===to);
    if(!options.length)return false;
    if(options.length===1){send(options[0]);return true;}
    const revision=view.rev;
    const buttons=options.map((m,i)=>{
      const man=view.board.you?m.promotion:m.promotion.toUpperCase();
      return '<button data-promote="'+i+'">'+pieceImage(man)+safe(nameOf(man))+'</button>';
    });
    const panel=openSheet(t('chPromote'),'<div class="ch-promote">'+buttons.join('')+'</div>');
    panel.querySelector('.ch-promote').onclick=e=>{
      const btn=e.target.closest('[data-promote]');
      if(!btn)return;
      dialog.close();
      if(view?.rev===revision)send(options[Number(btn.dataset.promote)]);
    };
    return true;
  }
  function click(btn){
    if(btn.hasAttribute('data-level')){
      level=+btn.dataset.level;save('chess.level',String(level));redraw();return true;
    }
    if(btn.hasAttribute('data-side')){
      black=btn.dataset.side==='1';save('chess.side',btn.dataset.side);redraw();return true;
    }
    if(btn.hasAttribute('data-square')){
      if(!canPlay())return true;
      const to=Number(btn.dataset.square);
      if(selected!=null&&play(selected,to))return true;
      selected=selected!==to&&movable(to)?to:null;
      highlight();return true;
    }
    const key=btn.dataset.chess;
    if(key==='flip'){flipped=!flipped;redraw();return true;}
    if(key==='history'){
      const rows=view.board.history.map((move,i)=>(i%2?'':'<b>'+(i/2+1)+'.</b>')+'<span>'+safe(move)+'</span>');
      openSheet(t('prMoves'),'<div class="ch-record" dir="ltr">'+rows.join('')+'</div>');return true;
    }
    if(key==='resign'){
      const panel=openSheet(t('chAsk'),'<div class="du-buttons"><button class="secondary" data-cancel>'+safe(t('cancel'))+
        '</button><button class="primary" data-resign>'+safe(t('chResign'))+'</button></div>');
      panel.querySelector('[data-cancel]').onclick=()=>dialog.close();
      panel.querySelector('[data-resign]').onclick=()=>{dialog.close();send({type:'resign'});};
      return true;
    }
    return false;
  }
  function resetClick(){skipClick=false;}
  function down(e){
    if(!view?.board)return;
    const node=e.target.closest('[data-movable]');
    if(!node||!e.isPrimary||e.button!==0||drag||!canPlay())return;
    drag={node,id:e.pointerId,x:e.clientX,y:e.clientY,from:+node.dataset.square};
    node.setPointerCapture(e.pointerId);
  }
  function hover(e){
    return document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.ghost){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;
      selected=drag.from;highlight();
      drag.ghost=drag.node.querySelector('.ch-man').cloneNode();
      drag.ghost.classList.add('ch-ghost');
      drag.ghost.style.width=drag.node.clientWidth*1.22+'px';
      drag.node.classList.add('lifting');
      root.append(drag.ghost);
    }
    drag.ghost.style.left=e.clientX+'px';
    drag.ghost.style.top=(e.clientY-(e.pointerType==='touch'?21:0))+'px';
    drag.over?.classList.remove('over');
    drag.over=hover(e);
    drag.over?.classList.add('over');
  }
  function cancelDrag(){
    if(!drag)return;
    const {node,ghost,over,id}=drag;
    drag=null;
    ghost?.remove();over?.classList.remove('over');node.classList.remove('lifting');
    if(node.hasPointerCapture(id))node.releasePointerCapture(id);
  }
  function up(e){
    if(!e.isPrimary||e.button!==0)return;
    const node=e.target.closest('[data-square]');
    if(drag&&drag.id!==e.pointerId)return;
    const {from,ghost}=drag||{};
    cancelDrag();
    if(ghost){
      skipClick=true;
      const target=hover(e);
      if(target){
        const to=Number(target.dataset.square);
        dropped=to;
        if(!play(from,to))dropped=null;
      }
    }else if(node&&e.pointerType==='touch'){
      // WebView can omit the first compatibility click immediately after a drag.
      skipClick=true;
      click(node);
    }
  }
  function suppress(e){
    if(skipClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();skipClick=false;}
  }
  function lost(e){
    if(e.pointerId===drag?.id&&(e.type!=='lostpointercapture'||e.target===drag.node))cancelDrag();
  }
  function keys(e){
    const node=e.target.closest('[data-square]');
    if(!node)return;
    if(e.key==='Escape'){selected=null;highlight();return;}
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
    if(!delta)return;
    e.preventDefault();
    const i=+node.dataset.square,j=i+(flipped?-delta:delta);
    if(j<0||j>63||Math.abs(i%8-j%8)>1)return;
    node.tabIndex=-1;cell(j).tabIndex=0;cell(j).focus({preventScroll:true});
  }
  const events={pointerdown:down,pointermove:move,pointerup:up,pointercancel:lost,lostpointercapture:lost,keydown:keys};
  for(const [event,listener] of Object.entries(events))root.addEventListener(event,listener);
  document.addEventListener('pointerdown',resetClick,true);
  document.addEventListener('click',suppress,true);
  function dispose(){
    cancelDrag();
    for(const [event,listener] of Object.entries(events))root.removeEventListener(event,listener);
    document.removeEventListener('pointerdown',resetClick,true);
    document.removeEventListener('click',suppress,true);
  }
  return {lobby,rules,render,click,update,mounted,dispose,options:()=>({level,black})};
}
