// One request/response contract for every game. Only the trusted Android origin
// receives the Nearby bridge. A failed request never switches networks.
const endpoint=()=>new URL('/cards-api',location.href).href;
export const hasNearby=()=>typeof globalThis.LunariaNearby?.postMessage==='function';

export async function hasLan(){
  if(globalThis.LunariaCards?.request)return true;
  if(!/^https?:$/.test(location.protocol))return false;
  try{
    const r=await fetch(endpoint(),{cache:'no-store',signal:globalThis.AbortSignal?.timeout?.(2200)});
    if(!r.ok)return false;
    const info=await r.json();
    return info.service==='lunaria-cards' && info.hosting!==false;
  }catch{return false}
}

async function wifi(data){
  if(globalThis.LunariaCards?.request)return JSON.parse(globalThis.LunariaCards.request(JSON.stringify(data)));
  const r=await fetch(endpoint(),{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),signal:globalThis.AbortSignal?.timeout?.(5000)});
  const reply=await r.json();
  if(!r.ok&&!reply.error)throw Error('offline');
  return reply;
}

// WebMessageListener replies arrive asynchronously, potentially after a timeout.
// Use separate IDs from the stable move requestId used for game deduplication.
const pending=new Map();
let serial=0;
function receive({data}){
  let packet;
  try{packet=JSON.parse(data)}catch{return}
  pending.get(packet?.id)?.(packet.reply);
}
function nearby(body){
  if(!hasNearby())throw Error('nearby-unavailable');
  const bridge=globalThis.LunariaNearby;
  bridge.onmessage=receive;
  const id=++serial;
  return new Promise((resolve,reject)=>{
    const starting=body.op==='create'||body.op==='join';
    const timer=setTimeout(()=>finish({error:'nearby-timeout'}),starting?165000:10000);
    function finish(reply){
      clearTimeout(timer);
      pending.delete(id);
      if(!reply || typeof reply!=='object')reject(Error('nearby-offline'));
      else resolve(reply);
    }
    pending.set(id,finish);
    try{bridge.postMessage(JSON.stringify({id,body}));}
    catch{finish({error:'nearby-unavailable'});}
  });
}

const transports=new Map([['wifi',wifi],['nearby',nearby]]);
// The group adapter is installed by the app only. A single physical room
// carries successive tables without exposing its credentials to the games.
export function setGroupTransport(send){transports.set('group',send)}
export async function roomRequest(data,transport='wifi'){
  const send=transports.get(transport);
  if(!send)throw Error('unsupported-transport');
  const reply=await send(data);
  if(reply.error)throw Error(reply.error);
  return reply;
}
