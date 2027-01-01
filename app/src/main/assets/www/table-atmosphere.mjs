import {fieldRate,seconds,overlap,renderField} from './field-voice.mjs';

// Quiet non-musical room tones. Keep every detail filtered and distant so
// that incidental changes of texture cannot be mistaken for another turn.
const fields={
  sea:['battleship'],
  rain:['sudoku','word','klondike','spider'],
  hearth:['mahjong','backgammon','chess','ramino','scala40','machiavelli'],
  terrace:['scopa','scopone','briscola','tressette','sette','burraco','canasta'],
  lounge:['poker','italianpoker','blackjack','pool','giri','cah','uno'],
  breeze:['four','tris','megatris','prisma']
};
const byGame=new Map(Object.entries(fields).flatMap(([field,games])=>games.map(game=>[game,field])));
export const atmosphereFor=game=>byGame.get(game);
export function mixerGroup(game){
  if(['scopa','scopone','briscola','tressette','sette'].includes(game))return 'napoletane';
  if(['klondike','spider'].includes(game))return 'patience';
  return game==='megatris'?'tris':game;
}

// Overlap fresh grains in audio time rather than repeating a fixed loop.
// Limit each scene to the current grain and one scheduled successor.
export function openField(ctx,output,field){
  const bus=ctx.createGain(),live=new Set();
  bus.connect(output);
  let stopped=false,timer,idle,target=0,worker,offline=false;
  function fallback(){
    worker?.terminate();worker=null;offline=true;
    if(stopped)return;
    const run=()=>{if(!stopped)fill(renderField(field,Math.random()*4294967296));};
    if(typeof globalThis.requestIdleCallback==='function'){
      idle=globalThis.requestIdleCallback(run,{timeout:350});
    }else run();
  }
  function queue(){
    if(stopped)return;
    if(ctx.state!=='running'||live.size>=2){timer=setTimeout(queue,550);return;}
    if(offline||typeof Worker==='undefined'){fallback();return;}
    try{
      if(!worker){
        worker=new Worker(new URL('./field-worker.mjs',import.meta.url),{type:'module'});
        worker.onmessage=({data})=>fill(data);
        worker.onerror=event=>{event.preventDefault();fallback();};
      }
      worker.postMessage({field,seed:Math.random()*4294967296});
    }catch{fallback();}
  }
  function fill(pcm){
    if(stopped)return;
    const buffer=ctx.createBuffer(2,pcm[0].length,fieldRate);
    pcm.forEach((samples,i)=>buffer.getChannelData(i).set(samples));
    const source=ctx.createBufferSource();
    source.buffer=buffer;source.connect(bus);
    source.onended=()=>{
      source.disconnect();live.delete(source);
      if(stopped&&!live.size)bus.disconnect();
    };
    live.add(source);
    const start=Math.max(ctx.currentTime,target);
    source.start(start);
    target=start+seconds-overlap;
    timer=setTimeout(queue,Math.max(100,(target-ctx.currentTime-.85)*1000));
  }
  timer=setTimeout(queue,110);
  return function stop(fade=.17){
    if(stopped)return;
    stopped=true;clearTimeout(timer);worker?.terminate();
    if(idle!==undefined)globalThis.cancelIdleCallback?.(idle);
    if(!live.size){bus.disconnect();return;}
    const now=ctx.currentTime;
    bus.gain.setValueAtTime(1,now);
    bus.gain.linearRampToValueAtTime(0,now+fade);
    for(const source of live)source.stop(now+fade+.01);
  };
}
