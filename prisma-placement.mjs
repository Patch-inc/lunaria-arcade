import {SIZE,fits} from './prisma-core.mjs';

// All geometry uses CSS pixels in the viewport (clientX/Y), never device pixels.
// Read these bounds once at pickup. The view cancels a drag on layout changes.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const distance=(p,x,y)=>(p.x-x)**2+(p.y-y)**2;
const HOLD=.60, REACH=.67, EDGE=.38;

export function gripFor(shape,grid,mini,{clientX,clientY,pointerType}){
  const touch=pointerType==='touch';
  const dx=grid.width/SIZE,dy=grid.height/SIZE;
  const left=grid.left,top=grid.top;
  // A tap on the padded button gets the same centred grip as its thumbnail.
  // Limit horizontal leverage on wide touchscreen pieces. A mouse or stylus
  // can grab the actual extremity of a bar without moving the far end.
  const inside=clientX>=mini.left&&clientX<=mini.left+mini.width&&
               clientY>=mini.top&&clientY<=mini.top+mini.height;
  const fx=inside?(clientX-mini.left)/mini.width:.5;
  const fy=inside?(clientY-mini.top)/mini.height:.5;
  const offset=clamp((fx-.5)*shape.w,(1-shape.w)/2,(shape.w-1)/2);
  const x=shape.w/2+(touch?clamp(offset*.45,-.5,.5):offset);
  // For a tray below the board, reserve a short lift before activation.
  // A sideways slip in the rack must never silently fill the last row.
  const gap=clientY-top-grid.height;
  const below=touch&&gap>0&&clientX>=left&&clientX<=left+grid.width;
  const lift=touch?clamp(.86*dy,21,44):0;
  const clearance=below?Math.min(lift,Math.max(.54*dy,gap-12+.28*dy)):lift;
  const rise=below?clamp(gap-clearance-2,12,30):0;
  const y=touch?shape.h+clearance/dy:clamp(fy*shape.h,.5,shape.h-.5);
  return {shape,dx,dy,left,top,x,y,clearance,rise,touch,startX:clientX,startY:clientY,mini};
}

// A sticky boundary only retains an already legal ghost. When the closest
// cell collides, search within a fraction of one cell, never across the board.
export function snapPlacement(board,shape,x,y,previous){
  const a=clamp(x,0,SIZE-shape.w),b=clamp(y,0,SIZE-shape.h);
  const held=previous?.valid;
  const cx=held&&Math.abs(a-previous.x)<=HOLD?previous.x:Math.round(a);
  const cy=held&&Math.abs(b-previous.y)<=HOLD?previous.y:Math.round(b);
  if(fits(board,shape,cx,cy))return {x:cx,y:cy,valid:true};
  const nx=Math.round(a),ny=Math.round(b);
  if((cx!==nx||cy!==ny)&&fits(board,shape,nx,ny))return {x:nx,y:ny,valid:true};
  let best=null,limit=REACH**2;
  for(let row=Math.floor(b);row<=Math.ceil(b);row++){
    for(let col=Math.floor(a);col<=Math.ceil(a);col++){
      const d=distance({x:a,y:b},col,row);
      if(d<=limit&&fits(board,shape,col,row)){
        best={x:col,y:row,valid:true};limit=d;
      }
    }
  }
  return best??{x:nx,y:ny,valid:false};
}

export function dragTarget(board,g,{clientX,clientY},previous){
  const col=(clientX-g.left)/g.dx,row=(clientY-g.top)/g.dy;
  // Narrow tolerance outside the rim. Under the board we additionally
  // reserve the same clearance that keeps the piece above the fingertip.
  if(g.rise&&clientY>g.startY-g.rise)return null;
  if(!Number.isFinite(col)||!Number.isFinite(row)||col < -EDGE||col>SIZE+EDGE||
     row < -EDGE||row>SIZE+EDGE+g.clearance/g.dy)return null;
  return snapPlacement(board,g.shape,col-g.x,row-g.y,previous);
}

export function tapTarget(shape,index){
  return {x:index%SIZE-shape.anchor.x,y:Math.floor(index/SIZE)-shape.anchor.y};
}

// Follow the hand continuously until the grid takes over. Grow from the
// thumbnail by distance, not time, so fast drags never wait on animation.
export function dragPose(g,{clientX,clientY},target,travel){
  if(target)return {left:g.left+target.x*g.dx,top:g.top+target.y*g.dy,sx:1,sy:1};
  const u=clamp(travel/Math.min(32,.7*g.dy,g.rise||Infinity),0,1);
  const t=u*u*(3-2*u);
  const mix=(src,dest)=>src+(dest-src)*t;
  return {
    left:clientX-mix(g.startX-g.mini.left,g.x*g.dx),
    top:clientY-mix(g.startY-g.mini.top,g.y*g.dy),
    sx:mix(g.mini.width/(g.shape.w*g.dx),1),
    sy:mix(g.mini.height/(g.shape.h*g.dy),1)
  };
}
