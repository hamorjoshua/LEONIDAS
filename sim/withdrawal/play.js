import { scenario, start, deployments, responses, resolve, swap, finished, home, counterReady } from './model.js';

// Equal-value choices preserve the current order. The two players can see
// the approaching troops but receive no seed, random draws or opponent plan.
function enemyValue(s, f, rules) {
  const { posture, road, pressure, front } = f;
  // In the playable variant the commander prices an expected free withdrawal.
  // Only the player's actual response moves the convoy during a regroup.
  const concede = rules.opportunity && posture === 'regroup' ? 2 : f.concede;
  const near = s.leg === 2 && f.left <= road.speed + 2;
  const price = near ? 2.4 : 0.83;
  const held = front.filter(u => !u.age && posture !== 'assault'
    && !(posture === 'harass' && u.arm === 'horse')).length;
  const opening = !rules.blind && counterReady(s, rules);
  const horse = !rules.blind && !rules.noDelay && !s.delay && s.map.arms[s.column[0]] === 'horse';
  const nextWidth = rules.wide ? 4 : (f.left > 1 + concede || s.leg === 2 ? road.enemy
    : Math.min(...s.map.roads[s.leg + 1].map(r => r.enemy)));
  const next = posture === 'regroup' ? nextWidth - Number(horse)
    : Math.min(nextWidth, held + Number(s.blocked < 2));
  // A commander may yield ground to avoid a counter or to mass on a wider
  // stretch. An assault trades sustained contact for immediate casualties.
  const exposed = opening && front.length ? (road.type === 'village' ? 2 : 1) : 0;
  const harass = posture === 'harass' ? 1.15 : 0;
  return pressure + harass - exposed - price * concede + 0.65 * next
    + (posture === 'regroup' ? next * 0.65 : 0);
}

export function enemy(s, route, rules = {}) {
  let best, score = -Infinity;
  for (const f of deployments(s, route, rules)) {
    const value = enemyValue(s, f, rules);
    if (value > score) { best = f; score = value; }
  }
  return best;
}

function rankRoad(s, route, rules) {
  const f = enemy(s, route, rules);
  const { length, enemy: width, friendly, speed, type } = f.road;
  const arms = s.column.slice(0, friendly).map(i => s.map.arms[i]);
  return length - speed + 0.65 * (f.pressure - f.concede) + width - 0.65 * friendly
    - Number(type === 'ridge') - Number(type !== 'plain' && arms[1] === 'pioneers')
    - Number(arms[0] === 'horse' && type === 'plain');
}

export function fork(s, rules = {}) {
  if (s.route >= 0) return s.route;
  if (rules.routes?.[s.leg] != null) return rules.routes[s.leg];
  if (rules.routePolicy) {
    const [a,b] = s.map.roads[s.leg];
    if (rules.routePolicy === 'short') return Number(b.length < a.length);
    if (rules.routePolicy === 'narrow') return Number(b.enemy < a.enemy);
  }
  return Number(rankRoad(s, 1, rules) < rankRoad(s, 0, rules));
}

function value(s, f, a, rules) {
  const over = s.leg === 2 && a.move >= f.left;
  const distance = s.leg === 2 ? Math.min(f.left, a.move) : a.move;
  const cost = rules.player === 'rush' ? 0.3 : rules.player === 'guard' ? 6 : 1.65;
  if (over && a.loss < s.map.arms.length - s.lost.length) return distance + 1.2 - cost * a.loss;
  const benefit = { defend: 0.85, withdraw: 0, delay: 1, counter: 0.5, obstruct: 1.3 }[a.op];
  return distance - cost * a.loss + benefit - 0.07 * a.commit;
}

