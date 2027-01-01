// Run from the project root using Node >=22, without any random overrides.
// A size represents every labelled deck of that length: a fixed relabelling
// (including a sparse UNO sheet or a custom text deck) is a bijection.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {writeFileSync,mkdirSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {shuffledDeck} from '../app/src/main/assets/www/deck.mjs';
import {cahSelection,haiku} from '../app/src/main/assets/www/cah-format.mjs';
import {unoDeck} from '../app/src/main/assets/www/uno-core.mjs';
import {italianDeck} from '../app/src/main/assets/www/italian-poker.mjs';
import {readFileSync} from 'node:fs';

function kinds(){
  const decks=new Map();
  function add(n,label){
    if(!decks.has(n))decks.set(n,new Set());
    decks.get(n).add(label);
  }
  for(let seats=2;seats<=6;seats++)add(italianDeck(seats).length,'Poker IT ×'+seats);
  for(const [n,label] of [[40,'Napoletane'],[52,'Hold’em, Solitario'],[104,'Spider, Machiavelli'],[108,'Burraco, Canasta, Ramino, Scala 40'],[312,'Blackjack']])add(n,label);
  for(let i=0;i<4;i++)for(const wild of ['', 'swap','mix'])add(unoDeck({wild,extra:Array(i).fill('again')}).length,'UNO');
  const cah=['base','after','chat'];
  for(let mask=1;mask<8;mask++){
    const packs=cah.filter((_,i)=>mask>>i&1);
    const {black,white}=cahSelection(packs);
    add(black.length,'CAH nere');
    if(black.includes(haiku))add(black.length-1,'CAH nere con finale');
    add(white.length,'CAH bianche');
    if(mask===7){
      add(white.length+3500,'CAH bianche + importazione massima');
      add(black.length+1200,'CAH nere + importazione massima');
      add(black.length-1+1200,'CAH nere + importazione massima e finale');
    }
  }
  for(const lang of ['it','en']){
    const cats=Object.values(JSON.parse(readFileSync(new URL('../app/src/main/assets/www/giri-'+lang+'.json',import.meta.url))));
    for(const rows of cats)add(rows.length,'Taboo tema');
    add(cats.flat().length,'Taboo '+lang);
  }
  add(1000,'Taboo personalizzato max');
  add(3500,'CAH bianche personalizzate max');add(1200,'CAH nere personalizzate max');
  return [...decks].map(([n,labels])=>[n,[...labels].join(', ')]).sort((a,b)=>b[0]-a[0]);
}
function sumChi(counts,target){
  let x=0;
  for(const c of counts)x+=(c-target)**2/target;
  return x;
}
function series(){
  let count=0,x=0,y=0,xx=0,yy=0,xy=0,prior;
  return {push(v){if(count){x+=prior;y+=v;xx+=prior*prior;yy+=v*v;xy+=prior*v}prior=v;count++},
    r(){const len=count-1;return (xy-x*y/len)/Math.sqrt((xx-x*x/len)*(yy-y*y/len))}};
}
function run(n,samples){
  const start=performance.now();
  const hist=new Uint32Array(n*n),seen=new Uint32Array(n);
  const stats=[series(),series(),series()];
  const seats=[2,4,8].map(k=>new Uint32Array(k));
  let prev=null,same=0,repeats=0,firstRepeat=0;
  const pair=new Uint32Array(n-1);
  // Positions indexed from the first draw (the end of the array).
  for(let s=1;s<=samples;s++){
    const a=shuffledDeck(1,n);
    if(a.length!==n)throw Error('length');
    let position=-1;
    for(let i=0;i<n;i++){
      const id=a[n-1-i];
      if(!(id>=0&&id<n&&Number.isInteger(id))||seen[id]===s)throw Error('card integrity '+[n,s,i,id]);
      seen[id]=s;
      hist[i*n+id]++;
      if(!id)position=i;
    }
    stats[0].push(a[n-1]);stats[1].push(position);stats[2].push(a[n>>1]);
    const gap=(a[n-2]-a[n-1]+n)%n;
    pair[gap-1]++;
    // Track card zero among complete dealing passes. Exclude the incomplete tail.
    for(const row of seats)if(position<n-n%row.length)row[position%row.length]++;
    if(prev){
      let matches=0;
      for(let j=0;j<n;j++)if(prev[j]===a[j])matches++;
      same+=matches;
      if(matches===n)repeats++;
      if(prev[n-1]===a[n-1])firstRepeat++;
    }
    prev=a;
  }
  const expected=samples/n;
  let min=samples,max=0;
  const pos=new Float64Array(n),card=new Float64Array(n);
  for(let j=0;j<n;j++)for(let id=0;id<n;id++){
    const count=hist[j*n+id],delta=(count-expected)**2/expected;
    min=Math.min(min,count);max=Math.max(max,count);pos[j]+=delta;card[id]+=delta;
  }
  const raw=pos.reduce((a,b)=>a+b,0);
  // Each shuffle adds a permutation matrix. On its (n-1)^2 dimensional
  // doubly centred subspace the covariance is I/(n-1), not I/n.
  return {n,samples,min,max,all:raw*(n-1)/n,positions:Array.from(pos),cards:Array.from(card),
    gaps:sumChi(pair,samples/(n-1)),serial:stats.map(s=>s.r()),same,repeats,firstRepeat,
    seats:seats.map(row=>({counts:Array.from(row),chi:sumChi(row,row.reduce((a,b)=>a+b,0)/row.length)})),
    elapsed:+((performance.now()-start)/1000).toFixed(2)};
}
if(isMainThread){
  const output=process.argv[2]||'tools/deck-results',samples=Number(process.argv[3]||1e6);
  if(!Number.isSafeInteger(samples)||samples<100)throw Error('samples');
  const pending=process.argv[4]==='mahjong'?[[48,'Mahjong compatto'],[136,'Mahjong al tavolo'],[144,'Mahjong tartaruga']]:kinds();mkdirSync(output,{recursive:true});
  console.log('Node',process.version,'sizes',pending.length,'cards',pending.reduce((s,[n])=>s+n*samples,0));
  async function task(){
    while(pending.length){
      const [n,label]=pending.shift();
      const result=await new Promise((ok,no)=>{
        const w=new Worker(new URL(import.meta.url),{workerData:{n,samples}});
        w.once('message',ok);w.once('error',no);w.once('exit',code=>{if(code)no(Error(String(code)))});
      });
      writeFileSync(output+'/'+n+'.json',JSON.stringify({label,node:process.version,...result}));
      console.log(n,label,result.elapsed,'s',result.repeats,'identical decks');
    }
  }
  await Promise.all(Array.from({length:3},task));
}else parentPort.postMessage(run(workerData.n,workerData.samples));
