import {gameEntry} from './arcade-covers.mjs';
import {openGuide} from './guide-shell.mjs';
import {root,t,safe,locale,icon,button,openSheet,dialog,read,save} from './ui.mjs';
import {openCards} from './card-session.mjs';
import {tableNetwork,nearbyLobby,nearbyError} from './nearby-ui.mjs';
import {cardText,sideResult} from './cards-i18n.mjs';
import {pasteInvite,shareInvite} from './wifi-invite.mjs';
import {linesLevelCount,normalizeLinesLevel} from './lines-core.mjs';
import {getCardAudioOutput,stopGameSounds,playLineAccent,touchCue} from './game-audio.mjs';

const c=(key,p)=>cardText(locale,key,p),L=(key,p)=>safe(t(key,p));
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const action=(key,text,glyph='',style='',off=false)=>'<button type="button" class="ln-action '+style+'" data-ln="'+key+'" '+
  (off?'disabled':'')+'>'+(glyph?icon(glyph,20):'')+'<span>'+safe(text)+'</span></button>';
const tool=(key,label,glyph)=>button(label,glyph,'data-ln="'+key+'"','ln-tool');
const soundGroup=game=>game==='four'?'four':'tris';
const side=i=>i===0?'ln-first':'ln-second';
const coord=i=>t('prCell',{r:1+Math.floor(i/3),c:i%3+1});
const symbol=(i,disc=false)=>{
  if(i==null)return '';
  if(disc)return '<i class="ln-disc '+side(i)+'" aria-hidden="true"></i>';
  const stroke=i===0?'<path d="M5 5L19 19M19 5L5 19"/>':i===1?'<circle cx="12" cy="12" r="8"/>':'<path d="M5 12H19"/>';
  return '<svg class="ln-symbol '+(i===2?'':side(i))+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" aria-hidden="true">'+stroke+'</svg>';
};

// Play a lightly varied impact at the position of the piece, followed by the
// resonance of the board. Pitch ranges keep the two players recognisable.
const previousTake=new Map();
export function playLines(game,player,win=false,delay=0,{pan=0,zone=false}={}){
  touchCue(soundGroup(game),win?'confirm':game==='four'?'place':'tick',delay);
  const bus=getCardAudioOutput(soundGroup(game));
  if(!bus)return;
  const {context:ctx,output,signal}=bus;
  const four=game==='four',mega=game==='megatris';
  const key=game+player;
  const take=((previousTake.get(key)??-1)+1+Math.floor(Math.random()*4))%5;
  previousTake.set(key,take);
  const ratio=[.95,.977,1,1.022,1.053][take]*(.993+Math.random()*.014);
  const pitch=(four?[247,330]:mega?[294,392]:[349,440])[player]*ratio;
  const start=ctx.currentTime+delay+.005;
  playLineAccent(game,player,delay,pan);
  const level=ctx.createGain(),position=ctx.createStereoPanner?.();
  level.gain.value=.93+.13*Math.random();
  if(position){
    position.pan.value=pan*.37;level.connect(position);position.connect(output);
  }else level.connect(output);
  const voices=new Set();
  function stop(){
    const now=ctx.currentTime;
    level.gain.setTargetAtTime(0,now,.005);
    for(const source of voices)source.stop(now+.035);
  }
  function strike(source,at,length,volume,attack,filter){
    const t=start+at,g=ctx.createGain();
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(volume,t+attack);
    g.gain.exponentialRampToValueAtTime(.0001,t+length);
    if(filter){source.connect(filter);filter.connect(g);}else source.connect(g);
    g.connect(level);voices.add(source);
    source.onended=()=>{
      voices.delete(source);source.disconnect();filter?.disconnect();g.disconnect();
      if(!voices.size){
        signal.removeEventListener('abort',stop);level.disconnect();position?.disconnect();
      }
    };
    source.start(t);source.stop(t+length+.004);
  }
  function note(frequency,at,length,volume,attack=.011,bend=1){
    const oscillator=ctx.createOscillator();
    oscillator.frequency.setValueAtTime(frequency*bend,start+at);
    oscillator.frequency.exponentialRampToValueAtTime(frequency,start+at+.038);
    strike(oscillator,at,length,volume,attack);
  }
  signal.addEventListener('abort',stop,{once:true});
  // A fresh, short band of filtered noise softens the synthetic attack.
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  source.buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.145),ctx.sampleRate);
  const samples=source.buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
  filter.type='bandpass';filter.frequency.value=(four?1270:mega?960:1700)*ratio;
  filter.Q.value=.63;
  strike(source,0,four ? .093 : .127,four ? .107 : .055,.007,filter);
  if(four){
    // A counter lands, rebounds, then settles against the frame.
    note(pitch*.61,0,.181,.14,.006,1.43);
    note(pitch*1.52,0,.23,.118,.008,1.07);
    note(pitch*3.64,0,.116,.039,.006,1.04);
    note(pitch*1.51,.052+.006*take,.153,.045,.009,1.13);
  }else if(mega){
    note(pitch,0,.39,.15,.009,1.04);
    note(pitch*2.67,0,.145,.055,.006);
    note(pitch*.5,.007,.32,.068,.011,1.18);
    note(pitch*1.5,.098,.28,.024,.021);
  }else{
    note(pitch,0,.48,.134,.013,1.026);
    note(pitch*2.013,0,.29,.037,.009);
    note(pitch*3.03,0,.164,.017,.007);
    note(pitch*.5,.003,.198,.087,.008,1.36);
  }
  if(win||zone){
    const chord=win?[1.25,1.5,2]:[1.5];
    chord.forEach((interval,i)=>{
      const at=.127+i*.117;
      note(pitch*interval,at,.59,.097,.022);
      note(pitch*interval*.5,at+.013,.72,.047,.03);
    });
  }
}

