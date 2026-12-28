import {formats} from './sudoku-core.mjs';

const range=(n,render)=>Array.from({length:n},(_,i)=>render(i)).join('');

export function sudokuFigure(n){
  const {height,width}=formats[n],target=Math.floor(n/2);
  const cells=range(n*n,i=>{
    const row=Math.floor(i/n),col=i%n;
    const value=(row*width+Math.floor(row/height)+col)%n+1;
    const focus=row===target&&col===target;
    const active=row===target||col===target||
      (Math.floor(row/height)===Math.floor(target/height)&&Math.floor(col/width)===Math.floor(target/width));
    const attrs=(active?' guide-axis':'')+(focus?' guide-digit':'')+
      (col&&col%width===0?' guide-column':'')+(row&&row%height===0?' guide-row':'');
    return '<span class="'+attrs+'"><b>'+value+'</b></span>';
  });
  return '<div class="guide-grid guide-sudoku" dir="ltr" style="--cells:'+n+'" aria-hidden="true">'+cells+'</div>';
}
export function prismaFigure(){
  const cells=range(64,i=>{
    const tile=[3,4,11,12,16,19,23,34,41,42,45,46,47,50,53,54,55,61].includes(i);
    const line=i>=24&&i<32,place=i>=27&&i<30;
    return '<span class="'+(tile?'guide-tile':line?'guide-complete':'')+(place?' guide-piece':'')+'">'+
      (i===27?'<i></i>':'')+'</span>';
  });
  return '<div class="guide-grid guide-prisma" dir="ltr" style="--cells:8" aria-hidden="true">'+cells+'</div>';
}

export function fleetFigure(){
  // Five legal ships. Contrast their horizontal and vertical orientation.
  const ships=[[1,1,5,1],[7,2,1,4],[2,4,3,1],[1,6,1,3],[5,7,2,1]];
  const fleet=ships.map(([x,y,w,h])=>'<i style="grid-area:'+(y+1)+'/'+(x+1)+'/span '+h+'/span '+w+'"></i>').join('');
  return '<div dir="ltr" class="guide-grid guide-navy" style="--cells:10" aria-hidden="true">'+fleet+'</div>';
}
