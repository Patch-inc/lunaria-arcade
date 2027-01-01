import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('Poker takes fit the recording and are varied. Leaving the room cancels the delayed sweep',async t=>{
  const events=[];
  const point=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
  const node=props=>Object.assign({connect(){},disconnect(){}},props);
  class Audio{
    state='running';currentTime=1;destination=node();
    createGain(){return node({gain:point()});}
    createBiquadFilter(){return node({frequency:point(),Q:point()});}
    createDynamicsCompressor(){return node({threshold:point(),knee:point(),ratio:point(),attack:point(),release:point()});}
    createBuffer(numberOfChannels,length,sr){
      return {length,numberOfChannels,duration:length/sr,getChannelData:()=>new Float32Array(length)};
    }
    createBufferSource(){return node({
      playbackRate:point(),
      start(at,offset,duration){events.push({source:this,at,offset,duration});},
      stop(at){this.stopAt=at;}
    });}
    async decodeAudioData(bytes){
      return {duration:bytes.readUInt32LE(bytes.indexOf('data')+4)/bytes.readUInt32LE(28)};
    }
  }
  for(const [name,value] of Object.entries({
    document:{hidden:false,addEventListener(){}}, AudioContext:Audio,
    fetch:async url=>({ok:true,arrayBuffer:async()=>readFileSync(url)})
  })){
    const original=globalThis[name];globalThis[name]=value;
    t.after(()=>{if(original===undefined)delete globalThis[name];else globalThis[name]=original;});
  }
  const {prepareCardAudio,playPokerFoley}=await import('../app/src/main/assets/www/card-audio.mjs');
  const {setGameVolume,stopGameSounds}=await import('../app/src/main/assets/www/game-audio.mjs');
  for(const game of ['poker','italianpoker']){
    await prepareCardAudio(game);
    await new Promise(resolve=>setImmediate(resolve));
    for(const [gesture,count] of [['check',6],['fold',3],['collect',3]]){
      const ids=[];
      for(let i=0;i<2*count;i++){
        playPokerFoley(gesture,game);
        const [recording,...layers]=events.splice(0);
        const {offset,duration,source}=recording;
        assert.ok(duration>.3&&offset>=0&&offset+duration<=source.buffer.duration);
        assert.equal(layers.length,gesture==='check'?0:1);
        assert.notEqual(ids.at(-1),offset);
        ids.push(offset);
        source.onended();
        for(const v of layers)v.source.onended();
      }
      assert.equal(new Set(ids.slice(0,count)).size,count);
    }
  }
  for(const game of ['poker','italianpoker']){
    playPokerFoley('collect',game,.48);
    stopGameSounds(game);
    for(const e of events.splice(0)){
      assert.ok(e.at>1.3&&e.source.stopAt<e.at);
      e.source.onended();
    }
    setGameVolume(game,0);
    playPokerFoley('check',game);
    assert.equal(events.length,0);
  }
});
