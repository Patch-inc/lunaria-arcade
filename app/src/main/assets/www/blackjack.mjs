import {randomIndex as secureBelow,shuffleInPlace} from './deck.mjs';
// Six-deck, US hole-card blackjack. Keep the shoe and this state at the host.
const SHOE_SIZE = 312;
const MAX_HANDS = 4;
const rank = card => card % 13;
const pip = card => Math.min(rank(card) + 1, 10);
export function bjValue(cards) {
  const low = cards.reduce((sum, card) => sum + pip(card), 0);
  const soft = low + 10 <= 21 && cards.some(card => rank(card) === 0);
  return {total: low + (soft ? 10 : 0), soft};
}
function natural(hand) {
  return !hand.split && hand.cards.length === 2 && bjValue(hand.cards).total === 21;
}
function fillShoe(t) {
  // Shuffle physical IDs before mapping the six copies to the visible faces.
  const cards = new Array(SHOE_SIZE);
  for (let i=0;i<cards.length;i++) cards[i]=i;
  t.shoe = shuffleInPlace(cards,t.randomInt ?? secureBelow).map(id=>id%52);
  t.shoeNo++;
}
function checkIds(ids) {
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 8 || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || !id.trim() || id.length > 128)) throw Error('invalid_seats');
}
function hand(cards = [], split = false, splitAces = false) {
  return {cards, split, splitAces, stake:1, done:false, result:null, points:0};
}
function seat(id, score = 0) { return {id, score, hands:[], delta:0}; }
export function createBJ(ids, randomInt = secureBelow) {
  checkIds(ids);
  const t = {phase:'waiting', round:0, seats:ids.map(id => seat(id)), dealer:[], shoe:[], shoeNo:0, cut:78, si:0, hi:0};
  if (randomInt !== secureBelow) t.randomInt = randomInt;
  fillShoe(t);
  return t;
}
function finish(t) {
  const dealerValue = () => bjValue(t.dealer).total;
  const dealerNatural = t.dealer.length === 2 && dealerValue() === 21;
  const needsDealer = t.seats.some(s => s.hands.some(h => !natural(h) && bjValue(h.cards).total <= 21));
  if (!dealerNatural && needsDealer) {
    while (dealerValue() < 17) t.dealer.push(t.shoe.pop());
  }
  const dealer = dealerValue();
  for (const s of t.seats) {
    s.delta = 0;
    for (const h of s.hands) {
      h.done = true;
      const n = bjValue(h.cards).total;
      if (dealerNatural) h.result = natural(h) ? 'push' : 'loss';
      else if (natural(h)) h.result = 'blackjack';
      else if (n > 21) h.result = 'bust';
      else if (dealer > 21 || n > dealer) h.result = 'win';
      else h.result = n === dealer ? 'push' : 'loss';
      h.points = h.result === 'blackjack' ? 1.5 : (h.result === 'win' ? h.stake : h.result === 'push' ? 0 : -h.stake);
      s.delta += h.points;
    }
    s.score += s.delta;
  }
  t.phase = 'result';
}
function advance(t) {
  while (t.si < t.seats.length) {
    const hands = t.seats[t.si].hands;
    while (t.hi < hands.length) {
      const h = hands[t.hi];
      if (h.splitAces || bjValue(h.cards).total >= 21) h.done = true;
      if (!h.done) return;
      t.hi++;
    }
    t.si++; t.hi = 0;
  }
  finish(t);
}
// Fill a waiting hand from a round saved by version 1.4 before accepting input.
export function restoreBJ(t) {
  if (t?.phase !== 'playing') return false;
  let changed = false;
  for (const seat of t.seats) for (const h of seat.hands) {
    if (h.split && h.cards.length === 1) { h.cards.push(t.shoe.pop()); changed = true; }
  }
  if (changed) advance(t);
  return changed;
}
// Even with four hands per seat, the count is sufficient for every
// possible remaining composition. Before each hand's final card it can
// hold at most 20 hard points (dealer: 16). Six decks contain only 24
// cards of each low rank. The cheapest possible prefix bounds its length.
function reserve(seats){
  const hands=MAX_HANDS*seats;
  let budget=20*hands+16, count=0;
  for(let value=1;budget>=value;value++){
    const cards=Math.min(24,Math.floor(budget/value));
    count+=cards; budget-=cards*value;
  }
  return count+hands+1;
}
export function nextBJ(t, ids = t.seats.map(s => s.id)) {
  if (t.phase !== 'waiting' && t.phase !== 'result') throw Error('hand_in_progress');
  checkIds(ids);
  // The cut decision must never inspect values in the undealt shoe.
  if (t.shoe.length <= t.cut || t.shoe.length < reserve(ids.length)) fillShoe(t);
  const scores = new Map(t.seats.map(s => [s.id, s.score]));
  t.seats = ids.map(id => seat(id, scores.get(id)));
  t.dealer = []; t.si = 0; t.hi = 0; t.round++; t.phase = 'playing';
  for (const s of t.seats) s.hands = [hand()];
  for (let pass = 0; pass < 2; pass++) {
    for (const s of t.seats) s.hands[0].cards.push(t.shoe.pop());
    t.dealer.push(t.shoe.pop());
  }
  if (bjValue(t.dealer).total === 21) finish(t);
  else advance(t);
  return t;
}
function actions(t, id) {
  if (t.phase !== 'playing' || t.seats[t.si].id !== id) return [];
  const s = t.seats[t.si], h = s.hands[t.hi], options = ['hit','stand'];
  if (h.cards.length === 2) {
    options.push('double');
    if (s.hands.length < MAX_HANDS && !h.splitAces && pip(h.cards[0]) === pip(h.cards[1])) options.push('split');
  }
  return options;
}
export function actBJ(t, id, action, handIndex = t.hi) {
  if (t.hi !== handIndex || !actions(t, id).includes(action)) throw Error('illegal_action');
  const s = t.seats[t.si], h = s.hands[t.hi];
  if (action === 'split') {
    const [a,b] = h.cards, aces = rank(a) === 0;
    s.hands.splice(t.hi, 1, hand([a,t.shoe.pop()], true, aces), hand([b,t.shoe.pop()], true, aces));
  } else if (action === 'stand') h.done = true;
  else {
    h.cards.push(t.shoe.pop());
    if (action === 'double') { h.stake = 2; h.done = true; }
  }
  advance(t);
  return t;
}
export function viewBJ(t, id) {
  const playing = t.phase === 'playing';
  const dealer = playing ? [t.dealer[0], null] : [...t.dealer];
  return {phase:t.phase, round:t.round, shoeNo:t.shoeNo, remaining:t.shoe.length,
    turn:playing ? t.seats[t.si].id : null, handIndex:playing ? t.hi : null, actions:actions(t,id),
    dealer, dealerValue:bjValue(dealer.filter(c => c !== null)),
    seats:t.seats.map(s => ({id:s.id, score:s.score, delta:s.delta, hands:s.hands.map(h => ({
      cards:[...h.cards], split:h.split, stake:h.stake, done:h.done, natural:natural(h),
      value:bjValue(h.cards), result:h.result, points:h.points
    }))}))};
}

