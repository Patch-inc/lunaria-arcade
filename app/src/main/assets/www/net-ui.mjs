import {networkHelp,joinLabel,hostLabel,nearbyError,nearbyLobby} from './nearby-ui.mjs';
import {PoolRoom} from './pool-room.mjs';
import {hasLan} from './card-session.mjs';
import {enterInvite,shareInvite} from './wifi-invite.mjs';
import {LocalPeer} from './peer.mjs';
import {t,safe,icon,openSheet,dialog} from './ui.mjs';

// The host is authoritative. Copyable invitations keep pairing independent of any server.
export function pairing(onJoin,onMessage,onLost,onCancel,incoming=null,onConnection,transport='wifi'){
 const nearby=transport==='nearby';
 const localRoom=Boolean(globalThis.LunariaPortable)&&new URL(location.href).searchParams.get('lan')==='1'&&location.protocol.startsWith('http');
 let relay=nearby||!!(globalThis.LunariaCards?.request || incoming);
 let peer=null,role='',step=incoming?'incoming':'pick',code='',error='',busy=false,attached=true,finished=false;
 const ctl={get role(){return role;},send(o){return peer?.send(o)??false;},close(){attached=false;dialog.removeEventListener('close',closed);peer?.close();}};
 const closed=()=>{if(!dialog.open&&attached&&!finished){ctl.close();onCancel?.();}};
 function handleLost(reason){if(!attached)return;if(finished)onLost();else{error=reason==='room-closed'?'wifiExpired':'netError';busy=false;step=incoming?'incoming':'pick';draw();}}
 async function setup(r){peer?.close();role=r;const Transport=relay?PoolRoom:localRoom?(await import('./lan-room.mjs')).LanPeer:LocalPeer;if(!attached)throw Error('closed');peer=new Transport({transport,onOpen:()=>{if(!attached||finished)return;finished=true;dialog.removeEventListener('close',closed);if(dialog.open)dialog.close();onJoin(ctl,role);},onData:o=>{if(attached&&finished)onMessage(o);},onClose:handleLost,onConnection});}
 function textArea(label,readonly=false){return '<label class="text-label" for="pair-text">'+safe(t(label))+'</label><textarea id="pair-text" dir="ltr" autocapitalize="off" autocomplete="off" spellcheck="false" '+(readonly?'readonly':'')+'></textarea>';}
 function draw(){
   if(!attached||finished)return;let html='<p>'+safe(nearby?networkHelp(transport):t(relay?'wifiLinkHelp':localRoom?'lanHelp':'linkHelp'))+'</p>';
   if(step==='incoming')html+='<button class="primary" data-pair="enter">'+safe(t('join'))+'</button>';
   if(step==='pick')html+='<div class="pair-actions"><button class="primary" data-pair="host">'+safe(hostLabel(transport,t('host')))+'</button><button class="secondary" data-pair="join">'+safe(joinLabel(transport))+'</button></div>';
   if(step==='nearby-wait')html+=nearbyLobby({transport,roomCode:peer.roomCode,me:'p0',host:'p0'});
   if(step==='join')html+=textArea('pasteInvite')+'<button class="primary" data-pair="make">'+safe(t(relay?'join':localRoom?'connect':'makeReply'))+'</button>';
   if(step==='offered'||step==='answered'){html+=textArea(step==='offered'?'invite':'reply',true)+'<div class="pair-actions"><button class="secondary" data-pair="copy">'+safe(t('copy'))+'</button>'+((navigator.share||globalThis.LunariaInvites&&relay)?'<button class="secondary" data-pair="share">'+safe(t('share'))+'</button>':'')+'</div>';
     if(step==='offered'&&!localRoom&&!relay)html+='<label class="text-label" for="pair-answer">'+safe(t('pasteReply'))+'</label><textarea id="pair-answer" dir="ltr" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea><button class="primary" data-pair="accept">'+safe(t('connect'))+'</button>';
   }
   html+='<p class="net-status" role="status">'+safe(error?(nearbyError(error)??t(error)):busy||step==='answered'||step==='pending'||(localRoom&&step==='offered')?t('connecting'):'')+'</p>';
   const panel=openSheet(nearby?'Nearby':t('linkTitle'),html);const input=panel.querySelector('#pair-text');if(input?.readOnly)input.value=code;if(localRoom&&!relay&&input){input.rows=1;input.inputMode='numeric';input.maxLength=6;input.classList.add('room-code');}
   panel.querySelectorAll('[data-pair]').forEach(b=>b.onclick=async()=>{
    const action=b.dataset.pair;if(action==='copy'||action==='share'){try{if(action==='share')await shareInvite(code);else{try{await navigator.clipboard.writeText(code);}catch{input.select();if(!document.execCommand('copy'))return;}b.textContent=t('copied');}}catch{}return;}
    if(busy)return;error='';const val=input?.value||'',response=panel.querySelector('#pair-answer')?.value||'';
    try{if(action==='host'&&!relay&&!localRoom&&location.protocol==='http:')relay=await hasLan();
      if(action==='make'&&relay&&val.trim().startsWith('LUNA1.O.'))relay=false;
      if(!relay&&!localRoom&&!window.RTCPeerConnection){error='secure';draw();return;}busy=true;b.disabled=true;panel.querySelector('.net-status').textContent=t('connecting');
      if(action==='enter'){await setup('guest');await peer.answer(incoming);step='pending';}
      if(action==='host'){await setup('host');code=await peer.offer();step=nearby?'nearby-wait':'offered';}
      if(action==='join'){if(nearby){await setup('guest');await peer.answer();step='pending';}else step='join';}
      if(action==='make'&&relay){
        if(!enterInvite(val))throw Error('invite');
        if(dialog.open)dialog.close();return;
      }
      if(action==='make'){await setup('guest');code=await peer.answer(val);step=localRoom?'pending':'answered';}
      if(action==='accept'){await peer.accept(response);step='pending';}
    }catch(reason){error=nearbyError(reason?.message)!==undefined?reason.message:reason?.message==='room-closed'?'wifiExpired':['no-candidates','gather-timeout','unavailable'].includes(reason?.code)&&!localRoom?'noRoute':'netError';if(action==='enter')step='incoming';if(action==='make')step='join';if(action==='host')step='pick';}
    busy=false;draw();
   });
 }
 draw();dialog.addEventListener('close',closed);
 if(!relay&&!localRoom&&location.protocol==='http:')hasLan().then(ok=>{if(attached&&step==='pick'&&!busy&&ok){relay=true;draw();}});
 return ctl;
}
