import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, commanders } from '../sim/scenario.js';
import { initial, forecast, orders, step, won, legalOrders, applyOrder } from '../sim/campaign.js';
import { doctrines, adaptive, generalist, locked, choose } from '../sim/players.js';
import { play } from '../sim/play.js';
import { summarize } from '../sim/summary.js';

const policies=[...doctrines,adaptive,locked,generalist];
function check(s) {
  const ids=[...s.road,...s.ready,...s.posted.map(x=>x.id),...s.scattered,...s.lost,...s.safe];
  if (s.reserve>=0) ids.push(s.reserve);
  assert.deepEqual(ids.sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
  assert.ok(s.strength.every(n=>Number.isInteger(n) && n>0 && n<=3));
  assert.equal(s.foes.length,new Set(s.foes).size);
  assert.deepEqual(s.foes.slice().sort((a,b)=>a-b),s.hp.flatMap((n,i)=>n>0?[i]:[]));
  assert.ok(s.hp.every((n,i)=>n>=0 && n<=s.map.enemy[i].hp));
  assert.ok(s.posted.every(p=>p.due>s.turn));
  assert.ok(s.turn<=s.map.deadline);
  assert.ok(s.result || s.turn<s.map.deadline);
  if (s.result) {
    assert.equal(s.lost.length+s.safe.length,12);
    assert.deepEqual(legalOrders(s),[]);
    assert.equal(won(s),s.safe.length>=7 && s.result==='withdrawn');
  }
}

test('different, reproducible starts, balanced commanders and no seed access in planning',()=>{
  const maps=Array.from({length:50},(_,i)=>generate(54001+i));
  const keys=maps.map(({seed,...map})=>JSON.stringify(map));
  assert.equal(new Set(keys).size,50);
  for (const c of commanders) assert.equal(maps.filter(m=>m.commander===c).length,10);
  assert.deepEqual(generate(54001),maps[0]);
  for (const p of [...doctrines,adaptive,generalist]) {
    const clone={...maps[0]};
    Object.defineProperty(clone,'seed',{get(){throw Error('Seed read');}});
    assert.deepEqual(choose(initial(clone),p).order,choose(initial(maps[0]),p).order);
  }
  for (const n of [0,-1,1.5,2**32,NaN]) assert.throws(()=>generate(n));
});

test('each preview is legal, pure and replayable, even with an adversarial selection',()=>{
  let k=14;
  const ops=new Set();
  for (let seed=56001;seed<=56075;seed++) {
    let s=initial(seed);
    while (!s.result) {
      const copy=structuredClone(s), moves=[];
      for (const f of forecast(s)) {
        assert.ok(f.ready.length<=f.capacity);
        for (const order of orders(s,f)) {
          ops.add(order.op);
          const next=applyOrder(s,f,order);
          check(next);
          assert.deepEqual(next,step(s,order));
          assert.equal(next.turn,s.turn+1);
          assert.ok(s.safe.every(x=>next.safe.includes(x)));
          assert.ok(s.lost.every(x=>next.lost.includes(x)));
          moves.push(order);
        }
      }
      assert.deepEqual(s,copy);
      k=(Math.imul(k,1664525)+1013904223)>>>0;
      s=step(s,moves[k%moves.length]);
    }
  }
  for (const name of ['rally','works','burn','sortie','counter','march','equip','pontoon','cross','fire']) {
    assert.ok(ops.has(name),name);
  }
  assert.throws(()=>step(initial(54001),{op:'cheat'}),/Illegal/);
});

test('recoil defers a contact, rally recovers the formation and destroyed enemies stay gone',()=>{
  const s=initial(54001), event={};
  const next=step(s,{route:0,op:'sortie',unit:0,target:-1},event);
  assert.equal(event.bypassed,1);
  assert.deepEqual(next.scattered,[1,2]);
  assert.equal(next.foes.at(-1),1);
  const recovered=step(next,{route:0,op:'rally',unit:4,target:-1});
  assert.ok([1,2].every(i=>recovered.road.includes(i)));
  const a=initial(54002);
  const b=step(a,{route:0,op:'counter',unit:0,target:-1});
  assert.equal(b.hp[forecast(a)[0].id],0);
  check(b);
});

test('advance assignment ties up real troops, with delayed benefit',()=>{
  const s=initial(54003);
  const r=play(s.map,doctrines[3],{trace:true});
  let t=s;
  for(const m of r.moves.slice(0,3)) t=step(t,m.order);
  assert.deepEqual(t.posted.find(x=>x.job==='pontoon'),{id:6,job:'pontoon',due:7});
  assert.equal(t.pontoon,false);
  assert.ok(!legalOrders(t).some(a=>a.op==='pontoon'));
  for(const m of r.moves.slice(3,7)) t=step(t,m.order);
  assert.equal(t.pontoon,true);
  assert.ok(t.road.includes(6));
});

test('crossing can fail, securing six is insufficient and an army cannot spend the same unit twice',()=>{
  const s=initial(54002);
  s.leg=3; s.left=0; s.grace=0; s.safe=s.road.splice(0,6);
  const a=legalOrders(s).find(x=>x.op==='fire');
  assert.equal(won(step(s,a)),false);
  s.safe.push(s.road.shift());
  assert.equal(won(step(s,a)),true);
  s.ready=[...s.road.splice(0,4)]; s.map.bridgeWidth=3;
  s.strength.fill(1);
  s.map.enemy.forEach(e=>{ e.force=7; });
  const t=step(s,legalOrders(s).find(x=>x.target===3));
  assert.equal(t.result,'captured');
  assert.equal(won(t),false);
  assert.equal(t.safe.length,10);
  check(t);
});

test('forecast changes actual orders, lock stays fixed and the adaptive controller can also err',()=>{
  const r=play(54001,adaptive,{trace:true}), f=play(54001,locked,{trace:true});
  assert.deepEqual(r.moves.slice(0,2).map(m=>m.order),f.moves.slice(0,2).map(m=>m.order));
  assert.equal(r.moves[2].changed,true);
  assert.equal(r.moves[2].order.op,'works');
  assert.equal(f.moves[2].order.op,'stand');
  assert.ok(r.win && !f.win);
  assert.equal(r.saved,8);
  assert.equal(f.switches,0);
  assert.ok(!play(53018,adaptive).win && play(53018,locked).win);
  assert.ok(!play(54003,adaptive,{banned:new Set(['works'])}).uses.works);
});

test('all eight controllers replay independently and switches must change the order',()=>{
  const rows=[];
  for (let seed=54001;seed<=54030;seed++) {
    const game=generate(seed);
    const runs=policies.map(p=>play(game,p,{trace:true,check(t,preview){
      check(t); assert.deepEqual(t,preview);
    }}));
    for (const r of runs) {
      let s=initial(JSON.parse(JSON.stringify(game))), prior=-1;
      for (const m of JSON.parse(JSON.stringify(r.moves))) {
        if (r.player===adaptive && s.leg<3) {
          const proposed=choose(s,m.plan);
          assert.deepEqual(proposed.order,m.order);
          if (m.changed) assert.notDeepEqual(choose(s,doctrines[prior]).order,m.order);
          prior=doctrines.indexOf(m.plan);
        }
        s=step(s,m.order);
      }
      assert.equal(s.result,r.end);
      assert.equal(s.safe.length,r.saved);
      assert.equal(won(s),r.win);
      assert.equal(r.moves.filter(m=>m.changed).length,r.switches);
    }
    const opening=runs[5].opening;
    assert.deepEqual(runs[opening].moves.map(m=>m.order),runs[6].moves.map(m=>m.order));
    assert.deepEqual(game,generate(seed));
    rows.push({seed,runs,without:{}});
  }
  const stats=summarize(rows,policies);
  assert.equal(stats.fixedWinCount.reduce((a,b)=>a+b),rows.length);
  const matched=stats.versus[locked];
  assert.equal(matched.adaptiveOnly-matched.otherOnly,stats.outcomes[adaptive].wins-stats.outcomes[locked].wins);
});
