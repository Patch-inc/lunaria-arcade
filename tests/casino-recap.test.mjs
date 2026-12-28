import test from 'node:test';
import assert from 'node:assert/strict';
import {pokerRank,pokerStart,pokerMove,pokerView} from '../app/src/main/assets/www/poker.mjs';
import {createBJ,viewBJ,nextBJ,actBJ,bjValue} from '../app/src/main/assets/www/blackjack.mjs';
import {bestFive,pokerRecap,blackjackRecap,bjExamples} from '../app/src/main/assets/www/casino-recap.mjs';

test('Best five supports the board, wheel, kickers and private cards',()=>{
  const royal=[35,36,37,38,26];
  const board=bestFive(royal,[12,25]);
  assert.equal(board.category,8);
  assert.deepEqual(board.cards,[26,38,37,36,35]);
  assert.deepEqual(bestFive([0,14,28,42,16],[4,12]).cards,[4,42,28,14,0]);
  for(const hand of [[12,26,25,38,39,6,16],[13,26,8,7,10,9,38],[1,15,29,43,5,39,0]]){
    const result=bestFive(hand.slice(2),hand.slice(0,2));
    assert.equal(pokerRank(result.cards),pokerRank(hand));
  }
  assert.equal(bestFive(royal,[null,null]),null);
});

test('The review cannot recover folded or unrevealed poker cards, including after a fold win',()=>{
  const state=pokerStart(['a','b'],{button:0});
  assert.equal(pokerRecap(pokerView(state,'a')),null);
  const end=pokerMove(state,state.players[state.turn].id,{type:'fold'});
  for(const id of ['a','b']){
    const recap=pokerRecap(pokerView(end,id));
    assert.equal(recap.rows.length,1);
    assert.deepEqual(recap.rows[0].hole,[]);
    assert.equal(recap.rows[0].best,null);
    assert.equal(recap.rows[0].award,20);
  }
  const b={phase:'finished',board:[25,38,39,6,16],players:[
    {id:'a',inHand:true,hole:[12,26]},{id:'b',inHand:true,hole:[null,null]},
    {id:'c',inHand:true,folded:true,hole:[0,1]},{id:'d',inHand:false,hole:[]}
  ],pots:[{winners:[{id:'a',amount:5},{id:'b',amount:5}]},{winners:[{id:'a',amount:2}]},{refund:true,winners:[{id:'b',amount:10}]}]};
  const rows=pokerRecap(b).rows;
  assert.deepEqual(rows.map(row=>[row.id,row.award]),[['a',7],['b',5]]);
  assert.equal(rows[1].best,null);
  assert.deepEqual(rows[1].hole,[]);
  assert.equal(rows[0].best.category,6);
});

test('Blackjack review is unavailable until the hole card is legitimately exposed',()=>{
  const s=createBJ(['a']);
  s.shoe.push(...[7,5,33,25,15,51,38,27].reverse());
  nextBJ(s);
  assert.equal(blackjackRecap(viewBJ(s,'a')),null);
  actBJ(s,'a','split');
  assert.deepEqual(s.seats[0].hands.map(h=>h.cards),bjExamples[2].after);
  actBJ(s,'a','double');
  actBJ(s,'a','stand');
  const b=viewBJ(s,'a');
  const result=blackjackRecap(b);
  assert.deepEqual(result.dealer,bjExamples[3].after[0]);
  assert.equal(result.total,18);
  assert.deepEqual(result.rows[0].hands.map(h=>[h.total,h.result,h.points]),[[21,'win',2],[18,'push',0]]);
  assert.equal(result.rows[0].delta,2);
  assert.equal(blackjackRecap({...b,dealer:[5,null]}),null);
});

test('Blackjack demos have correct hand values including soft ace',()=>{
  assert.deepEqual(bjValue(bjExamples[0].before[0]),{total:17,soft:true});
  assert.deepEqual(bjExamples.map(m=>m.after.map(h=>bjValue(h).total)),[[16],[21],[11,18],[18]]);
});
