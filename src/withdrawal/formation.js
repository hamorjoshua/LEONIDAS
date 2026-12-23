import { swap } from '../../sim/withdrawal/model.js';
import { actions, contact, distance } from './campaign.js';

// Quote the same default commitment and actual travel as the order buttons.
// Ask the pursuer again for each line, since changing the leader can change
// the enemy's decision as well as the player's legal orders.
function forecast(s,route) {
  const { f,options }=contact(s,route);
  const remaining=distance(s,route);
  const orders={};
  for (const { op,commit,loss,move } of options) {
    if (!orders[op] || commit>orders[op].commit) {
      orders[op]={ commit,loss,gain:Math.min(move,remaining) };
    }
  }
  return { f,orders,line:s.column };
}

export function formationPlan(s,route,exchange=-1) {
  const base=forecast(s,route);
  const selected=exchange<0 ? base : forecast(swap(s,exchange),route);
  const differences=[];
  for (const op of Object.keys(actions)) {
    const before=base.orders[op], after=selected.orders[op];
    if (!before && !after) continue;
    const change=!before?'new':!after?'lost':
      before.loss!==after.loss || before.gain!==after.gain || before.commit!==after.commit
        ? 'changed':'same';
    differences.push({ op,before,after,change });
  }

  // A suggestion always represents a single legal move from the saved line.
  // The player can also swap any pair deeper in the column to prepare later.
  const openings=[];
  if (exchange<0) {
    for (let i=0; i<Math.min(s.column.length-1,base.f.capacity); i++) {
      const next=forecast(swap(s,i),route);
      for (const [op,order] of Object.entries(next.orders)) {
        const old=base.orders[op];
        if (!old || order.loss<old.loss || order.gain>old.gain) {
          openings.push({index:i,op,order,old});
        }
      }
    }
  }
  return { base,selected,differences,openings };
}
