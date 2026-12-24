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

export function bindMovement(files,instruction,{s,route,moved,showHand,propose}) {
  const cells=[...files.querySelectorAll('.position')];
  const enabled=cells.map(cell=>!cell.disabled);
  const prompt=instruction.textContent;
  let picked=-1, choices=[], hovering=-1, drag=null;
  function aim(i) {
    const to=choices[i] ? i : -1;
    if (to===hovering) return;
    cells[hovering]?.classList.remove('destination');
    hovering=to;
    cells[to]?.classList.add('destination');
    showHand(choices[to] ?? null);
  }
  function select(from) {
    aim(-1);
    picked=from;
    files.classList.toggle('choosing',from>=0);
    choices=from<0 ? [] : destinations(s,route,from,moved);
    let hasGap=false, hasSwap=false;
    cells.forEach((cell,i)=>{
      const allowed=!!choices[i];
      const gap=cell.classList.contains('gap');
      cell.disabled=from<0 ? !enabled[i] : !allowed && i!==from;
      cell.classList.toggle('reachable',allowed);
      if (enabled[i]) cell.setAttribute('aria-pressed',String(i===from));
      if (gap) cell.querySelector('b').textContent=allowed?'Move here':'Gap';
      if (allowed) {
        hasGap ||= gap;
        hasSwap ||= !gap;
        const unit=cells[from].dataset.unit;
        const hint=effect(choices[i]);
        if (hint) cell.dataset.effect=hint;
        else delete cell.dataset.effect;
        cell.setAttribute('aria-description',gap?`Move the ${unit} here`:`Swap with the ${unit}`);
      } else {
        delete cell.dataset.effect;
        cell.removeAttribute('aria-description');
      }
    });
    instruction.textContent=from<0 ? prompt : hasGap && hasSwap ? 'Tap a regiment to swap or a gap to move' :
      hasSwap ? 'Tap another regiment to swap places' : 'Tap a highlighted gap to move';
  }
  function target(x,y) {
    const cell=document.elementFromPoint(x,y)?.closest('.position');
    const to=cells.indexOf(cell);
    return choices[to] ? to : -1;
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
    select(-1);
  }
  files.addEventListener('keydown',event=>{
    if (event.key==='Escape') cancel();
  });
  cells.forEach((piece,i)=>{
    piece.addEventListener('pointerenter',event=>{
      if (!drag && event.pointerType!=='touch') aim(i);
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
    function activate() {
      if (piece.disabled) return;
      if (i===picked) cancel();
      else if (choices[i]) propose({from:picked,to:i});
      else if (picked<0 && enabled[i]) select(i);
    }
    // Some browsers omit the synthesized click immediately after a drag.
    // Finish taps on release and ignore any duplicate pointer click, while
    // leaving keyboard and assistive activation intact.
    let handled=false;
    piece.addEventListener('click',event=>{
      if (!handled || event.detail===0) activate();
    });
    piece.addEventListener('pointerdown',event=>{
      if (piece.disabled || !event.isPrimary || event.button!==0 || drag) return;
      handled=false;
      piece.setPointerCapture(event.pointerId);
      drag={piece,x:event.clientX,y:event.clientY,id:event.pointerId,started:false};
    });
    piece.addEventListener('pointermove',event=>{
      if (drag?.id!==event.pointerId) return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if (!drag.started) {
        if (Math.hypot(dx,dy)<7) return;
        if (!enabled[i]) {
          handled=true;
          stop();
          return;
        }
        drag.started=true;
        select(i);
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
      if (!started) {
        if (event.pointerType==='touch') {
          handled=true;
          activate();
        }
        return;
      }
      handled=true;
      if (to>=0) propose({from:picked,to});
      else select(-1);
    });
    piece.addEventListener('lostpointercapture',event=>{
      if (drag?.id!==event.pointerId) return;
      stop();
      select(-1);
    });
  });
  // Start a suggested move exactly as if the player had tapped the regiment.
  return from=>{
    if (!enabled[from]) return;
    select(from);
    cells[from].focus({preventScroll:true});
  };
}
