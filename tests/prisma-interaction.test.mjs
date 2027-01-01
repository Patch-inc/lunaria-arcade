import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SHAPES,SIZE,project,play,fits} from '../app/src/main/assets/www/prisma-core.mjs';
import {gripFor,dragTarget,snapPlacement,tapTarget,dragPose} from '../app/src/main/assets/www/prisma-placement.mjs';

const fresh=()=>Array(SIZE**2).fill(0);
const pt=(clientX,clientY,pointerType='touch')=>({clientX,clientY,pointerType});
const layouts=[
  {left:15.125,top:201.25,width:262,height:262},
  {left:17,top:239.75,width:356,height:355.984375},
  {left:417.75,top:58,width:245.0625,height:245.0625},
  {left:623.125,top:182.5,width:512.5,height:512.5}
];
const mini={left:35.5,top:656,width:47,height:38};
const piece=s=>({shape:s.id,color:4});
function* places(){
  for(const s of SHAPES.values())for(let x=0;x<=SIZE-s.w;x++)for(let y=0;y<=SIZE-s.h;y++)yield {s,x,y};
}

test('Prisma · all orientations, positions and pointer types preserve board coordinates and the tap dot',()=>{
 const empty=fresh();
 for(const {s,x,y} of places()){
   const i=(y+s.anchor.y)*SIZE+(x+s.anchor.x);
   assert.deepEqual(tapTarget(s,i),{x,y});
   const expected=s.cells.map(c=>(y+c.y)*SIZE+x+c.x);
   const p=project(empty,piece(s),x,y);
   assert.deepEqual(p.placed,expected);
   for(const rect of layouts){
     for(const type of ['touch','mouse','pen']){
       for(const frac of [.01,.5,.99]){
         const pick=pt(mini.left+mini.width*frac,mini.top+mini.height*frac,type);
         const g=gripFor(s,rect,mini,pick);
         const target=pt(g.left+(x+g.x)*g.dx,g.top+(y+g.y)*g.dy,type);
         const ghost=dragTarget(empty,g,target);
         assert.deepEqual(ghost,{x,y,valid:true});
         const pose=dragPose(g,target,ghost,200);
         assert.deepEqual(pose,{left:g.left+x*g.dx,top:g.top+y*g.dy,sx:1,sy:1});
         if(type==='touch')assert.ok(target.clientY-(pose.top+s.h*g.dy)>=20.99);
         assert.deepEqual(dragPose(g,pick,null,0),{left:mini.left,top:mini.top,sx:mini.width/(s.w*g.dx),sy:mini.height/(s.h*g.dy)});
       }
     }
   }
 }
});

test('Prisma · every occupied tile blocks the centred drop, empty holes and edges are legal',()=>{
 for(const {s,x,y} of places()){
   const board=fresh();
   for(let j=0;j<s.h;j++)for(let i=0;i<s.w;i++){
     const ix=(y+j)*SIZE+x+i;
     board[ix]=1;
     const valid=s.rows[j][i]==='0';
     assert.deepEqual(snapPlacement(board,s,x,y),{x,y,valid});
     assert.equal(!!project(board,piece(s),x,y),valid);
     board[ix]=0;
   }
 }
});

test('Prisma · snap never changes the projected score, piece or line clearance on release',()=>{
 for(const {s,x,y} of places()){
   const board=fresh();
   for(let i=0;i<SIZE;i++){board[y*SIZE+i]=3;board[i*SIZE+x]=6;}
   for(const c of s.cells)board[(y+c.y)*SIZE+x+c.x]=0;
   const ghost=snapPlacement(board,s,x+.22,y-.19);
   const hand=[piece(s),piece(s),null];
   const before={board,hand,score:7,moves:3,lines:0,combo:0,misses:0};
   const p=project(board,hand[0],ghost.x,ghost.y);
   const r=play(before,0,ghost.x,ghost.y);
   assert.equal(ghost.valid,true);
   assert.deepEqual(r.placed,p.placed);
   assert.deepEqual(r.removed,p.removed);
   assert.deepEqual(r.next.board,p.board);
   assert.equal(r.next.score,7+s.cells.length+30);
   assert.equal(r.next.lines,2);
 }
});

