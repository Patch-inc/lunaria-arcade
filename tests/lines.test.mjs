import test from 'node:test';
import assert from 'node:assert/strict';
import {openCards} from '../app/src/main/assets/www/card-session.mjs';
import {LINES,startLines,linesAction,linesView,linesBot,fourLanding} from '../app/src/main/assets/www/lines-core.mjs';

const play=index=>({type:'play',index});
const view=t=>linesView(t,t.turn);
function replay(t,steps){
  for(const index of steps){
    assert.ok(view(t).moves.includes(index),'legal move '+index);
    assert.ok(linesAction(t,play(index)));
  }
  return t;
}
function reject(t,...actions){
  const before=structuredClone(t);
  for(const action of actions)assert.equal(linesAction(t,action),false);
  assert.deepEqual(t,before);
}
const draw={winner:null,points:[0,0],line:[]};

test('line tables expose moves only to the active seat and reject malformed input atomically',()=>{
  assert.throws(()=>startLines('bad'),/invalid/);
  for(const [kind,count] of [['four',7],['tris',9],['megatris',81]]){
    const t=startLines(kind,2,1);
    assert.equal(t.level,2);
    assert.equal(t.turn,1);
    assert.deepEqual(view(t).moves,Array.from({length:count},(_,i)=>i));
    assert.deepEqual(linesView(t,0).moves,[]);
    assert.equal(linesBot(linesView(t,0)),null);
    reject(t,null,{},[],{type:'other',index:0},...[null,undefined,'0',-1,0.5,count,Infinity,NaN].map(play));
    const v=view(t);v.cells[0]=1;v.zones[1]=0;v.moves.length=0;
    assert.deepEqual(t,startLines(kind,2,1));
  }
});

test('discs fall to the first gap, a full column rejects moves, no wrap-around',()=>{
  const t=startLines('four');
  for(let row=5;row>=0;row--){
    assert.equal(fourLanding(t.cells,6),row*7+6);
    replay(t,[6]);
    assert.equal(t.last,row*7+6);
    assert.equal(t.cells[t.last],1-row%2);
  }
  for(const col of [6,7,-1,1.2,'1'])assert.equal(fourLanding(t.cells,col),-1);
  assert.equal(view(t).moves.includes(6),false);
  reject(t,play(6));
  const edge=replay(startLines('four'),[0,6,6,5,5,4,1]);
  assert.deepEqual(edge.cells.slice(33,37),[0,0,0,0]);
  assert.equal(edge.result,null);
});

test('four detects both diagonals, horizontal and vertical wins, including player two and a full-board draw',()=>{
  const cases=[
    [[0,6,1,6,2,6,3],[35,36,37,38]],
    [[0,1,0,1,0,1,0],[14,21,28,35]],
    [[0,1,1,2,3,2,2,3,5,3,3],[17,23,29,35]],
    [[6,5,5,4,3,4,4,3,1,3,3],[17,25,33,41]]
  ];
  for(const [steps,line] of cases){
    const t=replay(startLines('four',1,1),steps);
    assert.deepEqual(t.result,{winner:1,points:[0,1],line});
    assert.deepEqual(view(t).moves,[]);
    assert.equal(linesBot(view(t)),null);
    reject(t,play(4));
  }
  const t=replay(startLines('four'),[0,1,2,5,5,0,2,6,0,0,5,2,5,0,4,1,4,2,2,4,6,4,2,5,6,0,6,5,1,6,4,3,6,3,3,4,1,1,1,3,3,3]);
  assert.deepEqual(t.result,draw);
  assert.equal(t.cells.includes(null),false);
});

test('Tris resolves all 255,168 legal games, and hard mode chooses an optimal move in each live position',()=>{
  const cache=new Map();
  function solve(t){
    const key=t.cells.map(x=>x===null?'-':x).join('');
    if(cache.has(key))return cache.get(key);
    const stats={scores:[0,0,0],value:-1};
    if(t.result){
      stats.scores[t.result.winner??2]++;
      stats.value=t.result.winner===null?0:-1;
    }else{
      const v=view(t),choice=linesBot(v);
      let selected;
      for(const index of v.moves){
        const next={...t,cells:t.cells.slice()};
        assert.ok(linesAction(next,play(index)));
        const child=solve(next);
        for(let i=0;i<3;i++)stats.scores[i]+=child.scores[i];
        const value=child.value===0?0:-child.value;
        stats.value=Math.max(stats.value,value);
        if(choice.index===index)selected=value;
      }
      assert.equal(selected,stats.value,key);
    }
    cache.set(key,stats);
    return stats;
  }
  assert.deepEqual(solve(startLines('tris',2)),{value:0,scores:[131184,77904,46080]});
  assert.equal(cache.size,5478);
});

