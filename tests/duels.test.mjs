import test from 'node:test';
import assert from 'node:assert/strict';
import {DUELS,startDuel,duelView,duelBot,duelMove} from '../app/src/main/assets/www/duel-core.mjs';
import {startBackgammon,backgammonMoves,backgammonAction,backgammonPoints,BAR,OFF} from '../app/src/main/assets/www/backgammon.mjs';
import {startItalian,italianAction,italianView,scopaCaptures,scopaScores,halfValue,trickChoices} from '../app/src/main/assets/www/italian-cards.mjs';

function position(dice,points,bar=[0,0]){
  const board=Array(24).fill(0);
  for(const [i,n] of points)board[i]=n;
  return {board,bar,off:[0,0],turn:0,dice,roll:dice.slice(),opening:false};
}
test('opening, bar priority, blocked entries, hits and doubles use physical stones',()=>{
  const s=startBackgammon();assert.notEqual(s.dice[0],s.dice[1]);assert.equal(s.board.filter(n=>n>0).reduce((a,b)=>a+b),15);
  const a=position([1,2],[[23,-2],[22,-1],[5,1]],[1,0]);
  const m=backgammonMoves(a);assert.deepEqual(m,[{from:BAR,to:22,die:2}]);assert.ok(backgammonAction(a,{type:'step',...m[0]}));
  assert.deepEqual(a.bar,[0,1]);assert.equal(a.board[22],1);
  const d=position([2,2,2,2],[[9,1]]);
  for(let i=0;i<4;i++){const m=backgammonMoves(d)[0];assert.ok(m);assert.ok(backgammonAction(d,{type:'step',...m}));}
  assert.equal(d.turn,1);assert.equal(d.board[1],1);
});
test('must use the higher die if only one can play, and both when an order allows it',()=>{
  const s=position([1,2],[[5,1],[2,-2]]);assert.deepEqual(backgammonMoves(s),[{from:5,to:3,die:2}]);
  const ordered=position([1,2],[[5,1],[3,-2]]);
  assert.deepEqual(backgammonMoves(ordered),[{from:5,to:4,die:1}]);
  assert.equal(backgammonAction(ordered,{type:'step',from:5,to:3,die:2}),false);
});
test('bearing off needs all stones home and oversized dice take the farthest checker',()=>{
  const s=position([6],[[1,1],[3,1]]);
  assert.deepEqual(backgammonMoves(s),[{from:3,to:OFF,die:6}]);s.board[12]=1;assert.ok(backgammonMoves(s).every(m=>m.to!==OFF));
  const finished=position([],[[0,-1]]);assert.equal(backgammonPoints(finished,0),3);
  finished.board[0]=0;finished.board[14]=-15;assert.equal(backgammonPoints(finished,0),2);
  finished.off[1]=1;assert.equal(backgammonPoints(finished,0),1);
});
test('scopa enforces a single matching rank before sums, permits alternative sums and scores primiera',()=>{
  assert.deepEqual(scopaCaptures([0,11,2,12],22),[[2],[12]]);
  assert.deepEqual(scopaCaptures([0,1,10,12],3),[[0,1,10],[0,12],[10,12]]);
  const s=startItalian('scopa',1);
  Object.assign(s,{hands:[[3],[18]],turn:0,stock:[],table:[0,1,10,12]});
  assert.equal(italianAction(s,{type:'card',card:3,take:[0,1]}),false);
  assert.ok(italianAction(s,{type:'card',card:3,take:[10,12]}));assert.deepEqual(s.table,[0,1]);
  const score=scopaScores([[6,16,26,36],[0,10,20,30]],[1,0]);
  assert.deepEqual(score.points,[3,0]);assert.equal(score.stats[0].prime,84);
  const last=startItalian('scopa',1);Object.assign(last,{turn:0,hands:[[0],[]],table:[10],stock:[]});
  assert.ok(italianAction(last,{type:'card',card:0,take:[10]}));assert.equal(last.sweeps[0],0);
});
test('trumps, briscola draw order, tressette suit obligation and public draws',()=>{
  const b=startItalian('briscola',1);Object.assign(b,{hands:[[20],[2]],turn:0,stock:[0,17],trump:0});
  assert.ok(italianAction(b,{type:'card',card:20}));assert.ok(italianAction(b,{type:'card',card:2}));
  assert.equal(b.turn,1);assert.deepEqual(b.hands,[[0],[17]]);assert.deepEqual(b.last.drawn,[]);
  assert.deepEqual(trickChoices('tressette',[12,2],10),[12]);
  const t=startItalian('tressette',1);Object.assign(t,{hands:[[0],[1,19]],turn:0,stock:[7,8]});
  assert.ok(italianAction(t,{type:'card',card:0}));assert.equal(italianAction(t,{type:'card',card:19}),false);
  assert.ok(italianAction(t,{type:'card',card:1}));assert.equal(t.turn,1);assert.deepEqual(t.last.drawn,[7,8]);
  assert.deepEqual(italianView(t,0).other,[]);
});
test('sette e mezzo handles half-points, the wild king, ties, hidden card and busts',()=>{
  assert.equal(halfValue([9]),1);assert.equal(halfValue([9,17]),15);assert.equal(halfValue([2,9]),14);
  const s=startItalian('sette',1);Object.assign(s,{hands:[[6,17],[16,8]],turn:0,stock:[5]});
  assert.deepEqual(italianView(s,1).other,[null,17]);assert.ok(italianAction(s,{type:'stand'}));
  assert.deepEqual(italianView(s,1).other,[6,17]);assert.ok(italianAction(s,{type:'stand'}));assert.deepEqual(s.result.points,[0,2]);
  const b=startItalian('sette',1);Object.assign(b,{hands:[[6],[0]],turn:0,stock:[5]});
  assert.ok(italianAction(b,{type:'hit'}));assert.equal(b.result.winner,1);
});
for(const game of DUELS)test(game+' plays to a scored conclusion with no secret opposing hand in its views',()=>{
  for(let run=0;run<8;run++){
    let g=startDuel(game,game==='scopone'?['one','two','three','four']:['one','two']);let actions=0;
    while(!g.matchDone && actions<12000){
      if(g.result){g=startDuel(game,g.players,g);continue;}
      const p=g.players[g.table.turn],v=duelView(g,p);
      assert.equal(v.turn,p);assert.equal(v.stock,undefined);assert.equal(v.hands,undefined);
      if(['briscola','scopa','tressette'].includes(game))assert.deepEqual(v.other,[]);
      if(game==='backgammon')for(const [i,sign] of [[0,1],[1,-1]])assert.equal(g.table.board.reduce((n,x)=>n+Math.max(0,x*sign),0)+g.table.off[i]+g.table.bar[i],15);
      const action=duelBot(v);assert.throws(()=>duelMove(g,g.players[(g.table.turn+1)%g.players.length],action));
      duelMove(g,p,action);actions++;
    }
    assert.ok(g.matchDone,game+' stalled');assert.ok(g.result);
    if(game==='briscola')assert.equal(g.result.points[0]+g.result.points[1],120);
    if(game==='scopa'||game==='tressette'||game==='briscola')assert.equal(new Set(g.table.taken.flat()).size,40);
  }
});

