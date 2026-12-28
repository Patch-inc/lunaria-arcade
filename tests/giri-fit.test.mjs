import test from 'node:test';
import assert from 'node:assert/strict';
import {fitGiriCard} from '../app/src/main/assets/www/giri-fit.mjs';

// Model a device with a wide serif fallback. Its centered scroll area does
// not expose the whole line. Only a text range returns the full measurement.
function paper(t,heading,em){
  const before={document:globalThis.document,getComputedStyle:globalThis.getComputedStyle};
  t.after(()=>{for(const [k,v] of Object.entries(before))if(v===undefined)delete globalThis[k];else globalThis[k]=v;});
  globalThis.document={createRange:()=>({
    selectNodeContents(node){this.node=node;},
    getBoundingClientRect(){return {width:this.node.width};}
  })};
  globalThis.getComputedStyle=word=>({fontSize:word.size+'px'});
  const card={clientWidth:300,clientHeight:354,querySelector:q=>q==='h2'?title:list};
  function line(text,base,advance){
    const flags=new Set(text.length>17&&base>30?['phrase']:[]);
    return {textContent:text,style:{},classList:{contains:k=>flags.has(k),add:k=>flags.add(k),remove:k=>flags.delete(k)},
      get size(){return parseFloat(this.style.fontSize)||base;},
      get clientWidth(){return card.clientWidth-32;},
      get scrollWidth(){return this.clientWidth;},
      get width(){return Math.min(this.size*advance,flags.has('gi-wrap')?this.clientWidth:Infinity);},
      get offsetHeight(){return Math.ceil(this.size*1.1*Math.ceil(this.size*advance/this.width));}
    };
  }
  const title=line(heading,46,em);
  const list={clientHeight:175,childElementCount:5,children:[line('W'.repeat(22),24,21),line('GPS',24,2),...['via','auto','strada'].map(s=>line(s,24,3))]};
  return {card,title,list};
}

test('Taboo keeps the photographed words centered and restores their full size after rotation',t=>{
  for(const [name,advance] of [['Navigatore',6.2],['Fenicottero',6.6],['Soffiare il naso',8.4]]){
    const {card,title,list}=paper(t,name,advance);
    fitGiriCard(card);
    assert.ok(title.width<=title.clientWidth&&title.size>=30,name);
    assert.ok(list.children.every(word=>word.width<=word.clientWidth&&word.offsetHeight<=35));
    assert.equal(list.children[1].size,24);
    card.clientWidth=560;
    fitGiriCard(card);
    assert.equal(title.size,46);
    assert.equal(list.children[0].size,24);
  }
});

test('Taboo wraps a maximum-length unbroken import within its share of the card',t=>{
  const {card,title}=paper(t,'W'.repeat(47),47);
  fitGiriCard(card);
  assert.ok(title.classList.contains('gi-wrap'));
  assert.ok(title.size>=18&&title.width<=title.clientWidth&&title.offsetHeight<=card.clientHeight*.31);
});
