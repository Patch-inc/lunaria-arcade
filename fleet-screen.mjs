import {gameEntry} from './arcade-covers.mjs';
import {botPicker} from './bot-picker.mjs';
import {root,t,safe,icon,read,save} from './ui.mjs';
import {localBackup} from './local-backup.mjs';
import {fleetFollow} from './fleet-follow.mjs';
import {playBoardSound} from './game-audio.mjs';
import {SIDE,SHIPS,MISS,HIT,SUNK,isVertical} from './battleship.mjs';
import {createPort,shipTypes,coordinates} from './fleet-port.mjs';

const marks=['','nvMiss','nvHit','nvSunk'];
const names=['nvCarrier','nvBattleship','nvCruiser','nvSubmarine','nvPatrol'];
const control=(key,label,style='secondary',disabled=false)=>'<button type="button" class="'+style+'" data-fleet="'+key+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
const mode=(key,label,symbol,first=false)=>'<button type="button" class="nav-mode'+(first?' main-mode':'')+'" data-du="'+key+'">'+
  '<i>'+icon(symbol,22)+'</i><span>'+safe(label)+'</span>'+icon('next',16)+'</button>';
const sprite=(i,extra='')=>'<i aria-hidden="true" class="fleet-piece ship-'+shipTypes[i]+' '+extra+'"></i>';

export function fleetLobby({invite,net,nickname,c}){
  let choices='';
  if(net.selected||invite){
    choices='<label class="du-link">'+safe(c('name'))+'<input data-nick maxlength="24" autocomplete="off" placeholder="Luna" value="'+safe(nickname)+'"></label>'+
      (invite?mode('join',c('join'),'wifi',true):
        '<p>'+safe(net.help)+'</p>'+(net.canHost?mode('host',net.host,'wifi',true):'')+
        mode(net.action,net.join,'people')+'<button class="nav-back" data-du="network-back">'+icon('back',15)+safe(t('back'))+'</button>');
  }else choices=botPicker('battleship')+mode('solo',c('solo'),'stars',true)+mode('local',t('nvLocal'),'people')+mode('wifi',net.title,'wifi');
  return gameEntry('battleship',choices,'data-du="rules"',{classes:'nav-modes'});
}

function hull(i,cells,selected,sunk){
  if(!cells?.length)return '';
  const c=cells[0],style='--x:'+(c%SIDE)+';--y:'+Math.floor(c/SIDE)+';--n:'+cells.length;
  const orientation=isVertical(cells)?' vertical':'';
  const classes=orientation+(selected?' chosen':'')+(sunk?' wreck':'');
  const vessel='<span class="fleet-vessel'+classes+'" style="'+style+'" data-hull="'+i+'">'+sprite(i)+'</span>';
  // The line sits above the pins and follows the complete ship, including
  // adjacent ships of identical length.
  return vessel+(sunk?'<i class="fleet-strike'+orientation+'" style="'+style+'"></i>':'');
}
function grid(b,type,enabled,layout,selected,aim){
  const setup=type==='setup',own=type!=='radar',shots=own?b.incoming:b.radar;
  const ships=setup?layout:own?b.fleet:(b.wrecks||[]);
  const startFocus=setup?(ships[selected]?.[0]??0):(aim??shots.findIndex(x=>!x));
  const overlays=ships.map((cells,i)=>hull(i,cells,i===selected,shots[cells?.[0]]===SUNK)).join('');
  let cells='';
  for(let n=0;n<SIDE*SIDE;n++){
    const i=ships.findIndex(ship=>ship?.includes(n)),mark=shots[n],active=enabled&&(setup||!mark);
    const tag=active?'button':'span';
    const pin=mark===SUNK?HIT:mark;
    const label=[coordinates(n),i>=0?t(names[i]):'',mark?t(marks[mark]):''].filter(Boolean).join(' · ');
    const props=active?'type="button" data-cell="'+n+'" tabindex="'+(startFocus===n?0:-1)+'"':'role="img"';
    cells+='<'+tag+' '+props+' '+(setup&&i>=0?'data-vessel="'+i+'"':'')+' class="fleet-cell'+(!own&&aim===n?' aimed':'')+
      (b.last && !setup && n===b.last.cell && (b.last.player===b.you)!==own?' last-cell':'')+'" aria-label="'+safe(label)+'">'+
      (mark?'<i class="fleet-pin pin-'+pin+'" aria-hidden="true"></i>':'')+'</'+tag+'>';
  }
  const axes=(horizontal)=>Array.from({length:SIDE},(_,i)=>'<span>'+(horizontal?i+1:String.fromCharCode(65+i))+'</span>').join('');
  return '<div class="fleet-grid" dir="ltr" role="group" aria-label="'+safe(t(own?'nvOwn':'nvRadar'))+'"><i class="nav-compass" aria-hidden="true">✦</i>'+
    '<div class="fleet-cols" aria-hidden="true">'+axes(true)+'</div><div class="fleet-rows" aria-hidden="true">'+axes(false)+'</div>'+
    '<div class="fleet-water"><div class="fleet-vessels" aria-hidden="true">'+overlays+'</div><div class="fleet-cells">'+cells+'</div></div></div>';
}

