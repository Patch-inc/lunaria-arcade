import {LINES,startLines,linesAction,linesView,linesBot} from './lines-core.mjs';
import {startFleetGame,fleetAction,fleetView,fleetBot} from './battleship.mjs';
import {startChess,chessAction,chessView,chessBot} from './chess.mjs';
import {randomIndex} from './deck.mjs';
import {startBackgammon,backgammonAction,backgammonMoves,backgammonPoints,backgammonBot} from './backgammon.mjs';
import {startItalian,italianAction,italianView,italianBot} from './italian-cards.mjs';

export const ITALIAN_GAMES=['briscola','scopa','tressette','sette','scopone'];
export const DUELS=['backgammon','battleship','chess',...ITALIAN_GAMES,...LINES];
const target={scopa:11,scopone:21,tressette:21,sette:5};
function newTable(kind,dealer,level,count) {
  if(LINES.includes(kind))return startLines(kind,level,dealer);
  switch(kind){
    case 'chess':return startChess(level);
    case 'battleship':return startFleetGame();
    case 'backgammon':return startBackgammon();
    default:return startItalian(kind,dealer,count);
  }
}
const applyMove={four:linesAction,tris:linesAction,megatris:linesAction,chess:chessAction,battleship:fleetAction,backgammon:backgammonAction};
export function startDuel(kind,players,previous=null,level=1,previousStarter=null) {
  const n=players.length;
  const validSize=n===2?kind!=='scopone':n===4 && ITALIAN_GAMES.includes(kind);
  if(!DUELS.includes(kind)||!validSize||new Set(players).size!==n)throw Error('minSeats');
  let dealer=Number.isInteger(previous?.table.dealer)?(previous.table.dealer+1)%n:randomIndex(n);
  if(LINES.includes(kind)&&[0,1].includes(previousStarter))dealer=1-previousStarter;
  if(kind==='sette' && previous){
    const t=previous.table;
    dealer=t.result.nextDealer??(t.result.royal?t.result.winner:t.dealer);
  }
  const slots=kind==='sette'?n:2;
  return {kind,players:[...players],number:previous?previous.number+1:1,totals:previous?previous.totals.slice():Array(slots).fill(0),
    table:newTable(kind,dealer,level,n),matchDone:false,result:null};
}
export function duelMove(s,id,action) {
  if(s.result || s.players[s.table.turn]!==id || !action || typeof action!=='object')throw Error('invalid');
  const bg=s.kind==='backgammon', t=s.table;
  const apply=applyMove[s.kind]||italianAction;
  if(!apply(t,action))throw Error('invalid');
  if(bg && t.off[t.turn]===15){
    const points=[0,0];points[t.turn]=backgammonPoints(t,t.turn);s.result={points};
  }else if(!bg && t.result)s.result=t.result;
  if(s.result){
    s.totals=s.totals.map((v,i)=>v+s.result.points[i]);
    const high=Math.max(...s.totals);
    s.matchDone=!target[s.kind] || (high>=target[s.kind] && s.totals.filter(n=>n===high).length===1);
  }
  return s;
}
export function duelView(s,id) {
  const p=s.players.indexOf(id), t=s.table;
  if(p<0)throw Error('wrong-seat');
  let board;
  switch(s.kind){
    case 'chess':board=chessView(t,p);break;
    case 'battleship':board=fleetView(t,p);break;
    case 'backgammon':
      board={board:t.board.slice(),bar:t.bar.slice(),off:t.off.slice(),dice:t.dice.slice(),roll:t.roll.slice(),
        opening:t.opening,passed:t.passed,moves:p===t.turn&&!s.result?backgammonMoves(t):[]};
      break;
    default:board=LINES.includes(s.kind)?linesView(t,p):italianView(t,p);
  }
  return {...board,kind:s.kind,you:p,players:s.players.slice(),turn:s.result?null:s.players[t.turn],
    number:s.number,totals:s.totals.slice(),result:LINES.includes(s.kind)?board.result:s.result,matchDone:s.matchDone};
}
export function duelBot(v,level) {
  if(LINES.includes(v.kind))return linesBot(v);
  if(v.kind==='chess')return chessBot(v);
  if(v.kind==='battleship')return fleetBot(v,level);
  return v.kind==='backgammon'?backgammonBot(v,v.moves,v.you,level):italianBot(v,v.you,level);
}

