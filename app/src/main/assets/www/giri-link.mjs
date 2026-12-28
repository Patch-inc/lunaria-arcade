import {roomRequest} from './room-transport.mjs';
import {savedGuestNonce,forgetGuest} from './guest-seat.mjs';

export const randomKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');

// Only the current card reaches the referee. Scores and deadlines are owned
// by the first phone. A delayed or retried whistle cannot mark a later card.
export class RefereeLink {
  constructor(callbacks){
    this.cb=callbacks;this.ack=0;this.closed=false;this.failures=0;
    this.status='';this.sent='';this.pending=null;
  }
  request(body){return roomRequest(body,this.transport);}
  async open(room,transport='wifi'){
    this.transport=transport;
    this.guest=!!room;
    if(this.guest){
      this.key='lunaria.card.join.'+room;
      const requestId=transport==='nearby'||transport==='group'?randomKey():await savedGuestNonce(this.key);
      if(this.closed)return;
      const r=await this.request({op:'join',...(transport==='nearby'?{game:'giri'}:{room}),requestId,name:'Ref'});
      this.auth={room:r.room||room,id:r.id,token:r.token};
    }else{
      const data=await this.request({op:'create',game:'giri'});
      this.auth={room:data.room,hostToken:data.hostToken};this.invite=data.invite;this.roomCode=data.roomCode;
    }
    if(this.closed){this.release();return;}
    this.tick();
  }
  whistle(card){
    if(!this.guest||this.closed||this.pending||!card)return false;
    this.pending={requestId:randomKey(),command:{type:'fault',card}};
    clearTimeout(this.timer);
    if(!this.busy)this.tick();
    return true;
  }
  state(name){
    if(this.status!==name&&!this.closed){this.status=name;this.cb.status(name);}
  }
  async hostTick(){
    const r=await this.request({op:'poll',...this.auth,ack:this.ack});
    if(this.closed)return;
    const player=r.guests.find(p=>!p.left)||r.guests[0];
    if(!player){this.state('waiting');return;}
    if(player.left)throw Error('room-closed');
    this.state(player.online?'online':'wifiRetry');
    for(const ev of r.events){
      if(ev.seq>this.ack && ev.id===player.id && ev.command?.type==='fault')this.cb.fault(ev.command.card);
      this.ack=Math.max(this.ack,ev.seq);
    }
    const view={...this.cb.snapshot(),ack:this.ack},key=JSON.stringify(view);
    if(key===this.sent)return;
    await this.request({op:'publish',...this.auth,locked:true,views:{[player.id]:view}});
    this.sent=key;
  }
  async guestTick(){
    if(this.pending&&!this.pending.seq){
      const result=await this.request({op:'move',...this.auth,...this.pending});
      this.pending.seq=result.seq;
    }
    const {view}=await this.request({op:'sync',...this.auth});
    if(this.closed)return;
    if(!view){this.state('waiting');return;}
    if(this.pending && this.pending.seq<=view.ack)this.pending=null;
    this.state('online');
    const key=JSON.stringify(view);
    if(key!==this.sent){this.sent=key;this.cb.view(view);}
  }
  refresh(){
    if(!this.auth||this.closed||this.busy)return;
    clearTimeout(this.timer);
    this.tick();
  }
  async tick(){
    if(this.closed||this.busy)return;
    this.busy=true;
    try{
      if(this.guest)await this.guestTick();else await this.hostTick();
      this.failures=0;
    }catch(err){
      if(!this.closed && ['room-closed','wrong-seat','already-started'].includes(err.message)){
        this.state('wifiExpired');this.close();
      }else if(++this.failures>=2)this.state('wifiRetry');
    }finally{
      this.busy=false;
      if(!this.closed)this.timer=setTimeout(()=>this.tick(),this.failures?900:this.status==='waiting'?480:185);
    }
  }
  release(){
    if(!this.auth)return;
    if(this.guest&&this.transport!=='nearby'&&this.transport!=='group')forgetGuest(this.key);
    this.request({op:this.guest?'leave':'close',...this.auth}).catch(()=>{});
  }
  close(){
    if(this.closed)return;
    this.closed=true;clearTimeout(this.timer);this.release();
  }
}
