// Explicit URLs also allow the portable HTML compiler to defer each blob.
const tracks={
  jade:()=>new URL('./audio/jade.mp3',import.meta.url),
  jazz:()=>new URL('./audio/jazz.mp3',import.meta.url),
  velvet:()=>new URL('./audio/velvet.mp3',import.meta.url),
  sea:()=>new URL('./audio/sea.mp3',import.meta.url),
  tide:()=>new URL('./audio/tide.mp3',import.meta.url),
  piazza:()=>new URL('./audio/piazza.mp3',import.meta.url),
  lamp:()=>new URL('./audio/lamp.mp3',import.meta.url),
  court:()=>new URL('./audio/court.mp3',import.meta.url),
  bistro:()=>new URL('./audio/bistro.mp3',import.meta.url),
  tiles:()=>new URL('./audio/tiles.mp3',import.meta.url)
};
// Opening theme, then companion pieces. Shorter sets leave room for conversation.
const programmes = {
  mahjong:'jade lamp court', poker:'jazz velvet', italianpoker:'velvet jazz', blackjack:'velvet bistro jazz',
  pool:'jazz bistro velvet', battleship:'sea tide',
  chess:'court lamp', backgammon:'court piazza lamp',
  prisma:'tiles lamp', sudoku:'lamp court', word:'lamp tiles',
  four:'tiles bistro', tris:'tiles piazza', megatris:'tiles court',
  klondike:'lamp velvet', spider:'velvet lamp court',
  burraco:'piazza velvet bistro', canasta:'bistro piazza velvet',
  ramino:'velvet piazza', scala40:'piazza jazz', machiavelli:'court velvet piazza',
  scopa:'piazza lamp', scopone:'piazza court', briscola:'piazza bistro',
  tressette:'piazza velvet', sette:'jazz piazza', uno:'bistro tiles',
  giri:'tiles bistro lamp', cah:'bistro jazz'
};
export const musicFor=game=>Object.hasOwn(programmes,game)?programmes[game].split(' '):[];
const positions=new Map();
let decoding=Promise.resolve(),decoder;
async function decode(ctx,track,signal){
  if(signal.aborted)return;
  const response=await fetch(tracks[track](),{signal});
  if(!response.ok)throw Error('Missing local music');
  const bytes=await response.arrayBuffer();
  if(signal.aborted)return;
  // Decode one file at a time. At 24 kHz a 72-second stereo track needs
  // about 13 MiB. Keep no bank of decompressed songs on a phone.
  if(!decoder&&typeof OfflineAudioContext==='function'){
    try{decoder=new OfflineAudioContext(2,1,24000);}catch{}
  }
  return (decoder||ctx).decodeAudioData(bytes);
}
function enqueue(ctx,track,signal){
  const next=decoding.then(()=>decode(ctx,track,signal));
  decoding=next.then(()=>{},()=>{});
  return next;
}
function ramp(ctx,param,value,seconds){
  const now=ctx.currentTime,initial=param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(initial,now);
  param.linearRampToValueAtTime(value,now+seconds);
}

// The gain of the current table and the master mute are downstream of this bus.
// Keep envelopes separate so a volume adjustment never cancels a fade-out.
export function openMusic(ctx,output,game,level,previewEnd=null,previewIndex=0){
  const preview=!!previewEnd, list=musicFor(game);
  const control=new AbortController(),bus=ctx.createGain();
  const recall=preview?null:positions.get(game);
  let index=recall?.index??previewIndex,offset=recall?.offset??0;
  let voice=null,timer,failed=0,stopped=false;
  const trim=['giri','cah'].includes(game) ? .25 : .39;
  const volume=v=>v*trim;
  bus.gain.value=volume(level);
  bus.connect(output);
  function close(fade=.26){
    if(stopped)return;
    stopped=true;
    clearTimeout(timer);
    control.abort();
    if(voice){
      if(!preview){
        const position=offset+Math.max(0,ctx.currentTime-voice.at);
        positions.set(game,position>voice.source.buffer.duration-4?
          {index:(index+1)%list.length,offset:0}:{index,offset:position});
      }
      ramp(ctx,bus.gain,0,fade);
      try{voice.source.stop(ctx.currentTime+fade+.015);}catch{}
    }else bus.disconnect();
    previewEnd?.();
  }
  async function start(){
    if(stopped)return;
    try{
      const data=await enqueue(ctx,list[index],control.signal);
      if(stopped)return;
      if(!data||data.duration<4)throw Error('Invalid music');
      if(offset>data.duration-4)offset=0;
      const duration=preview?Math.min(data.duration,8):data.duration-offset;
      const source=ctx.createBufferSource(),edge=ctx.createGain(),at=ctx.currentTime+.02;
      source.buffer=data;
      source.connect(edge);edge.connect(bus);
      edge.gain.setValueAtTime(0,at);
      edge.gain.linearRampToValueAtTime(1,at+(preview ? .34 : 1.35));
      edge.gain.setValueAtTime(1,at+duration-(preview ? .75 : 2.5));
      edge.gain.linearRampToValueAtTime(0,at+duration);
      source.onended=()=>{
        source.disconnect();edge.disconnect();voice=null;
        if(stopped){bus.disconnect();return;}
        if(preview){close();return;}
        index=(index+1)%list.length;offset=0;
        positions.set(game,{index,offset});
        // Let the ambience stand on its own briefly between different keys.
        timer=setTimeout(start,1300+Math.random()*1600);
      };
      source.start(at,offset,duration);
      voice={source,at};failed=0;
    }catch{
      if(stopped)return;
      if(preview||++failed>=list.length){close();return;}
      index=(index+1)%list.length;offset=0;
      timer=setTimeout(start,450);
    }
  }
  if(preview)start();else timer=setTimeout(start,160);
  return {close,setLevel(v){if(!stopped)ramp(ctx,bus.gain,volume(v),.06);}};
}
