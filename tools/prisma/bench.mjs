// All executed actions use production play(), including the original score and generator.
// Search uses two packed pairs of 32-bit words. Bits 0-7 of the first word = top row.
// A second, transposed copy makes vertical and horizontal line detection symmetric.
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
const [variant,mode,R='500',cap='450',kind='all',seedBase='27377877']=process.argv.slice(2);
if(!['old','new'].includes(variant)||!['easy','normal','hard'].includes(mode))throw Error('Use old|new easy|normal|hard [rounds] [move cap] [random|greedy|lookahead|all] [seed]');
// The calibration grid runs in separate processes, overriding only the live
// weight configuration in memory before Prisma compiles the cumulative tables.
const native=process.argv[8]==='native', trial=native?null:process.argv[8];
if(native&&variant!=='new')throw Error('Native path applies to 1.23 only');
if(trial){
 const {BALANCE}=await import('../../app/src/main/assets/www/prisma-balance.mjs');
 const {curve,weights}=JSON.parse(trial);
 BALANCE.curves[mode]=curve;
 if(weights)for(const [family,weight] of Object.entries(weights)){
   BALANCE.families[family][1+['easy','normal','hard'].indexOf(mode)]=weight;
 }
}
const model=variant==='old'?await import('./baseline-122.mjs'):await import('../../app/src/main/assets/www/prisma-core.mjs');
const rounds=Number(R), limit=Number(cap);
if(!Number.isSafeInteger(rounds)||rounds<1||!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid simulation size');
const skills=kind==='all'?['random','greedy','lookahead']:[kind];
const fmt=x=>Number(x.toFixed(5));
const seeds=Array.from({length:rounds},(_,i)=>(Number(seedBase)+Math.imul(i,0x9e3779b9))>>>0);
function playerRng(seed){
 let x=(seed ^ 0x7f4a7c15)>>>0||1;
 return n=>{x^=x<<13;x^=x>>>17;x^=x<<5;return Math.floor((x>>>0)*n/4294967296)};
}
function pack(cells) {
 let a=0,b=0,c=0,d=0;
 for(const {x,y} of cells){
   if(y<4)a|=1<<(8*y+x);else b|=1<<(8*(y-4)+x);
   if(x<4)c|=1<<(8*x+y);else d|=1<<(8*(x-4)+y);
 }
 return {a,b,c,d};
}
function fromBoard(board){
 const cells=[];
 for(let i=0;i<64;i++)if(board[i])cells.push({x:i%8,y:i>>3});
 return pack(cells);
}
const plans=new Map();
for(const {shape} of model.catalogue){
 const moves=[];
 for(let y=0;y<=8-shape.h;y++)for(let x=0;x<=8-shape.w;x++){
  const cells=shape.cells.map(offset=>({x:x+offset.x,y:y+offset.y}));
  moves.push({x,y,n:cells.length,...pack(cells)});
 }
 plans.set(shape.id,moves);
}
// Number of empty/occupied transitions and occupied cells are penalties. Keep
// space compact at the edge and value rows that can soon be completed.
const value=new Int32Array(256), clear=new Int32Array(256), pop=new Int32Array(256);
for(let b=0;b<256;b++){
 pop[b]=pop[b>>1]+(b&1);
 const transitions=pop[(b^(b>>1))&127], n=pop[b];
 value[b]=-6*transitions-3*n+(n===7?8:n===6?2:0);
 let mask=0;
 for(let i=0;i<4;i++)if(b&(1<<i))mask|=255<<(i*8);
 clear[b]=~mask;
}
function full(w){
 return +( (w&255)===255 ) | ( (w&65280)===65280 )<<1 |
  ((w&16711680)===16711680)<<2 | ((w>>>24)===255)<<3;
}
function grade(w){return value[w&255]+value[(w>>8)&255]+value[(w>>16)&255]+value[w>>>24]}
function evaluate(a,b,c,d,move,out){
 a|=move.a;b|=move.b;c|=move.c;d|=move.d;
 const rows=full(a)|(full(b)<<4), cols=full(c)|(full(d)<<4);
 if(rows||cols){
   const keepCols=~(cols*0x01010101), keepRows=~(rows*0x01010101);
   a&=clear[rows]&keepCols;b&=clear[rows>>4]&keepCols;
   c&=clear[cols]&keepRows;d&=clear[cols>>4]&keepRows;
 }
 const lines=pop[rows]+pop[cols];
 if(out){out.a=a;out.b=b;out.c=c;out.d=d;out.lines=lines;}
 return grade(a)+grade(b)+grade(c)+grade(d)+lines*15+move.n*7;
}
function choose(state,skill,rng){
 const {a,b,c,d}=fromBoard(state.board), options=state.hand.map(p=>p&&plans.get(p.shape));
 const best=[], all=[], width=skill==='lookahead'?4:1;
 let legal=0,available=0;
 for(let k=0;k<3;k++){
   const choices=options[k];
   if(!choices)continue;
   available++;
   for(const move of choices){
     if((a&move.a)||(b&move.b))continue;
     legal++;
     if(skill==='random'){all.push({slot:k,move});continue;}
     const v=evaluate(a,b,c,d,move);
     if(best.length===width&&v<=best[width-1].v)continue;
     let i=best.length;
     while(i>0&&best[i-1].v<v){best[i]=best[i-1];i--;}
     best[i]={slot:k,move,v};
     if(best.length>width)best.pop();
   }
 }
 if(!legal)return null;
 if(skill==='random')return all[rng(legal)];
 if(width===1||available===1)return best[0];
 let selected=best[0], score=-Infinity;
 for(const cand of best){
   const post={}; evaluate(a,b,c,d,cand.move,post);
   let continuation=-Infinity;
   for(let j=0;j<3;j++){
    if(j===cand.slot||!options[j])continue;
    for(const move of options[j]){
      if((post.a&move.a)||(post.b&move.b))continue;
      const v=evaluate(post.a,post.b,post.c,post.d,move);
      if(v>continuation)continuation=v;
    }
   }
   const combined=continuation+0.25*cand.v;
   if(combined>score){selected=cand;score=combined;}
 }
 return selected;
}
function summary(list){
 const sorted=[...list].sort((a,b)=>a-b), n=sorted.length;
 const quant=p=>sorted[Math.floor((n-1)*p)];
 const mean=sorted.reduce((a,b)=>a+b,0)/n;
 const se=Math.sqrt(sorted.reduce((acc,x)=>acc+(x-mean)**2,0)/Math.max(1,n-1)/n);
 return {mean:fmt(mean),p10:quant(.1),p25:quant(.25),median:quant(.5),p75:quant(.75),p90:quant(.9),p95:quant(.95),max:sorted[n-1],se:fmt(se)};
}
const data={variant,mode,rounds,limit,seedBase:Number(seedBase),agents:{}};
if(native)data.native=true;
const familyOf=new Map(model.catalogue.map(({shape,family})=>[shape.id,family]));
for(const skill of skills){
 if(!['random','greedy','lookahead'].includes(skill))throw Error('Unknown skill');
 const started=performance.now(), score=[], moves=[], lines=[], sizes={},families={},hist={}, dead=[0,0,0,0];
 let capCount=0,trays=0,someBlocked=0,large=0;
 for(const initial of seeds){
   let game=model.newRound(mode,native?undefined:initial), rng=playerRng(initial);
   for(;;){
     if(game.moves%3===0){
        trays++;
        if(game.hand.some(p=>!model.canPlay(game.board,p)))someBlocked++;
        for(const piece of game.hand){
          const id=piece.shape,family=familyOf.get(id),n=model.SHAPES.get(id).cells.length;
          hist[id]=(hist[id]||0)+1;
          families[family]=(families[family]||0)+1;
          sizes[n]=(sizes[n]||0)+1;
          if(n>=5)large++;
        }
     }
     const pick=choose(game,skill,rng);
     if(!pick){
       if(!model.isOver(game))throw Error('No action found on a legal state');
       dead[game.hand.filter(Boolean).length]++;
       break;
     }
     if(game.moves>=limit){capCount++;break;}
     const {slot,move}=pick;
     const played=model.play(game,slot,move.x,move.y);
     if(!played)throw Error('Packed legal move was illegal');
     if(game.moves<3||initial%17===0){
       const before=fromBoard(game.board), actual=fromBoard(played.next.board), after={};
       evaluate(before.a,before.b,before.c,before.d,move,after);
       if(played.lines!==after.lines||Object.keys(actual).some(k=>actual[k]!==after[k]))throw Error('Packed and real outcomes differ');
     }
     game=played.next;
   }
   score.push(game.score);moves.push(game.moves);lines.push(game.lines);
 }
 const record={score:summary(score),moves:summary(moves),lines:summary(lines),capCount,dead,trays,someBlocked,
    immediateLoss:fmt(dead[3]/trays),anyBlocked:fmt(someBlocked/trays),large:fmt(large/(3*trays)),sizes,families,hist};
 if(native)record.meanSimulationMs=fmt((performance.now()-started)/rounds);
 data.agents[skill]=record;
 if(!trial)console.log(variant,mode,skill,Math.round(performance.now()-started)+'ms','score',record.score.mean,'moves',record.moves.mean,'p50',record.moves.median,'p90',record.moves.p90,'dead',dead,'cap',capCount,'large',record.large);
}
if(trial)console.log(JSON.stringify(data));
else writeFileSync(new URL('./bench-'+variant+'-'+mode+(native?'-native':'')+'.json',import.meta.url),JSON.stringify(data,null,2)+'\n');


