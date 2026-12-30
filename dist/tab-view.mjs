// Two measures fit together on desktop. On narrow screens follow the active
// measure during playback but still let the player swipe to inspect the other.
export function followMeasures(view,readIndex) {
  const label=view.parentElement.querySelector('.tab-labels b');
  function updateLabel() {
    const single=view.scrollWidth>view.clientWidth+1;
    label.textContent=single?(view.scrollLeft>view.clientWidth/2?'2/2':'1/2'):'TAB';
  }
  function reveal() {
    if (!view.clientWidth) return;
    const second=readIndex()>=8;
    const measure=view.firstElementChild.children[Number(second)];
    const box=measure.getBoundingClientRect(), v=view.getBoundingClientRect();
    if (box.left<v.left-1 || box.right>v.right+1) view.scrollLeft=second?view.scrollWidth:0;
    updateLabel();
  }
  view.onscroll=updateLabel;
  new ResizeObserver(reveal).observe(view);
  return reveal;
}
