import {openQuickGuide} from './guide-shell.mjs';
import {root,quickGuide,t,locale,icon,button,read,save,safe,say} from './ui.mjs';
import {cleanWord,grades,localDay,dailyAnswer,resumeRound} from './words-core.mjs';
import {playWord,stopGameSounds} from './game-audio.mjs';
let dictionary=null,pending=null;
function loadWords(){if(dictionary)return Promise.resolve(dictionary);if(!pending)pending=fetch('./words.json').then(r=>{if(!r.ok)throw Error('words');return r.json();}).then(data=>dictionary=data).finally(()=>pending=null);return pending;}
export const wordLengths=[5,6,7];
let recentWord=null;
export function wordOptions(){
 const lang=read('wordlang',recentWord?.lang??(locale==='it'?'it':'en')), n=Number(read('wordlength',recentWord?.count??5));
 return {lang:lang==='en'?'en':'it',count:wordLengths.includes(n)?n:5};
}
export function selectWord(lang,count){
 if(!['it','en'].includes(lang)||!wordLengths.includes(count))return;
 recentWord={lang,count};save('wordlang',lang);save('wordlength',count);
}
export function wordScreen(initial,openModes){
 const saved=wordOptions(),count=wordLengths.includes(initial)?initial:saved.count;
 let lang=saved.lang,alternate,day,answer,allowed,guesses=[],draft='',message='',done=false,active=true,storeKey,timer;
 const current=()=>active&&root.querySelector('#word-board');
 const languageName=code=>{
   try{return new Intl.DisplayNames([locale],{type:'language'}).of(code)}catch{return code==='it'?'Italiano':'English'}
 };
 function restore() {
   alternate=null;
   day = localDay();
   const catalog = dictionary[lang][count];
   allowed = new Set(catalog.allowed);
   storeKey = 'daily.' + day + '.' + lang + '.' + count;
   let state = null;
   try { state = JSON.parse(read(storeKey, 'null')); } catch {}
   ({answer, guesses, draft} = resumeRound(dailyAnswer(catalog.answers, lang, count, day), allowed, state));
   message = '';
   done = guesses.includes(answer) || guesses.length >= 6;
 }
 function persist(){save(storeKey,JSON.stringify({answer,guesses,draft}));}
 function paint(){
   const board=root.querySelector('#word-board'),keys={};const rank={absent:1,present:2,exact:3};
   board.style.setProperty('--cols',count);board.innerHTML=Array.from({length:6},(_,row)=>{const g=guesses[row],line=g||(row===guesses.length?draft:'');const marks=g?grades(g,answer):[];
    return '<div class="word-row" role="row">'+Array.from({length:count},(_,i)=>{const letter=line[i]||'',status=marks[i]||'';if(status&&(!keys[letter]||rank[status]>rank[keys[letter]]))keys[letter]=status;return '<span role="gridcell" aria-label="'+safe(status?letter+' · '+t(status):letter||'·')+'" class="cell '+status+(!status&&letter?' filled':'')+'">'+letter+'</span>';}).join('')+'</div>';}).join('');
   for(const b of root.querySelectorAll('[data-key]'))b.dataset.status=keys[b.dataset.key]||'';
   const switcher=root.querySelector('#word-switch');
   switcher.hidden=!alternate;
   if(alternate)switcher.textContent=t('wordSwitch',{lang:languageName(alternate)});
   const won=guesses.includes(answer);const note=done?(won?t('solved'):t('answer',{word:answer})):message||t('tryCount',{n:Math.min(6,guesses.length+1)});
   root.querySelector('#word-status').textContent=note;root.querySelector('#after-word').textContent=done?t('tomorrow'):'';root.querySelector('#word-status').classList.toggle('won',won);
 }
 function action(key){if(!current()||document.querySelector('dialog[open]'))return;
   if(day!==localDay()){restore();layout();}
   if(done)return;
   const erased=key==='Backspace' && draft.length>0;
   message='';alternate=null;if(key==='Backspace')draft=draft.slice(0,-1);else if(key==='Enter'){
    if(draft.length!==count)message=t('tooShort',{n:count});else if(!allowed.has(draft)){
      const other=lang==='it'?'en':'it';
      alternate=dictionary[other][count].allowed.includes(draft)?other:null;
      message=alternate?t('wordOtherLanguage',{word:draft,other:languageName(other)}):t('unknown')+' · '+languageName(lang);
    }else{guesses.push(draft);draft='';done=guesses.includes(answer)||guesses.length===6;}
   }else if(/^[A-Z]$/.test(key)&&draft.length<count)draft+=key;else return;
   if(key==='Enter')playWord(message?'invalid':guesses.includes(answer)?'win':'guess');
   else if(erased)playWord('erase');
   else if(key!=='Backspace')playWord('key');
   persist();paint();if(message)say(message);
 }
 function layout(){const rows=['QWERTYUIOP','ASDFGHJKL','=ZXCVBNM<'];const date=new Intl.DateTimeFormat(locale,{weekday:'short',day:'numeric',month:'short'}).format(new Date());
   root.innerHTML='<section class="game-page word-page"><div class="game-head"><div class="game-symbol lavender">'+icon('word',29)+'</div><div><div class="eyebrow">'+safe(t('daily'))+'</div><h1>'+safe(t('wordTitle'))+'</h1></div>'+button(t('rules'),'info','id="word-rules"')+'</div>' + quickGuide('hintWord') + '<div class="word-layout"><aside class="word-options panel"><div class="word-art"><img src="./art/covers/word.webp" alt=""></div><div class="option-pad"><div class="date-line">'+icon('calendar',16)+safe(date)+'</div><button type="button" class="word-current" data-menu="word" aria-haspopup="dialog" aria-controls="sheet" aria-expanded="false">'+safe(lang==='it'?'Italiano':'English')+'<span> · </span>'+safe(t('letters',{n:count})) +icon('down',16)+'</button></div></aside><section class="word-play panel"><div id="word-board" role="grid" dir="ltr" aria-label="'+safe(t('daily'))+'"></div><div id="word-status" role="status"></div><button type="button" class="word-switch" id="word-switch" hidden></button><div id="after-word"></div><div class="keyboard" dir="ltr">'+rows.map(row=>'<div>'+[...row].map(k=>{const key=k==='='?'Enter':k==='<'?'Backspace':k;return '<button type="button" data-key="'+key+'" aria-label="'+safe(k==='='?t('enter'):k==='<'?t('erase'):k)+'">'+(k==='='?icon('enter',18):k==='<'?icon('erase',18):k)+'</button>';}).join('')+'</div>').join('')+'</div></section></div></section>';
   root.querySelector('[data-menu=word]').onclick=openModes;
   root.querySelector('#word-switch').onclick=()=>{
     if(!alternate)return;
     const word=draft;
     lang=alternate;selectWord(lang,count);restore();
     if(!done && !draft)draft=word;
     persist();layout();
   };
   root.querySelector('#word-rules').onclick=()=>openQuickGuide('word',{
     lang,allowed:allowed.size,answers:dictionary[lang][count].answers.length
   });
   root.querySelectorAll('[data-key]').forEach(b=>b.onclick=()=>action(b.dataset.key));paint();
 }
 function keyboard(e){if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||!current()||document.querySelector('dialog[open]'))return;if(e.key==='Enter'&&document.activeElement?.matches('button:not([data-key]),a'))return;const k=e.key.length===1?cleanWord(e.key):e.key;if(/^[A-Z]$/.test(k)||k==='Backspace'||k==='Enter'){e.preventDefault();action(k);}}
 function rollover(){if(current()&&day!==localDay()){restore();layout();}}
 async function begin(){root.innerHTML='<div class="loading" role="status">'+safe(t('loading'))+'</div>';try{await loadWords();if(active){restore();layout();}}catch{if(active){root.innerHTML='<div class="panel error"><p>'+safe(t('loadError'))+'</p><button class="primary">'+safe(t('retry'))+'</button></div>';root.querySelector('button').onclick=begin;}}}
 document.addEventListener('keydown',keyboard);document.addEventListener('visibilitychange',rollover);timer=setInterval(rollover,15000);begin();return ()=>{active=false;stopGameSounds('word');clearInterval(timer);document.removeEventListener('keydown',keyboard);document.removeEventListener('visibilitychange',rollover);};
}
