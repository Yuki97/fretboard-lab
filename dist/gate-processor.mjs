import {Gate} from './gate.mjs';

class GateProcessor extends AudioWorkletProcessor {
  constructor(){
    super();
    this.gate=new Gate(sampleRate);
    this.gate.configure(false,-54,250);
    this.port.onmessage=({data})=>{if(data) this.gate.configure(...data);else this.gate=null;};
  }
  process(inputs,outputs){
    const gate=this.gate;
    if(!gate) return false;
    gate.process(inputs[0][0],outputs[0][0]);
    if(this.previous!==gate.open){
      this.previous=gate.open;
      this.port.postMessage(gate.open);
    }
    return true;
  }
}
registerProcessor('fretboard-gate',GateProcessor);
