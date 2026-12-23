import test from 'node:test';
import assert from 'node:assert/strict';
import { scenario, land, start, deployments, responses, resolve, swap, finished, home } from '../sim/withdrawal/model.js';
import { enemy, fork, decide, play } from '../sim/withdrawal/play.js';

function example(type = 'plain') {
  const map = scenario(1);
  map.roads[0][0] = { type, ...land[type], length: 6 };
  map.arms.splice(0, 5, 'line', 'line', 'pioneers', 'horse', 'grenadiers');
  map.red.fill('line');
  return start(map);
}
const press = s => deployments(s, 0)[0];
const choose = (s, f, op, commit) => responses(s, f).find(a => a.op === op && a.commit === commit);

test('the leading block determines fixed losses, recovery and which specialist comes forward', () => {
  const s = example(), f = press(s);
  assert.equal(f.pressure, 3);
  for (const [n, loss] of [[2,2],[3,2],[4,1]]) {
    const a = choose(s, f, 'defend', n);
    assert.equal(a.loss, loss);
    const t = resolve(s, f, a);
    assert.deepEqual(t.lost, s.column.slice(0, loss));
    assert.deepEqual(t.recovering, s.column.slice(loss,n));
    assert.deepEqual(t.column, s.column.slice(n));
    assert.equal(t.front.length, 0);
    const next = press(t);
    const b = choose(t, next, 'delay', 1);
    assert.equal(!!b, n === 3);
    if (b) {
      const u = resolve(t, next, b);
      assert.equal(u.column.at(-1), 2);
      assert.equal(u.column[0], 4);
      assert.ok(choose(u, press(u), 'counter', 1));
    }
  }
  s.map.arms[1] = 'pioneers';
  assert.equal(choose(s, f, 'defend', 4), undefined);
});

test('adjacent swap can cross the front boundary and never retrieves casualties or resting units', () => {
  const s = example(), f = press(s);
  const t = resolve(s, f, choose(s, f, 'defend', 4));
  assert.deepEqual(swap(t, 3).column.slice(0, 5), [4,5,6,8,7]);
  assert.deepEqual(t.column.slice(0, 5), [4,5,6,7,8]);
  for (const i of [-2, 0.5, t.column.length-1]) assert.throws(() => swap(t,i));
});

test('a successful delay gives one chance on the next ground, with permanent red losses', () => {
  const s = example('village');
  s.map.arms[0] = 'grenadiers';
  const before = press(s);
  assert.equal(choose(s,before,'counter',1), undefined);
  s.delay = true;
  const f = press(s);
  const hit = choose(s,f,'counter',1);
  assert.equal(hit.pressure, 0);
  const t = resolve(s, f, hit);
  assert.equal(t.delay, false);
  assert.equal(t.front.length, 0);
  assert.equal(t.queue.length, s.map.red.length);
  assert.deepEqual(t.queue.slice(-2).map(u => u.id), [10,11]);
  assert.equal(press(t).front[0].id, 2);
  const declined = resolve(s,f,responses(s,f)[0]);
  assert.equal(declined.delay, false);
});

test('a wounded pursuer remembers the wound on rotation and the pass excludes all but one attacker', () => {
  const s = example('pass');
  s.map.arms[0] = 'grenadiers';
  s.delay = true;
  const f = press(s);
  assert.equal(f.front.length, 1);
  assert.equal(f.capacity, 2);
  const t = resolve(s, f, choose(s,f,'counter',1));
  assert.deepEqual(t.queue.at(-1), {id: 0, arm: 'line', hp: 1, age: 0});
  assert.equal(t.front.length, 0);
});

test('regroup trades ground for deployment, losing one expected arrival to a delay', () => {
  const s = example();
  s.map.arms[0] = 'horse';
  const f = deployments(s,0).find(x => x.posture === 'regroup');
  assert.equal(f.pressure, 0);
  const fast = resolve(s,f,responses(s,f)[0]);
  const slow = resolve(s,f,choose(s,f,'delay',1));
  assert.equal(fast.offset, 5);
  assert.equal(slow.offset, 3);
  assert.equal(press(fast).front.length, 4);
  assert.equal(press(slow).front.length, 3);
});

