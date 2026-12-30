import {t,locale,icon,safe,openSheet,dialog,read,save,say} from './ui.mjs';
import {gameTitles} from './game-titles.mjs';
import {cardText} from './cards-i18n.mjs';
import {cahText} from './cah-i18n.mjs';
import {hasNearby,hasLan} from './room-transport.mjs';
import {nearbyText} from './nearby-i18n.mjs';
import {networkHelp,nearbyError,joinLabel} from './nearby-ui.mjs';
import {shareInvite,pasteInvite} from './wifi-invite.mjs';
import {activeTables} from './table-presence.mjs';
import {lounge,limits,enableLounge} from './lounge.mjs';
import {loungeText} from './lounge-text.mjs';

const c=k=>cardText(locale,k),l=k=>loungeText(locale,k);
const title=g=>t(gameTitles[g]);
const face=g=>g==='uno'?'<span class="mix-uno atlas-uno"><span class="atlas-face"></span></span>':
  '<img width="42" height="42" alt="" src="./art/covers/'+g+'.webp">';
const btn=(action,text,glyph='',style='',attr='')=>'<button type="button" class="lg-btn '+style+'" data-lg="'+action+'" '+attr+'>'+
  (glyph?icon(glyph,20):'')+'<span>'+safe(text)+'</span></button>';
