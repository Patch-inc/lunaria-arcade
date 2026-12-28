import {t,safe,locale,icon,openSheet,dialog} from './ui.mjs';
import {gameTitles} from './game-titles.mjs';
import {cardText} from './cards-i18n.mjs';
import {activeTables} from './table-presence.mjs';

const c=k=>cardText(locale,k);
const title=entry=>t(gameTitles[entry.game]);
function leavePanel(entry){
  const label=c(entry.hosting?'close':'leave');
  const panel=openSheet(label,'<p class="live-question">'+safe(title(entry))+' · '+safe(c('confirmLeave'))+'</p>'+
    '<div class="live-confirm"><button class="secondary" data-stay>'+safe(c('cancel'))+'</button>'+
    '<button data-end>'+safe(label)+'</button></div>');
  panel.querySelector('[data-stay]').onclick=()=>dialog.close();
  panel.querySelector('[data-end]').onclick=async e=>{
    e.currentTarget.disabled=true;
    await activeTables().leave(entry);
    if(panel.querySelector('[data-end]'))dialog.close();
  };
}

export function mountTableDock(home,resume){
  const registry=activeTables();
  if(!registry)return ()=>{};
  const dock=document.createElement('div');
  dock.className='live-tables';
  home.append(dock);
  const items=new Map();
  return registry.watch(all=>{
    const entries=all.filter(e=>!e.group);
    for(const [id,node] of items)if(!entries.some(item=>item.game===id)){
      items.delete(id);node.remove();
    }
    for(const entry of entries){
      let row=items.get(entry.game);
      if(!row){
        row=document.createElement('div');
        row.className='live-table';
        row.innerHTML='<button data-resume><i aria-hidden="true"></i><span><b></b><small></small></span>'+
          '<strong>'+safe(t('giResume'))+icon('next',16)+'</strong></button>'+
          '<button data-end-table>'+icon('close',18)+'</button>';
        items.set(entry.game,row);dock.append(row);
      }
      const main=row.querySelector('[data-resume]'),close=row.querySelector('[data-end-table]');
      const away=entry.interrupted||entry.online<entry.people;
      row.dataset.state=away?'away':entry.turn?'turn':'live';
      main.dataset.resume=entry.game;
      main.querySelector('b').textContent=title(entry);
      const short=entry.nearby?'Nearby':'Wi-Fi';
      const people=entry.people>0?entry.online+'/'+entry.people:'';
      const label=entry.interrupted?c('pending'):entry.turn?c('yourTurn'):entry.phase==='waiting'?c('lobby'):c('players');
      main.querySelector('small').textContent=[short,people,label].filter(Boolean).join(' · ');
      main.onclick=()=>resume(entry.game);
      close.setAttribute('aria-label',c(entry.hosting?'close':'leave')+' · '+title(entry));
      close.onclick=()=>leavePanel(entry);
    }
    home.classList.toggle('has-live-table',entries.length>0);
  });
}