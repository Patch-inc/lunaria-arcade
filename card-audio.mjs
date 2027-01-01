import {getCardAudioOutput, shapeFoley, fadeGain, chooseTake, connectPositioned, playMaterial, touchCue} from './game-audio.mjs';

const recording = new URL('./audio/cards.wav', import.meta.url);
// Source offset, length, quiet lead to cut, and contact time within each
// original take. Keep the rustle before contact, including the first shuffle.
const clips = {
  deal: [[0,.231,.048,.095], [.276,.314,.082,.174], [.635,.346,.103,.214], [1.026,.304,.09,.229]],
  slide: [[1.375,.253,.061,.11], [1.673,.28,.063,.115], [1.998,.296,.094,.161], [2.339,.378,.188,.247]],
  shuffle: [[2.762,.77,.041,.65], [3.577,.806,.035,.689], [4.428,.955,.034,.684], [5.428,.54,.09,.413]]
};
const previews=new Map();
const previewCycle=['shuffle','deal','slide'];
const pokerPreview=[...previewCycle,'check','fold','collect'];
const lastPlay = new Map();
const minimumGap = {deal: 65, slide: 85, shuffle: 850};
let buffer, loading, retryAfter = 0, active = 0, pending = 0;

function load(context) {
  if (buffer) return Promise.resolve(buffer);
  if (loading) return loading;
  if (performance.now() < retryAfter) return Promise.resolve(null);
  loading = fetch(recording)
    .then(response => {
      if (!response.ok) throw new Error('Card audio unavailable');
      return response.arrayBuffer();
    })
    .then(bytes => context.decodeAudioData(bytes))
    .then(decoded => (buffer = decoded))
    .catch(() => { retryAfter = performance.now() + 2200; return null; })
    .finally(() => { loading = null; });
  return loading;
}

// Short cuts from a separate recording. The two taps of a check belong
// to the same take so the interval remains natural even on a busy WebView.
const pokerRecording=new URL('./audio/check.wav',import.meta.url);
const pokerTakes={
  check:[[0,.47],[.56375,.47],[1.1275,.47],[1.69125,.47],[2.255,.47],[2.81875,.47]],
  fold:[[3.3825,.42338],[3.89962,.38784],[4.38122,.46003]],
  collect:[[4.935,.65922],[5.68797,.59078],[6.3725,.74675]]
};
const isPoker=group=>group==='poker'||group==='italianpoker';
let pokerBuffer,pokerLoading,pokerRetry=0;
function loadPoker(ctx){
  if(pokerBuffer)return Promise.resolve(pokerBuffer);
  if(pokerLoading)return pokerLoading;
  if(performance.now()<pokerRetry)return Promise.resolve(null);
  pokerLoading=fetch(pokerRecording).then(res=>{
    if(!res.ok)throw Error('No poker recording');
    return res.arrayBuffer();
  }).then(data=>ctx.decodeAudioData(data))
    .then(decoded=>(pokerBuffer=decoded))
    .catch(()=>{pokerRetry=performance.now()+2200;return null;})
    .finally(()=>{pokerLoading=null;});
  return pokerLoading;
}
export function playPokerFoley(kind,group,delay=0){
  if(!isPoker(group)||!Object.hasOwn(pokerTakes,kind))return;
  const bus=getCardAudioOutput(group);
  if(!bus)return;
  const {context:ctx,signal}=bus,requested=performance.now();
  function emitTake(){
    if(signal.aborted||ctx.state!=='running'||document.hidden)return;
    const waited=(performance.now()-requested)/1000;
    if(waited>delay+.33)return;
    const wait=Math.max(0,delay-waited),check=kind==='check';
    if(!pokerBuffer){
      if(check){
        playMaterial(group,'oak',.35,wait,.95);
        playMaterial(group,'oak',.27,wait+.17,1.03);
      }else playMaterial(group,kind==='fold'?'linen':'riffle',.35,wait);
      return;
    }
    const [where,length]=chooseTake('poker-'+kind,pokerTakes[kind]);
    const src=ctx.createBufferSource(),edge=ctx.createGain(),filter=ctx.createBiquadFilter();
    const start=ctx.currentTime+wait;
    const rate=(group==='italianpoker' ? .955 : .985)+Math.random()*.06;
    src.playbackRate.value=rate;
    src.buffer=pokerBuffer;
    // Gentle high cut on paper. Keep the low-mid wood resonance intact.
    filter.type='lowpass';filter.frequency.value=(check?3450:4330)+Math.random()*490;filter.Q.value=-2;
    src.connect(filter);filter.connect(edge);
    const pan=(Math.random()-.5)*.24;
    const panner=connectPositioned(ctx,edge,bus.output,pan);
    const level=check ? .92 : (kind==='fold' ? .96 : .72);
    shapeFoley(edge.gain,start,length/rate,level*(.96+Math.random()*.08),check ? .009 : .019,.05);
    const cancel=()=>{
      fadeGain(edge,0,.006);
      try{src.stop(ctx.currentTime+.019);}catch{}
    };
    signal.addEventListener('abort',cancel,{once:true});
    src.onended=()=>{
      signal.removeEventListener('abort',cancel);
      src.disconnect();filter.disconnect();edge.disconnect();panner?.disconnect();
    };
    src.start(start,where,length);
    if(!check)playMaterial(group,kind==='fold'?'baize':'linen',.14,wait+.035,rate,-pan);
  }
  if(pokerBuffer&&ctx.state==='running')emitTake();
  else Promise.all([loadPoker(ctx),bus.ready]).then(emitTake);
}

