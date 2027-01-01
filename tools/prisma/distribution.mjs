// Run from the project root: node tools/prisma/distribution.mjs old easy
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
const [variant,mode,n='1000002',stream='native',replicate='0']=process.argv.slice(2);
if(!['old','new'].includes(variant)||!['easy','normal','hard'].includes(mode))throw Error('Use old|new easy|normal|hard [pieces]');
const old=variant==='old', model=old?await import('./baseline-122.mjs'):await import('../../app/src/main/assets/www/prisma-core.mjs');
const fmt=x=>Number(x.toFixed(7));
// Exact chi-square survival for positive even degrees of freedom.
function tail(x,df){
 if(df<2 || df%2)throw Error('even df required');
 let p=1,t=1;
 for(let k=1;k<df/2;k++){t*=x/(2*k);p+=t;}
 return p*Math.exp(-x/2);
}
const count=3*Math.ceil(+n/3);
if(!(Number.isSafeInteger(count)&&count>=3))throw Error('invalid sample size');
const forms=new Map(model.catalogue.map(({shape,family,tier})=>[shape.id,{family,tier,size:shape.cells.length}]));
const block=Number(replicate);
if(!Number.isSafeInteger(block)||block<0||block>100||block&&(old||stream!=='seeded'))throw Error('Replica needs new seeded mode 1..100');
const seed0=old||stream==='seeded'?(0xa891114+block*249306373+model.MODES.indexOf(mode)*374298817)>>>0:null;
const result={variant,mode,count,seed0,phases:{}};
for(const moves of [0,153,600]){
 const started=performance.now(), hist={}, sizes={}, families={}, pairs=Array(9).fill(0), tiers=[0,0,0], bySlot=[0,0,0];
 let previous=[], last=null, lastForm=null, seed=seed0===null?null:(seed0+98223161*moves)>>>0;
 let duplicates=0,repeat=0,repeatFamily=0,overlap=0,area=0,area2=0,cross=0,previousSize=0,lag3=0,firstSize=0;
 const empty=Array(64).fill(0);
 for(let i=0;i<count;i+=3){
   const row=old?model.deal(empty,mode,moves,seed,previous):model.deal(mode,moves,seed);
   seed=row.seed;
   const ids=row.lastDeal;
   duplicates+=Number(ids[0]===ids[1]||ids[0]===ids[2]||ids[1]===ids[2]);
   for(let j=0;j<3;j++){
    const id=ids[j], form=forms.get(id), {size,family,tier}=form;
    hist[id]=(hist[id]||0)+1;
    sizes[size]=(sizes[size]||0)+1;
    families[family]=(families[family]||0)+1;
    tiers[tier]++; bySlot[j]+=size;
    if(last!==null){
      if((i+j)%2===1)pairs[lastForm.tier*3+tier]++;
      repeat+=Number(last===id);
      repeatFamily+=Number(lastForm.family===family);
      cross+=size*previousSize;
    }else firstSize=size;
    if(previous.length){
      overlap+=Number(previous.includes(id));
      lag3+=Number(previous[j]===id);
    }
    area+=size;area2+=size*size;
    previousSize=size;last=id; lastForm=form;
   }
   previous=ids;
 }
 const corr=(cross-(area-previousSize)*(area-firstSize)/(count-1))/Math.sqrt((area2-previousSize**2-(area-previousSize)**2/(count-1))*(area2-firstSize**2-(area-firstSize)**2/(count-1)));
 const expected=old?null:model.pieceDistribution(mode,moves);
 const chi=expected?Object.entries(expected).reduce((a,[id,p])=>a+((hist[id]||0)-count*p)**2/(count*p),0):null;
 const j={moves,hist,sizes,families,tiers,bySlotMean:bySlot.map(v=>fmt(3*v/count)),meanArea:fmt(area/count),adjacentRepeat:fmt(repeat/(count-1)),adjacentFamily:fmt(repeatFamily/(count-1)),withinTrayDuplicates:fmt(duplicates*3/count),previousTray:fmt(overlap/(count-3)),lag3Repeat:fmt(lag3/(count-3)),areaLag1:fmt(corr),expected,chiSquare:chi};
 j.pairs=pairs;
 if(expected){
   const odds=Object.values(model.pieceOdds(mode,moves));
   const expectedPairs=odds.flatMap(a=>odds.map(b=>a*b*Math.floor(count/2)));
   j.pairChiSquare=pairs.reduce((s,n,i)=>s+(n-expectedPairs[i])**2/expectedPairs[i],0);
   j.pairP=tail(j.pairChiSquare,8);
   j.shapeP=tail(chi,forms.size-1);
   j.expectedRepeat=Object.values(expected).reduce((a,p)=>a+p*p,0);
   j.smallestExpectedCount=Math.min(...Object.values(expected).map(p=>p*count));
   j.smallestExpectedPair=Math.min(...expectedPairs);
 }
 result.phases[moves]=j;
 console.log(variant,mode,moves,Math.round(performance.now()-started)+'ms',j.meanArea,tiers,j.areaLag1,chi);
}
writeFileSync(new URL('./distribution-'+variant+'-'+mode+(!old&&stream==='seeded'?'-seeded':'')+(block?'-rep'+block:'')+'.json',import.meta.url),JSON.stringify(result,null,2)+'\n');

