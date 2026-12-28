import {openGuide} from './guide-shell.mjs';
import {root,t,safe,locale,icon,openSheet,dialog,read,save} from './ui.mjs';
import {cardText} from './cards-i18n.mjs';
import {playCard,prepareCardAudio} from './card-audio.mjs';
import {stopGameSounds} from './game-audio.mjs';
import {nearbyLobby,nearbyError,tableNetwork} from './nearby-ui.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {cahText} from './cah-i18n.mjs';
import {unoText} from './uno-i18n.mjs';
import {unoColor,unoKind,unoValue,unoFits,unoDeck} from './uno-core.mjs';
import {openUno,localUno} from './uno-session.mjs';

const c=(key,p)=>cardText(locale,key,p),l=key=>cahText(locale,key),u=key=>unoText(locale,key);
const colors=['#ff5556','#ffb309','#4dbe75','#7773ff'];
const colorName=i=>locale==='it'?['Rosso','Giallo','Verde','Blu'][i]:t(['snRed','snYellow','snGreen','snBlue'][i]);
const dot=i=>i<0?'':'<i class="un-dot" style="--s:'+colors[i]+'"></i>';
const act=(id,label,style='',attrs='')=>'<button type="button" class="hu-button '+style+'" data-un="'+id+'" '+attrs+'>'+label+'</button>';
const ico=(id,key,title)=>act(id,icon(key,21),'hu-icon','aria-label="'+safe(title)+'" title="'+safe(title)+'"');
const field=(label,inside)=>'<div class="hu-field"><span>'+label+'</span>'+inside+'</div>';
const line=(key,label,art)=>act(key,icon(art,22)+'<span>'+label+'</span>'+icon('next',18),'hu-row');
const disabled=value=>value?'disabled':'';
const pressed=value=>'aria-pressed="'+!!value+'"';
const label=n=>t('player',{n:n+1});
const box=(title,body)=>openSheet(title,'<div class="un-sheet">'+body+'</div>');
const effect=(id,opts)=>unoKind(id)===15?(opts.wild||'swap'):(opts.extra?.[id/14-5]||'again');
function cardName(id,opts){
  const k=unoKind(id),i=unoColor(id);
  const title=k<=9?k:k===10?u('skip'):k===11?u('reverse'):k===12?'+2':k===13?u('wild'):k===14?'+4':u(effect(id,opts));
  return (i<0?'':colorName(i)+' · ')+title;
}
function face(id,opts={},extra=''){
  const opt=unoKind(id)>=15,symbol=opt?({swap:'⇄',mix:'⤨',again:'↻',all:'+2'})[effect(id,opts)]:'';
  return '<span role="img" aria-label="'+safe(cardName(id,opts))+'" class="un-card '+extra+(opt?' un-special':'')+'" style="--ux:'+(id%14/13*100)+'%;--uy:'+(Math.floor(id/14)/7*100)+'%">'+(opt?'<b>'+symbol+'</b>':'')+'</span>';
}
function guide(){
  const examples=[[8,22,6],[12,24,39],[13,69],[17,55],[9,24,13],[56,70,84]];
  openGuide('uno',null,'<div class="un-guide">'+u('guide').map((text,i)=>'<section><div class="un-demo" dir="ltr">'+
    examples[i].map((id,j)=>face(id,{extra:['again','all']})+(i===0&&j===0?' → ':i===4?'<b>'+unoValue(id)+'</b>':'')).join('')+(i===3?'<strong>UNO!</strong>':'')+'</div><p>'+safe(text)+'</p></section>').join('')+'</div>');
}
const readPrefs=()=>{try{return JSON.parse(read('uno.config'))||{}}catch{return {}}};
import {currentRound} from './lounge.mjs';
export function unoScreen(){
  const parts=location.hash.slice(1).split('/'),room=parts[1]==='join'?parts[2]:null;
  const net=tableNetwork(c),session=openUno(room,update);
  let view=session.view(),err='',active=true,busy=false,local=localUno(),step=room?'join':'',humans=1,bots=3;
  const pref=readPrefs(),opts={level:[0,1,2].includes(pref.level)?pref.level:1,target:[0,100,200,500].includes(pref.target)?pref.target:500,
    wild:['swap','mix'].includes(pref.wild)?pref.wild:'',extra:Array.isArray(pref.extra)?pref.extra.slice(0,3).map(v=>v==='all'?'all':'again'):[],teams:false};
  const names=Array.from({length:10},(_,i)=>i===0?read('uno.name',''):''),fallback=i=>names[i]?.trim()||label(i);
  const name=id=>'<bdi>'+safe(view?.seats.find(s=>s.id===id)?.name||'…')+'</bdi>';
  function compactName(id){
    const i=view.seats.findIndex(s=>s.id===id),s=view.seats[i]?.name||'…';
    const short=Array.from(s);
    const shown=short.length<=8?s:s===label(i)?'P'+(i+1):short.slice(0,4).join('')+'…'+short.slice(-2).join('');
    return '<bdi title="'+safe(s)+'">'+safe(shown)+'</bdi>';
  }
  const humanPass=()=>view?.mode==='local'&&view.seats.filter(p=>!p.bot).length>1;
  let revealed='',armed=false,deal=false;
  function update(v,problem=''){
    if(!active)return;
    const prev=view,b=v?.board,a=prev?.board;
    view=v;err=problem;deal=false;
    if(b&&a?.stamp!==b.stamp){
      if(a?.turn!==b.turn||b.phase==='result'||a?.round!==b.round||a?.match!==b.match||a?.players.find(p=>p.id===b.turn)?.count!==b.players.find(p=>p.id===b.turn)?.count)armed=false;
      if(a?.turn!==b.turn||a?.round!==b.round||a?.match!==b.match||b.phase==='result')revealed='';
      if(dialog.open&&dialog.querySelector('.un-wild'))dialog.close();
      deal=a?.top!==b.top||a?.match!==b.match||a?.round!==b.round;
      playCard(a?.round!==b.round||a?.match!==b.match?'shuffle':deal?'slide':'deal','uno');
      if(!a||b.phase==='result'||a.phase==='result'||humanPass()&&a.turn!==b.turn)window.scrollTo(0,0);
    }
    if(!v&&prev){step=room?'join':'';local=localUno();revealed='';armed=false}
    paint();
  }
  function top(title,front=false){
    return '<div class="hu-top">'+(view?ico('leave','close',c(view.mode==='host'?'close':'leave')):step&&!room?ico('back','back',c('back')):'')+
      '<h1>'+title+'</h1>'+(front?act('guide',icon('info',17)+t('rules'),'hu-mini'):ico('guide','info',t('rules')))+'</div>';
  }
  const segmented=(key,selected,items)=>'<div class="hu-seg">'+items.map(([id,text])=>act(key+'-'+id,text,'',pressed(selected===id))).join('')+'</div>';
  function front(){
    return top('UNO',true)+'<div class="un-front"><div class="un-hero" dir="ltr" aria-hidden="true"><div class="un-fan">'+
      [25,31,49,13,7].map((id,i)=>'<div style="--a:'+((i-2)*18)+'deg">'+face(id)+'</div>').join('')+'</div></div>'+
      (local?act('resume',icon('play',18)+t('giResume')+' · '+c('hand',{n:local.board.round}),'hu-primary'):'')+
      '<div class="hu-split">'+line('solo',l('solo'),'stars')+line('local',l('local'),'people')+line('net',l('connect'),'wifi')+'</div></div>';
  }
  function num(key,title,val,min,max){
    return field(title,'<div class="hu-num">'+act(key+'-less',icon('minus',18),'',disabled(val<=min)+' aria-label="− '+safe(title)+'"')+'<b>'+val+'</b>'+act(key+'-more',icon('plus',18),'',disabled(val>=max)+' aria-label="+ '+safe(title)+'"')+'</div>');
  }
  function prefs(){
    return '<div class="hu-opts un-prefs">'+field(u('target'),segmented('target',opts.target,[[0,u('single')],[100,100],[200,200],[500,500]]))+
      (bots||step==='net'?field(t('difficulty'),segmented('level',opts.level,[[0,t('prEasy')],[1,t('prNormal')],[2,t('prHard')]])):'')+
      ((humans+bots===4||step==='net')?field(t('giTeams'),act('teams',opts.teams?'✓ 2 + 2':'2 + 2','hu-mini',pressed(opts.teams))):'')+
      line('extras',u('deck')+' · '+unoDeck(opts).length+'<small>'+u(opts.wild||'classic')+'</small>','mixer')+'</div>';
  }
  function extras(){
    const panel=box(u('deck')+' · '+unoDeck(opts).length,'<div class="hu un"><div class="hu-opts un-prefs">'+field(u('wild'),
      segmented('wild',opts.wild,[['',u('classic')],['swap',u('swap')],['mix',u('mix')]]))+num('extras',u('extras'),opts.extra.length,0,3)+
      opts.extra.map((key,i)=>field(face(70+i*14,opts),segmented('extra'+i,key,[['again',u('again')],['all',u('all')]]))).join('')+
      '</div><p>'+safe(u('guide')[5])+'</p>'+act('apply',l('ok'),'hu-primary')+'</div>');
    panel.querySelectorAll('[data-un]').forEach(el=>el.onclick=()=>{
      const [k,v]=el.dataset.un.split('-');
      if(k==='apply'){dialog.close();paint();return}
      if(k==='wild')opts.wild=v;
      if(k==='extras'){if(v==='less')opts.extra.pop();else opts.extra.push(opts.extra.length===1?'all':'again')}
      if(/^extra\d$/.test(k))opts.extra[Number(k.slice(-1))]=v;
      extras();paint();
    });
  }
  function config(){
    const network=step==='net'||step==='join',invite=step==='join',host=network&&!invite&&net.canHost;
    const okay=humans+bots>=2;
    const inputs='<div class="hu-names">'+Array.from({length:humans},(_,i)=>'<input data-name="'+i+'" aria-label="'+safe(i?label(i):c('name'))+'" maxlength="24" autocomplete="off" dir="auto" value="'+safe(names[i])+'" placeholder="'+safe(i?label(i):c('name'))+'">').join('')+'</div>';
    return top(network?l('connect'):step==='solo'?l('solo'):l('local'))+'<div class="hu-config">'+
      (!network||invite||host||net.selected==='nearby'?'<div class="hu-opts">'+(step==='local'?num('humans',l('people'),humans,2,10):'')+
        (!network?num('bots',l('bots'),bots,step==='local'?0:1,10-humans):'')+inputs+'</div>':'')+
      (!network||host?prefs():'')+
      (network?'<p>'+safe(invite?t('wifiLinkHelp'):net.help)+'</p>'+(host?act('host',icon('wifi',19)+net.host,'hu-primary'):'')+act(invite?'join':net.action,invite?c('join'):net.join,host?'':'hu-primary'):
        act('begin',icon('play',18)+t('start'),'hu-primary',disabled(!okay)))+'</div>';
  }
  function lobby(){
    const host=view.mode==='host',teams=view.options?.teams,needed=teams?4:2;
    const enough=(teams?view.seats.length===4:view.seats.length>=2)&&view.seats.every(p=>p.online);
    const n=view.seats.filter(p=>!p.bot).length;
    return top(c('lobby'))+'<div class="hu-config">'+nearbyLobby(view)+
      (view.invite?'<div class="hu-invite"><input readonly dir="ltr" aria-label="'+safe(c('address'))+'" value="'+safe(view.invite)+'">'+act('share',icon('wifi',18)+t('share'),'hu-primary')+'</div>':'')+
      '<div class="hu-opts">'+view.seats.map((p,i)=>field((teams?(i%2?'B · ':'A · '):'')+name(p.id),'<span class="hu-tag">'+(p.bot?l('bots'):!p.online?c('gone'):p.id===view.me?c('me'):'✓')+'</span>')).join('')+
      (host?num('add',l('bots'),view.seats.length-n,0,(teams?4:8)-n):'')+'</div>'+
      (host?(enough?'':'<p role="status">'+c('players')+' · '+view.seats.length+' / '+needed+'</p>')+act('deal',icon('play',18)+t('start'),'hu-primary',disabled(!enough)):'<p role="status">'+c('wait')+'…</p>')+'</div>';
  }
  const withPartner=(b,id)=>b.options.teams&&b.players[(b.players.findIndex(p=>p.id===view.me)+2)%4].id===id;
  function results(b){
    const summary=p=>'<section class="un-summary '+(b.winners.includes(p.id)?'un-won':'')+'">'+
      '<header><b>'+name(p.id)+(p.id===view.me?' · '+c('me'):withPartner(b,p.id)?' · '+u('partner'):'')+'</b>'+
      '<strong>'+p.score+(b.winners.includes(p.id)?' (+'+b.points+')':'')+'</strong></header>'+
      (p.hand.length?'<div class="un-strip" dir="ltr">'+p.hand.map(id=>'<span>'+face(id,b.options)+'<small>'+unoValue(id)+'</small></span>').join('')+
      '<b>= '+p.hand.reduce((a,id)=>a+unoValue(id),0)+'</b></div>':'')+'</section>';
    return '<div class="un-result">'+top(b.finished?l('ending'):c('showdown'))+
      '<h2>'+(b.winners.length?b.winners.map(name).join(' + ')+' · +'+b.points:c('push'))+'</h2>'+
      [...b.players.filter(p=>p.id!==view.me),b.players.find(p=>p.id===view.me)].map(summary).join('')+
      (view.host===view.me?act(b.finished?'again':'next',c(b.finished?'rematch':'next'),'hu-primary'):'<p>'+c('wait')+'…</p>')+'</div>';
  }
  function last(b){
    const e=b.event;
    if(!e)return u('rule');
    const who=e.target?name(e.target):e.id?name(e.id):'';
    if(['draw2','catch'].includes(e.type))return who+' · +2';
    if(e.type==='uno')return who+' · UNO!';
    if(['guilty','fair','accept','draw'].includes(e.type))return who+' · +'+e.count;
    if(e.type==='pass')return who+' · '+t('giPass');
    if(e.type==='play')return who+' · '+safe(cardName(b.top,b.options));
    return (e.type==='reverse'?name(e.id):who)+' · '+safe(u(e.type));
  }
  function seats(b){
    const i=b.players.findIndex(p=>p.id===view.me);
    const order=[...b.players.slice(i+1),...b.players.slice(0,i)];
    if(b.dir<0)order.reverse();
    return '<div class="un-rivals">'+order.map(p=>'<div class="un-seat '+(p.id===b.turn?'un-current':'')+'">'+
      '<span class="un-count" dir="ltr">'+p.count+'</span><span>'+compactName(p.id)+'<small>'+(withPartner(b,p.id)?'◆ ':'')+
      (!view.seats.find(s=>s.id===p.id)?.online?c('gone'):p.count===1?'UNO!':withPartner(b,p.id)?u('partner'):c('points')+' '+p.score)+'</small></span></div>').join('')+'</div>';
  }
  function pickColor(card,opening=false){
    const {board:b,me}=view,p=b.players.find(p=>p.id===me);
    const needOther=unoKind(card)===15&&b.options.wild==='swap'&&(opening||p.count>1);
    const risky=unoKind(card)===14&&p.hand.some(i=>unoColor(i)===b.color);
    const panel=box(u('color'),'<div class="un-wild">'+face(card,b.options)+'<strong>'+safe(cardName(card,b.options))+'</strong>'+
      (risky?'<p>'+dot(b.color)+safe(u('warn'))+'</p>':'')+
      (needOther?'<label>'+u('choose')+'<select>'+b.players.filter(q=>q.id!==me).map(q=>'<option value="'+safe(q.id)+'">'+safe(view.seats.find(p=>p.id===q.id).name)+' · '+q.count+'</option>').join('')+'</select></label>':'')+
      '<div class="un-colors">'+colors.map((col,i)=>act('color-'+i,dot(i)+colorName(i))).join('')+'</div></div>');
    panel.querySelectorAll('[data-un]').forEach((el,i)=>el.onclick=()=>{
      if(view?.board?.stamp!==b.stamp)return;
      const other=panel.querySelector('select')?.value;
      dialog.close();move(opening?'color':'play',{card,color:i,other,uno:armed});
    });
  }
  function alertUno(b){
    if(!b.late)return '';
    const mine=b.late===view.me;
    return act(mine?'uno':'catch',mine?'UNO!':name(b.late)+' · '+u('catch'),'un-alert');
  }
  function board(){
    const b=view.board,me=view.me,mine=me===b.turn;
    if(b.phase==='result')return results(b);
    const p=b.players.find(p=>p.id===me),can=mine&&b.phase==='play',secret=humanPass()&&(!mine||revealed!==me);
    const title=top('UNO <small>'+c('hand',{n:b.round})+(humanPass()&&mine?' · '+compactName(me):b.options.target?' · '+p.score+'/'+b.options.target:'')+'</small>');
    if(secret&&mine)return title+'<div class="un-pass">'+face(b.top,b.options)+'<p>'+l('pass')+'</p><h2>'+name(me)+'</h2>'+alertUno(b)+act('reveal',l('show'),'hu-primary')+'</div>';
    const cardList=[...p.hand].sort((a,z)=>(unoColor(a)+5)%5-(unoColor(z)+5)%5||unoKind(a)-unoKind(z));
    const fits=id=>can&&(b.drawn===null||id===b.drawn)&&unoFits(id,b.top,b.color);
    const myCards=secret?'':'<div class="un-hand'+(can?' un-available':'')+'" dir="ltr">'+cardList.map(id=>act('play-'+id,face(id,b.options),'un-play'+(fits(id)?' un-valid':'')+(b.drawn===id?' un-new':''),disabled(!fits(id)))).join('')+'</div>';
    const challenge=mine&&b.phase==='challenge',opening=mine&&b.phase==='opening';
    const bar=b.phase==='proof'&&b.proof?
      '<div class="un-evidence"><p>'+dot(b.proof.old)+u(b.proof.guilty?'guilty':'fair')+'</p><div class="un-strip">'+b.proof.hand.map(id=>face(id,b.options,b.proof.old===unoColor(id)?'un-evidence-match':'')).join('')+'</div>'+act('ok',l('ok'),'hu-primary')+'</div>':
      challenge?'<div class="un-actions">'+act('challenge',dot(b.old)+u('challenge'))+act('accept',u('accept'),'hu-primary')+'</div>':
      opening?act('color',u('color'),'hu-primary'):
      '<div class="un-control"><strong>'+(mine?c('yourTurn'):c('turn',{name:name(b.turn)}))+'</strong>'+
        (can&&p.count===2?act('arm','UNO!','un-call',pressed(armed)):'')+
        (can?b.drawn!==null?act('pass',t('giPass'),'hu-primary'):act('draw',t('brDraw'),'hu-primary'):'')+'</div>';
    return title+seats(b)+'<div class="un-felt" style="--s:'+(colors[b.color]||'#e3d6c1')+'">'+
      '<div class="un-center" dir="ltr">'+act('draw','<span class="un-back"><b>UNO</b></span><small>'+b.remaining+'</small>','un-stock',disabled(!can||b.drawn!==null)+' aria-label="'+safe(t('brDraw'))+' · '+b.remaining+'"')+
      '<span class="un-dir"><b>'+(b.dir===1?'↻':'↺')+'</b>'+dot(b.color)+'<small>'+safe(b.color>=0?colorName(b.color):u('wild'))+'</small></span>'+
      '<div class="un-pile">'+face(b.top,b.options,deal?'un-deal':'')+'</div></div>'+
      '<div class="un-event" role="status">'+last(b)+'</div></div>'+
      '<div class="un-panel">'+alertUno(b)+bar+
      (can&&(b.drawn!==null||p.count===2)?'<p>'+[b.drawn!==null?u('drawn'):'',p.count===2?u(armed?'ready':'call'):''].filter(Boolean).join(' ')+'</p>':'')+
      (!secret&&cardList.some(id=>unoKind(id)>=15)?'<div class="un-legend">'+cardList.filter(id=>unoKind(id)>=15).map(id=>'<span>'+face(id,b.options)+safe(cardName(id,b.options))+'</span>').join('')+'</div>':'')+
      myCards+'</div>';
  }
  function paint(){
    if(!active)return;
    const message=err?(nearbyError(err)??({'seats':c('players'),'room-full':c('full'),'already-started':c('started'),'wrong-seat':t('wifiExpired'),'room-closed':t('wifiExpired')})[err]??(view?c('reconnect'):c('offline'))):'';
    const y=window.scrollY;
    root.innerHTML='<section class="hu un '+(view?.board?'un-active':'')+'">'+(message?'<p role="alert">'+safe(message)+'</p>':'')+
      (view?(view.board?board():lobby()):step?config():front())+'</section>';
    if(view?.pendingMove)root.querySelector('.un').setAttribute('aria-busy','true');
    if(y)window.scrollTo(0,y);
  }
  function ask(title,msg,callback){
    const panel=box(title,'<p>'+safe(msg)+'</p><div class="un-actions">'+act('no',c('cancel'))+act('yes',c('yes'),'hu-primary')+'</div>');
    panel.querySelector('[data-un=no]').onclick=()=>dialog.close();
    panel.querySelector('[data-un=yes]').onclick=()=>{dialog.close();callback()};
  }
  async function run(task){
    if(busy||!active)return;
    busy=true;err='';
    try{await task()}finally{busy=false}
  }
  function start(mode){
    const cfg={name:fallback(0),names:names.slice(0,humans).map((_,i)=>fallback(i)),bots,options:opts,...net.options};
    const go=()=>run(async()=>{
      prepareCardAudio('uno');
      if(mode!=='resume'){
        save('uno.name',names[0].trim());
        if(mode!=='guest')save('uno.config',JSON.stringify(opts));
      }
      await session.start(mode,cfg);
    });
    if(local&&mode==='local')ask(l('startOver'),l('resumeAsk'),go);else go();
  }
  function command(type,data){return run(()=>session.command(type,data))}
  function move(type,data){return command('move',{type,stamp:view.board.stamp,...data})}
  async function click(e){
    const el=e.target.closest('[data-un]');
    if(!el||el.disabled||busy)return;
    const key=el.dataset.un,[k,v]=key.split('-');
    if(key==='guide')return guide();
    if(key==='leave')return ask(c('confirmLeave'),c(view.mode==='host'?'close':'leave'),()=>{
      command('leave').then(()=>{if(room&&active)location.hash='#home'});
    });
    if(view?.pendingMove)return;
    if(key==='back'){net.reset();step='';paint();return}
    if(['solo','local','net'].includes(key)){
      if(key==='net'&&(!await net.choose()||!active))return;
      step=key;humans=key==='local'?2:1;bots=key==='solo'?3:0;opts.teams=false;
      window.scrollTo(0,0);paint();return;
    }
    if(key==='begin'||key==='host'||key==='join'||key==='resume')return start(({begin:'local',join:'guest'})[key]||key);
    if(key==='paste')return pasteInvite();
    if(key==='deal')return command('begin');
    if(key==='share'){
      const input=root.querySelector('.hu-invite input');if(!input)return;
      if(globalThis.LunariaInvites?.share||navigator.share){try{await shareInvite(input.value);return}catch{}}
      input.select();try{await navigator.clipboard.writeText(input.value);el.textContent=c('copied')}catch{}
      return;
    }
    if(k==='add')return command('bots',view.seats.filter(p=>p.bot).length+(v==='more'?1:-1));
    if(k==='humans'||k==='bots'){
      const delta=v==='more'?1:-1;
      if(k==='humans')humans=Math.max(2,Math.min(10,humans+delta));else bots=Math.max(0,bots+delta);
      bots=Math.min(10-humans,bots);
      if(humans+bots!==4)opts.teams=false;
      paint();return;
    }
    if(k==='level'||k==='target'){opts[k]=Number(v);paint();return}
    if(key==='teams'){opts.teams=!opts.teams;paint();return}
    if(key==='extras')return extras();
    if(key==='again')return command('again');
    if(key==='reveal'){revealed=view.me;playCard('slide','uno');paint();return}
    if(key==='arm'){armed=!armed;paint();return}
    if(k==='play'){
      const card=Number(v);
      if(unoColor(card)<0)return pickColor(card);
      return move('play',{card,uno:armed});
    }
    if(key==='color')return pickColor(view.board.top,true);
    if(['next','uno','catch','ok','accept','challenge','draw','pass'].includes(key))return move(key);
  }
  function change(e){if(e.target.matches('[data-name]'))names[Number(e.target.dataset.name)]=e.target.value}
  function visibility(){
    if(document.hidden&&humanPass()){revealed='';if(dialog.open)dialog.close();paint()}
    else if(!document.hidden)session.refresh();
  }
  root.addEventListener('click',click);root.addEventListener('input',change);
  document.addEventListener('visibilitychange',visibility);
  const group=!room&&currentRound('uno');
  if(group&&!view){
    bots=0;opts.teams=group.variant==='teams'&&group.count===4;
    prepareCardAudio('uno');
    session.start(group.host?'host':'guest',{name:group.name,bots,options:opts,transport:'group'});
  }
  paint();
  return ()=>{
    active=false;session.dispose();stopGameSounds('uno');
    root.removeEventListener('click',click);root.removeEventListener('input',change);
    document.removeEventListener('visibilitychange',visibility);
  };
}
