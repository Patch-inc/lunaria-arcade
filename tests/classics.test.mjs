import test from 'node:test';
import assert from 'node:assert/strict';
import {newSudoku, solutions, validSudoku, sudokuWon, conflict} from '../app/src/main/assets/www/sudoku-core.mjs';
import {dealPatience, validPatience, moveCards, selectable, drawStock, patienceWon, klondikeHasMove, suit, rank} from '../app/src/main/assets/www/patience-core.mjs';
import {shuffledDeck} from '../app/src/main/assets/www/deck.mjs';

const col = (col, at = 0) => ({type:'column', col, at});
const base = col => ({type:'foundation', col});
const deck = Array.from({length:52}, (_,i) => i);

test('generated puzzles have a unique completion, immutable clues and distinct boards', () => {
  const layouts = new Set();
  for (let n=0;n<60;n++) {
    const s = newSudoku();
    assert.ok(validSudoku(s)); assert.equal(solutions(s.givens),1);
    assert.ok(s.givens.filter(Boolean).length >= 32);
    layouts.add(s.givens.join(''));
    const i = s.givens.findIndex(Boolean);
    s.values[i] = 0;
    assert.equal(validSudoku(s),false);
  }
  assert.equal(layouts.size,60);
});
test('Sudoku rejects conflicts, recognises a full legal board and distinguishes ambiguous grids', () => {
  const full = Array.from({length:81},(_,i) => (Math.floor(i/9)*3+Math.floor(i/27)+i%9)%9+1);
  assert.ok(sudokuWon(full)); assert.equal(solutions(Array(81).fill(0)),2);
  full[0]=full[1]; assert.ok(conflict(full,0)); assert.equal(solutions(full),0); assert.equal(sudokuWon(full),false);
});
test('all nine Sudoku modes use the correct regions, usable clue density and one solution', () => {
  for (const size of [4,6,9]) {
    const samples = [];
    for (const level of [0,1,2]) {
      const counts=[];
      for (let i=0;i<20;i++) {
        const s=newSudoku(size,level);
        assert.equal(s.values.length,size*size);assert.ok(validSudoku(s,size));
        counts.push(s.givens.filter(Boolean).length);
      }
      samples.push(counts.reduce((sum,n)=>sum+n,0)/counts.length);
    }
    assert.ok(samples[0]>samples[1] && samples[1]>samples[2]);
  }
});
test('every deal has all physical cards, the right number of each face and the correct layout', () => {
  for (const kind of ['klondike','spider']) for (let n=0;n<40;n++) {
    const packs = kind==='spider' ? 2 : 1, cards = shuffledDeck(packs);
    assert.equal(new Set(cards).size,52*packs);
    for(const id of deck) assert.equal(cards.filter(c => c%52===id).length,packs);
    const s=dealPatience(kind); assert.ok(validPatience(s,kind));
    assert.deepEqual(s.columns.map(p=>p.length),packs===2?[6,6,6,6,5,5,5,5,5,5]:[1,2,3,4,5,6,7]);
    assert.deepEqual(s.hidden,s.columns.map(p=>p.length-1));
    assert.equal(s.stock.length,packs===2?50:24);
    const duplicate=structuredClone(s); duplicate.stock[0]=duplicate.stock[1];
    assert.equal(validPatience(duplicate,kind),false);
  }
});
test('Klondike draws singly and recycles the actual waste in unchanged draw order', () => {
  const s=dealPatience('klondike'), initial=[...s.stock], seen=[];
  while(s.stock.length) { assert.ok(drawStock(s)); seen.push(s.waste.at(-1)); }
  assert.deepEqual(seen,[...initial].reverse()); assert.ok(drawStock(s)); assert.deepEqual(s.stock,initial);
  const resumed=JSON.parse(JSON.stringify(s)); assert.ok(validPatience(resumed,s.kind));
  assert.ok(drawStock(resumed)); assert.equal(resumed.waste.at(-1),seen[0]);
});
test('Klondike verifies descending alternate colours, kings in spaces, foundations and exposure', () => {
  const s=dealPatience('klondike'); s.columns=[[6,18],[7],[20],[],[11,0],[12],[]]; s.hidden=[0,0,0,0,1,0,0];
  assert.ok(selectable(s,col(0))); assert.equal(moveCards(s,col(0),col(1)),false);
  assert.equal(moveCards(s,col(0),col(3)),false); assert.ok(moveCards(s,col(0),col(2)));
  assert.ok(moveCards(s,col(4,1),base(1))); assert.deepEqual(s.foundations[1],[0]);
  assert.equal(s.hidden[4],0); assert.ok(moveCards(s,col(5),col(3)));
  s.foundations=[0,1,2,3].map(i=>deck.slice(i*13,(i+1)*13)); assert.ok(patienceWon(s));
});
test('Spider permits mixed-suit landings, moves only suited runs and deals ten real cards', () => {
  const s=dealPatience('spider'), resumed=JSON.parse(JSON.stringify(s)), stock=[...s.stock].reverse();
  assert.ok(drawStock(s)); assert.deepEqual(s.columns.map(p=>p.at(-1)),stock.slice(0,10)); assert.equal(s.stock.length,40);
  drawStock(resumed); assert.deepEqual(resumed,s);
  s.columns[0]=[]; assert.equal(drawStock(s),false);
  s.columns[1]=[7,19]; s.hidden[1]=0; assert.equal(selectable(s,col(1)),false);
  s.columns[1]=[7,6]; s.columns[2]=[21]; s.hidden[2]=0;
  assert.ok(moveCards(s,col(1),col(2))); assert.ok(moveCards(s,col(2,1),col(0)));
});
test('Spider clears all thirteen cards and flips the exposed card on a winning move', () => {
  const s=dealPatience('spider'); s.columns[1]=[51,...Array.from({length:12},(_,i)=>12-i)]; s.hidden[1]=1;
  s.columns[0]=[52]; s.hidden[0]=0;
  assert.ok(moveCards(s,col(0),col(1))); assert.equal(s.completed.length,1); assert.equal(s.completed[0].length,13);
  assert.deepEqual(s.columns[1],[51]); assert.equal(s.hidden[1],0);
  s.completed=Array(8).fill(s.completed[0]); assert.ok(patienceWon(s));
});

