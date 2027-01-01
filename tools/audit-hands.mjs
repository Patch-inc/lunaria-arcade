// Run from the project root: node tools/audit-hands.mjs [--group=poker|games|table|uno|confirm] [--n=1000000]
// All observations run the real game entry points, with the production random source.
// Independent combinatorial expectations, without a ranking lookup table.
import assert from 'node:assert/strict';
import {writeFileSync, readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pokerStart,pokerRank} from '../app/src/main/assets/www/poker.mjs';
import {italianPokerStart,italianRank} from '../app/src/main/assets/www/italian-poker.mjs';
import {createBJ,nextBJ,bjValue} from '../app/src/main/assets/www/blackjack.mjs';
import {startItalian,rankItalian,suitItalian,halfValue,italianAction} from '../app/src/main/assets/www/italian-cards.mjs';
import {startBurraco,isWild} from '../app/src/main/assets/www/burraco.mjs';
import {canastaStart,wild} from '../app/src/main/assets/www/canasta.mjs';
import {rummyStart,rmRank} from '../app/src/main/assets/www/rummy.mjs';
import {dealPatience,rank,suit} from '../app/src/main/assets/www/patience-core.mjs';
import {startUno,unoKind,unoDeck} from '../app/src/main/assets/www/uno-core.mjs';
const arg=(key, fallback)=>process.argv.find(s=>s.startsWith('--'+key+'='))?.split('=')[1]??fallback;
const N=Number(arg('n',1000000));
const group=arg('group','all');
const known=['poker','games','table','uno'];
assert.ok(known.includes(group)||group==='all'||group==='confirm');
assert.ok(Number.isSafeInteger(N)&&N>=10000);
const ids=['p0','p1','p2','p3','p4','p5','p6','p7'];
const seats=ids.slice(0,4),heads=ids.slice(0,2);
const inc=(a,k)=>a[k]=(a[k]||0)+1;
const sum=arr=>arr.reduce((a,b)=>a+b,0);
function choose(n,k){
  if(k<0||k>n)return 0;
  let c=1;
  for(let i=1;i<=Math.min(k,n-k);i++)c=c*(n-i+1)/i;
  return Math.round(c);
}
const hyper=(n,w,m)=>Array.from({length:Math.min(w,m)+1},(_,x)=>choose(w,x)*choose(n-w,m-x));
const num=(cards,f)=>cards.reduce((k,id)=>k+Number(f(id)),0);
const ranks=['Carta alta','Coppia','Doppia coppia','Tris','Scala','Colore','Full','Poker','Scala colore'];
function five(r,italian=false){
  const runs=r-3; // r−4 consecutive runs and the low ace
  const suits=4**5-4;
  const counts=[
    (choose(r,5)-runs)*suits,r*6*choose(r-1,3)*4**3,choose(r,2)*36*(r-2)*4,r*4*choose(r-1,2)*16,
    runs*suits,(choose(r,5)-runs)*4,r*4*(r-1)*6,r*(r-1)*4,runs*4
  ];
  if(italian)[counts[5],counts[6]]=[counts[6],counts[5]];
  assert.equal(sum(counts),choose(r*4,5));
  return counts;
}
function seven(){
  // Enumerate all 7-card rank multiplicities. At most one suit can contain
  // five cards. Count it explicitly, then multiply by four for suit symmetry.
  const out=Array(9).fill(0), c=Array(13).fill(0);
  function straight(a){
    if(a[12]&&a[0]&&a[1]&&a[2]&&a[3])return true;
    let run=0;
    for(const k of a){run=k?run+1:0;if(run>=5)return true}
    return false;
  }
  function visit(){
    let ways=1,pairs=0,trips=0,distinct=0;
    const nonzero=[];
    for(const [i,n] of c.entries())if(n){
      ways*=choose(4,n);pairs+=+(n===2);trips+=+(n===3);
      distinct++;nonzero.push(i);
    }
    const cat=c.includes(4)?7:trips&&(pairs||trips>1)?6:straight(c)?4:trips?3:pairs>=2?2:pairs?1:0;
    out[cat]+=ways;
    if(distinct<5)return;
    const suited=Array(13).fill(0);
    function suitWalk(k,m,h){
      if(!m||h+distinct-k<5)return;
      if(k===distinct){
        out[cat]-=4*m;
        out[straight(suited)?8:5]+=4*m;
        return;
      }
      const i=nonzero[k];
      suited[i]=1; suitWalk(k+1,m*choose(3,c[i]-1),h+1);
      suited[i]=0; suitWalk(k+1,m*choose(3,c[i]),h);
    }
    suitWalk(0,1,0);
  }
  function walk(i,left){
    if(i===13){if(!left)visit();return}
    for(let n=0;n<=Math.min(4,left);n++){c[i]=n;walk(i+1,left-n)}
  }
  walk(0,7);
  assert.equal(sum(out),choose(52,7));return out;
}
// Regularized upper gamma for Pearson chi-square. Shape is an integer or
// half-integer. Evaluate the lower series or the upper continued fraction.
function tail(x,df){
  if(x===0)return 1;
  const s=df/2,z=x/2;
  let lg=df%2?Math.log(Math.PI)/2:0;
  for(let k=(df%2 ? 0.5 : 1);k<s;k++)lg+=Math.log(k);
  const a=Math.exp(s*Math.log(z)-z-lg);
  if(z<s+1){
    let t=1/s,r=t;
    for(let k=1;k<500;k++){
      t*=z/(s+k);r+=t;
      if(t<r*1e-15)return Math.max(0,1-r*a);
    }
  }else{
    let b=z+1-s,d=1/b,c=1e200,f=d;
    for(let k=1;k<500;k++){
      const n=k*(s-k);b+=2;
      d=1/(n*d+b);c=b+n/c;
      const delta=d*c;f*=delta;
      if(Math.abs(delta-1)<1e-14)return Math.min(1,f*a);
    }
  }
  throw Error('gamma did not converge');
}
assert.ok(Math.abs(tail(3.841458820694124,1)-.05)<1e-12);
assert.ok(Math.abs(tail(9.487729036781154,4)-.05)<1e-12);
const tests=[];
function test(title,obs,exact,labels=[]){
  const total=sum(exact);
  const cells=exact.map((w,i)=>({label:labels[i]??String(i),expected:w/total*N,observed:obs[i]||0,weight:w}));
  assert.equal(sum(Object.values(obs)),N,title);
  assert.equal(sum(cells.map(c=>c.observed)),N,title);
  const bins=[];
  let pending=null;
  for(const c of cells){
    if(!c.expected){assert.equal(c.observed,0,title);continue}
    if(!pending)pending={lo:c.label,hi:c.label,observed:0,expected:0};
    pending.hi=c.label;pending.observed+=c.observed;pending.expected+=c.expected;
    if(pending.expected>=10){bins.push(pending);pending=null}
  }
  if(pending){
    const t=bins.at(-1);t.hi=pending.hi;t.observed+=pending.observed;t.expected+=pending.expected;
  }
  const stat=sum(bins.map(b=>(b.observed-b.expected)**2/b.expected)),df=bins.length-1;
  assert.ok(df>0);
  const p=tail(stat,df);
  tests.push({title,total,cells,bins,chi2:stat,df,p});
  console.log(title,'chi2',stat.toFixed(3),'df',df,'p',p.toFixed(6));
}
const enabled=k=>group===k||group==='all';
if(enabled('poker')){
  const flop=[],show=[],board=[],pairs=[],win=[0,0,0],button=[];
  for(let i=0;i<N;i++){
    // The blinds force both players all in. No strategy or folding effects.
    const s=pokerStart(heads,{stack:10,blinds:[10,20]});
    const h=s.players[0].hole;
    if(s.board.length!==5||h.length!==2||s.deck.length!==40)throw Error('holdem deal');
    inc(flop,Math.floor(pokerRank([...h,...s.board.slice(0,3)])/15**5));
    inc(board,Math.floor(pokerRank(s.board)/15**5));
    inc(show,Math.floor(pokerRank([...h,...s.board])/15**5));
    inc(pairs,+(h[0]%13===h[1]%13));
    inc(win,s.players[0].stack===10?2:s.players[0].stack?0:1);
    inc(button,s.button);
  }
  test('Hold’em · due carte e flop',flop,five(13),ranks);
  test('Hold’em · cinque comuni',board,five(13),ranks);
  test('Hold’em · migliore di sette',show,seven(),ranks);
  test('Hold’em · coppia in mano',pairs,[48,3],['No','Sì']);
  test('Hold’em · bottone',button,[1,1]);
  const decisive=N-win[2];
  const stat=(win[0]-win[1])**2/decisive;
  tests.push({title:'Hold’em · vincitore senza pareggi',n:decisive,ties:win[2],chi2:stat,df:1,p:tail(stat,1),
    cells:[0,1].map(k=>({label:'Posto '+(k+1),expected:decisive/2,observed:win[k]}))});
  for(let n=2;n<=6;n++){
    const who=ids.slice(0,n),cat=[],dealer=[];
    for(let i=0;i<N;i++){
      const s=italianPokerStart(who);
      if(s.low!==11-n||s.deck.length!==4*(n+4)-5*n)throw Error('Italian deck');
      inc(cat,italianRank(s.hands[0],s.low)[0]);
      inc(dealer,s.dealer);
    }
    const labels=[...ranks];[labels[5],labels[6]]=[labels[6],labels[5]];
    test('Poker italiano · '+(n+4)*4+' carte',cat,five(n+4,true),labels);
    test('Poker italiano · mazziere a '+n,dealer,Array(n).fill(1));
  }
}


