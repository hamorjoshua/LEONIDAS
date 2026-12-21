// Usage: node sim/study.js [campaigns [firstSeed [outputDirectory [workers [sensitivityCount]]]]]
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { generate, commanders } from './scenario.js';
import { doctrines, adaptive, locked, generalist } from './players.js';
import { play } from './play.js';
import { summarize } from './summary.js';

import { controls, column, omissions, experiments, settings } from './controls.js';

const policies=[...doctrines,adaptive,locked,generalist];
function trial(seed,sensitivity) {
  const map=generate(seed);
  const runs=policies.map(p=>play(map,p));
  const advice=runs[5], frozen=runs[6], match=runs[advice.opening];
  assert.equal(frozen.opening,advice.opening);
  assert.equal(frozen.saved,match.saved);
  assert.equal(frozen.end,match.end);
  assert.deepEqual(frozen.uses,match.uses);
  const without={};
  if (sensitivity) {
    for (const key of controls) {
      const config=settings(key);
      const r=play(map,adaptive,config);
      for (const op of config.banned) assert.ok(!r.uses[op]);
      if (config.banned.has('directRoad')) assert.ok(!r.routes.includes(0));
      if (config.banned.has('detourRoad')) assert.ok(!r.routes.includes(1));
      if (config.keepCrew===false) assert.ok(!r.uses.keep);
      if (config.bridgeDepth || config.keepCrew===false) {
        assert.equal(r.bridge,advice.bridge);
        assert.deepEqual(r.plans,advice.plans);
        assert.deepEqual(r.routes,advice.routes);
      }
      without[key]=Number(r.win);
    }
  }
  return {seed, runs, without};
}

if (!isMainThread) {
  const {seed,count,sensitivity}=workerData;
  for (let i=seed;i<seed+count;i+=100) {
    const batch=[];
    for (let j=i;j<Math.min(i+100,seed+count);j++) batch.push(trial(j,j<sensitivity));
    parentPort.postMessage(batch);
  }
} else {
  const [n='10000', first='1', out='sim/results', parallel, sample]=process.argv.slice(2);
  const count=Number(n), start=Number(first);
  const workers=Number(parallel??Math.min(6,availableParallelism(),count));
  const sensitivityCount=Number(sample??count);
  if (![count,start,workers,sensitivityCount].every(Number.isSafeInteger) ||
    start<1 || count<1 || start+count-1>0xffffffff || workers<1 || workers>64 ||
    sensitivityCount<0 || sensitivityCount>count) throw Error('Invalid benchmark parameters');
  const rows=[];
  const begin=Date.now();
  await Promise.all(Array.from({length:workers},(_,i)=>new Promise((resolve,reject)=>{
    const lo=Math.floor(i*count/workers);
    const hi=Math.floor((i+1)*count/workers);
    const w=new Worker(new URL(import.meta.url),{
      workerData:{seed:start+lo,count:hi-lo,sensitivity:start+sensitivityCount},
    });
    w.on('message',batch=>{
      rows.push(...batch);
      if (rows.length%1000<batch.length || rows.length===count) {
        console.error(rows.length+'/'+count+' matched campaigns, '+((Date.now()-begin)/1000).toFixed(1)+'s');
      }
    });
    w.on('error',reject);
    w.on('exit',code=>code?reject(Error('Worker exit '+code)):resolve());
  })));
  rows.sort((a,b)=>a.seed-b.seed);
  assert.equal(rows.length,count);
  for (let i=0;i<count;i++) {
    const r=rows[i];
    assert.equal(r.seed,start+i);
    assert.ok(r.runs.every((p,k)=>p.seed===r.seed && p.player===policies[k] &&
      p.win===(p.saved>=7 && p.end==='withdrawn')));
  }
  const stats=summarize(rows,policies);
  const fields=['seed','commander','weather','train','bridgeWidth',
    ...policies.flatMap((_,i)=>['saved'+i,'end'+i,'turns'+i]),'opening','switches','plans','routes',
    ...controls.map(column)];
  const csv=[fields.join(',')];
  const status={withdrawn:'W',routed:'R',overtaken:'T',captured:'C'};
  for (const {seed,runs,without} of rows) {
    const r=runs[5];
    csv.push([seed,r.commander,r.weather,r.train,r.width,
      ...runs.flatMap(x=>[x.saved,status[x.end],x.turn]),r.opening,r.switches,
      r.plans.join(''),r.routes.join(''),...controls.map(k=>without[k])].join(','));
  }
  const raw=csv.join('\n')+'\n';
  const report={
    firstSeed:start, lastSeed:start+count-1, count, policies, commanders,
    sensitivityCount, omissions, experiments, totalRuns:count*policies.length+sensitivityCount*controls.length,
    csvSHA256:createHash('sha256').update(raw).digest('hex'), ...stats,
  };
  mkdirSync(out,{recursive:true});
  writeFileSync(join(out,'campaigns.csv.gz'),gzipSync(raw,{level:9}));
  writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n');
  console.table(Object.entries(report.outcomes).map(([policy,r])=>({
    policy,wins:r.wins,winPct:(100*r.wins/count).toFixed(2),
    saved:r.meanSaved,bridge:r.atBridge,switches:r.meanSwitches,
  })));
  console.log(report.csvSHA256);
}
