// The waveform holds short recorded takes, separated by silence. Each entry in
// foley-cues specifies its offset and length in seconds at the original sample rate.
import {musicFor,openMusic} from './table-music.mjs';
import {takes} from './foley-cues.mjs';
import {atmosphereFor,mixerGroup,openField} from './table-atmosphere.mjs';
import {sampleRate, variations, renderMaterial} from './sound-materials.mjs';

const waveURL = new URL('./audio/tabletop.wav', import.meta.url);
const defaults = {mahjong:.58,uno:.56,cah:.53,pool: .72, prisma: .56, sudoku: .62, patience: .78, battleship: .53, chess: .54, backgammon: .52, napoletane: .57, burraco: .56, giri: .55, ramino:.54, scala40:.54, machiavelli:.54, canasta:.56, italianpoker:.56, four:.5, tris:.5, word:.54, poker:.72, blackjack:.72};
const levels = {...defaults};
const groups = Object.keys(defaults);
const clamp = x => Math.max(0, Math.min(1,x));
let enabled = true, ambience=true, tactile=true, music=.35;
try {
  enabled = localStorage.getItem('lunaria.audio.enabled') !== 'off';
  const persisted=localStorage.getItem('lunaria.audio.music');
  if(persisted?.trim()&&Number.isFinite(Number(persisted)))music=clamp(Number(persisted));
  ambience=localStorage.getItem('lunaria.audio.ambience')!=='off';
  tactile=localStorage.getItem('lunaria.haptics')!=='off';
  for (const group of groups) {
    const v = localStorage.getItem('lunaria.audio.'+group);
    if (v !== null && v.trim() && Number.isFinite(Number(v))) levels[group] = clamp(Number(v));
  }
} catch {}
export const audioEnabled = () => enabled;
export const gameVolume = group => levels[group] ?? 0;

let ctx, master, buffer, payload, decoding, resuming, faded=false, nextFetch=0;
const buses={}, lastAt=new Map(), bags=new Map(), voices=new Set();
const generation=Object.fromEntries(groups.map(group=>[group,0]));

let screen='',stopField=null,lastTouch=-Infinity,pulseAt=-Infinity,pendingPulse;
export const ambienceEnabled=()=>ambience;
export const hapticsEnabled=()=>tactile;
export const hapticsAvailable=()=>typeof globalThis.LunariaHaptics?.postMessage==='function';

let soundtrack=null,sample=null;
export const musicLevel=()=>music;
function stopMusic(fade){
  soundtrack?.close(fade);soundtrack=null;
  sample?.close(fade);sample=null;
}
function syncMusic(){
  if(!enabled||!music||document.hidden||ctx?.state!=='running'){
    stopMusic(.06);return;
  }
  if(soundtrack||sample)return;
  const group=mixerGroup(screen);
  if(levels[group]&&musicFor(screen).length)
    soundtrack=openMusic(ctx,buses[group],screen,music);
}
export function setMusicLevel(value){
  if(!Number.isFinite(value))return;
  music=clamp(value);
  try{localStorage.setItem('lunaria.audio.music',String(music));}catch{}
  if(!music){stopMusic(.09);return;}
  soundtrack?.setLevel(music);sample?.setLevel(music);
  syncMusic();
}
let auditionIndex=0;
export function previewMusic(onEnd=()=>{}){
  if(!enabled||!music||document.hidden||screen!=='home'){onEnd();return ()=>{};}
  sample?.close(.08);
  unlockAudio();
  if(!ctx||!master){onEnd();return ()=>{};}
  const options=[['poker'],['battleship'],['sudoku'],['scopa'],['chess'],['prisma'],['uno'],['italianpoker'],['battleship',1],['mahjong']];
  const [game,track=0]=options[auditionIndex++%options.length];
  const audition=ctx.createGain();
  audition.gain.value=defaults[mixerGroup(game)];
  audition.connect(master);
  const player=openMusic(ctx,audition,game,music,()=>{
    if(sample===player)sample=null;
    // Keep the output connected during a manual fade.
    setTimeout(()=>audition.disconnect(),330);
    onEnd();
  },track);
  sample=player;
  return ()=>player.close(.12);
}
function silenceField(fade){
  stopField?.(fade);
  stopField=null;
}
function syncField(){
  syncMusic();
  const group=mixerGroup(screen),field=atmosphereFor(screen);
  if(!enabled||!ambience||document.hidden||!field||!levels[group]||ctx?.state!=='running'){
    silenceField();return;
  }
  if(!stopField)stopField=openField(ctx,buses[group],field);
}
export function setAudioScene(game){
  if(screen===game)return;
  silenceField();stopMusic();clearTouch();
  screen=game;
  syncField();
}
export function setAmbienceEnabled(value){
  ambience=Boolean(value);
  try{localStorage.setItem('lunaria.audio.ambience',ambience?'on':'off');}catch{}
  syncField();
}

