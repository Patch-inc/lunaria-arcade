import {openGuide} from './guide-shell.mjs';
import {t,safe,locale,icon} from './ui.mjs';
import {cardText} from './cards-i18n.mjs';
import {examples,lessons} from './meld-examples.mjs';
import {meldTip} from './meld-tips.mjs';

const label=key=>safe(t(key));
const paragraph=key=>'<p>'+label(key)+'</p>';
const heading=key=>'<h3>'+label(key)+'</h3>';
const suits=['♣','♦','♥','♠'];
const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];

function face(id,game,lit){
  const card=game==='canasta'?id%54:id;
  const joker=card>=52;
  const suit=suits[Math.floor(card/13)];
  const red=suit==='♥'||suit==='♦';
  return '<span class="mg-card'+(red?' mg-red':'')+(lit?' mg-lit':'')+'" data-card="'+id+'">'+
    (joker?'<b aria-label="'+label('brJoker')+'">★</b>':'<b>'+ranks[card%13]+'</b><i>'+suit+'</i>')+'</span>';
}

function frame(key,game,end){
  const {before,after}=examples[key];
  const played=before.at(-1).flat();
  return (end?after:before).map(row=>'<div class="mg-row">'+row.map(group=>
    '<div class="mg-group">'+group.map(id=>face(id,game,before.length>1&&played.includes(id))).join('')+'</div>'
  ).join('')+'</div>').join('');
}

function demo(key,game,title){
  const size=examples[key].before.length;
  return '<figure class="mg-demo" data-move="'+key+'">'+
    '<figcaption><strong>'+label(title)+'</strong><span dir="ltr">'+safe(examples[key].value)+'</span></figcaption>'+
    '<div class="mg-stage mg-rows-'+size+'" dir="ltr">'+frame(key,game,false)+'</div>'+
    '<p>'+safe(meldTip(locale,key))+'</p>'+
    '<button type="button" class="mg-play">'+icon('play',18)+label('bgDemo')+'</button></figure>';
}

// Keep the table height constant so that the button does not jump under the finger.
// Measure both arrangements in-place, then animate each physical card only.
function wire(figure,game){
  const key=figure.dataset.move;
  const stage=figure.querySelector('.mg-stage');
  const button=figure.querySelector('.mg-play');
  let done=false;
  button.onclick=()=>{
    const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof stage.animate==='function';
    const positions=new Map();
    if(motion){
      if(done)stage.innerHTML=frame(key,game,false);
      for(const card of stage.querySelectorAll('.mg-card'))positions.set(card.dataset.card,card.getBoundingClientRect());
    }
    // With reduced motion a second tap returns to the original hand.
    const end=motion||!done;
    stage.innerHTML=frame(key,game,end);
    if(motion){
      for(const card of stage.querySelectorAll('.mg-card')){
        const from=positions.get(card.dataset.card),to=card.getBoundingClientRect();
        const transform='translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px)';
        card.animate([{transform},{transform,offset:done?.26:.12},{transform:'none'}],
          {duration:done?1100:870,easing:'ease-in-out'});
      }
    }
    done=end;
    button.innerHTML=done?icon('restart',17)+label('bgAgain'):icon('play',18)+label('bgDemo');
  };
}

export function meldGuide(game,variant){
  const [first,second,third]=lessons[game];
  const points='<h3>'+safe(cardText(locale,'points'))+'</h3>';
  let content='';
  if(game==='burraco'){
    const intl=variant==='international';
    content=paragraph(intl?'brIntlNote':'brClassicNote')+
      demo(first,game,'brPlay')+paragraph('brRules')+
      demo(second,game,'brClean')+heading('brFinish')+paragraph('brEndRules')+
      demo(third,game,'brDirty')+heading('brIntl')+paragraph('brIntlRules')+
      points+paragraph('brScore')+'<p class="mg-values" dir="ltr">3–7 = 5 · 8–K = 10 · A = 15 · 2 = 20 · '+label('brJoker')+' = 30</p>'+
      '<p><b>'+label(intl?'brClassic':'brIntl')+'</b> · '+label(intl?'brClassicNote':'brIntlNote')+'</p>';
  }else if(game==='canasta'){
    content=paragraph(variant===4?'caDuo':'caSolo')+
      demo(first,game,'caMin')+paragraph('caRules')+paragraph('caSets')+
      demo(second,game,'caFrozen')+paragraph('caPile')+
      demo(third,game,'caMixed')+heading('brFinish')+paragraph('caEnd')+
      points+paragraph('caScore')+'<p class="mg-values" dir="ltr">3–7 = 5 · 8–K = 10 · A, 2 = 20 · '+label('brJoker')+' = 50</p>';
  }else{
    const scala=game==='scala40',mach=game==='machiavelli';
    content=paragraph(mach?'rmMach':scala?'rmScala':'rmRummy')+
      (scala?demo(first,game,'caMin')+paragraph('rmDiscardLocked'):'')+
      demo(scala?second:first,game,'brPlay')+paragraph('rmGroups')+
      demo(scala?third:second,game,mach?'brLink':'brJoker')+
      paragraph(mach?'rmEdit':'rmAttach')+(mach?'':points+paragraph('rmPoints'));
  }
  const panel=openGuide(game,null,'<article class="mg-guide" data-game="'+game+'">'+content+'</article>');
  for(const figure of panel.querySelectorAll('.mg-demo'))wire(figure,game);
}
