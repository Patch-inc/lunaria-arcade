import {randomIndex} from './deck.mjs';
import {BALANCE} from './prisma-balance.mjs';
// Board coordinates start in the upper left. A form's row pattern is its stable save ID.
export const SIZE = 8;
export const COLORS = 7;
export const MODES = ['easy', 'normal', 'hard'];
export const SHAPES = new Map();

function orientations(pattern) {
  let rows = pattern.split('/');
  const forms = new Set();
  for (let turn = 0; turn < 4; turn++) {
    const id = rows.join('/');
    forms.add(id);
    if (!SHAPES.has(id)) {
      const cells = [];
      rows.forEach((row,y) => [...row].forEach((bit,x) => {
        if (bit === '1') cells.push({x,y});
      }));
      SHAPES.set(id, {id, rows, cells, w:rows[0].length, h:rows.length, anchor:cells[0]});
    }
    rows = Array.from({length:rows[0].length}, (_,x) => rows.map(row => row[x]).reverse().join(''));
  }
  return [...forms];
}

// A family is counted once, then its distinct rotations are equiprobable.
// Historical forms remain playable only in saved trays.
for (const legacy of ['010/111/010','110/010/011']) orientations(legacy);
const families=Object.keys(BALANCE.families).map(family=>({
  family,tier:BALANCE.families[family][0],ids:orientations(family)
}));
export const catalogue=families.flatMap(({family,tier,ids})=>
  ids.map(id=>({family,tier,shape:SHAPES.get(id)})));
const tiers=MODES.map((_,m)=>[0,1,2].map(tier=>{
  let total=0;
  const pool=families.filter(f=>f.tier===tier).map(f=>{
    const weight=BALANCE.families[f.family][1+m];
    if(!Number.isSafeInteger(weight)||weight<=0)throw new RangeError('Bad Prisma family weight');
    return {...f,weight,upper:total+=weight};
  });
  return {pool,total};
}));

// A native bounded integer is used for every draw of every new game. An
// explicit 32-bit seed keeps historical v1 saves and simulations reproducible.
// Its isolated Mulberry32 stream uses integer rejection, never rounded floats.
function seeded(seed) {
  let state=seed>>>0;
  return {
    get state(){return state;},
    index(n){
      const size=4294967296, cut=size-size%n;
      let word;
      do{
        state=(state+0x6D2B79F5)>>>0;
        let z=Math.imul(state^(state>>>15),state|1);
        z^=z+Math.imul(z^(z>>>7),z|61);
        word=(z^(z>>>14))>>>0;
      }while(word>=cut);
      return word%n;
    }
  };
}
const native={state:null,index:randomIndex};
const SCALE=1000000;
function weights(mode,moves){
  const cfg=BALANCE.curves[mode], p=-Math.expm1(-moves/cfg.time);
  const pair=(a,b)=>Math.round((a+(b-a)*p)*(SCALE/100));
  const small=pair(cfg.start[0],cfg.end[0]),large=pair(cfg.start[1],cfg.end[1]);
  return [small,SCALE-small-large,large];
}
export function pieceOdds(mode,moves){
  const [small,medium,large]=weights(mode,moves);
  return {small:small/SCALE,medium:medium/SCALE,large:large/SCALE};
}
export function pieceDistribution(mode,moves){
  const odds=weights(mode,moves), out={};
  for(const {pool,total} of tiers[MODES.indexOf(mode)]){
    for(const {tier,ids,weight} of pool){
      const p=odds[tier]/SCALE*weight/total/ids.length;
      for(const id of ids)out[id]=p;
    }
  }
  return out;
}

// Draws with replacement, independent of board, score, combo, last tray and
// player choices. Only the colors are drawn without replacement, for contrast.
export function deal(mode,moves,seed=null){
  const rng=seed===null?native:seeded(seed);
  const [small,medium]=weights(mode,moves), pools=tiers[MODES.indexOf(mode)];
  const hand=[], colors=Array.from({length:COLORS},(_,i)=>i+1);
  while(hand.length<3){
    const roll=rng.index(SCALE);
    const {pool,total}=pools[roll<small?0:roll<small+medium?1:2];
    const familyRoll=rng.index(total);
    const {ids}=pool.find(f=>familyRoll<f.upper);
    const shape=ids[rng.index(ids.length)];
    const color=colors.splice(rng.index(colors.length),1)[0];
    hand.push({shape,color});
  }
  return {hand,seed:rng.state,lastDeal:hand.map(p=>p.shape)};
}