function clearTouch(){
  lastTouch=-Infinity;clearTimeout(pendingPulse);
}
function sendPulse(kind){
  if(!tactile||document.hidden||!hapticsAvailable()||performance.now()-pulseAt<74)return;
  try{globalThis.LunariaHaptics.postMessage(kind);pulseAt=performance.now();}catch{}
}
export function setHapticsEnabled(value){
  tactile=Boolean(value);clearTouch();
  try{localStorage.setItem('lunaria.haptics',tactile?'on':'off');}catch{}
  if(tactile)sendPulse('tick');
}
// A move needs a recent local gesture. Bot moves, the timer, the sound
// mixer and subsequent collisions in a break shouldn't buzz the phone.
function trackTouch(event){
  if(!event?.isTrusted||!tactile||!hapticsAvailable())return;
  if(event.type==='click'&&event.detail>0)return; // pointerup handled this tap
  const target=event.target;
  const local=target?.closest?.('#main')&&!target.closest('.arc-entry');
  if(!local&&!(event.type==='keydown'&&target===document.body)||document.querySelector('dialog[open]')){
    lastTouch=-Infinity;return;
  }
  lastTouch=performance.now();
}
export function touchCue(group,kind,delay=0){
  if(!kind||!tactile||document.hidden||group!==mixerGroup(screen)||performance.now()-lastTouch>285)return;
  clearTouch();
  if(delay>0)pendingPulse=setTimeout(()=>sendPulse(kind),delay*1000);
  else sendPulse(kind);
}
function loadWave() {
  if (!payload && performance.now() >= nextFetch) {
    payload=fetch(waveURL).then(response=>{
      if(!response.ok) throw Error('Audio unavailable');
      return response.arrayBuffer();
    }).catch(()=>{payload=null;nextFetch=performance.now()+1200;return null;});
  }
  return payload;
}
if(enabled)loadWave();

function decode() {
  if(buffer || decoding || !ctx)return decoding;
  const file=loadWave();
  if(!file)return;
  decoding=file.then(bytes=>bytes && ctx.decodeAudioData(bytes)).then(decoded=>{
    if(decoded)buffer=decoded;
    payload=null;
  }).catch(()=>{payload=null;nextFetch=performance.now()+1200;}).finally(()=>{decoding=null;});
  return decoding;
}
export function fadeGain(node,target,seconds=.012) {
  const now=ctx.currentTime, current=node.gain.value;
  if(node.gain.cancelAndHoldAtTime)node.gain.cancelAndHoldAtTime(now);
  else node.gain.cancelScheduledValues(now);
  // Some WebViews pause processing on an idle bus. End the automation at
  // a fixed time so the next note cannot start at the old volume.
  node.gain.setValueAtTime(current,now);
  node.gain.linearRampToValueAtTime(target,now+seconds*2);
}
export function shapeFoley(gain, start, duration, level, attack, release) {
  gain.value=0; // A cancelled, delayed cue must remain silent before its start.
  gain.setValueAtTime(0, start);
  gain.linearRampToValueAtTime(level, start + attack);
  gain.setValueAtTime(level, start + duration - release);
  gain.linearRampToValueAtTime(0, start + duration);
}
export function unlockAudio(event) {
  trackTouch(event);
  if(!enabled || document.hidden)return;
  try {
    if(!ctx){
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Audio)return;
      ctx=new Audio({latencyHint:'interactive'});
      master=ctx.createGain();master.gain.value=.85;
      ctx.addEventListener?.('statechange',syncField);
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-9;limiter.knee.value=5;limiter.ratio.value=3;
      limiter.attack.value=.003;limiter.release.value=.1;
      master.connect(limiter);limiter.connect(ctx.destination);
      for(const group of groups){
        const bus=ctx.createGain();bus.gain.value=levels[group];bus.connect(master);buses[group]=bus;
      }
    }
    if(faded){fadeGain(master,.85);faded=false;}
    if(ctx.state!=='running' && !resuming){
      resuming=ctx.resume().catch(()=>{}).finally(()=>{resuming=null;});
    }
    decode();
    syncField();
  } catch { /* Games remain playable without an audio device. */ }
}

