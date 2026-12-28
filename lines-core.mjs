import {createFourBot,fourLevels} from './lines-four.mjs';
import {randomIndex} from './deck.mjs';

export const LINES=Object.freeze(['four','tris','megatris']);
const DRAWN=2;
const squareOrder=[4,0,2,6,8,1,3,5,7];
const columnOrder=[3,2,4,1,5,0,6];

// Only uninterrupted windows are legal. Coordinates never wrap onto another row.
function windows(width,height,count){
  const paths=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){
      const end=x+(count-1)*dx;
      if(end<0||end>=width||y+(count-1)*dy>=height)continue;
      paths.push(Array.from({length:count},(_,i)=>(y+i*dy)*width+x+i*dx));
    }
  }
  return paths;
}
const triples=windows(3,3,3), fours=windows(7,6,4);
const through=(paths,size)=>Array.from({length:size},(_,i)=>paths.filter(line=>line.includes(i)));
const small=through(triples,9), large=through(fours,42);

const fourBot=createFourBot(fours,columnOrder);
export const linesLevelCount=kind=>kind==='four'?fourLevels:3;
export const normalizeLinesLevel=(kind,level)=>
  Number.isInteger(level)&&level>=0&&level<linesLevelCount(kind)?level:1;

export function startLines(kind,level=1,dealer=0){
  if(!LINES.includes(kind))throw Error('invalid');
  const mega=kind==='megatris', starter=dealer===1?1:0;
  return {kind,level:normalizeLinesLevel(kind,level),dealer:starter,turn:starter,
    cells:Array(mega?81:kind==='four'?42:9).fill(null),last:null,
    zones:mega?Array(9).fill(null):[],lines:mega?Array.from({length:9},()=>[]):[],
    forced:null,result:null};
}

export function fourLanding(cells,col){
  if(!Number.isInteger(col)||col<0||col>6||cells[col]!==null)return -1;
  for(let i=35+col;i>=0;i-=7)if(cells[i]===null)return i;
  return -1;
}

function legal(t,index){
  if(t.result||!Number.isInteger(index)||index<0)return false;
  if(t.kind==='four')return index<7&&t.cells[index]===null;
  if(index>=t.cells.length||t.cells[index]!==null)return false;
  const zone=Math.floor(index/9);
  return t.kind==='tris'||(t.zones[zone]===null&&(t.forced===null||t.forced===zone));
}

// Return move indices (columns for four, board*9 + cell for MegaTris).
// The bot visits central columns or central cells first to prune sooner.
function moves(t){
  if(t.result)return [];
  if(t.kind==='four')return columnOrder.filter(col=>t.cells[col]===null);
  if(t.kind==='tris')return squareOrder.filter(i=>t.cells[i]===null);
  const out=[];
  for(const z of t.forced===null?squareOrder:[t.forced]){
    if(t.zones[z]!==null)continue;
    for(const i of squareOrder)if(t.cells[9*z+i]===null)out.push(9*z+i);
  }
  return out;
}

function alignment(cells,paths,seat,offset=0){
  for(const path of paths){
    if(path.every(i=>cells[offset+i]===seat))return path.slice();
  }
  return null;
}
function full(cells,offset=0){
  for(let i=offset;i<offset+9;i++)if(cells[i]===null)return false;
  return true;
}

function place(t,index){
  const seat=t.turn, cell=t.kind==='four'?fourLanding(t.cells,index):index;
  t.cells[cell]=seat;
  t.last=cell;
  let win,draw=false;
  if(t.kind==='megatris'){
    const zone=Math.floor(cell/9), local=cell%9;
    const line=alignment(t.cells,small[local],seat,zone*9);
    if(line){
      t.zones[zone]=seat;
      t.lines[zone]=line;
      win=alignment(t.zones,small[zone],seat);
    }else if(full(t.cells,zone*9))t.zones[zone]=DRAWN;
    // The destination may be the very board just closed by this move.
    t.forced=t.zones[local]===null?local:null;
    draw=full(t.zones);
  }else if(t.kind==='four'){
    win=alignment(t.cells,large[cell],seat);
    draw=!columnOrder.some(col=>t.cells[col]===null);
  }else{
    win=alignment(t.cells,small[cell],seat);
    draw=full(t.cells);
  }
  t.turn=1-seat;
  if(win||draw){
    t.forced=null;
    t.result={winner:win?seat:null,points:win?(seat===0?[1,0]:[0,1]):[0,0],line:win||[]};
  }
}

export function linesAction(t,action){
  if(action?.type!=='play'||!legal(t,action.index))return false;
  place(t,action.index);
  return true;
}
export function linesView(t,you){
  const r=t.result;
  return {...t,you,cells:t.cells.slice(),zones:t.zones.slice(),lines:t.lines.map(line=>line.slice()),
    result:r?{...r,line:r.line.slice(),points:r.points.slice()}:null,
    moves:you===t.turn?moves(t).sort((a,b)=>a-b):[]};
}

