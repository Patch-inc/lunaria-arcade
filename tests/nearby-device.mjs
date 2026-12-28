// One worker = one packaged WebView. No shared JS globals, cards or browser storage.
import {parentPort,workerData as seat} from 'node:worker_threads';

function storage(){
  const data=new Map();
  return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
globalThis.localStorage=storage();
globalThis.sessionStorage=storage();
globalThis.LunariaNearby={
  postMessage:raw=>parentPort.postMessage({request:JSON.parse(raw)})
};
// The driver advances every poll explicitly, including while a peer is offline.
globalThis.setTimeout=()=>undefined;
globalThis.LunariaCards={request:()=>{throw Error('unexpected LAN request')}};
globalThis.fetch=()=>{throw Error('unexpected fetch')};

const {openCards}=await import('../app/src/main/assets/www/card-session.mjs');
let session,error='';
function reopen(){
  session?.dispose();
  session=openCards('poker',null,(_,reason)=>{error=reason});
}
reopen();
parentPort.on('message',async ({response,action,args})=>{
  if(response){
    globalThis.LunariaNearby.onmessage({data:JSON.stringify(response)});
    return;
  }
  error='';
  if(action==='startSession')await session.start(seat==='p0'?'host':'guest',seat,0,{transport:'nearby'});
  else if(action==='reopen')reopen();
  else if(action==='refresh')await session.refresh();
  else await session.command(action,...args);
  parentPort.postMessage({view:session.view(),error});
});