// Score the next available responses after rotation. There is no swap before
// the first enemy attack. A no-swap player still gets the same lookahead.
function plan(s, rules) {
  if (finished(s)) return { index: -1, score: home(s) ? 0 : -50 };
  let index = -1, score = -Infinity;
  // Only the first four positions affect the next exchange.
  const end = rules.noSwap ? 0 : Math.max(0, Math.min(rules.swapPairs ?? 4, 4, s.column.length - 1));
  for (let i = -1; i < end; i++) {
    if (i >= 0 && s.map.arms[s.column[i]] === s.map.arms[s.column[i + 1]]) continue;
    const next = swap(s, i);
    // Locking a route for a paired trial must not reveal it during forecasts
    // of a hypothetical future position. Only apply the lock at a real fork.
    const route = next.route >= 0 ? next.route : fork(next, { ...rules, routes: undefined });
    const f = enemy(next, route, rules);
    for (const a of responses(next, f, rules)) {
      const v = value(next, f, a, rules);
      if (v > score) { index = i; score = v; }
    }
  }
  return { index, score: Math.min(score, 4) };
}

export function decide(s, f, rules = {}) {
  let pick, high = -Infinity;
  const options = responses(s, f, rules);
  for (const a of options) {
    // Single-order replay branches do not affect earlier planning.
    if (rules.force?.turn === s.turn + 1 && (rules.force.op !== a.op || rules.force.commit !== a.commit)) continue;
    const after = resolve(s, f, a);
    const future = plan(after, rules);
    const score = value(s, f, a, rules) + (rules.reactive ? 0 : 0.73 * future.score);
    if (score > high) {
      high = score;
      pick = { a, after, index: future.index };
    }
  }
  if (!pick) throw RangeError('Unavailable response at seed ' + s.map.seed + ', turn ' + (s.turn + 1));
  if (rules.skipSwap === s.turn + 1) pick.index = -1;
  return { ...pick, score: high };
}

// Separate follow-up policy. After choosing a response, price each legal
// adjacent swap by the best response and continuation over the next two
// exchanges. Future decisions use their own estimates of hypothetical forks.
function longerLook(after, rules) {
  if (finished(after) || rules.noSwap) return -1;
  const future = { ...rules, routes: undefined, force: undefined, skipSwap: undefined };
  let high = -Infinity, index = -1;
  const end = Math.max(0, Math.min(rules.swapPairs ?? Infinity, after.column.length - 1));
  for (let i = -1; i < end; i++) {
    if (i >= 0 && after.map.arms[after.column[i]] === after.map.arms[after.column[i + 1]]) continue;
    const t = swap(after, i);
    const contact = enemy(t, fork(t, future), future);
    const { score } = decide(t, contact, future);
    if (score > high) { index = i; high = score; }
  }
  return index;
}

export function play(game, rules = {}, trace = false) {
  const map = typeof game === 'number' ? scenario(game) : game;
  let s = start(map);
  const rows = [], routes = [], counts = { swaps: 0, press: 0, harass: 0, assault: 0, reinforce: 0, regroup: 0,
    withdraw: 0, defend: 0, delay: 0, counter: 0, obstruct: 0 };
  while (!finished(s)) {
    const route = fork(s, rules);
    routes[s.leg] = route;
    const f = enemy(s, route, rules);
    const { a, after, index: immediate } = decide(s, f, rules);
    const index = rules.deepSwap && rules.skipSwap !== s.turn + 1 ? longerLook(after, rules) : immediate;
    const t = swap(after, index);
    counts[f.posture]++;
    counts[a.op]++;
    counts.swaps += Number(index >= 0);
    if (trace) rows.push({
      turn: t.turn, leg: s.leg + 1, route, type: f.road.type, remainingOnRoad: f.left,
      front: f.front, enemy: f.posture, pressure: f.pressure, conceded: f.concede,
      column: s.column, capacity: f.capacity, recovering: s.recovering, delay: s.delay,
      options: responses(s, f, rules), response: a, casualties: t.lost.slice(s.lost.length),
      beforeSwap: after.column, swapIndex: index, next: t.column, survivors: map.arms.length - t.lost.length,
    });
    s = t;
  }
  return { seed: map.seed, routes, turns: s.turn, saved: map.arms.length - s.lost.length, ...counts, rows };
}