// Call on the first table interaction so the shoe is quiet until a card moves.
export function prepareCardAudio(group) {
  const bus = getCardAudioOutput(group);
  if (bus && isPoker(group)) void loadPoker(bus.context);
  if (bus) return load(bus.context);
  return Promise.resolve(null);
}

// Small differences between tables, with a cycle of four takes per action.
// The offsets stay in the original sample rate even when a card moves faster.
const speed = {uno:.98,cah:.955,blackjack:1.04,poker:.985,napoletane:1.03,patience:.97,burraco:.96,canasta:.98,
  ramino:1.02,scala40:.99,machiavelli:.95,italianpoker:.97};
// Independent choices for the recording and the gesture. A deal may land
// flat, spring from the thumb or brush the cloth on its way down.
const touches = {
  deal:[['felt',.18],['corner',.17],['packet',.15],['card',.17]],
  slide:[['felt',.15],['paper',.14],['card',.15],['corner',.12]],
  shuffle:[['riffle',.19],['card',.17],['riffle',.16],['paper',.18]]
};
// Stock and table change independently. A waxed playing card moving on
// baize has different edges from a thick party card on a wooden table.
const table={
  poker:['linen','baize',.90],blackjack:['sleeve','baize',.98],italianpoker:['linen','oak',.95],
  patience:['vellum','baize',.89],napoletane:['vellum','oak',.97],
  burraco:['linen','baize',.88],canasta:['vellum','baize',.94],ramino:['linen','oak',.92],
  scala40:['sleeve','oak',.96],machiavelli:['linen','baize',.86],
  uno:['sleeve','ivory',1.04],cah:['vellum','oak',.87]
};
const gestures=Object.fromEntries(Object.entries(table).map(([group,[stock,surface]])=>[
  group,{
    deal:[...touches.deal,[stock,.21],[surface,.19]],
    slide:[...touches.slide,[stock,.18],[surface,.12]],
    shuffle:[...touches.shuffle,[stock,.21],[surface,.19]]
  }
]));
function emit(bus, kind, group) {
  if (bus.signal.aborted || bus.context.state !== 'running' || active >= 3) return;
  const time = performance.now(), key=group+'-'+kind;
  if (time - (lastPlay.get(key) ?? -Infinity) < minimumGap[kind]) return;
  const [offset, length, cut, contact] = chooseTake('cards-'+key,clips[kind]);
  const duration=length-cut;
  const damping=table[group]?.[2]??1;
  const [touch,mix]=chooseTake('touch-'+key,gestures[group]?.[kind]||touches[kind]);
  const shuffle=kind==='shuffle';
  const source = bus.context.createBufferSource();
  const gain = bus.context.createGain();
  const cancel = () => {
    const now = bus.context.currentTime;
    fadeGain(gain, 0, .006);
    try { source.stop(now + .025); } catch {}
  };
  source.buffer = buffer;
  const rate = (speed[group] ?? 1)*(shuffle ? .935 : .96)+Math.random()*.075;
  source.playbackRate.value = rate;
  const pan = (Math.random()-.5)*.24;
  // A mono take is spread across the two outputs with an equal-power pan.
  const level = (shuffle ? .93 : 1.01) * (.95+Math.random()*.1) / Math.sqrt(1 + active * .45);
  const start = bus.context.currentTime;
  shapeFoley(gain.gain, start, duration/rate, level, shuffle ? .026 : .016, .038);
  const soften=bus.context.createBiquadFilter();
  soften.type='lowpass';soften.Q.value=-2;
  soften.frequency.value=damping*((shuffle ? 4700 : 5100)+Math.random()*1100);
  source.connect(soften);soften.connect(gain);
  const position = connectPositioned(bus.context,gain,bus.output,pan);
  bus.signal.addEventListener('abort', cancel, {once: true});
  source.onended = () => {
    active--;
    bus.signal.removeEventListener('abort', cancel);
    source.disconnect();soften.disconnect();
    gain.disconnect();
    position?.disconnect();
  };
  source.start(start, offset+cut, duration);
  active++;
  lastPlay.set(key, time);
  const at=(contact-cut)/rate;
  if(shuffle){
    // Let the two halves interleave, then square the pack against the felt.
    playMaterial(group,touch,level*mix,at*(.24+Math.random()*.22),rate,-pan);
    playMaterial(group,'packet',level*.36,at+.013+Math.random()*.04,rate*.94,pan);
  }else{
    const land=touch==='packet'||touch==='corner'||touch==='oak'||touch==='ivory';
    const delay=land ? at-.017 : Math.max(0,at-.075);
    playMaterial(group,touch,level*mix,delay,rate,pan*.68);
  }
}

export function playCard(kind, group) {
  if(kind==='deal'||kind==='slide')touchCue(group,kind==='deal'?'place':'tick');
  if(kind==='preview'){
    const step=previews.get(group)??0;
    const cycle=isPoker(group)?pokerPreview:previewCycle;
    kind=cycle[step];
    previews.set(group,(step+1)%cycle.length);
    if(Object.hasOwn(pokerTakes,kind))return playPokerFoley(kind,group);
  }
  if (!Object.hasOwn(clips, kind)) return;
  const bus = getCardAudioOutput(group);
  if (!bus) return;
  if (buffer && bus.context.state === 'running') {
    emit(bus, kind, group);
    return;
  }
  const ticket = ++pending;
  const started = performance.now();
  Promise.all([load(bus.context), bus.ready]).then(() => {
    if (buffer && ticket === pending && performance.now() - started < 220) emit(bus, kind, group);
  });
}
