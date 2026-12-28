import {shuffledDeck} from './deck.mjs';

export const rank = card => card % 13 + 1;
export const patienceLevels={klondike:[1,2,3],spider:[1,2,4]};
export const legacyLevel=kind=>kind==='spider'?4:1;

// The 104 physical IDs never change. The eight blocks of 13 ranks display
// eight spade runs, four each of spades/hearts, or two of each standard suit.
export function suit(card,count=4) {
  const block=Math.floor(card / 13);
  return count===1 ? 3 : count===2 ? 3-block%2 : block%4;
}
const red = card => [1, 2].includes(suit(card));
const piles = count => Array.from({length: count}, () => []);

export function dealPatience(kind,level=legacyLevel(kind)) {
  if(!patienceLevels[kind]?.includes(level))throw new RangeError('Unknown patience level');
  const spider = kind === 'spider';
  const columns = piles(spider ? 10 : 7);
  const stock = shuffledDeck(spider ? 2 : 1);
  const hidden = columns.map((_, i) => spider ? (i < 4 ? 5 : 4) : i);
  for (let row = 0; row <= Math.max(...hidden); row++) {
    columns.forEach((column, i) => { if (row <= hidden[i]) column.push(stock.pop()); });
  }
  return {kind, stock, columns, hidden, waste: [], foundations: piles(4), completed: [], moves: 0,
    ...(spider ? {suits:level} : {draw:level})};
}

export function validPatience(s, kind, expected) {
  if (!s || s.kind !== kind || !Array.isArray(s.columns) || !Array.isArray(s.hidden) ||
      !Array.isArray(s.stock) || !Array.isArray(s.waste) || !Array.isArray(s.completed) ||
      !Array.isArray(s.foundations) || s.foundations.length !== 4 || !Number.isInteger(s.moves) || s.moves < 0) return false;
  const spider = kind === 'spider';
  const storedLevel=spider?s.suits:s.draw;
  const level=storedLevel===undefined?legacyLevel(kind):storedLevel;
  if (!patienceLevels[kind]?.includes(level) || (expected!==undefined && expected!==level)) return false;
  if (s.columns.length !== (spider ? 10 : 7) || s.hidden.length !== s.columns.length ||
      !s.columns.every((pile, i) => Array.isArray(pile) && Number.isInteger(s.hidden[i]) &&
        s.hidden[i] >= 0 && s.hidden[i] <= Math.max(0, pile.length - 1))) return false;
  if (!s.foundations.every(pile => Array.isArray(pile) && pile.every((c,j) => suit(c) === suit(pile[0]) && rank(c) === j + 1))) return false;
  if (!s.completed.every(pile => Array.isArray(pile) && pile.length === 13 &&
      pile.every((c,i) => rank(c) === 13-i && suit(c,level) === suit(pile[0],level)))) return false;
  if (spider ? (s.waste.length || s.foundations.some(p => p.length) || s.stock.length % 10) : s.completed.length) return false;
  const cards = [...s.stock, ...s.waste, ...s.columns.flat(), ...s.foundations.flat(), ...s.completed.flat()];
  const count = spider ? 104 : 52;
  return cards.length === count && new Set(cards).size === count &&
    cards.every(c => Number.isInteger(c) && c >= 0 && c < count);
}

function reveal(s, column) {
  s.hidden[column] = Math.min(s.hidden[column], Math.max(0, s.columns[column].length - 1));
}

function collectSpider(s, column) {
  const pile = s.columns[column];
  while (pile.length - s.hidden[column] >= 13) {
    const run = pile.slice(-13);
    if (!run.every((c, i) => rank(c) === 13 - i && suit(c,s.suits) === suit(run[0],s.suits))) break;
    s.completed.push(pile.splice(-13));
    reveal(s, column);
  }
}

const drawCount=s=>s.draw===2||s.draw===3?s.draw:1;
export function drawStock(s) {
  if (s.kind === 'spider') {
    if (s.stock.length < 10 || s.columns.some(pile => !pile.length)) return false;
    s.columns.forEach(pile => pile.push(s.stock.pop()));
    s.columns.forEach((_, i) => collectSpider(s, i));
  } else if (s.stock.length) {
    const count=Math.min(drawCount(s),s.stock.length);
    for(let i=0;i<count;i++)s.waste.push(s.stock.pop());
  } else if (s.waste.length) {
    s.stock = s.waste.reverse(); s.waste = [];
  } else return false;
  s.moves++;
  return true;
}

