import {openQuickGuide} from './guide-shell.mjs';
import {root, t, safe, read, save, openSheet, dialog, icon} from './ui.mjs';
import {sudokuOptions} from './sudoku-menu.mjs';
import {enableGridZoom} from './sudoku-zoom.mjs';
import {formats, newSudoku, validSudoku, peers, conflict, sudokuWon} from './sudoku-core.mjs';
import {dealPatience, validPatience, drawStock, canMoveCards, moveCards, selectable, patienceWon, klondikeHasMove, suit, rank, patienceLevels, legacyLevel} from './patience-core.mjs';
import {playStationery, stopGameSounds} from './game-audio.mjs';
import {playCard, prepareCardAudio} from './card-audio.mjs';

const symbols = ['♣', '♦', '♥', '♠'];
const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const label = key => safe(t(key));
const columnsLabel = i => t('clColumn') + ' ' + (i + 1);
const keyFor = kind => 'classic.' + kind + '.v1';
function loadGame(kind, valid, create) {
  try {
    const saved = JSON.parse(read(keyFor(kind)));
    if (valid(saved)) return saved;
  } catch {}
  const state = create();
  save(keyFor(kind), JSON.stringify(state));
  return state;
}
function shell(kind, params={}) {
  const title = kind === 'sudoku' ? 'clSudoku' : kind === 'spider' ? 'clSpider' : 'clKlondike';
  root.innerHTML = `<section class="classic classic-${kind}"><div class="cl-heading"><h1>${label(title)}${kind==='sudoku'?'<span class="sdk-pencil" aria-hidden="true"></span>':''}</h1>
    <button class="cl-restart" data-new>${icon('shuffle',18)} ${label('newRack')}</button></div>
    <div class="cl-layout"><aside class="cl-guide"><button type="button" class="guide-open" data-classic-guide aria-haspopup="dialog" aria-controls="sheet">${icon('info',19)}<span>${label('rules')}</span>${icon('next',16)}</button></aside>
    <div class="cl-play"><div class="cl-game"></div><p class="cl-status" role="status"></p></div></div></section>`;
  root.querySelector('[data-classic-guide]').onclick=()=>openQuickGuide(kind,params);
  return root.querySelector('.cl-game');
}
function newControl(replace) {
  root.querySelector('[data-new]').onclick = () => {
    const panel = openSheet(t('newRack'), `<p>${label('prRestartAsk')}</p><div class="cl-confirm"><button class="secondary" data-no>${label('cancel')}</button>
      <button class="primary" data-yes>${label('newRack')}</button></div>`);
    panel.querySelector('[data-no]').onclick = () => dialog.close();
    panel.querySelector('[data-yes]').onclick = () => { dialog.close(); replace(); };
  };
}
function status(text) { root.querySelector('.cl-status').textContent = text; }