// Card foley shares the master gain, the dynamics processor and the user's audio gesture.
const cardSessions = new Map();
export function getCardAudioOutput(group) {
  if (!enabled || document.hidden || (group && !levels[group])) return null;
  unlockAudio();
  if (!ctx || !master) return null;
  if (!cardSessions.has(group)) cardSessions.set(group,new AbortController());
  return {context: ctx, output: group ? buses[group] : master, ready: resuming, signal: cardSessions.get(group).signal};
}

export function stopGameSounds(group) {
  cardSessions.get(group)?.abort();
  cardSessions.delete(group);
  generation[group]++;
  if(!ctx)return;
  for(const v of voices)if(v.group===group){
    fadeGain(v.gain,0,.006);
    try{v.source.stop(ctx.currentTime+.032);}catch{}
  }
}
function quiet(){
  silenceField(.015);stopMusic(.015);
  cardSessions.get(undefined)?.abort();
  cardSessions.delete(undefined);
  if(ctx){fadeGain(master,0,.006);faded=true;}
  for(const group of groups)stopGameSounds(group);
  lastAt.clear();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTouch();quiet();}
  else if(ctx&&enabled)unlockAudio();
});
export function setAudioEnabled(value){
  enabled=Boolean(value);
  try{localStorage.setItem('lunaria.audio.enabled',enabled?'on':'off');}catch{}
  if(enabled)unlockAudio();else quiet();
}
export function setGameVolume(group,value){
  if(!groups.includes(group)||!Number.isFinite(value))return;
  levels[group]=clamp(value);
  try{localStorage.setItem('lunaria.audio.'+group,String(levels[group]));}catch{}
  if(ctx)fadeGain(buses[group],levels[group]);
  if(levels[group]===0)stopGameSounds(group);
  if(group===mixerGroup(screen)){
    if(!levels[group])stopMusic(.03);
    syncField();
  }
}

export function chooseTake(kind,clips){
  if(!clips?.length)return null;
  if(clips.length===1)return clips[0];
  let bag=bags.get(kind);
  if(!bag){bag={queue:[],last:null};bags.set(kind,bag);}
  if(!bag.queue.length){
    bag.queue=clips.slice();
    for(let i=bag.queue.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [bag.queue[i],bag.queue[j]]=[bag.queue[j],bag.queue[i]];
    }
    const last=bag.queue.length-1;
    if(bag.queue[last]===bag.last)[bag.queue[0],bag.queue[last]]=[bag.queue[last],bag.queue[0]];
  }
  return bag.last=bag.queue.pop();
}
const attacks = {pool:.0045, prisma:.011, chess:.011, backgammon:.013};
// Attack and release in seconds. Long naval tails decay independently of
// the short pencil strokes, even when previewing sounds from preferences.
const envelopes = {
  write:[.024,.043], erase:[.029,.049],
  wake:[.034,.058], splash:[.035,.117], impact:[.052,.150], sink:[.061,.210]
};
// Small differences in contact, pitch and position, not a ping-pong stereo effect.
const scatter = width => (Math.random()*2-1)*width;
export function connectPositioned(context, gain, output, pan) {
  if(typeof context.createStereoPanner!=='function' || pan===0) {
    gain.connect(output);
    return null;
  }
  const panner=context.createStereoPanner();
  panner.pan.value=pan;
  gain.connect(panner);panner.connect(output);
  return panner;
}
function route(group,source,gain,pan,cutoff) {
  const filter=cutoff && ctx.createBiquadFilter();
  if(filter){
    filter.type='lowpass';filter.frequency.value=cutoff;filter.Q.value=-3;
    source.connect(filter);filter.connect(gain);
  }else source.connect(gain);
  const position=connectPositioned(ctx,gain,buses[group],pan);
  const voice={source,gain,group};
  voices.add(voice);
  source.onended=()=>{
    voices.delete(voice);source.disconnect();filter?.disconnect();gain.disconnect();position?.disconnect();
  };
}

