// Android's guest WebView can lose recent localStorage writes on a forced
// restart. A completed IndexedDB transaction survives the process. Storage
// remains origin-scoped. A blocked or disabled database must not block play.
export function localBackup(key,value){
  return new Promise(resolve=>{
    let db,done=false;
    const finish=result=>{
      done=true;
      clearTimeout(limit);
      db?.close();
      resolve(result);
    };
    const limit=setTimeout(()=>finish(null),1200);
    try{
      const open=indexedDB.open('lunaria-local',1);
      open.onupgradeneeded=()=>open.result.createObjectStore('values');
      open.onerror=open.onblocked=()=>finish(null);
      open.onsuccess=()=>{
        db=open.result;
        if(done){db.close();return;}
        try{
          const tx=db.transaction('values',value===undefined?'readonly':'readwrite');
          const store=tx.objectStore('values');
          const request=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
          tx.oncomplete=()=>finish(request.result);
          tx.onabort=()=>finish(null);
        }catch{finish(null);}
      };
    }catch{finish(null);}
  });
}
