import {installLounge,refreshLoungeButton} from './lounge-ui.mjs';
import {loungeText} from './lounge-text.mjs';
import {setAudioScene,musicLevel,setMusicLevel,previewMusic,ambienceEnabled,setAmbienceEnabled,hapticsEnabled,setHapticsEnabled,hapticsAvailable} from './game-audio.mjs';
import {connectPickerGuides,restorePicker,syncPickerGuide} from './arcade-covers.mjs';
import {openQuickGuide} from './guide-shell.mjs';
import {connectBotPicker} from './bot-picker.mjs';
import {LANGUAGES,flagMarkup} from './flags.mjs';
import {root,t,safe,locale,initStrings,setLanguage,icon,openSheet,dialog,theme,read,save,say} from './ui.mjs';
import {enableLiveTables} from './table-presence.mjs';
import {homeScreen} from './launcher.mjs';
import {bubbleTitles,gameTitles,pickers} from './game-titles.mjs';
import {unoScreen} from './uno-screen.mjs';
import {cahScreen} from './cah-screen.mjs';
import {giriScreen} from './giri-screen.mjs';
import {burracoScreen} from './burraco-screen.mjs';
import {italianPokerScreen} from './italian-poker-screen.mjs';
import {rummyScreen} from './rummy-screen.mjs';
import {canastaScreen} from './canasta-screen.mjs';
import {cardScreen} from './cards-screen.mjs';
import {mahjongScreen} from './mahjong-screen.mjs';
import {wordScreen} from './word.mjs';
import {poolScreen} from './pool-ui.mjs';
import {prismaScreen,prismaMenu,preferredPrismaMode} from './prisma.mjs';
import {sudokuScreen,patienceScreen} from './classics.mjs';
import {linesScreen,playLines} from './lines-screen.mjs';
import {duelScreen} from './duel-screen.mjs';
import {DUELS} from './duel-core.mjs';
import {sudokuMenu} from './sudoku-menu.mjs';
import {modeSheet} from './modes.mjs';

import {unlockAudio,audioEnabled,setAudioEnabled,gameVolume,setGameVolume,audition,stopGameSounds} from './game-audio.mjs';
import {playCard} from './card-audio.mjs';

for(const event of ['pointerup','keydown','click'])document.addEventListener(event,unlockAudio,{capture:true,passive:true});
const browserEdition = !globalThis.LunariaPortable && !globalThis.LunariaAndroid;
const screens={home:'home',...gameTitles};
const tableScreens={mahjong:mahjongScreen,four:linesScreen,tris:linesScreen,megatris:linesScreen,ramino:rummyScreen,scala40:rummyScreen,machiavelli:rummyScreen,italianpoker:italianPokerScreen,canasta:canastaScreen,
  burraco:burracoScreen,poker:cardScreen,blackjack:cardScreen,giri:giriScreen,cah:cahScreen,uno:unoScreen};
