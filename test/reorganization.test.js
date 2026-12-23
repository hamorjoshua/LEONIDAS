import test from 'node:test';
import assert from 'node:assert/strict';
import { home } from '../sim/withdrawal/model.js';
import { fresh, enableLines, preview, reconstruct, issue, reorganize, undo, distance } from '../src/withdrawal/campaign.js';
import { destinations, formationPlan } from '../src/withdrawal/formation.js';
import { canMove, moveUnit, guardSlots } from '../src/withdrawal/lines.js';

const reinforce={from:5,to:0};
const opening=enableLines(fresh());
const delay=preview(reconstruct(opening).s,1,'delay',2);
const pending=issue(opening,delay);
const reload=record=>reconstruct(JSON.parse(JSON.stringify(record)));

test('comparing drop targets builds each hand from the original formation',()=>{
  const s=reload(pending).s;
  const original=structuredClone(s);
  const choices=destinations(s,1,5);
  assert.equal(choices[5],null);
  assert.equal(destinations(s,1,2)[8],null);
  assert.deepEqual(Object.keys(choices[0].base.orders),['withdraw']);
  assert.equal(choices[2].selected.orders.counter.loss,1);
  assert.equal(choices[2].selected.orders.defend,undefined);
  assert.equal(choices[0].selected.orders.counter.loss,0);
  assert.equal(choices[0].selected.orders.defend.commit,3);
  assert.deepEqual(choices[0].selected.slots,[5,null,2,3,4,null,6,7,8,9,10,11]);
  for (const [to,plan] of choices.entries()) {
    if (!plan) continue;
    assert.deepEqual(plan,formationPlan(s,1,{from:5,to}));
    assert.deepEqual(plan.selected.slots,reload(reorganize(pending,{from:5,to})).s.slots);
  }
  assert.deepEqual(s,original);
});

test('a hand can gain and lose an order together, or change the pursuit and costs',()=>{
  const opening=seed=>reconstruct(enableLines(fresh(seed))).s;
  const s=preview(opening(1),0,'withdraw',1).next;
  const plans=destinations(s,0,1);
  assert.equal(plans[6].differences.find(d=>d.op==='delay').change,'new');
  assert.equal(plans[6].differences.find(d=>d.op==='obstruct').change,'lost');
  assert.equal(plans[6].selected.orders.obstruct,undefined);
  const after=preview(opening(5),0,'delay',1).next;
  const {base,selected,differences}=destinations(after,0,1)[3];
  assert.equal(base.f.pressure,0);
  assert.equal(selected.f.pressure,2);
  assert.equal(differences.find(d=>d.op==='withdraw').change,'changed');
  assert.equal(selected.orders.withdraw.loss,2);
});

test('a single regiment fills a gap, leaving every other position intact',()=>{
  const s=delay.next;
  const before=structuredClone(s);
  assert.deepEqual(s.slots,[null,null,2,3,4,5,6,7,8,9,10,11]);
  assert.deepEqual(s.recovering,[1]);
  assert.deepEqual(s.lost,[0]);
  const moved=moveUnit(s,reinforce);
  assert.deepEqual(moved.slots,[5,null,2,3,4,null,6,7,8,9,10,11]);
  assert.deepEqual(moveUnit(s,{from:3,to:0}).slots,[3,null,2,null,4,5,6,7,8,9,10,11]);
  assert.deepEqual(moveUnit(moved,{from:0,to:5}),s);
  for (const [from,to] of [[0,1],[0,3],[3,3],[8,0],[8,2],[5,-1],[2,12],[11,12],[12,0],[4.5,0],[3,2.5]]) {
    assert.equal(canMove(s.slots,from,to),false);
    assert.throws(()=>moveUnit(s,{from,to}),RangeError);
  }
  assert.deepEqual(s,before);
});

test('a full line can exchange two regiments within the line or with a reserve',()=>{
  const order=preview(reconstruct(opening).s,1,'defend',4);
  const s=order.next;
  const before=structuredClone(s);
  assert.deepEqual(s.slots.slice(0,8),[4,5,6,7,8,9,10,11]);
  for (const [to,op,guard] of [[1,'obstruct',[5,4,6,7]],[4,'delay',[8,5,6,7]]]) {
    const move={from:0,to};
    const {selected,differences}=formationPlan(s,1,move);
    assert.equal(differences.find(d=>d.op===op).change,'new');
    assert.equal(selected.orders[op].loss,0);
    const record=reorganize(issue(opening,order),move);
    const restored=reload(record);
    assert.equal(restored.phase,'order');
    assert.deepEqual(restored.s.slots,selected.slots);
    assert.deepEqual(guardSlots(restored.s),guard);
    assert.equal(restored.s.slots[to],4);
    assert.deepEqual(moveUnit(restored.s,move),before);
    assert.deepEqual(restored.s,moveUnit(s,{from:to,to:0}));
    assert.throws(()=>reorganize(record,{from:4,to:8}));
    assert.deepEqual(undo(record),opening);
  }
  assert.deepEqual(s,before);
});

test('swapping into a thin guard preserves the gaps and costs more than filling one',()=>{
  const exchange={from:5,to:2};
  const swapped=reload(reorganize(pending,exchange)).s;
  assert.deepEqual(swapped.slots,[null,null,5,3,4,2,6,7,8,9,10,11]);
  assert.deepEqual(swapped.recovering,[1]);
  assert.deepEqual(swapped.lost,[0]);
  assert.deepEqual(formationPlan(delay.next,1,exchange).selected.orders.counter,{commit:2,loss:1,gain:1});
  assert.deepEqual(preview(swapped,1,'counter').casualties,[5]);
  assert.deepEqual(preview(moveUnit(delay.next,reinforce),1,'counter').casualties,[]);
});

