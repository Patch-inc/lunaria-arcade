import {openQuickGuide} from './guide-shell.mjs';
import {root,t,safe,locale,icon,button,openSheet,dialog,read,save,say} from './ui.mjs';
import {SIZE,MODES,SHAPES,canPlay,project,play,isOver,newRound,validRound} from './prisma-core.mjs';
import {gripFor,dragTarget,dragPose,tapTarget} from './prisma-placement.mjs';
import {puzzleMenu} from './sudoku-menu.mjs';
import {unlockAudio,playPrismaSound} from './game-audio.mjs';

const modeNames = {easy:'prEasy',normal:'prNormal',hard:'prHard'};
const stateKey = mode => 'prisma.round.'+mode;
const clamp = (value,low,high) => Math.max(low,Math.min(high,value));

function stored(mode) {
  try {
    const data=JSON.parse(read(stateKey(mode),'null'));
    const best=Number.isSafeInteger(data?.best) && data.best>0 ? data.best : 0;
    return {round:validRound(data?.round,mode)?data.round:null,best};
  } catch { return {round:null,best:0}; }
}

function miniShape(piece) {
  const shape=SHAPES.get(piece.shape);
  const tiles=shape.cells.map(({x,y})=>
    '<i class="ps-stone" data-tone="'+piece.color+'" style="grid-column:'+(x+1)+';grid-row:'+(y+1)+'">'+
    (x===shape.anchor.x&&y===shape.anchor.y?'<b></b>':'')+'</i>');
  return '<span class="ps-mini" aria-hidden="true" dir="ltr" style="--w:'+shape.w+';--h:'+shape.h+'">'+tiles.join('')+'</span>';
}

function gridRows() {
  return Array.from({length:SIZE},(_,row)=>'<div class="ps-row" role="row">'+
    Array.from({length:SIZE},(_,col)=>'<button type="button" class="ps-cell" role="gridcell" tabindex="-1" data-i="'+(row*SIZE+col)+'"><i class="ps-stone" aria-hidden="true"></i></button>').join('')+'</div>').join('');
}