if(enabled('games')){
  // Evaluate player and dealer totals against all 48,516 physical pairs,
  // using an independent implementation of face cards and soft aces.
  const totals=Array.from({length:9},()=>[]), exact=Array(22).fill(0);
  for(let i=0;i<312;i++)for(let j=i+1;j<312;j++){
    const a=1+i%13,b=1+j%13,low=Math.min(10,a)+Math.min(10,b);
    const v=low+((a===1||b===1)&&low<=11?10:0);
    assert.equal(bjValue([i%52,j%52]).total,v);exact[v]++;
  }
  assert.equal(exact[21],24*96);
  for(let i=0;i<N;i++){
    const b=createBJ(ids);nextBJ(b,ids);
    for(let k=0;k<8;k++)inc(totals[k],bjValue(b.seats[k].hands[0].cards).total);
    inc(totals[8],bjValue(b.dealer.slice(0,2)).total);
  }
  for(const [k,h] of totals.entries())test('Blackjack · '+(k===8?'banco':'posto '+(k+1)),h,exact);
  for(const n of [2,4]){
    const trumps=[],kings=[],table=[],denari=[],points=[],aces=[];
    const king=c=>rankItalian(c)===10;
    for(let i=0;i<N;i++){
      const b=startItalian('briscola',0,n);
      inc(trumps,num(b.hands[0],x=>suitItalian(x)===suitItalian(b.trump)));
      const s=startItalian('scopa',0,n);
      inc(table,num(s.table,king));inc(kings,num(s.hands[0],king));
      const t=startItalian('tressette',0,n);
      inc(aces,num(t.hands[0],x=>rankItalian(x)===1));
      const z=startItalian('sette',0,n);
      if(!italianAction(z,{type:'hit'}))throw Error('setter');
      const value=halfValue(z.hands[1]);inc(points,value===15?1:value>15?2:0);
      if(n===4){
        const d=startItalian('scopone',0,n);
        inc(denari,num(d.hands[0],x=>suitItalian(x)===0));
      }
    }
    const tn=hyper(40,4,4).slice(0,3);
    const hand=Array.from({length:4},(_,j)=>sum(tn.map((ways,k)=>ways*hyper(36,4-k,3)[j]||0)));
    assert.equal(sum(hand),sum(tn)*choose(36,3));
    const label=' · '+n+' giocatori';
    test('Briscola · briscole in tre carte'+label,trumps,hyper(39,9,3));
    test('Scopa · re in tavola'+label,table,tn);
    test('Scopa · re in mano'+label,kings,hand);
    test('Tressette · assi'+label,aces,hyper(40,4,10));
    const exact7=[0,0,0];
    for(let a=0;a<40;a++)for(let b=a+1;b<40;b++){
      const x=a%10<7?2*(a%10+1):1,y=b%10<7?2*(b%10+1):1;
      const t=a===9||b===9?([1,14].includes(a===9?y:x)?15:14):x+y;
      assert.equal(halfValue([a,b]),t);exact7[t===15?1:t>15?2:0]++;
    }
    test('Sette e mezzo · carta chiesta'+label,points,exact7,['Sotto','Sette e mezzo','Sballo']);
    if(n===4)test('Scopone · denari',denari,hyper(40,10,10));
  }
}

