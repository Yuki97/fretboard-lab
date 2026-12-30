// A guided activity configures the existing room, never its play or input switch.
export const rooms={
  rhythm:'节奏训练',changes:'和弦训练',riffs:'摇滚 Riff',techniques:'技巧库',
  phrases:'乐句训练',jam:'伴奏练习',songs:'曲目练习'
};

function activity(id,title,page,choice,bpm,tip,goal){
  return {id,title,tip,goal,task:{page,choice,bpm}};
}

export const activities=[
  activity('eighth','把一拍分成两半','rhythm','eighth',50,
    '先跟着念「一和二和」。在 6 弦空弦上，数字下拨，「和」上拨。',
    '四轮里，上拨都落在两拍正中间。'),
  activity('rest','让音只响半拍','rhythm','rest',50,
    '每个数字拨一下，到「和」时用右手轻触琴弦。手停，心里继续数。',
    '每拍都能听到半拍安静，下一拍准时进。'),
  activity('accent','让第 2、4 拍跳出来','rhythm','accent',55,
    '保持下上交替，只在标了 > 的地方加重一点。先跟着节拍声数四轮。',
    '重音清楚，下一下没有抢拍。'),
  activity('openChords','加一指，听见大小调','changes',0,50,
    '按图摆好 Em，让六根弦依次响起来。每小节扫一次，只加减食指切换 Em 和 E。',
    '能连续换四次，听见 Em 和 E 的差别。'),
  activity('anchor','按住两指换和弦','changes',1,50,
    '在 Am 和 C 之间换。保留食指和中指，移动无名指。每次都从 5 弦向下扫。',
    '四次换和弦都能赶上下一小节的第一拍。'),
  activity('power','认识强力和弦','changes',3,50,
    '看图先找每个和弦的最低音，只扫标出的三根弦。每小节第一拍扫一次。',
    '能跟完四小节，其他弦尽量保持安静。'),
  activity('engine','弹第一段摇滚 Riff','riffs',0,55,
    '先听「第一脚油门」。只弹最粗的 6 弦，空弦、3 品、5 品，每拍下拨一次。',
    '两小节一组，能连弹两组不停顿。'),
  activity('threeStrings','让三个音同时响','riffs',3,50,
    '试试「三弦齐响」。竖着的三个数字一起扫。A5 从 5 弦开始，E5、G5 从 6 弦开始。',
    '连续两轮扫对起始弦，手腕保持放松。'),
  activity('palm','让低音短而有力','riffs',4,50,
    '跟着「松紧交替」，看到 PM 就用右手掌侧靠近琴桥轻贴琴弦，扫和弦时松开。',
    '能听见短促的闷音和敞亮的和弦交替。'),
  activity('hammer','击弦，让第二个音跳出来','techniques',0,40,
    '先点「听对比」。右手只拨 3 弦 5 品一次，左手无名指敲在 7 品上。',
    '第二个音不靠右手也能清楚响起。'),
  activity('pull','勾弦，让低音留下来','techniques',1,40,
    '先同时按住 3 弦 5 品和 7 品。拨一次，再用无名指轻勾，食指留在 5 品。',
    '勾完只听到 5 品，其他弦没有被碰响。'),
  activity('slide','滑音，连起两个品位','techniques',2,40,
    '在 3 弦 5 品拨一次。手指保持压力滑到 7 品，听听中间的音高怎样变化。',
    '滑到 7 品时音还在响，下一拍能回到起点。'),
  activity('phrase','用两个音打招呼','phrases',0,55,
    '弹「一问一答」。1 弦 5 品是 A，8 品是 C。每小节的最后一个音留足两拍。',
    '第一句落在 C，第二句落在 A，能连起来弹。'),
  activity('improv','在伴奏里即兴回答','jam',1,60,
    '打开慢摇滚伴奏。用亮起的 C 提问、A 回答。下一轮自己改节奏。',
    '能跟住四小节，留出空拍，再回到 A。'),
  activity('piece','把两个小节接起来','songs',null,null,
    '用内置示例或自己的 GP 谱。先练当前小节，再练下一小节。最后切到「选段」，把这两小节连起来。',
    '能把两小节从头到尾弹完，衔接处没有额外停顿。')
];

export const extensions={
  fret:{page:'jam',choice:0,bpm:55,tip:'只弹亮起的 A。跟着底鼓弹第 1、3 拍，另外两拍停下来。'},
  invent:{page:'jam',choice:3,bpm:60,tip:'把刚才的乐句放进慢摇滚伴奏里，试着每隔一小节换一个音，最后回到 A。'}
};

export function prepare({page,choice,bpm}){
  const get=id=>document.getElementById(id);
  const press=(id,i)=>get(id).children[i].click();
  function set(id,value){
    const el=get(id);
    if(typeof value==='boolean') el.checked=value;
    else el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function setup(prefix){
    set(prefix+'Count',true);
    set(prefix+'Ramp',false);
    set(prefix+'Tempo',bpm);
    get(prefix+'Reset').click();
  }
  switch(page){
    case 'rhythm':
      document.querySelector('[data-rhythm="'+choice+'"]').click();
      document.querySelector('[data-source="open"]').click();
      document.querySelector('[data-alternate="false"]').click();
      set('rhString',6);
      set('rhDemo',true);
      set('rhClick',true);
      set('rhCount',true);
      set('rhLimit',4);
      set('rhTempo',bpm);
      get('rhReset').click();
      break;
    case 'changes':
      press('changeLevels',choice);
      press('changePattern',0);
      set('changeClick',true);
      set('changeDemo',true);
      setup('change');
      break;
    case 'riffs':
      press('riffLevels',choice);
      press('riffPieces',0);
      press('riffLoop',0);
      press('riffMode',0);
      set('riffDrums',true);
      setup('riff');
      break;
    case 'techniques':
      press('techGroups',0);
      press('techList',choice);
      press('techSpeed',0);
      set('techLoop',true);
      break;
    case 'phrases':
      press('phMode',0);
      press('levels',choice);
      press('pieceList',0);
      press('phraseLoop',0);
      set('phClick',true);
      set('phDemo',true);
      setup('ph');
      break;
    case 'jam':
      set('jamKey','A 小调');
      press('jamStyles',0);
      press('jamLevels',choice);
      set('jamRepeat',false);
      set('jamCount',true);
      set('jamTempo',bpm);
      get('jamReset').click();
      break;
    case 'songs': {
      // Restoring the local song is asynchronous. Leave its saved tempo and bar intact.
      function singleBar(){
        press('songMode',1);
        if(get('songLoop').getAttribute('aria-pressed')!=='true') get('songLoop').click();
      }
      singleBar();
      const observer=new MutationObserver(singleBar);
      observer.observe(get('songTitle'),{childList:true});
      return ()=>observer.disconnect();
    }
  }
}
