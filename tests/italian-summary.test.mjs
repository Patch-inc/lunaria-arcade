import test from 'node:test';
import assert from 'node:assert/strict';
import {startDuel,duelView,duelMove,duelBot,ITALIAN_GAMES} from '../app/src/main/assets/www/duel-core.mjs';
import {italianHandRows,scopaScores,halfValue,suitItalian} from '../app/src/main/assets/www/italian-cards.mjs';

const seats=['host','peer','partner','guest'];
const all=Array.from({length:40},(_,id)=>id);
const cardIds=row=>row.piles.flatMap(pile=>pile.cards.map(card=>card.id)).sort((a,b)=>a-b);

test('the summary is unavailable until a result exists, even after a capture',()=>{
  const game=startDuel('scopa',seats);
  for(let n=0;n<16;n++){
    const turn=game.players[game.table.turn];
    duelMove(game,turn,duelBot(duelView(game,turn),1));
    for(const id of seats){
      const board=duelView(game,id);
      assert.equal(board.result,null);
      assert.deepEqual(italianHandRows(board),[]);
      assert.equal('hands' in board,false);
      assert.equal('visibleHands' in board,false);
    }
  }
  const bank=startDuel('sette',seats);
  for(const [i,id] of seats.entries()){
    const board=duelView(bank,id);
    assert.deepEqual(italianHandRows(board),[]);
    for(const [j,hand] of board.visibleHands.entries())if(i!==j)assert.equal(hand[0],null);
  }
});

test('three sevens are fully exposed and the winning primiera uses one best card per suit',()=>{
  const theirs=[6,16,26,30,9,10,33,24,39];
  const taken=[all.filter(id=>!theirs.includes(id)),theirs];
  const sweeps=[1,3],result=scopaScores(taken,sweeps);
  const [opponent,mine]=italianHandRows({kind:'scopa',players:seats.slice(0,2),you:0,taken,sweeps,result,totals:[9,7]});
  assert.deepEqual(opponent.piles.map(p=>p.cards.at(-1).id),[6,16,26,30]);
  assert.deepEqual(opponent.piles.map(p=>p.units),[21,21,21,16]);
  assert.deepEqual(opponent.awards.map(a=>a.award),[0,0,1,1,3]);
  assert.equal(opponent.points,5);
  assert.equal(opponent.total,7);
  assert.equal(mine.total,9);
  assert.deepEqual(mine.seats,[0]);
  assert.deepEqual(cardIds(opponent),theirs.slice().sort((a,b)=>a-b));
});

test('a missing suit stays empty and an equal category never pays a point',()=>{
  const taken=[all.slice(0,10),all.slice(10)];
  const sweeps=[0,0],result=scopaScores(taken,sweeps);
  const [away,home]=italianHandRows({kind:'scopone',players:seats,you:3,taken,sweeps,result,totals:result.points});
  assert.deepEqual(home.seats,[3,1]);
  assert.deepEqual(away.seats,[0,2]);
  assert.equal(home.piles[0].cards.length,0);
  assert.equal(home.complete,false);
  assert.equal(away.piles.filter(p=>!p.cards.length).length,3);
  const tied=[all.filter(i=>i%2===0),all.filter(i=>i%2===1)];
  const split=scopaScores(tied,sweeps);
  for(const row of italianHandRows({kind:'scopa',players:seats,you:2,taken:tied,sweeps,result:split,totals:split.points})){
    assert.equal(row.awards[0].award,0);
    assert.equal(row.awards[1].award,0);
  }
});

test('Sette e mezzo shows the actual matta contribution, payouts, bank and bust separately',()=>{
  const visibleHands=[[1,9,7],[6,16],[9+10],[0,2]];
  const board={kind:'sette',players:seats,you:1,dealer:3,visibleHands,
    result:{points:[1,-1,-1,1]},totals:[3,-1,2,-4]};
  const rows=italianHandRows(board);
  assert.deepEqual(rows.map(r=>r.side),[0,2,3,1]);
  assert.deepEqual(rows[0].cards.map(c=>c.units),[4,10,1]);
  assert.equal(rows[0].value,15);
  assert.equal(rows[2].bank,true);
  assert.equal(rows[3].bust,true);
  assert.equal(rows[3].points,-1);
  board.visibleHands[0][0]=null;
  assert.equal(italianHandRows(board)[0].value,null);
  assert.ok(italianHandRows(board)[0].cards.every(c=>c.units===null));
});

for(const kind of ITALIAN_GAMES)for(const count of kind==='scopone'?[4]:[2,4]){
  test(`${kind} · ${count} seats · each projected and restored hand accounts for exactly the visible cards`,()=>{
    const players=seats.slice(0,count);
    let game=startDuel(kind,players);
    for(let n=0;n<80&&!game.result;n++){
      const turn=players[game.table.turn];
      duelMove(game,turn,duelBot(duelView(game,turn),1));
    }
    assert.ok(game.result);
    for(const [you,id] of players.entries()){
      const board=JSON.parse(JSON.stringify(duelView(game,id)));
      const snapshot=structuredClone(board);
      const rows=italianHandRows(board);
      assert.deepEqual(board,snapshot);
      assert.equal(rows.at(-1).mine,true);
      assert.equal(rows.at(-1).seats[0],you);
      assert.equal(rows.filter(row=>row.mine).length,1);
      assert.deepEqual(rows.flatMap(r=>r.seats).sort(),players.map((_,i)=>i));
      if(kind!=='sette')assert.deepEqual(rows.flatMap(cardIds).sort((a,b)=>a-b),all);
      for(const row of rows){
        const side=row.side;
        assert.equal(row.points,game.result.points[side]);
        assert.equal(row.total,game.totals[side]);
        if(kind==='sette'){
          assert.deepEqual(row.cards.map(c=>c.id),game.table.hands[side]);
          assert.equal(row.cards.reduce((s,c)=>s+c.units,0),halfValue(game.table.hands[side]));
          continue;
        }
        assert.deepEqual(cardIds(row),game.table.taken[side].slice().sort((a,b)=>a-b));
        for(const pile of row.piles)assert.ok(pile.cards.every(c=>suitItalian(c.id)===pile.suit));
        const units=row.piles.reduce((s,pile)=>s+pile.units,0);
        if(kind==='briscola')assert.equal(row.points,units);
        else if(kind==='tressette'){
          assert.equal(row.last,game.table.last.player%2===side);
          assert.equal(row.points,Math.floor(units/3)+Number(row.last));
        }else{
          assert.equal(row.awards.reduce((s,a)=>s+a.award,0),row.points);
          if(row.complete)assert.equal(units,game.result.stats[side].prime);
        }
      }
    }
    if(!game.matchDone){
      game=startDuel(kind,players,game);
      assert.deepEqual(italianHandRows(duelView(game,players[0])),[]);
    }
  });
}