if(enabled('table')){
  for(const [kind,m] of [['ramino',10],['scala40',13],['machiavelli',13]]){
    const freq=[];
    const match=kind==='machiavelli'?c=>rmRank(c)===1:c=>rmRank(c)===0;
    for(let i=0;i<N;i++){
      const s=rummyStart(kind,seats);
      if(s.hands[0].length!==m)throw Error(kind);
      inc(freq,num(s.hands[0],match));
    }
    const aces=kind==='machiavelli';
    test(kind+' · '+(aces?'assi':'jolly'),freq,hyper(aces?104:108,aces?8:4,m));
  }
  for(const variant of ['classic','international']){
    const hand=[],reserve=[];
    for(let i=0;i<N;i++){
      const s=startBurraco(seats,variant);
      inc(hand,num(s.hands[0],isWild));inc(reserve,num(s.reserves[0],isWild));
    }
    test('Burraco '+variant+' · matte',hand,hyper(108,12,11));
    test('Burraco '+variant+' · matte del pozzetto',reserve,hyper(108,12,11));
  }
  for(const [who,m] of [[heads,15],[seats,11]]){
    const hand=[];
    for(let i=0;i<N;i++){
      const s=canastaStart(who);
      if(s.hands[0].length!==m)throw Error('Canasta hand');
      inc(hand,num(s.hands[0],wild));

    }
    // The top discard can consume a varying prefix. Conditional on the
    // red-card pattern, the 104 other identities remain exchangeable.
    test('Canasta · matte su '+m+' carte',hand,hyper(104,12,m));
  }
  for(const [kind,n] of [['klondike',1],['spider',1],['spider',2],['spider',4]]){
    const aces=[],spades=[];
    for(let i=0;i<N;i++){
      const s=dealPatience(kind,n);let a=0,b=0;
      for(const col of s.columns){const c=col.at(-1);a+=+(rank(c)===1);b+=+(suit(c,n)===3)}
      inc(aces,a);inc(spades,b);
    }
    test(kind+' '+n+' · assi visibili',aces,kind==='klondike'?hyper(52,4,7):hyper(104,8,10));
    if(n>1)test('Spider '+n+' · picche visibili',spades,hyper(104,104/n,10));
  }
}

