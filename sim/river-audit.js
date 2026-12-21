// Exact endgame analysis, starting only from positions reached by the
// three-contact adaptive player. No result is available during play.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { initial, forecast, orders, applyOrder, step } from './campaign.js';
import { choose, doctrines, adaptive } from './players.js';

function analyse(entry,record) {
  const memo=new Map();
  function solve(s) {
    if (s.result) {
      const n=s.result==='withdrawn' ? s.safe.length : -1;
      return {best:n,noKeep:n};
    }
    // Only queues, available time, surviving support and the crew can change
    // from this entry. Past rescue identities cannot influence a river order.
    const key=[s.turn,s.road,s.ready,s.foes,s.safe.length,s.works,s.guns,s.grace,s.party].join('|');
    if (memo.has(key)) return memo.get(key);
    const f=forecast(s)[0], choices=orders(s,f);
    const result={best:-1,noKeep:-1,wait:-1,light:-1};
    for (const a of choices) {
      const child=solve(applyOrder(s,f,a));
      result.best=Math.max(result.best,child.best);
      if (a.op!=='keep') result.noKeep=Math.max(result.noKeep,child.noKeep);
      if (a.op==='light') result.light=Math.max(result.light,child.best);
      else if (a.op!=='last') result.wait=Math.max(result.wait,child.best);
    }
    memo.set(key,result);
    return result;
  }
  let s=entry, atFuse, deadlineForced;
  const start=solve(s);
  while (!s.result) {
    const {order}=choose(s,adaptive);
    if (order.op==='light') { atFuse=solve(s); deadlineForced=s.turn+2===s.map.deadline; }
    s=step(s,order);
  }
  assert.equal(s.safe.length,Number(record.saved5));
  assert.equal(s.turn,Number(record.turns5));
  assert.equal({withdrawn:'W',captured:'C',overtaken:'T'}[s.result],record.end5);
  const saved=s.result==='withdrawn' ? s.safe.length : -1;
  assert.ok(saved<=start.best);
  if (saved>=7) assert.ok(atFuse.light>=7);
  return {saved,start,atFuse,deadlineForced,states:memo.size};
}

const folder=process.argv[2]??'sim/results';
const csv=gunzipSync(readFileSync(join(folder,'campaigns.csv.gz'))).toString().trimEnd().split('\n');
const fields=csv.shift().split(',');
const totals={starts:csv.length,arrivals:0,states:0,winnable:0,won:0,atMaximum:0,
  keepNecessary:0,keepImprovesMaximum:0,canLightOnArrival:0,canDelayOnArrival:0,
  lastWindow:0,deadlineForced:0,canWaitAndWin:0,waitingCanSaveMore:0,examples:{}};
for (const line of csv) {
  const row=Object.fromEntries(line.split(',').map((x,i)=>[fields[i],x]));
  const seed=Number(row.seed);
  let s=initial(seed);
  // A recorded doctrine ID specifies exactly one order for that state.
  for (const i of row.plans) s=step(s,choose(s,doctrines[Number(i)]).order);
  if (s.result) continue;
  assert.equal(s.leg,3);
  const {saved,start,atFuse,deadlineForced,states}=analyse(s,row);
  totals.arrivals++;
  totals.states+=states;
  if (start.best>=7) totals.winnable++;
  if (start.best>=7 && start.noKeep<7) {
    totals.keepNecessary++; totals.examples.keep??=seed;
  }
  if (start.best>=7 && start.best>start.noKeep) totals.keepImprovesMaximum++;
  if (start.light>=7) totals.canLightOnArrival++;
  if (start.wait>=7) totals.canDelayOnArrival++;
  if (saved>=7) {
    totals.won++;
    if (saved===start.best) totals.atMaximum++;
    if (deadlineForced) totals.deadlineForced++;
    if (atFuse.wait>=7) totals.canWaitAndWin++;
    else { totals.lastWindow++; totals.examples.lastWindow??=seed; }
    if (atFuse.wait>saved) { totals.waitingCanSaveMore++; totals.examples.waitLonger??=seed; }
  } else if (start.best>=7) totals.examples.missed??=seed;
}
const summary=JSON.parse(readFileSync(join(folder,'summary.json')));
assert.equal(totals.arrivals,summary.outcomes[adaptive].atBridge);
console.log(JSON.stringify(totals,null,2));
