// An independent rules experiment. Only the twelve starting arms come from
// the previous generator. All subsequent decisions use public information.
import { generate } from '../scenario.js';

export const land = {
  plain:   { friendly: 4, enemy: 4, extra: 0, speed: 3 },
  forest:  { friendly: 3, enemy: 2, extra: 1, speed: 2 },
  village: { friendly: 4, enemy: 2, extra: 1, speed: 2 },
  pass:    { friendly: 2, enemy: 1, extra: 2, speed: 2 },
  ford:    { friendly: 3, enemy: 2, extra: 2, speed: 2 },
  ridge:   { friendly: 4, enemy: 3, extra: 0, speed: 2 },
};

export function scenario(seed) {
  const arms = generate(seed).roster;
  let x = seed;
  const draw = n => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0;
    return Math.floor(x / 4294967296 * n);
  };
  const tiles = Object.keys(land);
  for (let i = 0; i < 4; ++i) draw(10);
  const roads = [0, 1, 2].map(() => {
    const base = 4 + draw(3);
    return [0, 1].map(() => {
      const type = tiles.splice(draw(tiles.length), 1)[0];
      return { type, ...land[type], length: base + land[type].extra };
    });
  });
  const reserve = ['line','line','horse','guns','line','horse','line','guns','line','horse'];
  const red = [];
  while (reserve.length) red.push(reserve.splice(draw(reserve.length), 1)[0]);
  return { seed, arms, roads, red };
}

function fresh(map, id) {
  const arm = map.red[id % map.red.length];
  return { id, arm, hp: arm === 'guns' ? 3 : 2, age: 0 };
}

export function start(map) {
  const red = map.red.map((_, i) => fresh(map, i));
  return { map, column: map.arms.map((_,i) => i), recovering: [], lost: [],
    leg: 0, route: -1, offset: 0, turn: 0,
    front: red.slice(0, 2), queue: red.slice(2), freshID: red.length,
    delay: false, massing: false, blocked: 0 };
}

export const home = s => s.leg === s.map.roads.length && s.lost.length < s.map.arms.length;
export const finished = s => home(s) || s.lost.length === s.map.arms.length;
const foot = arm => arm === 'line' || arm === 'grenadiers';

function force(front, posture, type) {
  if (!front.length) return 0;
  // Two hits of health count as one point of attack, rounding the whole
  // deployed line up. A massed attack exhausts everyone participating.
  let hp = 0;
  for (const u of front) hp += u.hp;
  return Math.max(1, Math.ceil(hp / 2) + Number(posture === 'assault')
    - Number(posture === 'harass') - Number(type === 'ridge'));
}

export function deployments(s, route, rules = {}) {
  const road = s.map.roads[s.leg][route];
  const width = rules.wide ? 4 : road.enemy;
  const left = road.length - s.offset;
  const old = s.front.slice(0, width);
  const waiting = s.front.slice(width).map(u => ({ ...u, age: 0 })).concat(s.queue);
  const initial = s.massing ? width : 1;
  const stops = Number(s.delay) + Number(s.blocked > 0);
  const next = Math.max(0, initial - stops);
  const options = [];
  function add(posture, draws, concede) {
    const regroup = posture === 'regroup';
    const n = Math.min(width - old.length, draws, waiting.length);
    const front = regroup ? [] : old.concat(waiting.slice(0, n));
    const queue = regroup ? waiting.concat(old.map(u => ({ ...u, age: 0 }))) : waiting.slice(n);
    const capacity = Math.min(s.column.length, road.friendly - Number(posture === 'harass'));
    const pressure = force(front, posture, road.type);
    options.push({ route, road, left, posture, front, queue, capacity, pressure, concede });
  }
  add('press', next, 0);
  if (s.massing || rules.enemy === 'press') return options;
  const units = options[0].front;
  if (units.length < width && next < initial + 1 - stops) add('reinforce', next + 1, 1);
  if (rules.enemy !== 'limited') add('regroup', 0, rules.opportunity ? 0 : 2);
  if (units.length >= 2 && units.some(u => u.arm === 'horse')) add('harass', next, 0);
  if (units.length >= 3 && units.filter(u => u.arm !== 'horse').length >= 2)
    add('assault', next, 0);
  return options;
}

export function counterReady(s, rules = {}) {
  const head = s.map.arms[s.column[0]];
  return !rules.noCounter && s.delay
    && (head === 'grenadiers' || (rules.lineCounter && head === 'line'));
}

