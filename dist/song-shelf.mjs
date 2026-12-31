import { listSongs, removeSong, savePosition } from './song-library.mjs';

export function songShelf({pause,open,reset}) {
  const $=name=>document.getElementById('song'+name);
  const dialog=$('Collection'),list=$('Entries');
  let active,previous,restored=false;
  const saved=text=>{ $('Saved').textContent=text; };
  function select(entry) {
    active=entry;
    previous=null;
    saved(entry?'已存本机':'拖入 GP 谱 · 仅存本机');
  }
  function remember(index,track,rate,cursor) {
    if(!active || (previous?.index===index && previous.track===track && previous.rate===rate && previous.cursor===cursor)) return;
    previous={index,track,rate,cursor};
    const song=active;
    savePosition(song.id,previous).then(()=>{
      if(active===song) saved('已记住第 '+(index+1)+' 小节');
    }).catch(()=>{
      if(active===song) saved('进度未保存');
    });
  }
  async function restore() {
    if(restored) return;
    restored=true;
    try {
      const [last]=await listSongs();
      if(last && !active && !dialog.open) await open(null,last,true);
    } catch { saved('本地曲库不可用'); }
  }
  async function refresh() {
    try {
      const entries=await listSongs();
      list.replaceChildren();
      if(!entries.length) list.textContent='还没有曲谱。导入一份 Guitar Pro 曲谱就能开始。';
      for(const item of entries) {
        const row=document.createElement('div');
        const song=document.createElement('button'),remove=document.createElement('button');
        const title=document.createElement('strong'),info=document.createElement('span');
        title.textContent=item.title;
        song.title=item.name;
        info.textContent='第 '+(item.index+1)+' / '+item.total+' 小节　'+item.rate*100+'%　'+
          (item.size/1048576).toFixed(1)+' MB';
        song.append(title,info);
        if(entries.some(other=>other.id!==item.id && other.title===item.title)) {
          const file=document.createElement('span');
          file.textContent=item.name;
          song.append(file);
        }
        if(item.id===active?.id) song.setAttribute('aria-current','true');
        song.onclick=()=>{dialog.close();open(null,item);};
        remove.textContent='移除';
        remove.setAttribute('aria-label','移除 '+item.title);
        remove.onclick=async()=>{
          if(!confirm('从本地曲库移除「'+item.title+'」和练习进度？下载文件夹里的原文件会保留。')) return;
          try {
            await removeSong(item.id);
            if(active?.id===item.id) reset();
            await refresh();
          } catch { list.textContent='移除失败，请重新打开曲库再试。'; }
        };
        row.append(song,remove);
        list.append(row);
      }
    } catch { list.textContent='无法访问本地曲库。请检查浏览器是否允许保存站点数据。'; }
  }
  $('Shelf').onclick=()=>{
    pause();
    list.textContent='正在读取曲库…';
    dialog.showModal();
    refresh();
  };
  $('Add').onclick=()=>{dialog.close();$('File').click();};
  return {select,remember,restore};
}
