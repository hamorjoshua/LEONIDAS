// Run after the audit. The first argument names a folder containing v1 results.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

function load(dir) {
  const summary=JSON.parse(readFileSync(join(dir,'summary.json')));
  function rows(file) {
    const raw=gunzipSync(readFileSync(join(dir,file+'.csv.gz')));
    if (file==='campaigns') assert.equal(createHash('sha256').update(raw).digest('hex'),summary.csvSHA256);
    const lines=raw.toString().trimEnd().split('\n'), keys=lines.shift().split(',');
    assert.equal(lines.length,summary.count);
    return lines.map((line,i)=>{
      const data=line.split(',');
      assert.equal(data.length,keys.length);
      assert.equal(Number(data[0]),summary.firstSeed+i);
      return Object.fromEntries(keys.map((key,j)=>[key,data[j]]));
    });
  }
  return {summary,game:rows('campaigns'),audit:rows('witnesses')};
}

const [before,after='sim/results']=process.argv.slice(2);
if (!before) throw Error('Pass the v1 results directory and optionally the v2 results directory.');
const old=load(before), now=load(after);
assert.deepEqual(old.summary.policies,now.summary.policies);
const {count,policies}=now.summary;
assert.equal(old.summary.count,count);
for (const x of [old,now]) assert.equal(x.summary.sensitivityCount,count);
for (let i=0;i<count;i++) {
  for (const key of ['seed','commander','weather','train','bridgeWidth']) {
    assert.equal(old.game[i][key],now.game[i][key]);
  }
}
const win=(r,k=5)=>r['end'+k]==='W' && Number(r['saved'+k])>=7;
function matched(filter,k=5) {
  const results={n:0,oldWins:0,newWins:0,gained:0,lost:0};
  for (let i=0;i<count;i++) if (filter(now.game[i])) {
    const was=win(old.game[i],k), is=win(now.game[i],k);
    results.n++;
    if (was) results.oldWins++;
    if (is) results.newWins++;
    if (is&&!was) results.gained++;
    if (was&&!is) results.lost++;
  }
  return results;
}
const outcomes=Object.fromEntries(policies.map((p,k)=>[p,matched(()=>true,k)]));
function roads(games) {
  const routes={};
  for (const row of games) if (row.routes.length===3) {
    const r=routes[row.routes]??={n:0,wins:0};
    r.n++;
    if (win(row)) r.wins++;
  }
  return {routes,
    mixedWins:games.filter(r=>win(r) && r.routes.includes('0') && r.routes.includes('1')).length,
    beatBoth:games.filter(r=>win(r) && r.without_straightOnly==='0' && r.without_detourOnly==='0').length,
    directOnlyWins:games.filter(r=>r.without_straightOnly==='1' && r.without_detourOnly==='0').length,
    detourOnlyWins:games.filter(r=>r.without_straightOnly==='0' && r.without_detourOnly==='1').length,
  };
}
const formerlyImpossible=old.audit.flatMap((a,i)=>{
  if (a.source!=='exhausted') return [];
  const {seed,saved,source}=now.audit[i];
  return [{seed:Number(seed),source,saved:Number(saved)}];
});
const fogPursuer=matched(r=>r.weather==='fog' && r.commander==='Pursuer');
const weather=Object.fromEntries(['dry','fog','rain'].map(w=>[w,matched(r=>r.weather===w)]));
const longByWidth=Object.fromEntries(['2','3'].map(w=>{
  const games=now.game.filter(r=>r.bridgeWidth===w);
  return [w,{n:games.length,wins:games.filter(r=>r.long==='1').length,
    noEquip:games.filter(r=>r.longNoEquip==='1').length,noPontoon:games.filter(r=>r.longNoPontoon==='1').length}];
}));
const comparableAudit=now.audit.filter(r=>r.orders && !/^(search512|search2048|ferry|guard)/.test(r.source)).length;
console.log(JSON.stringify({outcomes,weather,fogPursuer,roads:{old:roads(old.game),now:roads(now.game)},
  longByWidth,formerlyImpossible,verifiedThrough128:comparableAudit},null,2));
