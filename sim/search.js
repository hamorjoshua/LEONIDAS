// Offline diagnosis only. No results from this search go to a player.
// Keep several candidate histories, pruning at a fixed width after each turn.
import { active, applyOrder, distance, forecast, orders, won } from './campaign.js';

// Hard cases receive additional passes favoring a feasible crossing or
// preservation of the guard. Each pass starts from the original position.
function alternative(t,mode) {
  let power=0;
  for (const i of t.road) power+=t.strength[i]-1;
  for (const i of t.ready) power+=t.strength[i]-1;
  for (const p of t.posted) power+=t.strength[p.id]-1;
  const ferry=t.pontoon ? 1 : t.posted.some(p=>p.job==='pontoon') ? 0.85 : 0;
  const slack=t.map.deadline-t.turn-4-distance(t)/2.7;
  const value=6*active(t) + 9*t.safe.length + 3*power - 3*t.lost.length +
    2.5*t.works + 1.8*t.delay + 3*t.guns + 7*t.grace + 2*Number(t.party>=0);
  if (mode==='ferry') {
    return value + 26*ferry - distance(t) + 2*Math.min(slack,0);
  }
  if (mode==='guard') {
    return value + 5*ferry + 3*power + 3*t.works + t.ready.length -
      0.5*distance(t) - 1.6*t.hp.reduce((a,b)=>a+b,0) + Math.min(slack,0);
  }
  throw Error('Unknown search mode');
}

function rank(t) {
  if (t.leg===3) {
    return 500 + 10*t.safe.length + active(t) + 6*t.grace + t.works;
  }
  const d=distance(t);
  const slack=t.map.deadline-t.turn-3-d/2.6;
  let equipment=0, train=0;
  for (const id of t.road) equipment+=t.strength[id]-1;
  for (const id of t.ready) equipment+=t.strength[id]-1;
  for (const p of t.posted) if (p.job==='march') train+=p.due-t.turn;
  const hp=t.hp.reduce((a,b)=>a+b,0);
  return 4*active(t) - 4*t.lost.length + 2*equipment - d - 0.55*hp +
    2*t.works + t.delay + 0.7*t.ready.length + 0.8*train + 3*Number(t.pontoon) +
    3*Math.min(slack,0);
}

function key(t) {
  // States in a frontier share their turn and immutable scenario. The past
  // number of steps is descriptive only. Ordered queues are significant.
  return [t.leg,t.route,t.left,t.road,t.ready,t.reserve,
    t.posted.map(p=>p.id+'-'+p.job+'-'+p.due),t.scattered,t.lost,t.safe,t.strength,
    t.foes,t.hp,t.delay,t.works,+t.kitSpent,+t.pontoon,t.grace,t.guns,t.tools,t.party,t.bridgeTurn].join('|');
}

export function search(start,width,mode) {
  let frontier=[{s:start}], trimmed=false;
  while (frontier.length) {
    const kept=new Map();
    for (const p of frontier) {
      for (const f of forecast(p.s)) {
        for (const order of orders(p.s,f)) {
          const t=applyOrder(p.s,f,order);
          if (won(t)) {
            const line=[order];
            for (let k=p;k.order;k=k.prev) line.push(k.order);
            return {line:line.reverse(),trimmed};
          }
          if (t.result || t.lost.length>5 || (t.leg===3 && active(t)+t.safe.length<7)) continue;
          const id=key(t);
          if (!kept.has(id)) kept.set(id,{s:t,order,prev:p,rank:mode ? alternative(t,mode) : rank(t)});
        }
      }
    }
    if (kept.size>width) trimmed=true;
    frontier=Array.from(kept.values()).sort((a,b)=>b.rank-a.rank).slice(0,width);
  }
  return {line:null,trimmed};
}
