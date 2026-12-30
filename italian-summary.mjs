import {t,safe,locale,icon,openSheet} from './ui.mjs';
import {sideResult,winnerText} from './cards-i18n.mjs';
import {italianHandRows,rankItalian} from './italian-cards.mjs';

const terms={
  "it": [
    "Fine partita",
    "Primiera incompleta",
    "Punti interi"
  ],
  "en": [
    "Match over",
    "Incomplete primiera",
    "Whole points"
  ],
  "de": [
    "Spielende",
    "Unvollständige Primiera",
    "Ganze Punkte"
  ],
  "fr": [
    "Fin de partie",
    "Primiera incomplète",
    "Points entiers"
  ],
  "es": [
    "Fin de la partida",
    "Primiera incompleta",
    "Puntos enteros"
  ],
  "pt": [
    "Fim da partida",
    "Primiera incompleta",
    "Pontos inteiros"
  ],
  "sv": [
    "Spelet är slut",
    "Ofullständig primiera",
    "Hela poäng"
  ],
  "fi": [
    "Peli päättyi",
    "Vajaa primiera",
    "Kokonaiset pisteet"
  ],
  "cs": [
    "Konec hry",
    "Neúplná primiera",
    "Celé body"
  ],
  "pl": [
    "Koniec gry",
    "Niepełna primiera",
    "Pełne punkty"
  ],
  "ro": [
    "Sfârșitul partidei",
    "Primiera incompletă",
    "Puncte întregi"
  ],
  "uk": [
    "Кінець гри",
    "Неповна прим’єра",
    "Цілі очки"
  ],
  "ru": [
    "Конец игры",
    "Неполная примьера",
    "Целые очки"
  ],
  "zh": [
    "比赛结束",
    "Primiera 缺少花色",
    "整数部分"
  ],
  "ja": [
    "対局終了",
    "プリミエラ未完成",
    "端数切り捨て後"
  ],
  "ko": [
    "경기 종료",
    "프리미에라 미완성",
    "소수점 이하 버림"
  ],
  "ar": [
    "انتهت المباراة",
    "بريميرا غير مكتملة",
    "النقاط بعد حذف الكسور"
  ],
  "hi": [
    "खेल समाप्त",
    "अधूरी प्रिमिएरा",
    "भिन्न हटाकर अंक"
  ]
};
const labels={cards:'duCards',coins:'duCoins',seven:'duSeven',prime:'duPrime',sweep:'duSweep'};
const suits=['duCoins','duCups','duBlades','duClubs'];
const ranks={1:'duAce',8:'duJack',9:'duKnight',10:'duKing'};
const signed=n=>n>0?'+'+n:String(n);
const thirds=n=>n%3?(n>=3?Math.floor(n/3)+' ':'')+(n%3===1?'⅓':'⅔'):String(n/3);
const suitIcon=i=>`<span class="it-mark" aria-hidden="true"><i data-suit="${i}"></i></span>`;
const countLine=(label,value,won)=>`<div><dt>${safe(label)}</dt><dd dir="ltr">${safe(value)}</dd><dd class="it-award${won?' is-point':''}" dir="ltr">${won?'+'+safe(won):'–'}</dd></div>`;

function receipt(kind,row){
  if(row.awards){
    const lines=row.awards.map(({key,count,award})=>
      countLine(t(labels[key]),key==='prime'&&!row.complete&&!count?'—':count,award));
    return lines.join('');
  }
  const cards=row.piles.flatMap(pile=>pile.cards);
  if(kind==='briscola'){
    return [1,3,10,9,8].map(rank=>{
      const found=cards.filter(x=>rankItalian(x.id)===rank);
      const n=found.length,value=found[0]?.units;
      return countLine(rank===3?'3':t(ranks[rank]),n?n+' × '+value:'0',n?value*n:0);
    }).join('');
  }
  const aces=cards.filter(x=>x.units===3).length;
  const parts=cards.filter(x=>x.units===1).length;
  return countLine(t('duAce'),aces,aces)+countLine('⅓',parts+' × ⅓',Math.floor(parts/3))+
    countLine(t('duLast'),row.last?'✓':'–',row.last?1:0)+
    `<div class="it-whole"><dt>${safe(terms[locale][2])}</dt><dd dir="ltr">${parts%3?thirds(aces*3+parts+(row.last?3:0))+' → ':''}${safe(row.points)}</dd></div>`;
}