export function sudokuScreen() {
  const {size:n,level}=sudokuOptions(), {width,height}=formats[n];
  const slot = n===9 && level===1 ? 'sudoku' : 'sudoku.'+n+'.'+level;
  const fresh = () => newSudoku(n,level);
  let s = loadGame(slot, data => validSudoku(data,n), fresh);
  let selected = s.givens.findIndex(v => !v);
  const area = shell('sudoku',{n,box:height+'×'+width});
  area.innerHTML = `<div class="sdk-tools"><a href="#sudoku/modes/sudoku">${safe(t(['prEasy','prNormal','prHard'][level]))} · ${n}×${n} ▾</a>
    <div><button data-zoom="out" aria-label="${label('zoomOut')}">−</button><button data-zoom="reset" aria-label="${label('center')}">100%</button><button data-zoom="in" aria-label="${label('zoomIn')}">+</button></div></div>
    <div class="sdk-window" dir="ltr"><div class="sdk-grid" dir="ltr"></div></div><div class="sdk-keys" dir="ltr"></div>`;
  area.style.setProperty('--sdk-size', n);
  const removeZoom = enableGridZoom(area);
  const grid = area.querySelector('.sdk-grid'), pad = area.querySelector('.sdk-keys');
  const squares = s.values.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.cell = i;
    b.classList.toggle('box-r', (i % n + 1) % width === 0 && i % n !== n-1);
    b.classList.toggle('box-b', (Math.floor(i/n)+1) % height === 0 && Math.floor(i/n) !== n-1);
    grid.append(b); return b;
  });
  const digits = Array.from({length:n}, (_,i) => i+1);
  pad.innerHTML = digits.map(n => `<button data-num="${n}">${n}</button>`).join('') +
    `<button class="sdk-erase" data-num="0" aria-label="${label('erase')}">${icon('erase',19)}</button>`;
  function paint() {
    const won = sudokuWon(s.values);
    for (const [i, b] of squares.entries()) {
      const digit = s.values[i], fixed = !!s.givens[i];
      b.textContent = digit || '';
      b.classList.toggle('given', fixed); b.classList.toggle('peer', peers(selected,i,n));
      b.classList.toggle('same-digit', !!digit && digit === s.values[selected]);
      b.setAttribute('aria-pressed', String(i === selected));
      b.setAttribute('aria-invalid', String(conflict(s.values,i)));
      b.setAttribute('aria-label', t('prCell',{r:1+Math.floor(i/n),c:1+i%n}) + ' · ' + (digit || t('prEmpty')));
      b.tabIndex = i === selected ? 0 : -1;
    }
    pad.querySelectorAll('button').forEach(b => {
      b.disabled = won || !!s.givens[selected];
      b.classList.toggle('sdk-current', !!s.values[selected] && +b.dataset.num === s.values[selected]);
    });
    status(won ? t('clWon') : '');
  }
  function enter(n) {
    if (s.givens[selected] || s.values[selected] === n || sudokuWon(s.values)) return;
    s.values[selected] = n;
    playStationery(n === 0 ? 'erase' : 'write');
    save(keyFor(slot), JSON.stringify(s)); paint();
  }
  grid.onclick = e => { const b = e.target.closest('[data-cell]'); if (b) { selected = +b.dataset.cell; paint(); } };
  pad.onclick = e => { const b = e.target.closest('[data-num]'); if (b) enter(+b.dataset.num); };
  grid.onkeydown = e => {
    const offsets = {ArrowUp:-n,ArrowDown:n,ArrowLeft:-1,ArrowRight:1};
    if (e.key in offsets) {
      e.preventDefault(); selected = Math.max(0, Math.min(n*n-1,selected + offsets[e.key])); paint(); squares[selected].focus();
    } else if (/^[1-9]$/.test(e.key) && +e.key<=n) { e.preventDefault(); enter(+e.key); }
    else if (['Backspace','Delete','0'].includes(e.key)) { e.preventDefault(); enter(0); }
  };
  newControl(() => { s = fresh(); selected = s.givens.findIndex(v => !v); save(keyFor(slot), JSON.stringify(s)); paint(); });
  paint();
  return () => { removeZoom(); stopGameSounds('sudoku'); };
}

// The original level keeps its original save key. Other levels have their
// own tables, so opening the selector or trying another level loses no cards.
const levelKey=kind=>'classic.'+kind+'.level';
const gameSlot=(kind,level)=>level===legacyLevel(kind)?kind:kind+'.'+level;
const levelLabel=(kind,level)=>t(kind==='spider'?'clSuitCount':'clDrawCount',{n:level});
const levels=['prEasy','prNormal','prHard'];
const choices=new Map();
function savedTable(kind,level) {
  try {
    const data=JSON.parse(read(keyFor(gameSlot(kind,level))));
    if(validPatience(data,kind,level))return data;
  } catch {}
  return null;
}
function preferredLevel(kind) {
  const preferred=choices.get(kind)??Number(read(levelKey(kind)));
  if(patienceLevels[kind].includes(preferred))return preferred;
  // A new player starts with one suit. Existing four-suit tables stay active.
  return savedTable(kind,legacyLevel(kind)) ? legacyLevel(kind) : 1;
}
function chooseLevel(kind,level) {
  choices.set(kind,level);
  save(levelKey(kind),String(level));
}
function levelButtons(kind) {
  return `<div class="cl-levels" role="group" aria-label="${label('difficulty')}">${patienceLevels[kind].map((n,i)=>
    `<button type="button" data-patience-level="${n}"><span>${label(levels[i])}</span><small>${safe(levelLabel(kind,n))}</small></button>`
  ).join('')}</div>`;
}
function linkLevels(group,kind,selected,onChange) {
  const buttons=group.querySelectorAll('[data-patience-level]');
  function select(n) {
    for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.patienceLevel===n));
    onChange(n,savedTable(kind,n));
  }
  for(const b of buttons)b.onclick=()=>select(+b.dataset.patienceLevel);
  select(selected);
}
import {coveredPicker} from './arcade-covers.mjs';
export function patienceMenu(accept,modeRow) {
  prepareCardAudio('patience');
  const games=[['klondike','clKlondike'],['spider','clSpider']];
  const body=games.map(([kind,name])=>`<section class="cl-choice" data-patience-kind="${kind}" aria-label="${label(name)}">
      ${modeRow(kind,t(name),'',false,t('launch'))}${levelButtons(kind)}</section>`).join('');
  const panel=coveredPicker('patience','<div class="mode-body"><div class="mode-list card-families">'+body+'</div></div>');
  for(const group of panel.querySelectorAll('[data-patience-kind]')){
    const kind=group.dataset.patienceKind,launch=group.querySelector('[data-mode-choice]');
    linkLevels(group,kind,preferredLevel(kind),(n,table)=>{
      launch.querySelector('small').textContent=t(table?'resumeGame':'launch');
      launch.onclick=()=>{chooseLevel(kind,n);accept(kind);};
    });
  }
}

