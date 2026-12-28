import {t,locale,icon,safe,root,openSheet,dialog} from './ui.mjs';
import {bubbleTitles,gameTitles} from './game-titles.mjs';
import {coverDeck} from './cover-decks.mjs';
import {coverCopy} from './cover-copy.mjs';

const puzzleHelp=new Set(['sudoku','prisma','patience','word']);
const lines={word:'wordCard',prisma:'prCard',giri:'giIntro'};
const ball=(color,n='')=>'<span class="arc-ball arc-'+color+'">'+(n?'<b>'+n+'</b>':'')+'</span>';
function art(id,variant){
  if(id==='pool'&&variant==='snooker')return '<span class="arc-rack">'+ball('red')+ball('red')+ball('black','')+ball('red')+'</span>';
  if(id==='pool'&&variant==='nine')return '<span class="arc-rack">'+ball('nine','9')+'</span>';
  return coverDeck(id);
}
function cover(game,{picker=false,title='',help='',variant='',subtitle='',still=false}={}){
  const name=title||t(picker?bubbleTitles[game]:gameTitles[game]);
  const copy=subtitle||(picker&&!puzzleHelp.has(game)?'':lines[game]?t(lines[game]):coverCopy(variant||game,locale));
  const drawing=art(game,variant);
  const heading=picker?'h2':'h1';
  const longest=Math.max(...name.split(/[\s-]/u).map(part=>Array.from(part).length));
  const size=longest>=14?'arc-dense':longest>=12||name.length>23?'arc-xlong':longest>=10||name.length>13?'arc-long':'';
  const classes=['arc-cover',drawing?'arc-drawn':'arc-photo',still?'arc-static':'',size].join(' ');
  return '<header data-cover-id="'+game+'" class="'+classes+'">'+
    '<div class="arc-art" dir="ltr" aria-hidden="true">'+(drawing||'<img alt="" draggable="false" class="arc-image" src="./art/covers/'+game+'.webp">')+'</div>'+
    '<div class="arc-caption"><'+heading+(picker?' id="arc-picker-title"':'')+' class="arc-title">'+safe(name)+'</'+heading+'>'+
    (copy?'<p class="arc-text">'+safe(copy)+'</p>':'')+
    (help?'<button type="button" class="arc-guide" aria-haspopup="dialog" '+help+'>'+icon('info',17)+'<span>'+safe(t('rules'))+'</span></button>':'')+'</div></header>';
}

// Setup is re-rendered on seat or difficulty changes. Deal the cards only
// when actually arriving at the table, never while adjusting a setting.
export function gameEntry(game,controls,help,{title,variant,extra='',classes=''}={}){
  const still=!!root.querySelector('.arc-entry [data-cover-id="'+game+'"]');
  return '<section class="arc-entry '+extra+'">'+cover(game,{help,title,variant,still})+
    '<div class="arc-controls '+classes+'">'+controls+'</div></section>';
}

export function coveredPicker(game,html){
  const help=puzzleHelp.has(game)?'data-quick-help="'+game+'"':'';
  const panel=openSheet(t(bubbleTitles[game]),'<section class="arc-picker" data-cover-id="'+game+'">'+cover(game,{picker:true,help})+
    '<div class="arc-pick-content">'+html+'</div></section>');
  dialog.setAttribute('aria-labelledby','arc-picker-title');
  return panel;
}

// Keep the original controls and event handlers (including unsaved radio
// choices) while the instructions temporarily occupy the native dialog.
let held;
// A web browser's Back and Forward buttons should move one layer at a
// time. Android already dismisses an open dialog via its own Back handler.
export function syncPickerGuide(){
  if(globalThis.LunariaAndroid)return;
  const game=history.state?.lunariaGuide;
  if(held&&held.url===location.hash&&!game){
    dialog.close();
  }else if(!held&&dialog.open&&puzzleHelp.has(game)){
    dialog.querySelector('[data-quick-help="'+game+'"]')?.click();
  }
}
export function connectPickerGuides(show){
  if(!globalThis.LunariaAndroid)window.addEventListener('popstate',syncPickerGuide);
  dialog.addEventListener('click',event=>{
    const help=event.target.closest('[data-quick-help]');
    if(!help)return;
    const game=help.dataset.quickHelp,content=dialog.querySelector('#sheet-content');
    const size=+content.querySelector('[data-size][aria-pressed=true]')?.dataset.size||9;
    held={url:location.hash,nodes:[...content.childNodes],y:dialog.scrollTop,help};
    content.querySelector('.arc-cover')?.classList.add('arc-static');
    const lang=content.querySelector('[data-mode-lang][aria-pressed=true]')?.dataset.modeLang;
    show(game,{n:size,lang});
    if(!globalThis.LunariaAndroid&&!history.state?.lunariaGuide){
      history.pushState({...history.state,lunariaGuide:game},'');
    }
    dialog.querySelector('[data-dismiss]')?.focus({preventScroll:true});
  });
}
export function restorePicker(){
  const previous=held;held=null;
  if(!previous||dialog.open||previous.url!==location.hash||!dialog.querySelector('.guide-shell'))return false;
  const content=dialog.querySelector('#sheet-content');
  if(!globalThis.LunariaAndroid&&history.state?.lunariaGuide)history.back();
  content.replaceChildren(...previous.nodes);
  dialog.setAttribute('aria-labelledby','arc-picker-title');
  dialog.showModal();dialog.scrollTop=previous.y;previous.help.focus({preventScroll:true});
  return true;
}
