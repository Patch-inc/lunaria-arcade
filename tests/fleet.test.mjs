import test from 'node:test';
import assert from 'node:assert/strict';
import {SHIPS,SEA,MISS,HIT,SUNK,validFleet,validDraft,emptyFleet,completeFleet,isVertical,snappedShip,shipCells,randomFleet,startFleetGame,fleetAction,fleetView,fleetBot} from '../app/src/main/assets/www/battleship.mjs';
import {honeycomb,bubbleAt} from '../app/src/main/assets/www/honeycomb.mjs';

const horizontal = offset => SHIPS.map((length,i)=>shipCells(offset+10*i,length,false));
const deploy = (game, first, second) => {
  game.firstShot=0;
  assert.ok(fleetAction(game,{type:'deploy',fleet:first}));
  assert.ok(fleetAction(game,{type:'deploy',fleet:second}));
};

test('fleet layouts stay on the grid, have the prescribed lengths and never overlap',()=>{
  const seen=new Set();
  for(let i=0;i<80;i++){const f=randomFleet();assert.ok(validFleet(f));seen.add(JSON.stringify(f));}
  assert.ok(seen.size>75);
  const ships=horizontal(0);
  for(const cells of [[8,9,10,11,12],[0,1,1,3,4],[0,11,22,33,44],[0,1,2,3],[-1,0,1,2,3],[90,100,110,120,130],[10,11,12,13,14]]){
    assert.equal(validFleet([cells,...ships.slice(1)]),false);
  }
  assert.equal(validFleet(null),false);
  assert.deepEqual(shipCells(9,2,false),[]);assert.deepEqual(shipCells(90,2,true),[]);
});

test('both ports start empty and incomplete layouts cannot start a match',()=>{
  const game=startFleetGame();
  for(const p of [0,1]){
    assert.deepEqual(game.fleets[p],emptyFleet());
    assert.deepEqual(fleetView(game,p).wrecks,[null,null,null,null,null]);
  }
  const layout=emptyFleet();layout[0]=[0,1,2,3,4];
  assert.ok(validDraft(layout));
  assert.equal(validFleet(layout),false);
  assert.equal(fleetAction(game,{type:'deploy',fleet:layout}),false);
  layout[1]=[0,10,20,30];assert.equal(validDraft(layout),false);
  const sparse=emptyFleet();sparse[0]=Array(5);assert.equal(validDraft(sparse),false);
});

test('grabbed segment stays under the pointer and the footprint snaps onto all four edges',()=>{
  assert.deepEqual(snappedShip(47,5,false,4),[43,44,45,46,47]);
  assert.deepEqual(snappedShip(40,5,false,3),[40,41,42,43,44]);
  assert.deepEqual(snappedShip(49,5,false,1),[45,46,47,48,49]);
  assert.deepEqual(snappedShip(3,3,true,1),[3,13,23]);
  assert.deepEqual(snappedShip(93,3,true,1),[73,83,93]);
});

test('automatic deployment respects manual berths and varies both orientations',()=>{
  const fixed=emptyFleet();fixed[2]=[0,10,20];fixed[4]=[45,46];
  for(let i=0;i<80;i++){
    const result=completeFleet(fixed);
    assert.ok(validFleet(result));assert.deepEqual(result[2],fixed[2]);assert.deepEqual(result[4],fixed[4]);
    const v=fleetBot({ready:[true,false],you:1,fleet:emptyFleet()}).fleet;
    assert.ok(validFleet(v));assert.ok([2,3].includes(v.filter(isVertical).length));
  }
  assert.deepEqual(fixed[0],[]);
});

test('only completely sunk enemy ships appear in the ledger, including touching sister-length ships',()=>{
  const g=startFleetGame();deploy(g,horizontal(0),horizontal(3));
  const radar=()=>fleetView(g,0);
  for(const [i,n] of [23,24,33,25].entries()){
    assert.ok(fleetAction(g,{type:'fire',cell:n}));
    assert.ok(fleetAction(g,{type:'fire',cell:99-i}));
    if(i<3)assert.deepEqual(radar().wrecks,Array(5).fill(null));
  }
  assert.deepEqual(radar().wrecks,[null,null,[23,24,25],null,null]);
  assert.equal(radar().radar[33],HIT);assert.deepEqual(fleetView(g,1).wrecks,Array(5).fill(null));
  radar().wrecks[2].pop();assert.deepEqual(g.fleets[1][2],[23,24,25]);
});

