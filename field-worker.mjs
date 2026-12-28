import {renderField} from './field-voice.mjs';

// Transfer the buffers directly, keeping synthesis off the game's UI thread.
self.onmessage=({data})=>{
  const pcm=renderField(data.field,data.seed);
  self.postMessage(pcm,pcm.map(samples=>samples.buffer));
};
