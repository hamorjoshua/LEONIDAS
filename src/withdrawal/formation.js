import { actions, contact, distance } from './campaign.js';
import { canMove, moveUnit } from './lines.js';
import { obstacle } from './requirements.js';

// Use the same commitment, travel cap and enemy decision as the order screen.
function forecast(s,route) {
  const { f,options }=contact(s,route);
  const remaining=distance(s,route);
  const orders={};
  for (const { op,commit,loss,move } of options) {
    if (!orders[op] || commit>orders[op].commit) {
      orders[op]={ commit,loss,gain:Math.min(move,remaining) };
    }
  }
  const locks={};
  for (const op of Object.keys(actions)) if (!orders[op]) locks[op]=obstacle(s,f,op);
  // Gaps leave reserves open to a withdrawal beyond the troops in contact.
  const exposed=f.capacity ? Math.max(0,orders.withdraw.loss-f.capacity) : 0;
  return { f,orders,locks,exposed,line:s.column,slots:s.slots };
}

function compare(base,selected) {
  const differences=[];
  for (const op of Object.keys(actions)) {
    const before=base.orders[op], after=selected.orders[op];
    if (!before && !after) continue;
    const change=!before?'new':!after?'lost':
      before.loss!==after.loss || before.gain!==after.gain || before.commit!==after.commit
        ? 'changed':'same';
    differences.push({ op,before,after,change });
  }
  return { base,selected,differences };
}

export function compareFormations(before,after,route) {
  const base=forecast(before,route);
  return compare(base,before===after ? base : forecast(after,route));
}

export function formationPlan(s,route,move=null) {
  return compareFormations(s,moveUnit(s,move),route);
}

// Compare each possible drop to the current draft, including prior moves.
export function destinations(s,route,from,moved) {
  const base=forecast(s,route);
  return s.slots.map((_,to)=>canMove(s.slots,from,to,moved)
    ? compare(base,forecast(moveUnit(s,{from,to}),route))
    : null);
}

// Every order that one more move would add to the hand, cheapest first. A swap
// can be made from either end, so credit the regiment that comes forward.
export function unlocks(s,route,moved) {
  const found=[];
  s.slots.forEach((unit,from)=>{
    if (unit===null || moved?.has(unit)) return;
    destinations(s,route,from,moved).forEach((plan,to)=>{
      if (!plan || (s.slots[to]!==null && to>from)) return;
      for (const { op,after,change } of plan.differences)
        if (change==='new') found.push({ op,unit,from,to,loss:after.loss,gain:after.gain });
    });
  });
  return found.sort((a,b)=>a.loss-b.loss || b.gain-a.gain);
}
