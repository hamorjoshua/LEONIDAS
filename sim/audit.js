// Audit the paired results and produce winning witnesses independently of the
// summary. A witness is one index into legalOrders per turn, encoded as a letter.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import assert from 'node:assert/strict';
import { initial, legalOrders, step, won } from './campaign.js';
import { adaptive } from './players.js';
import { play } from './play.js';
import { controls, column, settings } from './controls.js';
import { search } from './search.js';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const folder=process.argv[3] || 'sim/results';
const read=file=>readFileSync(join(folder,file));
const summary=JSON.parse(read('summary.json'));
const raw=gunzipSync(read('campaigns.csv.gz'));
const rows=raw.toString('utf8').trimEnd().split('\n');
const headers=rows.shift().split(',');
const widths=[32,128,512,2048];
const extraWidths=[128,512,2048,8192];
const passes=[
  ...widths.map(width=>({width})),
  ...extraWidths.flatMap(width=>['ferry','guard'].map(mode=>({width,mode}))),
];

function dataRow(i) {
  const fields=rows[i].split(',');
  assert.equal(fields.length,headers.length);
  return Object.fromEntries(headers.map((name,j)=>[name,fields[j]]));
}

function winAt(row,k) {
  return row['end'+k]==='W' && Number(row['saved'+k])>=7;
}

function find(i) {
  const row=dataRow(i), seed=Number(row.seed);
  const k=summary.policies.findIndex((_,j)=>winAt(row,j));
  let line, source;
  if (k>=0) {
    const r=play(seed,summary.policies[k],{trace:true});
    assert.equal(r.saved,Number(row['saved'+k]));
    assert.equal(r.turn,Number(row['turns'+k]));
    line=r.moves.map(m=>m.order);
    source='main'+k;
  } else {
    const restriction=controls.find(key=>row[column(key)]==='1');
    if (restriction) {
      const r=play(seed,adaptive,{trace:true,...settings(restriction)});
      line=r.moves.map(m=>m.order);
      source=restriction;
    } else {
      for (const {width,mode} of passes) {
        const attempt=search(initial(seed),width,mode);
        if (attempt.line) {
          source=(mode??'search')+width;
          line=attempt.line;
          break;
        }
        if (!attempt.trimmed) return [seed,'exhausted',0,''];
      }
      if (!line) return [seed,'unresolved',0,''];
    }
  }
  let s=initial(seed), letters='';
  for (const a of line) {
    const idx=legalOrders(s).findIndex(b=>b.unit===a.unit && b.op===a.op && b.target===a.target && b.route===a.route);
    assert.ok(idx>=0 && idx<alphabet.length);
    letters+=alphabet[idx];
    s=step(s,a);
  }
  assert.ok(won(s));
  return [seed,source,s.safe.length,letters];
}

// Independently recheck every 'exhausted' claim with full state keys, public
// orders and no width limit. Six irreversible losses preclude seven rescues.
// Scattered formations cannot rally once the final crossing has started.
function proveLoss(seed) {
  const stack=[initial(seed)], seen=new Set();
  while (stack.length) {
    const s=stack.pop();
    assert.ok(!won(s),'Winning line exists on seed '+seed);
    if (s.result || s.lost.length>5 || (s.leg===3 && s.lost.length+s.scattered.length>5)) continue;
    const signature=JSON.stringify({...s,map:undefined});
    if (seen.has(signature)) continue;
    seen.add(signature);
    for (const a of legalOrders(s)) stack.push(step(s,a));
  }
}

function validate(witnesses) {
  assert.equal(rows.length,summary.count);
  assert.equal(witnesses.length,rows.length);
  assert.equal(createHash('sha256').update(raw).digest('hex'),summary.csvSHA256);
  const wins=summary.policies.map(()=>0),counts={},restrictions={};
  let verified=0;
  for (let i=0;i<rows.length;i++) {
    const row=dataRow(i);
    const [id,source,saved,letters]=witnesses[i];
    assert.equal(Number(row.seed),summary.firstSeed+i);
    assert.equal(Number(id),Number(row.seed));
    for (let j=0;j<wins.length;j++) if (winAt(row,j)) wins[j]++;
    for (const key of controls) {
      restrictions[key]=(restrictions[key]||0)+Number(row[column(key)]==='1');
    }
    const changes=Array.from(row.plans).filter((x,j)=>j && x!==row.plans[j-1]).length;
    assert.equal(changes,Number(row.switches));
    counts[source]=(counts[source]||0)+1;
    if (letters) {
      let s=initial(Number(id));
      for (const c of letters) {
        const a=legalOrders(s)[alphabet.indexOf(c)];
        assert.ok(a);
        s=step(s,a);
      }
      assert.ok(won(s));
      assert.equal(s.safe.length,Number(saved));
      verified++;
    } else {
      assert.ok(source==='exhausted'||source==='unresolved');
      if (source==='exhausted') proveLoss(Number(id));
      assert.ok(wins.every((_,k)=>!winAt(row,k)));
      assert.equal(controls.some(k=>row[column(k)]==='1'),false);
    }
  }
  summary.policies.forEach((p,i)=>assert.equal(wins[i],summary.outcomes[p].wins));
  for (const [k,r] of Object.entries(summary.sensitivity)) assert.equal(restrictions[k],r.both+r.otherOnly);
  const exclude=witnesses.filter(w=>!w[3]).map(w=>Number(w[0]));
  const playtestPool={firstSeed:summary.firstSeed,lastSeed:summary.lastSeed,eligible:verified,exclude};
  return {verified, counts, widths, extraWidths, total:rows.length, playtestPool};
}

if (!isMainThread) {
  const {offset,stride}=workerData, results=[];
  for (let i=offset;i<rows.length;i+=stride) results.push(find(i));
  parentPort.postMessage(results);
} else if (process.argv[2]==='verify') {
  const all=gunzipSync(read('witnesses.csv.gz')).toString().trimEnd().split('\n').slice(1).map(x=>x.split(','));
  const audit=validate(all);
  assert.deepEqual(audit,JSON.parse(read('audit.json')));
  console.log(audit);
} else if (process.argv[2]==='build') {
  const stride=Math.min(6,availableParallelism());
  const results=[];
  await Promise.all(Array.from({length:stride},(_,offset)=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{offset,stride},argv:process.argv.slice(2)});
    w.on('error',reject);
    w.on('message',r=>{results.push(...r); console.error(results.length+' campaigns audited');});
    w.on('exit',code=>code?reject(Error('Worker exit '+code)):resolve());
  })));
  results.sort((a,b)=>a[0]-b[0]);
  const audit=validate(results);
  writeFileSync(join(folder,'audit.json'),JSON.stringify(audit,null,2)+'\n');
  writeFileSync(join(folder,'witnesses.csv.gz'),gzipSync('seed,source,saved,orders\n'+results.map(r=>r.join(',')).join('\n')+'\n',{level:9}));
  console.log(audit);
} else {
  throw Error('Use build or verify, optionally followed by the study folder');
}
