// Attach controls to the current formation only. Moving a piece never mutates
// the campaign. A drop, two taps, or an arrow all request the same preview.
export function bindMovement(files, instruction, previewPair) {
  const pieces=[...files.querySelectorAll('.regiment')];
  const prompt=instruction.innerHTML;
  let picked=-1, drag=null;
  function highlight(index) {
    picked=index;
    pieces.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===index));
      button.classList.toggle('neighbor',index>=0 && Math.abs(i-index)===1);
    });
    if (index<0) instruction.innerHTML=prompt;
    else instruction.textContent='Choose a highlighted neighbor';
  }
  function tap(i) {
    if (picked>=0 && Math.abs(i-picked)===1) previewPair(Math.min(i,picked));
    else highlight(picked===i?-1:i);
  }
  function stop() {
    const { piece }=drag;
    piece.classList.remove('lifted');
    piece.style.removeProperty('transform');
    for (const b of pieces) b.classList.remove('destination');
    drag=null;
  }
  function target(event) {
    const { index }=drag;
    for (const i of [index-1,index+1]) {
      const rect=pieces[i]?.getBoundingClientRect();
      if (rect && event.clientY>=rect.top && event.clientY<=rect.bottom &&
          event.clientX>=rect.left && event.clientX<=rect.right) return i;
    }
    return -1;
  }
  pieces.forEach((piece,index)=>{
    piece.addEventListener('click',()=>tap(index));
    piece.addEventListener('keydown',event=>{
      if (event.key==='Escape') highlight(-1);
    });
    piece.addEventListener('pointerdown',event=>{
      if (!event.isPrimary || event.button!==0 || drag) return;
      piece.setPointerCapture(event.pointerId);
      drag={ piece,index,origin:event.clientY,id:event.pointerId,started:false };
    });
    piece.addEventListener('pointermove',event=>{
      if (drag?.id!==event.pointerId) return;
      const dy=event.clientY-drag.origin;
      if (!drag.started) {
        if (Math.abs(dy)<6) return;
        drag.started=true;
        highlight(index);
        instruction.textContent='Drop on a neighbor';
        piece.classList.add('lifted');
      }
      const limit=piece.offsetHeight*1.6;
      piece.style.transform=`translateY(${Math.min(limit,Math.max(-limit,dy))}px)`;
      const over=target(event);
      pieces.forEach((el,i)=>el.classList.toggle('destination',i===over));
    });
    piece.addEventListener('pointerup',event=>{
      if (drag?.id!==event.pointerId) return;
      const { started }=drag;
      const over=target(event);
      stop();
      if (!started) return;
      highlight(-1);
      // Some browsers send a synthetic click even after a long drag.
      if (over>=0) previewPair(Math.min(index,over));
      else {
        const suppress=e=>e.stopImmediatePropagation();
        piece.addEventListener('click',suppress,{capture:true,once:true});
        setTimeout(()=>piece.removeEventListener('click',suppress,true),0);
      }
    });
    piece.addEventListener('lostpointercapture',event=>{
      if (drag?.id!==event.pointerId) return;
      stop();
      highlight(-1);
    });
  });
}
