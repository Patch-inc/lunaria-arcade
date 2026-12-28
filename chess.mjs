import {randomIndex} from './deck.mjs';

// Board indices run from a8 (0) to h1 (63). Capitals are white, seat zero.
const pieces = ['PNBRQK','pnbrqk'];
const kings = ['K','k'], pawns = ['P','p'], rooks = ['R','r'];
const files = 'abcdefgh';
const file = cell => cell & 7;
const row = cell => cell >> 3;
const squareName = cell => files[file(cell)] + (8-row(cell));
const side = piece => piece === '' ? -1 : piece < 'a' ? 0 : 1;
const diagonals = [[1,1],[1,-1],[-1,1],[-1,-1]];
const straights = [[1,0],[-1,0],[0,1],[0,-1]];
const directions = [...diagonals,...straights];
const jumps = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[-1,2],[1,-2],[-1,-2]];
const eachSquare = compute => Array.from({length:64},(_,i)=>compute(i));
function offset(cell,dx,dy) {
  const x=file(cell)+dx, y=row(cell)+dy;
  return x<0 || x>7 || y<0 || y>7 ? -1 : y*8+x;
}
const targets = steps => eachSquare(cell=>steps.map(([x,y])=>offset(cell,x,y)).filter(i=>i>=0));
const kingTargets = targets(directions);
const knightTargets = targets(jumps);
const pawnTargets = [targets([[-1,-1],[1,-1]]), targets([[-1,1],[1,1]])];
const rays = eachSquare(cell=>directions.map(([dx,dy])=>{
  const line=[];
  for(let next=offset(cell,dx,dy);next>=0;next=offset(next,dx,dy))line.push(next);
  return line;
}));

// Each bit records the original king and rook still being eligible to castle.
const home = [60,4];
const castleRights = [
  {bit:1,king:60,rook:63,step:1}, {bit:2,king:60,rook:56,step:-1},
  {bit:4,king:4,rook:7,step:1}, {bit:8,king:4,rook:0,step:-1}
];
const retainRights = eachSquare(cell=>castleRights.reduce((mask,right)=>
  cell===right.king || cell===right.rook ? mask & ~right.bit : mask,15));

function attacked(board,cell,by) {
  const [pawn,knight,bishop,rook,queen,king]=pieces[by];
  for(const from of pawnTargets[1-by][cell])if(board[from]===pawn)return true;
  for(const from of knightTargets[cell])if(board[from]===knight)return true;
  for(const from of kingTargets[cell])if(board[from]===king)return true;
  for(let d=0;d<8;d++){
    const slider=d<4?bishop:rook;
    for(const from of rays[cell][d]){
      const piece=board[from];
      if(!piece)continue;
      if(piece===slider||piece===queen)return true;
      break;
    }
  }
  return false;
}

function inCheck(position,seat=position.turn) {
  const {board}=position;
  return attacked(board,board.indexOf(kings[seat]),1-seat);
}

function castling(position,add) {
  const {board,turn,rights}=position, from=home[turn];
  if(!rights || board[from]!==kings[turn] || inCheck(position))return;
  for(const {bit,king,rook,step} of castleRights){
    if(king!==from || !(rights&bit) || board[rook]!==rooks[turn])continue;
    if(board[from+step] || board[from+2*step] || (step<0 && board[from-3]))continue;
    if(!attacked(board,from+step,1-turn))add(from,from+2*step);
  }
}

// Generate movement patterns first. The resulting position is tested for
// king safety even on en passant, when two different squares are vacated.
function candidates(position,tactical) {
  const {board,turn,ep}=position, moves=[];
  function add(from,to) {
    if(board[from]===pawns[turn] && (to<8||to>=56)){
      for(const promotion of 'qrbn')moves.push({type:'move',from,to,promotion});
    }else if(!tactical || board[to] || (board[from]===pawns[turn] && to===ep)){
      moves.push({type:'move',from,to});
    }
  }
  for(let from=0;from<64;from++){
    const piece=board[from];
    if(side(piece)!==turn)continue;
    const type=piece.toLowerCase();
    if(type==='p'){
      const step=turn?8:-8;
      if(!board[from+step]){
        add(from,from+step);
        if(row(from)===(turn?1:6) && !board[from+2*step])add(from,from+2*step);
      }
      for(const to of pawnTargets[turn][from]){
        if(side(board[to])===1-turn || (to===ep && board[to-step]===pawns[1-turn]))add(from,to);
      }
    }else if(type==='n'||type==='k'){
      for(const to of (type==='n'?knightTargets:kingTargets)[from]){
        if(side(board[to])!==turn)add(from,to);
      }
    }else{
      const first=type==='r'?4:0, end=type==='b'?4:8;
      for(let d=first;d<end;d++){
        for(const to of rays[from][d]){
          if(side(board[to])!==turn)add(from,to);
          if(board[to])break;
        }
      }
    }
  }
  if(!tactical)castling(position,add);
  return moves;
}