const face = (card,suits) => ranks[rank(card)-1] + symbols[suit(card,suits)];
const cardArt = (card,suits) => `<span class="cl-rank">${ranks[rank(card)-1]}<i>${symbols[suit(card,suits)]}</i></span><b class="cl-pip" aria-hidden="true">${symbols[suit(card,suits)]}</b><span class="cl-foot" aria-hidden="true">${ranks[rank(card)-1]}</span>`;
function cardButton(type, col, at, card, active = false,suits=4) {
  const colour = [1,2].includes(suit(card,suits)) ? ' cl-red' : '';
  return `<button type="button" class="cl-card${colour}" data-card="${card}" data-type="${type}" data-col="${col}" data-at="${at}"
    aria-pressed="${active}" aria-label="${face(card,suits)}">${cardArt(card,suits)}</button>`;
}
function slot(type, col, name, mark) {
  return `<button type="button" class="cl-slot" data-type="${type}" data-col="${col}" data-at="-1" aria-label="${safe(name)}">${mark}</button>`;
}
// In multi-card draw the two free shelf columns form a fan. Only the
// top card is a button. Cards underneath expose their corner for planning.
function wasteFan(s,active) {
  const cards=s.waste.slice(-(s.draw??1));
  const html=cards.map((card,i)=>{
    const at=s.waste.length-1;
    if(i===cards.length-1)return cardButton('waste',0,at,card,active('waste',0,at));
    return `<span class="cl-card cl-peek${[1,2].includes(suit(card))?' cl-red':''}" data-card="${card}" aria-label="${face(card)}" role="img">${cardArt(card)}</span>`;
  }).join('');
  return '<div class="cl-waste">'+(html||slot('waste',0,t('clWaste'),'·'))+'</div>';
}
export function patienceScreen(kind) {
  let level=preferredLevel(kind);
  const spider = kind === 'spider';
  prepareCardAudio('patience');
  function freshDeal() {
    const table = dealPatience(kind,level);
    playCard('shuffle','patience');
    return table;
  }
  let s = loadGame(gameSlot(kind,level), value => validPatience(value,kind,level), freshDeal);
  const persist=()=>save(keyFor(gameSlot(kind,level)),JSON.stringify(s));
  let selection = null, undo = [];
  const area = shell(kind);
  area.innerHTML = `<div class="cl-tools"><span class="cl-moves"></span><button data-undo>${icon('restart',17)}<span>${label('clUndo')}</span></button></div>
    <div class="cl-scroll"><div class="cl-table" dir="ltr"><div class="cl-shelf"></div><div class="cl-columns"></div></div></div>`;
  const shelf = area.querySelector('.cl-shelf'), columns = area.querySelector('.cl-columns');
  const table = area.querySelector('.cl-table');
  const result = root.querySelector('.cl-status');
  if (!spider) area.insertBefore(result, area.querySelector('.cl-scroll'));
  const undoButton = area.querySelector('[data-undo]');
  function paint(message = '') {
    area.querySelector('.cl-moves').innerHTML = label('prMoves') + ' · ' + s.moves + '<small>'+safe(levelLabel(kind,level))+'</small>';
    table.dataset.suits=String(s.suits??4);
    undoButton.disabled = !undo.length;
    const won = patienceWon(s), lost = !spider && !won && !klondikeHasMove(s);
    table.inert = won || lost;
    result.classList.toggle('cl-result',won || lost);
    const canDraw = spider ? s.stock.length && s.columns.every(p => p.length) : s.stock.length || s.waste.length;
    const stock = `<button class="cl-stock ${s.stock.length ? 'cl-back' : 'cl-slot'}" data-stock ${canDraw ? '' : 'disabled'}
      aria-label="${label('clStock')} · ${s.stock.length}"><span>${s.stock.length || '↻'}</span></button>`;
    const active = (type,col,at) => selection?.type === type && selection.col === col && selection.at === at;
    shelf.innerHTML = stock + (spider ? `<div class="cl-runs"><span>${label('clRuns')} · ${s.completed.length}/8</span>
      <div class="cl-runs-track" aria-hidden="true">${Array.from({length:8},(_,i)=>{
        const run=s.completed[i];
        return run ? '<i class="cl-complete">'+symbols[suit(run[0],s.suits)]+'</i>' : '<i></i>';
      }).join('')}</div></div>` :
      wasteFan(s,active) + s.foundations.map((pile,i) => pile.length ?
        cardButton('foundation',i,pile.length-1,pile.at(-1),active('foundation',i,pile.length-1)) :
        slot('foundation',i,t('clBase')+' '+(i+1)+' · '+t('prEmpty'),'A')).join(''));
    columns.innerHTML = s.columns.map((pile,col) => {
      const cards = pile.map((card,at) => at < s.hidden[col] ? '<span aria-hidden="true" class="cl-hidden cl-back"></span>' :
        cardButton('column',col,at,card,selection?.type === 'column' && selection.col === col && at >= selection.at,s.suits)).join('');
      return `<div class="cl-pile" data-pile="${col}" role="group" aria-label="${safe(columnsLabel(col))}">${cards || slot('column',col,columnsLabel(col),'◇')}</div>`;
    }).join('');
    if (selection) {
      for (const card of table.querySelectorAll('[data-type="foundation"],.cl-pile > button:last-child')) {
        const destination = {type:card.dataset.type, col:Number(card.dataset.col)};
        if (canMoveCards(s,selection,destination)) card.classList.add('cl-target');
      }
    }
    status(won ? t('clWon') : lost ? t('clLost') : message);
  }
  function commit(before, sound) {
    undo.push(before); if (undo.length > 80) undo.shift();
    const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const positions = new Map();
    if (animate) {
      for (const card of table.querySelectorAll('[data-card]')) {
        positions.set(card.dataset.card,card.getBoundingClientRect());
      }
    }
    const stock = animate && sound === 'deal' ? shelf.querySelector('[data-stock]').getBoundingClientRect() : null;
    selection = null; persist(); paint();
    playCard(sound,'patience');
    if (!animate) return;
    for (const card of table.querySelectorAll('[data-card]')) {
      const start = positions.get(card.dataset.card) || stock;
      if (!start) continue;
      const end = card.getBoundingClientRect();
      const x = start.left-end.left, y = start.top-end.top;
      if (Math.abs(x)+Math.abs(y) < 1) continue;
      card.animate([
        {transform:'translate('+x+'px,'+y+'px)',zIndex:2,pointerEvents:'none'},
        {transform:'translate(0,0)',zIndex:2,pointerEvents:'none'}
      ],{duration:225,delay:stock && spider ? Number(card.dataset.col)*16 : 0,
        easing:'cubic-bezier(.19,.68,.3,1)',fill:'backwards'});
    }
  }
  area.onclick = e => {
    const b = e.target.closest('button');
    if (!b && !e.target.closest('[data-pile]')) return;
    if (b === undoButton) {
      if (undo.length) { s = JSON.parse(undo.pop()); selection=null; persist(); paint(); playCard('slide','patience'); }
      return;
    }
    if (table.inert) return;
    if (b?.hasAttribute('data-stock')) {
      const before = JSON.stringify(s);
      const sound = s.stock.length ? 'deal' : 'slide';
      if (drawStock(s)) commit(before, sound);
      return;
    }
    const pile = e.target.closest('[data-pile]');
    const hit = b?.dataset.type ? {type:b.dataset.type, col:+b.dataset.col, at:+b.dataset.at} :
      pile ? {type:'column',col:+pile.dataset.pile,at:-1} : null;
    if (!hit) return;
    if (selection?.type === hit.type && selection.col === hit.col && selection.at === hit.at) {
      selection = null; paint(); return;
    }
    if (selection) {
      const before = JSON.stringify(s);
      if (moveCards(s,selection,hit)) { commit(before,'slide'); return; }
    }
    if (selectable(s,hit)) { selection=hit; paint(); }
    else paint(t('clInvalid'));
  };
  root.querySelector('[data-new]').onclick=()=>{
    const panel=openSheet(t('newRack'),`<div class="mode-body cl-new" data-patience-kind="${kind}">
      ${levelButtons(kind)}<p>${label('prRestartAsk')}</p>
      <div class="cl-confirm"><button class="secondary" data-no>${label('cancel')}</button>
      <button class="primary" data-yes></button></div></div>`);
    const yes=panel.querySelector('[data-yes]');
    panel.querySelector('[data-no]').onclick=()=>dialog.close();
    linkLevels(panel,kind,level,(n,table)=>{
      panel.querySelector('.cl-new p').hidden=n!==level;
      yes.textContent=t(n!==level&&table?'resumeGame':'newRack');
      yes.onclick=()=>{
        dialog.close();
        const switching=level!==n;
        chooseLevel(kind,n);
        level=n;
        s=switching?savedTable(kind,n):null;
        if(!s){s=freshDeal();persist();}
        undo=[];selection=null;
        paint();
      };
    });
  };
  paint();
  return () => stopGameSounds('patience');
}
