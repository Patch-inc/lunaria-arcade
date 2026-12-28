import {snookerInk} from './snooker-colours.mjs';

// A straight stun shot, drawn to scale. The white stops one diameter
// before the target. For the 1–9 combination the 1 stops there instead.
function ball(x,y,ink,label='',motion=''){
  return '<g transform="translate('+x+' '+y+')"><g class="'+motion+'">'+
    '<ellipse cx="0" cy="3" rx="8.6" ry="8" fill="#011f26" opacity=".42"/>'+
    '<circle r="8" fill="'+ink+'"/>'+
    (label===9?'<path d="M-6-5a8 8 0 0 1 12 0zm0 10a8 8 0 0 0 12 0z" fill="#fff5da"/>':'')+
    (label?'<circle r="5.1" fill="#fff9e8"/><text y="3.3" text-anchor="middle" fill="#1c2531" font-size="9" font-weight="800">'+label+'</text>':'')+
    '<circle r="8" fill="url(#tg-sheen)"/></g></g>';
}
export function shotTable(mode){
  const sn=mode==='snooker', combo=mode==='nine', eight=mode==='eight';
  const rails=[14,166,318].flatMap(x=>[14,170].map(y=>
    '<circle cx="'+x+'" cy="'+y+'" r="9" fill="#0b1518" stroke="#ad805b" stroke-width="2"/>')).join('');
  return '<svg class="tg-pool" viewBox="0 0 332 184" aria-hidden="true" dir="ltr">'+
    '<defs><radialGradient id="tg-felt"><stop stop-color="'+(sn?'#248760':'#21789b')+'"/><stop offset="1" stop-color="'+(sn?'#10694b':'#165c7e')+'"/></radialGradient>'+
    '<radialGradient id="tg-sheen" cx=".35" cy=".27" r=".7"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".24" stop-color="#fff" stop-opacity=".18"/><stop offset=".68" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#100919" stop-opacity=".34"/></radialGradient></defs>'+
    '<rect x="1" y="1" width="330" height="182" rx="19" fill="#5b3e31" stroke="#9e7756" stroke-width="2"/>'+
    '<rect x="9" y="9" width="314" height="166" rx="11" fill="url(#tg-felt)" stroke="#0d4640" stroke-width="3"/>'+
    '<path d="M14 14H318V170H14Z" fill="none" stroke="#052732" stroke-width="6" opacity=".32"/>'+
    (sn?'<path d="M77 17V167M77 60a32 32 0 0 0 0 64" fill="none" stroke="#d7f0d7" opacity=".72"/>'+
      [[77,60,17],[117,119,18],[77,124,16],[166,92,19],[238,92,20],[290,92,21],[253,104,1],[259,86,1],[202,132,1]].map(([x,y,id])=>ball(x,y,snookerInk(id))).join(''):'')+
    rails+'<path d="M58 92L318 14" stroke="#fff9db" stroke-width="1.7" stroke-dasharray="4 4" class="tg-sight"/>'+
    '<circle fill="none" stroke="#ffe199" stroke-width="2" cx="318" cy="14" r="11"/>'+
    '<path d="M19 101L44 95l1 3-26 8Z" fill="#eac291"/>'+
    ball(58,92,snookerInk(0),'',combo?'tg-cue-short':'tg-cue')+
    (combo?ball(159,61.7,'#f3bb2a',1,'tg-one'):'')+
    ball(215,44.9,eight?'#232531':combo?'#efb329':'#d32837',sn?'':eight?8:combo?9:3,'tg-pot')+'</svg>';
}

export function spinSurface(){
  return '<svg class="tg-spin" viewBox="0 0 320 88" aria-hidden="true">'+
    '<defs><radialGradient id="tg-porcelain" cx=".36" cy=".3" r=".7"><stop stop-color="#ffffff"/><stop offset=".7" stop-color="#f8efd9"/><stop offset="1" stop-color="#baa98e"/></radialGradient></defs>'+
    [[56,-14,'M56 59V25m-6 7 6-7 6 7'],[160,14,'M160 28V62m-6-7 6 7 6-7'],[264,0,'M250 57l14-27 14 27m-9-3 9 3 2-9']].map(([x,d,path])=>
      '<ellipse cx="'+x+'" cy="49" rx="32" ry="31" fill="#001e2a" opacity=".42"/>'+
      '<circle cx="'+x+'" cy="44" r="31" fill="url(#tg-porcelain)"/>'+
      '<path d="M'+(x-28)+' 44h56m-28-28v56" stroke="#948569" stroke-dasharray="2 3" opacity=".7"/>'+
      '<path d="'+path+'" stroke="#123b56" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+
      '<circle cx="'+(d?x:x+14)+'" cy="'+(44+d)+'" r="5" stroke="#fff" stroke-width="1.5" fill="#c33d41"/>').join('')+'</svg>';
}