function after(position,move) {
  const {turn,rights,ep}=position, {from,to,promotion}=move;
  const board=position.board.slice(), piece=board[from];
  const pawn=piece===pawns[turn];
  if(pawn && to===ep)board[to+(turn?-8:8)]='';
  if(piece===kings[turn] && Math.abs(from-to)===2){
    const step=Math.sign(to-from);
    board[from+step]=rooks[turn];
    board[from+(step===1?3:-4)]='';
  }
  board[from]='';
  board[to]=promotion ? (turn ? promotion : promotion.toUpperCase()) : piece;
  return {board,turn:1-turn,rights:rights&retainRights[from]&retainRights[to],
    ep:pawn && Math.abs(from-to)===16 ? (from+to)/2 : -1,
    halfmove:pawn || position.board[to] ? 0 : position.halfmove+1};
}

function legal(position) {
  return candidates(position,false).filter(move=>!inCheck(after(position,move),position.turn));
}

export function chessMoves(table) {
  return table.result ? [] : legal(table);
}

function repetitionKey(position,moves) {
  // A nominal en passant square counts only when the capture is legal.
  const {board,turn,rights,ep}=position;
  const canTake=ep>=0 && moves.some(m=>m.to===ep && board[m.from]===pawns[turn]);
  return board.map(piece=>piece||'.').join('')+' '+turn+' '+rights+' '+(canTake?ep:-1);
}

function insufficient(board) {
  let bishops=0, knights=0, colour=-1;
  for(let i=0;i<64;i++){
    const piece=board[i].toLowerCase();
    if(!piece||piece==='k')continue;
    if(piece==='n'){knights++;continue;}
    if(piece!=='b')return false;
    const squareColour=(file(i)+row(i))%2;
    if(colour>=0 && colour!==squareColour)return false;
    colour=squareColour;
    bishops++;
  }
  return !knights || (!bishops && knights===1);
}

function notation(board,moves,move,capture) {
  const {from,to,promotion}=move, piece=board[from].toUpperCase();
  if(piece==='K' && Math.abs(from-to)===2)return to>from?'O-O':'O-O-O';
  let prefix=piece;
  if(piece==='P'){
    prefix=capture?files[file(from)]:'';
  }else{
    const others=moves.filter(m=>m.to===to && m.from!==from && board[m.from]===board[from]);
    if(others.length){
      if(!others.some(m=>file(m.from)===file(from)))prefix+=files[file(from)];
      else if(!others.some(m=>row(m.from)===row(from)))prefix+=8-row(from);
      else prefix+=squareName(from);
    }
  }
  return prefix+(capture?'x':'')+squareName(to)+(promotion?'='+promotion.toUpperCase():'');
}

export function startChess(level=1) {
  const board=[...'rnbqkbnrpppppppp',...Array(32).fill(''),...'PPPPPPPPRNBQKBNR'];
  const table={board,turn:0,rights:15,ep:-1,halfmove:0,level:[0,1,2].includes(level)?level:1,
    last:null,check:false,result:null,history:[],captured:[]};
  table.positions=[repetitionKey(table,[])];
  return table;
}

function outcome(reason,winner=null) {
  const points=winner===null?[0.5,0.5]:[0,0];
  if(winner!==null)points[winner]=1;
  return {reason,winner,points};
}

export function chessAction(table,action) {
  if(table.result || !action)return false;
  if(action.type==='resign'){
    table.result=outcome('resign',1-table.turn);
    return true;
  }
  if(action.type!=='move')return false;
  const moves=legal(table);
  const move=moves.find(m=>m.from===action.from && m.to===action.to && m.promotion===action.promotion);
  if(!move)return false;
  const {from,to,promotion}=move, piece=table.board[from];
  const enPassant=piece===pawns[table.turn] && to===table.ep;
  const capture=enPassant?pawns[1-table.turn]:table.board[to];
  let san=notation(table.board,moves,move,capture);
  const previousRights=table.rights;
  Object.assign(table,after(table,move));
  if(capture)table.captured.push(capture);
  table.check=inCheck(table);
  const replies=legal(table);
  if(table.halfmove===0 || previousRights!==table.rights)table.positions=[];
  const key=repetitionKey(table,replies);
  table.positions.push(key);
  if(!replies.length)table.result=table.check ? outcome('mate',1-table.turn) : outcome('stalemate');
  else if(insufficient(table.board))table.result=outcome('material');
  else if(table.halfmove>=100)table.result=outcome('fifty');
  else if(table.positions.filter(item=>item===key).length>=3)table.result=outcome('repetition');
  if(table.check)san+=replies.length?'+':'#';
  table.last={from,to,piece,capture,promotion:promotion||'',san};
  table.history.push(san);
  return true;
}

