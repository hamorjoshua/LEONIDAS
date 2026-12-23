import { generate, ground } from './scenario.js';
import { bridgeOrders, crossRiver } from './bridge.js';

export function initial(game) {
  const map = typeof game === 'number' ? generate(game) : game;
  return {
    map, turn: 0, leg: 0, route: -1, left: map.loads[0], work: 0,
    road: map.roster.map((_,i) => i), ready: [], reserve: -1, posted: [],
    scattered: [], lost: [], safe: [], strength: map.strength.slice(),
    foes: map.enemy.map((_,i) => i), hp: map.enemy.map(e => e.hp),
    delay: map.headStart, works: 0, kitSpent: false, pontoon: false,
    guns: 0, tools: 0, party: -1, grace: 0, bridgeTurn: 0, result: null,
  };
}

export const active = s => 12 - s.scattered.length - s.lost.length - s.safe.length;
export const won = s => s.result === 'withdrawn' && s.safe.length >= 7;
export const distance = s => {
  let n = s.left;
  for (let i = s.leg + 1; i < s.map.loads.length; i++) n += s.map.loads[i];
  return n;
};
const value = (s, ids) => ids.reduce((v,i) => v + s.strength[i], 0);

function pressure(s, id, land) {
  const e = s.map.enemy[id], type = e.kind;
  const rain = s.map.weather === 'rain', fog = s.map.weather === 'fog';
  let power = e.force - (e.hp - s.hp[id]);
  if (type === 'battery') power += land.guns - Number(rain || fog);
  if (type === 'cavalry') power += land.horse - Number(rain);
  if (type === 'flank') power += land.flank + Number(fog);
  if (type === 'screen') power += Number(s.scattered.length >= 3);
  return Math.max(1, power);
}

// Commanders move a contingent up its own column. They cannot reach a distant
// gun train at will. Damage, available formations and the ground affect choices.
function selectEnemy(s, land) {
  const profile = s.map.commander;
  const reach = profile === 'Manoeuvrist' ? 4 : 3;
  let best = -Infinity, pick = 0;
  for (let i = 0; i < Math.min(reach, s.foes.length); i++) {
    const id = s.foes[i], e = s.map.enemy[id], kind = e.kind;
    const attack = pressure(s,id,land);
    let bid = 0;
    if (profile === 'Pursuer') bid = 2 * attack - 3 * e.interval + 2 * (kind === 'cavalry');
    if (profile === 'Methodical') bid = 2 * attack + 2 * (kind === 'battery' || kind === 'infantry');
    if (profile === 'Manoeuvrist') bid = attack + (kind === 'flank' ? 5 + s.posted.length : 0) - e.interval;
    if (profile === 'Opportunist') bid = attack - e.interval + (s.scattered.length && kind === 'cavalry' ? 7 : 0)
      + (s.ready.length < 2 && kind === 'screen' ? 3 : 0);
    if (profile === 'Cautious') bid = attack + 2 * s.hp[id] - (s.works && kind === 'infantry' ? 4 : 0);
    bid -= i * 1.65;
    if (bid > best) { best = bid; pick = i; }
  }
  return pick;
}

function approach(s, terrain) {
  const { commander, weather } = s.map;
  const land = ground[terrain], index = selectEnemy(s,land);
  const id = s.foes[index], e = s.map.enemy[id];
  let arrival = e.interval;
  let power = pressure(s,id,land);
  // A swift pursuer and low visibility shorten the same warning window.
  // Fog obscures the column from both sides. A delay earned by the player
  // is applied after the floor, so it cannot disappear under both penalties.
  const swift = commander==='Pursuer' && e.kind!=='battery';
  const flank = commander==='Manoeuvrist' && e.kind==='flank';
  const obscured = weather==='fog' && e.kind!=='battery';
  if (swift || flank || obscured) arrival--;
  if (commander === 'Methodical') { arrival++; power++; }
  if (commander === 'Cautious' && (s.works || s.ready.length >= 2)) {
    arrival++; power++;
  }
  if (weather === 'rain' && e.kind === 'battery') arrival++;
  // Enemy columns converge on the bridge. Every other wave brings
  // another point of fire up to the river, including after a free wave.
  if (terrain==='bridge') power+=Math.min(3, Math.floor((s.turn-s.bridgeTurn)/2));
  const cover = land.cover + (s.works ? 2 : 0);
  // A head start supplies the opening window. In later engagements,
  // earned delays are added on top of the warning rather than absorbed.
  if (!s.turn) arrival+=s.delay;
  const floor = s.route<0 ? Math.max(1,2-s.ready.length) : 1;
  return { index, id, kind: e.kind, arrival: Math.max(floor,arrival)+(s.turn ? s.delay : 0),
    power: Math.max(1, power - cover) };
}

