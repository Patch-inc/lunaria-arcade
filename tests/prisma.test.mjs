import test from 'node:test';
import assert from 'node:assert/strict';
import {SIZE,MODES,SHAPES,canPlay,fits,isOver,newRound,pieceOdds,play,project,validRound} from '../app/src/main/assets/www/prisma-core.mjs';

const single={shape:'1',color:3}, square={shape:'11/11',color:1};
const empty=()=>Array(SIZE*SIZE).fill(0);
function custom(board,hand=[single,single,square]) {
  return {...newRound('normal',3),board,hand};
}
function gaps(...rows) {
  const board=empty();
  for(const y of rows) for(let x=1;x<SIZE;x++) board[y*SIZE+x]=2;
  return board;
}
test('one placement clears an intersecting row and column simultaneously, without duplicate cells',()=>{
  const board=gaps(0);
  for(let r=1;r<SIZE;r++) board[r*SIZE]=2;
  const before=structuredClone(board);
  const result=play(custom(board),0,0,0);
  assert.equal(result.lines,2);
  assert.equal(result.removed.length,15);
  assert.equal(new Set(result.removed.map(cell=>cell.index)).size,15);
  assert.deepEqual(result.board,empty());
  assert.equal(result.gain,31);
  assert.equal(result.next.combo,1);
  assert.deepEqual(board,before);
});
test('multiple parallel lines clear in the same move',()=>{
  const result=play(custom(gaps(2,3),[{shape:'1/1',color:1},single,single]),0,0,2);
  assert.equal(result.lines,2);
  assert.equal(result.removed.length,16);
  assert.equal(result.gain,32);
});
test('two misses allow another combo; three misses reset the multiplier',()=>{
  const start=custom(gaps(0,1));
  const first=play(start,0,0,0).next;
  const afterMiss=play(first,1,2,3).next;
  const afterTwo=play(afterMiss,2,3,3).next;
  assert.deepEqual([afterTwo.combo,afterTwo.misses],[1,2]);
  const ready={...afterTwo,hand:[single,square,single]};
  const doubled=play(ready,0,0,1);
  assert.deepEqual([doubled.next.combo,doubled.next.misses,doubled.gain],[2,0,21]);
  const afterThree=play(ready,0,0,5).next;
  assert.deepEqual([afterThree.combo,afterThree.misses],[0,0]);
  assert.equal(play(afterThree,2,0,1).next.combo,1);
});
test('illegal or off-board moves do not consume pieces, change points, or mutate the board',()=>{
  const s=custom(gaps(0)),before=structuredClone(s);
  for(const [slot,x,y] of [[0,1,0],[2,7,7],[0,-1,0],[0,1,8],[0,1,.5],[8,0,0]]) {
    assert.equal(play(s,slot,x,y),null);
  }
  assert.deepEqual(s,before);
});
test('a blocked shape can become playable after another piece clears a line',()=>{
  const board=Array.from({length:64},(_,i)=>((i>>3)+i%8)%2);
  for(let x=1;x<SIZE;x++)board[x]=2;
  board[8]=board[9]=0;
  const round=custom(board,[square,single,null]);
  assert.equal(canPlay(board,square),false);
  assert.equal(isOver(round),false);
  const next=play(round,1,0,0).next;
  assert.equal(canPlay(next.board,square),true);
  assert.equal(isOver(next),false);
  assert.equal(isOver(custom(board,[null,square,null])),true);
});
test('one saved round per mode can be validated and resumed deterministically',()=>{
  for (const mode of MODES) {
    const first=newRound(mode,8912345),parsed=JSON.parse(JSON.stringify(first));
    assert.deepEqual(first,newRound(mode,8912345));
    assert.equal(validRound(parsed,mode),true);
    assert.deepEqual(play(first,0,0,0),play(parsed,0,0,0));
    assert.equal(validRound({...first,hand:[null,null,null]},mode),false);
    assert.equal(validRound({...first,hand:[single,{shape:'bogus',color:1},null]},mode),false);
    assert.equal(validRound({...first,board:[9,...first.board.slice(1)]},mode),false);
  }
});
test('three ordered difficulty curves rise gradually over hundreds of moves and reach a ceiling',()=>{
  for (const moves of [0,1,20,100,200,1000]) {
    const tiers=MODES.map(m=>pieceOdds(m,moves));
    assert.ok(tiers[0].large<tiers[1].large&&tiers[1].large<tiers[2].large);
    for(const tier of tiers) assert.ok(Math.abs(tier.small+tier.medium+tier.large-1)<1e-12);
  }
  for(const m of MODES){
    const start=pieceOdds(m,0).large,later=pieceOdds(m,10000).large;
    assert.ok(later>start && later-start<.11);
    assert.ok(pieceOdds(m,1).large-start<.0005);
    assert.ok(Math.abs((pieceOdds(m,153).large-start)/(later-start)-.5)<.01);
  }
});

