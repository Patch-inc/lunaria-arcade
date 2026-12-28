import test from 'node:test';
import assert from 'node:assert/strict';

// Check scheduled events and mute behaviour without requiring an audio device.
test('A preview plays a deck, deal and slide in order with a cancellable soft landing',async t=>{
  const events=[];
  const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
  const node=props=>Object.assign({connect(){},disconnect(){}},props);
  class Audio {
    state='running';currentTime=1;
    destination=node();
    createGain(){return node({gain:param()});}
    createStereoPanner(){return node({pan:param()});}
    createBiquadFilter(){return node({frequency:param(),Q:param()});}
    createDynamicsCompressor(){
      return node({threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()});
    }
    createBuffer(numberOfChannels,length,sr){
      return {length,numberOfChannels,duration:length/sr,getChannelData:()=>new Float32Array(length)};
    }
    createBufferSource(){
      return node({
        playbackRate:param(),
        start(at,offset,duration){events.push({source:this,at,offset,duration});},
        stop(time){this.stopped=time;}
      });
    }
    async decodeAudioData(){return {duration:6.013};}
  }
  for(const [key,value] of Object.entries({
    document:{hidden:false,addEventListener(){}},
    AudioContext:Audio,
    fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(16)})
  })){
    const saved=globalThis[key];
    globalThis[key]=value;
    t.after(()=>{if(saved===undefined)delete globalThis[key];else globalThis[key]=saved;});
  }
  const {playCard,prepareCardAudio}=await import('../app/src/main/assets/www/card-audio.mjs');
  const {playLineAccent,stopGameSounds,setGameVolume}=await import('../app/src/main/assets/www/game-audio.mjs');
  await prepareCardAudio('poker');
  const play=()=>{
    playCard('preview','poker');
    const notes=events.splice(0);
    assert.ok(notes[0].offset+notes[0].duration<=6.013);
    return notes;
  };
  const shuffle=play();
  assert.equal(shuffle.length,3);
  assert.ok(shuffle[0].offset>=2.76);
  assert.ok(shuffle[1].at>shuffle[0].at);
  const end=shuffle[0].at+shuffle[0].duration/shuffle[0].source.playbackRate.value;
  assert.ok(shuffle[2].at>shuffle[1].at&&shuffle[2].at<end);
  assert.ok(Math.abs(shuffle[2].source.buffer.duration-.26)<1e-4);
  stopGameSounds('poker');
  for(const {source} of shuffle){
    assert.ok(source.stopped<shuffle[2].at);
    source.onended();
  }
  const deal=play(),slide=play();
  assert.ok(deal[0].offset<1.375);
  assert.ok(slide[0].offset>=1.375&&slide[0].offset<2.762);
  for(const {source} of [...deal,...slide])source.onended();
  setGameVolume('poker',0);
  playCard('shuffle','poker');
  assert.equal(events.length,0);
  for(const game of ['four','tris','megatris']){
    const group=game==='four'?'four':'tris';
    playLineAccent(game,0,.4,-.7);
    const [note]=events.splice(0);
    assert.equal(note.at,1.4);
    stopGameSounds(group);
    assert.ok(note.source.stopped<note.at);
    note.source.onended();
  }
});
