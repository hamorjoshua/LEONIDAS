import { initial, forecast, step, won, active } from './campaign.js';
import { choose, bridge, adaptive, locked, doctrines } from './players.js';

export function play(game, player, {trace=false, banned, check, horizon=3, bridgeDepth=3, keepCrew=true} = {}) {
  let s=initial(game);
  if (!Number.isInteger(horizon) || horizon<1 || horizon>12) throw Error('Planning horizon must be 1 to 12');
  const moves=[], uses={}, plans=[];
  const events={support:0,trained:0,improvised:0,discarded:0,rejoined:0,ferried:0,free:0,completed:0,toolWork:0};
  let previous=-1, opening=-1, switches=0, bypasses=0, low=12, crossings=0;
  const routes=[];
  let visited=0, roadOrders=0;
  while (!s.result) {
    if (s.turn>s.map.deadline) throw Error('Non-terminating campaign');
    const controller=player===locked ? (opening<0 ? adaptive : doctrines[opening]) : player;
    const c=s.leg===3 ? {...bridge(s,bridgeDepth,keepCrew),plan:previous,switchOrder:false}
      : choose(s,controller,previous,banned,horizon);
    if (s.turn===0) opening=c.plan;
    if (c.switchOrder) switches++;
    previous=c.plan;
    if (s.leg===3) crossings++;
    else if (c.plan>=0) visited |= 1<<c.plan;
    if (s.leg<3) { plans.push(c.plan); roadOrders++; }
    if (s.leg<3 && s.route<0) routes.push(c.order.route);
    const op=c.order.op;
    uses[op]=(uses[op]??0)+1;
    const log={};
    const t=step(s,c.order,log);
    if (log.support) events.support++;
    if (log.free) events.free++;
    if (log.trained===true) events.trained++;
    if (log.trained===false) events.improvised++;
    if (log.discarded) events.discarded+=log.discarded.length;
    if (log.rejoined!==undefined) events.rejoined++;
    if (log.ferry!==undefined) events.ferried++;
    if (t.pontoon && !s.pontoon) events.completed++;
    if ((op==='burn'||op==='works') && s.map.roster[c.order.unit]!=='pioneers') events.toolWork++;
    if (check) check(t,c.next,s,c.order);
    if (log.bypassed!==undefined) bypasses++;
    if (!t.result && t.leg<3) low=Math.min(low,active(t));
    if (trace) {
      const f=forecast(s).find(x=>x.route===c.order.route);
      moves.push({ turn:t.turn, leg:s.leg, terrain:f.type, foe:f.id, power:f.power, ready:f.ready,
        plan:s.leg===3?'Bridge':(doctrines[c.plan] ?? player), changed:c.switchOrder,
        projections:c.scores?.map(x=>Number(x.toFixed(2))),
        order:c.order, ...log, remaining:t.left, scattered:t.scattered, lost:t.lost,
        safe:t.safe, result:t.result });
    }
    s=t;
  }
  return {seed:s.map.seed, player, commander:s.map.commander, weather:s.map.weather,
    train:s.map.train, width:s.map.bridgeWidth, win:won(s), end:s.result, turn:s.turn,
    bridge:s.bridgeTurn, saved:s.safe.length, low, kills:s.map.enemy.length-s.foes.length,
    opening, switches, bypasses, visited, roadOrders, plans, uses, events, crossings, routes, moves};
}
