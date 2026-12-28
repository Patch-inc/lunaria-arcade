import {coveredPicker} from './arcade-covers.mjs';
import {t,safe,read,save,optionButtons} from './ui.mjs';

export function sudokuOptions(){
  const size=Number(read('sudoku.size',9)), level=Number(read('sudoku.level',1));
  return {size:[4,6,9].includes(size)?size:9,level:[0,1,2].includes(level)?level:1};
}
export function puzzleMenu(title, fields, start) {
  const values = fields.map(field => field.value);
  const html = fields.map(({key,label,options,value}) => '<fieldset><legend>'+safe(t(label))+'</legend>'+
    optionButtons(options,value,'data-'+key)+'</fieldset>').join('');
  const panel = coveredPicker(title==='clSudoku'?'sudoku':'prisma', '<div class="puzzle-menu'+(title==='clSudoku'?' sudoku-menu':'')+'">'+html+'<button class="primary" data-start>'+safe(t('launch'))+'</button></div>');
  fields.forEach(({key,options},i) => {
    const buttons = panel.querySelectorAll('[data-'+key+']');
    for (const button of buttons) button.onclick = () => {
      values[i] = options.find(([value]) => String(value) === button.getAttribute('data-'+key))[0];
      for (const other of buttons) other.setAttribute('aria-pressed',String(other===button));
    };
  });
  panel.querySelector('[data-start]').onclick = () => start(...values);
}
export function sudokuMenu(start) {
  const {size,level}=sudokuOptions();
  puzzleMenu('clSudoku',[
    {key:'level',label:'difficulty',options:['prEasy','prNormal','prHard'].map((key,i)=>[i,t(key)]),value:level},
    {key:'size',label:'sdkSize',options:[4,6,9].map(n=>[n,n+'×'+n]),value:size}
  ],(nextLevel,nextSize)=>{save('sudoku.level',nextLevel);save('sudoku.size',nextSize);start();});
}
