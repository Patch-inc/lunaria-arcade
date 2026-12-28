// Optional balance check. Run with node tests/prisma-sim.mjs [games] [turnLimit] [enginePath] [policy].
// Example for a long game comparison: node tests/prisma-sim.mjs 128 600 - compact
// atLimit is the fraction reaching the cap, expressed as a percentage.
// repeat and blocked count trays containing a duplicate or an initially unplayable piece.
// forced counts trays with only one immediately playable slot. single and large count pieces.
// Policies only see the current board and pieces, never the seed or the hidden solution.
import {pathToFileURL} from 'node:url';
const games=Number(process.argv[2]||80),limit=Number(process.argv[3]||240);
const {MODES,SIZE,SHAPES,newRound,play,project,canPlay}=await import(
  process.argv[4] && process.argv[4]!=='-'?pathToFileURL(process.argv[4]):'../app/src/main/assets/www/prisma-core.mjs'
);
const strategies=['random','clear','compact'];
const policies=process.argv[5]?[process.argv[5]]:strategies;
if(![games,limit].every(n=>Number.isSafeInteger(n)&&n>0)||!strategies.includes(policies[0])){
  throw new Error('Choose a positive game count, a positive turn limit and random, clear or compact.');
}
function contacts(board,indices){
  let n=0;
  for(const i of indices){
    if(i<SIZE||board[i-SIZE])n++;
    if(i>=board.length-SIZE||board[i+SIZE])n++;
    if(i%SIZE===0||board[i-1])n++;
    if(i%SIZE===SIZE-1||board[i+1])n++;
  }
  return n;
}
function choose(round,policy,random){
  let best=-Infinity,move=null;
  for(let slot=0;slot<3;slot++){
    const piece=round.hand[slot];
    if(!piece)continue;
    const {w,h}=SHAPES.get(piece.shape);
    for(let y=0;y<=SIZE-h;y++)for(let x=0;x<=SIZE-w;x++){
      const after=project(round.board,piece,x,y);
      if(!after)continue;
      let value=random();
      if(policy!=='random')value+=after.lines*16;
      if(policy==='compact')value+=contacts(round.board,after.placed);
      if(value>best){best=value;move=[slot,x,y];}
    }
  }
  return move;
}
function simulate(mode,policy) {
  const turns=[];
  let total=0,repeat=0,single=0,large=0,blocked=0,forced=0;
  for(let seed=1;seed<=games;seed++){
    let round=newRound(mode,seed),state=seed;
    const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
    while(round.moves<limit){
      if(round.hand.every(Boolean)){
        total++;
        if(new Set(round.hand.map(p=>p.shape)).size<3)repeat++;
        const n=round.hand.filter(p=>canPlay(round.board,p)).length;
        if(n<3)blocked++;
        if(n===1)forced++;
        for(const p of round.hand){
          const weight=SHAPES.get(p.shape).cells.length;
          single+=Number(weight===1);
          large+=Number(weight>=5);
        }
      }
      const move=choose(round,policy,random);
      if(!move)break;
      round=play(round,...move).next;
    }
    turns.push(round.moves);
  }
  turns.sort((a,b)=>a-b);
  const pct=(n,d=total)=>Math.round(n*1000/d)/10;
  return {mode,policy,trays:total,median:(turns[Math.floor((games-1)/2)]+turns[Math.floor(games/2)])/2,p90:turns[Math.ceil(games*.9)-1],
    atLimit:pct(turns.filter(n=>n===limit).length,games),
    'repeat%':pct(repeat),'single%':pct(single,3*total),'large%':pct(large,3*total),
    'blocked%':pct(blocked),'forced%':pct(forced)};
}
console.table(policies.flatMap(p=>MODES.map(m=>simulate(m,p))));