export function blackjackBot(view,level=2) {
  const {turn,handIndex,actions}=view;
  const hand=view.seats.find(p=>p.id===turn)?.hands[handIndex];
  if(!hand || !actions.length)throw Error('bot turn');
  const pipUp=pip(view.dealer[0]), up=pipUp===1 ? 11 : pipUp;
  const {total,soft}=hand.value, pair=pip(hand.cards[0]);
  // This is exclusively a player seat. The dealer and shoe never use a level.
  if(level===0)return {type:total>=17?'stand':'hit',handIndex};
  if(level===1){
    const split=actions.includes('split')&&(pair===1||pair===8);
    const double=!soft&&actions.includes('double')&&(total===11||total===10&&up<=9);
    const stand=soft?total>=18:total>=17||total>=13&&up<=6;
    return {type:split?'split':double?'double':stand?'stand':'hit',handIndex};
  }
  let type='hit';
  if(actions.includes('split') &&
     (pair===1 || pair===8 || (pair===9 && [2,3,4,5,6,8,9].includes(up)) ||
      ([2,3,7].includes(pair)&&up<=7) || (pair===6&&up<=6) || (pair===4&&[5,6].includes(up)))) type='split';
  else if(soft){
    const double=((total===17||total===18)&&up>=3&&up<=6) ||
      ([15,16].includes(total)&&up>=4&&up<=6) || ([13,14].includes(total)&&[5,6].includes(up));
    if(double&&actions.includes('double'))type='double';
    else if(total>=19||(total===18&&up<=8))type='stand';
  }else if(actions.includes('double')&&((total===11&&up<11)||(total===10&&up<=9)||(total===9&&up>=3&&up<=6)))type='double';
  else if(total>=17||(total>=13&&up<=6)||(total===12&&up>=4&&up<=6))type='stand';
  return {type,handIndex};
}