let cleanup=null,promptInstall=null,current='',shownMenu='';
function locationState(){
 const [name,level,game]=location.hash.slice(1).split('/');
 return {screen:Object.hasOwn(screens,name)?name:'home',
   menu:level==='modes'&&pickers.includes(game)?game:''};
}
function dismissMenu(){
 if(!locationState().menu)return;
 if(history.state?.lunariaModes)history.back();
 else{history.replaceState(null,'','#'+current);sync();}
}
function choose(game,quick){
 const same=current===game&&locationState().menu&&history.state?.lunariaModes;
 const previous=history.state?.lunariaReturn;
 // Replace the picker with the selected game. A mode change on the same game
 // returns to its existing entry so Back still reaches the previous screen.
 shownMenu='';if(dialog.open)dialog.close();
 if(same&&previous===game){
   history.back();
   render(quick);window.scrollTo(0,0);
   return;
 }
 const url='#'+game;
 if(locationState().menu)history.replaceState(null,'',url);
 else if(location.hash!==url)history.pushState(null,'',url);
 sync(quick,true);window.scrollTo(0,0);
}
function launch(game){
 if(!pickers.includes(game)){if(Object.hasOwn(gameTitles,game))choose(game);return;}
 const base=current||'home';
 history.pushState({lunariaModes:true,lunariaReturn:base},'','#'+base+'/modes/'+game);
 sync();
}
dialog.addEventListener('close',()=>{
 if(restorePicker())return;
 if(!dialog.open&&shownMenu&&locationState().menu===shownMenu){shownMenu='';dismissMenu();}
});
function soundMixer(){
 const parts = ['word','pool','blackjack','poker','prisma','sudoku','patience','battleship','chess','backgammon','napoletane','burraco','giri','ramino','scala40','machiavelli','canasta','italianpoker','four','tris','cah','uno','mahjong'];
 const rows=parts.map(group=>{
   const title=group==='tris'?'trisGroup':gameTitles[group]??bubbleTitles[group];
   const name=safe(t(title)),value=Math.round(gameVolume(group)*100);
   const thumb=group==='uno'?'<span class="mix-uno atlas-uno" aria-hidden="true"><span class="atlas-face"></span></span>':'<img src="./art/covers/'+group+'.webp" width="38" height="38" alt="">';
   return '<div class="mix-row">'+thumb+'<label for="volume-'+group+'">'+name+'</label>'+
     '<output for="volume-'+group+'">'+value+'%</output>'+
     '<input type="range" id="volume-'+group+'" data-volume="'+group+'" min="0" max="100" value="'+value+'" aria-valuetext="'+value+'%">'+
     '<button type="button" class="secondary" data-listen="'+group+'" aria-label="'+safe(t('listen'))+' · '+name+'" '+(value?'':'disabled')+'>'+icon('play',22)+'</button></div>';
 });
 return '<fieldset class="sound-mixer" aria-label="'+safe(t('gameSounds'))+'" '+(audioEnabled()?'':'disabled')+'>'+rows.join('')+'</fieldset>';
}
function musicRow(){
 const name=safe(t('music')),value=Math.round(musicLevel()*100);
 const listen=current==='home'?'<button type="button" id="listen-music" aria-pressed="false" aria-label="'+safe(t('listen'))+' · '+name+'">'+icon('play',22)+'</button>':'';
 return '<div class="settings-item pref-music">'+icon('music',21)+'<label for="volume-music">'+name+'</label>'+
   '<output for="volume-music" dir="ltr" aria-hidden="true">'+value+'%</output>'+
   '<input type="range" id="volume-music" min="0" max="100" value="'+value+'" aria-valuetext="'+value+'%">'+listen+'</div>';
}
function bindMusic(box){
 const slider=box.querySelector('#volume-music'),label=box.querySelector('output[for=volume-music]'),listen=box.querySelector('#listen-music');
 let stop;
 function refresh(){
   slider.disabled=!audioEnabled();
   if(listen){
     listen.disabled=slider.disabled||slider.valueAsNumber===0;
     if(listen.disabled)stop?.();
   }
 }
 slider.oninput=()=>{
   const percent=slider.value+'%';
   label.value=percent;
   slider.setAttribute('aria-valuetext',percent);
   setMusicLevel(slider.valueAsNumber/100);
   refresh();
 };
 // At a table the live track follows the slider. Home stays silent until Play.
 if(listen)listen.onclick=()=>{
   if(stop){stop();return;}
   const events=new AbortController(),{signal}=events;
   // Other sheets (e.g. languages) may replace Preferences in the same dialog.
   const changes=new MutationObserver(()=>{if(!listen.isConnected)stop?.();});
   changes.observe(box,{childList:true});
   const end=()=>{
     if(signal.aborted)return;
     events.abort();changes.disconnect();stop=null;
     listen.setAttribute('aria-pressed','false');
     listen.innerHTML=icon('play',22);
   };
   listen.setAttribute('aria-pressed','true');
   listen.innerHTML=icon('musicStop',22);
   const cancel=previewMusic(end);
   if(signal.aborted)return;
   stop=()=>{end();cancel();};
   dialog.addEventListener('close',stop,{signal});
   document.addEventListener('visibilitychange',()=>{if(document.hidden)stop?.();},{signal});
   window.addEventListener('pagehide',stop,{signal});
 };
 refresh();
 return refresh;
}
function prefs(){
 const selected=theme();
 const allowFullscreen=document.fullscreenEnabled && !globalThis.LunariaAndroid && !matchMedia('(display-mode: standalone)').matches &&
   (document.fullscreenElement || !matchMedia('(display-mode: fullscreen)').matches);
 const fullscreen=allowFullscreen ? '<button class="settings-item" id="pref-fullscreen">'+icon('fullscreen',20)+safe(t(document.fullscreenElement?'exitFullscreen':'fullscreen'))+'</button>' : '';
 const appearance=['auto','day','night'].map(k=>'<button type="button" data-theme-mode="'+k+'" aria-pressed="'+(k===selected)+'"><span>'+icon(k,22)+'</span>'+safe(t(k))+'</button>').join('');
 const sound='<label class="settings-item game-sound">'+icon('volume',21)+safe(t('gameSounds'))+'<input type="checkbox" role="switch" id="game-sound" '+(audioEnabled()?'checked':'')+'></label>';
 const setting=(key,glyph,on,disabled=false)=>'<label class="settings-item game-sound">'+icon(glyph,21)+safe(loungeText(locale,key))+
   '<input type="checkbox" role="switch" id="sound-'+key+'" '+(on?'checked':'')+(disabled?' disabled':'')+'></label>';
 const extra=setting('ambience','night',ambienceEnabled(),!audioEnabled())+(hapticsAvailable()?setting('touch','hand',hapticsEnabled()):'');
 const lang=LANGUAGES.find(([k])=>k===locale)?.[2]||locale;
 const language='<button class="settings-item" id="pref-language">'+icon('globe',21)+safe(t('language'))+'<span class="pref-end">'+flagMarkup(locale)+'<bdi>'+safe(lang)+'</bdi>'+icon('next',16)+'</span></button>';
 const browser=browserEdition?'<button class="settings-item" id="install">'+icon('download',20)+safe(t('install'))+'</button><p id="install-info"></p><a class="settings-item ps-export" href="./download/Lunaria-Arcade-sorgenti.zip" download="Lunaria-Arcade-sorgenti.zip">'+icon('download',19)+safe(t('sourceCode'))+'</a>':'';
 const box=openSheet(t('settings'),'<div class="preferences">'+
   '<div class="settings-label" id="appearance-label">'+safe(t('appearance'))+'</div>'+
   '<div class="pref-themes" role="group" aria-labelledby="appearance-label">'+appearance+'</div><p class="schedule" '+(selected==='auto'?'':'hidden')+'>'+safe(t('schedule'))+'</p>'+
   '<div class="pref-group">'+sound+musicRow()+extra+'<details class="pref-mixer"><summary class="settings-item">'+icon('mixer',21)+safe(t('mixerTitle'))+'<span class="pref-end">'+icon('down',19)+'</span></summary>'+soundMixer()+'</details></div>'+
   '<div class="pref-group">'+language+fullscreen+browser+'<button class="settings-item" id="credits">'+icon('info',21)+safe(t('credits'))+'<span class="pref-end">'+icon('next',16)+'</span></button></div>'+
   '<p class="edition-number" dir="ltr">Lunaria Arcade · 1.24.0</p></div>');
 box.querySelectorAll('[data-theme-mode]').forEach(b=>b.onclick=()=>{const mode=b.dataset.themeMode;save('theme',mode);theme(mode);box.querySelector('.schedule').hidden=mode!=='auto';box.querySelectorAll('[data-theme-mode]').forEach(el=>el.setAttribute('aria-pressed',String(mode===el.dataset.themeMode)));});
 const mixer=box.querySelector('.sound-mixer'),refreshMusic=bindMusic(box);
 const ambience=box.querySelector('#sound-ambience'),touch=box.querySelector('#sound-touch');
 ambience.onchange=e=>setAmbienceEnabled(e.target.checked);
 if(touch)touch.onchange=e=>setHapticsEnabled(e.target.checked);
 box.querySelector('#game-sound').onchange=e=>{setAudioEnabled(e.target.checked);mixer.disabled=ambience.disabled=!e.target.checked;refreshMusic();};
 for(const slider of mixer.querySelectorAll('[data-volume]')){
   const row=slider.closest('.mix-row'),group=slider.dataset.volume,listen=row.querySelector('button');
   slider.oninput=()=>{
     setGameVolume(group,slider.valueAsNumber/100);
     row.querySelector('output').value=slider.value+'%';
     slider.setAttribute('aria-valuetext',slider.value+'%');
     listen.disabled=slider.valueAsNumber===0;
   };
   listen.onclick=()=>['four','tris'].includes(group)?playLines(group,0):['poker','blackjack','patience','napoletane','burraco','ramino','scala40','machiavelli','canasta','italianpoker','cah','uno'].includes(group) ? playCard('preview',group) : audition(group);
 }
 const display=box.querySelector('#pref-fullscreen');
 if(display)display.onclick=async()=>{
   try {
     if(document.fullscreenElement)await document.exitFullscreen();
     else await document.documentElement.requestFullscreen();
     dialog.close();
   } catch { say(t('installHelp')); }
 };
 box.querySelector('#pref-language').onclick=()=>languages(true);
 box.querySelector('#credits').onclick=async()=>{const panel=openSheet(t('credits'),'<pre class="credits" id="licenses"></pre>');try{const r=await fetch('./legal/credits.txt');if(!r.ok)throw Error();panel.querySelector('#licenses').textContent=await r.text();}catch{panel.querySelector('#licenses').textContent=t('loadError');}};
 const ins=box.querySelector('#install');if(ins)ins.onclick=async()=>{if(promptInstall){try{await promptInstall.prompt();await promptInstall.userChoice;}catch{}promptInstall=null;}else box.querySelector('#install-info').textContent=t('installHelp');};
}
function languages(fromPrefs=false){
 const back=fromPrefs?'<button type="button" class="pref-back" id="pref-back">'+icon('back',17)+safe(t('settings'))+'</button>':'';
 const box=openSheet(t('language'),back+'<div class="lang-list">'+LANGUAGES.map(([code,,name])=>'<button type="button" lang="'+code+'" data-lang="'+code+'" aria-pressed="'+(code===locale)+'">'+flagMarkup(code)+'<span>'+safe(name)+'</span>'+(code===locale?icon('check',16):'')+'</button>').join('')+'</div>');
 if(fromPrefs)box.querySelector('#pref-back').onclick=prefs;
 box.querySelectorAll('[data-lang]').forEach(b=>b.onclick=()=>{if(b.dataset.lang!==locale){setLanguage(b.dataset.lang);sync(null,true);}if(fromPrefs)prefs();else dialog.close();});
}
let renderedInvite='';
function render(quick=null){
 renderedInvite=location.hash;
 cleanup?.();if(['pool','prisma'].includes(current))stopGameSounds(current);current=locationState().screen;document.body.dataset.screen=current;setAudioScene(current);refreshLoungeButton();
 const langs=document.querySelector('#langs');langs.innerHTML=flagMarkup(locale)+'<b>'+locale.toUpperCase()+'</b>'+icon('down',13);langs.setAttribute('aria-label',t('language'));langs.onclick=()=>languages();
 const settings=document.querySelector('#settings');
 settings.innerHTML=icon('settings',20)+'<span>'+safe(t('settings'))+'</span>';
 settings.setAttribute('aria-label',t('settings'));settings.onclick=prefs;
 document.querySelector('#brand').setAttribute('aria-label','Lunaria Arcade · '+t('home'));
 document.title=current==='home'?'Lunaria Arcade':t(screens[current])+' · Lunaria Arcade';
 cleanup=current==='home'?homeScreen(launch,choose):Object.hasOwn(tableScreens,current)?tableScreens[current](current):current==='word'?wordScreen(quick,()=>launch('word')):current==='prisma'?prismaScreen(()=>launch('prisma')):DUELS.includes(current)?duelScreen(current):current==='sudoku'?sudokuScreen():['klondike','spider'].includes(current)?patienceScreen(current):poolScreen(quick);

}
function sync(quick=null,force=false){
 if(location.hash==='#prisma' && !preferredPrismaMode()){
   history.replaceState(null,'','#home');
   history.pushState({lunariaModes:true,lunariaReturn:'home'},'','#home/modes/prisma');
 }
 const {screen,menu}=locationState(),changed=screen!==current;
 if((shownMenu&&menu!==shownMenu)||changed){
   shownMenu='';if(dialog.open)dialog.close();
 }
 if(changed||force||((Object.hasOwn(tableScreens,screen)||DUELS.includes(screen)||screen==='pool'&&location.hash.startsWith('#pool/join/'))&&!menu&&location.hash!==renderedInvite)){render(quick);if(changed)window.scrollTo(0,0);}
 if(menu&&(shownMenu!==menu||!dialog.open)){shownMenu=menu;if(menu==='sudoku')sudokuMenu(()=>choose('sudoku'));else if(menu==='prisma')prismaMenu(()=>choose('prisma'));else modeSheet(menu,choose);}
 for(const b of document.querySelectorAll('#main [data-menu]'))b.setAttribute('aria-expanded',String(b.dataset.menu===menu));
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e;});
try{
 await initStrings();
 enableLiveTables();
 connectBotPicker(root);
 connectPickerGuides(openQuickGuide);
 window.addEventListener('hashchange',()=>sync());
 theme();sync();syncPickerGuide();
 installLounge(game=>{
   shownMenu='';if(dialog.open)dialog.close();
   if(current==='home'&&game!=='home'&&!locationState().menu)history.pushState(null,'','#'+game);
   else history.replaceState(null,'','#'+game);
   sync(null,true);window.scrollTo(0,0);
 });
 setInterval(()=>theme(),30000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)theme();});
 if(browserEdition&&'serviceWorker' in navigator&&['https:','http:'].includes(location.protocol)){
   const register=()=>navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
     const check=()=>{if(!document.hidden)reg.update().catch(()=>{});};
     document.addEventListener('visibilitychange',check);check();
   }).catch(()=>{});
   if(document.readyState==='complete')register();else window.addEventListener('load',register,{once:true});
 }
}catch{root.innerHTML='<p class="error">Lunaria Arcade · <button class="secondary" id="reload-app">'+safe(t('retry')==='retry'?'Ricarica / Reload':t('retry'))+'</button></p>';document.querySelector('#reload-app').onclick=()=>location.reload();}
