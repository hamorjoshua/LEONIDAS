import test from 'node:test';
import assert from 'node:assert/strict';
import { swap } from '../sim/withdrawal/model.js';
import { play } from '../sim/withdrawal/play.js';
import { fresh, preview, reconstruct, rules, shortest, distance } from '../src/withdrawal/campaign.js';
import { formationPlan } from '../src/withdrawal/formation.js';

test('a preview is one optional swap from the original column, including the reserve boundary', () => {
  const initial=reconstruct(fresh()).s;
  const s=preview(initial,1,'defend',4).next;
  const before=structuredClone(s);
  const plan=formationPlan(s,1);
  assert.equal(plan.selected.f.capacity,4);
  assert.deepEqual(plan.openings.map(x=>[x.index,x.op,x.order.loss]),[[0,'obstruct',0]]);
  const chosen=formationPlan(s,1,0);
  assert.deepEqual(chosen.selected.line.slice(0,2),[5,4]);
  assert.equal(chosen.differences.find(d=>d.op==='obstruct').change,'new');
  assert.deepEqual(formationPlan(s,1,3).selected.line,[4,5,6,8,7,9,10,11]);
  assert.deepEqual(formationPlan(s,1).selected.line,s.column);
  assert.throws(()=>formationPlan(s,1,s.column.length-1),/adjacent/);
  assert.deepEqual(s,before);
});

test('the same swap can unlock an order and make a different one more costly', () => {
  const s=preview(reconstruct(fresh(1)).s,0,'defend',3).next;
  const plan=formationPlan(s,0,0);
  assert.equal(plan.base.orders.defend.loss,1);
  assert.equal(plan.selected.orders.defend.loss,2);
  assert.deepEqual(plan.differences.map(d=>[d.op,d.change]),[
    ['defend','changed'],['withdraw','same'],['obstruct','new']
  ]);
  const following=preview(swap(s,0),0,'obstruct',4).next;
  const next=formationPlan(following,0,0);
  assert.equal(next.differences.find(d=>d.op==='delay').change,'lost');
  assert.equal(next.selected.orders.delay,undefined);
});

test('changing the guard can change the pursuit itself', () => {
  const s=preview(reconstruct(fresh(5)).s,0,'delay',2).next;
  const {base,selected}=formationPlan(s,0,0);
  assert.equal(base.f.pressure,0);
  assert.equal(selected.f.pressure,2);
});

test('every forecast agrees with the actual orders on both branches, including the last mile', () => {
  let forks=0, capped=false;
  for (const seed of [1,5,8,80]) {
    const record=fresh(seed);
    for(const row of play(seed,rules,true).rows.slice(0,-1)) {
      record.entries.push({route:row.route,op:row.response.op,commit:row.response.commit,swap:null});
      const {s}=reconstruct(record);
      if(s.route<0) forks++;
      for (const route of s.route<0 ? [0,1] : [shortest(s)]) {
        for (let i=-1;i<s.column.length-1;i++) {
          const { selected }=formationPlan(s,route,i);
          const actual=swap(s,i);
          const expected=preview(actual,route);
          assert.deepEqual(selected.f,expected.f);
          assert.deepEqual(new Set(Object.keys(selected.orders)),new Set(expected.options.map(a=>a.op)));
          for (const [op,order] of Object.entries(selected.orders)) {
            const {a,gain}=preview(actual,route,op);
            assert.deepEqual(order,{gain,commit:a.commit,loss:a.loss});
            if (a.move>distance(actual,route)) capped=true;
          }
        }
      }
      record.entries.at(-1).swap=row.swapIndex;
    }
  }
  assert.ok(forks>0 && capped);
});

test('no exchange is offered when all survivors are resting',()=>{
  const initial=reconstruct(fresh()).s;
  const s={...initial,column:[],recovering:[1,2],lost:[0,3,4,5,6,7,8,9,10,11]};
  const {openings,selected}=formationPlan(s,1);
  assert.deepEqual(openings,[]);
  assert.equal(selected.f.capacity,0);
  assert.equal(selected.orders.withdraw.loss,2);
});