const urlRoom=()=>location.hash.match(/^#lounge\/join\/([A-Za-z0-9_-]{16,96})$/)?.[1];
const active=()=>dialog.open&&dialog.querySelector('.lg-panel');
const failure=e=>nearbyError(e.message)??c(({'wrong-seat':'expired','room-closed':'expired','already-started':'started',
  'room-full':'full',minSeats:'minSeats'})[e.message]||'offline');
const count=s=>s.people.filter(p=>!p.left&&p.online).length;
const badges=s=>'<div class="lg-guests">'+s.people.filter(p=>!p.left).map((p,i)=>
  '<div class="lg-person" data-tone="'+(i%5)+'" '+(!p.online?'data-off':'')+'><span aria-hidden="true">'+
  safe(Array.from(p.name)[0]?.toLocaleUpperCase(locale)||'·')+'</span><bdi>'+safe(p.name)+'</bdi>'+
  (p.id===s.id?'<small>'+safe(c('me'))+'</small>':'')+(!p.online?'<small>'+safe(c('gone'))+'</small>':'')+'</div>').join('')+'</div>';
const prompt18=()=>'<p class="lg-warn"><b>18+</b> '+safe(cahText(locale,'adult'))+'</p>';
const poolKinds=['eight','nine','snooker'];
function versions(g,n){
  if(g==='pool')return poolKinds.map(k=>[k,t(k)]);
  if(g==='burraco')return [['classic',t('brClassic')],['international',t('brIntl')]];
  if(g==='backgammon')return [['white',t('chWhite')],['black',t('chBlack')]];
  if(g==='uno'&&n===4)return [['classic',t('brClassic')],['teams',t('giTeams')]];
  return [];
}

let route,transport='wifi',canHost=false,mode='',pick='',variant='',name='',busy=false,problem='',lastRound='',checked='',
  previous,connecting=false,handle;
const intro=(near=false)=>'<div class="lg-intro"><span>'+icon('people',28)+'</span><p>'+safe(near?nearbyText(locale,'lounge'):l('intro'))+'</p></div>';
const alertMessage=()=>problem?'<p role="alert">'+safe(problem)+'</p>':'';
function entrance(){
  const url=urlRoom(),near=transport==='nearby';
  let controls='';
  if(url)controls=btn('join',l('join'),'enter','lg-key');
  else if(near||canHost)controls=btn('create',l('host'),'plus','lg-key')+btn(near?'join':'paste',near?joinLabel(transport):l('join'),'enter');
  else controls='<p>'+safe(c('localHelp'))+'</p>'+btn('paste',l('join'),'enter','lg-key');
  return (alertMessage()||intro(!url&&near))+'<label class="lg-name">'+safe(c('name'))+'<input autocomplete="nickname" dir="auto" maxlength="24" value="'+safe(name)+'" placeholder="Luna" id="lg-name"></label>'+
    (!url&&hasNearby()?'<div class="lg-options">'+['wifi','nearby'].map(k=>btn('via',k==='wifi'?'Wi-Fi':'Nearby',k==='wifi'?'wifi':'center','',
      'data-value="'+k+'" aria-pressed="'+(k===transport)+'"')).join('')+'</div>':'')+
    (url?'':'<p class="lg-hint">'+safe(near?networkHelp(transport):t('wifiLinkHelp').replace(t('join'),l('join')))+'</p>')+controls;
}
function choices(s){
  const n=s.people.filter(p=>!p.left).length;
  return '<button class="lg-back" data-lg="back">'+icon('back',17)+safe(c('back'))+'</button><h3>'+safe(l('select'))+'</h3>'+
    '<div class="lg-catalog">'+Object.keys(limits).filter(g=>limits[g]>=n).map(g=>
      '<button data-lg="pick" data-value="'+g+'">'+face(g)+'<span>'+safe(title(g))+(g==='cah'?' · 18+':'')+'</span>'+icon('next',16)+'</button>').join('')+'</div>';
}
function confirmGame(s){
  const variants=versions(pick,s.people.filter(p=>!p.left).length);
  return '<div class="lg-feature">'+face(pick)+'<div><h3>'+safe(title(pick))+'</h3><span>'+safe(c('players'))+' · '+count(s)+'</span></div></div>'+
    (pick==='cah'?prompt18():pick==='giri'?'<p>'+safe(t('giJudgeHelp'))+'</p>':'')+
    (variants.length?'<div class="lg-options">'+variants.map(([v,k])=>btn('version',k,'','','data-value="'+v+'" aria-pressed="'+(variant===v)+'"')).join('')+'</div>':'')+
    (s.current?'<p>'+safe(l('ask'))+'</p>':'')+
    btn('play',s.current?l('switch'):c('start'),'play','lg-key')+btn('catalog',c('back'),'back');
}
function inside(s){
  if(s.waiting&&!s.host&&checked!==s.current.round)
    return prompt18()+btn('yes18',cahText(locale,'enter'),'check','lg-key')+btn('no18',c('cancel'));
  if(mode==='close'||mode==='finish'){
    const end=mode==='finish',label=l(end?'finish':s.host?'end':'quit');
    return '<h3>'+safe(label)+'?</h3>'+(end?'<p>'+safe(l('ask'))+'</p>':'')+badges(s)+btn('back',c('cancel'),'','lg-key')+btn(end?'stop':'leave',label,'close','lg-exit');
  }
  if(mode==='games'&&s.host)return choices(s);
  if(mode==='confirm'&&s.host)return confirmGame(s);
  const started=!!s.current;
  const waiting=s.waiting||s.away;
  const share=!!s.invite&&s.host&&!started;
  const offline=s.people.some(p=>!p.left&&!p.online);
  return '<div class="lg-status"><b><i></i>'+(s.transport==='nearby'?'Nearby':'Wi-Fi')+
    (s.code?' · <bdi>'+safe(s.code)+'</bdi>':'')+'</b><span>'+icon('people',18)+' '+count(s)+' / 8</span></div>'+
    (s.problem||offline?'<p role="status">'+safe(c('reconnect'))+'</p>':'')+
    badges(s)+(share?'<input id="lg-link" dir="ltr" aria-label="'+safe(c('address'))+'" readonly value="'+safe(s.invite)+'">'+
      '<div class="lg-options">'+btn('copy',c('invite'))+(globalThis.LunariaInvites?.share||navigator.share?btn('share',t('share'),'arrow'):'')+'</div>':'')+
    (started?'<div class="lg-feature">'+face(s.current.game)+'<h3>'+safe(title(s.current.game))+'</h3></div>':'')+
    (started&&!waiting?btn('resume',t('giResume'),'play','lg-key'):'')+
    (s.host?(!started&&count(s)<2?'<p class="lg-hint">'+safe(c('minSeats'))+'</p>':'')+
      btn('catalog',l(started?'switch':'select'),'shuffle',started?'':'lg-key',count(s)<2||offline||s.problem?'disabled':'')+
      (started?btn('finish',l('finish'),'hand'):''):'')+
    (s.waiting?'<p role="status">'+safe(c('wait'))+' · 18+</p>':!s.host&&(!started||waiting)?'<p>'+safe(l('idle'))+'</p>':'')+
    btn('close',l(s.host?'end':'quit'),'close','lg-exit');
}
function draw(open=false){
  if(!open&&!active())return;
  const s=lounge.snapshot();
  if(!active()){
    const content=openSheet(l('title'),'<section class="lg-panel"></section>');
    const box=content.querySelector('.lg-panel');
    box.onclick=click;box.oninput=e=>{if(e.target.id==='lg-name')name=e.target.value};
  }
  const panel=active();
  panel.innerHTML=(connecting?'<div class="lg-status"><b><i></i>'+safe(c('pending'))+'</b></div>':s?inside(s):entrance())+
    (s?alertMessage():'');
  if(problem&&!s)dialog.scrollTop=0;
  if(busy)for(const button of panel.querySelectorAll('button'))button.disabled=true;
}
export async function showLounge(){
  mode='';problem='';
  if(!lounge.snapshot()){
    transport=urlRoom()?'wifi':hasNearby()?'nearby':'wifi';
    name=read('lounge.name',read('cards.nickname',''));
    canHost=!!globalThis.LunariaCards?.request;
    if(!canHost&&!urlRoom()&&!hasNearby())canHost=await hasLan();
  }
  draw(true);
}
async function click(e){
  const b=e.target.closest('button[data-lg]');
  if(!b||busy||b.disabled)return;
  const {lg:k,value}=b.dataset,s=lounge.snapshot();
  problem='';
  if(k==='copy'){
    const field=document.querySelector('#lg-link');
    field.select();
    try{await navigator.clipboard.writeText(s.invite)}catch{if(!document.execCommand('copy'))return}
    b.querySelector('span').textContent=c('copied');return;
  }
  if(k==='share'){await shareInvite(s.invite).catch(()=>{});return}
  if(k==='paste'){pasteInvite();return}
  if(k==='resume'){dialog.close();route(s.current.game);return}
  busy=true;
  try{
    if(k==='via'){
      transport=value;
      if(value==='wifi')canHost=await hasLan();
    }else if(k==='join'||k==='create'){
      if(transport==='nearby'&&activeTables()?.list().some(p=>p.nearby))throw Error('nearby-busy');
      connecting=true;draw();
      await lounge.connect(k==='create',name,transport,urlRoom());
      save('lounge.name',name.trim());
    }else if(k==='catalog')mode='games';
    else if(k==='back')mode='';
    else if(k==='pick'){
      pick=value;variant=versions(pick,count(s))[0]?.[0]||'';mode='confirm';
    }else if(k==='version')variant=value;
    else if(k==='play'){
      if(pick==='cah')save('cah.age18','yes');
      await lounge.launch(pick,variant);
      mode='';
    }else if(k==='yes18'||k==='no18'){
      if(k==='yes18')save('cah.age18','yes');
      checked=s.current.round;
      await lounge.answer(k==='yes18');
    }else if(k==='close'||k==='finish')mode=k;
    else if(k==='stop'){mode='';await lounge.finish()}
    else if(k==='leave'){
      await lounge.leave();mode='';dialog.close();
      if(urlRoom())history.replaceState(null,'','#home');
    }
  }catch(err){
    problem=failure(err);if(k==='yes18'||k==='no18')checked='';
  }finally{
    connecting=false;busy=false;
    if(active()){
      draw();if(!['version','via'].includes(k))dialog.scrollTop=0;
    }
  }
}

function updateButton(){
  const s=lounge.snapshot(),button=document.querySelector('#lounge');
  if(!button)return;
  button.dataset.status=s?(s.problem||s.people.some(p=>!p.online&&!p.left)?'away':'live'):'idle';
  const label=l('title')+(s?' · '+count(s)+(s.current?' · '+title(s.current.game):''):'');
  button.title=label;button.setAttribute('aria-label',label);
  button.innerHTML=icon('people',22)+(s?'<span>'+count(s)+'</span><i></i>':'');
}
function changed(s){
  const prior=previous;previous=s;
  updateButton();activeTables()?.releaseOldRounds();
  if(s?.waiting&&!s.host&&checked!==s.current.round){
    if(read('cah.age18')==='yes'){
      checked=s.current.round;
      lounge.answer(true).catch(()=>{checked='';problem=c('offline');draw()});
    }else if(!active()&&!lastRound)showLounge();
  }
  const next=s&&!s.away&&!s.waiting?s.current:null;
  const old=lastRound;
  lastRound=next?.round||'';
  if(old!==lastRound){
    // Leave the transport callback first, so screen teardown cannot mutate
    // the table that is still processing its last network response.
    clearTimeout(handle);
    const expected=lastRound;
    handle=setTimeout(()=>{
      if(expected!==lastRound)return;
      const game=document.body.dataset.screen;
      if(next){
        if(game==='home'||game===prior?.current?.game||active()){
          if(dialog.open)dialog.close();
          route(next.game);
        }else say(l('title')+' · '+title(next.game));
      }else if(game===prior?.current?.game||game==='home'){
        if(game!=='home')route('home');
        if(s&&!busy&&(!s.waiting||!s.host))showLounge();
      }
    },0);
  }
  if(!s&&prior&&!busy){problem=c('offline');say(problem)}
  if(!busy)draw();
}
export function installLounge(go){
  enableLounge();route=go;
  globalThis.lunariaGroupBack=()=>{
    if(dialog.open){dialog.close();return true}
    if(!lounge.snapshot())return false;
    if(document.body.dataset.screen!=='home')route('home');
    else{mode='close';problem='';draw(true)}
    return true;
  };
  document.querySelector('#lounge').onclick=showLounge;
  lounge.watch(changed);
  window.addEventListener('hashchange',()=>{if(urlRoom()&&!lounge.snapshot())showLounge()});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&lounge.snapshot())lounge.refresh().catch(()=>{});
  });
  if(urlRoom())showLounge();
}
export function refreshLoungeButton(){updateButton()}