test('Prisma · jitter across a half-cell stays put until either direction exits its hold band',()=>{
 const s=SHAPES.get('01/11'),board=fresh();
 const path=[1,1.51,1.47,1.58,1.44,1.61,1.47,1.51,1.42,1.39];
 let p=null;
 const expected=[1,1,1,1,1,2,2,2,2,1];
 assert.deepEqual(path.map(x=>(p=snapPlacement(board,s,x,x,p)).x),expected);
 assert.deepEqual(path.map(y=>(p=snapPlacement(board,s,1,y,p)).y),expected);
 board[1*SIZE+2]=4;
 assert.deepEqual(snapPlacement(board,s,1.4,1),{x:2,y:1,valid:true});
 assert.deepEqual(snapPlacement(board,s,1.25,1),{x:1,y:1,valid:false});
 assert.deepEqual(snapPlacement(board,s,1.5,1.5,{x:1,y:1,valid:true}),{x:2,y:2,valid:true});
});

test('Prisma · rim tolerance is bounded, a continued drag away returns no drop',()=>{
 const empty=fresh();
 for(const s of SHAPES.values())for(const rect of layouts){
   const g=gripFor(s,rect,mini,pt(-10,-10));
   for(const [sx,sy] of [[0,0],[1,0],[0,1],[1,1]]){
     const pointer=d=>pt(g.left+(sx*SIZE+(sx?d:-d))*g.dx,g.top+(sy*SIZE+(sy?d:-d))*g.dy+sy*g.clearance);
     assert.deepEqual(dragTarget(empty,g,pointer(.25)),{x:sx*(SIZE-s.w),y:sy*(SIZE-s.h),valid:true});
     assert.equal(dragTarget(empty,g,pointer(.5)),null);
   }
   assert.equal(dragTarget(empty,g,pt(NaN,0)),null);
 }
});

test('Prisma · sampled corridors, notches and zigzags always report true collision state',()=>{
 for(const s of SHAPES.values())for(let k=0;k<8;k++){
   const board=fresh().map((_,i)=>((i*3+Math.floor(i/8)*5+k)%7)<2?1:0);
   let previous=null;
   for(let j=0;j<90;j++){
     const x=(j*17%89)/89*(SIZE-s.w),y=(j*3%91)/91*(SIZE-s.h);
     const pos=snapPlacement(board,s,x,y,previous);
     assert.equal(pos.valid,fits(board,s,pos.x,pos.y));
     assert.ok(Math.max(Math.abs(x-pos.x),Math.abs(y-pos.y))<=.671);
     previous=pos;
   }
 }
});

test('Prisma · tray gestures distinguish an accidental sideways slip, a bottom drop and a return',()=>{
  const shape=SHAPES.get('1/1/1/1/1'),empty=fresh();
  for(const pitch of [30,33,41.25,45,48,62]){
    const rect={left:10,top:65,width:8*pitch,height:8*pitch};
    const bottom=rect.top+rect.height;
    for(const gap of [20,28,49,56,70]){
      const grab=pt(rect.left+pitch*2,bottom+gap);
      const grip=gripFor(shape,rect,{left:grab.clientX-5,top:grab.clientY-5,width:10,height:10},grab);
      const slide=pt(grab.clientX+30,grab.clientY-4);
      assert.equal(dragTarget(empty,grip,slide),null);
      const entry=pt(grab.clientX+pitch*.5,Math.min(grab.clientY-grip.rise,bottom+grip.clearance));
      const ghost=dragTarget(empty,grip,entry);
      assert.deepEqual(ghost,{x:2,y:3,valid:true});
      assert.equal(dragTarget(empty,grip,grab,ghost),null);
    }
  }
});
