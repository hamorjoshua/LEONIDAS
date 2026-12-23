import { canMove } from './lines.js';

// Tap or drag to a gap to move, or to another regiment to swap places.
export function bindMovement(files,instruction,slots,previewMove) {
  const cells=[...files.querySelectorAll('.position')];
  const prompt=instruction.textContent;
  let picked=-1, drag=null;
  function select(from) {
    picked=from;
    let hasGap=false, hasSwap=false;
    cells.forEach((cell,i)=>{
      const allowed=canMove(slots,from,i);
      const gap=slots[i]===null;
      cell.disabled=gap ? !allowed : from>=0 && i!==from && !allowed;
      cell.classList.toggle('reachable',allowed);
      if (gap) cell.querySelector('b').textContent=allowed?'Move here':'Gap';
      else cell.setAttribute('aria-pressed',String(i===from));
      if (allowed) {
        hasGap ||= gap;
        hasSwap ||= !gap;
        const unit=cells[from].dataset.unit;
        cell.setAttribute('aria-description',gap?`Move the ${unit} here`:`Swap with the ${unit}`);
      } else {
        cell.removeAttribute('aria-description');
      }
    });
    instruction.textContent=from<0 ? prompt : hasGap && hasSwap ? 'Tap a regiment to swap or a gap to move' :
      hasSwap ? 'Tap another regiment to swap places' : 'Tap a highlighted gap to move';
  }
  function target(x,y) {
    const cell=document.elementFromPoint(x,y)?.closest('.position');
    const to=cells.indexOf(cell);
    return canMove(slots,picked,to)?to:-1;
  }
  function stop() {
    const {piece}=drag;
    piece.classList.remove('lifted');
    piece.style.removeProperty('transform');
    cells.forEach(c=>c.classList.remove('destination'));
    drag=null;
  }
  cells.forEach((piece,i)=>{
    piece.addEventListener('keydown',event=>{
      if (event.key==='Escape') select(-1);
    });
    piece.addEventListener('click',()=>{
      if (canMove(slots,picked,i)) previewMove({from:picked,to:i});
      else if (slots[i]!==null) select(picked===i?-1:i);
    });
    if (slots[i]===null) return;
    piece.addEventListener('pointerdown',event=>{
      if (piece.disabled || !event.isPrimary || event.button!==0 || drag) return;
      piece.setPointerCapture(event.pointerId);
      drag={piece,x:event.clientX,y:event.clientY,id:event.pointerId,started:false};
    });
    piece.addEventListener('pointermove',event=>{
      if (drag?.id!==event.pointerId) return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if (!drag.started) {
        if (Math.hypot(dx,dy)<7) return;
        drag.started=true;
        select(i);
        piece.classList.add('lifted');
      }
      piece.style.transform=`translate(${dx}px,${dy}px)`;
      const to=target(event.clientX,event.clientY);
      cells.forEach((cell,index)=>cell.classList.toggle('destination',index===to));
    });
    piece.addEventListener('pointerup',event=>{
      if (drag?.id!==event.pointerId) return;
      const {started}=drag;
      const to=target(event.clientX,event.clientY);
      stop();
      if (!started) return;
      select(-1);
      if (to>=0) previewMove({from:i,to});
      else {
        // Suppress the click after an invalid drop, but allow the next tap.
        const suppress=e=>e.stopImmediatePropagation();
        piece.addEventListener('click',suppress,{capture:true,once:true});
        setTimeout(()=>piece.removeEventListener('click',suppress,true),0);
      }
    });
    piece.addEventListener('lostpointercapture',event=>{
      if (drag?.id!==event.pointerId) return;
      stop();
      select(-1);
    });
  });
}
