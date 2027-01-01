import test from 'node:test';
import assert from 'node:assert/strict';
import {SIZE,MODES,SHAPES,catalogue,deal,pieceDistribution,canPlay,fits,isOver,newRound,pieceOdds,play,project,validRound} from '../app/src/main/assets/www/prisma-core.mjs';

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
test('trays replenish only after the third move, and rounds remain valid during play',()=>{
  let deals=0,moves=0,ends=0;
  for(const mode of MODES) for(let seed=1;seed<=16;seed++){
    let s=newRound(mode,seed),counter=seed;
    for(let step=0;step<44;step++){
      if(s.hand.every(Boolean))deals++;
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

test('catalogue and curves define a complete, rotation-neutral probability law',()=>{
  const forms=new Set(catalogue.map(x=>x.shape.id));
  assert.equal(forms.size,45);
  assert.equal(catalogue.length,forms.size);
  assert.equal(new Set(catalogue.map(x=>x.family)).size,17);
  for(const mode of MODES) for(const moves of [0,1,153,600,10000]){
    const odds=pieceDistribution(mode,moves), familyMass=new Map();
    const tiers=[0,0,0];
    assert.deepEqual(new Set(Object.keys(odds)),forms);
    for(const {shape,family,tier} of catalogue){
      const p=odds[shape.id];
      assert.ok(p>0&&p<1);
      if(familyMass.has(family))assert.equal(p,familyMass.get(family));
      else familyMass.set(family,p);
      assert.equal(tier,shape.cells.length<=3?0:shape.cells.length===4?1:2);
      tiers[tier]+=p;
    }
    const expected=Object.values(pieceOdds(mode,moves));
    for(let i=0;i<3;i++)assert.ok(Math.abs(tiers[i]-expected[i])<1e-12);
  }
});
test('native rounds do not serialize a predictable seed and current trays survive reload',()=>{
 for(const mode of MODES){
   const initial=newRound(mode);
   assert.equal(initial.seed,null);
   const loaded=JSON.parse(JSON.stringify(initial));
   assert.ok(validRound(loaded,mode));
   assert.deepEqual(loaded,initial);
   assert.equal(validRound({...loaded,seed:undefined},mode),false);
   assert.equal(validRound({...loaded,seed:-1},mode),false);
   assert.equal(validRound({...loaded,seed:4294967296},mode),false);
   assert.equal(new Set(loaded.hand.map(p=>p.color)).size,3);
   assert.deepEqual(loaded.hand.map(p=>p.shape),loaded.lastDeal);
 }
});
test('refill is independent of board occupancy, score, combo, history and available space',()=>{
  const packed=Array.from({length:64},(_,i)=>((i>>3)+i%8)%2);
  const sparse=empty();sparse[1]=1;
  let immediateLoss=0;
  for(const mode of MODES) for(let seed=1;seed<=200;seed++){
    const expected=deal(mode,201,seed);
    for(const target of [packed,sparse]){
      const board=target.slice();board[1]=0;
      const isDense=target===packed;
      const saved={...custom(board,[null,null,single]),mode,seed,moves:200,
        ...(isDense?{combo:5,lines:15,score:400,lastDeal:expected.lastDeal}:{})};
      const next=play(saved,2,1,0).next;
      assert.deepEqual(next.hand,expected.hand);
      assert.equal(next.seed,expected.seed);
      assert.deepEqual(next.board.map(v=>Number(v>0)),target);
      if(isDense&&isOver(next))immediateLoss++;
    }
  }
  assert.ok(immediateLoss>0&&immediateLoss<600,'clutter alone must not trigger rescue or forced loss');
});
test('natural repeats and high-area trays are possible, legacy-only shapes are excluded',()=>{
  for(const mode of MODES){
    const legacy=new Set(['010/111/010','110/010/011','001/111/100']);
    let seed=6301678,previous=[],dup=0,allSame=0,cross=0,overBudget=0;
    const ids=new Set();
    for(let i=0;i<16000;i++){
      const tray=deal(mode,600,seed);
      seed=tray.seed;
      const forms=tray.lastDeal;
      assert.equal(new Set(tray.hand.map(p=>p.color)).size,3);
      if(new Set(forms).size<3)dup++;
      if(forms.every(id=>id===forms[0]))allSame++;
      if(previous.includes(forms[0]))cross++;
      if(forms.reduce((sum,id)=>sum+SHAPES.get(id).cells.length,0)>15)overBudget++;
      for(const id of forms){assert.ok(!legacy.has(id));ids.add(id);}
      previous=forms;
    }
    assert.equal(ids.size,45);
    assert.ok(dup>0&&allSame>0&&cross>0&&overBudget>0,mode);
  }
});
test('seeded draw frequencies match independently computed probabilities at three stages',()=>{
 for(const mode of MODES)for(const step of [0,153,600]){
   const p=pieceDistribution(mode,step), counts={};
   let seed=983675+step;
   const n=90000;
   for(let i=0;i<n;i+=3){
     const result=deal(mode,step,seed);seed=result.seed;
     for(const id of result.lastDeal)counts[id]=(counts[id]||0)+1;
   }
   const chi=Object.entries(p).reduce((a,[id,q])=>a+((counts[id]||0)-n*q)**2/(n*q),0);
   assert.ok(chi<108,mode+' '+step+' chi2='+chi);
 }
});