function fleetDock(b,setup,own,ships,selected,editable) {
  const tiles=[],taken=b.incoming;
  let detail='';
  for(let i=0;i<SHIPS.length;i++){
    const cells=ships[i]||[],hits=setup?0:own?cells.filter(c=>taken[c]===HIT||taken[c]===SUNK).length:cells.length;
    const state=setup?(cells.length?'placed':'port'):!own&&!cells.length?'unknown':hits===SHIPS[i]?'sunk':hits?'damaged':'intact';
    const status=t(({port:'nvDock',placed:'nvAtSea',unknown:'nvUnknown',sunk:'nvSunk',damaged:'nvHit',intact:'nvIntact'})[state]);
    const note=t(names[i])+' · '+status+(!setup&&own?' · '+(SHIPS[i]-hits)+'/'+SHIPS[i]:'');
    if(i===selected)detail=note;
    const lights=Array.from({length:SHIPS[i]},(_,j)=>'<i'+(hits>j?' class="lost"':'')+'></i>').join('');
    const badge=({port:'',placed:'✓',intact:'●',sunk:'',damaged:'◐',unknown:'?'})[state];
    tiles.push('<button type="button" class="nav-berth berth-'+state+'" '+(setup?'data-ship':'data-inspect')+'="'+i+'" aria-pressed="'+(selected===i)+
      '" aria-label="'+safe(!setup&&own?note:note+' · '+SHIPS[i])+'" title="'+safe(note)+'" '+(setup&&!editable?'disabled':'')+'>'+sprite(i)+
      '<span class="berth-pips" aria-hidden="true">'+lights+'</span><b aria-hidden="true">'+badge+'</b></button>');
  }
  const caption=setup?t('nvDock'):own?t('nvOwn'):t('nvOppFleet');
  return '<section class="fleet-dock" aria-label="'+safe(caption)+'"><div class="dock-caption"><h3>'+safe(caption)+'</h3>'+
    '<span data-dock-detail aria-live="polite">'+safe(detail)+'</span></div><div class="fleet-berths" data-berths>'+tiles.join('')+'</div></section>';
}

