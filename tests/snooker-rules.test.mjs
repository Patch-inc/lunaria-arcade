import test from 'node:test';
import assert from 'node:assert/strict';
import { rack, DT, SNOOKER_TABLE, inSnookerD, moving, step, strike } from '../app/src/main/assets/www/physics.mjs';
import { beginShot, recordEvents } from '../app/src/main/assets/www/rules.mjs';
import { createSnooker, snookerTargets, settleSnooker } from '../app/src/main/assets/www/snooker-rules.mjs';

const reds = Array.from({ length: 15 }, (_, i) => i + 1);
const colours = [16, 17, 18, 19, 20, 21];

function table(active = [...reds, ...colours]) {
  const balls = rack('snooker', 14);
  for (const b of balls) b.out = b.id !== 0 && !active.includes(b.id);
  return balls;
}
function game(phase, fields = {}) {
  return { ...createSnooker(14), phase, breakShot: false, ballInHand: false, ...fields };
}
function stroke(match, balls, first, ids = [], nomination = null) {
  const startIds = balls.filter(b => b.id && !b.out).map(b => b.id);
  for (const id of ids) balls.find(b => b.id === id).out = true;
  return settleSnooker(match, balls, {
    first, pots: ids.map(id => ({ id, pocket: 2 })), startIds, nomination,
    railAfter: false, breakRails: [], calledPocket: null
  });
}

test('break-off starts in hand on a red; a legal safety needs no cushion or pot', () => {
  const m = createSnooker(5), b = table();
  assert.deepEqual(snookerTargets(m, b).sort((a, c) => a-c), reds);
  assert.equal(m.ballInHand, true);
  assert.equal(m.breakShot, true);
  const n = stroke(m, b, 5);
  assert.deepEqual(n.scores,[0,0]);
  assert.equal(n.turn,1); assert.equal(n.lastReason,'changeTurn');
  assert.equal(n.lastFoul,null); assert.equal(n.ballInHand,false); assert.equal(n.breakShot,false);
});

test('each legal red scores, then the shooter explicitly chooses one named colour', () => {
  const m = createSnooker(5), b = table();
  let n = stroke(m, b, 3, [2,3]);
  assert.deepEqual(m.scores,[0,0]); assert.deepEqual(n.scores,[2,0]);
  assert.equal(n.currentBreak,2); assert.equal(n.phase,'colour'); assert.equal(n.turn,0);
  assert.deepEqual(snookerTargets(n,b),colours);
  assert.deepEqual(snookerTargets({...n,nominated:19},b),[19]);
  n = stroke({...n,nominated:19},b,21,[21],21);
  assert.equal(n.phase,'reds'); assert.equal(n.currentBreak,9);
  assert.equal(n.nominated,null); assert.deepEqual(n.spottedIds,[21]);
  assert.equal(b.find(v=>v.id===21).out,false); assert.deepEqual(n.bestBreaks,[9,0]);
});

test('a missing, out-of-range or unavailable nomination incurs seven points and scores no pot', () => {
  for(const nominee of [null,1,22,19]){
    const b=table([1,2,...colours.filter(id=>id!==19)]);
    const n=stroke(game('colour'),b,17,[17],nominee);
    assert.deepEqual(n.scores,[0,7]); assert.equal(n.lastFoul,'snFoulNomination');
    assert.equal(n.lastPenalty,7); assert.equal(n.lastScorer,1); assert.equal(n.ballInHand,false);
    assert.equal(n.phase,'reds'); assert.equal(b.find(v=>v.id===17).out,false);
  }
});

test('the final red earns one choice, including yellow which must be played again in clearance', () => {
  const b=table([1,...colours]);
  let n=stroke(game('reds'),b,1,[1]);
  assert.equal(n.phase,'colour'); assert.deepEqual(snookerTargets(n,b),colours);
  n=stroke(n,b,16,[16],16); assert.deepEqual(n.scores,[3,0]);
  assert.equal(n.phase,'clearance'); assert.deepEqual(snookerTargets(n,b),[16]);
  assert.equal(b.find(v=>v.id===16).out,false);
  n=stroke(n,b,16,[16]); assert.deepEqual(n.scores,[5,0]);
  assert.equal(b.find(v=>v.id===16).out,true); assert.deepEqual(snookerTargets(n,b),[17]);
});

