import {openGuide} from './guide-shell.mjs';
import {safe,t,locale,icon,openSheet} from './ui.mjs';
import {cardFace} from './card-faces.mjs';
import {bjValue} from './blackjack.mjs';
import {pokerRecap,blackjackRecap,bjExamples} from './casino-recap.mjs';
import {casinoWords} from './casino-tips.mjs';

export const recapLabel=()=>casinoWords(locale)[0];
const n=value=>Number(value).toLocaleString(locale);
const delta=value=>(value>0?'+':'')+n(value);
const cards=(list,marked=[])=>'<div class="cg-fan" dir="ltr">'+list.map((id,i)=>
  '<span'+(marked.includes(id)?' class="cg-used"':'')+'>'+cardFace(id,i)+'</span>').join('')+'</div>';
const line=(name,value='')=>'<div class="cg-line"><bdi>'+safe(name)+'</bdi><strong>'+safe(value)+'</strong></div>';
const label=(title,body)=>'<div class="cg-field"><span>'+safe(title)+'</span>'+body+'</div>';
const section=(body,kind='')=>'<section class="cg-box '+kind+'">'+body+'</section>';

function texas(recap,c,name){
  const [,hole,best]=casinoWords(locale);
  const community=recap.common.length?section(line(c('publicCards'))+cards(recap.common),'cg-house'):'';
  return community+recap.rows.map(row=>{
    const won=row.award?n(row.award)+' '+c('chips'):'';
    const result=row.best?'<p>'+safe(c('rank'+row.best.category))+'</p>'+
      '<div class="cg-compare">'+label(hole,cards(row.hole,row.best.cards))+
      label(best,cards(row.best.cards,row.hole))+'</div>':recap.contested?'':'<p>'+safe(c('foldEnd'))+'</p>';
    return section(line(name(row.id),won)+result,row.award?'cg-paid':'');
  }).join('');
}

function blackjack(recap,c,name){
  return section(line(c('dealer'),n(recap.total))+cards(recap.dealer),'cg-house')+
    recap.rows.map(row=>section(line(name(row.id),delta(row.delta))+
      row.hands.map((h,i)=>{
        const title=(row.hands.length>1?c('splitNumber',{n:i+1,count:row.hands.length})+' · ':'')+n(h.total)+(h.stake===2?' ×2':'');
        const result=c(h.result)+(row.hands.length>1?' '+delta(h.points):'');
        return '<div class="cg-bj-hand">'+line(title,result)+cards(h.cards)+'</div>';
      }).join('')+'<p>'+safe(c('points'))+' · '+n(row.score)+'</p>',row.delta>0?'cg-paid':'' )).join('');
}

export function reviewHand(view,pk,c){
  const b=view?.board;
  const recap=pk?pokerRecap(b):blackjackRecap(b);
  if(!recap)return;
  const name=id=>id===view.me?c('me'):view.seats.find(p=>p.id===id)?.name||c('gone');
  recap.rows.sort((a,b)=>Number(a.id===view.me)-Number(b.id===view.me));
  const content=pk?texas(recap,c,name):blackjack(recap,c,name);
  openSheet(c('hand',{n:b.round}),'<article class="cg-guide cg-recap '+(pk?'cg-poker':'')+'">'+content+'</article>');
}

function exampleFrame(example,end){
  return (end?example.after:example.before).map(hand=>{
    const total=bjValue(hand.filter(x=>x!=null)).total;
    return '<div>'+cards(hand)+'<strong>'+total+'</strong></div>';
  }).join('');
}

export function blackjackGuide(c){
  const tips=casinoWords(locale);
  const intro='<p>'+safe(tips[3])+'</p>'+
    section(line(c('blackjack'),'3 ∶ 2')+cards([26,51])+'<p dir="ltr">A = 1 / 11 · J, Q, K = 10</p>','cg-house');
  const demos=bjExamples.map((example,i)=>{
    const heading=example.key==='dealer'?c('stand')+' · '+c('dealer'):c(example.key);
    return section(line(heading,['17 → 16','11 → 21 ×2','16 → 11 / 18','6 → 16 → 18'][i])+
      '<div class="cg-demo" aria-live="polite" dir="ltr">'+exampleFrame(example,false)+'</div>'+
      '<p>'+safe(tips[i+4])+'</p><button class="cg-demo-play" type="button">'+icon('play',18)+safe(t('bgDemo'))+'</button>');
  }).join('');
  const panel=openGuide('blackjack',null,'<article class="cg-guide">'+intro+demos+'<p>'+safe(c('ruleBJ'))+'</p></article>');
  panel.querySelectorAll('.cg-demo-play').forEach((button,i)=>{
    const frame=button.parentElement.querySelector('.cg-demo');
    const example=bjExamples[i];
    let last=false;
    button.onclick=()=>{
      const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof frame.animate==='function';
      const end=motion||!last;
      frame.innerHTML=exampleFrame(example,end);
      if(motion){
        let index=0;
        for(const card of frame.querySelectorAll('.ct-card')){
          const id=Number(card.dataset.tile.split('-')[0]);
          if(!example.before.flat().includes(id)){
            const flip=example.key==='dealer'&&!index;
            card.animate([{transform:flip?'rotateY(90deg)':'translate(42%,-26%) rotate(9deg)',opacity:0},{transform:'none',opacity:1}],
              {duration:440,delay:index++*350,easing:'ease-out',fill:'backwards'});
          }
        }
      }
      last=end;
      button.innerHTML=icon(end?'restart':'play',18)+safe(t(end?'bgAgain':'bgDemo'));
    };
  });
}
