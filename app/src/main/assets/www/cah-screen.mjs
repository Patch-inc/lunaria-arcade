import {openGuide} from './guide-shell.mjs';
import {root,t,safe,locale,icon,openSheet,dialog,read,save,say} from './ui.mjs';
import {cardText} from './cards-i18n.mjs';
import {playCard,prepareCardAudio} from './card-audio.mjs';
import {stopGameSounds} from './game-audio.mjs';
import {nearbyLobby,nearbyError,tableNetwork} from './nearby-ui.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {cahText} from './cah-i18n.mjs';
import {cahDefaults,cahFlags,cahRules} from './cah-core.mjs';
import {cahWord,cahPrompt,cahLine,cahPacks,cahSelection,parseCahFile,maxDeckFile} from './cah-format.mjs';
import {openCah,localCah} from './cah-session.mjs';

const c=(key,p)=>cardText(locale,key,p),l=key=>cahText(locale,key);
const readObj=(key,fallback)=>{try{return JSON.parse(read(key))??fallback}catch{return fallback}};
const act=(id,label,style='',attrs='')=>'<button type="button" class="hu-button '+style+'" data-hu="'+id+'" '+attrs+'>'+label+'</button>';
const ico=(id,key,title)=>act(id,icon(key,21),'hu-icon','aria-label="'+safe(title)+'" title="'+safe(title)+'"');
const next=()=>icon('next',18);
const field=(label,inside)=>'<div class="hu-field"><span>'+label+'</span>'+inside+'</div>';
const badge=(label,kind='')=>'<span class="hu-tag '+kind+'">'+label+'</span>';
const count=(n,w)=>'<span class="hu-count" dir="ltr"><i></i>'+n+' <i></i>'+w+'</span>';
const line=(key,caption,art='')=>act(key,(art?icon(art,22):'')+'<span>'+caption+'</span>'+next(),'hu-row');
const disabled=value=>value?'disabled':'';
const pressed=value=>'aria-pressed="'+!!value+'"';
const label=(n)=>t('player',{n:n+1});
const box=(title,body)=>openSheet(title,'<div class="hu-sheet">'+body+'</div>');
const cardsText=(b,answers,lang)=>cahLine(b.black,answers,lang).map(part=>part.pick?
  '<mark data-n="'+part.pick+'">'+safe(part.text)+'</mark>':safe(part.text)).join('');