test('a mixed guard unlocks Counter and its empty line rotates out after combat',()=>{
  const s=delay.next;
  const {base,selected,differences}=formationPlan(s,1,reinforce);
  assert.equal(base.f.capacity,2);
  assert.equal(selected.f.capacity,3);
  assert.equal(differences.find(d=>d.op==='counter').change,'new');
  assert.deepEqual(selected.orders.counter,{commit:3,loss:0,gain:1});
  const ready=moveUnit(s,reinforce);
  assert.deepEqual(guardSlots(ready),[5,null,2,3]);
  const {next}=preview(ready,1,'counter',3);
  assert.deepEqual(next.slots,[4,null,6,7,8,9,10,11,1,null,null,null]);
  assert.deepEqual(next.recovering,[5,2,3]);
  assert.deepEqual(formationPlan(s,1).selected.slots,s.slots);
});

test('gaps limit a defence but cannot shield reserves from a withdrawal',()=>{
  const p=preview(delay.next,1,'withdraw');
  assert.equal(p.f.capacity,2);
  assert.equal(p.f.pressure,4);
  assert.deepEqual(p.casualties,[2,3,4,5]);
  assert.ok(!p.options.some(a=>a.op==='defend'));
  assert.deepEqual(guardSlots(p.next),[null,null,6,7]);
});

test('only one move can be recorded and undo restores the original positions',()=>{
  const done=reorganize(pending,reinforce);
  assert.deepEqual(reload(done).s,moveUnit(delay.next,reinforce));
  assert.throws(()=>reorganize(done,{from:3,to:1}));
  for (const invalid of [0,{from:2,to:2},{from:11,to:0},{from:11,to:3}])
    assert.throws(()=>reload(reorganize(pending,invalid)),RangeError);
  assert.deepEqual(reload(reorganize(pending,-1)).s,delay.next);
  assert.deepEqual(undo(done),opening);
});

test('older campaigns preserve their swaps and resume an unfinished turn with gaps',()=>{
  const old=fresh();
  const order=preview(reconstruct(old).s,1,'defend',4);
  const swapped=reorganize(issue(old,order),0);
  const migrated=enableLines(swapped);
  assert.equal(migrated.linesFrom,1);
  assert.deepEqual(reload(migrated).s.column,reload(swapped).s.column);
  assert.deepEqual(guardSlots(reload(migrated).s),[5,4,6,7]);
  assert.deepEqual(undo(migrated),opening);
  const next=preview(reload(swapped).s,1,'obstruct',2);
  const unfinished=enableLines(issue(swapped,next));
  assert.equal(unfinished.linesFrom,1);
  const {s,phase}=reload(unfinished);
  assert.equal(phase,'reform');
  assert.deepEqual(guardSlots(s),[null,null,6,7]);
  const done=reorganize(unfinished,reinforce);
  const turn=reload(enableLines(done)).log.at(-1);
  assert.equal(turn.next.slots[turn.exchange.from],9);
  assert.equal(reload(done).s.slots[0],9);
  assert.deepEqual(undo(done),migrated);
});

test('forecasts match actual orders on both roads for every legal move through the crossing',()=>{
  // Each row specifies the preceding reorganization, then the order to issue.
  const march=[
    [null,1,'delay',2],[reinforce,1,'counter',3],[null,1,'withdraw',1],
    [{from:3,to:0},1,'obstruct',2],[null,1,'delay',1],[null,0,'withdraw',1],
    [null,0,'withdraw',4],[{from:3,to:0},0,'delay',2],[null,0,'obstruct',2],
    [null,0,'withdraw',1],[null,0,'withdraw',1]
  ];
  let record=opening;
  for (const [move,route,op,commit] of march) {
    const {s}=reload(record);
    assert.deepEqual(s.slots.filter(id=>id!==null),s.column);
    assert.deepEqual([...s.column,...s.lost,...s.recovering].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
    const moves=[null];
    for (const from of s.slots.keys()) for (const to of s.slots.keys())
      if (canMove(s.slots,from,to)) moves.push({from,to});
    for (const lane of s.route<0?[0,1]:[s.route]) {
      const hands=s.slots.map((_,from)=>destinations(s,lane,from));
      for (const choice of moves) {
        const {selected}=choice?hands[choice.from][choice.to]:formationPlan(s,lane);
        const actual=moveUnit(s,choice);
        const expected=preview(actual,lane);
        assert.deepEqual(selected.f,expected.f);
        assert.deepEqual(new Set(Object.keys(selected.orders)),new Set(expected.options.map(a=>a.op)));
        for (const [kind,order] of Object.entries(selected.orders)) {
          const {a,gain}=preview(actual,lane,kind);
          assert.deepEqual(order,{gain,commit:a.commit,loss:a.loss});
        }
      }
    }
    if (s.turn) record=reorganize(record,move ?? -1);
    const p=preview(reload(record).s,route,op,commit);
    assert.deepEqual([p.a.op,p.a.commit],[op,commit]);
    record=issue(record,p);
    assert.deepEqual(reload(record).s,p.next);
  }
  const {phase,s}=reload(record);
  assert.equal(phase,'end');
  assert.ok(home(s));
  assert.equal(distance(s),0);
  assert.equal(s.lost.length,7);
});