function stuckTable() {
  const tops=[4,17,30,43,8,21,34],stock=[11,24],waste=[37,50];
  const columns=tops.map(()=>[]);
  deck.filter(c=>![...tops,...stock,...waste].includes(c)).forEach((c,i)=>columns[i%7].push(c));
  const hidden=columns.map(p=>p.length);
  columns.forEach((p,i)=>p.push(tops[i]));
  return {kind:'klondike',columns,hidden,stock,waste,foundations:[[],[],[],[]],completed:[],moves:10};
}
test('arbitrary foundation slots keep their ace suit, survive reload and can be freed again',()=>{
  const s=dealPatience('klondike');
  s.stock=deck.filter(c=>![0,1,13,14].includes(c));s.waste=[14,1,13,0];s.columns=Array.from({length:7},()=>[]);s.hidden=Array(7).fill(0);
  const src=()=>({type:'waste',col:0,at:s.waste.length-1});
  assert.ok(moveCards(s,src(),base(3)));assert.ok(moveCards(s,src(),base(0)));
  assert.equal(moveCards(s,src(),base(0)),false);assert.ok(moveCards(s,src(),base(3)));
  assert.ok(validPatience(JSON.parse(JSON.stringify(s)),s.kind));
  assert.ok(moveCards(s,{type:'foundation',col:0,at:0},base(2)));
  assert.deepEqual(s.foundations,[[],[],[13],[0,1]]);
});
test('a complete stock cycle is not progress, but a buried reachable card or a foundation retreat is',()=>{
  const s=stuckTable();assert.ok(validPatience(s,s.kind));assert.equal(klondikeHasMove(s),false);
  const frozen=JSON.stringify(s);klondikeHasMove(s);assert.equal(JSON.stringify(s),frozen);
  const move=s.columns.flat().find(c=>c===0);
  const pile=s.columns.find(p=>p.includes(move));pile[pile.indexOf(move)]=s.waste[0];s.waste[0]=move;
  assert.ok(klondikeHasMove(s));assert.ok(validPatience(s,s.kind));
  const back=stuckTable();back.foundations=[[0,1,2,3],[],[],[]];
  assert.ok(klondikeHasMove(back));
});
test('moving an intact king column between empty spaces alone does not unlock a deal',()=>{
  const s={kind:'klondike',stock:[],waste:[],foundations:[[],[],[],[]],columns:[[12,24],[],[],[],[],[],[]],hidden:[0,0,0,0,0,0,0]};
  assert.equal(klondikeHasMove(s),false);
  s.columns[0].unshift(5);s.hidden[0]=1;assert.ok(klondikeHasMove(s));
});

test('Spider uses 104 physical IDs and exactly eight complete runs at each suit count',()=>{
  for(const suits of [1,2,4]){
    const s=dealPatience('spider',suits);
    const cards=[...s.stock,...s.columns.flat()];
    assert.equal(s.suits,suits);
    assert.ok(validPatience(s,s.kind,suits));
    assert.equal(new Set(cards).size,104);
    const faces=cards.map(c=>suit(c,suits)*13+rank(c));
    assert.equal(new Set(faces).size,13*suits);
    for(const f of new Set(faces))assert.equal(faces.filter(v=>v===f).length,8/suits);
    assert.deepEqual(new Set(cards.map(c=>suit(c,suits))),new Set(suits===1?[3]:suits===2?[2,3]:[0,1,2,3]));
    const all=[...s.stock,...s.columns.flat()].sort((a,b)=>a-b);
    for(let i=0;i<5;i++)assert.ok(drawStock(s));
    assert.equal(drawStock(s),false);
    assert.ok(validPatience(s,s.kind,suits));
    assert.deepEqual([...s.completed.flat(),...s.columns.flat()].sort((a,b)=>a-b),all);
  }
  assert.throws(()=>dealPatience('spider',3),RangeError);
});

