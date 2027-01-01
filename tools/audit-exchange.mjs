// Synthetic exchange phase with all six seats active. No forcing of the deal.
import {italianPokerStart,italianPokerMove} from '../app/src/main/assets/www/italian-poker.mjs';
import {writeFileSync} from 'node:fs';
const samples=1_000_000;
const counts=new Array(144).fill(0),seatIds=['a','b','c','d','e','f'],sizes=[3,3,3,1,1,1];
const own=[0,0,0,1,1,1,2,2,2,3,4,5];
const seen=new Int32Array(52);
for(let sample=1;sample<=samples;sample++){
  const s=italianPokerStart(seatIds);
  s.phase='draw';
  const drops=[],kept=[],order=[];
  for(const n of sizes){
    const who=s.turn,hand=s.hands[who];
    const cards=hand.slice(0,n);
    drops.push(...cards);order.push(who);kept.push(hand.slice(n));
    italianPokerMove(s,seatIds[who],{type:'draw',cards});
  }
  if(s.deck.length||s.discard.length!==10||s.phase!=='last')throw Error('wrong counts');
  for(const c of s.discard.concat(...s.hands)){
    if(seen[c]===sample||!Number.isInteger(c)||c<0||c>=52)throw Error('broken deck');
    seen[c]=sample;
  }
  const picked=[];
  for(let i=0;i<6;i++){
    const hand=s.hands[order[i]];
    if(hand.length!==5||!kept[i].every(c=>hand.includes(c)))throw Error('lost card');
    for(const c of hand)if(!kept[i].includes(c)){
      const j=drops.indexOf(c);
      if(i<4?j!==-1:j<0||own[j]===i)throw Error('illegal draw');
      if(i>=4)picked.push(j);
    }
  }
  counts[picked[0]*12+picked[1]]++;
}
const legal=counts.filter((_,k)=>k%12!==Math.floor(k/12)&&own[Math.floor(k/12)]!==4&&own[k%12]!==5);
const mean=samples/legal.length;
if(legal.length!==111||legal.reduce((x,y)=>x+y)!==samples)throw Error('unexpected pair');
const chi=legal.reduce((x,count)=>x+(count-mean)**2/mean,0);
const fromSixth=counts.slice(11*12).reduce((a,b)=>a+b);
const result={samples,sizes,counts,df:110,chi,fromSixth,expected:samples*11/111};
writeFileSync(new URL('./audit-exchange.json',import.meta.url),JSON.stringify(result,null,2));
console.log({samples,chi,fromSixth,expected:result.expected});
