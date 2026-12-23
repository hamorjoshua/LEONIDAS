import test from 'node:test';
import assert from 'node:assert/strict';
import { home } from '../sim/withdrawal/model.js';
import { play } from '../sim/withdrawal/play.js';
import { fresh, reconstruct, preview, issue, reorganize, undo, shortest, distance, rules } from '../src/withdrawal/campaign.js';

test('the opening quotes actual losses and both routes before committing', () => {
  const record = fresh();
  const {s} = reconstruct(record);
  assert.equal(distance(s),18);
  assert.equal(distance(s,0),19);
  const p = preview(s,1,'defend',4);
  assert.equal(p.f.pressure,3);
  assert.deepEqual(p.casualties,[0]);
  assert.deepEqual(p.next.recovering,[1,2,3]);
  assert.deepEqual(preview(s,1,'defend',3).casualties,[0,1]);
  const faster = preview(s,1,'withdraw');
  assert.equal(faster.gain,2);
  assert.deepEqual(faster.casualties,[0,1,2]);
  assert.equal(s.column.length,12);
  const next = reconstruct(issue(record,p));
  assert.equal(distance(next.s),17);
  assert.throws(()=>preview(next.s,0),/unavailable/);
});

test('replaying a pending order permits one swap, unlocks works, and undoes cleanly', () => {
  const record = fresh();
  const pending = issue(record,preview(reconstruct(record).s,1));
  const restored = reconstruct(JSON.parse(JSON.stringify(pending)));
  assert.equal(restored.phase,'reform');
  assert.equal(preview(restored.s,1).options.some(a=>a.op==='obstruct'),false);
  const swapped = reorganize(pending,0);
  const next = reconstruct(swapped);
  assert.deepEqual(next.s.column.slice(0,2),[5,4]);
  const p = preview(next.s,1,'obstruct');
  assert.equal(p.a.op,'obstruct');
  assert.equal(p.a.loss,0);
  assert.deepEqual(p.next.column.slice(-3),[1,2,3]);
  assert.equal(p.next.blocked,2);
  assert.throws(()=>reorganize(swapped,1),/No swap/);
  assert.throws(()=>reconstruct(reorganize(pending,7)),/adjacent/);
  assert.throws(()=>reconstruct(issue(pending,p)),/resolved/);
  assert.deepEqual(undo(swapped),record);
});

test('the same march plays all five orders and saves eight, including resting units', () => {
  let record=fresh();
  const model=play(record.seed,rules,true);
  assert.equal(new Set(model.rows.map(r=>r.response.op)).size,5);
  const seen=new Set();
  for(const row of model.rows) {
    const {s}=reconstruct(record);
    const p=preview(s,row.route,row.response.op,row.response.commit);
    assert.equal(p.a.op,row.response.op);
    assert.deepEqual(p.casualties,row.casualties);
    seen.add(p.f.posture);
    if(p.f.posture==='regroup') {
      assert.equal(p.f.concede,0);
      assert.equal(p.next.massing,true);
    }
    record=issue(record,p);
    if(reconstruct(record).phase==='reform') record=reorganize(record,row.swapIndex);
  }
  const {phase,s}=reconstruct(record);
  assert.ok(seen.has('regroup'));
  assert.equal(phase,'end');
  assert.equal(distance(s),0);
  assert.equal(home(s),true);
  assert.ok(s.recovering.length);
  assert.equal(s.recovering.length+s.column.length,8);
  assert.equal(reconstruct(undo(record)).phase,'order');
});

test('annihilation ends the campaign even on the last mile', () => {
  for(const seed of [80,8]){
    let record=fresh(seed);
    let g=reconstruct(record);
    while(g.phase!=='end') {
      const p=preview(g.s,shortest(g.s),'withdraw');
      record=issue(record,p);
      if (record.entries.at(-1).swap===null) record=reorganize(record,-1);
      g=reconstruct(record);
    }
    assert.equal(g.s.lost.length,12);
    assert.equal(home(g.s),false);
    assert.equal(distance(g.s),seed===80?4:0);
  }
});