export function fits(board,shape,x,y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 &&
    x+shape.w <= SIZE && y+shape.h <= SIZE &&
    shape.cells.every(c => board[(y+c.y)*SIZE+x+c.x] === 0);
}

function positions(board,shape,limit=Infinity) {
  const result = [];
  for (let y=0; y<=SIZE-shape.h; y++) {
    for (let x=0; x<=SIZE-shape.w; x++) {
      if (fits(board,shape,x,y)) {
        result.push({x,y});
        if (result.length===limit) return result;
      }
    }
  }
  return result;
}
export function canPlay(board,piece) {
  return !!piece && positions(board,SHAPES.get(piece.shape),1).length > 0;
}

export function project(board,piece,x,y) {
  const shape = piece && SHAPES.get(piece.shape);
  if (!shape || !fits(board,shape,x,y)) return null;
  const next = board.slice();
  const placed = shape.cells.map(c => (y+c.y)*SIZE + x+c.x);
  for (const i of placed) next[i] = piece.color;

  const rows = [], cols = [];
  for (let a=0; a<SIZE; a++) {
    let fullRow=true, fullCol=true;
    for (let b=0; b<SIZE; b++) {
      if (!next[a*SIZE+b]) fullRow=false;
      if (!next[b*SIZE+a]) fullCol=false;
    }
    if (fullRow) rows.push(a);
    if (fullCol) cols.push(a);
  }
  // Identify all lines before clearing: an intersection belongs to two lines and one cell.
  const removed=[];
  if (rows.length || cols.length) {
    for (let i=0; i<next.length; i++) {
      if (rows.includes(Math.floor(i/SIZE)) || cols.includes(i%SIZE)) {
        removed.push({index:i,color:next[i]});
        next[i]=0;
      }
    }
  }
  return {board:next,placed,removed,lines:rows.length+cols.length};
}

export function newRound(mode='normal',seed) {
  if (!MODES.includes(mode)) throw new RangeError('Unknown difficulty');
  const board=Array(SIZE*SIZE).fill(0);
  return {v:1,mode,board,score:0,moves:0,lines:0,combo:0,misses:0,...deal(mode,0,seed)};
}

export function isOver(round) {
  return !round.hand.some(piece => canPlay(round.board,piece));
}

export function play(round,slot,x,y) {
  if (!Number.isInteger(slot) || slot<0 || slot>=3) return null;
  const piece=round.hand[slot];
  const result=project(round.board,piece,x,y);
  if (!result) return null;
  let combo=round.combo, misses=round.misses;
  if (result.lines) { combo++; misses=0; }
  else if (combo) {
    misses++;
    if (misses===3) { combo=0; misses=0; }
  }
  const bonus=5*result.lines*(result.lines+1)*combo;
  const gain=result.placed.length+bonus;
  const next={...round,board:result.board,hand:round.hand.slice(),moves:round.moves+1,
    score:round.score+gain,lines:round.lines+result.lines,combo,misses};
  next.hand[slot]=null;
  if (next.hand.every(p=>p===null)) Object.assign(next,deal(next.mode,next.moves,next.seed));
  return {next, ...result, gain};
}

const nonnegative = n => Number.isSafeInteger(n) && n>=0;
export function validRound(round,mode) {
  if (!round || round.v!==1 || round.mode!==mode || !MODES.includes(mode) ||
      !Array.isArray(round.board) || round.board.length!==SIZE*SIZE ||
      !round.board.every(c=>Number.isInteger(c)&&c>=0&&c<=COLORS) ||
      (round.lastDeal!==undefined && (!Array.isArray(round.lastDeal) || round.lastDeal.length!==3 || !round.lastDeal.every(id=>SHAPES.has(id)))) ||
      !Array.isArray(round.hand) || round.hand.length!==3 || !round.hand.some(Boolean) ||
      !round.hand.every(p=>p===null || (p && SHAPES.has(p.shape) &&
        Number.isInteger(p.color) && p.color>=1 && p.color<=COLORS))) return false;
  return ['score','moves','lines','combo','misses'].every(k=>nonnegative(round[k])) &&
    (round.seed===null || (nonnegative(round.seed) && round.seed<=0xffffffff)) && round.misses<=2 && round.combo<=round.lines && (round.combo>0||round.misses===0);
}

