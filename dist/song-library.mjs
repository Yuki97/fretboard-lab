// Keep large GP blobs separate from the frequently updated practice positions.
let connection;
function database() {
  if(!connection) connection=new Promise((resolve,reject)=>{
    const request=indexedDB.open('fretboard-songs',1);
    request.onupgradeneeded=()=>{
      request.result.createObjectStore('files');
      request.result.createObjectStore('songs',{keyPath:'id'});
    };
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>{ db.close(); connection=null; };
      resolve(db);
    };
  }).catch(error=>{connection=null;throw error;});
  return connection;
}

async function transact(stores,mode,action) {
  const db=await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(stores,mode);
    tx.onabort=()=>reject(tx.error||Error('曲库写入失败'));
    const result=action(name=>tx.objectStore(name));
    tx.oncomplete=()=>resolve(result?.result);
  });
}

// IndexedDB commits can be interrupted by a reload in the very same click.
// Keep a small synchronous checkpoint, never a second copy of the file.
const key=id=>'fretboard.progress.'+id;
function latest(song) {
  try {
    const p=JSON.parse(localStorage.getItem(key(song.id)));
    if(p?.updated>song.updated && Number.isInteger(p.index) && p.index>=0 && p.index<song.total &&
      Number.isInteger(p.track) && p.track>=0 && [.25,.5,.75,1].includes(p.rate)) {
      return {...song,index:p.index,track:p.track,rate:p.rate,updated:p.updated};
    }
  } catch { /* Storage may be disabled independently. */ }
  return song;
}
export async function listSongs() {
  const rows=await transact(['songs'],'readonly',get=>get('songs').getAll());
  return rows.map(latest).sort((a,b)=>b.updated-a.updated);
}
export function readFile(id) {
  return transact(['files'],'readonly',get=>get('files').get(id));
}
export async function addSong(file,title,total) {
  const bytes=await file.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const id=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  const entry={id,title,total,name:file.name,size:file.size,index:0,track:0,rate:.5,updated:Date.now()};
  const existing=await transact(['songs','files'],'readwrite',get=>{
    const songs=get('songs'),read=songs.get(id);
    read.onsuccess=()=>{
      if(read.result) return;
      // Snapshot bytes so moving the original on disk cannot break this copy.
      get('files').put(new File([bytes],file.name),id);
      songs.add(entry);
    };
    return read;
  });
  return existing?latest(existing):entry;
}
export function savePosition(id,position) {
  const checkpoint={...position,updated:Date.now()};
  try { localStorage.setItem(key(id),JSON.stringify(checkpoint)); } catch { /* Use IndexedDB alone. */ }
  return transact(['songs'],'readwrite',get=>{
    const songs=get('songs'),read=songs.get(id);
    read.onsuccess=()=>{
      // Another tab may have removed this song.
      if(read.result && read.result.updated<=checkpoint.updated) songs.put({...read.result,...checkpoint});
    };
  });
}
export async function removeSong(id) {
  await transact(['songs','files'],'readwrite',get=>{
    get('files').delete(id);
    get('songs').delete(id);
  });
  try { localStorage.removeItem(key(id)); } catch { /* No checkpoint available. */ }
}