test('missing the nominated colour after the last red passes directly to yellow', () => {
  const b=table(colours);
  const n=stroke(game('colour',{scores:[24,18],currentBreak:9}),b,20,[],20);
  assert.equal(n.turn,1); assert.equal(n.currentBreak,0);
  assert.deepEqual(n.scores,[24,18]); assert.deepEqual(snookerTargets(n,b),[16]);
});

test('last red lost in a foul stays down; colours return and there is no last colour choice', () => {
  const b=table([1,...colours]);
  const n=stroke(game('reds'),b,1,[1,19]);
  assert.equal(n.lastFoul,'snFoulPot'); assert.deepEqual(n.scores,[0,5]);
  assert.equal(b.find(v=>v.id===1).out,true); assert.equal(b.find(v=>v.id===19).out,false);
  assert.equal(n.phase,'clearance'); assert.deepEqual(snookerTargets(n,b),[16]);
});

test('no first contact and wrong first contact use the maximum relevant value, with a four-point floor', () => {
  for(const [m,first,nominee,penalty] of [
    [game('reds'),null,null,4], [game('reds'),21,null,7],
    [game('colour'),1,17,4], [game('colour'),20,16,6], [game('colour'),null,21,7]
  ]) {
    const b=table();
    const n=stroke(m,b,first,[],nominee);
    assert.equal(n.lastPenalty,penalty); assert.equal(n.lastFoul,'foulFirst');
    assert.deepEqual(n.scores,[0,penalty]); assert.equal(n.ballInHand,false);
  }
});

test('several infringements award only the highest penalty; colours return in high-to-low order', () => {
  const b=table([5,...colours]);
  const n=stroke(game('reds',{scores:[12,11],currentBreak:12,bestBreaks:[12,11]}),b,19,[20,21,5,0]);
  assert.equal(n.lastFoul,'foulScratch'); assert.equal(n.lastPenalty,7);
  assert.deepEqual(n.scores,[12,18]); assert.equal(n.ballInHand,true); assert.equal(n.currentBreak,0);
  const white=b.find(v=>v.id===0); assert(inSnookerD(white.x,white.y));
  assert.deepEqual(n.spottedIds,[21,20]); assert.equal(b.find(v=>v.id===0).out,false);
  assert.equal(b.find(v=>v.id===5).out,true);
});

test('on clearance pocketing both the ball on and an illegal colour scores neither; both return', () => {
  const b=table(colours), n=stroke(game('clearance'),b,16,[16,21]);
  assert.equal(n.lastFoul,'snFoulPot'); assert.deepEqual(n.scores,[0,7]);
  assert.deepEqual(n.spottedIds,[21,16]); assert.deepEqual(snookerTargets(n,b),[16]);
  assert.equal(n.ballInHand,false);
});

test('a legal pot or a foul on the last black ends an untied frame; settled frames are stable', () => {
  let b=table([21]);
  let n=stroke(game('clearance',{scores:[30,30]}),b,21,[21]);
  assert.equal(n.lastReason,'snWin'); assert.equal(n.winner,0); assert.deepEqual(n.scores,[37,30]);
  assert.deepEqual(snookerTargets(n,b),[]); assert.equal(settleSnooker(n,b,{}),n);
  b=table([21]); n=stroke(game('clearance',{scores:[31,30]}),b,null);
  assert.equal(n.winner,1); assert.equal(n.turn,1); assert.deepEqual(n.scores,[31,37]);
  assert.equal(n.lastPenalty,7);
});

test('a final black that ties scores is spotted, the white returns to the D and play continues until a pot or foul', () => {
  const b=table([21]);
  let n=stroke(game('clearance',{scores:[41,48]}),b,21,[21]);
  assert.equal(n.phase,'tieBlack'); assert.equal(n.winner,null); assert.equal(n.ballInHand,true);
  assert.equal(n.lastReason,'snTieBlack'); assert.deepEqual(n.scores,[48,48]);
  assert.deepEqual(n.spottedIds,[21]); assert.deepEqual(snookerTargets(n,b),[21]);
  const opener=n.turn;
  const parallel=stroke(game('clearance',{scores:[41,48]}),table([21]),21,[21]);
  assert.equal(parallel.turn,opener);
  n=stroke(n,b,21); assert.equal(n.turn,1-opener); assert.equal(n.phase,'tieBlack'); assert.equal(n.winner,null);
  assert.equal(n.ballInHand,false);
  n=stroke(n,b,21,[21]); assert.equal(n.winner,1-opener); assert.equal(n.scores[n.winner],55);
});

