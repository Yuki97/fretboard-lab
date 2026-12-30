// Peak gate with hysteresis. Hold keeps the gain stable across the zero
// crossings of the lowest open string. Release is the time to drop 40 dB.
export class Gate {
  constructor(rate){
    this.rate=rate;
    this.hold=Math.round(.045*rate);
    this.attack=1-Math.exp(-1/(.00065*rate));
    this.open=false;
    this.left=0;
    this.gain=0;
  }
  configure(enabled,threshold,release){
    this.enabled=enabled;
    this.threshold=10**(threshold/20);
    this.fall=1-Math.exp(-4605/(release*this.rate));
  }
  process(input,output){
    for(let i=0;i<output.length;i++){
      const x=input?.[i]??0;
      if(Math.abs(x)>=this.threshold*(this.open ? .5 : 1)){
        this.open=true;
        this.left=this.hold;
      }else if(this.left>0) this.left--;
      else this.open=false;
      if(!this.enabled) this.gain=1;
      else if(this.open) this.gain+=this.attack*(1-this.gain);
      else this.gain=this.gain<.00001?0:this.gain*(1-this.fall);
      output[i]=x*this.gain;
    }
  }
}
