// A centered line can overhang both edges. scrollWidth can miss the part
// on the leading side, so measure the rendered text, including font fallback.
function fitLine(word,maxHeight,minimum){
  const range=document.createRange();
  range.selectNodeContents(word);
  const width=word.clientWidth;
  const fits=()=>word.offsetHeight<=maxHeight&&range.getBoundingClientRect().width<=width;
  if(fits())return;

  const initial=parseFloat(getComputedStyle(word).fontSize);
  const set=size=>{word.style.fontSize=size+'px';};
  if(!word.classList.contains('phrase')){
    // Keep names in one piece and leave a small margin for italic overhang.
    const size=Math.floor(initial*Math.min(width/range.getBoundingClientRect().width,maxHeight/word.offsetHeight)*.98);
    if(size>=minimum){
      set(size);
      if(fits())return;
    }
  }

  // Prefer ordinary word boundaries. Allow a break inside a very long
  // imported word only if it cannot fit at a readable size.
  set(minimum);
  if(!fits())word.classList.add('gi-wrap');
  let low=fits()?minimum:1,high=Math.ceil(initial);
  while(high-low>1){
    const mid=Math.floor((high+low)/2);
    set(mid);
    if(fits())low=mid;else high=mid;
  }
  set(low);
}

export function fitGiriCard(card){
  if(!card||!card.clientWidth)return;
  const title=card.querySelector('h2'),list=card.querySelector('.gi-avoid');
  // Return to the CSS sizes first so rotation can grow the words again.
  for(const word of [title,...list.children]){
    word.style.fontSize='';
    word.classList.remove('gi-wrap');
  }
  fitLine(title,card.clientHeight*.31,18);
  const row=list.clientHeight/list.childElementCount;
  for(const word of list.children)fitLine(word,row*.9,14);
}
