import {BAR,OFF} from './backgammon.mjs';

// Point numbers are relative to the viewer. Numbers decrease towards home
// for either colour. The diagram uses 25 for the bar and 0 for the tray.
export function pointIndex(number,side){
  if(number===25)return BAR;
  if(number===0)return OFF;
  return side===0?number-1:24-number;
}

// Each example shows a cropped board. Positive counts are the reader's
// checkers, negative counts belong to the opponent. Each step is [from,to,die].
export const lessons=[
  {id:'Move',points:[8,7,6,5,4,3,2,1],piles:{8:1},dice:[3,2],steps:[[8,5,3],[5,3,2]]},
  {id:'Hit',points:[8,7,6,5,4,3,2,1],piles:{8:1,5:-2,4:-1},dice:[4,3],steps:[[8,4,4]],blocked:5},
  {id:'Enter',points:[19,20,21,22,23,24],piles:{25:1,24:-2},dice:[1,3],steps:[[25,22,3]],blocked:24},
  {id:'Double',points:[10,9,8,7,6,5,4,3,2,1],piles:{10:1},dice:[2,2],steps:[[10,8,2],[8,6,2],[6,4,2],[4,2,2]]},
  {id:'Off',points:[6,5,4,3,2,1],piles:{5:1,3:1},dice:[3,6],steps:[[3,0,3],[5,0,6]]}
];