function front(s, route) {
  const path = s.leg === 3 ? {type:'bridge',extra:0} : s.map.roads[s.leg][route];
  const { type, extra } = path;
  const enemy = approach(s,type);
  const capacity = ground[type].width;
  const arrived = Math.max(0,Math.min(capacity - s.ready.length, s.leg===3 ? capacity : enemy.arrival, s.road.length));
  const ready = s.ready.slice(0,capacity).concat(s.road.slice(0,arrived));
  return { ...enemy, route, type, extra: s.route < 0 ? extra : 0,
    capacity, arrived, ready, defence: value(s,ready) };
}

export function forecast(s) {
  if (s.result) return [];
  if (s.leg === 3 || s.route >= 0) return [front(s,s.route)];
  return [front(s,0),front(s,1)];
}

// A command batches the routine arrival of the rear guard and payment of the
// attack. It commits a concrete formation to duty, leaving the rest to defend.
export function orders(s, f, individual = false) {
  const out = [];
  const add = (op, unit = -1, target = -1) => out.push({route:f.route, op, unit, target});
  if (s.leg === 3) return bridgeOrders(s,f);
  add('stand');
  if (s.guns>0) add('volley');
  if (s.road.length > f.arrived && f.ready.length < f.capacity) add('delay');
  if (f.ready.length && s.road.length > f.arrived) add('yield');
  const convoy = s.posted.filter(p=>p.job==='march').length;
  const chosen = new Set();
  // Equally strong formations of the same arm have identical powers.
  for (const i of f.ready) {
    const arm = s.map.roster[i], key = arm + s.strength[i] + Boolean(s.tools & (1<<i));
    if (!individual && chosen.has(key)) continue;
    chosen.add(key);
    if (convoy < 2) add('march',i);
    if (s.reserve < 0) add('reserve',i);
    if (arm === 'grenadiers') {
      add('sortie',i);
      add('counter',i);
    }
    // Tools let a second arm build or demolish on a subsequent stretch.
    // Only pioneers can fit a new set of tools or assemble the ferry.
    if (!s.kitSpent && (arm==='pioneers' || (s.tools & (1<<i)))) {
      add('burn',i);
      if (!s.works) add('works',i);
    }
    if (arm === 'pioneers' && !s.kitSpent) {
      if (!s.pontoon && s.left > 3 && !s.posted.some(p=>p.job==='pontoon')) add('pontoon',i);
      for (const j of f.ready) if (j !== i && s.strength[j] < 3 && !(s.tools & (1<<j))) add('equip',i,j);
    }
    if (arm === 'horse') {
      add('scout',i);
      if (s.foes.length > 1) add('raid',i,s.foes.find(id=>id!==f.id));
    }
    if (arm === 'line' && s.scattered.length) add('rally',i);
  }
  return out;
}

export const legalOrders = (s,individual=false) => forecast(s).flatMap(f=>orders(s,f,individual));

function copy(s) {
  return { ...s, road:s.road.slice(), ready:s.ready.slice(), posted:s.posted.slice(),
    scattered:s.scattered.slice(), lost:s.lost.slice(), safe:s.safe.slice(),
    foes:s.foes.slice(), hp:s.hp.slice(), strength:s.strength.slice() };
}

function release(t) {
  if (t.reserve >= 0) { t.road.push(t.reserve); t.reserve = -1; }
  for (const p of t.posted) t.road.push(p.id);
  t.posted = [];
}

function finish(t, result) {
  release(t);
  t.lost.push(...t.scattered,...t.ready,...t.road);
  t.scattered = []; t.road = []; t.ready = [];
  t.result = result;
  return t;
}

function routEnemy(t) {
  release(t);
  t.safe.push(...t.ready,...t.road);
  t.ready = []; t.road = []; t.leg = 3; t.left = 0;
  return finish(t,'withdrawn');
}

