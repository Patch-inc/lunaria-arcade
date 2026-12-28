const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const suits = ['\u2663','\u2666','\u2665','\u2660'];

export function cardFace(card, index) {
  if (card == null) {
    return `<span class="ct-card ct-back" data-tile="back-${index}" role="img" aria-label="\u25a7"><i aria-hidden="true">\u2727</i></span>`;
  }
  const suit = Math.floor(card / 13);
  const rank = ranks[card % 13];
  const face = suits[suit];
  const colour = suit === 1 || suit === 2 ? ' ct-red' : '';
  return `<span class="ct-card${colour}" data-tile="${card}-${index}" role="img" aria-label="${rank}${face}"><b>${rank}</b><i aria-hidden="true">${face}</i><small aria-hidden="true">${rank}</small></span>`;
}

// The local player sits below the board. Start just clockwise from them.
// In Blackjack the bank occupies the far end. An odd seat can then share
// the near edge with the player. In Hold'em leave the middle for the board.
export function tableSeats(players,viewer,holdem){
  const i=players.findIndex(p=>p.id===viewer);
  const rest=i<0?[...players]:[...players.slice(i+1),...players.slice(0,i)];
  const count=rest.length;
  const near=holdem?0:count%2;
  const side=holdem?Math.min(2,Math.max(0,Math.floor((count-1)/2))):Math.floor(count/2);
  return {
    near:rest.slice(0,near),
    west:rest.slice(near,near+side),
    north:rest.slice(near+side,count-side),
    east:rest.slice(count-side)
  };
}
