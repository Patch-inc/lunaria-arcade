// A check can immediately deal a new street (which clears lastAction).
// Compare public, confirmed seat changes instead of listening to local taps.
// This also covers a bot and a remote player's move on every device.
function gesture(before,after,italian){
  if(before.phase==='draw')return null;
  const previous=before.players.find(p=>p.id===before.turn);
  const seat=after.players.find(p=>p.id===before.turn);
  if(!previous||!seat||previous.folded)return null;
  if(seat.folded)return 'fold';
  if(after.pot!==before.pot)return null;
  if(italian){
    if(after.turn!==before.turn||after.phase!==before.phase)return 'check';
  }else if(seat.reads?.decisions===(previous.reads?.decisions??0)+1)return 'check';
  return null;
}

function lostShowdown(b,id,italian){
  const me=b.players.find(p=>p.id===id);
  if(!me||me.folded)return false;
  if(italian){
    if(me.out||!b.result?.show)return false;
    // The highest bettor can receive their own unmatched excess back.
    const matched=Math.max(...b.players.filter(p=>p!==me).map(p=>p.paid));
    return b.result.wins[b.me]<=Math.max(0,me.paid-matched);
  }
  return b.phase==='finished'&&me.inHand&&b.players.filter(p=>p.inHand&&!p.folded).length>1&&
    !b.pots.some(p=>!p.refund&&p.winners.some(w=>w.id===id&&w.amount>0));
}

export function pokerAudioRouter({playCard,playPokerFoley,playMaterial}){
  let prior;
  return (view,cardSound)=>{
    const old=prior;
    if(!view){prior=null;return;}
    // Guest acknowledgements, network indicators and redraws reuse a revision.
    if(old&&old.me===view.me&&view.rev<=old.rev)return;
    prior=view;
    const {board:b,me,game}=view,a=old?.board;
    if(!b||old===undefined)return; // A saved table is already on the cloth.
    const italian=game==='italianpoker';
    if(!a||!a.turn||old.me!==me||(a.round??a.number)!==(b.round??b.number)){
      if(cardSound)playCard(cardSound,game);
      return;
    }
    // A catch-up snapshot can cover several turns. Don't invent intermediate gestures.
    const consecutive=view.rev===old.rev+1;
    const cue=consecutive&&gesture(a,b,italian);
    const collect=lostShowdown(b,me,italian);
    if(cue)playPokerFoley(cue,game);
    if(consecutive&&b.pot>a.pot)
      playMaterial(game,'chips',(cardSound||collect) ? .24 : .42,0,.96+Math.random()*.08);
    if(cardSound&&!cue&&!collect)playCard(cardSound,game);
    // Let the last knock or chips settle before the dealer sweeps the cards.
    if(collect)playPokerFoley('collect',game,.48);
  };
}
