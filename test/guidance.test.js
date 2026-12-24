import test from 'node:test';
import assert from 'node:assert/strict';
import { finished } from '../sim/withdrawal/model.js';
import { actions, contact, enableLines, fresh, issue, preview, reconstruct } from '../src/withdrawal/campaign.js';
import { formationPlan, unlocks } from '../src/withdrawal/formation.js';
import { aftermath, obstacle } from '../src/withdrawal/requirements.js';

const opening=(seed=80)=>reconstruct(enableLines(fresh(seed))).s;
const lanes=s=>s.route<0?[0,1]:[s.route];

// Walk varied campaigns without moving troops, rotating through the legal
// orders and roads to reach gaps, thin guards, every posture and every tile.
function* positions(seeds) {
  for (let seed=1;seed<=seeds;seed++) {
    let s=opening(seed);
    while (!finished(s)) {
      yield s;
      const route=lanes(s).at((seed+s.turn)%lanes(s).length);
      const { options }=contact(s,route);
      const a=options[(seed*7+s.turn*3)%options.length];
      s=preview(s,route,a.op,a.commit).next;
    }
  }
}

test('identical opening costs lead to very different next turns',()=>{
  const s=opening();
  const defend=preview(s,1,'defend',4), delay=preview(s,1,'delay',2);
  assert.deepEqual([defend.a.loss,defend.gain],[delay.a.loss,delay.gain]);
  assert.deepEqual(aftermath(defend.next),{resting:3,low:1,high:1});
  assert.deepEqual(aftermath(delay.next),{resting:1,low:4,high:4});
});

test('the quoted next attack is the one that arrives, on either road after a fork',()=>{
  let forks=0, ends=0;
  for (const s of positions(60)) for (const route of lanes(s)) for (const op of Object.keys(actions)) {
    if (!contact(s,route).options.some(a=>a.op===op)) continue;
    const {next}=preview(s,route,op);
    const after=aftermath(next);
    if (finished(next)) { ends++; assert.ok(['home','lost'].includes(after.end)); continue; }
    const attacks=lanes(next).map(lane=>preview(next,lane).f.pressure);
    if (attacks.length>1) forks++;
    assert.deepEqual([after.low,after.high],[Math.min(...attacks),Math.max(...attacks)]);
    assert.equal(after.resting,next.recovering.length);
  }
  assert.ok(forks && ends);
});

test('every missing order has a reason that is actually unmet',()=>{
  const seen=new Set();
  const foot=arm=>arm==='line'||arm==='grenadiers';
  for (const s of positions(400)) for (const route of lanes(s)) {
    const {f,options}=contact(s,route);
    const [a,b,c,d]=s.column.slice(0,f.capacity).map(id=>s.map.arms[id]);
    const limit=f.road.friendly-Number(f.posture==='harass');
    const unmet={
      'No guard ready':!f.capacity,
      'No attack to meet':!f.pressure,
      'No enemy to delay':!f.pressure,
      'Not twice in a row':s.delay,
      'Follows a Delay':!s.delay,
      'No enemy in contact':!f.front.length,
      'Needs cavalry first':a!=='horse',
      'Needs grenadiers first':a!=='grenadiers',
      'Needs a larger guard':f.pressure>2*f.capacity,
      'Needs foot, then pioneers':!foot(a),
      'Needs pioneers second':b!=='pioneers',
      'Not on plains':f.road.type==='plain',
      'Already in place':s.blocked>0,
      'Needs two foot together':f.pressure===5 && ![[a,b],[b,c],[c,d]].some(p=>p.every(foot)),
      'Needs 2 in line':f.capacity<2 && limit>=2,
      'Needs 3 in line':f.capacity<3 && limit>=3,
      'Needs 4 in line':f.capacity<4 && limit>=4,
      'Attack too strong':f.pressure>4,
      'Too few can fight':limit<Math.max(2,f.pressure-1),
    };
    for (const op of Object.keys(actions)) {
      if (options.some(x=>x.op===op)) continue;
      const [short,full]=obstacle(s,f,op);
      assert.equal(unmet[short],true,`${op}: ${short}, seed ${s.map.seed}, turn ${s.turn}`);
      assert.ok(full);
      seen.add(short);
    }
  }
  assert.ok(seen.size>=12,[...seen].join());
});

test('suggested moves deliver the order and cost they promise, cheapest first',()=>{
  const s=preview(opening(),1,'delay',2).next;
  const found=unlocks(s,1);
  assert.deepEqual(found[0],{op:'counter',unit:5,from:5,to:0,loss:0,gain:1});
  assert.ok(!found.some(x=>x.op==='withdraw' || x.op==='delay'));
  assert.ok(found.every((x,i)=>!i || x.loss>=found[i-1].loss));
  for (const {op,unit,from,to,loss,gain} of found) {
    assert.equal(s.slots[from],unit);
    const {base,selected}=formationPlan(s,1,{from,to});
    assert.equal(base.orders[op],undefined);
    assert.equal(selected.orders[op].loss,loss);
    assert.equal(selected.orders[op].gain,gain);
  }
  // Both ends of a swap are the same move, credited to the one coming forward.
  assert.ok(found.every(x=>s.slots[x.to]===null || x.to<x.from));
  assert.ok(unlocks(s,1,new Set([5])).every(x=>x.unit!==5 && x.to!==5));
  assert.deepEqual(unlocks(s,1,new Set(s.column)),[]);
});

test('gaps report how many reserves a withdrawal would expose',()=>{
  const s=preview(opening(),1,'delay',2).next;
  assert.equal(formationPlan(s,1).selected.exposed,2);
  assert.equal(formationPlan(s,1,{from:5,to:0}).selected.exposed,1);
  assert.equal(formationPlan(preview(opening(),1,'defend',4).next,1).selected.exposed,0);
});
