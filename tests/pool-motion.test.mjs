import test from 'node:test';
import assert from 'node:assert/strict';
import {TABLE, PHYSICS, DT, rack, step, strike, moving} from '../app/src/main/assets/www/physics.mjs';
import {advanceSurfaces, restoreSurfaces} from '../app/src/main/assets/www/table-view.mjs';
const {r:R}=TABLE;
const ball=(id,x,y)=>({id,x,y,vx:0,vy:0,wx:0,wy:0,wz:0,out:false});
const close=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
const energy=b=>.5*(b.vx*b.vx+b.vy*b.vy)+.2*R*R*(b.wx*b.wx+b.wy*b.wy+b.wz*b.wz);
test('printed orientation follows angular displacement, freezes at rest and survives a network snapshot',()=>{
  const b=ball(5,.7,.5), poses=new Map(), guest=new Map();
  b.wy=2;advanceSurfaces(poses,[b],.25);const first=[...poses.get(5).q];
  advanceSurfaces(poses,[b],.25);const last=[...poses.get(5).q];
  close(Math.abs(first.reduce((sum,v,i)=>sum+v*last[i],0)),Math.cos(.25),1e-10);
  b.wy=0;advanceSurfaces(poses,[b],10);assert.deepEqual(poses.get(5).q,last);
  restoreSurfaces(guest,[last],[b]);assert.deepEqual(guest.get(5).q,last);
  restoreSurfaces(guest,[[0,0,0,0]],[b]);assert.deepEqual(guest.get(5).q,last);
});
test('free rolling follows v = Rω and stops at the predicted rolling-resistance distance',()=>{
  const b=ball(0,.5,.5), v=.4; b.vx=v; b.wy=v/R;
  for(let n=0;n<1000&&moving([b]);n++){step([b]);close(b.vx,R*b.wy,1e-8);close(b.y,.5,1e-9);}
  close(b.x-.5,v*v/(2*PHYSICS.rolling*PHYSICS.gravity),.0001);
  assert.equal(b.vx,0);
});
test('a level centre strike begins sliding and converges to five sevenths of launch speed',()=>{
  const b=ball(0,.4,.6); strike([b],{angle:0,power:.20});const v=b.vx;
  assert.equal(b.wy,0);
  for(let i=0;i<200 && Math.abs(b.vx-R*b.wy)>1e-6;i++)step([b]);
  close(b.vx,v*5/7,.002);close(b.vx,R*b.wy,1e-7);
});
test('a head-on collision transfers momentum and loses normal speed according to restitution',()=>{
  const a=ball(0,.7,.5), b=ball(1,.7+2*R+.00001,.5);
  a.vx=1; a.wy=1/R;
  const before=energy(a);
  const events=step([a,b],.00005);
  assert.ok(events.some(e=>e.type==='hit'));close(a.vx+b.vx,1,.0003);
  close(b.vx-a.vx,PHYSICS.ballRestitution,.0004);
  close(b.vy,0,1e-8);assert.ok(energy(a)+energy(b)<before);
});
test('opposite sidespin changes the rebound in opposite directions and the rail absorbs energy',()=>{
  function rebound(spin){
    const b=ball(0,R+.00001,.65);b.vx=-1;b.wy=-1/R;b.wz=spin;
    const before=energy(b);assert.ok(step([b],.0001).some(e=>e.type==='rail'));
    close(b.vx,PHYSICS.cushionRestitution,.001);assert.ok(energy(b)<before);return b.vy;
  }
  const pos=rebound(24),neg=rebound(-24);assert.ok(Math.abs(pos)>.01);close(pos,-neg,1e-7);
});
test('the break settles without added energy, invalid coordinates or overlapping balls at rest',()=>{
  for(const variant of ['eight','nine']){
    const balls=rack(variant,345);strike(balls,{angle:0,power:1});
    const initial=balls.reduce((total,b)=>total+energy(b),0);
    let elapsed=0;
    while(moving(balls)&&elapsed<30){step(balls);elapsed+=DT;
      assert.ok(balls.every(b=>[b.x,b.y,b.vx,b.vy,b.wx,b.wy,b.wz].every(Number.isFinite)));
      assert.ok(balls.reduce((sum,b)=>sum+(b.out?0:energy(b)),0)<=initial*1.001);
    }
    assert.ok(elapsed<30);
    const live=balls.filter(b=>!b.out);
    live.forEach((a,i)=>live.slice(i+1).forEach(b=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>2*R-.0002)));
  }
});
