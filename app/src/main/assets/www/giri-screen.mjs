import {gameEntry} from './arcade-covers.mjs';
import {openGuide} from './guide-shell.mjs';
import {chooseTransport,networkHelp,joinLabel,hostLabel,nearbyError,nearbyLobby} from './nearby-ui.mjs';
import {root,t,safe,locale,icon,read,save,openSheet,dialog,say} from './ui.mjs';
import {playGiri,stopGameSounds} from './game-audio.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {hasLan} from './card-session.mjs';
import {RefereeLink,randomKey} from './giri-link.mjs';
import {fitGiriCard} from './giri-fit.mjs';
import {currentRound} from './lounge.mjs';
import {categories,parseGiri,extendGiriBag,starter,validSettings,newMatch,turnInfo,forbiddenCount,startTurn,expire,mark,pause,resume,correct,totals,confirm,validMatch,verdicts} from './giri-core.mjs';

const themes={all:'giAll',vita:'giLife',mondo:'giWorld',spettacolo:'giCulture',idee:'giIdeas',gesti:'giActions',modi:'giIdioms',gusto:'giFood',digitale:'giTech',viaggi:'giTrip',persone:'giPeople',oggetti:'giItems',custom:'giCustom'};
const results={guess:'giGuess',pass:'giPass',fault:'giFault',neutral:'giNeutral'};
const glyph={guess:'check',pass:'arrow',fault:'close',neutral:'minus'};
const escape=(key,args)=>safe(t(key,args));
const tap=(id,text,style='',attrs='')=>'<button type="button" class="'+style+'" data-gi="'+id+'" '+attrs+'>'+text+'</button>';
const action=(id,key,svg,style='gi-primary')=>tap(id,(svg?icon(svg,19):'')+escape(key),style);
const disk=(key,alt)=>{try{return JSON.parse(read(key))??alt;}catch{return alt;}};
const saveJson=(key,val)=>save(key,JSON.stringify(val));
const teamIcon=i=>icon(i?'night':'day',20);
const pauseIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="2"/><rect x="14" y="4" width="5" height="16" rx="2"/></svg>';
const nameKey=i=>i?'giMoon':'giSun';
const roundText=info=>info.extra?t('giTie',{n:info.extra}):t('giRound',{n:info.round,total:info.total});
const gameKey='giri.match.v1',prefsKey='giri.options';
const loadDeck=async lang=>{
  const r=await (lang==='it'?fetch('./giri-it.json'):fetch('./giri-en.json'));
  if(!r.ok)throw Error('deck');return r.json();
};

function scoreBar(names,score,team,gain){
  return '<div class="gi-scores" aria-label="'+escape('giScore')+'">'+names.map((name,i)=>
    '<div class="gi-side side-'+i+(team===i?' current':'')+'">'+teamIcon(i)+'<b dir="auto">'+safe(name)+'</b>'+
    (gain?'<em>+'+gain[i]+'</em>':'')+'<strong>'+score[i]+'</strong></div>').join('')+'</div>';
}
function paper(card,theme,team,lang){
  return '<article class="gi-card side-'+team+'"><div class="gi-topic">'+icon('stars',16)+escape(themes[theme])+'</div>'+
    '<h2 lang="'+lang+'" dir="auto" class="'+(card[0].length>17?'phrase':card[0].length>11?'long':'')+'">'+safe(card[0])+'</h2>'+
    '<div class="gi-rule">'+escape('giAvoid')+'</div><ul class="gi-avoid" lang="'+lang+'" dir="ltr">'+
    card.slice(1).map(word=>'<li dir="auto">'+safe(word)+'</li>').join('')+'</ul></article>';
}
function iconButton(id,key,svg,style=''){
  return tap(id,svg,'gi-circle '+style,'aria-label="'+escape(key)+'" title="'+escape(key)+'"');
}
function help(){
  const score='<div class="guide-taboo"><strong>'+escape('giTurn',{team:t('giSun')})+'</strong>'+
    '<div><span>'+escape('giGuess')+'</span><b>'+escape('giSun')+' +1</b></div>'+
    '<div><span>'+escape('giPass')+' · '+escape('giFault')+'</span><b>'+escape('giMoon')+' +1</b></div></div>';
  openGuide('giri',null,'<div class="gi-help">'+['giRules1','giRules2','giRules3','giRules4','giRules5','giJudgeHelp'].map((key,i)=>
    (i===2?score:i===4?'<h3>'+escape('giEclipse')+'</h3>':i===5?'<h3>'+escape('giJudge')+'</h3>':'')+'<p>'+escape(key)+'</p>').join('')+'</div>');
}