function strike(f, light) {
  const { type } = f.road;
  const area = type === 'village' || type === 'forest';
  const repel = type === 'ford' || type === 'pass';
  const damage = light || type === 'forest' || repel ? 1 : 2;
  // Choose the target removing the most immediate pressure, preferring
  // a kill on ties, then the longest remaining time in contact.
  let best, high = -Infinity;
  for (const target of area ? ['all'] : f.front.map(u => u.id)) {
    const front = [], hits = [];
    for (const u of f.front) {
      if (target !== 'all' && target !== u.id) { front.push(u); continue; }
      const hp = Math.max(0, u.hp - damage);
      hits.push({ id: u.id, hp, repel: hp > 0 && repel });
      if (hp && !repel) front.push({ ...u, hp });
    }
    const pressure = force(front, f.posture, type);
    const rating = -10 * pressure + 2 * hits.filter(h => !h.hp).length
      + Number(f.front.some(u => u.id === target && !u.age));
    if (rating > high) { high = rating; best = { pressure, hits }; }
  }
  return best;
}

export function responses(s, f, rules = {}) {
  const { capacity: cap, pressure: p, concede, road } = f;
  const arms = s.column.slice(0, cap).map(i => s.map.arms[i]);
  const options = [];
  // A permanent loss comes from the head of the block actually committed.
  // Survivors of the block will miss the next exchange.
  function add(op, commit, loss, move, blow) {
    options.push({ op, commit, loss, move: move + concede, pressure: blow?.pressure ?? p,
      hits: blow?.hits ?? [] });
  }
  if (!cap) {
    // The last survivors are all recovering. An unopposed convoy still moves.
    add('withdraw', 0, p ? s.recovering.length : 0, 1);
    return options;
  }
  // The exposed screen is overrun up to the width of the road. Cavalry in
  // front protect one place on open ground, except under harassment.
  const cover = Number(arms[0] === 'horse' && road.type === 'plain' && f.posture !== 'harass');
  const exposed = Math.min(cap, Math.max(0, p - cover));
  add('withdraw', Math.max(1, exposed), exposed, road.speed - Number(f.posture === 'harass'));
  if (p) {
    const pair = arms.some((a,i) => foot(a) && foot(arms[i + 1]));
    for (let n = 2; n <= cap; n++) {
      if (n === 4 && !pair) continue;
      if (p > n + 1) continue;
      add('defend', n, Math.max(1, Math.min(n, p + 2 - n)), 1);
    }
  }
  if (!rules.noDelay && arms[0] === 'horse' && !s.delay && (p || f.posture === 'regroup')) {
    for (let n = 1; n <= Math.min(2, cap); n++) {
      if (p <= 2 * n) add('delay', n, Math.max(0, p - n), 1);
    }
  }
  if (counterReady(s, rules) && f.front.length) {
    const hit = strike(f, arms[0] === 'line');
    for (let n = 1; n <= cap; n++) {
      if (hit.pressure <= 2 * n) add('counter', n, Math.max(0, hit.pressure - n), 1, hit);
    }
  }
  if (!rules.noWorks && !s.blocked && road.type !== 'plain' && foot(arms[0]) && arms[1] === 'pioneers') {
    for (let n = 2; n <= cap; n++)
      add('obstruct', n, Math.min(n, Math.max(0, p + 1 - n)), 1);
  }
  return options;
}

// Two contacts normally exhaust pursuers. An assault, a successful defence
// or a harassing horse brings their tour to an early end. Replacements start
// at the very back of the column and never close a vacancy immediately.
export function resolve(s, f, a) {
  const t = { ...s, turn: s.turn + 1, route: f.route, offset: s.offset + a.move,
    front: [], queue: f.queue.slice(), massing: f.posture === 'regroup',
    blocked: a.op === 'obstruct' ? 2 : Math.max(0, s.blocked - 1), delay: a.op === 'delay' };
  const block = s.column.slice(0, a.commit);
  t.lost = s.lost.concat(block.slice(0, a.loss));
  t.column = s.column.slice(a.commit).concat(s.recovering);
  t.recovering = block.slice(a.loss);
  if (!a.commit && a.loss) {
    t.lost.push(...t.column);
    t.column = [];
  }
  for (const u of f.front) {
    const hit = a.hits.find(h => h.id === u.id);
    const hp = hit?.hp ?? u.hp;
    if (!hp) t.queue.push(fresh(s.map, t.freshID++));
    else if (hit?.repel || u.age || f.posture === 'assault' || a.op === 'defend'
        || (f.posture === 'harass' && u.arm === 'horse'))
      t.queue.push({ ...u, age: 0, hp });
    else t.front.push({ ...u, hp, age: 1 });
  }
  if (t.offset >= f.road.length) {
    t.offset -= f.road.length;
    t.leg++;
    t.route = -1;
  }
  return t;
}

export function swap(s, index) {
  if (index === -1) return s;
  if (!Number.isInteger(index) || index < 0 || index + 1 >= s.column.length || finished(s))
    throw RangeError('Expected an adjacent pair in the active column');
  const column = s.column.slice();
  [column[index], column[index + 1]] = [column[index + 1], column[index]];
  return { ...s, column };
}
