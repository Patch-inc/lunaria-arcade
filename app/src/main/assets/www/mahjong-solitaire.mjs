import {shuffleInPlace} from './deck.mjs';

// Positions use tile widths and heights, including the half-tile offsets of
// the two wings and the cap. Physical serials stay distinct even for flowers.
const layouts={};
function build(name,ids,place){
  const cells=[];
  function row(x,y,z,n){for(let i=0;i<n;i++)cells.push({x:x+i,y,z});}
  place(row);
  if(ids.length!==cells.length)throw Error('Mahjong layout size');
  const locks=cells.map(a=>{
    const above=[],left=[],right=[];
    cells.forEach((b,j)=>{
      if(Math.abs(b.y-a.y)>=1)return;
      if(b.z>a.z&&Math.abs(b.x-a.x)<1)above.push(j);
      if(b.z!==a.z)return;
      if(b.x===a.x-1)left.push(j);
      if(b.x===a.x+1)right.push(j);
    });
    return {above,left,right};
  });
  layouts[name]={cells,ids,locks};
}
build('turtle',Array.from({length:144},(_,i)=>i),row=>{
  [12,8,10,12,12,10,8,12].forEach((n,y)=>row(7-n/2,y,0,n));
  row(0,3.5,0,1);row(13,3.5,0,2);
  for(let z=1;z<=3;z++)for(let y=z;y<8-z;y++)row(3+z,y,z,8-2*z);
  row(6.5,3.5,4,1);
});
// 10 groups of four ordinary tiles plus both complete bonus sets.
build('compact',[0,4,8,9,11,15,19,22,25,31].flatMap(t=>[0,1,2,3].map(n=>4*t+n))
  .concat([136,137,138,139,140,141,142,143]),row=>{
  for(let y=0;y<6;y++)row(0,y,0,6);
  for(let y=1.5;y<4.5;y++)row(1,y,1,4);
});
export const positions=layout=>layouts[layout].cells;
export const face=id=>id<136?Math.floor(id/4):id-102;
const group=id=>id<136?face(id):(id<140?34:38);
export const matches=(a,b)=>a>=0&&b>=0&&a!==b&&group(a)===group(b);
export function createSolo(layout){
  return {layout,tiles:shuffleInPlace(layouts[layout].ids.slice()),past:[]};
}
export function unlocked(board,i){
  const {tiles,layout}=board;
  if(!(tiles[i]>=0))return false;
  const {above,left,right}=layouts[layout].locks[i];
  const occupied=j=>tiles[j]!==-1;
  return !above.some(occupied)&&(!left.some(occupied)||!right.some(occupied));
}
export function analyse(board){
  const free=[],pairs=[];
  let count=0;
  board.tiles.forEach((id,i)=>{
    if(id===-1)return;
    count++;
    if(!unlocked(board,i))return;
    for(const j of free)if(matches(board.tiles[j],id))pairs.push([j,i]);
    free.push(i);
  });
  return {count,free,pairs};
}
// Prefer a pair which opens several new positions. Do not inspect hidden faces.
export function hint(board,selected=-1){
  const {free,pairs}=analyse(board),cells=positions(board.layout);
  let best=-1,answer=null;
  for(const [a,b] of pairs){
    const tiles=board.tiles.slice();
    tiles[a]=tiles[b]=-1;
    let score=cells[a].z+cells[b].z;
    for(let i=0;i<tiles.length;i++)
      if(!free.includes(i)&&unlocked({layout:board.layout,tiles},i))score+=10;
    if(a===selected||b===selected)score+=2000;
    if(score>best){best=score;answer=[a,b];}
  }
  return answer;
}
function replace(board,tiles){
  return {...board,tiles,past:[...board.past.slice(-95),board.tiles]};
}
export function removePair(board,a,b){
  if(a===b||!unlocked(board,a)||!unlocked(board,b)||!matches(board.tiles[a],board.tiles[b]))return null;
  const tiles=board.tiles.slice();
  tiles[a]=tiles[b]=-1;
  return replace(board,tiles);
}
export function shuffleRemaining(board){
  if(analyse(board).free.length<2)return null;
  const bag=shuffleInPlace(board.tiles.filter(id=>id!==-1));
  let i=0;
  return replace(board,board.tiles.map(id=>id===-1?-1:bag[i++]));
}
export function undo(board){
  if(!board.past.length)return null;
  return {...board,past:board.past.slice(0,-1),tiles:board.past.at(-1)};
}
// Reject invalid snapshots, including reordered masks, inaccessible removals
// and histories whose physical tile sets do not correspond to the same deal.
export function restoreSolo(layout,json){
  try{
    const board=JSON.parse(json),{ids}=layouts[layout],allowed=new Set(ids);
    if(board?.layout!==layout||!Array.isArray(board.past)||board.past.length>96)return null;
    let last=null;
    for(const tiles of [...board.past,board.tiles]){
      if(!Array.isArray(tiles)||tiles.length!==ids.length)return null;
      const seen=new Set(),parity=new Set(),removed=[];
      for(let i=0;i<tiles.length;i++){
        const id=tiles[i];
        if(last&&id===-1&&last[i]!==-1)removed.push(i);
        if(id===-1)continue;
        if(!allowed.has(id)||seen.has(id)||(last&&(last[i]===-1||!last.includes(id))))return null;
        seen.add(id);
        const key=group(id);
        if(parity.has(key))parity.delete(key);else parity.add(key);
      }
      if(parity.size!==0)return null;
      if(removed.length){
        if(removed.length!==2||!removePair({layout,tiles:last,past:[]},...removed)||
          tiles.some((id,i)=>id!==-1&&id!==last[i]))return null;
      }
      last=tiles;
    }
    return {layout,tiles:board.tiles,past:board.past};
  }catch{return null;}
}
