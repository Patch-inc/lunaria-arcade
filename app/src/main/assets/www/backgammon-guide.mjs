import {gameEntry} from './arcade-covers.mjs';
import {openGuide} from './guide-shell.mjs';
import {botPicker} from './bot-picker.mjs';
import {root,t,safe,icon,read,save,dialog} from './ui.mjs';
import {dieCube} from './backgammon-dice.mjs';
import {lessons} from './backgammon-lessons.mjs';
import {routeMap,lessonMap,playLesson} from './backgammon-diagrams.mjs';

const label=side=>safe(t(side?'chBlack':'chWhite'));
const dot=side=>'<i aria-hidden="true" class="du-player-dot '+(side?'dark':'ivory')+'"></i>';
const name=side=>'<span class="bg-player">'+dot(side)+label(side)+'</span>';
const die=(n,i)=>'<span class="du-die" style="--lean:'+(i?9:-8)+'deg" aria-hidden="true">'+
  '<span class="du-die-shadow"></span>'+dieCube(n)+'</span>';
const hint=key=>'<p>'+safe(t(key,{bar:t('duBar'),off:t('duOff')}))+'</p>';
const heading=(step,key)=>'<h3><span aria-hidden="true">'+step+'</span>'+safe(t('bg'+key))+'</h3>';

function guide(side,assigned,shared=false){
  const opener='<div class="bg-opener" dir="ltr">'+[2,5].map((n,i)=>
    '<span class="bg-roll-sample" aria-label="'+label(i)+' · '+n+'">'+name(i)+die(n,i)+
    (n===5?icon('check',19):'')+'</span>').join('')+'</div>';
  const diagrams=lessons.map((scene,i)=>{
    const key='bg'+scene.id;
    return '<section>'+heading(i+3,scene.id)+
      '<button class="bg-example" type="button" data-example="'+i+'">'+lessonMap(scene,side)+
      '<span class="bg-playbar"><span class="bg-mini-dice" dir="ltr">'+scene.dice.map(die).join('')+'</span>'+
      '<span class="bg-cta">'+icon('play',18)+safe(t('bgDemo'))+'</span></span></button>'+hint(key+'Text')+'</section>';
  }).join('');
  const panel=openGuide('backgammon',null,'<article class="bg-guide">'+
    (shared?'<div class="bg-shared-key">'+[side,1-side].map((s,i)=>'<div>'+safe(t('player',{n:i+1}))+name(s)+'</div>').join('')+'</div>':
    assigned?'<div class="bg-legend">'+safe(t('bgSide'))+name(side)+'</div>':hint('bgHostSide'))+
    '<section>'+heading(1,'Route')+routeMap(side)+hint(shared?'bgLocalRoute':'bgRouteText')+'</section>'+
    '<section>'+heading(2,'Open')+opener+hint('bgOpenText')+'</section>'+diagrams+
    '<section>'+heading(8,'Score')+hint('bgScoreText')+'</section>'+
    '<button type="button" class="bg-done">'+safe(t('close'))+'</button></article>');
  dialog.scrollTop=0;
  panel.querySelector('.bg-done').onclick=()=>dialog.close();
  for(const button of panel.querySelectorAll('[data-example]')){
    const scene=lessons[+button.dataset.example];
    const describe=key=>button.setAttribute('aria-label',t(key)+' · '+t('bg'+scene.id));
    describe('bgDemo');
    button.onclick=async()=>{
      if(button.getAttribute('aria-busy')==='true')return;
      await playLesson(button,scene);
      describe('bgAgain');
      button.querySelector('.bg-cta').innerHTML=icon('restart',17)+safe(t('bgAgain'));
    };
  }
}

export function backgammonPanel(c){
  let side=Number(read('backgammon.side')==='1');
  const action=(key,title,symbol,main=false)=>'<button type="button" class="bg-action '+(main?'primary':'secondary')+
    '" data-du="'+key+'">'+icon(symbol,20)+safe(title)+'</button>';
  function colors(){
    return '<div class="bg-choice" role="group" aria-labelledby="bg-color"><strong id="bg-color">'+safe(t('bgSide'))+'</strong>'+
      '<div>'+[0,1].map(n=>'<button type="button" aria-pressed="'+(side===n)+'" data-side="'+n+'">'+
      name(n)+icon('check',18)+'</button>').join('')+'</div></div>';
  }
  function lobby({net,invite,nickname}){
    const nick='<label class="du-link">'+safe(c('name'))+'<input data-nick maxlength="24" autocomplete="nickname" placeholder="Luna" value="'+safe(nickname)+'"></label>';
    let body;
    if(invite){
      body=hint('bgHostSide')+nick+action('join',c('join'),'wifi',true);
    }else if(net.selected){
      body=(net.canHost?colors():'')+hint('bgHostSide')+nick+'<p>'+safe(net.help)+'</p>'+
        (net.canHost?action('host',net.host,'wifi',true):'')+action(net.action,net.join,'people')+
        action('network-back',t('back'),'back');
    }else{
      body=colors()+hint('bgFirst')+botPicker('backgammon')+action('solo',c('solo'),'stars',true)+
        action('local',t('nvLocal'),'people')+action('wifi',net.title,'wifi');
    }
    return gameEntry('backgammon',body,'data-du="rules"',{classes:'bg-options'});
  }
  function select(btn){
    if(!btn.hasAttribute('data-side'))return false;
    side=Number(btn.dataset.side==='1');
    save('backgammon.side',String(side));
    // Keep focus and any nickname already entered in the Wi-Fi form.
    for(const choice of btn.parentElement.querySelectorAll('[data-side]')){
      choice.setAttribute('aria-pressed',String(choice===btn));
    }
    return true;
  }
  function badge(view){
    const assigned=view?.board?.you??view?.bgSide;
    return assigned==null?'':'<div class="bg-legend">'+safe(t('bgSide'))+name(assigned)+'</div>';
  }
  // Track only actual hits, never a restore or a redraw of selected moves.
  function capture(before,after){
    const side=after.bar.findIndex((count,i)=>count===before.bar[i]+1);
    if(side<0||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const sign=side===0?1:-1;
    const point=before.board.findIndex((n,i)=>n===sign&&after.board[i]*sign<0);
    const from=root.querySelector('[data-point="'+point+'"] .du-check')?.getBoundingClientRect();
    if(!from?.width)return;
    return ()=>{
      const piece=root.querySelector('[data-bar-side="'+side+'"] .du-check:last-child');
      if(!piece?.animate)return;
      const to=piece.getBoundingClientRect(),dx=from.x-to.x,dy=from.y-to.y;
      piece.animate([
        {transform:'translate('+dx+'px,'+dy+'px)'},
        {transform:'translate('+dx*.45+'px,'+(dy*.45-15)+'px) scale(1.09)',offset:.47},
        {transform:'translate(0,0)'}
      ],{duration:420,easing:'cubic-bezier(.27,.02,.22,1)'});
    };
  }
  return {lobby,select,badge,capture,options:()=>({black:side===1}),
    rules:(view,invite)=>view?.mode==='local'&&view.board?guide(view.board.players.indexOf('p0'),true,true):
      guide(view?.board?.you??view?.bgSide??(invite?0:side),!invite||view?.bgSide!=null||!!view?.board)};
}