function rules(game){
  const four=game==='four',mega=game==='megatris';
  const example=(marks,line,focus=-1)=>'<div class="ln-example" dir="ltr" aria-hidden="true">'+
    list(marks.length,i=>'<i class="'+(line.includes(i)?'ln-won':i===focus?'ln-focus':'')+'">'+
      symbol(marks[i],four)+'</i>')+'</div>';
  const row=figures=>'<div class="ln-diagrams" dir="ltr">'+figures+'</div>';
  const point=key=>'<p>'+L(key)+'</p>';
  let guide;
  if(four){
    const pieces=[null,null,null,0,null,null,0,1,null,0,1,1,0,1,0,1];
    guide=point('lnDrop')+row(example(pieces,[3,6,9,12]))+point('lnFour');
  }else if(!mega){
    guide=point('lnPick')+row(example([1,0,1,null,0,1,null,0,null],[1,4,7])+example([0,1,null,1,0,null,null,null,0],[0,4,8]))+point('lnTris');
  }else{
    const mini=example([null,null,0,1,null,null,null,null,null],[],2);
    const target=example(Array(9).fill(null),[],2);
    guide=point('lnMega')+row(example([1,0,1,null,0,1,null,0,null],[1,4,7])+icon('arrow',21)+
      example([0,1,null,1,0,null,null,null,0],[0,4,8]))+
      point('lnRoute')+row(mini+icon('arrow',21)+target)+point('lnExample')+point('lnClosed');
  }
  openGuide(game,null,'<article class="ln-rules">'+guide+point('lnDraw')+'</article>');
  dialog.scrollTop=0;
}