let mountedGroup=null;
export function giriScreen(){
  const group=currentRound('giri');
  // Language changes redraw the existing table without detaching the referee.
  if(group&&mountedGroup?.round===group.round){
    mountedGroup.draw();
    return mountedGroup.detach;
  }
  mountedGroup?.dispose();
  const path=location.hash.slice(1).split('/');
  let invite=group?(group.host?null:group.round):path[1]==='join'?path[2]:null;
  let cfg=disk(prefsKey,null),g=null,deck=[],live=true,loading=false,link=null,remote=null,connection='',session=randomKey();
  let interval=0,lastSecond=-1,lastTap=-Infinity,stale=0;
  if(!validSettings(cfg))cfg=starter(locale);
  const names=()=>cfg.names.map((n,i)=>n.trim()||t(nameKey(i)));
  // A group round must not load a private game or replace its save.
  const remember=()=>{if(!group)saveJson(gameKey,g);};
  const online=()=>connection==='online';
  const channel=()=>link?.closed?null:link;
  const title=()=>'<div class="gi-title"><h1>'+escape('giri')+'</h1>'+
    iconButton('rules','rules',icon('info'))+
    (g&&g.phase!=='end'?action('exit','giLeave','close','gi-exit'):'')+'</div>';
  const netButton=()=>tap('wifi',icon('wifi',18)+escape(online()?'giLinked':'giJudge'),'gi-link'+(online()?' linked':''));
  function pick(key,items){
    return '<div class="gi-choices">'+items.map(([id,text])=>tap('set',text,'','data-key="'+key+'" data-val="'+id+'" aria-pressed="'+(cfg[key]===id)+'"')).join('')+'</div>';
  }
  function teamEntry(i){
    const step=(d,label)=>tap('size',icon(label,18),'','data-i="'+i+'" data-step="'+d+'" aria-label="'+safe(t('giPlayers')+' · '+names()[i]+' '+(d>0?'+':'−'))+'"'+
      ((d<0?cfg.sizes[i]===2:cfg.sizes[i]===12)?' disabled':''));
    return '<section class="gi-team side-'+i+'"><label>'+teamIcon(i)+'<input data-name="'+i+'" dir="auto" maxlength="18" autocomplete="off" placeholder="'+escape(nameKey(i))+'" value="'+safe(cfg.names[i])+'" aria-label="'+escape(nameKey(i))+'"></label><div>'+
      step(-1,'minus')+'<strong>'+cfg.sizes[i]+'</strong>'+step(1,'plus')+'</div></section>';
  }
  function customText(){return read('giri.custom.'+cfg.deck,'')}
  function customCount(){return parseGiri(customText()).cards.length}
  function total(topic){
    if(topic==='custom')return customCount();
    const old=cfg.deck==='it'?100:80;
    return topic==='all'?4*old+700:categories.indexOf(topic)<4?old:100;
  }
  function editor(){
    const example=cfg.deck==='it'?'Mattina, sveglia, sole, colazione, alba, presto\nBrunch, pranzo, domenica, uova, tardi, amici':
      'Morning, wake, sun, breakfast, dawn, early\nBrunch, lunch, Sunday, eggs, late, friends';
    const panel=openSheet(t('giCustom')+' · '+cfg.deck.toUpperCase(),'<div class="gi-editor"><p>'+escape('giFormat')+'</p>'+
      '<textarea dir="auto" rows="8" aria-label="'+escape('giCustom')+'" placeholder="'+safe(example)+'">'+safe(customText())+'</textarea>'+
      '<div><label class="gi-text-file">'+icon('download',16)+' .txt<input type="file" accept=".txt,text/plain"></label><output role="status"></output></div>'+
      '<button class="primary" data-store>'+escape('giSave')+'</button></div>');
    const input=panel.querySelector('textarea'),store=panel.querySelector('[data-store]'),file=panel.querySelector('[type=file]'),out=panel.querySelector('output');
    function preview(){
      const {cards,errors}=parseGiri(input.value);
      out.textContent=errors.length?t('giFix')+' '+errors.slice(0,6).join(', '):cards.length===1?t('giMin'):String(cards.length);
      store.disabled=!!errors.length||cards.length===1||(!cards.length&&!customText());
    }
    preview();input.oninput=preview;
    file.onchange=async()=>{
      const f=file.files?.[0];if(!f)return;
      try{
        if(f.size>400000)throw Error();
        const text=await f.text();
        if(!input.isConnected)return;
        input.value=(input.value.trim()?input.value.trim()+'\n':'')+text;
        preview();
      }catch{out.textContent=t('loadError')}
      file.value='';
    };
    store.onclick=()=>{
      const {cards,errors}=parseGiri(input.value);
      if(errors.length||cards.length===1)return;
      const text=cards.map(row=>row.join(', ')).join('\n'),changed=text!==customText();
      save('giri.custom.'+cfg.deck,text);
      if(customText()!==text){out.textContent=t('loadError');return}
      if(changed)saveJson('giri.bag.'+cfg.deck+'.custom',null);
      cfg.theme=cards.length?'custom':'all';storeOptions();dialog.close();draw();
    };
  }
  function setup(){
    if(cfg.theme==='custom'&&customCount()<2)cfg.theme='all';
    return gameEntry('giri','<div class="gi-group"><div class="gi-label">'+escape('giMode')+'</div>'+
      pick('mode',[['classic',escape('giStandard')],['eclipse',icon('night',15)+escape('giEclipse')]])+
      '<p class="gi-note">'+escape(cfg.mode==='classic'?'giClassicInfo':'giEclipseInfo')+'</p></div>'+
      '<div class="gi-group"><div class="gi-label">'+escape('giPlayers')+'<span>'+escape('giTurns')+' · '+Math.max(...cfg.sizes)+'</span></div>'+
      '<div class="gi-pair">'+teamEntry(0)+teamEntry(1)+'</div></div>'+
      '<div class="gi-group"><div class="gi-label">'+escape('giTime')+'</div>'+pick('seconds',[45,60,90].map(n=>[n,n+' s']))+'</div>'+
      '<div class="gi-pair gi-lang"><label>'+escape('giPick')+'<select data-change="theme">'+
      ['all',...categories,...(customCount()>=2?['custom']:[])].map(id=>'<option value="'+id+'" '+(cfg.theme===id?'selected':'')+'>'+escape(themes[id])+' · '+total(id)+'</option>').join('')+
      '</select></label><label>'+escape('giDeck')+'<select data-change="deck">'+['it','en'].map(code=>'<option value="'+code+'" lang="'+code+'" '+(cfg.deck===code?'selected':'')+'>'+(code==='it'?'Italiano':'English')+'</option>').join('')+'</select></label></div>'+
      action('start','giStart','play')+'<div class="gi-pair gi-tools">'+netButton()+action('custom','giCustom','plus','gi-link')+'</div>','data-gi="rules"',{classes:'gi-settings'});
  }
  function ready(paused){
    const i=turnInfo(g),team=i.team,name=names()[team];
    return title()+scoreBar(names(),totals(g).score,team)+'<section class="gi-panel gi-handoff side-'+team+'">'+
      '<div class="gi-medal">'+icon(team?'night':'day',55)+'</div><div class="gi-eyebrow">'+safe(roundText(i))+' · '+(paused?Math.ceil(g.remaining/1000):cfg.seconds)+' s</div>'+
      '<h2>'+escape(paused?'giPause':'giReady',{team:name})+'</h2>'+
      '<strong>'+safe(paused?t('giTurn',{team:name}):i.extra?t('giChoose'):t('giSpeaker',{n:i.speaker}))+'</strong>'+
      '<p>'+escape('giRef')+'</p>'+
      action(paused?'resume':'go',paused?'giResume':'giGo','play')+'</section>'+netButton();
  }
  function clockRow(sec,max,label,guest){
    return '<div class="gi-clock"><div class="gi-dial" role="timer" dir="ltr" style="--pct:'+(100*sec/max)+'%">'+sec+'</div>'+
      '<div class="gi-turn">'+safe(label)+'</div>'+(guest?icon('wifi',21):iconButton('pause','giPause',pauseIcon))+'</div>';
  }
  function timeLeft(){return Math.max(0,Math.ceil((g.deadline-Date.now())/1000));}
  function snapshot(){
    if(!g)return {phase:'setup'};
    const team=turnInfo(g).team;
    const v={phase:g.phase,team,names:names(),score:totals(g).score};
    if(g.phase==='play'){
      const {category,words}=deck[g.last];
      Object.assign(v,{card:words.slice(0,forbiddenCount(g)+1),category,lang:cfg.deck,
        seconds:timeLeft(),max:cfg.seconds,token:session+'.'+g.serial});
    }
    return v;
  }
  function play(v,guest=false){
    const note=guest?t('giJudge'):roundText(turnInfo(g))+(cfg.mode==='eclipse'?' · '+t('giBonus')+' +'+totals(g).bonus:'');
    const actions=guest?action('fault','giFault','close','gi-fault'):['fault','pass','guess'].map(kind=>
      tap(kind,icon(glyph[kind],23)+'<span>'+escape(results[kind])+'</span>','gi-'+kind,'data-serial="'+g.serial+'"')).join('');
    return '<section class="gi-play'+(guest?' gi-remote':'')+'"><div class="gi-head">'+scoreBar(v.names,v.score,v.team)+clockRow(v.seconds,v.max,note,guest)+'</div>'+
      paper(v.card,v.category,v.team,v.lang)+'<div class="gi-actions">'+actions+(guest?action('quit','giLeave','close','gi-exit'):'')+'</div></section>';
  }
  function review(){
    const i=turnInfo(g),{score,gain,bonus}=totals(g);
    return title()+scoreBar(names(),score,i.team,gain)+'<section class="gi-panel gi-review"><div class="gi-eyebrow">'+safe(roundText(i))+' · '+safe(names()[i.team])+'</div><h2>'+escape('giEnd')+'</h2>'+
      '<p>'+escape('giEdit')+'</p><div class="gi-log" aria-label="'+escape('giReview')+'">'+g.log.map(({id,result},index)=>
      '<div><b dir="auto">'+safe(deck[id].words[0])+'</b>'+tap('edit',icon(glyph[result],17)+escape(results[result]),'gi-chip '+result,'data-index="'+index+'"')+'</div>').join('')+'</div>'+
      (bonus?'<b>'+escape('giBonus')+' +'+bonus+'</b>':'')+action('confirm','giNext','check')+'</section>';
  }
  function end(){
    const winner=Number(g.score[1]>g.score[0]);
    return title()+'<section class="gi-panel gi-handoff side-'+winner+'"><div class="gi-medal">'+icon('stars',54)+'</div>'+
      '<h2>'+escape('giWin',{team:names()[winner]})+'</h2>'+scoreBar(names(),g.score,winner)+
      action('again','giAgain','restart')+action('setup','giSetup','settings','gi-link')+'</section>';
  }
  function visitor(){
    if(online()&&remote?.card&&!document.hidden)return play(remote,true);
    const msg=connection==='wifiExpired'?'wifiExpired':connection==='wifiRetry'?'wifiRetry':remote?.phase==='pause'?'giPause':
      remote?.phase==='review'?'giEnd':remote?.phase==='end'?'giScore':channel()?'waiting':'giJudgeHelp';
    return title()+'<section class="gi-panel gi-handoff"><div class="gi-art"></div><h2>'+escape('giJudge')+'</h2>'+
      (remote?.score?scoreBar(remote.names,remote.score,remote.team):'')+'<p>'+escape(msg)+'</p>'+
      (!group&&!channel()&&connection!=='wifiExpired'?action('join','join','wifi'):'')+action('quit','giLeave','close','gi-exit')+'</section>';
  }

  function dial(n,max){
    const d=root.querySelector('.gi-dial');
    if(!d)return;
    d.textContent=String(n);
    d.style.setProperty('--pct',(100*n/max)+'%');
    d.classList.toggle('low',n<=5);
  }
  function fitWords(){fitGiriCard(root.querySelector('.gi-card'));}
  window.addEventListener('resize',fitWords);
  document.fonts?.addEventListener('loadingdone',fitWords);
  function draw(scroll=false){
    if(!live)return;
    if(g?.phase==='play' && expire(g,Date.now())){remember();playGiri('end');}
    let body;
    if(loading)body='<p class="loading">'+escape('loading')+'</p>';
    else if(invite)body=visitor();
    else if(!g)body=setup();
    else if(g.phase==='play')body=play(snapshot());
    else if(g.phase==='review')body=review();
    else if(g.phase==='end')body=end();
    else body=ready(g.phase==='pause');
    root.innerHTML='<div class="gi-room">'+body+'</div>';
    if(scroll)window.scrollTo(0,0);
    if(g?.phase==='play'||invite)fitWords();
    if(g?.phase==='play')dial(timeLeft(),cfg.seconds);
    if(invite&&remote?.card){
      dial(remote.seconds,remote.max);
      const btn=root.querySelector('[data-gi=fault]');if(btn)btn.disabled=!!link?.pending;
    }
  }
  function tick(){
    if(g?.phase!=='play')return;
    if(expire(g,Date.now())){
      remember();draw(true);playGiri('end');return;
    }
    const sec=timeLeft();
    if(sec!==lastSecond && sec<=3 && sec>0)playGiri('tick');
    lastSecond=sec;
    const d=root.querySelector('.gi-dial');
    if(d){
      if(d.textContent!==String(sec))dial(sec,cfg.seconds);
      d.style.setProperty('--pct',Math.max(0,(g.deadline-Date.now())/(cfg.seconds*10))+'%');
    }
  }
  function verdict(kind,serial){
    if(g?.phase!=='play')return;
    const now=Date.now();
    if(!mark(g,kind,now,serial)){
      if(g.phase==='review'){remember();draw(true);playGiri('end');}
      return;
    }
    lastTap=performance.now();
    const bonus=kind==='guess' && cfg.mode==='eclipse' && totals(g).streak%3===0;
    playGiri(bonus?'bonus':kind);
    remember();draw();
    const side=turnInfo(g).team;
    const point=root.querySelector('.side-'+(kind==='guess'?side:1-side)+' strong');
    if(point){point.classList.add('gi-award');point.dataset.award=bonus?'+2':'+1';}
    root.querySelector('.gi-card')?.classList.add('gi-fresh');
  }
  function storeOptions(){saveJson(prefsKey,cfg);}
  async function prepare(fromDisk){
    const prior=fromDisk?disk(gameKey,null):null;
    if(prior && validSettings(prior.settings))cfg=prior.settings;
    else if(fromDisk){draw();return;}
    loading=true;draw();
    try{
      const data=cfg.theme==='custom'?{custom:parseGiri(customText()).cards}:await loadDeck(cfg.deck);
      if(!live)return;
      deck=(cfg.theme==='all'?categories:[cfg.theme]).flatMap(category=>data[category].map(words=>({words,category})));
      if(prior)extendGiriBag(prior,deck.length);
      if(prior && validMatch(prior,deck.length)){
        g=prior;
        if(g.phase==='play')pause(g,Date.now());
      }else{
        const key='giri.bag.'+cfg.deck+'.'+cfg.theme,old=disk(key,null);
        g=newMatch(cfg,deck.length);
        if(old&&old.size!==g.size){
          const updated={...g,...old};
          if(extendGiriBag(updated,g.size))Object.assign(old,{size:g.size,bag:updated.bag});
        }
        if(old && old.size===g.size && validMatch({...g,bag:old.bag,last:old.last},deck.length)){
          g.bag=old.bag;g.last=old.last;
        }
      }
      remember();
    }catch{g=null;say(t('loadError'));openSheet(t('giri'),'<p>'+escape('loadError')+'</p>');}
    finally{loading=false;draw(true);}
  }
  function saveBag(){
    if(!g)return;
    saveJson('giri.bag.'+cfg.deck+'.'+cfg.theme,{size:g.size,last:g.last,bag:g.bag});
  }
  function changeResult(i){
    const panel=openSheet(deck[g.log[i].id].words[0],'<div class="gi-edit">'+verdicts.map(k=>
      tap('change',icon(glyph[k],18)+escape(results[k]),'gi-chip '+k,'data-change="'+k+'" aria-pressed="'+(k===g.log[i].result)+'"')).join('')+'</div>');
    panel.querySelectorAll('[data-change]').forEach(btn=>btn.onclick=()=>{
      const y=root.querySelector('.gi-log').scrollTop;
      correct(g,i,btn.dataset.change);dialog.close();remember();draw();
      root.querySelector('.gi-log').scrollTop=y;
    });
  }
  function reset(){
    saveBag();g=null;session=randomKey();remember();draw(true);
  }
  function quit(){
    const panel=openSheet(t('giQuit'),'<p>'+escape('giLost')+'</p><div class="pair-actions">'+
      action('no','cancel','','secondary')+action('yes','giLeave','close','gi-exit')+'</div>');
    panel.querySelector('[data-gi=no]').onclick=()=>dialog.close();
    panel.querySelector('[data-gi=yes]').onclick=()=>{
      dialog.close();
      if(group){location.hash='#home';return;}
      disconnect();reset();
    };
  }

  function disconnect(){
    clearTimeout(stale);link?.close();link=null;connection='';remote=null;
  }
  function updateConnection(key){
    connection=key;
    if(!live)return;
    if(invite){draw();return;}
    const label=online()?'giLinked':connection==='wifiRetry'?'wifiRetry':'giJudge';
    const b=root.querySelector('[data-gi=wifi]');
    if(b){b.innerHTML=icon('wifi',18)+escape(label);b.classList.toggle('linked',online());}
    const status=dialog.querySelector('[data-judge-status]');
    if(status)status.textContent=t(key==='wifiExpired'?key:online()?'giLinked':key==='wifiRetry'?key:'waiting');
  }
  async function connect(transport='wifi'){
    if(channel())return;
    const next=new RefereeLink({
      status:updateConnection,snapshot,
      fault:token=>{if(g && token===session+'.'+g.serial)verdict('fault',g.serial);},
      view:v=>{
        clearTimeout(stale);
        // If the host is suspended, a relay may keep returning the same
        // snapshot. Conceal the old card until the countdown moves again.
        if(v.card)stale=setTimeout(()=>{
          if(!live||link!==next||!remote?.card)return;
          remote=null;connection='wifiRetry';draw();
        },2700);
        connection='online';
        const same=remote?.token && remote.token===v.token && remote.ack===v.ack;
        remote=v;
        if(same&&root.querySelector('.gi-card'))dial(v.seconds,v.max);else draw(true);
      }
    });
    link=next;
    try{await next.open(invite,transport);}
    catch(err){
      if(link!==next||!live)return;
      disconnect();
      if(transport==='nearby')invite=null;
      draw();
      if(nearbyError(err.message)!==undefined){
        if(err.message==='nearby-cancelled')dialog.close();
        else openSheet(t('giJudge'),'<p>'+safe(nearbyError(err.message))+'</p>');
        return;
      }
      openSheet(t('giJudge'),'<p>'+escape(['room-closed','already-started','wrong-seat'].includes(err.message)?'wifiExpired':err.message==='room-full'?'duFull':'nvWifiOff')+'</p>');return;
    }
    if(!live||link!==next)return;
    if(invite)draw(true);else if(!group&&dialog.open)networkSheet(true);
  }
  function networkSheet(available,transport=channel()?.transport||'wifi'){
    const url=channel()?.invite;
    const content=(url?'':'<p>'+escape('giJudgeHelp')+'</p>')+'<p>'+safe(networkHelp(transport))+'</p>'+
      (transport==='nearby'?(channel()?nearbyLobby({transport,roomCode:link.roomCode,me:'p0',host:'p0'})+
        '<p role="status" data-judge-status>'+escape(online()?'giLinked':'waiting')+'</p>'+
        action('unlink','giDisconnect','close','gi-exit'):
        '<div class="pair-actions gi-connect">'+tap('host',safe(hostLabel(transport)),'primary')+
        tap('search',safe(joinLabel(transport)),'secondary')+'</div>'):
      (url?'<input class="gi-invite" data-inv dir="ltr" readonly aria-label="'+escape('invite')+'" value="'+safe(url)+'">'+
      '<p role="status" data-judge-status>'+escape(online()?'giLinked':'waiting')+'</p><div class="pair-actions">'+
      action('copy','copy','','secondary')+((navigator.share||globalThis.LunariaInvites)?action('share','share','wifi','primary'):'')+
      action('unlink','giDisconnect','close','gi-exit')+'</div>':
      '<div class="pair-actions gi-connect">'+(available?action('host','host','wifi','primary'):'')+action('paste','join','people','secondary')+'</div>'));
    const box=openSheet(t('giJudge'),content);
    for(const btn of box.querySelectorAll('[data-gi]'))btn.onclick=async()=>{
      switch(btn.dataset.gi){
        case 'paste':pasteInvite();break;
        case 'host':btn.disabled=true;await connect(transport);break;
        case 'search':dialog.close();invite='nearby';await connect(transport);break;
        case 'unlink':disconnect();dialog.close();draw();break;
        case 'share':await shareInvite(url).catch(()=>{});break;
        case 'copy':{
          try{await navigator.clipboard.writeText(url);btn.textContent=t('copied');}
          catch{const input=box.querySelector('[data-inv]');input.select();if(document.execCommand('copy'))btn.textContent=t('copied');}
        }
      }
    };
  }
  async function click(e){
    const btn=e.target.closest('button[data-gi]');
    if(!btn||btn.disabled||loading)return;
    const {gi:k,key,val,i,step,serial,index}=btn.dataset;
    if(k==='rules'){help();return;}
    if(k==='wifi'){
      if(group){
        openSheet(t('giJudge'),'<p>'+escape('giJudgeHelp')+'</p><p role="status" data-judge-status>'+
          escape(online()?'giLinked':connection||'waiting')+'</p>');
        return;
      }
      const transport=channel()?.transport||await chooseTransport();
      if(!transport)return;
      const available=transport==='nearby'||await hasLan();
      if(live)networkSheet(available,transport);
      return;
    }
    if(invite){
      if(k==='join'){btn.disabled=true;await connect(invite==='nearby'?'nearby':'wifi');}
      if(k==='fault'&&channel()?.whistle(remote.token)){btn.disabled=true;playGiri('fault');}
      if(k==='quit'){if(!group)disconnect();location.hash='#home';}
      return;
    }
    if(k==='custom'){editor();return;}
    if(k==='set'){cfg[key]=key==='seconds'?+val:val;storeOptions();draw();return;}
    if(k==='size'){cfg.sizes[+i]+=+step;storeOptions();draw();return;}
    if(k==='start'){storeOptions();await prepare(false);return;}
    if(!g)return;
    if(k==='exit'){quit();return;}
    if(k==='edit'){changeResult(+index);return;}
    if(k==='setup'){if(!group)disconnect();reset();return;}
    if(verdicts.includes(k)){
      if(performance.now()-lastTap>=275)verdict(k,+serial);
      return;
    }
    if(k==='go'||k==='resume'){
      if(k==='go')startTurn(g,Date.now());else resume(g,Date.now());
      lastSecond=-1;playGiri('start');
    }else if(k==='pause')pause(g,Date.now());
    else if(k==='confirm'){
      confirm(g);saveBag();
      if(g.phase==='end')playGiri('win');
    }else if(k==='again'){g=newMatch(cfg,deck.length,g);session=randomKey();}
    remember();draw(true);
  }
  function input(e){
    const {name,change}=e.target.dataset;
    if(name!==undefined){cfg.names[+name]=e.target.value;storeOptions();}
    if(change){cfg[change]=e.target.value;if(change==='deck'){if(cfg.theme==='custom'&&customCount()<2)cfg.theme='all';draw()}storeOptions();}
  }
  function hide(){
    if(invite){draw();return;}
    if(document.hidden&&g?.phase==='play'){pause(g,Date.now());remember();draw(true);channel()?.refresh();}
  }
  root.addEventListener('click',click);root.addEventListener('input',input);
  document.addEventListener('visibilitychange',hide);
  if(group){
    mountedGroup={round:group.round,draw,detach,dispose};
    connect('group');draw();
    if(group.host)interval=setInterval(tick,80);
  }else if(invite)draw();else {prepare(true);interval=setInterval(tick,80);}
  function detach(){
    if(group&&location.hash.split('/')[0]==='#giri'&&currentRound('giri')?.round===group.round)return;
    dispose();
  }
  function dispose(){
    if(!live)return;
    if(group)mountedGroup=null;
    live=false;clearInterval(interval);disconnect();stopGameSounds('giri');
    if(g){if(g.phase==='play')pause(g,Date.now());saveBag();remember();}
    root.removeEventListener('click',click);root.removeEventListener('input',input);
    window.removeEventListener('resize',fitWords);
    document.fonts?.removeEventListener('loadingdone',fitWords);
    document.removeEventListener('visibilitychange',hide);
  }
  return detach;
}