test('a final black foul can create a tie without a pot; the black still returns to its own spot', () => {
  const b=table([21]), black=b.find(v=>v.id===21), origin={x:black.x,y:black.y};
  black.x=.51; black.y=.39;
  const white=b.find(v=>v.id===0); white.x=origin.x; white.y=origin.y;
  let n=stroke(game('clearance',{scores:[21,14]}),b,null);
  assert.equal(n.phase,'tieBlack'); assert.deepEqual(n.scores,[21,21]);
  assert.equal(n.lastPenalty,7); assert.equal(n.ballInHand,true);
  assert(Math.abs(black.x-origin.x)<1e-6 && Math.abs(black.y-origin.y)<1e-6);
  const offender=n.turn;
  n=stroke(n,b,null); assert.equal(n.winner,1-offender); assert.equal(n.scores[n.winner],28);
});

test('the non-striker with more than seven ahead and only black left receives the frame; an exact seven keeps it open', () => {
  let b=table([20,21]);
  let n=stroke(game('clearance',{scores:[0,14]}),b,20,[20]); assert.deepEqual(n.scores,[6,14]); assert.equal(n.winner,1);
  b=table([20,21]);
  n=stroke(game('clearance',{scores:[0,13]}),b,20,[20]); assert.deepEqual(n.scores,[6,13]);
  assert.equal(n.winner,null); assert.deepEqual(snookerTargets(n,b),[21]);
});

test('a leading player can finish an uninterrupted maximum of 147', () => {
  const b=table();
  let n=createSnooker(7);
  for(const r of reds){
    n=stroke(n,b,r,[r]); assert.equal(n.winner,null); assert.equal(n.phase,'colour');
    n=stroke(n,b,21,[21],21); assert.equal(n.winner,null);
  }
  assert.deepEqual(n.scores,[120,0]); assert.equal(n.phase,'clearance');
  for(const col of colours){
    assert.deepEqual(snookerTargets(n,b),[col]);
    n=stroke(n,b,col,[col]);
    if(col!==21) assert.equal(n.winner,null);
  }
  assert.equal(n.winner,0); assert.deepEqual(n.scores,[147,0]);
  assert.equal(n.currentBreak,147); assert.deepEqual(n.bestBreaks,[147,0]); assert.equal(n.shots,36);
});

test('multi-colour spotting preserves another pocketed colour’s free own spot', () => {
  const b=table([1,...colours]), spots=SNOOKER_TABLE.spots;
  Object.assign(b[1], spots[21]); // Occupy black spot with a red.
  b[19].x += .33;                  // Blue remains in play, away from its spot.
  const n=stroke(game('reds'),b,1,[20,21]);
  assert.equal(n.lastPenalty,7); assert.deepEqual(n.spottedIds,[21,20]);
  assert(Math.hypot(b[21].x-spots[19].x,b[21].y-spots[19].y)<1e-6);
  assert(Math.hypot(b[20].x-spots[20].x,b[20].y-spots[20].y)<1e-6);
});

test('the shared fixed-step strike and event ledger score a real red pot and penalize a follow-in', () => {
  for(const [power,scratch] of [[.24,false],[.28,true]]) {
    const b=table([1,...colours]), m=game('reds'), report=beginShot(b);
    Object.assign(b[0],{x:SNOOKER_TABLE.w/2,y:.74});
    Object.assign(b[1],{x:SNOOKER_TABLE.w/2,y:.25});
    assert(strike(b,{angle:-Math.PI/2,power,top:-.15,side:0}));
    for(let frame=0;frame<5000&&moving(b);frame++) recordEvents(report,step(b,DT));
    assert.equal(moving(b),false); assert.equal(report.first,1);
    assert.deepEqual(report.pots.map(p=>p.id),scratch?[1,0]:[1]);
    const n=settleSnooker(m,b,report);
    assert.deepEqual(n.scores,scratch?[0,4]:[1,0]);
    assert.equal(n.phase,scratch?'clearance':'colour');
    assert.equal(n.ballInHand,scratch);
    if(scratch) assert(inSnookerD(b[0].x,b[0].y));
  }
});