export function linesScreen(game){
  const [,join,code]=location.hash.slice(1).split('/'),invitation=join==='join'?code:null;
  const four=game==='four',mega=game==='megatris',reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const preferred=+read(game+'.level','1');
  let level=normalizeLinesLevel(game,preferred),nickname=read('cards.nickname','');
  const net=tableNetwork(c);
  let alive=true,session,view=null,signature=null,busy=false,error='';
  let zoom=null,lockUntil=0;
  const owns=()=>view.me===view.host;
  const mine=()=>!view.pendingMove&&view.me===view.board?.turn&&!view.board?.result;
  const name=i=>view.mode==='local'?t('player',{n:i+1}):i===view.board.you?c('me'):
    view.seats.find(p=>p.id===view.board.players[i])?.name||c('bot');
  function head(){
    if(!view)return '';
    return '<header class="ln-head"><a href="#home" aria-label="Lunaria Arcade · '+L('home')+'">'+
      '<img src="./art/mark.svg" alt="" width="34" height="34" draggable="false"></a><h1>'+L(game)+'</h1>'+
      tool('rules',t('rules'),'info')+(view?tool('leave',c(owns()&&view.mode==='host'?'close':'leave'),'close'):
      tool('settings',t('settings'),'settings'))+'</header>';
  }
  function entry(){

    let body;
    if(net.selected||invitation){
      body='<label class="ln-field">'+safe(c('name'))+'<input autocomplete="nickname" data-nick maxlength="24" placeholder="Luna" value="'+safe(nickname)+'"></label>'+
        (invitation?action('join',c('join'),'people','ln-accent'):
          '<p>'+safe(net.help)+'</p>'+
          (net.canHost?action('host',net.host,'wifi','ln-accent'):'')+action(net.action,net.join,'people')+action('back',t('back'),'back','ln-plain'));
    }else{
      // Five translated names cannot fit side by side on a narrow phone.
      // Keep the full active name above five large, individually labelled discs.
      const current=four?'<span aria-live="polite">'+L('level'+(level+1))+'</span>':'';
      body='<div class="ln-levels"><h2><span id="ln-difficulty">'+L('difficulty')+'</span>'+current+'</h2>'+
        '<div role="group" aria-labelledby="ln-difficulty">'+list(linesLevelCount(game),i=>{
          const title=L('level'+(i+1));
          const attrs=four?' aria-label="'+(i+1)+' · '+title+'" title="'+title+'"':'';
          return '<button type="button" data-ln-level="'+i+'" aria-pressed="'+(level===i)+'"'+attrs+'>'+
            (four?'<span>'+(i+1)+'</span>':title)+'</button>';
        })+'</div></div>'+
        action('solo',c('solo'),'stars','ln-accent')+action('local',t('nvLocal'),'people')+action('wifi',net.title,'wifi');
    }
    return gameEntry(game,body,'data-ln="rules"',{classes:'ln-options'});
  }
  function waiting(v){
    const link=owns()&&v.invite?'<label class="ln-field">'+safe(c('address'))+
      '<input data-inv readonly dir="ltr" value="'+safe(v.invite)+'"></label><div class="ln-pair">'+action('copy',t('copy'))+
      ((globalThis.LunariaInvites||navigator.share)?action('share',t('share')):'')+'</div>':nearbyLobby(v);
    return '<div class="ln-lobby"><h2>'+safe(c('lobby'))+'</h2><p>'+safe(v.seats.map(p=>p.name).join(' · ')||c('wait'))+'</p>'+link+
      (owns()?action('start',c('start'),'play','ln-accent',v.seats.length!==2):'<p role="status">'+safe(c('wait'))+'…</p>')+'</div>';
  }
  function players(b){
    const turn=b.players.indexOf(b.turn);
    return '<div class="ln-players" dir="ltr">'+list(2,i=>{
      const active=turn===i&&!b.result,winner=b.result?.winner===i;
      const difficulty=view.mode==='solo'&&i!==b.you?'<small>'+L('level'+(b.level+1))+'</small>':'';
      return '<div class="ln-player '+side(i)+(active||winner?' ln-active':'')+'">'+symbol(i,four)+
        '<bdi>'+safe(name(i))+difficulty+'</bdi>'+(mega?'<b>'+b.zones.filter(z=>z===i).length+'</b>':'')+'</div>';
    })+'</div>';
  }
  function presence(){
    if(!['host','guest'].includes(view.mode))return '';
    const away=view.seats.find(p=>!p.bot&&p.id!==view.me&&!p.online);
    return !away?'':'<div class="ln-error" role="status">'+L(away.left?'duLeft':'wifiRetry')+
      (away.left&&owns()?action('reopen',t('duReopen')):'')+'</div>';
  }
  function portrait(b){
    const turn=b.players.indexOf(b.turn);
    const stage=b.result?sideResult(c,view,b.result.winner,name):
      view.pendingMove?c('pending'):view.mode!=='local'&&mine()?c('yourTurn'):c('turn',{name:name(turn)});
    const moveNumber=b.cells.filter(x=>x!=null).length;
    return players(b)+'<div class="ln-status"><strong role="status">'+safe(stage)+'</strong>'+
      '<span>'+L('prMoves')+' · '+moveNumber+'</span></div>';
  }
  function grid(b){
    const legal=new Set(mine()?b.moves:[]);
    const check=i=>legal.has(i)?'':' disabled';
    const mark=i=>(b.last===i?' ln-last':'')+(b.result?.line.includes(i)&&!mega?' ln-won':'');
    if(four){
      const cols=list(7,col=>{
        const cells=list(6,row=>{
          const i=row*7+col;
          return '<span class="ln-hole'+mark(i)+'">'+symbol(b.cells[i],true)+'</span>';
        });
        return '<button type="button" class="ln-column" data-ln-play="'+col+'" aria-label="'+
          L('clColumn')+' '+(col+1)+'"'+check(col)+'>'+icon('down',18)+cells+'</button>';
      });
      return '<div class="ln-board ln-drop" dir="ltr">'+cols+'</div>';
    }
    function mini(zone){
      const closed=b.zones[zone]!=null,active=mega&&!closed&&!b.result&&(b.forced==null||b.forced===zone);
      const classes='ln-mini'+(active?' ln-open':'')+(b.forced===zone?' ln-forced':'')+(closed?' ln-taken':'')+
        (mega&&b.result?.line.includes(zone)?' ln-won':'');
      const cells=list(9,j=>{
        const i=9*zone+j,s=b.cells[i];
        const description=(mega?t('sdkSize')+' '+(zone+1)+' · ':'')+coord(j)+(s!=null?' · '+name(s):'');
        return '<button type="button" class="ln-cell'+mark(i)+'" data-ln-play="'+i+'" aria-label="'+safe(description)+'"'+check(i)+'>'+symbol(s)+'</button>';
      });
      const who=b.zones[zone];
      const overlay=!closed?'':'<span class="ln-overlay" role="img" aria-label="'+L('sdkSize')+' '+(zone+1)+' · '+
        safe(sideResult(c,view,who===2?null:who,name))+'">'+symbol(who)+'</span>';
      return '<div class="'+classes+'">'+cells+overlay+'</div>';
    }
    if(!mega||zoom!=null)return '<div class="ln-board ln-tris" dir="ltr">'+mini(zoom??0)+'</div>';
    return '<div class="ln-board ln-mega" dir="ltr">'+list(9,mini)+'</div>';
  }
  function foot(b){
    if(b.result)return owns()?action('rematch',c('rematch'),'restart','ln-accent'):'<p class="ln-tip">'+safe(c('wait'))+'…</p>';
    if(!mega)return '<p class="ln-tip">'+L(four?'lnDrop':'lnPick')+'</p>';
    const active=zoom??b.forced;
    const tracker='<span class="ln-track" dir="ltr" aria-hidden="true">'+list(9,i=>
      '<i class="'+(active===i?'ln-here':b.zones[i]!=null?'ln-done':'')+'"></i>')+'</span>';
    return '<div class="ln-hint">'+tracker+'<span>'+(active==null?L('lnAny'):L('sdkSize')+' '+(active+1))+'</span>'+
      (mine()?action('zoom',t(zoom!=null?'zoomOut':'zoomIn'),zoom!=null?'minus':'plus'):'')+'</div>';
  }
  function draw(){
    if(!alive)return;
    const prev=document.activeElement,focusKey=prev?.matches(':focus-visible')&&
      ['data-ln','data-ln-play','data-ln-level'].find(k=>prev.hasAttribute(k));
    const b=view?.board;
    const body=!view?entry():!b?waiting(view):presence()+
      '<section class="ln-game"><div class="ln-caption">'+portrait(b)+'</div>'+grid(b)+
      '<div class="ln-bottom">'+foot(b)+'</div></section>';
    root.innerHTML='<div class="ln-room">'+head()+(error?'<p role="status" class="ln-error">'+safe(error)+'</p>':'')+body+'</div>';
    if(focusKey){
      const sel='['+focusKey+'="'+CSS.escape(prev.getAttribute(focusKey))+'"]:enabled';
      (root.querySelector(sel)||root.querySelector('[data-ln-play]:enabled,[data-ln="rematch"]'))?.focus({preventScroll:true});
    }
  }
  function message(err){
    if(!err)return '';
    if(err==='minSeats')return c('minSeats');
    if(err==='room-full'||err==='already-started')return t('duFull');
    if(err==='room-closed'||err==='wrong-seat')return t('wifiExpired');
    if(err==='wifi-unavailable')return t('nvWifiOff');
    if(view&&['host','guest'].includes(view.mode))return t('wifiRetry');
    return c('offline');
  }
  function changed(next,problem){
    const key=JSON.stringify([next,problem]);
    if(!alive||key===signature)return;
    const b=next?.board,old=view?.board;
    const added=b&&old&&b.last!=null&&old.last!==b.last;
    if(!b||view?.rev!==next.rev||next.pendingMove)zoom=null;
    signature=key;view=next;error=nearbyError(problem)??message(problem);draw();
    if(!added){if(!b||b.last==null)lockUntil=0;return;}
    const last=root.querySelector('.ln-last .ln-disc,.ln-last .ln-symbol');
    const row=Math.floor(b.last/7);
    const duration=reduced.matches?0:four?220+row*43:225;
    if(last&&duration){
      if(four){
        const distance=last.getBoundingClientRect().top-root.querySelector('.ln-drop').getBoundingClientRect().top+last.getBoundingClientRect().height;
        last.animate([{transform:'translateY(-'+distance+'px)',easing:'ease-in',offset:0},
          {transform:'translateY(0)',offset:.79},{transform:'translateY(-9%)',offset:.90},{transform:'translateY(0)',offset:1}],{duration});
      }else last.animate([{transform:'scale(.64)',opacity:.15},{transform:'scale(1.05)',opacity:1},{transform:'scale(1)'}],
        {duration,easing:'ease-out'});
    }
    if(view.mode==='local'&&!b.result)lockUntil=performance.now()+Math.max(145,duration*.8);
    const zoneIndex=Math.floor(b.last/9);
    const zone=mega&&old.zones[zoneIndex]==null&&b.zones[zoneIndex]===b.cells[b.last];
    if(!reduced.matches){
      if(zone)last?.closest('.ln-mini')?.querySelector('.ln-overlay')?.animate([
        {opacity:0,transform:'scale(.64)'},{opacity:1,transform:'scale(1)'}
      ],{delay:95,duration:265,easing:'ease-out',fill:'backwards'});
      if(b.result?.winner!=null){
        root.querySelectorAll('.ln-won').forEach((el,i)=>el.animate([
          {filter:'brightness(1)'},{filter:'brightness(1.34)'},{filter:'brightness(1)'}
        ],{delay:duration+72*i,duration:408,easing:'ease-in-out'}));
      }
    }
    const pan=four?(b.last%7-3)/3:mega?((zoneIndex%3-1)*3+b.last%3-1)/4:b.last%3-1;
    playLines(game,b.cells[b.last],b.result?.winner!=null,four?duration*.00079:0,{pan,zone});
  }
  function leave(){
    const panel=openSheet(c('confirmLeave'),'<div class="ln-pair">'+action('no',t('cancel'))+action('yes',c('yes'),'','ln-accent')+'</div>');
    panel.querySelector('[data-ln=no]').onclick=()=>dialog.close();
    panel.querySelector('[data-ln=yes]').onclick=async()=>{
      dialog.close();net.reset();await session.command('leave');if(invitation)location.hash='#home';
    };
  }
  function zoomBoard(b){
    if(zoom!=null){zoom=null;draw();return;}
    if(b.forced!=null){zoom=b.forced;draw();return;}
    const current=view.rev;
    const items=list(9,i=>'<button type="button" data-zoom-zone="'+i+'" aria-label="'+L('sdkSize')+' '+(i+1)+'" '+
      (b.zones[i]!=null?'disabled':'')+'>'+(b.zones[i]==null?i+1:symbol(b.zones[i]))+'</button>');
    const area=openSheet(t('zoomIn'),'<div class="ln-zoom" dir="ltr">'+items+'</div>');
    area.querySelector('.ln-zoom').onclick=e=>{
      const choice=e.target.closest('[data-zoom-zone]');if(!choice||choice.disabled)return;
      dialog.close();
      if(view?.rev===current&&mine()){zoom=Number(choice.dataset.zoomZone);draw();}
    };
  }
  async function click(e){
    const btn=e.target.closest('button');
    if(!btn||btn.disabled||busy)return;
    const k=btn.dataset.ln,b=view?.board;
    if(btn.hasAttribute('data-ln-level')){
      level=normalizeLinesLevel(game,+btn.dataset.lnLevel);
      save(game+'.level',String(level));
      for(const option of root.querySelectorAll('[data-ln-level]'))option.setAttribute('aria-pressed',String(option===btn));
      const title=root.querySelector('.ln-levels [aria-live]');
      if(title)title.textContent=t('level'+(level+1));
      return;}
    if(k==='rules'){rules(game);return;}
    if(k==='settings'){document.getElementById('settings').click();return;}
    if(k==='back'){net.reset();error='';signature=null;draw();return;}
    if(k==='paste'){pasteInvite();return;}
    if(k==='leave'){leave();return;}
    if(k==='zoom'&&b&&mine()){zoomBoard(b);return;}
    if(k==='copy'){
      const input=root.querySelector('[data-inv]');
      try{await navigator.clipboard.writeText(input.value);btn.textContent=c('copied');}
      catch{input.select();if(document.execCommand('copy'))btn.textContent=c('copied');}
      return;
    }
    if(k==='share'){await shareInvite(view.invite).catch(()=>{});return;}
    busy=true;
    try{
      if(k==='wifi'){if(await net.choose())draw();return;}
      if(['solo','local','host','join'].includes(k)){
        nickname=(root.querySelector('[data-nick]')?.value??nickname).trim().slice(0,24);
        if(nickname)save('cards.nickname',nickname);
        await session.start(k==='join'?'guest':k,nickname||'Luna',k==='solo'?1:0,{...net.options,level});
      }else if(['start','rematch','reopen'].includes(k))await session.command(k,null,view.rev);
      else if(btn.hasAttribute('data-ln-play')&&b&&mine()&&performance.now()>=lockUntil){
        const index=+btn.dataset.lnPlay;
        if(b.moves.includes(index))await session.command('move',{type:'play',index},view.rev);
      }
    }finally{busy=false;}
  }
  session=openCards(game,invitation,changed);changed(session.view(),'');
  root.addEventListener('click',click);
  return ()=>{alive=false;root.removeEventListener('click',click);session.dispose();stopGameSounds(soundGroup(game));};
}
