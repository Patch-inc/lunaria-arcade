// All real card draws share this source. Nothing is persisted or sent to guests.
// Read 4 KiB per native call, well below Web Crypto's 64 KiB limit.
const RANGE=0x100000000;
const words=new Uint32Array(1024);
let cursor=words.length;
function word(){
  if(cursor===words.length){
    globalThis.crypto.getRandomValues(words);
    cursor=0;
  }
  return words[cursor++];
}
export function secureUnit(){return word()/RANGE}

// The remainder is used only on a multiple of the requested range.
// Precompute cutoffs for the frequent small bounds used by the shuffler.
const cuts=Array.from({length:2049},(_,n)=>n?RANGE-RANGE%n:0);
export function randomIndex(limit){
  if(!Number.isInteger(limit)||limit<1||limit>RANGE)throw new RangeError('invalid_limit');
  const cutoff=limit<cuts.length?cuts[limit]:RANGE-RANGE%limit;
  let x;
  do{x=word()}while(x>=cutoff);
  return x%limit;
}

// In tests a deterministic unit-interval stream can be supplied explicitly.
// Native draws always use integer rejection, including dealer and tie breaks.
export function indexFrom(limit,source=secureUnit){
  if(source===secureUnit)return randomIndex(limit);
  const x=source();
  if(!(x>=0&&x<1)||typeof x!=='number')throw Error('invalid_rng');
  return Math.floor(x*limit);
}
export function shuffleInPlace(cards,below=randomIndex){
  for(let i=cards.length-1;i>0;i--){
    const j=below(i+1);
    if(!Number.isInteger(j)||j<0||j>i)throw Error('invalid_rng');
    const card=cards[i];cards[i]=cards[j];cards[j]=card;
  }
  return cards;
}
export function shuffleWith(cards,source=secureUnit){
  return source===secureUnit?shuffleInPlace(cards):shuffleInPlace(cards,n=>indexFrom(n,source));
}
export function shuffledDeck(packs=1,cardsPerPack=52){
  const n=packs*cardsPerPack;
  if(!Number.isSafeInteger(packs)||packs<1||!Number.isSafeInteger(cardsPerPack)||
    cardsPerPack<0||n>0xffffffff)throw new RangeError('invalid_deck');
  const deck=new Array(n);
  for(let i=0;i<n;i++)deck[i]=i;
  return shuffleInPlace(deck);
}