export function chessView(table,seat) {
  return {board:table.board.slice(),level:table.level,last:table.last && {...table.last},check:table.check,
    history:table.history.slice(),captured:table.captured.slice(),moves:seat===table.turn?chessMoves(table):[],
    ep:table.ep,rights:table.rights,halfmove:table.halfmove,positions:table.positions.slice(),you:seat};
}

// The evaluation favours sound development and king safety early on. Once
// material comes off, the king joins the game and passed pawns gain weight.
const value={p:100,n:320,b:335,r:505,q:930,k:0};
const centre=eachSquare(i=>7-Math.abs(3.5-file(i))-Math.abs(3.5-row(i)));
const fileBits=eachSquare(i=>1<<file(i));
const neighbourFiles=fileBits.map(bit=>(bit<<1)|(bit>>1));
function evaluate(position) {
  const {board,turn}=position;
  let score=0, material=0;
  const bishops=[0,0], pawnFiles=[0,0], kingSquares=[0,0], pawnSquares=[];
  for(let i=0;i<64;i++){
    const piece=board[i];
    if(!piece)continue;
    const owner=side(piece), type=piece.toLowerCase(), advance=owner?row(i):7-row(i);
    let bonus=0;
    switch(type){
      case 'p':
        bonus=centre[i]*4+advance*3;
        if((file(i)===3 || file(i)===4) && advance>=2)bonus+=advance===2?10:21;
        if(pawnFiles[owner]&fileBits[i])bonus-=15;
        pawnFiles[owner]|=fileBits[i];
        pawnSquares.push(i);
        break;
      case 'n': bonus=centre[i]*9-(advance===0?10:0); break;
      case 'b': bonus=centre[i]*4-(advance===0?9:0); bishops[owner]++; break;
      case 'r': bonus=advance===6?20:0; break;
      case 'q': bonus=centre[i]*2; break;
      case 'k': kingSquares[owner]=i; break;
    }
    if(type!=='p')material+=value[type];
    score+=(owner?-1:1)*(value[type]+bonus);
  }
  for(const i of pawnSquares){
    const owner=side(board[i]), advance=owner?row(i):7-row(i);
    let bonus=(pawnFiles[owner]&neighbourFiles[i])?0:-11;
    if(advance>=3){
      const passed=!pawnSquares.some(j=>board[j]!==board[i] && Math.abs(file(i)-file(j))<=1 &&
        (owner?row(j)>row(i):row(j)<row(i)));
      if(passed)bonus+=advance*advance*(material<2300?4:2);
    }
    score+=(owner?-1:1)*bonus;
  }
  for(const owner of [0,1]){
    const king=kingSquares[owner];
    let bonus=bishops[owner]>=2?28:0;
    if(material<2300){
      bonus+=centre[king]*10;
    }else{
      bonus-=centre[king]*8;
      if(row(king)===(owner?0:7) && (file(king)===6||file(king)===2))bonus+=38;
      for(const to of pawnTargets[owner][king])if(board[to]===pawns[owner])bonus+=10;
    }
    score+=(owner?-1:1)*bonus;
  }
  return turn?-score:score;
}

const MATE=100000;
function priority(position,move) {
  const {from,to,promotion}=move, victim=position.board[to];
  const attacker=position.board[from].toLowerCase();
  if(promotion)return 20000+value[promotion];
  if(victim)return 10000+10*value[victim.toLowerCase()]-value[attacker];
  if(attacker==='p' && to===position.ep)return 10900;
  if(attacker==='k' && Math.abs(from-to)===2)return 50;
  return centre[to]-centre[from];
}

