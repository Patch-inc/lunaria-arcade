import test from 'node:test';
import assert from 'node:assert/strict';
import {duelMove,duelView,startDuel} from '../app/src/main/assets/www/duel-core.mjs';
import {fleetFollow} from '../app/src/main/assets/www/fleet-follow.mjs';
import {MISS,HIT,SUNK} from '../app/src/main/assets/www/battleship.mjs';

const fleet=[[0,1,2,3,4],[10,11,12,13],[20,21,22],[30,31,32],[40,41]];
function game(mode='solo',first=0,enabled=true){
  const match=startDuel('battleship',['a','b']);
  match.table.firstShot=first;
  const snapshot=()=>{
    const me=mode==='local'?match.players[match.table.turn]:'a';
    return {mode,me,board:duelView(match,me)};
  };
  const sounds=[],timers=new Map();
  const clock={
    setTimeout(fn,ms){timers.set(fn,ms);return fn;},
    clearTimeout(fn){timers.delete(fn);}
  };
  const follow=fleetFollow(enabled,()=>{},m=>sounds.push(m),clock);
  follow.update(snapshot());
  for(const id of match.players){
    duelMove(match,id,{type:'deploy',fleet});follow.update(snapshot());
  }
  return {follow,sounds,timers,snapshot,
    fire(cell,send=true){
      duelMove(match,match.players[match.table.turn],{type:'fire',cell});
      if(send)follow.update(snapshot());
    },
    step(){
      assert.equal(timers.size,1);
      const [[fn,ms]]=timers.entries();timers.delete(fn);fn();return ms;
    }};
}

test('show my shot, wait on my fleet, show the answer, then return to radar',()=>{
  const {follow:f,fire,step,sounds,snapshot,timers}=game();
  assert.equal(f.own,false);
  fire(50);
  assert.equal(f.own,false);assert.equal(f.view.board.last.cell,50);
  assert.equal(f.view.pendingMove,true);
  f.update(snapshot());assert.equal(step(),900);assert.equal(f.own,true);
  assert.equal(timers.size,0);
  fire(2);f.update(snapshot());assert.ok(f.receiving && f.own);
  assert.equal(step(),1350);assert.ok(!f.own && !f.receiving);
  assert.deepEqual(sounds,[MISS,HIT]);
});

test('if the opponent starts, show the home fleet until the first impact',()=>{
  const {follow:f,fire,step}=game('guest',1);
  assert.ok(f.own);fire(99);assert.ok(f.receiving);step();assert.equal(f.own,false);
});

test('rapid Wi-Fi replies and combined snapshots keep both shots and sound cues in order',()=>{
  for(const combined of [true,false]){
    const {follow:f,fire,step,sounds}=game('guest');
    fire(40);step();fire(70);step();
    fire(41,!combined);fire(71);
    assert.deepEqual(sounds,[HIT,MISS,SUNK]);
    const b=f.view.board;
    assert.deepEqual(b.wrecks[4],[40,41]);
    assert.deepEqual(b.last,{player:0,mark:SUNK,cell:41});
    assert.equal(b.incoming[71],0);
    assert.equal(step(),900);
    assert.equal(f.view.board.last.cell,71);assert.ok(f.own && f.receiving);
    assert.deepEqual(sounds,[HIT,MISS,SUNK,MISS]);
    assert.equal(step(),1350);assert.equal(f.own,false);
  }
});

test('one phone shows only the previous radar until the hand-off and waits for reveal',()=>{
  const {follow:f,fire,step,timers,sounds}=game('local');
  fire(40);
  assert.ok(f.passing && !f.own);
  assert.equal(f.view.me,'a');assert.deepEqual(f.view.board.wrecks,Array(5).fill(null));
  f.select(true);assert.equal(f.own,false);
  step();assert.equal(f.view.me,'b');assert.equal(timers.size,0);
  f.reveal();assert.ok(f.receiving);step();assert.ok(!f.own);
  fire(45);step();f.reveal();step();fire(41);
  assert.deepEqual(f.view.board.wrecks,[null,null,null,null,[40,41]]);
  step();assert.equal(timers.size,0);
  f.reveal();assert.equal(step(),1700);
  assert.deepEqual(sounds,[HIT,MISS,SUNK]);
});

test('manual selection, switching off, leaving and rematches cancel pending view changes',()=>{
  const {follow:f,fire,timers}=game();
  fire(99);f.select(true);assert.equal(timers.size,0);
  fire(98);assert.equal(f.toggle(),false);assert.equal(timers.size,0);
  assert.ok(!f.own);fire(97);assert.ok(!f.own);
  f.select(true);fire(96);assert.ok(f.own);assert.equal(timers.size,0);
  assert.ok(f.toggle());assert.ok(!f.own);
  fire(95);assert.equal(timers.size,1);
  f.update(game().snapshot());assert.equal(timers.size,0);assert.ok(!f.own);
  f.update(null);assert.equal(f.view,null);
});

test('the decisive impact stays on the correct board with no late switch',()=>{
  for(const first of [0,1]){
    const {follow:f,fire,timers,step}=game('solo',first);
    for(const [i,cell] of fleet.flat().entries()){
      fire(cell);
      if(i<16){step();fire(99-i);step();}
    }
    assert.ok(f.view.board.result);
    assert.equal(f.own,first===1);assert.equal(timers.size,0);
  }
});
