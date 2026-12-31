import {placeGraces} from './song-order.mjs';
import {legacyFormat} from './gp-legacy.mjs';
import { makeTrack, ticks } from './song.mjs';

// GP 7/8 is a ZIP container. Read only the score and its embedded audio,
// with limits on both compressed and actual decompressed sizes.
export function archive(buffer) {
  const bytes=new DataView(buffer),n=buffer.byteLength;
  const u16=p=>bytes.getUint16(p,true),u32=p=>bytes.getUint32(p,true);
  let end=n-22;
  while(end>=Math.max(0,n-65557) && u32(end)!==0x06054b50) end--;
  if(end<Math.max(0,n-65557)) throw Error('无法识别曲谱，请选择完整的 .gp、.gp3、.gp4、.gp5 或 .gpx 文件');
  const files=new Map(),decoder=new TextDecoder();
  let p=u32(end+16);
  for(let i=0;i<u16(end+10);i++) {
    if(i>=4096 || u32(p)!==0x02014b50) throw Error('曲谱压缩包目录异常');
    const len=u16(p+28);
    const name=decoder.decode(new Uint8Array(buffer,p+46,len));
    files.set(name,{method:u16(p+10),packed:u32(p+20),size:u32(p+24),offset:u32(p+42)});
    p+=46+len+u16(p+30)+u16(p+32);
  }
  return async(name,limit)=>{
    const file=files.get(name);
    if(!file) throw Error('文件中没有找到 GP 曲谱或音轨');
    const {offset,method,packed,size}=file;
    if(size>limit || u32(offset)!==0x04034b50 || ![0,8].includes(method)) throw Error('压缩格式或文件大小不受支持');
    const start=offset+30+u16(offset+26)+u16(offset+28);
    if(start+packed>n) throw Error('文件不完整');
    const blob=new Blob([new Uint8Array(buffer,start,packed)]);
    if(method===0 && size===packed) return blob;
    const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const parts=[];
    let length=0;
    for(;;) {
      const {done,value}=await reader.read();
      if(done) break;
      length+=value.length;
      if(length>size) { await reader.cancel(); throw Error('解压数据超出预期'); }
      parts.push(value);
    }
    if(length!==size) throw Error('曲谱数据不完整');
    return new Blob(parts);
  };
}

const text=(el,tag)=>el?.querySelector(tag)?.textContent.trim()||'';
const refs=str=>str.split(/\s+/).filter(id=>id && id!=='-1');
const prop=(node,key)=>text(node,'Property[name="'+key+'"]');
const table=(doc,key)=>new Map([...doc.querySelectorAll('GPIF > '+key+' > *')].map(el=>[el.id,el]));
const finger={P:'拇',I:'食',M:'中',A:'无',C:'小',Index:'食',Middle:'中',Annular:'无',Ring:'无',Little:'小',Pinky:'小',Thumb:'拇'};
const picking={P:'p',I:'i',M:'m',A:'a',C:'c',Thumb:'p',Index:'i',Middle:'m',Annular:'a',Ring:'a',Little:'c'};
const direction=value=>['Up','Down'].includes(value)?value:undefined;
function readNote(node,tuning,capo) {
  const str=prop(node,'String'),pos=prop(node,'Fret');
  if(!str || !pos) throw Error('此音轨缺少弦号或品位');
  const string=6-Number(str),fret=Number(pos);
  const midi=Number(prop(node,'Midi') || tuning[6-string]+capo+fret);
  if(!Number.isInteger(string) || string<1 || string>6 || !Number.isInteger(fret) || fret<0 || fret>36 ||
    !Number.isInteger(midi) || midi<0 || midi>127) throw Error('弦号、品位或音高超出范围');
  return {string,fret,midi,tied:!!node.querySelector('Tie[destination="true"]'),
    harmonic:!!prop(node,'HarmonicType') && prop(node,'HarmonicType')!=='NoHarmonic',
    dead:!!node.querySelector('Property[name="Muted"] Enable'),
    palm:!!node.querySelector('Property[name="PalmMuted"] Enable'),
    ring:!!node.querySelector('LetRing'),bend:!!node.querySelector('Property[name="Bended"]'),
    vibrato:['Slight','Wide'].includes(text(node,'Vibrato')),
    tap:!!node.querySelector('Property[name="Tapped"]'),slide:Number(prop(node,'Slide'))>0,
    origin:!!node.querySelector('Property[name="HopoOrigin"]'),
    destination:!!node.querySelector('Property[name="HopoDestination"]'),
    finger:finger[text(node,'LeftFingering')],right:picking[text(node,'RightFingering')]};
}