const materials=new Map();
const maxMaterialBytes=4*1024*1024;
let materialBytes=0;
const bytes=clip=>clip.length*clip.numberOfChannels*Float32Array.BYTES_PER_ELEMENT;
export function playMaterial(group,kind,amount,delay=0,rate=1,pan=0){
  if(kind==='chips')touchCue(group,'place');
  if(!enabled || document.hidden || !levels[group] || !ctx || ctx.state!=='running' || voices.size>=20)return;
  const variant=chooseTake('texture-'+kind,variations);
  const id=kind+'-'+variant;
  let clip=materials.get(id);
  if(clip){
    materials.delete(id);
  }else{
    const [left,right]=renderMaterial(kind,variant);
    clip=ctx.createBuffer(2,left.length,sampleRate);
    clip.getChannelData(0).set(left);clip.getChannelData(1).set(right);
    // Keep an LRU cache for low-memory phones. Playing sources keep their
    // own references even if the cached clip is retired between games.
    materialBytes+=bytes(clip);
    while(materialBytes>maxMaterialBytes && materials.size){
      const oldest=materials.keys().next().value;
      materialBytes-=bytes(materials.get(oldest));
      materials.delete(oldest);
    }
  }
  materials.set(id,clip);
  const source=ctx.createBufferSource(), gain=ctx.createGain();
  source.buffer=clip;
  source.playbackRate.value=rate;
  gain.gain.value=amount*(1+scatter(.055));
  route(group,source,gain,pan);
  source.start(ctx.currentTime+delay);
}

// Follow the same landing time and pan as the visible token and its musical note.
export function playLineAccent(game,player,delay=0,pan=0){
  const four=game==='four',mega=game==='megatris';
  const rate=(player===1 ? 1.07 : .96)*(1+scatter(.035));
  playMaterial(four?'four':'tris',four?'disc':mega?'porcelain':'stroke',
    four ? .26 : mega ? .21 : .27,delay,rate,pan*.31);
}

