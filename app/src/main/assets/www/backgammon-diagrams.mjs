import {startingPoints} from './backgammon.mjs';
import {pointIndex} from './backgammon-lessons.mjs';

// The illustrations use the same point numbers as the board. All geometry is
// in SVG units so the arrow tips stay aligned with the pieces at every size.
const W=420;
const text=(x,y,n,size=17,fill='#fff5db')=>
  '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+fill+'" font-weight="700" text-anchor="middle">'+n+'</text>';
const disc=(x,y,r,fill,edge='none',line=1)=>
  '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+edge+'" stroke-width="'+line+'"/>';
const path=(d,stroke,width,more='')=>
  '<path d="'+d+'" stroke="'+stroke+'" stroke-width="'+width+'" fill="none" stroke-linecap="round" stroke-linejoin="round" '+more+'/>';
function defs(id){
  const linear=(k,a,b)=>'<linearGradient id="'+id+k+'"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>';
  const man=(color,a,b,c)=>'<radialGradient id="'+id+color+'" cx=".31" cy=".2" r=".88">'+
    '<stop stop-color="'+a+'"/><stop offset=".74" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></radialGradient>';
  return '<defs>'+linear('field','#e4b780','#f7d8a4')+linear('pine','#103f34','#306957')+linear('clay','#943c1b','#ca6533')+
    linear('walnut','#4a2818','#774629')+man('W','#fffdf0','#f4ddb3','#d5a773')+man('B','#67554a','#302527','#1b1416')+
    '<pattern id="'+id+'grain" width="38" height="90" patternUnits="userSpaceOnUse">'+
    path('M7 -4 Q10 46 7 94 M18 -1 L17 90 M29 -1 Q23 23 32 91','#965732',1,'opacity=".1"')+'</pattern></defs>';
}
function checker(id,side,x,y,r){
  const rim=side?'#181212':'#894f2b';
  return '<g transform="translate('+x+' '+y+')">'+disc(.6,2.4,r+.5,'#29120765')+disc(0,1.3,r,rim)+
    disc(0,0,r,'url(#'+id+(side?'B':'W')+')',rim,1.1)+disc(0,0,r*.78,'none',side?'#fff5d52b':'#9b682644',1)+
    path('M'+(-r*.64)+' '+(-r*.4)+' Q0 '+(-r*1.03)+' '+r*.58+' '+(-r*.5),'#ffffff55',1.2)+'</g>';
}
function table(id,h,barX,barW,inside){
  return '<svg class="bg-map" viewBox="0 0 420 '+h+'" width="420" height="'+h+'" dir="ltr" aria-hidden="true" focusable="false">'+defs(id)+
    '<rect width="420" height="'+h+'" fill="url(#'+id+'walnut)"/>'+
    '<rect x="4" y="4" width="412" height="'+(h-8)+'" rx="6" fill="url(#'+id+'field)"/>'+
    '<rect width="420" height="'+h+'" fill="url(#'+id+'grain)"/>'+
    '<rect x="'+(barX-barW/2)+'" width="'+barW+'" height="'+h+'" fill="url(#'+id+'walnut)" stroke="#442415" stroke-width="1"/>'+
    inside+'</svg>';
}
function point(id,x,y,top,n,w,length,compact){
  const dir=top?1:-1,half=w/2-1;
  return '<path d="M'+(x-half)+' '+y+'h'+(2*half)+'L'+x+' '+(y+dir*length)+'Z" fill="url(#'+id+(n%2?'pine':'clay')+')"/>'+
    text(x,y+(top?(compact?15:19):(compact?-4:-5)),n,compact?14:18);
}
function arrow(d,x,y,angle){
  const stroke=line=>path(d,line,line==='#fff5d9'?8:4.6);
  return stroke('#fff5d9')+stroke('#124e45')+
    '<g transform="translate('+x+' '+y+') rotate('+angle+')"><path d="M3 0L-10 -8 -9 8Z" fill="#124e45" stroke="#fff5d9" stroke-width="1.5" stroke-linejoin="round"/></g>';
}
export function routeMap(side){
  const board=startingPoints(),id='bgWay',h=300,step=32;
  let points='',pieces='';
  for(let n=1;n<=24;n++){
    const up=n>12, col=up?n-13:12-n,x=26+step*col+(col>=6?16:0);
    points+=point(id,x,up?6:h-6,up,n,step,117,true);
    const count=board[pointIndex(n,side)];
    for(let i=0;i<Math.abs(count);i++)pieces+=checker(id,count>0?0:1,x,up?34+i*21:h-34-i*21,12.4);
  }
  const home='<rect x="220" y="169" width="193" height="126" rx="6" fill="#ffe4802e" stroke="#fff3a5" stroke-width="3"/>';
  const route=arrow('M393 81 C392 111 377 129 341 129H239',237,129,180)+
    arrow('M237 129H82Q43 129 43 150Q43 171 82 171H175',177,171,0)+
    arrow('M178 171 Q214 171 244 156H366 Q396 156 396 191V219',396,220,90);
  return table(id,h,210,16,points+home+pieces+route);
}