export function parseScore(xml,filename) {
  if(/<!DOCTYPE/i.test(xml)) throw Error('不支持此文档类型');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  const master=[...doc.querySelectorAll('GPIF > MasterBars > MasterBar')];
  if(!master.length || master.length>3000 || doc.querySelector('parsererror')) throw Error('谱面无法读取或超过 3000 小节');
  const bars=table(doc,'Bars'),voices=table(doc,'Voices'),beats=table(doc,'Beats');
  const rhythms=table(doc,'Rhythms'),notes=table(doc,'Notes');
  const tempos=new Map(),warnings=new Set();
  let aligned=true;
  for(const a of doc.querySelectorAll('MasterTrack > Automations > Automation')) {
    const type=text(a,'Type');
    if(type==='Tempo') {
      if(+text(a,'Position')!==0 || text(a,'Linear')==='true') {
        warnings.add('小节内变速按小节起点速度近似'); aligned=false;
      } else tempos.set(+text(a,'Bar'),Number(text(a,'Value').split(/\s+/)[0]));
    }
    if(type==='SyncPoint' && (+text(a,'Bar') || +text(a,'FrameOffset') || text(a,'ModifiedTempo')!==text(a,'OriginalTempo'))) aligned=false;
  }
  if(doc.querySelector('MasterBar Repeat, MasterBar AlternateEndings, MasterBar Directions')) {
    aligned=false;
    if(doc.querySelector('MasterBar Directions')) warnings.add('未展开 D.C.、D.S. 等跳转指令');
  }
  const tracks=[];
  let column=0,problem;
  for(const [trackIndex,track] of [...table(doc,'Tracks').values()].entries()) {
    const staves=[...track.querySelectorAll('Staves > Staff')];
    for(const [staffIndex,staff] of (staves.length?staves:[track]).entries()) {
      const slot=column++;
      const tuning=refs(text(staff,'Property[name="Tuning"] Pitches')).map(Number);
      const capo=Number(prop(staff,'CapoFret'));
      if(tuning.length!==6 || !tuning.every(n=>Number.isInteger(n) && n>=0 && n<=127) ||
        !Number.isInteger(capo) || capo<0 || capo>24) continue;
      let bpm=120,count=0;
      try {
        const measures=master.map((m,index)=>{
          const [num,den]=text(m,'Time').split('/').map(Number);
          bpm=tempos.get(index)??bpm;
          const bar=bars.get(text(m,'Bars').split(/\s+/)[slot]);
          const events=[];
          for(const voice of refs(text(bar,'Voices'))) {
            let tick=0,previous;
            const group=[];
            for(const id of refs(text(voices.get(voice),'Beats'))) {
              if(++count>60000) throw Error('谱面太长');
              const b=beats.get(id);
              const grace=text(b,'GraceNotes');
              const rhythm=rhythms.get(b.querySelector('Rhythm').getAttribute('ref'));
              const tuplet=rhythm.querySelector('PrimaryTuplet');
              const value=text(rhythm,'NoteValue');
              const dots=Number(rhythm.querySelector('AugmentationDot')?.getAttribute('count')||0);
              const division=Number(tuplet?.getAttribute('num')||1);
              const length=ticks(value,dots,division,Number(tuplet?.getAttribute('den')||1));
              const played=refs(text(b,'Notes')).map(n=>readNote(notes.get(n),tuning,capo));
              const hint=text(b,'FreeText').replace(/\s+/g,' ').slice(0,32);
              const brush=direction(prop(b,'Brush')||text(b,'Brush'));
              const entry={tick,length,value,dots,tuplet:division,notes:played,hint,
                roll:direction(text(b,'Arpeggio'))||brush,brush:!!brush,pick:direction(prop(b,'PickStroke'))};
              if(grace){
                if(group.length>=16) throw Error('连续装饰音过多');
                group.push({...entry,grace});
                continue;
              }
              placeGraces(events,group,entry,previous);
              events.push(entry);
              previous=entry;
              tick+=length;
            }
            if(group.length) warnings.add('略过没有后续主音的装饰音');
          }
          const section=[text(m,'Section Letter'),text(m,'Section Text')].filter(Boolean).join(' ').slice(0,64);
          const repeat=m.querySelector('Repeat');
          const repeatStart=repeat?.getAttribute('start')==='true';
          const repeatEnd=repeat?.getAttribute('end')==='true'?Number(repeat.getAttribute('count')||2):0;
          const endings=text(m,'AlternateEndings').split(/[\s,]+/).filter(Boolean).map(Number);
          if(!Number.isInteger(repeatEnd) || repeatEnd<0 || repeatEnd>64 ||
            endings.some(n=>!Number.isInteger(n) || n<1 || n>64)) throw Error('反复记号超出范围');
          return {num,den,bpm,events,section,repeatStart,repeatEnd,endings};
        });
        if(measures.some(m=>m.events.some(e=>e.notes.length)))
          tracks.push(makeTrack({name:text(track,'Name')||'吉他 '+column,tuning,capo,trackIndex,staffIndex},measures));
      } catch(err) { problem=err; }
    }
  }
  if(!tracks.length) throw problem||Error('未找到带弦号和品位的六弦吉他音轨');
  const backing=doc.querySelector('GPIF > BackingTrack');
  const path=text(table(doc,'Assets').get(text(backing,'AssetId')),'EmbeddedFilePath');
  if(backing && (!aligned || +text(backing,'FramePadding') || !path)) {
    warnings.add('伴奏需要额外对齐或未内嵌，已关闭伴奏'); aligned=false;
  }
  const title=filename.match(/《[^》]+》/)?.[0] || text(doc,'Score > Title') || filename.replace(/\.gp[345x]?$/i,'');
  return {title,tracks,path:aligned?path:'',warnings:[...warnings]};
}