export function fleetScreen(redraw) {
  const port=createPort(root,redraw);
  const preference='fleet.follow',saved=read(preference);
  let restore=saved===null;
  const follow=fleetFollow(saved!=='off',redraw,
    mark=>playBoardSound('battleship',['','miss','hit','sunk'][mark]));
  if(restore)localBackup(preference).then(value=>{
    if(!restore || value!=='off')return;
    save(preference,value);
    follow.toggle();
    if(follow.view?.board)redraw();
  });
  let round='',aim=null,inspected=-1,unlocked='',shown='';
  let frame=0,presentation='',lastPulse='';
  function revealBoard(stage) {
    if(stage===presentation)return;
    presentation=stage;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const mat=root.querySelector('.nav-room .du-result,.nav-room .fleet-mat');
      if(!mat)return;
      const rect=mat.getBoundingClientRect();
      // Keep the grid and the bottom controls together on short displays.
      const heading=root.querySelector('.du-heading')?.getBoundingClientRect();
      if(rect.top<0 || rect.bottom>innerHeight || (heading?.top<0 && heading.bottom>0)){
        const top=heading && rect.bottom-heading.top+4<=innerHeight?heading.top:rect.top;
        window.scrollBy(0,top-4);
      }
    });
  }
  function fit(){
    if(!presentation)return;
    const stage=presentation;
    presentation='';
    revealBoard(stage);
  }
  window.addEventListener('resize',fit);
  const hide=()=>{if(document.hidden){port.cancel();if(unlocked){unlocked='';follow.cancel();redraw();}}};
  document.addEventListener('visibilitychange',hide);
  function person(v,p){return v.mode==='local'?t('player',{n:p+1}):v.seats.find(s=>s.id===v.board.players[p])?.name||t('opponent');}
  function lastMove(v){
    const last=v.board.last;
    return last?'<p class="fleet-last" role="status"><i class="fleet-pin pin-'+last.mark+'" aria-hidden="true"></i>'+
      '<span class="fleet-player">'+safe(person(v,last.player))+'</span><span class="fleet-coordinate">'+
      safe(coordinates(last.cell)+' · '+t(marks[last.mark]))+'</span></p>':'';
  }
  function render(v,turnText){
    const b=v.board,p=b.you,mine=b.turn===v.me&&!v.pendingMove,token=b.roundId+'.'+p;
    if(round!==token){round=token;aim=null;shown='';inspected=-1;}
    if(!mine || (aim!==null && b.radar[aim]))aim=null;
    const covered=v.mode==='local' && !b.result && unlocked!==token,editable=!b.ready[p]&&!covered&&!v.pendingMove;
    port.sync(b,editable);
    const stage=covered?'pass':b.result?'end':!b.ready[p]?'deploy':!b.ready[1-p]?'waiting':'live';
    revealBoard(token+'.'+stage);
    if(covered){
      shown='';
      return '<section class="fleet-mat fleet-curtain">'+icon('hand',35)+'<h2>'+safe(t('nvPass',{name:person(v,p)}))+'</h2>'+
      lastMove(v)+control('reveal',safe(t('nvShow')),'primary')+'</section>';
    }
    if(!b.ready[p]){
      const layout=port.layout,selected=port.selected,count=layout.filter(ship=>ship.length).length;
      return '<section class="fleet-mat fleet-deploy"><div class="fleet-head"><h2>'+safe(t('nvDeploy'))+'</h2><b>'+count+' / 5</b></div>'+
        '<p class="fleet-help">'+safe(t('nvDragHelp'))+'</p>'+grid(b,'setup',editable,layout,selected,null)+
        fleetDock(b,true,true,layout,selected,editable)+'<div class="port-tools">'+
        control('rotate',icon('restart',16)+safe(t('nvRotate'))+' <small aria-hidden="true">'+(port.vertical?'↕':'↔')+'</small>','secondary',!editable)+
        (layout[selected].length?control('return',icon('back',15)+safe(t('nvToDock')),'secondary',!editable):'')+
        control('random',icon('shuffle',16)+safe(t('nvComplete')),'secondary',!editable||port.ready)+'</div>'+
        (port.notice||(!mine&&port.ready)?'<p class="fleet-feedback" role="status">'+safe(port.notice?t(port.notice):t('waiting'))+'</p>':'')+
        control('ready',icon('check',18)+safe(t('nvReady')),'primary nav-ready',!mine||!port.ready)+'</section>';
    }
    if(!b.ready[1-p])return '<section class="fleet-mat"><div class="fleet-head"><h2>'+safe(t('nvOwn'))+'</h2></div><p class="fleet-help" role="status">'+
      safe(t('waiting'))+'</p>'+grid(b,'own',false,b.fleet,inspected,null)+fleetDock(b,false,true,b.fleet,inspected,false)+'</section>';
    const ownSide=follow.own,side=ownSide?'own':'radar';
    const switching=shown && shown!==side;
    if(switching)inspected=-1;
    shown=side;
    const pulse=b.last && token+'.'+b.last.player+'.'+b.last.cell;
    if(pulse && pulse!==lastPulse && (b.last.player===p)!==ownSide){
      lastPulse=pulse;
      requestAnimationFrame(()=>{if(lastPulse===pulse)root.querySelector('.fleet-cell.last-cell')?.classList.add('new-shot');});
    }
    const tabs='<div class="fleet-tabs" role="group" aria-label="'+safe(t('battleship'))+'">'+['radar','own'].map(k=>{
      const label=safe(t(k==='own'?'nvOwn':'nvRadar'));
      return '<button data-fleet="'+k+'" type="button" aria-pressed="'+(k===side)+'" aria-label="'+label+'" title="'+label+'" '+
        (follow.passing?'disabled':'')+'>'+icon(k==='own'?'fleet':'center',17)+(k==='own'?label:safe(t('nvTarget')))+'</button>';
    }).join('')+(b.result?'':'<button type="button" data-fleet="follow" role="switch" aria-checked="'+follow.enabled+
      '" aria-label="'+safe(t('nvAuto')+' · '+t('nvFollow'))+'" title="'+safe(t('nvFollow'))+'">'+safe(t('nvAuto'))+
      '<i aria-hidden="true"></i></button>')+'</div>';
    const status=b.result?t('battleship'):follow.receiving?t('nvIncoming')+' · '+coordinates(b.last.cell):turnText;
    const caption=t('nvAfloat',{n:b.afloat[ownSide?p:1-p]});
    const fire=mine&&!b.result&&!ownSide?control('fire',icon('center',17)+safe(t('nvFire')+(aim===null?'':' · '+coordinates(aim))),'primary',aim===null):'';
    const legend='<div class="fleet-legend">'+[MISS,HIT,SUNK].map(mark=>'<span><i class="fleet-pin pin-'+mark+'" aria-hidden="true"></i>'+safe(t(marks[mark]))+'</span>').join('')+'</div>';
    return '<section class="fleet-mat fleet-live'+(switching?' changing-side':'')+(follow.receiving?' receiving':'')+'">'+tabs+'<div class="fleet-head live-head"><strong role="status">'+safe(status)+
      '</strong><span>'+safe(caption)+'</span></div>'+grid(b,side,mine&&!b.result&&!ownSide,b.fleet,inspected,aim)+legend+
      fleetDock(b,false,ownSide,ownSide?b.fleet:(b.wrecks||[]),inspected,false)+'<div class="fleet-actionline">'+lastMove(v)+fire+'</div></section>';
  }
  async function click(btn,v,send){
    if(!v?.board)return false;
    const b=v.board,k=btn.dataset.fleet;
    if(port.click(btn))return true;
    if(k==='reveal'){unlocked=b.roundId+'.'+b.you;follow.reveal();}
    else if(k==='follow'){
      restore=false;
      const value=follow.toggle()?'on':'off';
      save(preference,value);localBackup(preference,value);
    }
    else if(k==='own'||k==='radar'){follow.select(k==='own');inspected=-1;}
    else if(btn.hasAttribute('data-inspect')){const i=+btn.dataset.inspect;inspected=i===inspected?-1:i;}
    else if(k==='ready'&&port.ready){await send({type:'deploy',fleet:port.layout.map(cells=>cells.slice())});return true;}
    else if(k==='fire'&&aim!==null){await send({type:'fire',cell:aim});return true;}
    else if(btn.hasAttribute('data-cell')&&b.ready.every(Boolean)&&!follow.own)aim=+btn.dataset.cell;
    else return false;
    redraw();return true;
  }
  function keys(e){
    if(!e.target.matches('[data-cell]'))return;
    const shift={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!shift)return;
    e.preventDefault();const [dx,dy]=shift,cell=+e.target.dataset.cell;
    for(let x=cell%SIDE+dx,y=Math.floor(cell/SIDE)+dy;x>=0&&x<SIDE&&y>=0&&y<SIDE;x+=dx,y+=dy){
      const next=e.target.closest('.fleet-grid').querySelector('[data-cell="'+(y*SIDE+x)+'"]');
      if(next){e.target.tabIndex=-1;next.tabIndex=0;next.focus();break;}
    }
  }
  return {render,click,keys,update:follow.update,get view(){return follow.view;},
    idle:port.idle,forget:port.forget,dispose(){
      restore=false;follow.cancel();lastPulse='';window.removeEventListener('resize',fit);cancelAnimationFrame(frame);
      port.dispose();document.removeEventListener('visibilitychange',hide);
    }};
}