// Negamax with alpha-beta pruning and a short capture search at the horizon.
// A checked side must evade the check even when only captures are being searched.
function search(position,depth,alpha,beta,ply,budget) {
  budget.nodes++;
  if(budget.nodes>budget.limit || (budget.nodes%32===0 && performance.now()>=budget.deadline)){
    budget.stopped=true;
    return 0;
  }
  const checked=inCheck(position);
  const tactical=depth<=0 && !checked;
  if(depth<=-3)return evaluate(position);
  if(tactical){
    const standPat=evaluate(position);
    if(standPat>=beta)return standPat;
    alpha=Math.max(alpha,standPat);
  }
  const moves=candidates(position,tactical);
  moves.sort((a,b)=>priority(position,b)-priority(position,a));
  let found=false;
  for(const move of moves){
    const next=after(position,move);
    if(inCheck(next,position.turn))continue;
    found=true;
    const score=-search(next,depth-1,-beta,-alpha,ply+1,budget);
    if(budget.stopped)return 0;
    if(score>=beta)return score;
    if(score>alpha)alpha=score;
  }
  if(!found && !tactical)return checked?-MATE+ply:0;
  return alpha;
}

function rateMove(position,move,positions) {
  const next=after(position,move), check=inCheck(next);
  const draw=next.halfmove>=100 || insufficient(next.board);
  const noReply=!candidates(next,false).some(reply=>!inCheck(after(next,reply),next.turn));
  const mate=check && noReply;
  let repetitions=0;
  if(next.halfmove && positions?.length){
    const key=repetitionKey(next,[]);
    repetitions=positions.filter(p=>p===key).length;
  }
  const forced=mate || draw || noReply || repetitions>=2;
  const penalty=repetitions===1?22:0;
  // Even if a slow handset exhausts its budget before depth two, avoid
  // trading a valuable piece for a defended, cheaper target.
  const exposed=value[next.board[move.to].toLowerCase()];
  const taken=value[position.board[move.to].toLowerCase()]||0;
  const risk=exposed>taken && attacked(next.board,move.to,next.turn)?exposed:0;
  const score=forced ? (mate?MATE-1:0) : -evaluate(next)-penalty-risk;
  return {move,next,score,forced,penalty};
}

// Mix a few sound central openings before searching independently.
const openings = new Map([
  ['', ['e2e4','d2d4','c2c4','g1f3']],
  ['e4', ['e7e5','c7c5','e7e6','c7c6']],
  ['d4', ['d7d5','g8f6']],
  ['c4', ['e7e5','g8f6','c7c5']],
  ['Nf3', ['d7d5','g8f6','c7c5']],
  ['e4 e5', ['g1f3','b1c3','f1c4']],
  ['e4 c5', ['g1f3','b1c3','c2c3']],
  ['d4 d5', ['c2c4','g1f3','c1f4']],
  ['e4 e5 Nf3', ['b8c6','g8f6']],
  ['e4 c5 Nf3', ['d7d6','b8c6','e7e6']],
  ['d4 d5 c4', ['e7e6','c7c6','d5c4']]
]);

export function chessBot(view) {
  if(!view.moves.length)return null;
  const position={...view,turn:view.you};
  const {level}=view;
  const budget={nodes:0,limit:level===2?15000:1400,deadline:performance.now()+(level===2?95:20),stopped:false};
  const choices=view.moves.map(move=>rateMove(position,move,view.positions));
  const mate=choices.find(choice=>choice.score===MATE-1);
  if(mate)return mate.move;
  if(view.rights===15 && view.history.length<4){
    const line=openings.get(view.history.join(' '));
    if(line){
      const book=view.moves.filter(m=>line.includes(squareName(m.from)+squareName(m.to)));
      if(book.length)return book[randomIndex(book.length)];
    }
  }
  choices.sort((a,b)=>b.score-a.score);
  if(level===0){
    // Beginners still convert obvious opportunities, but sometimes choose a
    // plausible alternative without seeing the opponent's recapture.
    const options=choices.filter(choice=>choice.score>=choices[0].score-65);
    return options[randomIndex(Math.min(6,options.length))].move;
  }
  const tolerance=level===2?7:17;
  for(let depth=2;depth<=(level===2?5:2);depth++){
    const scores=[];
    let best=-MATE;
    for(const choice of choices){
      const score=choice.forced?choice.score:
        -search(choice.next,depth-1,-MATE,-best+tolerance+1,1,budget)-choice.penalty;
      if(budget.stopped)break;
      scores.push(score);
      if(score>best)best=score;
    }
    // Never mix incomplete scores with the previous, fully searched depth.
    if(budget.stopped)break;
    choices.forEach((choice,i)=>{choice.score=scores[i];});
    choices.sort((a,b)=>b.score-a.score);
    if(best>MATE-100)break;
  }
  const options=choices.filter(choice=>choice.score>=choices[0].score-tolerance);
  return options[randomIndex(options.length)].move;
}