test('Spider moves and collects by displayed suit across different physical packs',()=>{
  for(const suits of [1,2,4]){
    const s=dealPatience('spider',suits);
    const runs=Array.from({length:8},(_,pack)=>Array.from({length:13},(_,i)=>13*pack+12-i));
    // Swap two physically different kings of the same displayed suit.
    [runs[0][0],runs[suits][0]]=[runs[suits][0],runs[0][0]];
    s.stock=[];s.columns=s.columns.map(()=>[]);s.hidden.fill(0);
    s.columns[0]=runs[0].slice(0,12);s.columns[1]=[runs[0][12]];
    s.completed=runs.slice(1);
    assert.ok(validPatience(s,s.kind));
    assert.ok(selectable(s,col(0)));
    assert.ok(moveCards(s,col(1),col(0)));
    assert.equal(s.completed.length,8);
    assert.ok(patienceWon(s));assert.ok(validPatience(s,s.kind));
  }
  const mixed=dealPatience('spider',2);
  mixed.columns[0]=[6,18];mixed.hidden[0]=0;
  assert.equal(selectable(mixed,col(0)),false);
  mixed.columns[1]=[19];mixed.hidden[1]=0;
  assert.ok(moveCards(mixed,col(0,1),col(1)));
  assert.ok(selectable(mixed,col(1)));
});

test('legacy saves keep four suits or draw one, and cannot be loaded into other levels',()=>{
  for(const kind of ['klondike','spider']){
    const legacy=JSON.parse(JSON.stringify(dealPatience(kind)));
    delete legacy.draw;delete legacy.suits;
    const original=kind==='spider'?4:1;
    assert.ok(validPatience(legacy,kind,original));
    assert.equal(validPatience(legacy,kind,2),false);
    assert.ok(drawStock(legacy));assert.equal(legacy.stock.length,kind==='spider'?40:23);
    assert.ok(validPatience(legacy,kind,original));
    assert.equal(validPatience({...legacy,[kind==='spider'?'suits':'draw']:0},kind),false);
  }
});

test('draw two/three play only the waste top, include a short last packet and recycle in order',()=>{
  for(const draw of [2,3]){
    const s=dealPatience('klondike',draw), order=s.stock.slice().reverse();
    assert.ok(drawStock(s));assert.deepEqual(s.waste,order.slice(0,draw));assert.equal(s.moves,1);
    for(let at=0;at<draw;at++)assert.equal(selectable(s,{type:'waste',col:0,at}),at===draw-1);
    // Simulate removing one playable card from this first packet.
    const top=s.waste.pop();
    s.columns[0].push(top);
    while(s.stock.length)assert.ok(drawStock(s));
    const remaining=order.filter(c=>c!==top);
    assert.deepEqual(s.waste,remaining);assert.ok(validPatience(s,s.kind,draw));
    assert.ok(drawStock(s));assert.equal(s.waste.length,0);assert.deepEqual(s.stock,remaining.slice().reverse());
    assert.ok(drawStock(s));assert.equal(s.waste.at(-1),order[draw]);
  }
  assert.throws(()=>dealPatience('klondike',4),RangeError);
});

test('loss detection agrees with actual reachable waste tops for every short stock and waste split',()=>{
  // The only usable stock card is the ace. All other exposed ranks are
  // immobile and no foundation can be retreated. Run real draws through
  // two complete cycles independently of the move detector.
  const tops=[4,17,30,43,8,21,34];
  const inert=[11,24,37,50,10,23,36,49,9,22,35,48];
  for(const draw of [1,2,3])for(let n=1;n<=12;n++)for(let split=0;split<=n;split++)for(let ace=0;ace<n;ace++){
    const order=inert.slice(0,n);order[ace]=0;
    const columns=tops.map(()=>[]);
    deck.filter(c=>!tops.includes(c)&&!order.includes(c)).forEach((c,i)=>columns[i%7].push(c));
    const hidden=columns.map(p=>p.length);
    columns.forEach((p,i)=>p.push(tops[i]));
    const s={kind:'klondike',draw,columns,hidden,stock:order.slice(split).reverse(),waste:order.slice(0,split),
      foundations:[[],[],[],[]],completed:[],moves:14};
    assert.ok(validPatience(s,s.kind));
    const before=JSON.stringify(s), copy=JSON.parse(before);
    let useful=false;
    for(let k=0;k<2*(n+1);k++){
      if(copy.waste.at(-1)===0){useful=true;break;}
      assert.ok(drawStock(copy));
    }
    assert.equal(klondikeHasMove(s),useful,JSON.stringify({draw,n,split,ace}));
    assert.equal(JSON.stringify(s),before);
  }
});

