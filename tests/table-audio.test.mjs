import test from 'node:test';
import assert from 'node:assert/strict';
import {gameTitles} from '../app/src/main/assets/www/game-titles.mjs';
import {atmosphereFor,mixerGroup,openField} from '../app/src/main/assets/www/table-atmosphere.mjs';
import {renderField,fieldRate} from '../app/src/main/assets/www/field-voice.mjs';
import {renderMaterial,variations} from '../app/src/main/assets/www/sound-materials.mjs';

const games=Object.keys(gameTitles);
test('All games have an ambience, Home stays silent and related games share the correct mixer',()=>{
  const fields=new Set(games.map(atmosphereFor));
  assert.equal(fields.size,6);
  assert.ok(!fields.has(undefined));
  assert.equal(atmosphereFor('home'),undefined);
  assert.equal(mixerGroup('scopone'),'napoletane');
  assert.equal(mixerGroup('spider'),'patience');
  assert.equal(mixerGroup('megatris'),'tris');
});

test('Fresh stereo fields have smooth edges, remain quiet and survive mono playback',()=>{
  for(const field of new Set(games.map(atmosphereFor))){
    let previous;
    for(const seed of [0,5,334961]){
      const [l,r]=renderField(field,seed);
      assert.notDeepEqual(previous,l);
      previous=l;
      assert.equal(l.length,r.length);
      assert.ok(l.length>fieldRate*5&&l.byteLength+r.byteLength<1024*1024);
      let energy=0,side=0,mono=0,peak=0;
      for(let i=0;i<l.length;i++){
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
        mono+=(l[i]+r[i])**2;
        side+=(l[i]-r[i])**2;
        energy+=l[i]**2+r[i]**2;
      }
      for(const samples of [l,r])assert.ok(Math.abs(samples[0])+Math.abs(samples.at(-1))<1e-8);
      const rms=Math.sqrt(energy/(2*l.length));
      assert.ok(peak<.04&&rms>.0022&&rms<.006,field+' RMS '+rms);
      assert.ok(side/mono>.01&&side/mono<.4,field);
    }
  }
});

test('Material layers provide four different, tapered, peak-limited contacts',()=>{
  for(const kind of ['baize','linen','vellum','sleeve','oak','ivory']){
    const samples=variations.map(v=>renderMaterial(kind,v)[0]);
    for(const [i,take] of samples.entries()){
      assert.ok(Math.abs(take[0])+Math.abs(take.at(-1))<1e-8);
      const peak=take.reduce((x,v)=>Math.max(x,Math.abs(v)),0);
      assert.ok(peak>.03&&peak<.251);
      for(let j=0;j<i;j++)assert.notDeepEqual(samples[j],take);
    }
  }
});

function mock(t,name,value){
  const before=globalThis[name];
  globalThis[name]=value;
  t.after(()=>{if(before===undefined)delete globalThis[name];else globalThis[name]=before;});
}
test('An ambience change cancels pending renders and fades both overlapping grains',t=>{
  const sources=[],timers=new Map(),workers=[];
  const emit=()=>{const [key,fn]=timers.entries().next().value;timers.delete(key);fn();};
  mock(t,'setTimeout',fn=>{timers.set(fn,fn);return fn;});
  mock(t,'clearTimeout',fn=>timers.delete(fn));
  mock(t,'Worker',class{
    constructor(){workers.push(this);}
    postMessage(data){this.request=data;}
    finish(){this.onmessage({data:renderField(this.request.field,this.request.seed)});}
    terminate(){this.ended=true;}
  });
  const ctx={state:'running',currentTime:0,
    createGain:()=>({connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){}}}),
    createBuffer:(n,len)=>({getChannelData:()=>new Float32Array(len)}),
    createBufferSource:()=>({connect(){},disconnect(){},start(at){this.at=at;sources.push(this);},stop(at){this.end=at;}})
  };
  const cancel=openField(ctx,{},'sea');emit();cancel();workers[0].finish();
  assert.ok(workers[0].ended);assert.equal(sources.length,0);assert.equal(timers.size,0);
  const close=openField(ctx,{},'lounge');emit();workers[1].finish();
  ctx.currentTime=5;emit();workers[1].finish();
  assert.equal(sources.length,2);
  assert.ok(sources[1].at>5&&sources[1].at<7.6);
  close();
  assert.ok(workers[1].ended);assert.equal(timers.size,0);
  for(const s of sources){assert.ok(s.end>5&&s.end<5.2);s.onended();}
});

test('User haptics are independent of audio, gesture-gated, and cancelled on hide or scene switch',async t=>{
  const events={},prefs=new Map([['lunaria.audio.enabled','off']]),pulses=[];
  mock(t,'localStorage',{getItem:k=>prefs.get(k)??null,setItem:(k,v)=>prefs.set(k,v)});
  mock(t,'document',{hidden:false,addEventListener:(k,fn)=>{events[k]=fn;},querySelector:()=>null});
  mock(t,'LunariaHaptics',{postMessage:key=>pulses.push(key)});
  const audio=await import('../app/src/main/assets/www/game-audio.mjs');
  const tap=()=>audio.unlockAudio({isTrusted:true,type:'pointerup',target:{closest:q=>q==='#main'}});
  for(const game of games)assert.ok(audio.gameVolume(mixerGroup(game))>0,game);
  assert.equal(audio.audioEnabled(),false);
  assert.ok(audio.hapticsAvailable());
  audio.setAudioScene('chess');
  audio.playBoardSound('chess','step');
  assert.equal(pulses.length,0);
  tap();audio.playBoardSound('chess','capture');audio.playBoardSound('chess','step');
  assert.deepEqual(pulses,['confirm']);
  audio.setAudioScene('four');tap();audio.touchCue('four','place',.1);
  audio.setAudioScene('sudoku');tap();audio.touchCue('sudoku','key',.1);
  document.hidden=true;events.visibilitychange();document.hidden=false;events.visibilitychange();
  await new Promise(resolve=>setTimeout(resolve,130));
  audio.playStationery('write');assert.equal(pulses.length,1);
  tap();audio.playStationery('write');assert.deepEqual(pulses,['confirm','key']);
  audio.setHapticsEnabled(false);audio.setAmbienceEnabled(false);
  assert.equal(prefs.get('lunaria.haptics'),'off');
  assert.equal(prefs.get('lunaria.audio.ambience'),'off');
  tap();audio.playStationery('erase');assert.equal(pulses.length,2);
});