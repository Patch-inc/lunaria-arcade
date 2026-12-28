import {shuffledDeck} from './deck.mjs';

// New themes are appended to preserve every original card's numeric id.
export function extendGiriBag(state,size){
  const before=state?.size,language=state?.settings?.deck;
  if(state?.settings?.theme!=='all'||before!==(language==='it'?400:320)||size<=before||!validMatch(state,before))return false;
  const pool=state.bag.concat(Array.from({length:size-before},(_,i)=>before+i));
  state.bag=shuffledDeck(1,pool.length).map(i=>pool[i]);
  state.size=size;return true;
}
export function parseGiri(text){
  const cards=[],errors=[],seen=new Set();
  if(typeof text!=='string'||text.length>220000)return {cards,errors:[0]};
  for(const [i,line] of text.split(/\r\n?|\n/).entries()){
    if(!line.trim())continue;
    const row=line.split(/[,;|，、،\t]/).map(s=>s.trim().replace(/\s+/g,' ').normalize('NFC'));
    const keys=row.map(s=>s.toLowerCase());
    if(row.length!==6||new Set(keys).size!==6||seen.has(keys[0])||cards.length>=1000||
      row.some((s,n)=>!s||s.length>(n?22:47)||/[\u0000-\u001F\u202A-\u202E\u2066-\u2069\ufffd]/.test(s))){
      errors.push(i+1);continue;
    }
    cards.push(row);seen.add(keys[0]);
  }
  return {cards,errors};
}


export const categories=['vita','mondo','spettacolo','idee','gesti','modi','gusto','digitale','viaggi','persone','oggetti'];
export const verdicts=['guess','pass','fault','neutral'];
export const starter=lang=>({sizes:[2,2],names:['',''],seconds:60,theme:'all',deck:lang==='it'?'it':'en',mode:'classic'});
export function validSettings(s){
  return s && Array.isArray(s.sizes)&&s.sizes.length===2 && s.sizes.every(n=>Number.isInteger(n)&&n>=2&&n<=12) &&
    Array.isArray(s.names)&&s.names.length===2 && s.names.every(n=>typeof n==='string' && n.length<=18) &&
    [45,60,90].includes(s.seconds) && ['all','custom',...categories].includes(s.theme) &&
    ['it','en'].includes(s.deck) && ['classic','eclipse'].includes(s.mode);
}
export function newMatch(settings,size,previous=null){
  if(!validSettings(settings)||!Number.isInteger(size)||size<2)throw Error('settings');
  return {settings,size,turn:0,first:previous?1-previous.first:0,score:[0,0],phase:'ready',
    bag:previous?.size===size?[...previous.bag]:[],last:previous?.last??null,
    log:[],deadline:0,remaining:0,serial:0};
}
export function turnInfo(g){
  const round=Math.floor(g.turn/2)+1, total=Math.max(...g.settings.sizes),team=(g.first+g.turn)%2;
  return {round,total,team,extra:Math.max(0,round-total),speaker:(round-1)%g.settings.sizes[team]+1};
}
export function forbiddenCount(g){
  return g.settings.mode==='eclipse'?Math.min(5,3+g.log.length):5;
}
function draw(g){
  if(!g.bag.length){
    g.bag=shuffledDeck(1,g.size);
    const i=g.bag.length-1;
    if(g.bag[i]===g.last)[g.bag[0],g.bag[i]]=[g.bag[i],g.bag[0]];
  }
  g.last=g.bag.pop();g.serial++;
}
export function startTurn(g,now){
  if(g.phase!=='ready')return false;
  g.phase='play';g.remaining=g.settings.seconds*1000;g.deadline=now+g.remaining;
  draw(g);return true;
}
export function expire(g,now){
  if(g.phase!=='play'||now<g.deadline)return false;
  g.log.push({id:g.last,result:'neutral'});
  g.remaining=0;g.deadline=0;g.phase='review';return true;
}
export function mark(g,result,now,serial){
  if(g.phase!=='play'||expire(g,now)||serial!==g.serial||!['guess','pass','fault'].includes(result))return false;
  g.log.push({id:g.last,result});draw(g);return true;
}
export function pause(g,now){
  if(g.phase!=='play'||expire(g,now))return false;
  g.remaining=Math.min(g.deadline-now,g.settings.seconds*1000);g.deadline=0;
  g.phase='pause';g.serial++;return true;
}
export function resume(g,now){
  if(g.phase!=='pause')return false;
  g.deadline=now+g.remaining;g.phase='play';return true;
}
export function correct(g,index,result){
  if(g.phase!=='review'||!Number.isInteger(index)||!g.log[index]||!verdicts.includes(result))return false;
  g.log[index].result=result;return true;
}
// Recalculate from the log so that a correction also repairs streak bonuses.
export function totals(g){
  const {team}=turnInfo(g),gain=[0,0],score=g.score.slice();
  let streak=0,bonus=0;
  for(const {result} of g.log){
    if(result==='guess'){
      gain[team]++;streak++;
      if(g.settings.mode==='eclipse' && streak%3===0){gain[team]++;bonus++;}
    }else{
      streak=0;
      if(result==='pass'||result==='fault')gain[1-team]++;
    }
  }
  gain.forEach((value,i)=>score[i]+=value);
  return {gain,score,streak,bonus};
}
export function confirm(g){
  if(g.phase!=='review')return false;
  g.score=totals(g).score;
  g.turn++;g.log=[];
  const both=g.turn%2===0,complete=g.turn>=2*Math.max(...g.settings.sizes);
  g.phase=both && complete && g.score[0]!==g.score[1]?'end':'ready';
  return true;
}
export function validMatch(g,size){
  const idOk=n=>Number.isInteger(n)&&n>=0&&n<size;
  return validSettings(g?.settings)&&size===g.size&&Number.isInteger(g.turn)&&g.turn>=0&&[0,1].includes(g.first)&&
    ['ready','pause','play','review','end'].includes(g.phase)&&Number.isInteger(g.serial)&&
    Array.isArray(g.bag)&&g.bag.every(idOk)&&new Set(g.bag).size===g.bag.length&&
    (idOk(g.last)||(g.phase==='ready'&&g.last===null))&&
    Array.isArray(g.log)&&g.log.every(x=>idOk(x?.id)&&verdicts.includes(x.result))&&
    Array.isArray(g.score)&&g.score.length===2&&g.score.every(n=>Number.isInteger(n)&&n>=0)&&
    Number.isFinite(g.deadline)&&Number.isFinite(g.remaining);
}