test('obstruction is position-dependent and blocks two arrival allowances', () => {
  const s = example('forest');
  assert.equal(choose(s,press(s),'obstruct',2),undefined);
  s.map.arms[1] = 'pioneers';
  const f = press(s);
  const t = resolve(s,f,choose(s,f,'obstruct',3));
  assert.equal(t.blocked,2);
  const g = press(t);
  const u = resolve(t,g,choose(t,g,'defend',2));
  assert.equal(u.blocked,1);
  assert.equal(press(u).front.length,0);
  assert.equal(resolve(u,press(u),responses(u,press(u))[0]).blocked,0);
});

test('reaching safety counts recovering survivors without a threshold or an extra crossing', () => {
  const s = example();
  s.leg = 2;
  s.route = 0;
  s.offset = s.map.roads[2][0].length - 1;
  s.column = [0,1];
  s.recovering = [2,3];
  s.lost = [4,5,6,7,8,9,10,11];
  s.turn = 60;
  const t = resolve(s,press(s),responses(s,press(s))[0]);
  assert.ok(finished(t) && home(t));
  assert.ok(t.lost.length > 5);
});

test('all legal orders conserve both columns, respect frontage, and make forward progress', () => {
  for (let seed=1;seed<=150;seed++) {
    const map = scenario(seed);
    let s = start(map);
    const limit = map.roads.reduce((x, pair) => x + Math.max(...pair.map(r => r.length)), 0);
    while (!finished(s)) {
      const before = structuredClone(s);
      const f = enemy(s, fork(s));
      assert.ok(f.front.length <= f.road.enemy && f.capacity <= f.road.friendly);
      for (const a of responses(s,f)) {
        assert.ok(a.move > 0 && a.commit <= f.capacity && a.loss >= 0);
        if (a.op === 'defend') assert.ok(a.loss > 0);
        if (a.op === 'counter') assert.ok(s.delay && f.front.length);
        const t = resolve(s,f,a);
        assert.equal(t.lost.length - s.lost.length, a.loss);
        assert.deepEqual([...t.column,...t.recovering,...t.lost].sort((a,b)=>a-b), map.arms.map((_,i)=>i));
        const red = t.front.concat(t.queue);
        assert.equal(red.length, map.red.length);
        assert.equal(new Set(red.map(u=>u.id)).size, red.length);
        assert.ok(red.every(u=>u.hp > 0));
      }
      const { after, index } = decide(s,f);
      assert.deepEqual(s,before);
      s = swap(after,index);
      assert.ok(s.turn <= limit);
    }
  }
});

test('route locking and replay preserve every earlier branch position', () => {
  for(let i=1;i<=80;i++) {
    const base = play(i,{},true);
    assert.deepEqual(base, play(i,{routes:base.routes},true));
    const r = base.rows.find(x => x.swapIndex >= 0);
    if (!r) continue;
    const branch = play(i,{routes:base.routes,skipSwap:r.turn},true);
    assert.deepEqual(branch.rows.slice(0,r.turn-1),base.rows.slice(0,r.turn-1));
    assert.deepEqual(branch.rows[r.turn-1].next,r.beforeSwap);
  }
});

test('looking two exchanges ahead still makes at most one swap within the allowed pairs', () => {
  for (let seed=20001;seed<=20008;seed++) {
    for (const swapPairs of [1,2,11]) {
      const game = play(seed, { deepSwap: true, swapPairs }, true);
      for (const r of game.rows) {
        const copy = r.beforeSwap.slice(), i = r.swapIndex;
        assert.ok(i >= -1 && i < swapPairs);
        if (i >= 0) [copy[i],copy[i+1]] = [copy[i+1],copy[i]];
        assert.deepEqual(copy,r.next);
      }
    }
  }
});

test('seed 84 can sacrifice one extra regiment to preserve the Delay and Counter sequence', () => {
  const routes = play(84).routes;
  const run = commit => play(84, { routes, force: { turn: 4, op: 'defend', commit } }, true);
  const three = run(3), four = run(4);
  assert.deepEqual(three.rows.slice(0,3),four.rows.slice(0,3));
  assert.deepEqual(three.rows.slice(3,6).map(r=>r.response.op), ['defend','delay','counter']);
  assert.equal(three.rows[3].response.loss,2);
  assert.equal(four.rows[3].response.loss,1);
  assert.deepEqual([three.saved,four.saved],[8,7]);
});