const abbr=lang=>lang==='it'?'Italiano':'English';
const ruleIcon=()=>ico('guide','info',t('rules'));
function guide(){
  openGuide('cah',null,'<div class="hu-guide">'+l('guide').map(([title,desc])=>'<section><h3>'+safe(title)+'</h3><p>'+safe(desc)+'</p></section>').join('')+
    '<p class="hu-credit">Cards Against Humanity LLC · v1.5<br>Creative Commons BY-NC-SA 2.0<br>'+safe(l('extraInfo'))+' · Lunaria Arcade</p></div>');
}
function editPersonal(custom,updated){
  const area=kind=>'<section><label for="hu-'+kind+'">'+l(kind)+'</label><textarea rows="4" dir="auto" id="hu-'+kind+'" spellcheck="false" placeholder="'+safe(kind==='black'?(locale==='it'?'Il mio segreto è _.':'My secret is _.'):(locale==='it'?'Una giraffa.':'A giraffe.'))+'">'+
    safe(custom[kind].join('\n'))+'</textarea><div class="hu-file"><label>'+icon('download',17)+l('choose')+'<input type="file" accept=".txt,text/plain" data-file="'+kind+'"></label><output id="hu-preview-'+kind+'"></output></div></section>';
  const sheet=box(l('custom'),'<div class="hu-editor"><p>'+l('paste')+'</p>'+area('black')+area('white')+
    '<small>'+l('limit')+'</small><p data-error role="status"></p><div class="hu-actions">'+act('empty',l('erase'),'hu-danger')+act('store',l('save'),'hu-primary')+'</div></div>');
  const store=sheet.querySelector('[data-hu=store]'),err=sheet.querySelector('[data-error]');
  const fields=['black','white'],data={};
  function preview(){
    const problems=[];
    for(const kind of fields){
      const {cards,errors,duplicates}=parseCahFile(sheet.querySelector('#hu-'+kind).value,kind);
      data[kind]=cards;
      sheet.querySelector('#hu-preview-'+kind).textContent=String(cards.length)+(duplicates?' · '+l('duplicates')+' '+duplicates:'');
      if(errors.length)problems.push(l(kind)+' · '+l('invalid')+' '+errors.slice(0,6).join(', '));
    }
    err.textContent=problems.join(' / ');store.disabled=!!problems.length;
  }
  sheet.querySelectorAll('textarea').forEach(el=>el.oninput=preview);
  sheet.querySelectorAll('[data-file]').forEach(el=>el.onchange=async()=>{
    const file=el.files?.[0];if(!file)return;
    const dest=sheet.querySelector('#hu-'+el.dataset.file);
    try{
      if(file.size>maxDeckFile)throw Error();
      const text=await file.text();
      if(!dest.isConnected)return;
      dest.value=(dest.value.trim()?dest.value.trim()+'\n':'')+text;
      preview();
    }catch{err.textContent=l('tooBig')}
    el.value='';
  });
  sheet.querySelector('[data-hu=empty]').onclick=()=>{sheet.querySelectorAll('textarea').forEach(el=>el.value='');preview()};
  store.onclick=()=>{
    preview();if(store.disabled)return;
    const result=JSON.stringify(data);save('cah.custom',result);
    if(read('cah.custom')!==result){err.textContent=l('saveFail');return}
    say(l('saved'));updated(data);
  };
  preview();
}
function loadCustom(){
  const raw=readObj('cah.custom',{});
  const result={};
  for(const kind of ['black','white'])result[kind]=Array.isArray(raw?.[kind])?parseCahFile(raw[kind].join('\n'),kind).cards:[];
  return result;
}

