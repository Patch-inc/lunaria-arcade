import test from 'node:test';
import assert from 'node:assert/strict';
import {startChess,chessMoves,chessAction,chessView,chessBot} from '../app/src/main/assets/www/chess.mjs';

const index=square=>'abcdefgh'.indexOf(square[0])+8*(8-Number(square[1]));
function setup(fen) {
  const [layout,player,castling,ep,clock]=fen.split(' ');
  const board=[...layout.replaceAll('/','')].flatMap(c=>Number(c)?Array(Number(c)).fill(''):[c]);
  assert.equal(board.length,64);
  let rights=0;
  for(const [i,symbol] of [...'KQkq'].entries())if(castling.includes(symbol))rights|=1<<i;
  return {...startChess(),board,turn:player==='w'?0:1,rights,ep:ep==='-'?-1:index(ep),halfmove:Number(clock)||0,positions:[]};
}
function move(uci) {
  const action={type:'move',from:index(uci),to:index(uci.slice(2))};
  if(uci[4])action.promotion=uci[4];
  return action;
}
function play(table,line) {
  for(const uci of line.split(' '))assert.equal(chessAction(table,move(uci)),true,uci);
}
function perft(table,depth) {
  const moves=chessMoves(table);
  if(depth===1)return moves.length;
  let count=0;
  for(const action of moves){
    const child=structuredClone(table);
    assert.ok(chessAction(child,action));
    count+=perft(child,depth-1);
  }
  return count;
}

test('standard perft counts cover checks, castling, pinned pieces and en passant',()=>{
  const initial=startChess();
  assert.equal(chessMoves(initial).length,20);
  assert.equal(perft(initial,3),8902);
  const kiwipete=setup('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  assert.equal(perft(kiwipete,3),97862);
  const rookEndgame=setup('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1');
  assert.equal(perft(rookEndgame,3),2812);
});

test('illegal input, a stale turn and changes to a view leave the saved board intact',()=>{
  const game=startChess(), copy=structuredClone(game);
  for(const action of [null,{},move('e2e5'),move('a7a5'),move('e2e4q'),{type:'move',from:'52',to:36}]){
    assert.equal(chessAction(game,action),false);
  }
  const view=chessView(game,0);
  view.board.fill('');view.history.push('Nf3');view.positions.length=0;
  assert.deepEqual(chessView(game,1).moves,[]);
  assert.deepEqual(game,copy);
  play(game,'e2e4');
  assert.equal(chessAction(game,move('e2e4')),false);
  assert.equal(chessAction(game,{type:'resign'}),true);
  assert.deepEqual(game.result,{winner:0,points:[1,0],reason:'resign'});
  assert.equal(chessAction(game,move('e7e5')),false);
});

test('castling moves both pieces, avoids attacked transit squares and never restores lost rights',()=>{
  const game=setup('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  play(game,'e1g1 e8c8');
  assert.deepEqual(game.history,['O-O','O-O-O']);
  assert.equal(game.board[index('f1')],'R');
  assert.equal(game.board[index('d8')],'r');
  assert.equal(game.rights,0);
  const unsafe=setup('k4r2/8/8/8/8/8/8/4K2R w K - 0 1');
  assert.equal(chessAction(unsafe,move('e1g1')),false);
  const moved=setup('k7/8/8/8/8/8/8/4K2R w K - 0 1');
  play(moved,'h1h2 a8a7 h2h1 a7a8');
  assert.equal(chessAction(moved,move('e1g1')),false);
  const capture=setup('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  play(capture,'a1a8');
  assert.equal(capture.rights,5);
});

test('en passant is immediate, removes the captured pawn and cannot expose the king',()=>{
  const game=startChess();
  play(game,'e2e4 a7a6 e4e5 d7d5');
  const delayed=structuredClone(game);
  play(game,'e5d6');
  assert.equal(game.board[index('d5')],'');
  assert.equal(game.last.san,'exd6');
  assert.deepEqual(game.captured,['p']);
  play(delayed,'h2h3 a6a5');
  assert.equal(chessAction(delayed,move('e5d6')),false);
  const pinned=setup('k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  assert.equal(chessAction(pinned,move('e5d6')),false);
});

test('promotion requires a legal choice, records check and supports all four pieces',()=>{
  const position=setup('7k/P7/8/8/8/8/8/7K w - - 0 1');
  assert.equal(chessAction(position,move('a7a8')),false);
  assert.equal(chessAction(position,move('a7a8k')),false);
  for(const symbol of 'qrbn'){
    const game=structuredClone(position);
    play(game,'a7a8'+symbol);
    assert.equal(game.board[0],symbol.toUpperCase());
    if('bn'.includes(symbol))assert.equal(game.result.reason,'material');
    else assert.equal(game.last.san,'a8='+symbol.toUpperCase()+'+');
  }
  const knights=setup('4k3/8/8/8/8/8/8/1N2KN2 w - - 0 1');
  play(knights,'b1d2');
  assert.equal(knights.last.san,'Nbd2');
});

test('mate, stalemate, repetition and the fifty-move rule settle a game',()=>{
  const mate=startChess();
  play(mate,'f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual(mate.result,{winner:1,points:[0,1],reason:'mate'});
  assert.equal(mate.last.san,'Qh4#');
  assert.deepEqual(chessView(mate,0).moves,[]);
  const stale=setup('k7/2Q5/2K5/8/8/8/8/8 w - - 0 1');
  play(stale,'c7b6');
  assert.deepEqual(stale.result,{winner:null,points:[0.5,0.5],reason:'stalemate'});
  const repeat=startChess();
  play(repeat,'e2e4 g8f6 g1f3 f6g8 f3g1 g8f6 g1f3 f6g8 f3g1');
  assert.equal(repeat.result.reason,'repetition');
  const quiet=setup('k7/8/8/8/8/8/1R6/4K3 w - - 99 50');
  play(quiet,'b2b3');
  assert.equal(quiet.result.reason,'fifty');
});

test('all CPU levels find immediate mate with room player IDs, without mutating the view',()=>{
  for(const level of [0,1,2]){
    const game=startChess(level);
    play(game,'f2f3 e7e5 g2g4');
    const view={...chessView(game,1),turn:'b0'};
    const before=structuredClone(view);
    assert.deepEqual(chessBot(view),move('d8h4'));
    assert.deepEqual(view,before);
    assert.equal(chessBot(chessView(game,0)),null);
  }
});

test('medium and hard CPU decline a poisoned rook protected by a pawn',()=>{
  for(const level of [1,2]){
    const game=setup('7k/8/2p5/3r4/8/8/8/3Q3K w - - 0 1');
    game.level=level;
    const choice=chessBot(chessView(game,0));
    assert.notDeepEqual(choice,move('d1d5'));
    assert.ok(chessAction(game,choice));
  }
});