function moveToBack(t, id) {
  const k = t.foes.indexOf(id);
  if (k >= 0) t.foes.push(t.foes.splice(k,1)[0]);
}

// Internal fast path for search. Public/replayed commands use step(), below.
// A caller supplies a forecast and an order produced for that same position.
export function applyOrder(s, f, a, log) {
  const t = copy(s);
  t.turn++;
  t.ready = f.ready.slice();
  t.road.splice(0,f.arrived,...s.ready.slice(f.capacity));
  t.route = f.route;
  t.delay = 0;
  t.works = Math.max(0,s.works-1);
  if (s.leg === 3) return crossRiver(s,t,a,f,log,finish);
  t.left += f.extra;
  const { unit:i, op, target } = a;
  const { map } = t;
  const str = t.strength[i];
  const engaged = [];
  const deploy = id => t.ready.splice(t.ready.indexOf(id),1);
  const detach = (job,n) => t.posted.push({id:i,job,due:s.turn+n+1});
  let force = f.power, blocks = 0;
  let advance = 1 + s.posted.filter(p=>p.job==='march').length;
  if (map.train === 'baggage' && f.type === 'plain') advance++;
  if (i >= 0) deploy(i);
  if (op==='works' || op==='burn' || op==='equip' || op==='pontoon') t.kitSpent=true;
  switch (op) {
    case 'stand': break;
    case 'volley': t.guns--; blocks=3; break;
    case 'delay': t.ready.push(t.road.shift()); force++; break;
    case 'yield': force++; advance++; break;
    case 'march': detach(op,2); advance++; break;
    case 'reserve': t.reserve = i; break;
    case 'sortie': advance += 2 * str; engaged.push(i); break;
    case 'counter':
      t.hp[f.id] = Math.max(0,t.hp[f.id] - str - Number(f.kind==='cavalry'));
      force = t.hp[f.id] ? Math.max(0,force-str) : 0;
      engaged.push(i); break;
    case 'burn':
      blocks = (f.type === 'ford' || f.type === 'causeway') ? 5 : 3;
      t.delay = 2;
      t.lost.push(...t.scattered); t.scattered = [];
      engaged.push(i); break;
    case 'works': detach(op,1); t.works = f.type === 'village' ? 4 : 3; break;
    case 'pontoon': detach(op,2); break;
    case 'equip':
      // The pioneer issues tools and leaves. The receiving formation
      // holds immediately and can also wire the bridge later.
      t.tools |= 1 << target;
      t.strength[target]++;
      engaged.push(i);
      break;
    case 'scout':
      t.delay = 2;
      if (t.foes.length > 1) moveToBack(t,t.foes.find(id=>id!==f.id));
      // Bring the strongest of the next three formations forward.
      if (t.road.length) {
        let k = 0;
        for (let j=1; j<Math.min(3,t.road.length); j++) {
          if (t.strength[t.road[j]] > t.strength[t.road[k]]) k=j;
        }
        t.road.unshift(t.road.splice(k,1)[0]);
      }
      engaged.push(i); break;
    case 'raid':
      t.hp[target] = Math.max(0,t.hp[target]-str-Number(map.enemy[target].kind==='battery'));
      if (!t.hp[target]) t.foes.splice(t.foes.indexOf(target),1);
      else moveToBack(t,target);
      detach(op,1); break;
    case 'rally':
      for (const id of t.scattered.splice(0,str + Number(map.train==='hospital'))) {
        t.strength[id]=1; t.road.push(id);
      }
      engaged.push(i); break;
    default: throw Error('Unknown order');
  }

  const killed = !t.hp[f.id];
  if (killed) t.foes.splice(t.foes.indexOf(f.id),1);
  else moveToBack(t,f.id);
  let need = force - blocks;
  // Snapshot the line before defenders rotate out. The map uses the same
  // assignments, tools, counterattack and battery effects as resolution.
  if (log) log.contact={attack:Math.max(0,need),line:t.ready.slice(),defence:value(t,t.ready)};
  if (s.reserve >= 0 && need > value(t,t.ready)) {
    if (log) {
      log.contact.line.push(s.reserve);
      log.contact.defence+=t.strength[s.reserve];
    }
    need -= t.strength[s.reserve]; engaged.push(s.reserve); t.reserve = -1;
  }
  // A reserve intervenes before payment. A detachment can never pay twice.
  // A manual selection is a subset, never a way to rearrange the column.
  const start=engaged.length;
  if (a.defenders!==undefined) {
    const ids=a.defenders;
    if (!Array.isArray(ids) || ids.length>t.ready.length || need<=0)
      throw Error('Invalid defence');
    const paid=t.ready.filter(id=>ids.includes(id));
    if (paid.length!==ids.length || paid.some((id,k)=>id!==ids[k]))
      throw Error('Defenders must be in line order');
    need-=value(t,paid);
    if (need>0 && paid.length<t.ready.length) throw Error('Incomplete defence');
    t.ready=t.ready.filter(id=>!ids.includes(id));
    engaged.push(...paid);
  } else {
    while (need > 0 && t.ready.length) {
      const id = t.ready.shift();
      need -= t.strength[id];
      engaged.push(id);
    }
  }
  if (log) log.defenders=engaged.slice(start);
  // The queue wraps. Shortfalls can reach even the regiment just committed.
  t.road.push(...engaged);
  const broke = need > 0;
  if (!broke) advance++;
  if (broke && f.kind === 'flank') {
    if (t.posted.length) t.lost.push(t.posted.shift().id);
    else advance = Math.max(0,advance-1);
  }
  if (broke && (f.kind==='cavalry' || map.commander==='Opportunist') && t.scattered.length) {
    t.lost.push(t.scattered.shift());
  }
  let overrun = 0;
  const reformed=[];
  while (need > 0 && t.road.length) {
    const id = t.road.shift();
    need -= t.strength[id];
    // Entrenching tools can be abandoned to keep a formation together.
    // Remove only the equipment bonus. A spent set cannot rig the span.
    if (t.tools & (1 << id)) {
      t.tools &= ~(1 << id);
      t.strength[id]--;
      reformed.push(id);
      if (log) (log.discarded??=[]).push(id);
    } else t.scattered.push(id);
    overrun++;
  }
  t.road.push(...reformed);
  // Recoil can carry the column past an attack before it deploys. That
  // contingent has to come back up the road, the original stack's key trade.
  if (overrun && t.foes.length > 1) {
    const next = t.foes[0];
    if (overrun >= map.enemy[next].interval) {
      moveToBack(t,next); t.delay++;
      if (log) log.bypassed = next;
    }
  }
  if (log) Object.assign(log,{broke,overrun,advance,killed});
  t.posted = t.posted.filter(p=>{
    if (p.due > t.turn) return true;
    if (p.job === 'pontoon') t.pontoon = true;
    t.road.push(p.id); return false;
  });
  t.work += advance;
  t.left -= advance;
  // A completed direct road delivers one battery to the next position.
  // On the covered lane one scattered formation can catch the column.
  if (t.left<=0) {
    if (t.route===0) {
      t.guns=1;
      if (log) log.gunDelivered=true;
    } else if (t.scattered.length) {
      const id=t.scattered.shift();
      t.strength[id]=1;
      t.road.push(id);
      if (log) log.rejoined=id;
    }
  }
  if (need > 0 || active(t)<4) return finish(t,'routed');
  if (!t.foes.length) return routEnemy(t);
  if (t.turn >= map.deadline) return finish(t,'overtaken');
  if (t.left <= 0) {
    t.leg++;
    t.route = -1;
    t.kitSpent = false;
    if (t.leg === 3) {
      t.left=0; t.bridgeTurn=t.turn;
      t.grace=Number(!broke && advance>=3);
      release(t);
    } else t.left += map.loads[t.leg];
  }
  return t;
}

export function step(s,a,log,individual=false) {
  for (const f of forecast(s)) {
    if (f.route !== a.route) continue;
    const legal = orders(s,f,individual).find(x=>x.op===a.op && x.unit===a.unit && x.target===a.target);
    if (!legal) break;
    if (a.defenders!==undefined) {
      if (!individual || s.leg===3) throw Error('Manual defence unavailable');
      legal.defenders=a.defenders;
    }
    return applyOrder(s,f,legal,log);
  }
  throw Error('Illegal order '+JSON.stringify(a));
}
