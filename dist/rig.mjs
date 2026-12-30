// Parameter names are also the keys in the browser's tone store.
// "tone" retains the old brightness knob's key for high frequencies.
export const controls={
  gain:['Gain','增益',0,100,1,'','轻拨和重拨同一根弦，听重拨时的颗粒感。清音通道主要改变信号强度。'],
  bass:['Bass','低频',0,100,1,'','拨最粗的弦。向右更厚，低音糊在一起时往左收一点。'],
  mid:['Middle','中频',0,100,1,'','跟着伴奏弹一小句。中频多一点，吉他的轮廓会更靠前。'],
  tone:['Treble','高频',0,100,1,'','用拨片轻扫细弦。向右更亮，拨片摩擦声太尖就往左。'],
  level:['Master','音量',0,100,1,'%','控制最后送到耳机的音量。试试高增益、低音量，听清失真而不用开得很响。'],
  threshold:['Threshold','门限',-80,-24,1,' dB','先闷住所有弦，慢慢升高门限直到噪声消失。再轻拨，若第一下没响就退一点。'],
  release:['Release','释放',50,650,10,' ms','延长释放会多留一点尾音。试试短促的闷音和长音，找到合适的收尾速度。'],
  time:['Time','间隔',80,780,10,' ms','先拨一下再停。数一数原音和第一声回声之间的距离。'],
  feedback:['Feedback','反馈',0,65,1,'%','在相同间隔下，反馈越大，重复的次数越多。'],
  delay:['Mix','混合',0,100,1,'%','调节回声的分量。想让回声衬在原音后面，可以从 20% 开始。'],
  preDelay:['Pre-delay','预延迟',0,90,1,' ms','把混响推迟一点，拨弦的音头会更清楚。'],
  reverb:['Mix','混合',0,100,1,'%','拉长一个音再止音。向右多加一点房间反射声，听它慢慢散去。']
};
export const modes={clean:'Clean',overdrive:'Overdrive',distortion:'Distortion'};
export const cabinets={combo:'1×12 开背',stack:'4×12 闭背',off:'直出'};
export const pedals=[
  ['gate','Noise Gate','噪声门',['threshold','release'],'先止弦，再轻拨。门限太高会吃掉轻音。'],
  ['delayOn','Delay','延迟',['time','feedback','delay'],'拨一下就停，听回声的间隔和次数。'],
  ['reverbOn','Reverb','混响',['preDelay','reverb'],'听止音之后，声音在房间里散开。']
];
const base={mode:'clean',cab:'combo',gain:35,bass:50,mid:50,tone:55,gate:false,threshold:-54,release:250,
  delayOn:false,delay:32,time:330,feedback:35,reverbOn:false,reverb:22,preDelay:18};
export const presets=[
  ['清澈指弹',base,'先点试听，听轻拨和重拨的区别。切换音箱通道时，旋钮位置会保持不变。'],
  ['温暖布鲁斯',{...base,mode:'overdrive',gain:36,mid:66,tone:43,reverbOn:true,reverb:18},'试着用右手控制破音。轻轻拨一次，再重拨一下。'],
  ['经典摇滚',{...base,mode:'distortion',cab:'stack',gain:52,bass:56,mid:57,tone:48,gate:true,release:150},'止弦听噪声门收尾。再把箱体切到直出，比较高频的毛刺。'],
  ['节拍回声',{...base,delayOn:true,delay:62,feedback:45,time:380},'用短音留出空隙，让回声接上下一拍。'],
  ['空灵氛围',{...base,delayOn:true,delay:36,time:460,reverbOn:true,reverb:68,preDelay:45},'先关掉延迟，再关混响。听听哪种声音在重复，哪种声音在散开。']
];
export function upgradeTone(tone){
  if(!tone || tone.cab) return tone;
  return {...base,...tone,cab:'off',delayOn:tone.delay>0,reverbOn:tone.reverb>0};
}