test('MegaTris routes by the local square and grants free choice for a previously closed or newly won destination',()=>{
  const t=replay(startLines('megatris'),[1]);
  assert.equal(t.forced,1);
  assert.deepEqual(view(t).moves,[9,10,11,12,13,14,15,16,17]);
  reject(t,play(0),play(18));
  replay(t,[9]);
  reject(t,play(1));
  replay(t,[2,18,0]);
  assert.equal(t.zones[0],0);
  assert.deepEqual(t.lines[0],[0,1,2]);
  assert.equal(t.forced,null);
  assert.equal(view(t).moves.length,70);
  reject(t,play(8));
  replay(t,[27]);
  assert.equal(t.forced,null);
  const v=view(t);v.lines[0].length=0;
  assert.deepEqual(t.lines[0],[0,1,2]);
});

// A legal game in which zone 5 draws, leaving one playable board with
// a winning line available to the second player.
const endgame=[71,75,31,36,0,2,20,22,44,77,46,12,28,14,53,72,1,11,18,5,51,54,7,65,23,47,19,17,78,55,41,52,67,38,4,39,29,69,60,57,35,76,43,66,32,49,37,64,40,63,50,45,58,48];
test('MegaTris counts a drawn subgrid for neither side and only wins with a macro line',()=>{
  const t=replay(startLines('megatris'),endgame);
  assert.deepEqual(t.zones,[0,1,0,0,0,2,null,1,1]);
  assert.deepEqual(t.lines[5],[]);
  assert.equal(t.result,null);
  assert.deepEqual(view(t).moves,[56,59,61,62]);
  replay(t,[59]);
  assert.equal(t.forced,null); // Sent to the drawn subgrid.
  replay(t,[56]);
  assert.deepEqual(t.result,{winner:1,points:[0,1],line:[6,7,8]});
  const v=view(t);v.result.line.reverse();v.result.points.fill(2);
  assert.deepEqual(t.result,{winner:1,points:[0,1],line:[6,7,8]});
  reject(t,play(61));
});

test('MegaTris ends in a draw once every subgrid closes without a macro line',()=>{
  const steps=[33,58,44,75,30,34,64,12,27,7,67,38,24,55,17,76,42,57,79,63,6,62,78,61,66,48,3,13,43,69,45,5,53,74,22,80,77,50,47,20,19,16,71,72,0,52,65,25,68,51,14,49,26,23,21,10,18];
  const t=replay(startLines('megatris'),steps);
  assert.deepEqual(t.zones,[0,1,0,0,0,1,1,0,1]);
  assert.ok(t.cells.includes(null));
  assert.deepEqual(t.result,draw);
  assert.deepEqual(view(t).moves,[]);
});

test('all levels finish a win, block a one-move loss and preserve view data after JSON transfer',()=>{
  for(const [kind,steps,index] of [
    ['tris',[0,4,1,6],2],['tris',[0,4,1],2],
    ['four',[0,6,1,6,2,6],3],['four',[0,6,1,6,2],3],
    ['megatris',endgame,56],['megatris',[...endgame,59],56]
  ])for(const level of [0,1,2]){
    const t=replay(startLines(kind,level),steps);
    const v=JSON.parse(JSON.stringify(view(t)));
    v.turn='network-seat';
    const copy=structuredClone(v);
    assert.deepEqual(linesBot(v),play(index));
    assert.deepEqual(v,copy);
  }
});

for(const game of LINES)test(game+' local match resumes on the right seat, rejects stale moves and alternates the opening player',async t=>{
  const data=new Map(),errors=[];
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)
  }});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'localStorage',old);else delete globalThis.localStorage;});
  // A fresh tab after closure has no prior session.
  const prev=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    getItem:()=>null,setItem:()=>{},removeItem:()=>{}
  }});
  t.after(()=>{if(prev)Object.defineProperty(globalThis,'sessionStorage',prev);else delete globalThis.sessionStorage;});
  t.mock.method(globalThis,'setTimeout',()=>undefined);
  const open=()=>openCards(game,null,(_,err)=>{if(err)errors.push(err)});
  let s=open();
  t.after(()=>s.dispose());
  await s.start('local','Luna',0,{level:2});
  const first=s.view().board.turn;
  const steps=game==='four'?[0,1,0,1,0,1,0]:game==='tris'?[0,3,1,4,2]:[...endgame,59,56];
  for(const [i,index] of steps.entries()){
    const v=s.view();
    assert.equal(v.board.level,2);
    assert.equal(v.me,v.board.turn);
    assert.equal(v.board.players[v.board.you],v.me);
    assert.equal(v.board.moves.includes(index),true);
    await s.command('move',play(index),v.rev-1);
    assert.deepEqual(s.view(),v);
    await s.command('move',play(index),v.rev);
    assert.equal(s.view().rev,v.rev+1);
    if(i===2){
      const inProgress=s.view();
      s.dispose();s=open();
      assert.deepEqual(s.view(),inProgress);
    }
  }
  const done=s.view();
  assert.equal(done.phase,'finished');
  assert.equal(done.board.turn,null);
  assert.deepEqual(done.board.totals,done.board.result.points);
  assert.deepEqual(done.board.moves,[]);
  await s.command('rematch',null,done.rev);
  assert.equal(s.view().phase,'playing');
  assert.notEqual(s.view().board.turn,first);
  assert.ok(s.view().board.cells.every(v=>v===null));
  assert.deepEqual(errors,[]);
});
