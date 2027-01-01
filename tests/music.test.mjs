import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {musicFor,openMusic} from '../app/src/main/assets/www/table-music.mjs';
import {gameTitles} from '../app/src/main/assets/www/game-titles.mjs';

test('Each table has a programme with local companions, silent home and distinct poker and naval selections',()=>{
  const keys=new Set();
  for(const game of Object.keys(gameTitles)){
    const songs=musicFor(game);
    assert.ok(songs.length>=2,game);
    assert.equal(new Set(songs).size,songs.length);
    songs.forEach(f=>keys.add(f));
  }
  assert.equal(keys.size,10);
  for(const f of keys)assert.ok(readFileSync(new URL('../app/src/main/assets/www/audio/'+f+'.mp3',import.meta.url)).length>300000);
  assert.deepEqual(musicFor('home'),[]);
  assert.deepEqual(musicFor('battleship'),['sea','tide']);
  assert.deepEqual(musicFor('poker'),['jazz','velvet']);
  assert.deepEqual(musicFor('italianpoker'),['velvet','jazz']);
});

function engine(t){
  const outputs=[],timers=new Set(),heard=[];
  const mock=(name,fn)=>{
    const original=globalThis[name];globalThis[name]=fn;
    t.after(()=>{globalThis[name]=original;});
  };
  mock('setTimeout',fn=>{timers.add(fn);return fn;});
  mock('clearTimeout',fn=>timers.delete(fn));
  mock('fetch',async url=>({ok:true,arrayBuffer:async()=>url.pathname.split('/').pop()}));
  function run(){
    const next=timers.values().next().value;
    assert.ok(next);timers.delete(next);return next();
  }
  const point=()=>({value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v,t){this.value=v;this.end=t;}});
  const node=props=>Object.assign({connect(){},disconnect(){this.closed=true;}},props);
  const ctx={state:'running',currentTime:1,
    createGain(){const gain=node({gain:point()});outputs.push(gain);return gain;},
    createBufferSource(){return node({start(at,offset,duration){heard.push({at,offset,duration,source:this});},stop(time){this.stopAt=time;}});},
    async decodeAudioData(id){return {id,duration:60};}
  };
  return {ctx,heard,outputs,timers,run};
}

test('Changing level leaves the playback envelope alone. Programme advances and resumes the current bar on return',async t=>{
  const {ctx,heard,outputs,run,timers}=engine(t);
  const score=openMusic(ctx,{},'poker',.3);
  await run();assert.equal(heard[0].source.buffer.id,'jazz.mp3');
  const end=outputs[1].gain.end,level=outputs[0].gain.value;
  score.setLevel(.6);assert.equal(outputs[0].gain.value,2*level);
  assert.equal(outputs[1].gain.end,end);
  ctx.currentTime=63;
  heard[0].source.onended();
  await run();assert.equal(heard[1].source.buffer.id,'velvet.mp3');
  ctx.currentTime=81;score.close();score.close();
  assert.ok(heard[1].source.stopAt<82);
  heard[1].source.onended();assert.equal(timers.size,0);
  assert.ok(outputs[0].closed);
  const again=openMusic(ctx,{},'poker',.35);
  await run();assert.equal(heard[2].source.buffer.id,'velvet.mp3');
  assert.ok(Math.abs(heard[2].offset-17.98)<.01);
  again.close();
});
test('Leaving while decoding never starts a stale track and a preview stops after eight seconds',async t=>{
  const {ctx,heard,run,timers}=engine(t);
  let unblock,resolve;const loading=new Promise(ok=>resolve=ok);
  ctx.decodeAudioData=id=>new Promise(ok=>{unblock=()=>ok({duration:67,id});resolve();});
  const score=openMusic(ctx,{},'battleship',.35);
  const pending=run();
  await loading;score.close();unblock();await pending;
  assert.equal(heard.length,0);
  ctx.decodeAudioData=async id=>({duration:60,id});
  let ends=0;
  const preview=openMusic(ctx,{},'poker',.3,()=>ends++);
  await new Promise(ok=>setImmediate(ok));
  assert.equal(heard[0].duration,8);
  assert.equal(heard[0].offset,0);
  assert.equal(heard[0].source.buffer.id,'jazz.mp3');
  heard[0].source.onended();preview.close();
  assert.equal(ends,1);assert.equal(timers.size,0);
});
test('A damaged first track advances once and a failed preview releases its controls',async t=>{
  const {ctx,heard,outputs,run,timers}=engine(t);
  ctx.decodeAudioData=async id=>{if(id==='sea.mp3')throw Error('damaged');return {id,duration:66};};
  const score=openMusic(ctx,{},'battleship',.2);
  await run();await run();assert.equal(heard[0].source.buffer.id,'tide.mp3');
  score.close();heard[0].source.onended();
  let end=0;
  openMusic(ctx,{},'battleship',.2,()=>end++);
  await new Promise(ok=>setImmediate(ok));assert.equal(end,1);
  assert.ok(outputs.at(-1).closed);assert.equal(timers.size,0);
});
