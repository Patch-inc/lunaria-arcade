import {t,locale,safe,icon,openSheet} from './ui.mjs';
import {gameTitles} from './game-titles.mjs';
import {sudokuFigure,prismaFigure,fleetFigure} from './guide-figures.mjs';
import {formats} from './sudoku-core.mjs';

const titleFor=game=>t(gameTitles[game]||'clPatience');
const paragraph=key=>'<p>'+safe(t(key))+'</p>';
function cover(game){
  // The UNO cover is made from the same two faces as its in-game cards.
  if(game==='uno')return '<span class="guide-icon guide-uno" aria-hidden="true"></span>';
  return '<img class="guide-icon" width="48" height="48" src="./art/covers/'+safe(game)+'.webp" alt="">';
}

// Keep openSheet's native dialog, focus restoration, Android back handling
// and close button. All game-specific styling is scoped to this wrapper.
export function openGuide(game,title,html){
  const rules=t('rules');
  const panel=openSheet(rules,'<div class="guide-shell" data-cover-id="'+safe(game)+'">'+
    '<div class="guide-body">'+html+'</div></div>');
  const shell=panel.querySelector('.guide-shell'),head=panel.querySelector('.sheethead');
  head.querySelector('h2').innerHTML='<span>'+safe(rules)+'</span><b>'+safe(title||titleFor(game))+'</b>';
  head.insertAdjacentHTML('afterbegin',cover(game));
  shell.prepend(head);
  head.querySelector('[data-dismiss]').focus({preventScroll:true});
  return panel;
}

function wordExample({lang,allowed,answers}){
  const it=(lang||locale)==='it';
  const [target,guess]=it?['PIANO','PONTE']:['PLANE','PAINT'];
  const letters=(s,result)=>'<div class="guide-letters" dir="ltr">'+[...s].map((letter,i)=>{
    const state=target[i]===letter?'exact':target.includes(letter)?'present':'absent';
    return '<span'+(result?' class="guide-'+state+'" aria-label="'+safe(letter+' · '+t(state))+'"':'')+'>'+letter+'</span>';
  }).join('')+'</div>';
  const legend=['exact','present','absent'].map(k=>'<div><i class="guide-'+k+'"></i>'+safe(t(k))+'</div>').join('');
  const format=new Intl.NumberFormat(locale);
  const info=Number.isFinite(allowed)&&Number.isFinite(answers)?
    '<p class="guide-foot">'+safe(t('wordCatalogue',{allowed:format.format(allowed),answers:format.format(answers)}))+'</p>':'';
  return paragraph('wordRules')+'<div class="guide-art">'+letters(target,false)+letters(guess,true)+'</div><div class="guide-key">'+legend+'</div>'+info;
}

function run(kind){
  const spider=kind==='spider',ranks=['K','Q','J','10'];
  const sequence=ranks.map((rank,i)=>{
    const red=!spider&&i%2===1;
    return '<span class="guide-card'+(red?' guide-red':'')+'"><b>'+rank+'</b>'+(red?'♥':'♠')+'</span>';
  }).join('');
  return '<div class="guide-run" dir="ltr">'+sequence+'</div>';
}
function classic(kind,{n}){
  const size=Object.hasOwn(formats,n)?Number(n):9;
  const {width,height}=formats[size];
  const text=kind==='sudoku'?t('clSudokuRules',{n:size,box:height+'×'+width}):t(kind==='spider'?'clSpiderRules':'clKlRules');
  const art=kind==='sudoku'?sudokuFigure(size):run(kind);
  return '<div class="guide-art">'+art+'</div><p>'+safe(text)+'</p>';
}

export function openQuickGuide(game,params={}){
  let body;
  if(game==='word')body=wordExample(params);
  else if(game==='prisma')body=paragraph('prRules')+'<div class="guide-art">'+prismaFigure()+'</div>'+
    paragraph('prComboRule')+paragraph('prPace');
  else if(game==='patience')body=['klondike','spider'].map(kind=>'<h3>'+safe(titleFor(kind))+'</h3>'+classic(kind,params)).join('');
  else if(['sudoku','klondike','spider'].includes(game))body=classic(game,params);
  else throw Error('Unsupported guide');
  const panel=openGuide(game,null,body);
  const figure=panel.querySelector('.guide-grid');
  if(figure){
    const button=document.createElement('button');
    button.type='button';
    button.className='guide-replay';
    button.innerHTML=icon('play',17)+safe(t('bgDemo'));
    button.onclick=()=>{
      figure.classList.remove('guide-show');
      void figure.offsetWidth;
      figure.classList.add('guide-show');
      button.innerHTML=icon('play',17)+safe(t('bgAgain'));
    };
    figure.after(button);
  }
  return panel;
}

export function openFleetGuide(){
  return openGuide('battleship',null,paragraph('nvDragHelp')+
    '<div class="guide-art">'+fleetFigure()+'</div>'+
    paragraph('duRule_battleship')+paragraph('nvFollowHelp'));
}
