import test from 'node:test';
import assert from 'node:assert/strict';
import { cardFace, tableSeats } from '../app/src/main/assets/www/card-faces.mjs';

test('all 52 table cards display their single suit in the correct colour', () => {
  const ranks = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
  const suits = ['\u2663','\u2666','\u2665','\u2660'];
  for (let card = 0; card < 52; card++) {
    const suit = Math.floor(card / 13);
    const rank = ranks[card % 13];
    const html = cardFace(card, 2);
    assert.ok(html.includes('aria-label="' + rank + suits[suit] + '"'));
    assert.equal(html.match(/<i[^>]*>([^<]*)<\/i>/)[1], suits[suit]);
    assert.equal(html.includes('ct-red'), suit === 1 || suit === 2);
    assert.ok(html.includes('data-tile="' + card + '-2"'));
  }
});

test('hidden cards keep their back and contain no face, rank or suit', () => {
  const html = cardFace(null, 1);
  assert.match(html, /data-tile="back-1"/);
  assert.match(html, /\u2727/);
  assert.doesNotMatch(html, /<b>|[\u2660\u2663\u2665\u2666]/);
});

test('a guest sees every other seat once in playing order, with the bank kept clear', () => {
  for (const holdem of [true,false]) for (let n=holdem?2:1;n<=8;n++){
    const players=Object.freeze(Array.from({length:n},(_,id)=>Object.freeze({id})));
    for (const me of players) {
      const positions=tableSeats(players,me.id,holdem);
      assert.deepEqual(Object.values(positions).flat(),[...players.slice(me.id+1),...players.slice(0,me.id)]);
      assert.equal(positions.west.length,positions.east.length);
      assert.ok(positions.west.length<=(holdem?2:3));
      assert.ok(positions.north.length<=(holdem?3:0));
      assert.ok(positions.near.length<=(holdem?0:1));
    }
  }
});
