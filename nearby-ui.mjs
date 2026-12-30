import {dialog,icon,locale,openSheet,safe,t} from './ui.mjs';
import {hasNearby,hasLan} from './room-transport.mjs';
import {lounge} from './lounge.mjs';
import {activeTables} from './table-presence.mjs';
import {gameTitles} from './game-titles.mjs';
import {nearbyText} from './nearby-i18n.mjs';

const label=key=>nearbyText(locale,key);
const nearbyIcon='<svg aria-hidden="true" focusable="false" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4m8.4 0a6 6 0 0 0 0-8.4M5 5a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14"/></svg>';

export const networkLabel=original=>hasNearby()?'Wi-Fi · Nearby':original;
export const networkHelp=transport=>transport==='nearby'?label('help'):t('wifiLinkHelp');
export const joinLabel=transport=>transport==='nearby'?label('search'):t('join');
export const hostLabel=(transport,original)=>transport==='nearby'?label('host'):original;
export function nearbyError(code) {
  if(code==='nearby-cancelled')return '';
  if(typeof code==='string'&&code.startsWith('nearby-')){
    const [,name,status]=/^(nearby-[a-z-]+)(?::(\d{1,5}))?$/.exec(code)||[];
    return (label(name)??label('nearby-unavailable'))+(status?' · '+status:'');
  }
}

export function nearbyLobby(view) {
  if(view?.transport!=='nearby')return '';
  const code=view.roomCode?'<bdi dir="ltr">'+safe(view.roomCode)+'</bdi>':'';
  return '<div class="nearby-lobby" role="status"><strong>'+nearbyIcon+' Nearby '+code+'</strong>'+
    '<span>'+safe(label(view.me===view.host?'visible':'joined'))+'</span></div>';
}

// Only the packaged app can open Nearby. Browser guests keep the original
// invitation flow and never see a choice or trigger permission requests.
export async function chooseTransport() {
  if(!hasNearby())return 'wifi';
  const option=(value,glyph,title,description)=>
    '<button type="button" data-transport="'+value+'">'+glyph+
    '<span><strong>'+title+'</strong><span>'+safe(label(description))+'</span></span>'+icon('next',18)+'</button>';
  const group=lounge.snapshot()?.transport==='nearby';
  const live=group?{game:'home'}:activeTables()?.list().find(table=>table.nearby);
  const panel=openSheet(label('title'),'<div class="nearby-options">'+
    (live?'<button type="button" data-transport="resume">'+nearbyIcon+
      '<span><strong>'+safe(t('giResume'))+' · '+safe(group?'Nearby':t(gameTitles[live.game]))+'</strong><span>'+
      safe(label('nearby-busy'))+'</span></span>'+icon('next',18)+'</button>':
      option('nearby',nearbyIcon,'Nearby','direct'))+option('wifi',icon('wifi',23),'Wi-Fi','lan')+'</div>');
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>resolve(null),{once:true});
    for(const button of panel.querySelectorAll('[data-transport]')){
      button.onclick=()=>{
        if(button.dataset.transport==='resume'){
          resolve(null);dialog.close();location.hash='#'+live.game;return;
        }
        resolve(button.dataset.transport);dialog.close();
      };
    }
  });
}

// Each game owns its choice until the form is closed. No global selection
// can redirect a later invitation or another game's session to Nearby.
export function tableNetwork(c) {
  let transport=null, canHost=false;
  return {
    get selected(){return transport;},
    get multiple(){return hasNearby();},
    get canHost(){return canHost;},
    get title(){return networkLabel(c('wifi'));},
    get help(){return canHost?networkHelp(transport):c('localHelp');},
    get host(){return hostLabel(transport,c('host'));},
    get join(){return joinLabel(transport);},
    get action(){return transport==='nearby'?'join':'paste';},
    get options(){return transport==='nearby'?{transport}:{};},
    async choose(){
      const choice=await chooseTransport();
      if(!choice)return false;
      canHost=choice==='nearby'||await hasLan();
      transport=choice;
      return true;
    },
    reset(){transport=null;canHost=false;}
  };
}
