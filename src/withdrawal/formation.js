import { actions, contact, distance } from './campaign.js';
import { canMove, moveUnit } from './lines.js';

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
  return { f,orders,line:s.column,slots:s.slots };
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

export function formationPlan(s,route,move=null) {
  const base=forecast(s,route);
  return compare(base,move===null ? base : forecast(moveUnit(s,move),route));
}

// Each possible drop replaces the proposal. Never chain moves or advance
// the campaign while the player is comparing the same regiment's options.
export function destinations(s,route,from) {
  const base=forecast(s,route);
  return s.slots.map((_,to)=>canMove(s.slots,from,to)
    ? compare(base,forecast(moveUnit(s,{from,to}),route))
    : null);
}