function geometry(scene){
  const entering=scene.id==='Enter',exit=scene.id==='Off';
  const gap=entering||exit?58:36;
  const step=(W-20-gap)/scene.points.length;
  const split=entering?0:exit?6:scene.points.indexOf(6);
  const bar=10+split*step+gap/2;
  const x=n=>{
    if(n===25||n===0)return bar;
    const i=scene.points.indexOf(n);
    return 10+step*(i+.5)+(i>=split?gap:0);
  };
  const radius=Math.min(21,step*.435),base=entering?54:132;
  const pos=(n,i=0)=>[x(n),n===25?99:n===0?126-i*46:base+(entering?1:-1)*i*radius*1.8];
  return {x,pos,bar,gap,base,radius,step,entering,exit};
}
function arc(from,to,lift){
  const [a,b]=from,[x,y]=to;
  return 'M'+a+' '+b+' Q'+(a+x)/2+' '+((b+y)/2+lift*2)+' '+x+' '+y;
}

export function lessonMap(scene,side){
  const id='bg'+scene.id,h=186,{x,pos,bar,gap,base,radius,step,entering,exit}=geometry(scene);
  let fixed='',arrows='',moving='';
  for(const n of scene.points)fixed+=point(id,x(n),entering?6:h-6,entering,n,step,140,false);
  if(exit)fixed+=path('M'+(bar-9)+' 163l7 7 13 -15','#ffdf9a',4);
  for(const [key,count] of Object.entries(scene.piles)){
    const n=Number(key),hit=n===scene.steps[0][1]&&count===-1;
    for(let i=0;i<Math.abs(count);i++){
      const piece=checker(id,count>0?side:1-side,...pos(n,i),radius);
      if(count>0||hit)moving+='<g data-piece="'+key+'">'+piece+'</g>';
      else fixed+=piece;
    }
  }
  if(scene.blocked){
    const y=entering?143:63,at=x(scene.blocked);
    fixed+=disc(at,y,11,'#8e2922','#ffe8d0',2)+path('M'+(at-5)+' '+(y-5)+'l10 10m0 -10l-10 10','#fff4dc',3);
  }
  for(const [index,[a,b,d]] of scene.steps.entries()){
    const s=x(a),e=x(b),up=entering?1:-1;
    const dy=scene.id==='Double'?44:exit&&index===0?50:exit?107:scene.id==='Hit'?102:76;
    const begin=[s,Math.max(entering?128:0,base+up*(radius+5))];
    const end=[e,exit?pos(0,index)[1]-radius-5:base+up*(radius+5)];
    const peak=exit&&index===1?22:base+dy*up;
    const dPath=arc(begin,end,peak-(begin[1]+end[1])/2);
    arrows+=arrow(dPath,end[0],end[1],entering?-44:48);
    const mid=(s+e)/2;
    arrows+=disc(mid,peak,13,'#164f44','#fff2c9',2)+text(mid,peak+5.4,d,16);
  }
  return table(id,h,bar,gap,fixed+'<g class="bg-paths">'+arrows+'</g>'+moving);
}

// Each checker travels along the play it represents. A hit moves the opposing
// checker to the bar. No state from the real game is read or changed here.
export async function playLesson(button,scene){
  if(button.getAttribute('aria-busy')==='true')return;
  button.setAttribute('aria-busy','true');
  const {pos,bar,entering}=geometry(scene);
  const svg=button.querySelector('svg.bg-map');
  const elements=new Map([...svg.querySelectorAll('[data-piece]')].map(e=>[Number(e.dataset.piece),e]));
  for(const el of elements.values())el.style.transform='';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const move=async(el,from,to,swing)=>{
    const origin=pos(+el.dataset.piece);
    const translate=(x,y)=>'translate('+(x-origin[0])+'px,'+(y-origin[1])+'px)';
    const target=translate(...to);
    if(!reduced && el.animate){
      const frames=[{transform:translate(...from)},
        {transform:translate((from[0]+to[0])/2,(from[1]+to[1])/2+swing),offset:.5},
        {transform:target,offset:.87},{transform:target}];
      const motion=el.animate(frames,{duration:scene.id==='Double'?610:820,easing:'ease-in-out'});
      await motion.finished.catch(()=>{});
    }
    el.style.transform=target;
  };
  try{
    for(const [i,[from,to]] of scene.steps.entries()){
      const el=elements.get(from),opponent=elements.get(to);
      const target=pos(to,to===0?i:0);
      if(opponent && to!==0){
        await Promise.all([move(opponent,target,[bar,79],-47),move(el,pos(from),target,-62)]);
      }else await move(el,pos(from),target,entering?48:scene.id==='Double'?-30:-47);
      elements.delete(from);
      elements.set(to,el);
      if(!button.isConnected||!button.closest('dialog[open]'))break;
    }
  }finally{button.removeAttribute('aria-busy')}
}
