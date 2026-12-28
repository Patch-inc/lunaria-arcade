import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {takes} from '../app/src/main/assets/www/foley-cues.mjs';

const wav=readFileSync(new URL('../app/src/main/assets/www/audio/tabletop.wav',import.meta.url));
const hz=wav.readUInt32LE(24);
const data=wav.indexOf('data',36)+8;
const samples=wav.readUInt32LE(data-4)/2;
const startFrame=([offset])=>Math.round(offset*hz);
function clip(range) {
  const start=data+startFrame(range)*2;
  return wav.subarray(start,start+Math.round(range[1]*hz)*2);
}

test('Every audio cue fits the mono PCM bank, with no overlapping or silent regions',()=>{
  assert.equal(wav.toString('ascii',8,12),'WAVE');
  assert.equal(wav.readUInt16LE(20),1);
  assert.equal(wav.readUInt16LE(22),1);
  assert.equal(wav.readUInt16LE(34),16);
  assert.equal(data+2*samples,wav.length);
  let previousEnd=0;
  for(const entry of Object.values(takes).flat().sort((a,b)=>a[0]-b[0])){
    const start=startFrame(entry), end=start+Math.round(entry[1]*hz);
    assert.ok(start>=previousEnd && end<=samples && end>start,JSON.stringify(entry));
    const pcm=clip(entry);
    let peak=0;
    for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
    assert.ok(peak>100,JSON.stringify(entry));
    previousEnd=end;
  }
});

test('Water, explosions, sinking, eraser and dice all have distinct takes',()=>{
  const seen=new Set();
  for(const [name,count] of Object.entries({splash:3,wake:3,impact:3,sink:1,erase:6,roll:3})){
    assert.equal(takes[name].length,count,name);
    for(const entry of takes[name]){
      const hash=createHash('sha256').update(clip(entry)).digest('hex');
      assert.ok(!seen.has(hash),name);
      seen.add(hash);
    }
  }
  assert.ok(takes.sink[0][1]>Math.max(...takes.impact.map(([,duration])=>duration)));
});