let selectedMode;
export function preferredPrismaMode() {
  const storedMode=selectedMode??read('prisma.mode');
  return MODES.includes(storedMode) ? storedMode : null;
}
export function prismaMenu(start) {
  puzzleMenu('prTitle', [
    {key:'ps-mode',label:'difficulty',options:MODES.map(m=>[m,t(modeNames[m])]),value:preferredPrismaMode()??'normal'}
  ], mode=>{selectedMode=mode;save('prisma.mode',mode);start();});
}
export function prismaScreen(changeMode) {
  const mode=preferredPrismaMode()??'normal';
  let round,best,over,selected=null,focusIndex=0,drag=null,hover=null,trail=[],timer;
  const formatter=new Intl.NumberFormat(locale);
  const fmt=n=>formatter.format(n);
  const labels = key => safe(t(key));
  root.innerHTML='<section class="ps-layout">'+
    '<header class="ps-head"><div class="ps-brandmark">'+icon('prisma',28)+'</div><h1>'+labels('prTitle')+'</h1><div class="ps-actions">'+
    button(t('rules'),'info','data-ps-help aria-haspopup="dialog"')+button(t('prRestart'),'restart','data-ps-restart aria-haspopup="dialog"')+'</div></header>'+
    '<button type="button" class="ps-mode-link" aria-haspopup="dialog" aria-controls="sheet">'+labels('difficulty')+' · '+labels(modeNames[mode])+' ▾</button>'+
    '<div class="ps-play"><div class="ps-scores">'+[['prScore','score'],['prBest','best'],['prCombo','combo']].map(([label,id])=>
      '<div class="ps-metric"><span>'+labels(label)+'</span><strong data-ps="'+id+'"></strong></div>').join('')+'</div>'+
    '<div class="ps-frame"><div class="ps-grid" role="grid" aria-label="'+labels('prBoard')+'" aria-rowcount="8" aria-colcount="8" dir="ltr">'+gridRows()+'</div>'+
      '<div class="ps-result" hidden><div><span class="ps-result-symbol">'+icon('prisma',24)+'</span><h2>'+labels('prEnd')+'</h2><p></p><button type="button" class="primary" data-ps-again>'+labels('prAgain')+'</button></div></div>'+
      '</div>'+
    '<div class="ps-tray" role="group" aria-label="'+labels('prTray')+'">'+[0,1,2].map(i=>'<button type="button" class="ps-slot" data-slot="'+i+'"></button>').join('')+'</div>'+
    '<p class="ps-feedback" aria-live="polite" aria-atomic="true"></p></div><div class="ps-floating" hidden aria-hidden="true"></div>'+
    '<aside class="ps-notes panel"><img src="./art/covers/prisma.webp" alt=""><div><p>'+labels('prPace')+'</p></div></aside></section>';
  const el=root.querySelector('.ps-layout'), board=el.querySelector('.ps-grid'), cells=[...board.querySelectorAll('.ps-cell')],
    slots=[...el.querySelectorAll('.ps-slot')], end=el.querySelector('.ps-result'),
    feedback=el.querySelector('.ps-feedback'),floater=el.querySelector('.ps-floating'),frame=el.querySelector('.ps-frame'),again=el.querySelector('[data-ps-again]');
  const tray=el.querySelector('.ps-tray');
  const scoreEl=el.querySelector('[data-ps=score]'),bestEl=el.querySelector('[data-ps=best]'),comboEl=el.querySelector('[data-ps=combo]');
  const cellText=cells.map((_,i)=>t('prCell',{r:fmt(1+Math.floor(i/SIZE)),c:fmt(1+i%SIZE)}));
  let savedText=null;
  function persist() {
    best=Math.max(best,round.score);
    const encoded=JSON.stringify({round,best});
    save(stateKey(mode),encoded);
    savedText=encoded;
  }
  function clearPreview() {
    for (const i of trail) {
      cells[i].classList.remove('ps-preview','ps-invalid','ps-line');
      cells[i].style.removeProperty('--preview-color');
    }
    trail=[];hover=null;
  }
  function clearTurnEffects() {
    clearTimeout(timer);
    tray.classList.remove('ps-refill');
    for (const node of frame.querySelectorAll('.ps-award,.ps-flash')) node.remove();
    for (const stone of board.querySelectorAll('.ps-land')) {
      stone.classList.remove('ps-land');
      stone.style.removeProperty('transform-origin');
    }
  }
  function resetEffects() {
    clearPreview();clearTurnEffects();
  }
  function notice(message='') {
    feedback.textContent=message||t('hintPrisma');
    feedback.classList.toggle('ps-alert',Boolean(message));
  }
  function syncSlotSelection() {
    slots.forEach((node,i)=>node.setAttribute('aria-pressed',String(selected===i)));
  }
  function render() {
    over=isOver(round);
    scoreEl.textContent=fmt(round.score);
    bestEl.textContent=fmt(best);
    comboEl.textContent='×'+fmt(round.combo);
    comboEl.parentElement.classList.toggle('ps-streak',round.combo>0);
    cells.forEach((cell,i)=>{
      cell.firstElementChild.dataset.tone=String(round.board[i]);
      cell.setAttribute('aria-label',cellText[i]+', '+t(round.board[i]?'prFilled':'prEmpty'));
      cell.tabIndex=i===focusIndex&&!over?0:-1;
    });
    slots.forEach((node,i)=>{
      const piece=round.hand[i],shape=piece&&SHAPES.get(piece.shape),usable=piece&&canPlay(round.board,piece);
      const label=piece?t('prPiece',{n:fmt(i+1),w:fmt(shape.w),h:fmt(shape.h),k:fmt(shape.cells.length)})+
        (usable?'':' · '+t('prFitLater')):t('prUsed',{n:fmt(i+1)});
      node.innerHTML=piece?miniShape(piece):'<span class="ps-spent" aria-hidden="true">· · ·</span>';
      node.disabled=!piece||over;
      node.classList.toggle('ps-blocked',Boolean(piece&&!usable));
      node.setAttribute('aria-label',label);
      node.title=label;
      if (shape) node.setAttribute('aria-description',shape.cells.map(c=>t('prCell',{r:fmt(c.y+1),c:fmt(c.x+1)})).join('. '));
      else node.removeAttribute('aria-description');
    });
    syncSlotSelection();
    end.hidden=!over;
    end.querySelector('p').textContent=t('prScore')+' '+fmt(round.score)+' · '+t('prBest')+' '+fmt(best);
  }
  function abandonDrag() {
    if (!drag) return;
    const {id,button:control}=drag;
    drag=null;
    if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
    el.classList.remove('ps-dragging');floater.hidden=true;
  }
  function loadRound() {
    abandonDrag();resetEffects();
    const data=stored(mode);
    round=data.round||newRound(mode);best=data.best;selected=null;focusIndex=0;
    persist();render();notice();
  }
  function restart() {
    abandonDrag();resetEffects();round=newRound(mode);selected=null;focusIndex=0;
    persist();render();notice();slots[0].focus({preventScroll:true});
  }
  function choose(i) {
    if (over||!round.hand[i]) return;
    unlockAudio();
    clearPreview();selected=i;syncSlotSelection();
    notice(canPlay(round.board,round.hand[i])?'':t('prFitLater'));
  }
  function preview(x,y) {
    if (selected===null||over) {clearPreview();return;}
    if (hover?.x===x&&hover?.y===y&&hover?.slot===selected) return;
    clearPreview();
    const piece=round.hand[selected],shape=SHAPES.get(piece.shape),result=project(round.board,piece,x,y);
    hover={x,y,slot:selected,valid:!!result};
    const touched=new Set();
    for (const c of shape.cells) {
      const cx=x+c.x,cy=y+c.y;
      if(cx<0||cy<0||cx>=SIZE||cy>=SIZE) continue;
      const i=cy*SIZE+cx;
      cells[i].classList.add(result?'ps-preview':'ps-invalid');
      cells[i].style.setProperty('--preview-color','var(--ps-tone-'+piece.color+')');
      touched.add(i);
    }
    for(const {index} of result?.removed||[]) {cells[index].classList.add('ps-line');touched.add(index);}
    trail=[...touched];
  }
  function anchorAt(i) {
    if(selected===null) return null;
    return tapTarget(SHAPES.get(round.hand[selected].shape),i);
  }
  function showMove(result) {
    const {placed,lines}=result;
    const cx=placed.reduce((sum,i)=>sum+i%SIZE,0)/placed.length;
    const cy=placed.reduce((sum,i)=>sum+Math.floor(i/SIZE),0)/placed.length;
    // A cleared tile keeps its old colour just for the wave. The real board is
    // immediately available for the next move, including the intersecting cell.
    const cleared=new Map();
    for (const {index,color} of result.removed) {
      const distance=Math.hypot(index%SIZE-cx,Math.floor(index/SIZE)-cy);
      const flash=document.createElement('span'),gem=document.createElement('i');
      flash.className='ps-flash';flash.setAttribute('aria-hidden','true');
      flash.style.setProperty('--wave-delay',Math.round(150+distance*32)+'ms');
      gem.className='ps-stone';gem.dataset.tone=color;
      flash.append(gem);cells[index].append(flash);cleared.set(index,gem);
    }
    for (const i of placed) {
      const stone=cleared.get(i)||cells[i].firstElementChild;
      // A shared pivot makes the connected tiles land together as one piece.
      stone.style.transformOrigin=(50+100*(cx-i%SIZE))+'% '+(50+100*(cy-Math.floor(i/SIZE)))+'%';
      stone.classList.add('ps-land');
    }
    const award=document.createElement('span');
    award.className='ps-award';award.setAttribute('aria-hidden','true');award.dir='ltr';
    award.style.setProperty('--award-x',((cx+.5)*100/SIZE)+'%');
    award.style.setProperty('--award-y',((cy+.18)*100/SIZE)+'%');
    award.textContent='+'+fmt(result.gain);
    if (lines) {
      award.classList.add('ps-award-clear');
      const message=t('prCleared',{n:fmt(lines)})+' · '+t('prCombo')+' ×'+fmt(round.combo);
      feedback.textContent=message;
      if (round.combo>1) {
        const multiplier=document.createElement('b');
        multiplier.textContent='×'+fmt(round.combo);award.append(multiplier);
      }
      if (lines>1||round.combo>1) award.classList.add('ps-award-combo');
    }
    frame.append(award);
    playPrismaSound(lines?'clear':'place',lines,round.combo);
    if (round.hand.every(Boolean)) tray.classList.add('ps-refill');
    timer=setTimeout(clearTurnEffects,lines?1330:900);
  }
  function commit(slot,x,y) {
    // Another open tab can finish a turn while this one has a piece selected.
    const latest=read(stateKey(mode));
    if (latest && latest!==savedText) {loadRound();return;}
    const result=play(round,slot,x,y);
    clearPreview();
    if (!result) {notice(t('prInvalid'));return;}
    unlockAudio(); // Touch browsers can grant audio activation on release.
    const refilled=result.next.hand.every(Boolean);
    resetEffects();round=result.next;selected=null;persist();render();notice();
    showMove(result);
    if (over) {say(t('prEnd')+'. '+t('prScore')+' '+fmt(round.score));again.focus({preventScroll:true});}
    else if(document.activeElement===board||board.contains(document.activeElement)) {
      slots[refilled?0:round.hand.findIndex(p=>canPlay(round.board,p))]?.focus({preventScroll:true});
    }
  }
  function tapCell(i) {
    if(over) return;
    if(selected===null) {notice(t('prPick'));return;}
    const pos=anchorAt(i);commit(selected,pos.x,pos.y);
  }
  function cancelDrag(){
    if(drag){abandonDrag();clearPreview();}
  }
  slots.forEach((control,slot)=>{
    // A real pointer gesture chooses on down. Its compatibility click must
    // never select the freshly dealt replacement in the same slot.
    let swallowClick=false;
    control.onclick=e=>{
      if(swallowClick&&e.detail!==0){swallowClick=false;return;}
      if(!drag)choose(slot);
    };
    control.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary||drag||over||!round.hand[slot]) return;
      const shape=SHAPES.get(round.hand[slot].shape);
      const mini=control.querySelector('.ps-mini').getBoundingClientRect();
      const grip=gripFor(shape,board.getBoundingClientRect(),mini,e);
      swallowClick=false;
      try {control.setPointerCapture(e.pointerId);} catch {return;}
      drag={id:e.pointerId,button:control,slot,grip,moving:false,travel:0};
      choose(slot);
    };
    control.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId) return;
      const {grip:g}=drag;
      drag.travel=Math.max(drag.travel,Math.hypot(e.clientX-g.startX,e.clientY-g.startY));
      if(!drag.moving){
        if(drag.travel<(g.touch?6:3))return;
        drag.moving=true;
        clearTurnEffects();
        el.classList.add('ps-dragging');
        floater.innerHTML=miniShape(round.hand[slot]);
        const stone=floater.firstElementChild;
        stone.style.setProperty('--pitch-x',g.dx+'px');
        stone.style.setProperty('--pitch-y',g.dy+'px');
        floater.hidden=false;
      }
      const pos=dragTarget(round.board,g,e,hover);
      if(pos)preview(pos.x,pos.y);
      else if(hover)clearPreview();
      // No DOM measurements, timer or tween between pointermove and preview.
      const layer=floater.firstElementChild;
      const {left,top,sx,sy}=dragPose(g,e,pos,drag.travel);
      layer.style.transform='translate3d('+left+'px,'+top+'px,0) scale('+sx+','+sy+')';
      layer.classList.toggle('ps-aligned',Boolean(pos));
      layer.classList.toggle('ps-collision',Boolean(pos&&!pos.valid));
    };
    control.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId) return;
      // The final sample on release can differ from the last pointermove.
      // Commit only the visible, already projected ghost, with no second hit test.
      const pos=drag.moving&&hover?.slot===slot?hover:null;
      swallowClick=true;abandonDrag();
      if(pos?.valid)commit(slot,pos.x,pos.y);
      else if(pos){clearPreview();notice(t('prInvalid'));}
    };
    control.onpointercancel=control.onlostpointercapture=e=>{
      if(drag?.id===e.pointerId){swallowClick=true;cancelDrag();}
    };
  });
  function trackFocus(i,move=false) {
    cells[focusIndex].tabIndex=-1;focusIndex=i;cells[i].tabIndex=over?-1:0;
    if(move) cells[i].focus({preventScroll:true});
  }
  board.onpointerdown=e=>{
    if(drag||selected===null||over||!e.isPrimary||e.button!==0)return;
    const cell=e.target.closest('.ps-cell');
    if(cell){const pos=anchorAt(Number(cell.dataset.i));preview(pos.x,pos.y);}
  };
  board.onpointercancel=()=>{if(!drag)clearPreview();};
  board.onclick=e=>{
    if(drag)return;
    const cell=e.target.closest('.ps-cell');
    if(cell&&!over) {const i=Number(cell.dataset.i);trackFocus(i);tapCell(i);}
  };
  board.onpointermove=e=>{
    if(drag||selected===null||e.pointerType==='touch') return;
    const cell=e.target.closest('.ps-cell');if(cell){const pos=anchorAt(Number(cell.dataset.i));preview(pos.x,pos.y);}
  };
  board.onpointerleave=()=>{if(!drag)clearPreview();};
  board.addEventListener('focusin',e=>{
    const cell=e.target.closest('.ps-cell');if(!cell||drag||over)return;
    const i=Number(cell.dataset.i);trackFocus(i);const pos=anchorAt(i);if(pos)preview(pos.x,pos.y);
  });
  board.addEventListener('focusout',e=>{if(!board.contains(e.relatedTarget)&&!drag)clearPreview();});
  board.onkeydown=e=>{
    if(over||drag||!e.target.closest('.ps-cell')) return;
    const x=focusIndex%SIZE,y=Math.floor(focusIndex/SIZE);
    const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(steps[e.key]){e.preventDefault();const [dx,dy]=steps[e.key];trackFocus(clamp(y+dy,0,7)*SIZE+clamp(x+dx,0,7),true);}
    else if(e.key==='Home'||e.key==='End'){e.preventDefault();trackFocus((e.ctrlKey?(e.key==='Home'?0:7):y)*SIZE+(e.key==='Home'?0:7),true);}
    else if(e.key==='Escape'){clearPreview();selected=null;syncSlotSelection();notice();}
  };
  // With a selected tray button, arrows or Enter take keyboard users directly to the grid.
  for(const control of slots) control.onkeydown=e=>{
    if(drag||!['ArrowUp','ArrowDown','Enter',' '].includes(e.key)||control.disabled)return;
    e.preventDefault();choose(Number(control.dataset.slot));trackFocus(focusIndex,true);
  };
  el.querySelector('.ps-mode-link').onclick=changeMode;
  el.querySelector('[data-ps-help]').onclick=()=>openQuickGuide('prisma');
  el.querySelector('[data-ps-restart]').onclick=()=>{
    if (!round.moves) {restart();return;}
    const sheet=openSheet(t('prRestartAsk'),'<p>'+labels('prRestartNote')+'</p><div class="pair-actions"><button type="button" class="secondary" data-no>'+
      labels('cancel')+'</button><button type="button" class="primary" data-yes>'+labels('prRestart')+'</button></div>');
    sheet.querySelector('[data-no]').onclick=()=>dialog.close();
    sheet.querySelector('[data-yes]').onclick=()=>{dialog.close();restart();};
    sheet.querySelector('[data-no]').focus();
  };
  again.onclick=restart;
  function onStorage(e) {if(e.key==='lunaria.'+stateKey(mode)&&e.newValue!==savedText)loadRound();}
  function onEscape(e){if(e.key==='Escape')cancelDrag();}
  const resetEvents=['blur','resize','scroll','pagehide'];
  for(const name of resetEvents)window.addEventListener(name,cancelDrag,{passive:true});
  window.addEventListener('keydown',onEscape);
  window.addEventListener('storage',onStorage);
  loadRound();
  return ()=>{
    for(const name of resetEvents)window.removeEventListener(name,cancelDrag);
    window.removeEventListener('keydown',onEscape);
    window.removeEventListener('storage',onStorage);abandonDrag();resetEffects();
  };
}
