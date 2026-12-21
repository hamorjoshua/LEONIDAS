import { active, forecast, orders, applyOrder, distance, won } from './campaign.js';

// A fixed doctrine fixes priorities, never a script of card IDs. All plans
// can rally, change roads, take losses and exploit an undefended opportunity.
export const doctrines = ['Fighting retreat','Scorched earth','Forced march','Defence in depth','Counteroffensive'];
export const adaptive = 'Adaptive';
export const locked = 'Opening locked';
export const generalist = 'Generalist';
const profiles = [
  { speed:1, care:1, force:1, attrition:0.6,
    prefer:{ sortie:2, stand:1.1, reserve:1, rally:1.4, scout:0.8, delay:0.6 } },
  { speed:1, care:0.8, force:0.85, attrition:0.7,
    prefer:{ burn:5, scout:2.4, raid:1.3, yield:1.3, march:0.8 } },
  { speed:1.65, care:0.7, force:0.65, attrition:0.25,
    prefer:{ march:3, sortie:1.4, yield:0.6, pontoon:1.3 } },
  { speed:0.75, care:1.25, force:1.4, attrition:0.45,
    prefer:{ works:3.6, equip:2.4, pontoon:2, reserve:0.7, rally:0.9 } },
  { speed:0.75, care:0.95, force:0.8, attrition:1.55,
    prefer:{ counter:3.4, raid:2.4, equip:1.2, scout:0.5 } },
];
const neutral = {speed:1,care:1,force:1,attrition:0.8,prefer:{}};

function terminal(s) {
  if (s.result !== 'withdrawn') return -500 + s.safe.length;
  return (won(s) ? 500 : -170) + 12*s.safe.length;
}

// Each forecast must find a complete demolition sequence. A wave that
// leaves the span open at the horizon cannot be scored as a safe retreat.
// The forced last ferry after lighting the fuse needs no further decision.
export function bridge(s, depth=3, keepCrew=true) {
  if (s.result) return { saved:s.result==='withdrawn' ? s.safe.length : -1, finish:s.turn };
  const f=forecast(s)[0];
  const possible=orders(s,f);
  let best=null;
  for (let j=possible.length-1; j>=0; j--) {
    const a=possible[j];
    if (!keepCrew && a.op==='keep') continue;
    if (depth<=1 && a.op!=='light' && a.op!=='last') continue;
    const t=applyOrder(s,f,a);
    const r=bridge(t,depth-1,keepCrew);
    if (!best || r.saved>best.saved || (r.saved===best.saved && r.finish<best.finish)) {
      best={saved:r.saved,finish:r.finish,order:a,next:t};
    }
    if (best.saved===s.safe.length+active(s)) break;
  }
  return best;
}

function features(s) {
  // Every coefficient is in common units within a feature. Only attitude
  // toward those features and the explicit standing orders vary by doctrine.
  let power=0, posted=0, train=0, building=0, enemy=0;
  for (const i of s.ready) power+=s.strength[i]-1;
  for (const i of s.road) power+=s.strength[i]-1;
  if (s.reserve>=0) power+=s.strength[s.reserve]-1;
  for (const p of s.posted) {
    power+=s.strength[p.id]-1;
    posted+=p.due-s.turn;
    if (p.job==='march') train+=p.due-s.turn;
    if (p.job==='pontoon') building=1;
  }
  for (const i of s.foes) enemy+=s.hp[i];
  const n=active(s), d=distance(s);
  const slack=s.map.deadline-s.turn-4-d/2.6;
  const rush=Math.max(0,3-slack);
  return {
    time:-1.23*d - rush*1.5 + 0.98*Math.min(train,d),
    care:-s.lost.length*5 - s.scattered.length*2.3 - 3*Math.max(0,8-n),
    force:power*1.75 + Number(s.tools!==0)*0.9 + s.works*1.15 + s.delay*0.55 + s.ready.length*0.55
      + (s.reserve>=0 ? 0.8:0) + s.guns*1.0
      + (s.pontoon || building ? (s.map.bridgeWidth===2 ? 6 : 3.4) : 0) - posted*0.23,
    attrition:-0.8*enemy-0.75*s.foes.length,
  };
}

function rate(x,p) {
  return x.time*p.speed+x.care*p.care+x.force*p.force+x.attrition*p.attrition;
}

function options(s, banned) {
  const list=[];
  for (const f of forecast(s)) {
    if (banned && s.route<0 && s.leg<3 && banned.has(f.route===0?'directRoad':'detourRoad')) continue;
    for (const a of orders(s,f)) {
      if (banned?.has(a.op)) continue;
      const t = applyOrder(s,f,a);
      list.push({order:a,next:t,x:t.result ? null : features(t)});
    }
  }
  return list;
}

function take(list,p) {
  let best, high=-Infinity;
  for (const c of list) {
    const score = c.x === null ? terminal(c.next) : rate(c.x,p) + (p.prefer[c.order.op] ?? 0);
    if (score>high) { high=score; best=c; }
  }
  return best;
}

function outlook(s) {
  if (s.result) return terminal(s);
  if (s.leg===3) {
    const {saved}=bridge(s,3);
    // Never count a projected rescue as an actual result.
    return (saved>=7 ? 100 : -85) + saved*6 + s.map.deadline - s.turn;
  }
  const next = forecast(s);
  let gap = Infinity;
  for (const f of next) gap = Math.min(gap,f.power-f.defence);
  return rate(features(s),neutral) - 1.5*Math.max(0,gap);
}

export function choose(s, player, previous = -1, banned, horizon=3) {
  if (s.result) throw Error('Cannot plan past a final position');
  if (s.leg===3) return { ...bridge(s,3), plan:previous, switchOrder:false };
  const list=options(s,banned);
  if (player!==adaptive && player!==generalist) {
    const plan=doctrines.indexOf(player);
    if (plan<0) throw Error('Unknown policy '+player);
    return { ...take(list,profiles[plan]), plan, switchOrder:false };
  }
  // A matched search control uses the same evaluator, information and
  // horizon. Its five best immediate orders all follow one neutral policy.
  const neutralRoots=player===generalist ? list.slice().sort((a,b)=>{
    const v = c => c.x===null ? terminal(c.next) : rate(c.x,neutral);
    return v(b)-v(a);
  }).slice(0,profiles.length) : null;
  // Receding horizon. Project each staff plan from this position, for
  // the chosen horizon, with fresh decisions after each contact.
  // No completed games, future results from the benchmark or seed lookup.
  const candidates=[], scores=[];
  for (let k=0; k<(neutralRoots || profiles).length; k++) {
    const p=neutralRoots ? neutral : profiles[k];
    const first=neutralRoots ? neutralRoots[k] : take(list,p);
    candidates.push(first);
    let t=first.next;
    let score=0;
    for (let j=0;j<horizon;j++) {
      if (t.result || t.leg===3 || j===horizon-1) { score+=outlook(t); break; }
      score+=0.10*rate(features(t),neutral);
      t=take(options(t,banned),p).next;
    }
    scores.push(score);
  }
  let plan=previous<0 ? 0 : previous;
  for (let k=0;k<scores.length;k++) if (scores[k]>scores[plan]+1e-8) plan=k;
  if (neutralRoots) return { ...candidates[plan], plan:-1, scores, switchOrder:false };
  // Ignore an advisory change that issues the identical order. Only count
  // switches that change what would actually have been done this turn.
  if (previous>=0 && candidates[plan]===candidates[previous]) plan=previous;
  return { ...candidates[plan], plan, scores, switchOrder:previous>=0 && plan!==previous };
}