function sourcePile(s, src) {
  if (src.type === 'column') return s.columns[src.col];
  if (src.type === 'foundation') return s.foundations[src.col];
  if (src.type === 'waste') return s.waste;
}
export function selectable(s, src) {
  if (!src) return false;
  const pile = sourcePile(s, src);
  if (!pile || !Number.isInteger(src.at) || src.at < 0 || src.at >= pile.length) return false;
  if (src.type !== 'column') return s.kind !== 'spider' && src.at === pile.length - 1;
  if (src.at < s.hidden[src.col]) return false;
  for (let i = src.at + 1; i < pile.length; i++) {
    const a = pile[i - 1], b = pile[i];
    if (rank(a) !== rank(b) + 1 || (s.kind === 'spider' ? suit(a,s.suits) !== suit(b,s.suits) : red(a) === red(b))) return false;
  }
  return true;
}

function acceptsFoundation(pile, card) {
  return rank(card) === pile.length + 1 && (!pile.length || suit(card) === suit(pile[0]));
}
function acceptsColumn(kind, pile, card) {
  const top = pile.at(-1);
  if (top === undefined) return kind === 'spider' || rank(card) === 13;
  return rank(top) === rank(card) + 1 && (kind === 'spider' || red(top) !== red(card));
}

// Check the top now, the rest of this pass, then one complete redeal.
// A removal can shift the batch boundaries, so neither the old pass nor the
// current stock alone suffices. Without a move every further pass repeats.
function wasteHasMove(s,playable) {
  if(s.waste.length && playable(s.waste.at(-1)))return true;
  const order=s.waste.concat(s.stock.slice().reverse()), batch=drawCount(s);
  function reachableFrom(offset) {
    while(offset<order.length) {
      offset=Math.min(order.length,offset+batch);
      if(playable(order[offset-1]))return true;
    }
    return false;
  }
  return reachableFrom(s.waste.length) || reachableFrom(0);
}

// A whole king pile moved to an empty space or a relabelled ace unlocks
// nothing. Returning a foundation card to the tableau can unlock a move.
export function klondikeHasMove(s) {
  const toBase = card => s.foundations.some(p => acceptsFoundation(p,card));
  const toColumn = card => s.columns.some(p => acceptsColumn(s.kind,p,card));
  const playable = card => toBase(card) || toColumn(card);
  if (wasteHasMove(s,playable)) return true;
  if (s.foundations.some(p => p.length && toColumn(p.at(-1)))) return true;
  return s.columns.some((pile,col) => {
    if (pile.length && toBase(pile.at(-1))) return true;
    for (let at=s.hidden[col]; at<pile.length; at++) {
      if (!selectable(s,{type:'column',col,at})) continue;
      if (s.columns.some((dest,i) => i!==col && (at>0 || dest.length>0) && acceptsColumn(s.kind,dest,pile[at]))) return true;
    }
    return false;
  });
}

export function canMoveCards(s, src, dest) {
  if (!selectable(s, src) || !dest || (src.type === dest.type && src.col === dest.col)) return false;
  const from = sourcePile(s, src), card = from[src.at];
  let pile;
  if (dest.type === 'foundation' && s.kind !== 'spider') {
    pile = s.foundations[dest.col];
    if (!pile || src.at !== from.length - 1 || !acceptsFoundation(pile,card)) return false;
  } else if (dest.type === 'column') {
    pile = s.columns[dest.col];
    if (!pile || !acceptsColumn(s.kind,pile,card)) return false;
  } else return false;
  return true;
}

export function moveCards(s, src, dest) {
  if (!canMoveCards(s,src,dest)) return false;
  const from = sourcePile(s,src);
  const pile = sourcePile(s,dest);
  pile.push(...from.splice(src.at));
  if (src.type === 'column') reveal(s, src.col);
  if (s.kind === 'spider') collectSpider(s, dest.col);
  s.moves++;
  return true;
}
export function patienceWon(s) {
  return s.kind === 'spider' ? s.completed.length === 8 : s.foundations.every(p => p.length === 13);
}
