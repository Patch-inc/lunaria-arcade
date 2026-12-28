import {cardFace} from './card-faces.mjs';

// Napoletane use the original 10 x 4 sheet from the table. French cards
// follow the same rank/suit order as cardFace. A tilde denotes a card back.
const decks={
  poker:['Ah','As'],italianpoker:['Th','Jh','Qh','Kh','Ah'],blackjack:['Ks','Ah'],
  napoletane:[20,10,9],briscola:[2,9,0],scopa:[12,23,6],scopone:[6,16,26,36],
  tressette:[22,12,32],sette:[9,16],
  patience:['~','As','Qh'],klondike:['9c','8h','7s'],spider:['~','Qs','Js','Ts'],
  burraco:['5h','7h','*'],canasta:['Kc','Ks','Kd'],ramino:['7d','8d','9d'],
  scala40:['Ts','Th','Tc','Td'],machiavelli:['7h','7s','7c']
};

const shapes={
  s:'M0-10C-3-6-10-3-10 2C-10 8-4 9-1 5Q-1 8-4 10H4Q1 8 1 5C4 9 10 8 10 2C10-3 3-6 0-10Z',
  h:'M0 10C-3 6-10 2-10-4C-10-11-3-11 0-6C3-11 10-11 10-4C10 2 3 6 0 10Z',
  d:'M0-11Q4-4 9 0Q4 4 0 11Q-4 4-9 0Q-4-4 0-11Z',
  c:'M-2-1C-11-2-12 9-5 8Q-2 8-1 5Q-1 8-4 10H4Q1 8 1 5Q2 8 5 8C12 9 11-2 2-1C9-6 4-11 0-11C-4-11-9-6-2-1Z'
};
const pip=(s,x,y,scale)=>'<path fill="currentColor" transform="translate('+x+' '+y+') scale('+scale+')" d="'+shapes[s]+'"/>';
const svg=inside=>'<svg class="arc-print" viewBox="0 0 100 144" aria-hidden="true">'+inside+'</svg>';

function numberCard(n,s){
  const row=n===10||n===9?[23,55,89,121]:n===5?[28,116]:[26,72,118];
  const inner=n===7?[49]:n===8?[49,95]:n===10?[39,105]:[72];
  const size=n>=9?.92:1.04;
  return row.map(y=>[34,66].map(x=>pip(s,x,y,y>72?-size:size)).join('')).join('')+
    inner.map(y=>pip(s,50,y,y>72?-size:size)).join('');
}

function ace(s){
  const rim='<path fill="none" stroke="#b37c3a" stroke-width="1.45" d="M37 24Q50 19 63 24M37 120Q50 125 63 120M42 20L50 15L58 20M42 124L50 129L58 124"/>';
  return rim+pip(s,50,72,3.38)+'<path fill="#fff3cd" d="M50 54Q51 69 60 71Q51 73 50 85Q49 73 40 71Q49 69 50 54Z"/>';
}

// Two mirrored halves, designed to keep the crown, face and sash legible
// even when the complete fan is just 105 CSS pixels wide.
function court(r,s){
  const royal=r!=='J';
  const face='<path fill="#273447" d="M23 15H77V72H23Z"/>'+
    '<path fill="#bd3736" d="M25 25H75V71H25Z"/>'+
    '<path fill="#e1a541" d="M32 17H68L62 47L36 51Z"/>'+
    '<path fill="#193742" d="M36 29Q27 47 34 60L43 65L52 49L55 24Z"/>'+
    '<path fill="#ffe2ae" stroke="#302134" stroke-width="1.4" d="M42 25L60 24V31L65 38H61L60 45L53 49L52 55L40 53L42 42Q37 42 38 36H42Z"/>'+
    '<path fill="#232536" d="M50 31L58 30L56 34H53Z"/>'+
    (r==='K'?'<path fill="#302135" d="M48 38L58 39L62 43L54 42L60 45L56 56L39 49L42 40Q47 47 48 38"/>':'')+
    '<path fill="#234269" stroke="#ffc965" stroke-width="2.1" d="M24 72V59L37 50L65 72ZM36 72L62 51L76 59V72Z"/>'+
    '<path fill="#ffcd62" d="M31 58L36 55L61 72H51Z"/>'+
    (royal?'<path fill="#ffc94e" stroke="#663617" stroke-width="1.3" d="M35 17L45 22L50 14L56 22L66 17L61 29H40Z"/>':
      '<path fill="#f3bf54" d="M33 28Q33 5 66 22L63 28Z"/>')+
    '<path fill="#fff8d2" d="M49 22L53 25L49 28L45 25Z"/>';
  return face+'<g transform="rotate(180 50 72)">'+face+'</g>'+pip(s,13,70,.79)+pip(s,87,74,-.79);
}

// Same jester hat as the joker in Burraco, framed by the star on its index.
function joker(){
  return svg('<g transform="translate(9 37) scale(1.95)" stroke="#61381c" stroke-width="1.2"><path fill="#224774" d="M7 25Q6 10 2 12Q8 5 16 15Q17 5 24 3L25 20L33 24Z"/><path fill="#ae2637" d="M9 25Q10 10 24 3Q19 11 23 14Q37 3 39 15Q35 13 32 25Z"/><path fill="#e2aa42" d="M8 24Q20 19 33 24L32 30Q20 25 9 30Z"/><g fill="#f3c050"><circle cx="3" cy="14" r="2.4"/><circle cx="25" cy="3" r="2.4"/><circle cx="39" cy="16" r="2.4"/></g></g><path fill="#b13c26" d="M16 7L20 16L29 19L20 22L16 32L12 22L3 19L12 16ZM84 112L88 122L97 125L88 128L84 137L80 128L71 125L80 122Z"/>');
}

function french(token,i){
  if(token==='*')return '<span class="arc-joker">'+joker()+'</span>';
  if(token==='~')return '<span class="arc-back">'+svg('<path fill="#f7ce86" d="M54 49A25 25 0 1 0 74 87Q42 91 54 49M67 50L69 59L77 61L69 63L67 72L65 63L57 61L65 59Z"/>')+'</span>';
  const [rank,suit]=token;
  const id='A23456789TJQK'.indexOf(rank)+'cdhs'.indexOf(suit)*13;
  const center=rank==='A'?ace(suit):'JQK'.includes(rank)?court(rank,suit):numberCard(id%13+1,suit);
  const corners=pip(suit,13,39,.81)+pip(suit,87,105,-.81);
  return cardFace(id,i)+svg(corners+center);
}

export function coverDeck(game){
  if(!Object.hasOwn(decks,game))return '';
  const hand=decks[game],size=hand.length;
  const napoli=typeof hand[0]==='number';
  const spread=napoli?(size===2?15:19):[0,0,16,21,24,26][size];
  const pieces=hand.map((token,i)=>{
    const angle=(2*i/(size-1)-1)*spread;
    const style='--fan-angle:'+angle+'deg;--fan-delay:'+i*25+'ms';
    const face=napoli?'<span class="arc-napoli" style="background-position:'+((token%10)*100/9)+'% '+(Math.floor(token/10)*100/3)+'%"></span>':french(token,i);
    return '<span class="arc-leaf" style="'+style+'">'+face+'</span>';
  }).join('');
  return '<span class="arc-deck arc-size-'+size+(napoli?' arc-south':'')+'" dir="ltr" aria-hidden="true">'+pieces+'</span>';
}
