import {botLevel,saveBotLevel} from './bot-level.mjs';
import {t,safe} from './ui.mjs';

export function botPicker(game,caption=t('difficulty')){
  const current=botLevel(game);
  const items=['prEasy','prNormal','prHard'].map((key,i)=>
    '<label><input type="radio" name="bot-difficulty" data-bot-level="'+i+'" value="'+i+'"'+
    (current===i?' checked':'')+'><span>'+safe(t(key))+'</span></label>').join('');
  return '<fieldset class="bot-picker" data-bot-game="'+game+'"><legend>'+safe(caption)+'</legend>'+
    '<div>'+items+'</div></fieldset>';
}
export function connectBotPicker(root){
  root.addEventListener('change',e=>{
    if(!e.target.matches('[data-bot-level]')||!e.target.checked)return;
    const field=e.target.closest('[data-bot-game]');
    if(field)saveBotLevel(field.dataset.botGame,Number(e.target.value));
  });
}
