import { canMove } from './lines.js';

// One source and one empty destination. A tap and a drop use the same rule.
export function bindMovement(files,instruction,slots,previewMove) {
  const cells=[...files.querySelectorAll('.position')];
  const prompt=instruction.textContent;
  let picked=-1, drag=null;
  function select(from) {
    picked=from;
    cells.forEach((cell,i)=>{
      if (slots[i]!==null) {
        if (!cell.hasAttribute('data-blocked')) cell.setAttribute('aria-pressed',String(i===from));
      } else {
        const allowed=canMove(slots,from,i);
        cell.disabled=!allowed;
        cell.classList.toggle('reachable',allowed);
        cell.querySelector('b').textContent=allowed?'Move here':'Gap';
      }
    });
    instruction.textContent=from<0?prompt:`Move the ${cells[from].dataset.unit} to a lit gap`;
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
    if (slots[i]===null) {
      piece.addEventListener('click',()=>{
        if (canMove(slots,picked,i)) previewMove({from:picked,to:i});
      });
      return;
    }
    if (piece.hasAttribute('data-blocked')) {
      piece.addEventListener('click',()=>{
        select(-1);
        instruction.textContent=`No gap within one line of the ${piece.dataset.unit}`;
      });
      return;
    }
    piece.addEventListener('click',()=>select(picked===i?-1:i));
    piece.addEventListener('pointerdown',event=>{
      if (!event.isPrimary || event.button!==0 || drag) return;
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
