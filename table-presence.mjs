import {currentRound} from './lounge.mjs';
// The network timer belongs to the table, not to the DOM which displays it.
// Local games retain the normal save/dispose path. Nothing here opens a room
// or tries to reconstruct an Android radio link after process death.
export function createTableRegistry(){
  const parked=new Map(), listeners=new Set();
  const list=()=>[...parked.values()].map(item=>item.summary);
  function changed(){
    for(const fn of listeners)fn(list());
  }
  function update(item,view,error){
    item.error=error;
    if(item.render){item.render(view,error);return}
    if(parked.get(item.slot)!==item)return;
    if(!view){
      parked.delete(item.slot);
      item.core.dispose();
      changed();
      return;
    }
    const people=view.seats.filter(p=>!p.bot&&!p.left);
    const summary={
      key:item.key,game:item.game,group:item.group,hosting:item.core.mode==='host',nearby:view.transport==='nearby',
      code:view.roomCode||'',people:people.length,online:people.filter(p=>p.online).length,
      turn:!!view.board&&view.board.turn===view.me&&!view.pendingMove,phase:view.phase,
      interrupted:!!error
    };
    const signature=JSON.stringify(summary);
    if(signature===item.signature)return;
    item.signature=signature;item.summary=summary;
    changed();
  }
  function attach(game,joinRoom,render,start){
    const group=!joinRoom&&currentRound(game);
    const slot=group?'group:'+group.round:game;
    let item=parked.get(slot);
    if(item){
      // A new invitation is a different room. Never share views or overwrite a
      // still-live seat with the state of a different game.
      if(joinRoom&&joinRoom!==item.core.room){
        parked.delete(slot);
        item.core.dispose();
        item=null;
      }else{
        parked.delete(slot);
        item.render=render;
        item.signature=null;
      }
      changed();
    }
    if(!item){
      const entry={game,render,slot,group:!!group};
      entry.core=start(game,group?slot:joinRoom,(view,error)=>update(entry,view,error));
      item=entry;
    }
    item.key=Symbol(game);
    const core=item.core;
    let bound=true;
    return {
      get mode(){return core.mode},get room(){return core.room},
      view:core.view,
      start:(...args)=>bound?core.start(...args):Promise.resolve(),
      refresh:()=>bound?core.refresh():Promise.resolve(),
      command:(...args)=>bound?core.command(...args):Promise.resolve(),
      dispose(){
        if(!bound)return;
        bound=false;
        item.render=null;
        if(!['host','guest'].includes(core.mode)||!core.room){core.dispose();return}
        if(item.group&&currentRound(item.game)?.round!==core.room){core.dispose();return}
        parked.set(slot,item);
        update(item,core.view(),item.error);
      }
    };
  }
  return {
    attach,list,
    releaseOldRounds(){
      let removed=false;
      for(const [slot,item] of parked)if(item.group&&currentRound(item.game)?.round!==item.core.room){
        parked.delete(slot);item.core.dispose();removed=true;
      }
      if(removed)changed();
    },
    watch(fn){listeners.add(fn);fn(list());return ()=>listeners.delete(fn)},
    async leave(summary){
      const item=[...parked.values()].find(e=>e.key===summary.key);
      // A stale confirmation must never close a newer room.
      if(!item||item.key!==summary.key)return false;
      await item.core.command('leave');
      return true;
    }
  };
}

let registry;
export function enableLiveTables(){return registry??=createTableRegistry()}
export function activeTables(){return registry}
export function attachTable(game,joinRoom,render,start){
  return registry?registry.attach(game,joinRoom,render,start):start(game,joinRoom,render);
}
