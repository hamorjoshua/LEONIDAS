import { actions } from './campaign.js';
import { destinations } from './formation.js';

// Flag meaningful destinations even on touchscreens without a hover state.
function effect(plan) {
  const changes=plan.differences.filter(d=>d.change!=='same');
  if (!changes.length) return plan.base.f.pressure===plan.selected.f.pressure ? '' : 'Attack';
  if (changes.length>1) return changes.every(d=>d.change==='new') ? `+${changes.length} orders` : 'Orders';
  const {op,change}=changes[0];
  return (change==='new'?'+ ':change==='lost'?'− ':'')+actions[op];
}

export function bindMovement(files,instruction,{s,route,move,showHand,propose}) {
  const cells=[...files.querySelectorAll('.position')];
  const prompt=instruction.textContent;
  let picked=-1, choices=[], hovering=-1, drag=null;
  // The regiment can be picked up again after a drop. Its range and all
  // subsequent comparisons still start at its original location.
  const current=()=>move?.to ?? picked;
  function aim(i) {
    const to=choices[i] && i!==current() ? i : -1;
    if (to===hovering) return;
    cells[hovering]?.classList.remove('destination');
    hovering=to;
    cells[to]?.classList.add('destination');
    showHand(choices[to] ?? null);
  }
  function select(from) {
    aim(-1);
    picked=from;
    choices=from<0 ? [] : destinations(s,route,from);
    let hasGap=false, hasSwap=false;
    cells.forEach((cell,i)=>{
      const allowed=!!choices[i] && i!==current();
      const gap=cell.classList.contains('gap');
      cell.disabled=from<0 ? gap : !allowed && i!==current();
      cell.classList.toggle('reachable',allowed);
      if (!gap) cell.setAttribute('aria-pressed',String(i===current()));
      else if (!cell.classList.contains('vacated')) cell.querySelector('b').textContent=allowed?'Move here':'Gap';
      if (allowed) {
        hasGap ||= gap;
        hasSwap ||= !gap;
        const unit=cells[current()].dataset.unit;
        // The badges compare against the original line, so hide them once
        // the proposed move is on the board.
        const hint=!move && effect(choices[i]);
        if (hint) cell.dataset.effect=hint;
        else delete cell.dataset.effect;
        cell.setAttribute('aria-description',gap?`Move the ${unit} here`:`Swap with the ${unit}`);
      } else {
        delete cell.dataset.effect;
        cell.removeAttribute('aria-description');
      }
    });
    instruction.textContent=move || from<0 ? prompt : hasGap && hasSwap ? 'Tap a regiment to swap or a gap to move' :
      hasSwap ? 'Tap another regiment to swap places' : 'Tap a highlighted gap to move';
  }
  function target(x,y) {
    const cell=document.elementFromPoint(x,y)?.closest('.position');
    const to=cells.indexOf(cell);
    return choices[to] && to!==current() ? to : -1;
  }
  function stop() {
    const {piece}=drag;
    piece.classList.remove('lifted');
    piece.style.removeProperty('transform');
    drag=null;
    aim(-1);
  }
  function cancel() {
    if (drag) stop();
    if (move) propose(null);
    else select(-1);
  }
  files.addEventListener('keydown',event=>{
    if (event.key==='Escape') cancel();
  });
  cells.forEach((piece,i)=>{
    piece.addEventListener('pointerenter',event=>{
      if (!move && !drag && event.pointerType!=='touch') aim(i);
    });
    piece.addEventListener('pointerleave',()=>{
      if (!drag && hovering===i) aim(-1);
    });
    piece.addEventListener('focus',()=>{
      if (!drag && piece.matches(':focus-visible')) aim(i);
    });
    piece.addEventListener('blur',()=>{
      if (!drag && hovering===i) aim(-1);
    });
    piece.addEventListener('click',()=>{
      if (i===current()) cancel();
      else if (choices[i]) propose({from:picked,to:i});
      else if (picked<0 && s.slots[i]!==null) select(i);
    });
    if (piece.classList.contains('gap') || (move && i!==move.to)) return;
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
        if (!move) select(i);
        instruction.textContent='Slide between positions to compare orders';
        piece.classList.add('lifted');
      }
      piece.style.transform=`translate(${dx}px,${dy}px)`;
      aim(target(event.clientX,event.clientY));
    });
    piece.addEventListener('pointerup',event=>{
      if (drag?.id!==event.pointerId) return;
      const {started}=drag;
      const to=target(event.clientX,event.clientY);
      stop();
      if (!started) return;
      if (to>=0) propose({from:picked,to});
      else {
        if (!move) select(-1);
        else instruction.textContent=prompt;
        // Suppress the click after an invalid drop, but allow the next tap.
        const suppress=e=>e.stopImmediatePropagation();
        piece.addEventListener('click',suppress,{capture:true,once:true});
        setTimeout(()=>piece.removeEventListener('click',suppress,true),0);
      }
    });
    piece.addEventListener('lostpointercapture',event=>{
      if (drag?.id!==event.pointerId) return;
      stop();
      if (!move) select(-1);
      else instruction.textContent=prompt;
    });
  });
  if (move) select(move.from);
}
