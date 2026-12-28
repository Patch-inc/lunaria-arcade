import {cahDecks} from './cah-decks.mjs';

// Indices of built-in cards never depend on which packs the host has ticked.
// A remote player needs only the public prompt and the cards they can see.
const catalog={white:[],black:[]};
export const cahPacks={};
for(const [id,deck] of Object.entries(cahDecks)){
  cahPacks[id]={};
  for(const kind of ['white','black']){
    cahPacks[id][kind]=deck[kind].map(row=>catalog[kind].push(row)-1);
  }
}
export const haiku=cahDecks.base.black.findIndex(row=>row[0]==='Make a haiku.');
export const cahWord=(id,lang)=>typeof id==='string'?id:catalog.white[id]?.[lang==='it'?1:0]||'';
export const cahPrompt=(id,lang)=>typeof id==='string'?id:catalog.black[id]?.[lang==='it'?1:0]||'';
export const cahPick=id=>typeof id==='string'?Math.max(1,(id.match(/_+/g)||[]).length):catalog.black[id][2];

export const maxDeckFile=512*1024;
const maxLines={black:1200,white:3500};
const fingerprints=val=>val.normalize('NFC').replace(/[.!?\s]+$/u,'').replace(/’/g,"'").toLowerCase();
export function parseCahFile(text,kind){
  const cards=[],errors=[],seen=new Set();
  let duplicates=0;
  if(!Object.hasOwn(maxLines,kind)||typeof text!=='string'||text.length>maxDeckFile)
    return {cards,errors:[0],duplicates};
  for(const [index,line] of text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).entries()){
    if(!line.trim())continue;
    // Box of Cards' printable convention for bracketed alternatives.
    let card=line.normalize('NFC').replace(/\[([^\[\]]*?,[^\[\]]*)\]/g,(_,s)=>s.split(',')[0].trim())
      .replace(/[\u202A-\u202E\u2066-\u2069]/g,'').replace(/\s+/g,' ').trim();
    if(kind==='black')card=card.replace(/_+/g,'___');
    if(!card||card.length>(kind==='white'?116:216)||/[\u0000-\u001f\ufffd]/.test(card)||
      kind==='black'&&cahPick(card)>3||!fingerprints(card)){
      errors.push(index+1);
      continue;
    }
    const key=fingerprints(card);
    if(seen.has(key)){duplicates++;continue}
    if(cards.length>=maxLines[kind]){errors.push(index+1);break}
    cards.push(card);seen.add(key);
  }
  return {cards,errors,duplicates};
}

export function cahSelection(packs,custom={}){
  const result={black:[],white:[]};
  for(const kind of ['black','white']){
    const ids=result[kind],seen=new Set();
    for(const id of Object.keys(cahPacks)){
      if(!packs.includes(id))continue;
      for(const index of cahPacks[id][kind]){
        ids.push(index);
        for(const str of catalog[kind][index].slice(0,2))seen.add(fingerprints(str));
      }
    }
    if(!packs.includes('custom')||!Array.isArray(custom[kind]))continue;
    for(const card of custom[kind]){
      if(typeof card!=='string')continue;
      const key=fingerprints(card);
      if(!seen.has(key)){ids.push(card);seen.add(key)}
    }
  }
  return result;
}

const prep={di:'del dello della dell’ dei degli delle',a:'al allo alla all’ ai agli alle',
  da:'dal dallo dalla dall’ dai dagli dalle',in:'nel nello nella nell’ nei negli nelle',
  su:'sul sullo sulla sull’ sui sugli sulle'};
const articles=['il','lo','la','l’','i','gli','le'];
const initial=/^(A |An |The |That |This |Your |My |Our |Some |One |Una? |Uno |Un’|Il |Lo |L’|I |La |Le |Gli |Un |Dei |Degli |Delle |Due |Tre )/u;
const upper=word=>word.charAt(0).toUpperCase()+word.slice(1);
const lower=word=>word.charAt(0).toLowerCase()+word.slice(1);

// Return text segments, never HTML. Even a player-supplied card containing markup
// stays plain text. The original, uninflected card remains visible in the hand.
export function cahLine(black,white,lang){
  const prompt=cahPrompt(black,lang),pieces=prompt.split(/_+/g),parts=[];
  const raw=white.map(id=>cahWord(id,lang));
  if(pieces.length===1)return [{text:prompt},...raw.map((text,i)=>({text:'\n'+text,pick:i+1}))];
  for(let i=0;i<pieces.length;i++){
    let left=pieces[i],card=raw[i];
    if(card){
      const start=i===0&&!left.trim()||/[.?!\n]\s*[«“"]?\s*$/.test(left);
      if(!start&&initial.test(card)&&!(lang==='en'&&/^I /.test(card)))card=lower(card);
      if(start)card=upper(card);
      const prefix=lang==='it'&&left.match(/(?:^|\s)(di|a|da|in|su)\s+$/i);
      const article=prefix&&card.match(/^(il |lo |la |l[’']|i |gli |le )/i);
      if(article){
        const index=articles.indexOf(article[1].trim().toLowerCase().replace("'","’"));
        let joined=prep[prefix[1].toLowerCase()].split(' ')[index];
        if(prefix[1]===upper(prefix[1]))joined=upper(joined);
        left=left.slice(0,-(prefix[1].length+1));
        card=joined+(index===3?'':' ')+card.slice(article[1].length);
      }
      if(i+1<pieces.length)card=card.replace(/\.$/,'');
    }
    if(left)parts.push({text:left});
    if(i+1<pieces.length)parts.push({text:card||'___',pick:i+1});
  }
  return parts;
}