// Recorded takes stay in front. Sustain the body of the object very quietly
// after the transient, and give pieces made of different materials their own timbre.
// Each accent is [texture, amount relative to recording, pitch, onset].
// The recording and the accent are drawn independently for each action.
const accents={
  pool:{
    cue:[['cushion',.25,1.1],['felt',.24,1.22],['wood',.22,1.1],['oak',.28,1.08]],
    ball:[['bead',.13,1.31],['porcelain',.17,1.32],['checker',.14,1.16]],
    rail:[['cushion',.36,.91],['felt',.32,.81],['wood',.26,.92],['baize',.38,1.12]],
    pocket:[['cushion',.29,.82,.065],['drop',.30,.86,.084],['felt',.31,.84,.098]],
    break:[['cushion',.19,1],['drop',.23,1.10],['bead',.20,1.2,.045]]
  },
  prisma:{
    place:[['tile',.57,1],['porcelain',.55,1.1],['bead',.62,1.04]],
    clear:[['bloom',.34,1],['bloom',.35,.89],['bloom',.33,1.125]]
  },
  chess:{
    place:[['wood',.66,.94],['drop',.59,.98],['cushion',.63,1.16],['oak',.66,.98]],
    rail:[['wood',.75,.84],['felt',.61,1.1],['drop',.58,.91]]
  },
  backgammon:{
    place:[['checker',.57,1],['porcelain',.54,1.21],['disc',.57,1.07],['ivory',.65,1.05]],
    roll:[['dice',.24,1],['dice',.28,.93,.03],['dice',.25,1.12,.08]]
  },
  sudoku:{
    write:[['paper',.22,1],['graphite',.29,1.04],['stroke',.25,.95]],
    erase:[['rub',.32,1],['felt',.31,.73],['rub',.29,1.07,.027]]
  },
  battleship:{
    wake:[['spray',.16,1.12],['ripple',.22,1.23],['foam',.2,1.19]],
    splash:[['spray',.34,1],['ripple',.39,1],['foam',.41,.95]],
    impact:[['swell',.37,1],['foam',.39,.82,.067],['swell',.42,1.16]],
    sink:[['swell',.41,.84],['swell',.39,.79,.06],['swell',.43,.93,.04]]
  }
};
// Hard and soft contact points on a board. Each contour shifts the balance
// between the recorded attack and the piece resonance. With only two original
// takes, repeating one bright, one dull would otherwise be very noticeable.
const contactPoints = [
  {cutoff:3700,attack:.74,resonance:.86},
  {cutoff:2300,attack:.51,resonance:1.18},
  {cutoff:1300,attack:.29,resonance:1.46}
];
const clearContact={cutoff:3300,attack:.68,resonance:1.13};
function emit(group,kind,gain,delay=0) {
  if(voices.size>=24)return;
  const clip=chooseTake(group+'-'+kind,takes[kind]);if(!clip)return;
  const [offset,duration]=clip;
  const source=ctx.createBufferSource(),level=ctx.createGain();
  source.buffer=buffer;
  const pan=scatter(group==='pool' ? .17 : .09);
  const pitch=kind==='place' ? {chess:.9,backgammon:1.04,prisma:.99}[group] : 1;
  const rate=kind==='sink'?1:pitch*(1+scatter(group==='battleship' ? .028 : .041));
  source.playbackRate.value=rate;
  const [attack,release]=envelopes[kind] ?? [attacks[group],.021];
  const start=ctx.currentTime+delay;
  const contact=kind==='place' ? chooseTake('contact-'+group,contactPoints) :
    kind==='clear' ? clearContact : null;
  shapeFoley(level.gain,start,duration/rate,gain*(contact?.attack??1)*(1+scatter(.045)),attack,release);
  route(group,source,level,pan,contact?.cutoff);
  source.start(start,offset,duration);
  // Avoid adding texture to every collision in a dense pool break.
  if(kind==='ball'&&(gain<.19||!admit('ball-texture',.096)))return;
  const accent=chooseTake('accent-'+group+'-'+kind,accents[group]?.[kind]);
  if(accent) {
    const [name,mix,tuning,lag=0]=accent;
    playMaterial(group,name,gain*mix*(contact?.resonance??1),delay+lag,tuning*(name==='bloom'?1:1+scatter(.026)),pan);
  }
  if(kind==='sink')playMaterial(group,'ripple',gain*.32,delay+.53+scatter(.08),.86,-pan);
  if(kind==='roll')playMaterial(group,'drop',gain*.26,delay+.39+scatter(.043),1.12,-pan);
}
function whenReady(group,play,maxAge=140){
  if(!enabled||document.hidden||!levels[group]||!ctx)return;
  if(buffer&&ctx.state==='running'){play();return;}
  const id=++generation[group],time=performance.now(),pending=decode();
  Promise.all([pending,resuming]).then(()=>{
    if(id===generation[group]&&enabled&&!document.hidden&&levels[group]>0&&buffer&&ctx.state==='running'&&performance.now()-time<maxAge)play();
  });
}
function admit(kind,minGap){
  const now=ctx.currentTime;
  if(now-(lastAt.get(kind)??-Infinity)<minGap)return false;
  lastAt.set(kind,now);return true;
}