// Keep the original File for the library and alphaTab engraving. Only
// the practice parser needs a transient GP7 container.
function convert(bytes,format) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./gp-worker.mjs',import.meta.url),{type:'module'});
    const timer=setTimeout(()=>finish(null),30000);
    function finish(data) {
      clearTimeout(timer);
      worker.terminate();
      if(data) resolve(data.byteLength===data.buffer.byteLength?data.buffer:data.slice().buffer);
      else reject(Error('无法读取 '+format.toUpperCase()+' 曲谱，请检查文件是否完整或另存为 .gp 后重试。'));
    }
    worker.onerror=()=>finish(null);
    worker.onmessage=({data})=>finish(data);
    worker.postMessage(bytes,[bytes.buffer]);
  });
}

export async function importGP(file) {
  if(file.size>128*1024*1024) throw Error('请选择小于 128 MB 的曲谱');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const format=legacyFormat(bytes);
  const read=archive(format?await convert(bytes,format):bytes.buffer);
  const score=parseScore(await (await read('Content/score.gpif',12*1024*1024)).text(),file.name);
  score.file=file;
  if(score.path) {
    try {
      const data=await read(score.path,128*1024*1024);
      const ext=score.path.split('.').pop().toLowerCase();
      score.audio=data.slice(0,data.size,'audio/'+(ext==='mp3'?'mpeg':ext));
    } catch { score.warnings.push('伴奏读取失败，仍可使用吉他示范'); }
  }
  return score;
}
