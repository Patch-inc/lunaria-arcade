// Read-only consistency checks and multiplicity correction of the archived run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
function read(group){
  const raw=JSON.parse(readFileSync(new URL('./audit-hands-'+group+'.json',import.meta.url)));
  assert.equal(raw.group,group);assert.equal(raw.N,1_000_000);
  for(const test of raw.tests){
    const target=test.n??raw.N;
    assert.equal(target+(test.ties??0),raw.N);
    for(const samples of [test.cells,test.bins??test.cells]){
      assert.equal(samples.reduce((n,c)=>n+c.observed,0),target);
      assert.ok(Math.abs(samples.reduce((n,c)=>n+c.expected,0)-target)<1e-6);
    }
    const bins=test.bins??test.cells;
    assert.equal(bins.length,test.df+1);
    assert.ok(bins.every(c=>c.expected>=10));
    assert.ok(Math.abs(bins.reduce((s,c)=>s+(c.observed-c.expected)**2/c.expected,0)-test.chi2)<1e-9);
    assert.ok(test.p>=0&&test.p<=1);
  }
  return raw.tests;
}
function adjust(samples){
  let adjusted=0;
  return samples.sort((a,b)=>a.p-b.p).map(({title,p,chi2,df},i)=>{
    adjusted=Math.max(adjusted,Math.min(1,p*(samples.length-i)));
    return {title,chi2,df,p,adjusted};
  });
}
const main=adjust(['poker','games','table','uno'].flatMap(read));
assert.equal(main.length,66);
const confirmation=adjust(read('confirm'));
assert.equal(confirmation.length,4);
const summary=s=>s.map(({title,p,adjusted})=>({test:title,p:p.toFixed(7),Holm:adjusted.toFixed(7)}));
console.log('Main tests', main.length, 'raw p < 0.05',main.filter(t=>t.p<.05).length,'Holm < 0.05',main.filter(t=>t.adjusted<.05).length);
console.table(summary(main.filter(t=>t.p<.05)));
console.log('Separate verification');
console.table(summary(confirmation));
