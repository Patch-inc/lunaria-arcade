import {openGuide} from './guide-shell.mjs';
import {t,safe,dialog} from './ui.mjs';
import {cardFace} from './card-faces.mjs';

// The examples use the same zero-based card ids as the Hold’em engine.
export const holdemHands=[
  [35,36,37,38,26], [12,25,38,51,6], [12,25,38,39,26],
  [26,35,32,31,28], [5,19,33,47,9], [10,23,36,7,17],
  [0,39,8,21,6], [12,25,11,7,4], [39,11,23,7,17]
];
export const example={private:[12,26],common:[25,38,39,6,16]};
export function holdemGuide(c){
  const cards=(list,mark=false)=>'<span class="tx-cards" dir="ltr">'+list.map((id,n)=>
    '<span class="'+(mark&&!holdemHands[2].includes(id)?'tx-unused':'')+'">'+cardFace(id,n)+'</span>').join('')+'</span>';
  const p=key=>'<p>'+safe(t(key))+'</p>';
  const section=(name,body)=>'<section><h3>'+safe(name)+'</h3>'+body+'</section>';
  const board='<div class="tx-deal">'+
    '<div><b>'+safe(c('yours'))+'</b>'+cards(example.private)+'</div><div><b>'+safe(c('publicCards'))+'</b>'+cards(example.common,true)+'</div></div>';
  const rankList=holdemHands.map((hand,i)=>'<li><b>'+(i+1)+' · '+safe(c('rank'+(8-i)))+'</b>'+cards(hand)+'</li>').join('');
  const revealed=[['',''],['♦','♥','♠'],['♣'],['♦']];
  const streets=['preflop','flop','turnCard','river'].map((key,i)=>'<li><b>'+safe(c(key))+'</b>'+
    '<span dir="ltr" aria-label="'+revealed[i].length+'">'+revealed[i].map(s=>'<i aria-hidden="true" class="'+
    (s==='♦'||s==='♥'?'hearts':'')+'">'+s+'</i>').join('')+'</span></li>').join('');
  const out=openGuide('poker',null,'<article class="tx-guide">'+
    '<section>'+p('txAim')+board+p('txExample')+'</section>'+
    section(c('blinds'),'<ol class="tx-streets">'+streets+'</ol>'+p('txDeal'))+
    section(['check','call','fold'].map(k=>c(k)).join(' · '),p('txCheck'))+
    section(c('raise'),p('txRaise'))+section(c('allin'),p('txAll'))+
    section(t('txOrder'),'<ol class="tx-hands">'+rankList+'</ol>'+p('txTie'))+
    section(c('stakes'),'<p>'+safe(c('rulePK'))+'</p>')+
    '<button type="button" class="primary" data-tx-close>'+safe(t('close'))+'</button></article>');
  dialog.scrollTop=0;
  out.querySelector('[data-tx-close]').onclick=()=>dialog.close();
}
