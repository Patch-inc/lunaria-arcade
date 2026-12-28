import {SUNK} from './battleship.mjs';

// Presentation only. Never delay sending a move or acknowledging a Wi-Fi turn.
const OUTGOING=900, INCOMING=1350, SUNK_HOLD=1700;

// A single Wi-Fi update may already include the opponent's answer. At a
// hand-off the only available new view belongs to the other player. In both
// cases project just the public result onto the shooter's previous radar.
function outgoingView(before,after){
  const prev=before.board, b=after.board, p=prev.you, swapped=b.you!==p;
  const radar=swapped?b.incoming:b.radar;
  const cell=radar.findIndex((mark,i)=>mark && !prev.radar[i]);
  if(cell<0)return null;
  const wrecks=swapped?b.fleet.map(ship=>ship.length && ship.every(i=>radar[i]===SUNK)?ship.slice():null):b.wrecks;
  const afloat=prev.afloat.slice();
  afloat[1-p]=b.afloat[1-p];
  return {...before,pendingMove:true,board:{...prev,radar,wrecks,afloat,turn:prev.players[1-p],
    last:{player:p,cell,mark:radar[cell]}}};
}

export function fleetFollow(enabled,redraw,sound,clock=globalThis){
  let latest=null,held=null,timer=null,own=false,receiving=false;
  function cancel(){
    clock.clearTimeout(timer);
    timer=null;held=null;receiving=false;
  }
  function incoming(){
    own=true;receiving=true;
    timer=clock.setTimeout(()=>{
      cancel();own=false;redraw();
    },latest.board.last.mark===SUNK?SUNK_HOLD:INCOMING);
  }
  function finishShot(){
    const b=latest.board;
    if(b.last.player!==held.board.you)sound(b.last.mark);
    cancel();
    if(latest.mode==='local')own=false; // the privacy screen comes first
    else if(b.result)own=b.last.player!==b.you;
    else if(b.last.player!==b.you)incoming();
    else own=true;
    redraw();
  }
  function update(next){
    const before=latest,prev=before?.board,b=next?.board;
    latest=next;
    if(!b || !b.ready.every(Boolean) || b.roundId!==prev?.roundId){
      cancel();
      own=!!(enabled && b?.ready.every(Boolean) && next.mode!=='local' &&
        (b.result?b.last?.player!==b.you:b.turn!==next.me));
      return;
    }
    const last=b.last;
    if(!last){
      if(!prev.ready.every(Boolean))own=enabled && next.mode!=='local' && b.turn!==next.me;
      return;
    }
    if(last.player===prev.last?.player && last.cell===prev.last.cell)return;
    if(held)return; // finishShot will read the latest reply
    if(!enabled){sound(last.mark);return;}

    const local=next.mode==='local';
    const out=outgoingView(before,next);
    cancel();
    if(out && !(b.result && last.player===prev.you)){
      held=out;own=false;sound(out.board.last.mark);
      timer=clock.setTimeout(finishShot,OUTGOING);
      return;
    }
    sound(last.mark);
    own=last.player!==b.you;
    if(own && !local && !b.result)incoming();
  }
  function reveal(){
    cancel();own=false;
    const b=latest.board;
    if(enabled && b.last && b.last.player!==b.you && !b.result)incoming();
  }
  function select(side){
    if(held && latest.mode==='local')return;
    if(held && latest.board.last.player!==held.board.you)sound(latest.board.last.mark);
    cancel();own=side;
  }
  function toggle(){
    enabled=!enabled;
    if(!latest?.board)return enabled;
    const b=latest.board;
    if(enabled)select(latest.mode!=='local' && b.turn!==latest.me);
    else if(held && latest.mode==='local'){cancel();own=false;}
    else select(false);
    return enabled;
  }
  return {update,reveal,toggle,select,cancel,
    get view(){return held||latest;},get own(){return own;},get enabled(){return enabled;},
    get receiving(){return receiving;},get passing(){return !!held && latest.mode==='local';}};
}
