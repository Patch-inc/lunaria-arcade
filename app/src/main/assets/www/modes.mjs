import {coveredPicker} from './arcade-covers.mjs';
import {t,safe,icon,optionButtons} from './ui.mjs';
import {wordOptions,wordLengths,selectWord} from './word.mjs';
import {activePoolVariant,selectedPoolVariant,poolVariants,choosePoolVariant} from './pool-ui.mjs';
import {ITALIAN_GAMES} from './duel-core.mjs';
import {gameTitles,cardFamilies} from './game-titles.mjs';
import {patienceMenu} from './classics.mjs';

function modeRow(value,label,art,selected,note='') {
  return '<button type="button" class="mode-row" data-mode-choice="'+value+'"'+(selected?' aria-current="true"':'')+'>'+
    '<span class="mode-art mode-art-'+value+'" aria-hidden="true">'+art+'</span>'+
    '<span class="mode-copy"><b>'+safe(label)+'</b>'+(note?'<small>'+safe(note)+'</small>':'')+'</span>'+
    (selected?'<span class="mode-check" aria-label="'+safe(t('selectedMode'))+'">'+icon('check',17)+'</span>':'')+'</button>';
}

// Both a game sphere and its dock shortcut open the same picker.
export function modeSheet(kind,accept) {
  if(Object.hasOwn(cardFamilies,kind)){
    const ids=cardFamilies[kind];
    const rows=ids.map(id=>modeRow(id,t(gameTitles[id]),'',false)).join('');
    const panel=coveredPicker(kind,'<div class="mode-body"><div class="mode-list card-families">'+rows+'</div></div>');
    for(const row of panel.querySelectorAll('[data-mode-choice]'))row.onclick=()=>accept(row.dataset.modeChoice);
    return;
  }
  if (kind === 'napoletane') {
    const rows=ITALIAN_GAMES.map(game=>{
      const note=game==='scopone'?'2 vs 2 · '+t('duTenCards'):t('duTwoOrFour');
      return modeRow(game,t(gameTitles[game]),'',false,note);
    }).join('');
    const panel=coveredPicker(kind,'<div class="mode-list duel-picker">'+rows+'</div>');
    for (const row of panel.querySelectorAll('[data-mode-choice]')) row.onclick=()=>accept(row.dataset.modeChoice);
    return;
  }
  if (kind === 'patience')return patienceMenu(accept,modeRow);
  const isWord=kind==='word',saved=wordOptions();
  let lang=saved.lang;
  const selected=isWord?saved.count:selectedPoolVariant();
  const rows=isWord?wordLengths.map(n=>modeRow(n,t('letters',{n}),String(n),n===selected)):
    poolVariants.map(v=>modeRow(v,t(v),v==='practice'?icon('center',25):v==='snooker'?'':v==='eight'?'8':'9',
      v===selected,activePoolVariant()===v?t('resumeGame'):''));
  const languages=isWord?'<div class="mode-language"><span id="mode-language-label">'+safe(t('puzzleLang'))+'</span>'+
    '<div role="group" aria-labelledby="mode-language-label">'+optionButtons([['it','Italiano'],['en','English']],lang,'data-mode-lang')+'</div></div>':'';
  const panel=coveredPicker(kind,'<div class="mode-body">'+languages+
    '<div class="mode-list" role="group" aria-label="'+safe(t('modes'))+'">'+rows.join('')+'</div></div>');
  panel.querySelectorAll('[data-mode-lang]').forEach(b=>b.onclick=()=>{
    lang=b.dataset.modeLang;
    for(const other of panel.querySelectorAll('[data-mode-lang]'))other.setAttribute('aria-pressed',String(other===b));
  });
  panel.querySelectorAll('[data-mode-choice]').forEach(b=>b.onclick=()=>{
    if(!isWord){choosePoolVariant(b.dataset.modeChoice,v=>accept('pool',v),()=>modeSheet(kind,accept));return;}
    const n=Number(b.dataset.modeChoice);selectWord(lang,n);accept('word',n);
  });
}