function choices(board,p) {
  const shape=SHAPES.get(p.shape),choices=[];
  for(let y=0;y<=SIZE-shape.h;y++) for(let x=0;x<=SIZE-shape.w;x++){
    if(fits(board,shape,x,y))choices.push({x,y});
  }
  return choices;
}
function solvable(board,hand) {
  if(!hand.length) return true;
  for(let slot=0;slot<hand.length;slot++){
    const p=hand[slot];
    for(const {x,y} of choices(board,p)){
      const after=project(board,p,x,y);
      if(solvable(after.board,hand.filter((_,i)=>i!==slot)))return true;
    }
  }
  return false;
}
test('fresh trays have a solution, replenish only after the third move, and rounds remain valid during play',()=>{
  let deals=0,moves=0,ends=0;
  for(const mode of MODES) for(let seed=1;seed<=16;seed++){
    let s=newRound(mode,seed),counter=seed;
    for(let step=0;step<44;step++){
      if(s.hand.every(Boolean)){deals++;assert.equal(solvable(s.board,s.hand),true);}
      const current=s.hand.filter(Boolean).length;
      const legal=s.hand.flatMap((p,slot)=>p?choices(s.board,p).map(pos=>({slot,...pos})):[]);
      assert.equal(isOver(s),legal.length===0);
      if(!legal.length){ends++;break;}
      counter=(Math.imul(counter,1664525)+1013904223)>>>0;
      const {slot,x,y}=legal[counter%legal.length],result=play(s,slot,x,y);
      assert.ok(result.next.score>s.score);
      s=result.next;moves++;
      assert.equal(validRound(s,mode),true);
      assert.equal(s.hand.filter(Boolean).length,current===1?3:current-1);
      for(let i=0;i<SIZE;i++){
        assert.ok(s.board.slice(i*SIZE,(i+1)*SIZE).includes(0));
        assert.ok(s.board.some((v,j)=>j%SIZE===i && !v));
      }
    }
  }
  assert.ok(deals>250&&moves>700&&ends>0);
});

test('legacy saves can finish the old cross and staircase, then refill from the current pool',()=>{
  const legacy={v:1,mode:'hard',score:85,moves:49,lines:2,misses:1,combo:2,seed:42,
    board:empty(),hand:[null,{shape:'010/111/010',color:1},{shape:'110/010/011',color:3}]};
  assert.equal(validRound(legacy,'hard'),true);
  const mid=play(legacy,1,0,0).next;
  const fresh=play(mid,2,4,0).next;
  assert.equal(fresh.score,95);
  assert.equal(validRound(fresh,'hard'),true);
  assert.deepEqual(fresh.hand.map(p=>p.shape),fresh.lastDeal);
  assert.equal(validRound({...fresh,lastDeal:[null,null,null]},'hard'),false);
  assert.equal(validRound({...fresh,lastDeal:{length:3}},'hard'),false);
  const resumed=JSON.parse(JSON.stringify(mid));
  assert.deepEqual(play(resumed,2,4,0).next,fresh);
});

test('long runs keep distinct silhouettes on open boards with a bounded cell budget',()=>{
  const legacy=new Set(['010/111/010','110/010/011','001/111/100']);
  const frequencies=[];
  for(const mode of MODES){
    const unique=new Set();
    let large=0;
    for(let seed=0;seed<512;seed++){
      // Clear the last row with the saved single, triggering a late-game tray.
      const round={...custom(gaps(0),[null,null,single]),mode,seed,moves:9998};
      const next=play(round,2,0,0).next;
      const shapes=next.hand.map(p=>SHAPES.get(p.shape));
      assert.equal(new Set(next.hand.map(p=>p.color)).size,3);
      assert.equal(new Set(next.lastDeal).size,3);
      assert.ok(shapes.reduce((sum,s)=>sum+s.cells.length,0)<=15);
      for(const s of shapes){
        assert.ok(!legacy.has(s.id));
        unique.add(s.id);
        if(s.cells.length>=5)large++;
      }
    }
    frequencies.push(large);
    assert.ok(unique.size>=40);
  }
  assert.ok(frequencies[0]<frequencies[1] && frequencies[1]<frequencies[2]);
});

test('a crowded late tray allows at least two starting pieces and one complete route',()=>{
  const boards=[
    Array.from({length:64},(_,i)=>((i>>3)+i%8)%2),
    Array.from({length:64},(_,i)=>Number(i%9!==0)),
    Array.from({length:64},(_,i)=>Number((i*3+Math.floor(i/8))%7>=2))
  ];
  for(const target of boards) {
    const index=target.indexOf(1), board=target.slice();
    board[index]=0;
    const saved=custom(board,[null,null,single]);
    for(const mode of MODES)for(let seed=1;seed<=32;seed++){
      const s=play({...saved,mode,seed,moves:2000},2,index%8,Math.floor(index/8)).next;
      assert.deepEqual(s.board.map(v=>Number(v>0)),target);
      assert.ok(s.hand.filter(p=>canPlay(s.board,p)).length>=2);
      assert.equal(solvable(s.board,s.hand),true);
      assert.ok(s.hand.reduce((sum,p)=>sum+SHAPES.get(p.shape).cells.length,0)<=15);
    }
  }
});

test('recent shapes are less likely across tray boundaries, even after a save',()=>{
  const template=custom(gaps(0),[null,single,null]);
  delete template.lastDeal;
  let overlaps=0, baseline=0;
  for(let seed=1;seed<=300;seed++){
    const state={...template,mode:'hard',seed,moves:248};
    const previous=play({...state,seed:seed+10000},1,0,0).next.lastDeal;
    const withHistory={...state,lastDeal:previous};
    const loaded=JSON.parse(JSON.stringify(withHistory));
    assert.deepEqual(play(loaded,1,0,0),play(withHistory,1,0,0));
    const common=round=>play(round,1,0,0).next.lastDeal.filter(id=>previous.includes(id)).length;
    baseline+=common(state);
    overlaps+=common(loaded);
  }
  assert.ok(overlaps<baseline*.65);
});

