import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmp } from '../dist/amp.mjs';

const settings={mode:'clean',gain:40,tone:55,delay:0,reverb:0,level:20,master:65,bypass:false};

function rig(){
  const nodes=[];
  function param(){
    return {value:0,setTargetAtTime(value,time,constant){
      assert.ok(Number.isFinite(value) && time===1 && constant>0);
      this.value=value;
    }};
  }
  function node(type){
    const n={type,links:[],connect(target){
      this.links.push(target);
      return target;
    },disconnect(target){
      this.links=this.links.filter(t=>target && target!==t);
    }};
    nodes.push(n);
    return n;
  }
  const ctx={
    currentTime:1,sampleRate:44100,destination:node('output'),
    createGain:()=>Object.assign(node('gain'),{gain:param()}),
    createBiquadFilter:()=>Object.assign(node('filter'),{frequency:param(),Q:param(),gain:param()}),
    createWaveShaper:()=>node('shaper'),
    createConvolver:()=>node('room'),
    createDelay:()=>Object.assign(node('delay'),{delayTime:param()}),
    createBuffer:(channels,size)=>{
      const data=Array.from({length:channels},()=>new Float32Array(size));
      return {getChannelData:c=>data[c]};
    }
  };
  const source=node('input'),meter=node('meter');
  source.connect(meter);
  const amp=createAmp(ctx,source,settings);
  const output=nodes.find(n=>n.links.includes(ctx.destination));
  return {nodes,source,meter,output,...amp};
}

test('master and monitor levels limit both bypass and processed output',()=>{
  const {output,nodes,update}=rig();
  assert.equal(output.gain.value,.13);
  for(const bypass of [false,true]){
    update({...settings,bypass,level:0});
    assert.equal(output.gain.value,0);
    update({...settings,bypass,master:0});
    assert.equal(output.gain.value,0);
    update({...settings,bypass,level:200,master:150});
    assert.equal(output.gain.value,1);
  }
  const limit=nodes.find(n=>n.links.includes(output));
  assert.ok(limit.curve.every(v=>Math.abs(v)<=.801));
  assert.equal(limit.curve[2048],0);
});

test('mode changes crossfade independent drive paths without rebuilding the graph',()=>{
  const {nodes,update}=rig();
  const count=nodes.length;
  const paths=nodes.filter(n=>n.oversample==='2x');
  assert.equal(paths.length,2);
  for(const [mode,index] of [['clean',-1],['overdrive',0],['distortion',1]]){
    update({...settings,mode});
    paths.forEach((n,i)=>assert.equal(n.links[0].gain.value>0,i===index));
  }
  assert.equal(nodes.length,count);
});

test('echo feedback is bounded, room energy normalized, teardown preserves the meter',()=>{
  const {nodes,source,meter,dispose,update}=rig();
  const echo=nodes.find(n=>n.type==='delay');
  const feedback=nodes.find(n=>n.links.includes(echo) && echo.links.some(f=>f.links.includes(n)));
  assert.equal(echo.delayTime.value,.33);
  assert.ok(feedback.gain.value>0 && feedback.gain.value<1);
  const room=nodes.find(n=>n.type==='room');
  for(let ch=0;ch<2;ch++){
    const samples=room.buffer.getChannelData(ch);
    assert.ok(Math.abs(samples.reduce((sum,v)=>sum+v*v,0)-1)<.001);
  }
  assert.equal(room.links[0].gain.value,0);
  update({...settings,delay:50,reverb:100});
  assert.ok(room.links[0].gain.value>0);
  update({...settings,bypass:true,delay:50,reverb:100});
  assert.equal(room.links[0].gain.value,0);
  dispose();
  dispose();
  update(settings);
  assert.deepEqual(source.links,[meter]);
  assert.ok(nodes.every(n=>n===source || !n.links.length));
});

test('EQ and cabinet changes reuse the graph, with separate echo and room timing',()=>{
  const {nodes,update}=rig();
  const filter=hz=>nodes.find(n=>n.frequency?.value===hz);
  const cabinet=hz=>nodes.find(n=>n.frequency?.value===hz && n.links[0].type==='gain').links[0];
  const [echo,room]=nodes.filter(n=>n.type==='delay');
  const feedback=nodes.find(n=>n.links.includes(echo) && echo.links.some(f=>f.links.includes(n)));
  update({...settings,bass:0,mid:100,tone:50,time:700,feedback:120,preDelay:70,cab:'stack'});
  assert.equal(filter(160).gain.value,-10);
  assert.equal(filter(820).gain.value,10);
  assert.equal(filter(3200).gain.value,0);
  assert.equal(echo.delayTime.value,.7);
  assert.equal(room.delayTime.value,.07);
  assert.equal(feedback.gain.value,.65);
  assert.ok(cabinet(3800).gain.value>0);
  assert.equal(cabinet(5500).gain.value,0);
  update({...settings,cab:'combo'});
  assert.equal(cabinet(3800).gain.value,0);
  assert.ok(cabinet(5500).gain.value>0);
  update({...settings,cab:'off'});
  assert.equal(cabinet(3800).gain.value+cabinet(5500).gain.value,0);
});