test('the bot pursues gaps using only public marks and can search beside a sunk ship',()=>{
  const radar=Array(100).fill(MISS);
  for(const c of [20,21,22])radar[c]=SUNK;
  radar[30]=HIT;radar[31]=SEA;radar[32]=HIT;radar[80]=SEA;
  const view={you:0,roundId:'abc',ready:[true,true],radar,wrecks:[null,null,[20,21,22],null,null]};
  assert.deepEqual(fleetBot(view),{type:'fire',cell:31});
  assert.equal(radar[31],SEA);
});

test('both fleets must deploy before firing and an invalid move leaves the state intact',()=>{
  const g=startFleetGame(), before=structuredClone(g);
  assert.equal(fleetAction(g,{type:'fire',cell:11}),false);
  assert.equal(fleetAction(g,{type:'deploy',fleet:[[1]]}),false);
  assert.deepEqual(g,before);
  deploy(g,horizontal(0),horizontal(3));
  assert.equal(g.turn,0);assert.deepEqual(g.ready,[true,true]);
  const start=structuredClone(g);
  for(const cell of [undefined,null,'0',-1,100,2.4])assert.equal(fleetAction(g,{type:'fire',cell}),false);
  assert.deepEqual(g,start);
  assert.ok(fleetAction(g,{type:'fire',cell:99}));assert.equal(g.last.mark,MISS);
  assert.ok(fleetAction(g,{type:'fire',cell:98}));assert.equal(g.turn,0);
  assert.equal(fleetAction(g,{type:'fire',cell:99}),false);assert.equal(g.turn,0);
  assert.equal(fleetAction(g,{type:'deploy',fleet:horizontal(1)}),false);
});

test('opponent can only distinguish misses, hits and the cells of a sunk ship',()=>{
  const g=startFleetGame();deploy(g,horizontal(0),horizontal(3));
  const observer=fleetView(g,0), opponent=fleetView(g,1);
  assert.deepEqual(observer.fleet,horizontal(0));assert.deepEqual(observer.radar,Array(100).fill(SEA));
  assert.equal(observer.fleets,undefined);assert.equal(observer.firstShot,undefined);
  assert.deepEqual(opponent.fleet,horizontal(3));assert.deepEqual(observer.afloat,[5,5]);
  const alt=structuredClone(g);alt.fleets[1]=horizontal(4);
  assert.deepEqual(fleetView(alt,0),observer);
  for(const [i,cell] of [43,44].entries()){
    assert.ok(fleetAction(g,{type:'fire',cell}));
    assert.equal(g.last.mark,i===0?HIT:SUNK);
    assert.ok(fleetAction(g,{type:'fire',cell:99-i}));
  }
  assert.deepEqual(fleetView(g,0).radar.slice(43,45),[SUNK,SUNK]);
  assert.deepEqual(fleetView(g,1).incoming,fleetView(g,0).radar);
  assert.deepEqual(fleetView(g,0).afloat,[5,4]);
  observer.fleet[0].pop();observer.radar[6]=HIT;assert.equal(g.fleets[0][0].length,5);assert.equal(g.shots[0][6],SEA);
});

test('all 17 hits finish the game once, including ships that touch',()=>{
  const g=startFleetGame();deploy(g,horizontal(0),horizontal(0));
  const targets=g.fleets[1].flat();
  targets.forEach((cell,i)=>{
    assert.ok(fleetAction(g,{type:'fire',cell}));
    if(i<targets.length-1)assert.ok(fleetAction(g,{type:'fire',cell:99-i}));
  });
  assert.deepEqual(g.result,{winner:0,points:[1,0]});
  assert.equal(fleetAction(g,{type:'fire',cell:75}),false);
});

test('bot follows visible aligned hits and never repeats a shot',()=>{
  const view={ready:[true,true],you:0,radar:Array(100).fill(SEA)};
  view.radar[40]=MISS;view.radar[41]=view.radar[42]=HIT;
  assert.deepEqual(fleetBot(view),{type:'fire',cell:43});
  view.radar.fill(MISS);view.radar[99]=SEA;
  assert.equal(fleetBot(view).cell,99);
});

test('staggered lattice expands without collisions and peripheral bubbles grow on approach',()=>{
  for(const count of [1,2,7,10,11,17,18,19,20,50,100]){
    const cells=honeycomb(count);
    assert.equal(cells.length,count);
    for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
      assert.ok(Math.hypot(cells[i].x-cells[j].x,cells[i].y-cells[j].y)>.999);
    }
  }
  const pitch=100,sizes=[0,50,100,150,200,300].map(x=>bubbleAt(x,0,pitch).size);
  assert.ok(sizes.every((x,i)=>!i||x<sizes[i-1]));
  assert.ok(sizes[0]>sizes[3]*2);
  assert.deepEqual(bubbleAt(0,0,pitch),{x:0,y:0,size:99,focus:1});
});
