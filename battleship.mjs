import {randomIndex} from './deck.mjs';

export const SIDE = 10;
export const SHIPS = [5,4,3,3,2];
export const SEA = 0, MISS = 1, HIT = 2, SUNK = 3;
const area = SIDE*SIDE;
const validCell = cell => Number.isInteger(cell) && cell>=0 && cell<area;
export const emptyFleet = () => SHIPS.map(()=>[]);
export const isVertical = cells => cells.length>1 && cells[1]-cells[0]===SIDE;

export function shipCells(start,length,vertical) {
  if(!validCell(start) || (vertical?Math.floor(start/SIDE):start%SIDE)+length>SIDE)return [];
  return Array.from({length},(_,i)=>start+i*(vertical?SIDE:1));
}

export function fitsShip(fleet,index,cells) {
  return cells.length===SHIPS[index] && fleet.every((other,i)=>i===index||!other.some(cell=>cells.includes(cell)));
}

export function validDraft(fleet) {
  if(!Array.isArray(fleet)||fleet.length!==SHIPS.length)return false;
  const occupied=new Set();
  for(let i=0;i<SHIPS.length;i++){
    const ship=fleet[i];
    if(!Array.isArray(ship))return false;
    if(!ship.length)continue;
    if(ship.length!==SHIPS[i])return false;
    const expected=shipCells(ship[0],ship.length,isVertical(ship));
    for(let j=0;j<ship.length;j++){
      const cell=ship[j];
      if(!validCell(cell)||cell!==expected[j]||occupied.has(cell))return false;
      occupied.add(cell);
    }
  }
  return true;
}
export const validFleet = fleet => validDraft(fleet) && fleet.every(ship=>ship.length>0);

const placements = new Map();
for(const length of new Set(SHIPS)){
  const all=[];
  for(let start=0;start<area;start++)for(const vertical of [false,true]){
    const cells=shipCells(start,length,vertical);
    if(cells.length)all.push({cells,vertical});
  }
  placements.set(length,all);
}
const neighbours=Array.from({length:area},(_,cell)=>[cell-SIDE,cell+SIDE,
  cell%SIDE?cell-1:-1,cell%SIDE<SIDE-1?cell+1:-1].filter(validCell));

export function snappedShip(cell,length,vertical,grab=0) {
  if(!validCell(cell))return [];
  const axis=vertical?Math.floor(cell/SIDE):cell%SIDE;
  const start=Math.max(0,Math.min(SIDE-length,axis-grab));
  return shipCells(cell+(start-axis)*(vertical?SIDE:1),length,vertical);
}

// Leave the player's placed pieces alone. Weight the free berths by how much
// open water separates them from other ships, with a different mix each game.
export function completeFleet(draft=emptyFleet()) {
  if(!validDraft(draft))return null;
  const fleet=draft.map(ship=>ship.slice()), occupied=new Set(fleet.flat());
  const blanks=SHIPS.map((_,i)=>i).filter(i=>!fleet[i].length);
  const existing=fleet.filter(isVertical).length;
  const target=Math.max(0,Math.min(blanks.length,2+randomIndex(2)-existing));
  const directions=blanks.map((_,i)=>i<target);
  for(let i=directions.length-1;i>0;i--){const j=randomIndex(i+1);[directions[j],directions[i]]=[directions[i],directions[j]];}
  for(const [k,i] of blanks.entries()){
    const available=placements.get(SHIPS[i]).filter(p=>p.cells.every(cell=>!occupied.has(cell)));
    let choices=available.filter(p=>p.vertical===directions[k]);
    if(!choices.length)choices=available;
    if(!choices.length)return null;
    let total=0;
    const weights=choices.map(({cells})=>{
      const contact=cells.reduce((n,cell)=>n+neighbours[cell].filter(adj=>occupied.has(adj)).length,0);
      const weight=Math.max(1,Math.round(60/(1+contact*5)));
      total+=weight;return weight;
    });
    let pick=randomIndex(total),chosen=0;
    while(pick>=weights[chosen])pick-=weights[chosen++];
    fleet[i]=choices[chosen].cells.slice();fleet[i].forEach(cell=>occupied.add(cell));
  }
  return fleet;
}
export const randomFleet = () => completeFleet();

export function startFleetGame() {
  return {id:randomIndex(0x10000000).toString(36)+randomIndex(0x10000000).toString(36),
    fleets:[emptyFleet(),emptyFleet()],shots:[Array(area).fill(SEA),Array(area).fill(SEA)],
    ready:[false,false],turn:0,firstShot:randomIndex(2),last:null,result:null};
}

