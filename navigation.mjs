const $=s=>document.querySelector(s);

export function initNavigation(focusMode) {
  const drawer=$('#drawer'), rail=$('#sidebar'), fold=$('#fold');
  const mobile=matchMedia('(max-width:1080px)');
  const narrow=matchMedia('(max-width:1319px)');
  let preference;
  try { preference=localStorage.getItem('fretboard.sidebar'); } catch {}
  for(const button of rail.querySelectorAll('button:has(span)')) {
    button.title=button.textContent;
    button.setAttribute('aria-label',button.title);
  }
  function placeAudio(){
    const top=mobile.matches || document.body.classList.contains('focus');
    if(top===$('#mobileHeader').contains($('#lvPanel')) && top===$('#mobileHeader').contains($('#masterVolume'))) return;
    if(top){
      $('#mobileHeader').append($('#lvPanel'),$('#masterVolume'));
    }else{
      rail.querySelector('nav').before($('#lvPanel'));
      $('#tools').prepend($('#masterVolume'));
    }
  }
  function layout() {
    if (drawer.open) drawer.close();
    if (mobile.matches) {
      drawer.append(rail);
    } else {
      drawer.after(rail);
    }
    placeAudio();
    const compact=!mobile.matches && (preference?preference==='compact':narrow.matches);
    document.body.classList.toggle('compact-nav',compact);
    fold.title=compact?'展开侧栏':'收起侧栏';
    fold.setAttribute('aria-label',fold.title);
    fold.setAttribute('aria-expanded',!compact);
  }
  fold.onclick=()=>{
    preference=document.body.classList.contains('compact-nav')?'expanded':'compact';
    try { localStorage.setItem('fretboard.sidebar',preference); } catch {}
    layout();
    fold.focus({preventScroll:true});
  };
  mobile.addEventListener('change',layout);
  narrow.addEventListener('change',layout);
  layout();
  $('#openMenu').onclick=()=>drawer.showModal();
  $('#closeMenu').onclick=()=>drawer.close();
  drawer.onclick=e=>{if(e.target===drawer) drawer.close();};
  $('#enterFocus').onclick=()=>{
    drawer.close();
    focusMode(true);
    ($('#practice').hidden?$('#exitFocus'):$('#focus')).focus({preventScroll:true});
  };
  $('#exitFocus').onclick=()=>focusMode(false);
  return {placeAudio,close(){if(drawer.open) drawer.close();}};
}
