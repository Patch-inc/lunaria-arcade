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

// Family weights belong to the silhouette, not to the number of rotations.
// The old cross and five-cell staircase stay readable in unfinished games.
for (const legacy of ['010/111/010','110/010/011']) orientations(legacy);
const catalogue = [
  {'1':1,'11':2,'111':1.4,'10/11':1.6},
  {'11/11':1,'1111':1,'010/111':1,'011/110':1,'110/011':1,'100/111':1,'001/111':1},
  {'11111':1.4,'111/111':1.1,'111/111/111':.65,'100/100/111':1.25,'11/11/10':.8,'11/11/01':.8}
].flatMap((weights,tier)=>{
  const total=Object.values(weights).reduce((a,b)=>a+b,0);
  return Object.entries(weights).flatMap(([family,weight])=>{
    const ids=orientations(family);
    return ids.map(id=>({family,tier,shape:SHAPES.get(id),weight:weight/total/ids.length}));
  });
});

function generator(seed) {
  let state = seed >>> 0;
  return {
    get state() { return state; },
    next() {
      state = (state + 0x6D2B79F5) >>> 0;
      let z = Math.imul(state ^ (state >>> 15), state | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    }
  };
}
const pick = (list,rng) => list[Math.floor(rng.next()*list.length)];

export function pieceOdds(mode,moves) {
  const start = {easy:.05, normal:.34, hard:.63}[mode];
  // Half the increase takes about 153 placed shapes; pressure stays bounded in long runs.
  const pressure = start + .30 * (1 - Math.exp(-moves/220));
  const small = .56 - .43*pressure;
  const large = .065 + .33*pressure;
  return {small, medium:1-small-large, large};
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

function deal(board,mode,moves,seed,previous=[]) {
  const rng=generator(seed);
  const {small,medium,large}=pieceOdds(mode,moves);
  const odds=[small,medium,large], colors=Array.from({length:COLORS},(_,i)=>i+1);
  // Tight fits or a required line clear are less common at gentler settings.
  const tightWeight={easy:.25,normal:.45,hard:.7}[mode];
  const hand=[],families=new Set(),initial=new Set();
  let simulated=board,area=0,blocked=false;
  // Build one full solution, including any lines it clears. At every step
  // draw from legal orientations only, with no blind retry limit.
  while(hand.length<3){
    // Leave room for a cell per remaining slot. A 3x3 can no longer be
    // followed by another huge slab. A single always fits after clearing.
    const capacity=15-area-(2-hand.length);
    let total=0,best=-1;
    const pool=[];
    for(const {shape,family,tier,weight} of catalogue){
      // At most one piece can depend on clearing a line to become available.
      if(shape.cells.length>capacity || (blocked&&!initial.has(shape.id)))continue;
      // Prefer a new silhouette, then a different rotation before a repeat.
      const priority=!families.has(family)?2:hand.some(p=>p.shape===shape.id)?0:1;
      if(priority<best)continue;
      // Only count up to two fits until the actual draw (especially on open boards).
      const count=positions(simulated,shape,2).length;
      if(!count)continue;
      if(!hand.length)initial.add(shape.id);
      if(priority>best){best=priority;total=0;pool.length=0;}
      const fresh=previous.includes(shape.id) ? .28 : 1;
      const room=count===1 ? tightWeight : 1;
      const unlocked=initial.has(shape.id) ? 1 : tightWeight;
      total+=odds[tier]*weight*fresh*room*unlocked;
      pool.push({shape,family,total});
    }
    const roll=rng.next()*total;
    const {shape,family}=pool.find(p=>p.total>roll);
    const spot=pick(positions(simulated,shape),rng);
    const color=colors.splice(Math.floor(rng.next()*colors.length),1)[0];
    const piece={shape:shape.id,color};
    simulated=project(simulated,piece,spot.x,spot.y).board;
    if(!initial.has(shape.id))blocked=true;
    families.add(family);
    area+=shape.cells.length;
    hand.push(piece);
  }
  for(let i=hand.length-1;i>0;i--){
    const j=Math.floor(rng.next()*(i+1));
    [hand[i],hand[j]]=[hand[j],hand[i]];
  }
  // Keep the three IDs even as slots are consumed. Older v1 saves omit this.
  return {hand,seed:rng.state,lastDeal:hand.map(p=>p.shape)};
}

export function newRound(mode='normal',seed) {
  if (!MODES.includes(mode)) throw new RangeError('Unknown difficulty');
  const board=Array(SIZE*SIZE).fill(0);
  const start=seed===undefined?globalThis.crypto.getRandomValues(new Uint32Array(1))[0]:seed;
  return {v:1,mode,board,score:0,moves:0,lines:0,combo:0,misses:0,...deal(board,mode,0,start)};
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
  if (next.hand.every(p=>p===null)) Object.assign(next,deal(next.board,next.mode,next.moves,next.seed,next.lastDeal));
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
  return ['score','moves','lines','combo','misses','seed'].every(k=>nonnegative(round[k])) &&
    round.seed<=0xffffffff && round.misses<=2 && round.combo<=round.lines && (round.combo>0||round.misses===0);
}

// Expose the historical implementation to the offline benchmark only.
export {catalogue,deal};