export function fleetAction(table,action) {
  if(table.result||!action)return false;
  const p=table.turn,other=1-p;
  if(!table.ready[p]){
    if(action.type!=='deploy'||!validFleet(action.fleet))return false;
    table.fleets[p]=action.fleet.map(cells=>cells.slice());table.ready[p]=true;
    table.turn=table.ready[other]?table.firstShot:other;
    return true;
  }
  const cell=action.cell,shots=table.shots[p];
  if(!table.ready[other]||action.type!=='fire'||!validCell(cell)||shots[cell]!==SEA)return false;
  const ship=table.fleets[other].find(cells=>cells.includes(cell));
  shots[cell]=ship?HIT:MISS;
  if(ship&&ship.every(position=>shots[position]===HIT)){
    ship.forEach(position=>{shots[position]=SUNK;});
    if(table.fleets[other].every(cells=>shots[cells[0]]===SUNK))table.result={winner:p,points:p===0?[1,0]:[0,1]};
  }
  table.last={player:p,cell,mark:shots[cell]};table.turn=other;
  return true;
}

export function fleetView(table,p) {
  const other=1-p,radar=table.shots[p];
  return {roundId:table.id,ready:table.ready.slice(),fleet:table.fleets[p].map(cells=>cells.slice()),
    wrecks:table.fleets[other].map(cells=>cells.length && cells.every(cell=>radar[cell]===SUNK)?cells.slice():null),
    radar:radar.slice(),incoming:table.shots[other].slice(),last:table.last && {...table.last},
    afloat:table.fleets.map((ships,i)=>ships.filter(cells=>cells.length && table.shots[1-i][cells[0]]!==SUNK).length)};
}

export function fleetBot(view,level=2) {
  if(!view.ready[view.you])return {type:'deploy',fleet:randomFleet()};
  const radar=view.radar,remaining=SHIPS.filter((_,i)=>!view.wrecks?.[i]);
  if(level===0){
    // Follow up visible hits, without inferring the ship axis or length.
    const empty=[],near=[];
    for(let i=0;i<area;i++)if(radar[i]===SEA){
      empty.push(i);
      if(radar[i-SIDE]===HIT||radar[i+SIDE]===HIT||
        (i%SIDE>0&&radar[i-1]===HIT)||(i%SIDE<SIDE-1&&radar[i+1]===HIT))near.push(i);
    }
    const cells=near.length?near:empty;
    return cells.length?{type:'fire',cell:cells[randomIndex(cells.length)]}:null;
  }
  const search=new Float64Array(area),pursuit=new Float64Array(area);
  // Score placements compatible with the public shot history. A run of hits
  // favours its extensions; touching ships remain legal beside a wreck.
  for(const length of remaining){
    for(const {cells} of placements.get(length)){
      if(cells.some(cell=>radar[cell]===MISS||radar[cell]===SUNK))continue;
      const hitIndices=[];
      cells.forEach((cell,j)=>{if(radar[cell]===HIT)hitIndices.push(j);});
      cells.forEach((cell,j)=>{
        if(radar[cell]!==SEA)return;
        search[cell]++;
        if(hitIndices.length){
          const distance=Math.min(...hitIndices.map(hit=>Math.abs(hit-j)));
          pursuit[cell]+=12**hitIndices.length/(distance*distance);
        }
      });
    }
  }
  const pursuing=pursuit.some(score=>score>0);
  if(level===1&&!pursuing){
    // A broad search among plausible placements. Reserve the adaptive
    // stripe pattern for hard, so normal still follows up hits quickly.
    const threshold=Math.max(...search)*.68;
    const pool=Array.from(search.keys()).filter(i=>radar[i]===SEA&&search[i]>=threshold);
    if(pool.length)return {type:'fire',cell:pool[randomIndex(pool.length)]};
  }
  const stride=Math.min(...remaining),offset=(view.roundId?.charCodeAt(0)||0)%stride;
  let best=-1,choices=[];
  for(let cell=0;cell<area;cell++){
    if(radar[cell]!==SEA)continue;
    const stripe=(Math.floor(cell/SIDE)+cell%SIDE)%stride===offset;
    const score=pursuing?pursuit[cell]:search[cell]*(stripe?1.46:1);
    if(score>best){best=score;choices=[];}
    if(score===best)choices.push(cell);
  }
  return choices.length?{type:'fire',cell:choices[randomIndex(choices.length)]}:null;
}