import {currentRound} from './lounge.mjs';
export function cahScreen(){
  const parts=location.hash.slice(1).split('/'),room=parts[1]==='join'?parts[2]:null;
  const net=tableNetwork(c),session=openCah(room,update);
  let custom=loadCustom(),view=session.view(),err='',active=true,busy=false;
  const remembered=readObj('cah.config',{});
  let lang=read('cah.lang',locale==='it'?'it':'en')==='it'?'it':'en';
  let opts={...cahDefaults,...remembered,first:0};
  if(!Array.isArray(opts.packs)||!opts.packs.length)opts.packs=['base'];
  let local=localCah(),step=room?'join':'',humans=3,bots=0;
  const names=Array.from({length:8},(_,i)=>i===0?read('cah.name',''):''),fallback=i=>names[i]?.trim()||label(i);
  let revealed='',chosen=[],action='play',bet=false,uiStamp='',lastPhase='',lastRound='';
  function meName(id){return id==='rand'?'Rando Cardrissian':view?.seats.find(p=>p.id===id)?.name||'…'}
  const name=id=>'<bdi>'+safe(meName(id))+'</bdi>';
  const handoff=()=>view?.mode==='local'&&view.seats.filter(p=>!p.bot).length>1;
  const stamp=()=>view?.me+'|'+view?.board?.stamp;
  function reset(){chosen=[];bet=false;action='play';revealed=''}
  function update(v,problem=''){
    if(!active)return;
    const prev=view;
    view=v;err=problem;
    if(v?.board){
      if(!prev?.board)lang=read('cah.lang',v.lang||lang)==='it'?'it':'en';
      const b=v.board,key=b.match+'.'+b.round;
      if(stamp()!==uiStamp){
        uiStamp=stamp();reset();
        if(b.phase==='play'&&prev?.me===v.me&&prev.board?.turn===v.me&&prev.board.round===b.round)revealed=stamp();
        if(lastRound!==key)playCard('shuffle','cah');else if(b.phase!==lastPhase)playCard('deal','cah');
        lastPhase=b.phase;lastRound=key;window.scrollTo(0,0);
      }
    }else if(!v&&prev){step=room?'join':'';local=localCah();uiStamp='';reset()}
    paint();
  }
  function errorText(){
    if(!err)return '';
    const msg=nearbyError(err)??({'deck-empty':l('empty'),'seats':l('need'),'room-full':c('full'),'already-started':c('started'),'wrong-seat':t('wifiExpired'),'room-closed':t('wifiExpired')})[err]??(view?c('reconnect'):c('offline'));
    return msg?'<div role="alert" class="hu-error">'+safe(msg)+'</div>':'';
  }
  function top(title){
    return '<div class="hu-top">'+(view?ico('leave','close',c(view.mode==='host'?'close':'leave')):step&&!room?ico('back','back',c('back')):'')+
      '<h1>'+title+'</h1>'+(view?.board?act('toggle-lang',lang.toUpperCase(),'hu-mini','aria-label="'+safe(t('giDeck'))+'"'):'')+ruleIcon()+'</div>';
  }
  const segmented=(key,selected,items)=>'<div class="hu-seg">'+items.map(([id,text])=>act(key+'-'+id,text,'',pressed(selected===id))).join('')+'</div>';
  function language(){
    return field(t('giDeck'),segmented('lang',lang,[['it','Italiano'],['en','English']]));
  }
  function currentDeck(){return cahSelection(opts.packs,custom)}
  function deckLine(){
    const d=currentDeck();
    return line('decks',l('packs')+' '+count(d.black.length,d.white.length),'shuffle');
  }
  function choosePacks(){
    const panel=box(l('packs'),'<div class="hu-packs">'+['base','after','chat','custom'].map(key=>{
      const data=key==='custom'?custom:cahPacks[key];
      return '<div class="hu-pack">'+act('pack-'+key,'<span class="hu-packmark '+key+'">'+icon(({base:'word',after:'night',chat:'people',custom:'plus'})[key],21)+'</span><span>'+l(key)+count(data.black.length,data.white.length)+'</span>'+icon('check',24),'',pressed(opts.packs.includes(key))+(key==='custom'&&!data.white.length&&!data.black.length?' disabled':''))+'</div>';
    }).join('')+act('personal',icon('plus',18)+l('custom'),'hu-edit')+'<p>'+l('packHelp')+'</p>'+act('apply',l('ok'),'hu-primary')+'</div>');
    panel.querySelectorAll('[data-hu^=pack-]').forEach(el=>el.onclick=()=>{
      const key=el.dataset.hu.slice(5);
      if(opts.packs.includes(key))opts.packs=opts.packs.filter(id=>id!==key);else opts.packs=[...opts.packs,key];
      el.setAttribute('aria-pressed',String(opts.packs.includes(key)));
      if(!opts.packs.includes('base'))opts.happy=false;
      paint();
    });
    panel.querySelector('[data-hu=personal]').onclick=()=>editPersonal(custom,data=>{
      custom=data;opts.packs=opts.packs.filter(k=>k!=='custom');
      if(data.black.length||data.white.length)opts.packs.push('custom');
      choosePacks();paint();
    });
    panel.querySelector('[data-hu=apply]').onclick=()=>{if(!opts.packs.length)opts.packs=['base'];dialog.close();paint()};
  }
  function house(){
    const panel=box(l('extras'),'<div class="hu-house">'+field(t('giMode'),segmented('rule',opts.judge,cahRules.map(id=>[id,l(id)])))+
      cahFlags.map(key=>'<label class="hu-switch">'+l(key)+'<input type="checkbox" role="switch" data-flag="'+key+'" '+(opts[key]?'checked':'')+'></label>').join('')+act('apply',l('ok'),'hu-primary')+'</div>');
    function sync(){
      for(const el of panel.querySelectorAll('[data-flag]')){
        el.disabled=el.dataset.flag==='happy'&&!opts.packs.includes('base')||el.dataset.flag==='gamble'&&opts.judge!=='classic';
        el.checked=opts[el.dataset.flag]&&!el.disabled;
      }
    }
    sync();
    panel.querySelectorAll('[data-hu^=rule-]').forEach(el=>el.onclick=()=>{
      opts.judge=el.dataset.hu.slice(5);
      panel.querySelectorAll('[data-hu^=rule-]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
      sync();paint();
    });
    panel.querySelectorAll('[data-flag]').forEach(el=>el.onchange=()=>{opts[el.dataset.flag]=el.checked;paint()});
    panel.querySelector('[data-hu=apply]').onclick=()=>dialog.close();
  }
  function front(){
    return '<div class="hu-about"><h1 class="sr">Cards Against Humanity</h1>'+act('guide',icon('info',17)+t('rules'),'hu-mini')+'</div><div class="hu-front"><div class="hu-hero">'+
      '<img src="./art/covers/cah.webp" alt=""><div><span dir="ltr">Cards<br>Against<br>Humanity.</span><p>'+l('intro')+'</p></div></div>'+
      '<div class="hu-setup">'+(local?act('resume',icon('play',18)+t('giResume')+' · '+l('round')+' '+local.board.round,'hu-primary'):'')+
      '<div class="hu-split">'+line('local',l('local'),'people')+line('solo',l('solo'),'stars')+line('net',l('connect'),'wifi')+'</div>'+
      '<div class="hu-opts">'+language()+deckLine()+'</div>'+warning()+'</div></div>';
  }
  const warning=()=>'<div class="hu-warn">'+badge('18+')+'<span>'+l('adult')+'</span></div>';
  function num(key,title,val,min,max){
    return field(title,'<div class="hu-num">'+act(key+'-less',icon('minus',18),'',disabled(val<=min)+' aria-label="− '+safe(title)+'"')+'<b>'+val+'</b>'+act(key+'-more',icon('plus',18),'',disabled(val>=max)+' aria-label="+ '+safe(title)+'"')+'</div>');
  }
  function firstPicker(seats=null){
    if(!['classic','rank'].includes(opts.judge))return '';
    const values=seats?seats.map(p=>p.name):Array.from({length:humans+bots},(_,i)=>i<humans?fallback(i):l('bots')+' '+(i-humans+1));
    const selected=seats?view.options.first:opts.first;
    return '<label class="hu-field"><span>'+l('first')+'</span><select data-first>'+values.map((p,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+safe(p)+'</option>').join('')+'</select></label>';
  }
  function inputs(){
    return '<div class="hu-names">'+Array.from({length:humans},(_,i)=>'<input data-name="'+i+'" aria-label="'+safe(i?label(i):c('name'))+'" maxlength="24" autocomplete="off" dir="auto" value="'+safe(names[i])+'" placeholder="'+safe(i?label(i):c('name'))+'">').join('')+'</div>';
  }
  function config(){
    const networking=step==='net'||step==='join',invite=step==='join';
    const host=networking&&!invite&&net.canHost;
    const okay=humans+bots+Number(opts.rando)>=3;
    return top(networking?l('connect'):step==='solo'?l('solo'):l('local'))+
      '<div class="hu-config">'+warning()+
      (!networking||invite||host||net.selected==='nearby'?'<div class="hu-opts">'+
        (step==='local'?num('humans',l('people'),humans,1,8):'')+
        (!networking?num('bots',l('bots'),bots,0,8-humans):'')+inputs()+'</div>':'')+
      (!networking||host?'<div class="hu-opts">'+
        (!networking?firstPicker():'')+
        field(l('target'),segmented('target',opts.target,[3,5,7,10,0].map(n=>[n,n||'∞'])))+
        line('extras',l('extras')+' <small>'+l(opts.judge)+'</small>','mixer')+'</div>':'')+
      (networking?'<p>'+safe(invite?t('wifiLinkHelp'):net.help)+'</p>':'')+
      (networking?(host?act('host',icon('wifi',19)+net.host,'hu-primary'):'')+act(invite?'join':net.action,invite?c('join'):net.join,host?'':'hu-primary'):
        (okay?'':'<p role="status">'+l('need')+'</p>')+act('begin',icon('play',18)+t('start'),'hu-primary',disabled(!okay)))+
      '</div>';
  }
  function lobby(){
    const host=view.mode==='host',options=view.options;
    const enough=view.seats.length+Number(!!options?.rando)>=3&&view.seats.every(p=>p.online);
    const humans=view.seats.filter(p=>!p.bot).length;
    return top(c('lobby'))+'<div class="hu-config">'+nearbyLobby(view)+
      (view.invite?'<div class="hu-invite"><input readonly dir="ltr" aria-label="'+safe(c('address'))+'" value="'+safe(view.invite)+'">'+act('share',icon('wifi',18)+t('share'),'hu-primary')+'</div>':'')+
      '<div class="hu-opts">'+view.seats.map(p=>field(name(p.id),badge(p.bot?l('bots'):!p.online?c('gone'):p.id===view.me?c('me'):'✓',p.online?'ok':''))).join('')+
      (options?.rando?field('Rando Cardrissian',badge(l('bots'))):'')+
      (host?num('add',l('bots'),view.seats.length-humans,0,8-humans)+firstPicker(view.seats):'')+'</div>'+
      (host?(enough?'':'<p>'+l('need')+'</p>')+act('deal',icon('play',18)+t('start'),'hu-primary',disabled(!enough)):'<p role="status">'+c('wait')+'…</p>')+'</div>';
  }
  function scores(b){
    const roles=p=>p.bot?'✦ ':!p.online?'○ ':'';
    const list=Object.keys(b.score).map(id=>view.seats.find(p=>p.id===id)||{id,bot:true,online:true});
    if(b.phase==='result')list.sort((a,c)=>b.score[c.id]-b.score[a.id]);
    return '<div class="hu-scores" aria-label="'+safe(t('giScore'))+'">'+list.map(p=>'<span class="'+(p.id===b.czar?'hu-czar ':'')+(b.winners.includes(p.id)?'hu-champion':'')+'">'+
      (p.id===b.czar?icon('stars',15):roles(p))+name(p.id)+' <strong>'+b.score[p.id]+'</strong></span>').join('')+'</div>';
  }
  function blackCard(b){
    const preview=b.phase==='play'&&chosen.length&&action==='play'&&!bet&&b.hand.length&&(!handoff()||revealed===stamp());
    const question=preview?cardsText(b,chosen.map(i=>b.hand[i]),lang):safe(cahPrompt(b.black,lang));
    return '<article class="hu-black" lang="'+lang+'" dir="ltr"><div>'+question+'</div><footer><span>Cards Against Humanity.</span>'+badge(l('pick')+' '+b.pick)+'</footer></article>';
  }
  const picked=i=>chosen.includes(i)?'<span aria-hidden="true" class="hu-index">'+(chosen.indexOf(i)+1)+'</span>':'';
  function goal(b){
    return action==='exchange'?b.hand.length:action==='explain'?1:b.phase==='play'?bet?2:b.pick:view.options.judge==='rank'?Math.min(3,b.entries.length):1;
  }
  function hand(b){
    const options=view.options,score=b.score[view.me],canBet=options.gamble&&score>0&&b.pick===1;
    const chips=action!=='play'?act('clear',t('cancel'),'hu-mini'):
      (canBet?act('bet',bet?l('cancelBet'):l('bet'),'hu-mini',pressed(bet)):'')+
      (options.trade&&score>0?act('trade',l('exchange')+' · −1','hu-mini'):'')+
      (b.canExplain?act('explain',l('explain'),'hu-mini'):'');
    return '<div class="hu-handhead"><strong>'+safe(c('yours'))+'</strong>'+
      (handoff()?act('hide',l('hide'),'hu-mini'):'')+'</div>'+
      (chips?'<div class="hu-chips">'+chips+'</div>':'')+
      (b.pick>1||action!=='play'?'<p class="hu-hint">'+l(action==='play'?'order':action==='exchange'?'any':'free')+'</p>':'')+
      '<div class="hu-hand" lang="'+lang+'" dir="ltr">'+b.hand.map((card,i)=>{
        const word=cahWord(card,lang);
        return act('pick-'+i,'<span dir="auto">'+safe(word)+'</span>'+picked(i),'hu-white'+(word.length>60?' long':''),pressed(chosen.includes(i)));
      }).join('')+'</div>'+submit(b,action==='play'?l('answer'):action==='exchange'?l('exchange'):l('report'));
  }
  function submit(b,text){
    const valid=action==='exchange'?chosen.length:chosen.length===goal(b);
    return '<div class="hu-send">'+(chosen.length?ico('clear','restart',t('cancel')):'')+
      act('submit',text+' <span>'+(action==='exchange'?chosen.length:chosen.length+' / '+goal(b))+'</span>'+icon('arrow',18),'hu-primary',disabled(!valid||view.pendingMove))+'</div>';
  }
  function judge(b){
    const rule=view.options.judge,mine=b.turn===view.me,result=b.phase==='result';
    const one=rule==='last',rank=rule==='rank',voting=rule==='vote';
    const title=result?l('result'):!mine?l('judgeWait'):l(one?'discard':voting?'voteNow':rank?'top3':'decide');
    const slots=b.entries.map((entry,i)=>i);
    if(result)slots.sort((a,b2)=>{
      const pos=i=>{const x=b.prizes.findIndex(p=>p.index===i);return x<0?99:x};
      return pos(a)-pos(b2);
    });
    let head='<div class="hu-handhead"><strong>'+safe(title)+'</strong>'+
      (!result&&(voting||one)&&handoff()?act('hide',l('hide'),'hu-mini'):'')+'</div>';
    if(!mine&&!result&&one)head+='<p>'+c('turn',{name:name(b.eliminator)})+'</p>';
    const html=slots.map(i=>{
      const entry=b.entries[i],winner=b.prizes.find(p=>p.index===i),selectable=mine&&!result&&!entry.mine&&!entry.out;
      const owner=result?name(entry.owner)+(winner?' · +'+winner.points:'')+(voting?' · '+l('votes')+' '+entry.votes:''):entry.mine?c('me'):'';
      const msg=cardsText(b,entry.cards,lang);
      const cl='hu-entry'+(entry.out?' hu-out':'')+(winner?' hu-win':'');
      const body='<span class="hu-caption">'+(winner?'✦ ':'')+String(i+1).padStart(2,'0')+' <span>'+owner+'</span></span><span class="hu-line" lang="'+lang+'" dir="ltr">'+msg+'</span>'+picked(i);
      return selectable?act('pick-'+i,body,cl,pressed(chosen.includes(i))):'<div class="'+cl+'">'+body+'</div>';
    });
    return head+'<div class="hu-entries">'+html.join('')+'</div>'+(mine&&!result?submit(b,title):'');
  }
  function resultBar(b){
    const host=view.me===view.host;
    let message=b.finished?'<strong>'+l('ending')+' · '+b.winners.map(name).join(' + ')+'</strong>':'';
    if(!host)return message+'<p>'+c('wait')+'…</p>';
    return '<div class="hu-result">'+message+(b.finished?
      act('again',icon('restart',18)+t('giAgain'),'hu-primary')+act('leave',c('leave')):
      act('next',l('next')+icon('next',19),'hu-primary')+
      (view.options.happy?act('finale',l('finale')):'')+act('finish',l('finish'),'hu-quiet'))+'</div>';
  }
  function board(){
    const b=view.board,mine=b.turn===view.me,play=b.phase==='play',result=b.phase==='result';
    const hidden=handoff()&&mine&&revealed!==stamp();
    const meta=b.czar?l('judge')+' · '+name(b.czar):l(view.options.judge);
    const title=l('round')+' '+b.round+' <small> · '+(view.options.target||'∞')+' '+c('points').toLowerCase()+'</small>';
    if(hidden)return top(title)+'<div class="hu-cover"><div class="hu-stack">'+icon('hand',58)+'</div><p>'+l('pass')+'</p><h2>'+name(view.me)+'</h2><p>'+l('private')+'</p>'+act('reveal',play?l('show'):l('read'),'hu-primary')+'</div>';
    let body;
    if(result)body=resultBar(b)+judge(b);
    else if(!play)body=judge(b);
    else if(mine)body=hand(b);
    else body='<div class="hu-wait">'+icon('night',33)+'<h2>'+(view.me===b.czar?l('waiting'):l('submitted'))+'</h2><progress max="'+b.total+'" value="'+b.done+'"></progress><p>'+b.done+' / '+b.total+'</p></div>';
    const log=b.log.map(e=>'<p class="hu-log">'+name(e.id)+' · '+l('unknown')+' · '+safe(cahWord(e.card,lang))+'</p>').join('');
    return top(title)+'<div class="hu-board"><div class="hu-context"><div class="hu-meta">'+meta+'</div>'+blackCard(b)+scores(b)+log+'</div><div class="hu-area">'+body+'</div></div>';
  }
  function paint(){
    if(!active)return;
    const y=window.scrollY;
    root.innerHTML='<section class="hu'+(view?.board?' hu-active':'')+'">'+errorText()+
      (view?(view.board?board():lobby()):step?config():front())+'</section>';
    if(busy||view?.pendingMove)root.querySelector('.hu').setAttribute('aria-busy','true');
    if(y)window.scrollTo(0,y);
  }
  function ask(title,msg,yes,callback){
    const panel=box(title,'<p>'+safe(msg)+'</p><div class="hu-actions">'+act('no',c('cancel'))+act('yes',yes,'hu-primary')+'</div>');
    panel.querySelector('[data-hu=no]').onclick=()=>dialog.close();
    panel.querySelector('[data-hu=yes]').onclick=()=>{dialog.close();callback()};
  }
  async function run(task){
    if(busy||!active)return;
    busy=true;err='';
    const el=root.querySelector('.hu');
    if(el)el.setAttribute('aria-busy','true');
    try{await task()}finally{busy=false;root.querySelector('.hu')?.removeAttribute('aria-busy')}
  }
  function setup(newStep){
    step=newStep;humans=step==='local'?3:1;bots=step==='solo'?3:0;opts.first=0;
    window.scrollTo(0,0);paint();
  }
  function ready(start){
    const agree=()=>{save('cah.age18','yes');start()};
    if(read('cah.age18')==='yes')start();else ask('Cards Against Humanity · 18+',l('adult'),l('enter'),agree);
  }
  function start(mode){
    const data={name:fallback(0),names:names.slice(0,humans).map((_,i)=>fallback(i)),bots,options:opts,custom,lang,...net.options};
    if(mode!=='guest'&&mode!=='resume'){
      const d=currentDeck();
      if(!d.black.length||d.white.length<(mode==='host'?3:humans+bots)*12+15){
        err='deck-empty';paint();window.scrollTo(0,0);return;
      }
    }
    const go=()=>run(async()=>{
      prepareCardAudio('cah');
      if(mode!=='resume'){
        save('cah.name',names[0].trim());
        if(mode!=='guest')save('cah.config',JSON.stringify(opts));
      }
      await session.start(mode,data);
    });
    if(local&&mode==='local')ask(l('startOver'),l('resumeAsk'),c('yes'),go);else go();
  }
  function choice(i){
    const idx=chosen.indexOf(i),b=view.board;
    if(idx!==-1)chosen.splice(idx,1);
    else{
      if(chosen.length>=goal(b))chosen.pop();
      chosen.push(i);
    }
    const focus=document.activeElement?.dataset.hu;
    playCard('slide','cah');paint();
    if(focus)root.querySelector('[data-hu="'+focus+'"]')?.focus({preventScroll:true});
  }
  function command(type,data){return run(()=>session.command(type,data))}
  function move(type){
    const b=view.board;
    const cmd={type,cards:[...chosen],bet,stamp:b.stamp};
    if(handoff()&&type!=='exchange'&&type!=='explain'){
      revealed='';chosen=[];paint();
    }
    playCard('deal','cah');command('move',cmd);
  }
  async function click(e){
    const button=e.target.closest('[data-hu]');
    if(!button||button.disabled||busy||view?.pendingMove&&button.dataset.hu!=='leave')return;
    const key=button.dataset.hu;
    if(key!=='guide'&&!view)err='';
    if(key==='guide')return guide();
    if(key==='back'){net.reset();step='';paint();return}
    if(key==='lang-it'||key==='lang-en'||key==='toggle-lang'){
      lang=key==='toggle-lang'?(lang==='it'?'en':'it'):key.slice(5);
      save('cah.lang',lang);paint();return;
    }
    if(key==='decks')return choosePacks();
    if(key==='extras')return house();
    if(key==='local'||key==='solo')return setup(key);
    if(key==='net'){if(await net.choose()&&active)setup('net');return}
    if(key==='begin')return ready(()=>start('local'));
    if(key==='resume')return ready(()=>start('resume'));
    if(key==='join')return ready(()=>start('guest'));
    if(key==='paste')return pasteInvite();
    if(key==='host')return ready(()=>start('host'));
    if(key==='deal')return command('begin');
    if(key==='share'){
      const input=root.querySelector('.hu-invite input');
      if(!input)return;
      if(globalThis.LunariaInvites?.share||navigator.share){try{await shareInvite(input.value);return}catch{}}
      input.select();
      try{await navigator.clipboard.writeText(input.value);button.textContent=c('copied')}catch{}
      return;
    }
    if(key.startsWith('humans-')||key.startsWith('bots-')){
      const delta=key.endsWith('more')?1:-1;
      if(key.startsWith('humans-'))humans=Math.max(1,Math.min(8,humans+delta));
      else bots=Math.max(0,bots+delta);
      bots=Math.min(8-humans,bots);opts.first=Math.min(opts.first,humans+bots-1);paint();return;
    }
    if(key.startsWith('target-')){opts.target=Number(key.slice(7));paint();return}
    if(key.startsWith('add-'))return command('bots',view.seats.filter(p=>p.bot).length+(key.endsWith('more')?1:-1));
    if(key==='leave')return ask(c(view.mode==='host'?'close':'leave'),c('confirmLeave'),c('yes'),()=>{
      command('leave').then(()=>{if(room&&active)location.hash='#home'});
    });
    if(key==='reveal'||key==='hide'){revealed=key==='reveal'?stamp():'';playCard('slide','cah');paint();return}
    if(key==='again')return command('again');
    if(key==='finish')return ask(l('finish'),t('giQuit'),c('yes'),()=>move('finish'));
    if(key==='next'||key==='finale')return move(key);
    if(key.startsWith('pick-'))return choice(Number(key.slice(5)));
    if(key==='submit')return move(view.board.phase==='judge'?'judge':action);
    if(key==='clear'||key==='trade'||key==='bet'||key==='explain'){
      chosen=[];bet=key==='bet'&&!bet;action=key==='trade'?'exchange':key==='explain'?'explain':'play';
      paint();
    }
  }
  function change(e){
    const el=e.target;
    if(el.matches('[data-name]')){
      names[Number(el.dataset.name)]=el.value;
      const option=root.querySelector('select[data-first] option[value="'+el.dataset.name+'"]');
      if(option)option.textContent=fallback(Number(el.dataset.name));
    }
    if(el.matches('[data-first]')){
      opts.first=Number(el.value);
      if(view)command('first',opts.first);
    }
  }
  function visibility(){
    if(document.hidden&&handoff()){revealed='';paint()}
    else if(!document.hidden)session.refresh();
  }
  root.addEventListener('click',click);root.addEventListener('input',change);
  document.addEventListener('visibilitychange',visibility);
  const group=!room&&currentRound('cah');
  if(group&&!view){
    if(!currentDeck().black.length||currentDeck().white.length<group.count*12+15)opts.packs=['base'];
    bots=group.count===2&&!opts.rando?1:0;
    prepareCardAudio('cah');
    session.start(group.host?'host':'guest',{name:group.name,lang,options:opts,custom,bots,transport:'group'});
  }
  if(view)update(view);else paint();
  return ()=>{
    active=false;session.dispose();stopGameSounds('cah');
    root.removeEventListener('click',click);root.removeEventListener('input',change);
    document.removeEventListener('visibilitychange',visibility);
  };
}