if(enabled('uno')){
  const players=seats.map(id=>({id}));
  for(let n=108;n<=112;n++){
    const options=n===108?{}:{wild:'swap',extra:Array(n-109).fill('again')};
    const cards=unoDeck(options);assert.equal(cards.length,n);
    const hand=[],top=[],dealer=[];
    const topCounts=Array(17).fill(0);
    for(const c of cards)if(unoKind(c)!==14)topCounts[unoKind(c)]++;
    for(let i=0;i<N;i++){
      const s=startUno(players,options);
      // A +2 may have already added two cards. Count only the original seven.
      inc(hand,num(s.players[0].hand.slice(0,7),c=>unoKind(c)===14));
      inc(top,unoKind(s.pile[0]));inc(dealer,s.dealer);
    }
    test('UNO '+n+' · +4 in mano',hand,hyper(n,4,7));
    test('UNO '+n+' · prima carta',top,topCounts);
    test('UNO '+n+' · mazziere',dealer,[1,1,1,1]);
  }
}

if(group==='confirm'){
  // Fixed secondary sample only for the four raw p<.05 signals in the
  // archived primary run. Do not select or replace the primary sample.
  const button=[],dealer=[],hand=[],aces=[],three=ids.slice(0,3);
  for(let i=0;i<N;i++){
    inc(button,pokerStart(heads,{stack:10,blinds:[10,20]}).button);
    inc(dealer,italianPokerStart(three).dealer);
    inc(hand,num(canastaStart(seats).hands[0],wild));
    const s=dealPatience('spider',1);
    inc(aces,num(s.columns,c=>rank(c.at(-1))===1));
  }
  test('Hold’em · bottone',button,[1,1]);
  test('Poker italiano · mazziere a 3',dealer,[1,1,1]);
  test('Canasta · matte su 11 carte',hand,hyper(104,12,11));
  test('spider 1 · assi visibili',aces,hyper(104,8,10));
}
const dir=new URL('../app/src/main/assets/www/',import.meta.url);
const sha256={};
for(const module of ['deck',...(group==='confirm'?['poker','italian-poker','poker-strategy','canasta','patience-core']:[]),...(enabled('poker')?['poker','italian-poker','poker-strategy']:[]),
 ...(enabled('games')?['blackjack','italian-cards']:[]),
 ...(enabled('table')?['patience-core','rummy','canasta','burraco']:[]),
 ...(enabled('uno')?['uno-core']:[])]){
 sha256[module]=createHash('sha256').update(readFileSync(new URL(module+'.mjs',dir))).digest('hex');
}
writeFileSync(new URL('./audit-hands-'+group+(N===1000000?'':'-'+N)+'.json',import.meta.url),JSON.stringify({N,group,version:process.version,sha256,tests},null,2)+'\n');
