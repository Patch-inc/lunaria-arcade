import {guestNonce,forgetGuest} from './guest-seat.mjs';
import {roomRequest} from './room-transport.mjs';

const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

// Retain the last settled table and the following stroke. A guest reopening the
// invitation can reconstruct the current shot, even if it missed an entire turn.
export class PoolRoom {
  constructor(callbacks) {
    Object.assign(this,callbacks); this.closed=false; this.open=false; this.revision=0;
    this.sent=0; this.ack=0; this.outbox=null; this.start=null; this.table=null; this.stroke=null;
  }
  request(body){return roomRequest(body,this.transport);}
  async offer() {
    this.role='host';
    const result=await this.request({op:'create',game:'pool'});
    Object.assign(this,result);
    if(this.closed){await this.release();throw Error('closed');}
    this.schedule(0);return result.invite;
  }
  async answer(room) {
    this.role='guest';this.room=room;
    const key='lunaria.pool.guest.'+room;
    const id=this.transport==='nearby'||this.transport==='group'?nonce():guestNonce(key);
    const result=await this.request({op:'join',...(this.transport==='nearby'?{game:'pool'}:{room}),requestId:id,name:'Luna'});
    Object.assign(this,result);
    if(this.closed){await this.release();throw Error('closed');}
    this.schedule(0);
  }
  send(message) {
    if(this.closed || !this.open)return false;
    if(this.role==='guest') {
      if(message.type!=='play' || this.outbox)return false;
      this.outbox={requestId:nonce(),command:message};return true;
    }
    if(message.type==='start') this.start=message;
    else if(message.type==='state'){
      // The physics engine mutates its balls on each tick. Keep an independent
      // snapshot for clients that join again while the next shot is in motion.
      this.table=JSON.parse(JSON.stringify(message));this.tableRev=this.revision+1;this.stroke=null;
    }
    else if(message.type==='stroke')this.stroke=message;
    else return false;
    this.revision++;return true;
  }
  schedule(ms){if(!this.closed)this.timer=setTimeout(()=>this.tick(),ms);}
  async hostTick() {
    const credentials={room:this.room,hostToken:this.hostToken};
    const poll=await this.request({op:'poll',...credentials,ack:this.ack});if(this.closed)return;
    // The lobby can retain a departed seat until the next unlock.
    const player=poll.guests.find(p=>!p.left)||poll.guests[0];
    if(!player)return;
    this.onConnection?.(player.online===false);
    if(player.left)throw Error('room-closed');
    if(!this.open){this.open=true;this.onOpen();}
    for(const e of poll.events){
      if(e.seq>this.ack && e.id===player.id && e.command?.type==='play')this.onData(e.command);
      this.ack=Math.max(this.ack,e.seq);
    }
    if(this.sent===this.revision)return;
    const rev=this.revision;
    const view={rev,start:this.start,table:this.table,tableRev:this.tableRev||0,stroke:this.stroke};
    await this.request({op:'publish',...credentials,locked:true,views:{[player.id]:view}});
    this.sent=rev;
  }
  async guestTick() {
    const credentials={room:this.room,id:this.id,token:this.token};
    if(this.outbox){await this.request({op:'move',...credentials,...this.outbox});this.outbox=null;}
    const {view}=await this.request({op:'sync',...credentials});
    if(this.closed || !view?.start || view.rev<=this.revision)return;
    if(!this.open){this.open=true;this.onOpen();this.onData(view.start);}
    // Applying a state while the guest is running that same shot would rewind
    // the table. The settled shot counter identifies new authoritative states.
    if(view.table && view.tableRev!==this.tableRev){this.onData(view.table);this.tableRev=view.tableRev;}
    if(view.stroke && view.stroke.seq!==this.stroke?.seq){this.onData(view.stroke);this.stroke=view.stroke;}
    this.revision=view.rev;
  }
  async tick() {
    if(this.closed)return;
    try {
      if(this.role==='host')await this.hostTick();else await this.guestTick();
      if(this.role==='guest' && this.failures)this.onConnection?.(false);
      this.failures=0;
    } catch(e) {
      if(this.closed)return;
      if(['room-closed','wrong-seat','already-started'].includes(e.message)){
        this.close();this.onClose(e.message);return;
      }
      this.failures=(this.failures||0)+1;
      if(this.failures===2)this.onConnection?.(true);
    }
    this.schedule(this.failures?Math.min(3000,350*this.failures):220);
  }
  async release() {
    if(this.role==='host'&&this.hostToken)await this.request({op:'close',room:this.room,hostToken:this.hostToken});
    if(this.role==='guest'&&this.token){
      if(this.transport!=='nearby'&&this.transport!=='group')forgetGuest('lunaria.pool.guest.'+this.room);
      await this.request({op:'leave',room:this.room,id:this.id,token:this.token});
    }
  }
  close(){if(this.closed)return;this.closed=true;clearTimeout(this.timer);this.release().catch(()=>{});}
}