const poolKinds={break:'break',hit:'ball',ball:'ball',pot:'pocket',pocket:'pocket',rail:'rail',cue:'cue'};
export function playPoolSound(event,strength=.5) {
  const kind=poolKinds[event];
  if(!kind||!Number.isFinite(strength))return;
  const hit=clamp(strength);
  if(hit<.009&&kind!=='pocket')return;
  if(kind==='cue')touchCue('pool',hit>.48?'place':'tick');
  whenReady('pool',()=>{
    if(!admit(kind,kind === 'ball' ? .024 : .04))return;
    const impact=.025+.975*Math.pow(hit,.78);
    const gain=kind === 'pocket' ? .50+.19*hit : impact*({ball:.9,rail:.7,cue:.8,break:.94}[kind]);
    emit('pool',kind,gain);
  });
}
export function playPrismaSound(kind,lines=0,combo=1) {
  if(kind!=='place'&&kind!=='clear')return;
  touchCue('prisma',kind==='clear'?'confirm':'place');
  whenReady('prisma',()=>{
    if(!admit(kind,kind === 'place' ? .045 : .09))return;
    emit('prisma',kind,kind === 'place' ? .60 : (lines>1||combo>1 ? .77 : .68));
    if(kind==='clear' && (lines>1||combo>1)){
      playMaterial('prisma','bead',.15,.105,1.18,-.07);
      playMaterial('prisma','bead',.12,.169,1.48,.08);
    }
  });
}
export function playStationery(kind) {
  if(kind!=='write' && kind!=='erase')return;
  touchCue('sudoku',kind==='write'?'key':'tick');
  whenReady('sudoku',()=>{
    stopGameSounds('sudoku');
    emit('sudoku',kind,kind==='write' ? .78 : .72);
  },230);
}
const seaCues = {
  place:['wake',.50], miss:['splash',.62], hit:['impact',.55], sunk:['sink',.62]
};
const seaPreview = ['miss','hit','sunk'];
let nextSeaPreview=0;
function boardCue(group,kind) {
  if(group==='battleship'){
    const cue=seaCues[kind];
    if(cue)emit(group,...cue);
  }else if(group==='chess'){
    if(kind==='capture')emit(group,'rail',.18);
    emit(group,'place',.43,kind==='capture' ? .085 : 0);
  }else if(group==='backgammon' && kind==='roll'){
    emit(group,'roll',.61,.06);
  }else emit(group,'place',.39);
}
export function playBoardSound(group,kind){
  if(!['backgammon','battleship','chess'].includes(group))return;
  const key=group==='battleship'?group+'-'+kind:group;
  touchCue(group,({place:'tick',miss:'tick',step:'place',hit:'place',capture:'confirm',sunk:'confirm',roll:'place'})[kind]);
  whenReady(group,()=>{if(admit('board-'+key,.08))boardCue(group,kind);});
}
// Immediate keyboard and referee feedback needs no network or decoded files.
// If the audio device is still waking, only the most recent action is relevant.
function onGesture(group,callback){
  if(!enabled || document.hidden || !levels[group])return;
  unlockAudio();if(!ctx)return;
  const ticket=++generation[group];
  if(ctx.state==='running'){callback();return;}
  const at=performance.now();
  resuming?.then(()=>{
    if(ctx.state==='running' && ticket===generation[group] && performance.now()-at<190)callback();
  });
}
function phrase(group,notes,volume,interval,pitch=1){
  // A melody keeps its rhythm and contour while the mallet colour changes.
  const instrument=chooseTake('phrase-'+group,['chime','reed','mix']);
  notes.forEach((hz,i)=>{
    const pan=(i-(notes.length-1)/2)*.07;
    const reed=instrument==='reed'||(instrument==='mix'&&i%2===0);
    playMaterial(group,reed?'reed':'chime',volume,i*interval,hz/523.25*pitch,pan);
  });
}
export function playWord(kind){
  touchCue('word',({key:'key',erase:'tick',guess:'place',invalid:'reject',win:'confirm'})[kind]);
  onGesture('word',()=>{
    const typing=kind==='key'||kind==='erase';
    if(!admit('word-'+kind,typing ? .038 : .17))return;
    if(kind==='key'){
      const pan=scatter(.08);
      playMaterial('word','key',.26,0,1+scatter(.06),pan);
      playMaterial('word',chooseTake('word-key-voice',['felt','wood','corner']),.11,.009,1.26,pan);
    }else if(kind==='erase')playMaterial('word',chooseTake('word-erase-voice',['paper','felt','stroke']),.27,0,1.41);
    else if(kind==='invalid')playMaterial('word','wood',.32,0,.92);
    else if(kind==='guess')phrase('word',[493.88,659.25],.35,.067);
    else if(kind==='win')phrase('word',[493.88,587.33,739.99,987.77],.45,.092);
  });
}
export function playGiri(kind){
  const notes={start:[392,523],guess:[587,784],bonus:[587,784,988],pass:[392,330],
    fault:[294,220],tick:[660],end:[523,392,330],win:[523,659,784,1047]}[kind];
  if(!notes)return;
  touchCue('giri',({pass:'tick',guess:'place',bonus:'confirm',fault:'reject'})[kind]);
  onGesture('giri',()=>{
    if(!admit('giri-'+kind,.055))return;
    if(['pass','guess','bonus','fault'].includes(kind)){
      playMaterial('giri',chooseTake('giri-card',['vellum','linen','paper']),.16,0,1+scatter(.06),scatter(.07));
    }
    if(kind==='tick')playMaterial('giri',chooseTake('giri-pulse',['key','bead','corner']),.26,0,1.22);
    else phrase('giri',notes,kind==='fault' ? .39 : .49,kind==='guess' ? .065 : .105,1+scatter(.009));
  });
}
export function playMahjong(kind){
  const pair=kind==='place'||kind==='win';
  if(kind!=='other')touchCue('mahjong',kind==='reject'?'reject':pair?'confirm':'tick');
  onGesture('mahjong',()=>{
    if(!admit('mahjong-'+kind,.055))return;
    if(kind==='shuffle'){
      for(let i=0;i<7;i++)playMaterial('mahjong',i%2?'porcelain':'ivory',.19+Math.random()*.1,i*.061,.9+Math.random()*.17,scatter(.25));
    }else if(kind==='reject')playMaterial('mahjong','felt',.28,0,.92);
    else{
      playMaterial('mahjong',pair?'porcelain':kind==='pick'?'ivory':'checker',kind==='other' ? .21 : .44,0,1+scatter(.068),scatter(.09));
      if(pair)playMaterial('mahjong','ivory',.34,.073,1.14+scatter(.038),.08);
      if(kind==='win')phrase('mahjong',[392,493.88,587.33,783.99],.38,.096);
    }
  });
}
export function audition(group){
  if(group==='mahjong'){playMahjong('place');return;}
  if(group==='giri'){playGiri('guess');return;}
  if(group==='word'){playWord('guess');return;}
  if(!['pool','prisma','sudoku','battleship','backgammon','chess'].includes(group))return;
  unlockAudio();
  whenReady(group,()=>{
    if(!admit('preview-'+group,.65))return;
    if(group==='chess')boardCue(group,'capture');
    else if(group==='backgammon')boardCue(group,'roll');
    else if(group==='battleship'){
      stopGameSounds(group);
      boardCue(group,seaPreview[nextSeaPreview]);
      nextSeaPreview=(nextSeaPreview+1)%seaPreview.length;
    }
    else if(group==='pool'){emit(group,'cue',.54);emit(group,'ball',.63,.19);}
    else if(group==='prisma'){emit(group,'place',.60);emit(group,'clear',.68,.33);}
    else {emit(group,'write',.78);emit(group,'erase',.72,.40);}
  },3500);
}
