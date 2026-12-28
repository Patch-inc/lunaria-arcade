import {randomIndex} from './deck.mjs';

export const BAR=24, OFF=-1;
const side=p=>p===0 ? 1 : -1;
const distance=(point,p)=>p===0 ? point+1 : 24-point;
const die=()=>1+randomIndex(6);

export function startingPoints() {
  const board=Array(24).fill(0);
  for(const [point,count] of [[23,2],[12,5],[7,3],[5,5]]){
    board[point]=count;
    board[23-point]=-count;
  }
  return board;
}

export function startBackgammon() {
  const board=startingPoints();
  let a=die(),b=die();
  while(a===b){a=die();b=die();}
  return {board,bar:[0,0],off:[0,0],turn:a>b?0:1,dice:[a,b],roll:[a,b],opening:true,passed:null};
}

function steps(s,p,d) {
  const result=[], color=side(p);
  const fromBar=s.bar[p]>0;
  const home=!fromBar && s.board.every((count,i)=>count*color<=0 || distance(i,p)<=6);
  for(let from=fromBar?BAR:0; from<=(fromBar?BAR:23); from++){
    if(!fromBar && s.board[from]*color<=0)continue;
    const dest=fromBar ? (p===0?24-d:d-1) : from-color*d;
    if(dest>=0 && dest<24) {
      if(s.board[dest]*color>=-1) result.push({from,to:dest,die:d});
    } else if(home && (distance(from,p)===d || !s.board.some((n,i)=>n*color>0 && distance(i,p)>distance(from,p)))){
      result.push({from,to:OFF,die:d});
    }
  }
  return result;
}
function applyStep(s,p,m) {
  const color=side(p);
  if(m.from===BAR)s.bar[p]--;else s.board[m.from]-=color;
  if(m.to===OFF){s.off[p]++;return;}
  if(s.board[m.to]===-color){s.board[m.to]=0;s.bar[1-p]++;}
  s.board[m.to]+=color;
}
function without(dice,d){const rest=dice.slice();rest.splice(rest.indexOf(d),1);return rest;}
function positionAfter(s,p,m) {
  const next={board:s.board.slice(),bar:s.bar.slice(),off:s.off.slice()};
  applyStep(next,p,m);
  return next;
}
// At most four dice remain. Stop a branch as soon as every die can be used.
function maxSteps(s,p,dice) {
  let best=0;
  for(const d of new Set(dice))for(const m of steps(s,p,d)){
    if(dice.length===1)return 1;
    best=Math.max(best,1+maxSteps(positionAfter(s,p,m),p,without(dice,d)));
    if(best===dice.length)return best;
  }
  return best;
}
export function backgammonMoves(s) {
  const p=s.turn, candidates=[];
  let longest=0;
  for(const d of new Set(s.dice))for(const m of steps(s,p,d)){
    const count=1+maxSteps(positionAfter(s,p,m),p,without(s.dice,d));
    if(count>longest){candidates.length=0;longest=count;}
    if(count===longest)candidates.push(m);
  }
  if(longest===1 && s.dice.length===2 && s.dice[0]!==s.dice[1]){
    const largest=Math.max(...candidates.map(m=>m.die));
    return candidates.filter(m=>m.die===largest);
  }
  return candidates;
}
function endTurn(s,passed) {
  s.passed=passed?s.turn:null;
  s.turn=1-s.turn;s.dice=[];
}
export function backgammonAction(s,action) {
  if(s.off.includes(15))return false;
  if(action.type==='roll' && !s.dice.length){
    const a=die(),b=die();
    s.opening=false;s.passed=null;s.roll=[a,b];s.dice=a===b?[a,a,a,a]:[a,b];
    if(!backgammonMoves(s).length)endTurn(s,true);
    return true;
  }
  if(action.type!=='step')return false;
  const m=backgammonMoves(s).find(m=>m.from===action.from&&m.to===action.to&&m.die===action.die);
  if(!m)return false;
  s.opening=false;s.passed=null;
  applyStep(s,s.turn,m);
  s.dice=without(s.dice,m.die);
  if(s.off[s.turn]!==15 && (!s.dice.length || !backgammonMoves(s).length))endTurn(s,false);
  return true;
}
export function backgammonPoints(s,p) {
  if(s.off[1-p])return 1;
  const onHome=s.board.some((n,i)=>n*side(p)<0 && distance(i,p)<=6);
  return s.bar[1-p]||onHome?3:2;
}
// Judge the position after the remaining dice. A hit is less useful
// when the same play exposes several blots to a direct return shot.
function boardValue(s,p){
  if(s.off[p]===15)return 10000;
  const color=side(p),opp=1-p;
  let points=s.off[p]*28+s.bar[opp]*18-s.bar[p]*22,prime=0;
  for(let i=0;i<24;i++){
    const n=s.board[i]*color;
    if(n<=0){prime=0;continue}
    const left=distance(i,p);
    points-=n*left*.42;
    if(n>=2){
      points+=(left<=6?4:2)+Math.min(5,prime++)*1.35-Math.max(0,n-4)*1.6;
    }else{
      prime=0;
      let faces=0;
      for(let d=1;d<=6;d++){
        const origin=i-d*color;
        if(s.bar[opp]?left===d:s.board[origin]*color<0)faces++;
      }
      points-=faces*(24-left)*.13;
    }
  }
  return points;
}
function plannedStep(s,moves,p){
  let frontier=moves.map(first=>({first,t:positionAfter(s,p,first),dice:without(s.dice,first.die)}));
  while(frontier[0]?.dice.length){
    const unique=new Map();
    for(const node of frontier){
      for(const m of backgammonMoves({...node.t,dice:node.dice,turn:p})){
        const t=positionAfter(node.t,p,m),dice=without(node.dice,m.die);
        const key=[...t.board,...t.bar,...t.off,...dice].join(',');
        if(!unique.has(key))unique.set(key,{first:node.first,t,dice,value:boardValue(t,p)});
      }
    }
    if(!unique.size)break;
    frontier=[...unique.values()].sort((a,b)=>b.value-a.value).slice(0,40);
  }
  return frontier.reduce((a,b)=>boardValue(a.t,p)>=boardValue(b.t,p)?a:b).first;
}
export function backgammonBot(s,moves,p,level=1) {
  if(!s.dice.length)return {type:'roll'};
  if(level===2&&moves.length>1)return {type:'step',...plannedStep(s,moves,p)};
  const color=side(p);
  function value(m) {
    if(m.to===OFF)return 25+distance(m.from,p);
    if(level===0)return m.die+(m.from===BAR?25:distance(m.from,p)*.2);
    const landing=s.board[m.to]*color,leaving=m.from===BAR?0:s.board[m.from]*color;
    return (landing===-1?11:0)+(landing===1?6:0)+(leaving===1?3:0)-(leaving===2?3:0)+
      (m.from===BAR?8:distance(m.from,p)*.13)+(landing===0?-1:0)+m.die*.16;
  }
  const picked=moves.reduce((best,m)=>value(m)>value(best)?m:best);
  return {type:'step',...picked};
}

