import {openGuide} from './guide-shell.mjs';
import {t,safe,locale,icon} from './ui.mjs';
import {cardText} from './cards-i18n.mjs';
import {halfValue} from './italian-cards.mjs';
import {snookerInk,snookerKey} from './snooker-colours.mjs';
import {shotTable,spinSurface} from './table-illustrations.mjs';
import {snookerSteps,sevenHand,sevenChoices,playSeven,captureLesson,primeLesson} from './table-lessons.mjs';

const c=k=>safe(cardText(locale,k)),label=k=>safe(t(k));
const copy=(it,en)=>locale==='it'?it:locale==='en'?en:'';
const p=s=>s?'<p>'+safe(s)+'</p>':'';
const caption=s=>'<div class="tg-caption">'+s+'</div>';
const number=(n,title)=>'<h3><span>'+n+'</span>'+safe(title)+'</h3>';
const btn=(action,body,attrs='')=>'<button type="button" data-lesson="'+action+'" '+attrs+'>'+body+'</button>';
const replay=(again=false)=>icon('play',17)+label(again?'bgAgain':'bgDemo');
const math=s=>'<bdi dir="ltr">'+safe(s)+'</bdi>';
const felt=(content,cls='')=>'<div class="tg-felt '+cls+'">'+content+'</div>';
const row=s=>'<div class="tg-row" dir="ltr">'+s+'</div>';
const chip=(color,value)=>'<span class="tg-ball" style="--felt-ball:'+color+'">'+value+'</span>';
function show(game,title,html){
  const sheet=openGuide(game,title,'<article class="tg-guide">'+html+'</article>');
  return sheet.querySelector('.tg-guide');
}
function bindDemo(guide){
  const button=guide.querySelector('[data-lesson="demo"]');
  if(!button)return;
  button.onclick=()=>{
    const scene=guide.querySelector('.tg-scene');
    scene.classList.remove('tg-show');
    void scene.offsetWidth;
    scene.classList.add('tg-show');
    button.innerHTML=replay(true);
  };
}
const demo=()=>btn('demo',replay());
const spin=()=>p(t('spinHelp'))+felt(spinSurface(),'tg-spin-felt');

function colourValue(id){
  const value=id-14;
  return chip(snookerInk(1),1)+' + '+chip(snookerInk(id),value)+' = '+math(1+value);
}
function snookerLesson(){
  const [red,colour,finish,foul,tie]=snookerSteps(locale);
  const colours=[16,17,18,19,20,21];
  const palette=colours.map(id=>btn(id,chip(snookerInk(id),id-14)+'<span>'+label(snookerKey(id))+'</span>',
    'aria-pressed="'+(id===21)+'"')).join('');
  const guide=show('pool',t('snooker'),
    number(1,t('snRed')+' · +1')+p(red)+
    '<div class="tg-scene">'+shotTable('snooker')+demo()+'</div>'+
    number(2,t('snColour'))+p(colour)+
    felt('<div class="tg-palette">'+palette+'</div><div class="tg-score" dir="ltr" role="status">'+colourValue(21)+'</div>')+
    number(3,t('snYellow')+' → '+t('snBlack'))+p(finish)+
    felt(row(colours.map(id=>chip(snookerInk(id),id-14)).join('')))+
    number(4,t('snFrame'))+p(foul)+p(tie)+
    number(5,t('spin'))+spin());
  bindDemo(guide);
  const paletteButtons=guide.querySelectorAll('.tg-palette button');
  for(const button of paletteButtons) button.onclick=()=>{
    for(const choice of paletteButtons)choice.setAttribute('aria-pressed',String(choice===button));
    guide.querySelector('.tg-score').innerHTML=colourValue(+button.dataset.lesson);
  };
}
export function poolGuide(mode){
  if(mode==='snooker')return snookerLesson();
  const free=mode==='practice',eight=mode==='eight';
  const basics=t(free?'practiceText':eight?'rulesEight':'rulesNine');
  const aim=free?t('placeHint')+' '+t('aimHint'):eight?
    copy('Dopo la spaccata, la prima imbucata regolare assegna i gruppi. Quando hai finito il tuo, tocca una buca e mira alla nera. Se entra prima, con fallo o nella buca sbagliata, perdi.',
      'After the break, the first legal pot assigns the groups. Clear yours, then tap a pocket and aim for black. Pot the 8 early, with a foul or in the wrong pocket and you lose.'):
    copy('Qui la 1 è la più bassa rimasta. La bianca colpisce la 1, la 1 spinge la 9 in buca e vinci. Se entra la 9 con un fallo, torna sul tavolo.',
      'The 1 is the lowest ball left here. The cue ball hits the 1 and the 1 knocks the 9 in for the win. If the 9 goes in on a foul, it returns to the table.');
  const symbols=eight?'<div class="tg-groups">'+chip('#eca52b',1)+label('solids')+' <bdi>1–7</bdi></div><div class="tg-groups">'+
      chip('#eca52b',9)+label('stripes')+' <bdi>9–15</bdi></div>':row(chip('#fff9ec','')+' → '+chip('#efb731',1)+' → '+chip('#efb731',9));
  const order=free?'':felt(symbols,eight?'tg-eight':'');
  const common=free?'':number(2,t('breakReady'))+p(t('rulesClub'))+p(copy(
    'Nei tiri successivi colpisci prima una bilia valida. Da quel contatto in poi devi imbucare o mandare almeno una bilia in sponda. Se imbuchi la bianca è fallo.',
    'On later shots hit a legal ball first. Then pot a ball or send at least one ball to a rail. Potting the cue ball is a foul.')||t('foulRail'));
  const guide=show('pool',t(mode),number(1,t('shoot'))+p(basics)+order+p(aim)+
    '<div class="tg-scene">'+shotTable(mode)+demo()+'</div>'+common+number(free?2:3,t('spin'))+spin());
  bindDemo(guide);
}