function stackPanel(kind,row,name,c,card){
  const summary=receipt(kind,row);
  const review=safe(t('giReview'));
  const stacks=row.piles.map(({suit,cards,units})=>{
    const value=!cards.length?'–':kind==='tressette'?thirds(units):units;
    return `<span class="it-suit-stack"><span class="it-ladder">${cards.map(x=>card(x.id)).join('')}</span>
      <span class="it-suit-value">${suitIcon(suit)}${value}</span></span>`;
  }).join('');
  const caption=row.awards?(row.complete?t('duPrime'):terms[locale][1]):c('points');
  return `<div class="it-review-body"><dl class="it-receipt-list">${summary}</dl>
    <button type="button" class="it-stacks" data-it-review="${row.side}" aria-label="${review} · ${safe(name)}" title="${review}" aria-haspopup="dialog">
      <span class="it-stacks-top">${safe(caption)}${icon('fullscreen',16)}</span>
      <span class="it-stacks-grid" dir="ltr">${stacks}</span>
    </button></div>`;
}

function sevenPanel(row,c,card,format){
  const value=units=>units===null?'—':format.format(units/2);
  return `<div class="it-seven-count">
    <div class="it-seven-spread" dir="ltr">${row.cards.map(x=>`<span>${card(x.id)}<b>${value(x.units)}</b></span>`).join('')}</div>
    <div class="it-seven-sum"><strong>${value(row.value)}</strong>${row.bust?`<span>${safe(c('sevenBust'))}</span>`:''}</div></div>`;
}

export function italianSummary(view,{c,name,card,cardMark,again}){
  const b=view.board,kind=b.kind,seven=kind==='sette',briscola=kind==='briscola';
  if(!b.result)return '';
  const scores=b.matchDone?b.totals:b.result.points;
  const high=scores.indexOf(Math.max(...scores));
  const subtitle=b.matchDone?terms[locale][0]:c('hand',{n:b.number});
  const result=seven&&b.players.length===4
    ?(b.matchDone?winnerText(c,view,b.players[high],name(high)):c('showdown'))
    :sideResult(c,view,scores[0]===scores[1]?null:high,name);
  const fmt=new Intl.NumberFormat(locale);
  const rows=italianHandRows(b).map(row=>{
    const who=row.seats.map(name).join(' + ');
    const players=row.seats.map(i=>'<bdi>'+safe(name(i))+'</bdi>').join(' + ');
    const bank=row.bank?`<span class="it-dealer-chip">${safe(c('dealer'))}</span>`:'';
    const current=briscola?row.points:signed(row.points);
    const total=briscola?'':`<span>${safe(t('brTotal'))} <b dir="ltr">${safe(row.total)}</b></span>`;
    return `<article class="it-review-side${row.mine?' is-own':''}" data-it-side="${row.side}">
      <header><h3>${players}${bank}</h3>
      <div class="it-review-points"><span>${safe(c('points'))} <b dir="ltr">${safe(current)}</b></span>${total}</div></header>
      ${seven?sevenPanel(row,c,card,fmt):stackPanel(kind,row,who,c,card)}
    </article>`;
  }).join('');
  // Keep the last trick visible, including the card the other seat played.
  const cards=b.last?.cards??(b.last?.take?.length?[b.last.card,...b.last.take]:[]);
  const last=cards.length?`<div class="it-final-trick">${safe(t('duLast'))} · <bdi>${safe(name(b.last.player))}</bdi>
    <span dir="ltr">${cards.map(cardMark).join(' ')}</span></div>`:'';
  return `<section class="du-result it-review" data-it-kind="${safe(kind)}" aria-labelledby="it-review-title">
    <header class="it-review-heading" role="status"><span>${safe(subtitle)}</span><h2 id="it-review-title">${safe(result)}</h2></header>
    ${rows}<footer class="it-review-actions">${last}${again}</footer></section>`;
}

// Enlarged rack for readers who want the full artwork and per-card values.
export function openItalianPile(board,side,name,card){
  const row=italianHandRows(board).find(row=>row.side===side);
  if(!row?.piles)return;
  const sum=board.kind==='tressette'?thirds:String;
  const who=row.seats.map(name).join(' + ');
  const sets=row.piles.map(({suit,cards,units})=>{
    const strip=cards.map(({id,units:n},i)=>{
      const best=row.awards&&i===cards.length-1;
      return `<span${best?' class="is-prime"':''}>${card(id)}<b>${best?'✓ ':''}${sum(n)}</b></span>`;
    }).reverse().join('');
    return `<section><h3>${suitIcon(suit)}${safe(t(suits[suit]))} · ${cards.length}
      <small>${safe(row.awards?t('duPrime'):t('brTotal'))} ${cards.length?sum(units):'–'}</small></h3>
      <div class="it-open-cards" dir="ltr">${strip}</div></section>`;
  }).join('');
  openSheet(who,`<div class="it-open-pile">${sets}</div>`);
}
