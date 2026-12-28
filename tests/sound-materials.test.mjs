import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderMaterial,sampleRate,variations} from '../app/src/main/assets/www/sound-materials.mjs';

const materials = ['wood','checker','dice','cushion','tile','bloom','paper','rub',
  'card','spray','swell','chips','key','chime'];
const contacts = ['disc','stroke','porcelain','felt','packet','riffle','corner',
  'drop','ripple','foam','reed','bead','graphite'];

for(const family of [materials,contacts])test((family===contacts?'Contact':'Acoustic')+' layers have quiet edges, no clipping and bounded stereo width',()=>{
  let bytes=0;
  for(const name of family){
    const unique=new Set();
    for(const variant of variations){
      const [left,right]=renderMaterial(name,variant);
      assert.equal(left.length,right.length);
      assert.ok(left.length < sampleRate,name);
      for(const pcm of [left,right]){
        assert.ok(Math.abs(pcm[0])<1e-6 && Math.abs(pcm.at(-1))<1e-6,name);
        bytes+=pcm.byteLength;
      }
      let peak=0,mono=0,side=0;
      for(let i=0;i<left.length;i++){
        peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
        mono+=(left[i]+right[i])**2;
        side+=(left[i]-right[i])**2;
      }
      assert.ok(peak>.03 && peak<=.251,name);
      assert.ok(mono/left.length>.0001 && side/mono>.0001 && side/mono<.05,name);
      unique.add(createHash('sha256').update(left).digest('hex'));
    }
    assert.equal(unique.size,4,name+' needs four different takes');
  }
  assert.ok(bytes<4*1024*1024,'Each sound family must fit the 4 MiB stereo cache');
});

test('Shuffle cycle never repeats at the boundary, with independent card and board bags',async t=>{
  const original=globalThis.document;
  globalThis.document={hidden:false,addEventListener(){}};
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original;});
  const {chooseTake,gameVolume,setGameVolume}=await import('../app/src/main/assets/www/game-audio.mjs');
  for(const size of [2,3,4,8]){
    const takes=Array.from({length:size},(_,i)=>i);
    for(const key of ['deck','board']){
      let previous;
      for(let n=0;n<10;n++){
        const cycle=Array.from(takes,()=>chooseTake(key+size,takes));
        assert.notEqual(cycle[0],previous);
        assert.equal(new Set(cycle).size,size);
        previous=cycle.at(-1);
      }
    }
  }
  for(const group of ['word','poker','blackjack','giri','chess','four','tris']){
    assert.ok(gameVolume(group)>0);
    setGameVolume(group,0);
    assert.equal(gameVolume(group),0);
    setGameVolume(group,.72);
    assert.equal(gameVolume(group),.72);
  }
});