// A drawn subgrid blocks a macro line for both players. At both scales,
// a live pair is much stronger than two disconnected marks.
function squareScore(cells,offset,seat){
  let score=0;
  for(const path of triples){
    let mine=0,theirs=0;
    for(const i of path){
      const v=cells[offset+i];
      if(v===seat)mine++;
      else if(v===DRAWN){mine=theirs=1;break}
      else if(v!==null)theirs++;
    }
    if(!theirs)score+=mine===2?11:mine*2;
    if(!mine)score-=theirs===2?11:theirs*2;
  }
  return score;
}

function evaluate(t){
  const seat=t.turn;
  if(t.kind==='tris')return squareScore(t.cells,0,seat);
  let score=40*squareScore(t.zones,0,seat);
  for(let z=0;z<9;z++){
    const v=t.zones[z];
    if(v===null){
      const local=squareScore(t.cells,z*9,seat);
      score+=local*(z===t.forced?3:z===4?2:1);
    }else if(v!==DRAWN)score+=v===seat?120:-120;
  }
  // Being sent to a closed board lets the next player choose any board.
  return score+(t.forced===null?55:0);
}

// Every legal move starts on an open board, so only one local result can
// change. Undo on a private working copy keeps search out of the saved game.
function undo(t,last,forced){
  const cell=t.last;
  t.cells[cell]=null;
  if(t.kind==='megatris'){
    const z=Math.floor(cell/9);
    if(t.zones[z]!==null){
      t.zones[z]=null;
      t.lines[z]=[];
    }
  }
  t.turn=1-t.turn;
  t.last=last;
  t.forced=forced;
  t.result=null;
}
const WIN=100000;
function search(t,depth,alpha,beta,ply,budget){
  if(t.result)return t.result.winner===null?0:ply-WIN;
  if(budget&&++budget.nodes%128===0&&(budget.nodes>=budget.limit||performance.now()>=budget.deadline)){
    budget.stopped=true;return 0;
  }
  if(depth===0)return evaluate(t);
  const last=t.last, forced=t.forced;
  for(const index of moves(t)){
    place(t,index);
    const score=-search(t,depth-1,-beta,-alpha,ply+1,budget);
    undo(t,last,forced);
    if(budget?.stopped)return 0;
    if(score>=beta)return score;
    if(score>alpha)alpha=score;
  }
  return alpha;
}
const pick=options=>options[randomIndex(options.length)];
const play=index=>({type:'play',index});

export function linesBot(view){
  if(view.result||!view.moves.length)return null;
  if(view.kind==='four')return play(fourBot(view,normalizeLinesLevel('four',view.level)));
  const t={...view,turn:view.you,cells:view.cells.slice(),zones:view.zones.slice(),lines:view.lines.slice()};
  const last=t.last, forced=t.forced, hard=t.level===2;
  const choices=[];
  for(const index of moves(t)){
    place(t,index);
    if(t.result?.winner===view.you)return play(index);
    let score=t.result?0:-evaluate(t);
    // Always check the full set of replies before running a timed search.
    // In MegaTris this includes every free board after the last move.
    for(const reply of moves(t)){
      const previous=t.last,destination=t.forced;
      place(t,reply);
      const lost=t.result?.winner===1-view.you;
      undo(t,previous,destination);
      if(lost){score=2-WIN;break}
    }
    undo(t,last,forced);
    choices.push({index,score});
  }
  choices.sort((a,b)=>b.score-a.score);
  if(!t.level){
    const safe=choices.filter(c=>c.score>2-WIN);
    return play(pick((safe.length?safe:choices).slice(0,4)).index);
  }

  // Classic Tris can be solved to the end. Larger games use iterative
  // deepening so the device always has a fully evaluated move to play.
  const tris=t.kind==='tris';
  const budget=tris?null:{nodes:0,limit:hard?43008:4352,deadline:performance.now()+(hard?85:24)};
  const maxDepth=tris?(hard?choices.length:3):(hard?6:3);
  const tolerance=hard?0:tris?6:12;
  for(let depth=2;depth<=maxDepth;depth++){
    const ranked=[];
    let best=-WIN;
    for(const {index} of choices){
      place(t,index);
      const score=-search(t,depth-1,-WIN,-best+tolerance+1,1,budget);
      undo(t,last,forced);
      if(budget?.stopped)break;
      ranked.push({index,score});
      best=Math.max(score,best);
    }
    if(budget?.stopped)break;
    choices.splice(0,choices.length,...ranked.sort((a,b)=>b.score-a.score));
    if(best>WIN-90)break;
  }
  const cutoff=choices[0].score-tolerance;
  return play(pick(choices.filter(c=>c.score>=cutoff)).index);
}