function amount(units){
  return (units<2?'':String(Math.floor(units/2)))+(units%2?'½':'');
}
const tile=(card,id,n='')=>'<div class="tg-tile">'+card(id)+(n!==''?'<b>'+math(n)+'</b>':'')+'</div>';
function sevenLesson(title,rules,card){
  const wild=copy('Il re di denari è la matta. Da solo vale ½. Con altre carte vale ½ oppure un numero intero da 1 a 7. Il gioco sceglie il valore più favorevole. Con un 3 vale 4, mai 4½.',
    'The king of coins is wild. Alone it counts as ½. With other cards it takes the best value from ½ and whole numbers 1 to 7. It can count as 4, for instance, but never 4½.');
  const sample=(id)=>{
    const total=halfValue([id,9]),first=halfValue([id]);
    return row(tile(card,id,amount(first))+' + '+tile(card,9,amount(total-first))+' = '+math(amount(total)));
  };
  const how=copy('Arriva il più vicino possibile a 7½ senza superarlo. Il banco si ferma a 6 e vince a parità. Prova a fermarti anche tu o scegli una delle due pescate di esempio.',
    'Get as close to 7½ as you can without going over. The bank stands on 6 and wins ties. Try standing or choose either example draw.');
  const guide=show('sette',title,
    number(1,cardText(locale,'hit')+' · '+cardText(locale,'stand'))+
    p(how||rules)+felt('<div class="tg-practice"></div>')+
    number(2,t('duCards'))+
    p(copy('L’asso vale 1. Dal 2 al 7 conta il numero sulla carta. Fante, cavallo e re valgono mezzo punto, con una sola eccezione.',
      'An ace counts as 1. Cards from 2 to 7 count at face value. Jacks, knights and kings count as half a point, with one exception.'))+
    felt(row(tile(card,10,1)+tile(card,6,7)+tile(card,27,'½')+tile(card,38,'½')+tile(card,19,'½')))+
    number(3,t('duKing')+' · '+t('duCoins'))+p(wild)+felt(sample(12)+sample(26),'tg-wild')+
    (how?number(4,t('snFrame'))+p(rules):''));
  const box=guide.querySelector('.tg-practice');
  let hand=sevenHand();
  function draw(){
    const total=halfValue(hand.hands[0]),end=hand.result;
    const headline=c('me')+' · '+math(amount(total))+' <span aria-hidden="true">/</span> '+c('dealer')+' · 6';
    const result=end?(total>15?c('bust')+' · ':'')+(end.winner===0?c('me'):c('dealer'))+' +1':'';
    const buttons=end?btn('reset',label('prRestart')):sevenChoices(hand).map(id=>
      id===null?btn('hold',c('stand')):btn(id,c('hit')+' '+math('+'+amount(halfValue([id]))))).join('');
    box.innerHTML='<div role="status">'+caption(headline)+row(hand.hands[0].map(id=>tile(card,id)).join('')+
      '<span class="tg-split"></span>'+tile(card,25))+(result?caption(result):'')+'</div>'+
      '<div class="tg-options">'+buttons+'</div>';
  }
  box.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const id=button.dataset.lesson;
    if(id==='reset')hand=sevenHand();
    else playSeven(hand,id==='hold'?null:+id);
    draw();
    box.querySelector('button').focus({preventScroll:true});
  };
  draw();
}
function scopaLesson(title,rules,card,game,seats){
  const example=copy('Giochi il 7 di bastoni. Se sul tavolo c’è un 7 devi prendere quello, anche se vedi un 3 e un 4. Prova poi senza il 7 sul tavolo.',
    'You play the 7 of clubs. If a 7 is on the table, you must take it, even if a 3 and a 4 are also there. Then try without the 7 on the table.');
  const deal=game==='scopa'&&seats===2?copy('Partite con 3 carte a testa e 4 scoperte sul tavolo. Finite le carte in mano, ne ricevete altre 3 finché il mazzo è esaurito.',
    'Start with three cards each and four face up on the table. Whenever both hands are empty, deal three more each until the deck runs out.'):'';
  const extra=game==='scopa'&&seats===2?copy('Se non puoi prendere, lasci la carta sul tavolo. Le carte rimaste alla fine vanno a chi ha fatto l’ultima presa.',
    'If you cannot capture, leave the card on the table. Whoever made the last capture takes the leftovers.'):'';
  const prime=primeLesson();
  const values=prime.cards.map((id,i)=>tile(card,id,prime.values[i])).join(' + ');
  const guide=show(game,title,number(1,t('duTable'))+p(deal||(!example?rules:''))+p(example)+
    felt('<div class="tg-options">'+btn('single','7 = 7','aria-pressed="true"')+btn('sum','7 = 3 + 4','aria-pressed="false"')+'</div>'+
      '<div class="tg-capture" role="status"></div>')+
    (example?p(rules)+p(extra):'')+
    number(2,t('snFrame'))+p(t('duPrimeHelp'))+
    number(3,t('duPrime'))+
    p(copy('Prendi il valore migliore di ogni seme. Qui tre 7 e un 6 fanno 81. Se solo una squadra ha tutti e quattro i semi, vince la primiera.',
      'Count the best card in each suit. Three sevens and a six give 81. If only one side has all four suits, that side wins the primiera.'))+
    felt(row(values)+caption(label('duPrime')+' · '+math(prime.total)))+
    '<div class="tg-scale" dir="ltr">'+['7 = 21','6 = 18','1 = 16','5 = 15','4 = 14','3 = 13','2 = 12','8–10 = 10'].map(x=>'<span>'+x+'</span>').join('')+'</div>');
  const box=guide.querySelector('.tg-capture');
  function choose(single){
    const sample=captureLesson(single);
    box.innerHTML=row(tile(card,sample.card)+' → '+sample.table.map(id=>
      '<div class="'+(sample.taken.includes(id)?'tg-pick':'tg-dim')+'">'+card(id)+'</div>').join(''))+
      caption(sample.sweep?label('duSweep')+' +1':label('duCards')+' · '+math('7 → 7'));
  }
  const buttons=guide.querySelectorAll('button');
  for(const button of buttons)button.onclick=()=>{
    for(const choice of buttons)choice.setAttribute('aria-pressed',String(choice===button));
    choose(button.dataset.lesson==='single');
  };
  choose(true);
}
function trickLesson(title,rules,card,briscola){
  const strongest=briscola?[0,2,9,8,7]:[2,1,0,9,8,7];
  const values=briscola?[11,10,4,3,2]:['⅓','⅓',1,'⅓','⅓','⅓'];
  const captionText=briscola?copy('La briscola è denari. L’altro giocatore apre con l’asso di coppe. Il tuo 2 di denari lo batte anche se il 2 non vale punti. Prendi gli 11 dell’asso.',
    'Coins are trumps. The other player leads the ace of cups. Your 2 of coins beats it despite being worth no points. You collect 11 for the ace.'):
    copy('L’altro giocatore apre con l’asso di coppe. Se hai coppe, devi giocare coppe. Il tuo 3 di coppe batte l’asso. Prendi 1 punto e ⅓.',
      'The other player leads the ace of cups. Follow with cups if you can. Your 3 of cups beats the ace. You take 1⅓ points.');
  const subtitle=briscola?t('duTrump')+' · '+t('duCoins'):t('duCups');
  const lead=10,reply=briscola?1:12;
  const guide=show(briscola?'briscola':'tressette',title,number(1,subtitle)+p(captionText||rules)+
    '<div class="tg-scene">'+felt(row(tile(card,lead,briscola?11:1)+' <span class="tg-sign">&lt;</span> '+
      '<div class="tg-winner">'+tile(card,reply,briscola?0:'⅓')+'</div>')+
      caption(c('me')+' · '+math(briscola?'+11':'+1⅓')),'tg-trick')+demo()+'</div>'+
    number(2,t('snFrame'))+felt(row(strongest.map((id,i)=>tile(card,id,values[i])).join(''))+
      caption(math(briscola?'7 › 6 › 5 › 4 › 2 = 0':'7 › 6 › 5 › 4 = 0')),'tg-rank')+
    (captionText?p(rules):''));
  bindDemo(guide);
}
export function italianGuide(game,seats,card){
  const title=t(game==='scopone'?'duScopone':game);
  const rules=t((seats===4?'duRules4_':'duRule_')+game);
  if(game==='sette')return sevenLesson(title,rules,card);
  if(game==='scopa'||game==='scopone')return scopaLesson(title,rules,card,game,seats);
  return trickLesson(title,rules,card,game==='briscola');
}
