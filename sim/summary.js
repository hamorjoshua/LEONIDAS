const sum=(a,fn)=>a.reduce((x,r)=>x+Number(fn(r)),0);
const round=x=>Math.round(x*10000)/10000;
function countBy(runs,field) {
  const table={};
  for (const x of runs) {
    const key=x[field];
    const b=table[key]??={n:0,wins:0};
    b.n++; b.wins+=Number(x.win);
  }
  return table;
}

function metrics(runs) {
  const uses={},campaignsUsing={},events={},ends={},plans=[0,0,0,0,0],saves=Array(13).fill(0);
  for (const r of runs) {
    saves[r.saved]++;
    ends[r.end]=(ends[r.end]??0)+1;
    for (const p of r.plans) if (p>=0) plans[p]++;
    for (const [op,v] of Object.entries(r.uses)) {
      uses[op]=(uses[op]??0)+v;
      campaignsUsing[op]=(campaignsUsing[op]??0)+1;
    }
    for (const [key,v] of Object.entries(r.events)) events[key]=(events[key]??0)+v;
  }
  const avg=key=>round(sum(runs,r=>r[key])/runs.length);
  const crisis=runs.filter(r=>r.low<=6);
  return {
    wins:sum(runs,r=>r.win),meanSaved:avg('saved'),atBridge:sum(runs,r=>r.bridge>0),
    pursuitDestroyed:sum(runs,r=>r.end==='withdrawn'&&!r.bridge),
    ends,saves,allTwelve:sum(runs,r=>r.win&&r.saved===12),
    meanTurns:avg('turn'),meanKills:avg('kills'),meanBypassed:avg('bypasses'),
    meanSwitches:avg('switches'), changedOrders:sum(runs,r=>r.switches>0),
    threeOrMorePlans:sum(runs,r=>new Set(r.plans).size>=3),
    inCrisis:crisis.length,wonAfterCrisis:sum(crisis,r=>r.win),
    plans,uses,campaignsUsing,events,commander:countBy(runs,'commander'),weather:countBy(runs,'weather'),
    bridgeWidth:countBy(runs,'width'),train:countBy(runs,'train'),
  };
}

// Percent-point paired difference, using the empirical standard error of the
// within-seed signed differences. No independence assumption between players.
function compare(pairs) {
  let gain=0,loss=0,both=0,neither=0;
  for (const [a,b] of pairs) {
    if (a&&b) both++; else if (a) gain++; else if (b) loss++; else neither++;
  }
  const n=pairs.length;
  const d=(gain-loss)/n;
  const margin=n>1 ? 1.96*Math.sqrt(Math.max(0,(gain+loss)/n-d*d)/(n-1)) : null;
  return {n,both,adaptiveOnly:gain,otherOnly:loss,neither,deltaPP:round(d*100),
    approx95PP:margin===null?null:[round(100*(d-margin)),round(100*(d+margin))]};
}

export function summarize(rows,policies) {
  const outcomes={},versus={},sensitivity={};
  policies.forEach((p,i)=>{
    outcomes[p]=metrics(rows.map(r=>r.runs[i]));
    if (i!==5) versus[p]=compare(rows.map(r=>[r.runs[5].win,r.runs[i].win]));
  });
  const subset=rows.filter(r=>Object.keys(r.without).length);
  for (const k of Object.keys(rows[0].without)) {
    sensitivity[k]=compare(subset.map(r=>[r.runs[5].win,r.without[k]]));
  }
  const sixContact={};
  for (const k of ['longNoEquip','longNoPontoon']) {
    if (subset.length) sixContact[k]=compare(subset.map(r=>[r.without.long,r.without[k]]));
  }
  const fixedWinCount=Array(6).fill(0),exclusiveFixed=Array(5).fill(0),opening=Array(5).fill(0);
  const switches=Array.from({length:5},()=>Array(5).fill(0));
  const examples={},byCommander={};
  let none=0,novel=0,missed=0;
  for (const {seed,runs} of rows) {
    const a=runs[5];
    opening[a.opening]++;
    for (let i=1;i<a.plans.length;i++) if (a.plans[i]!==a.plans[i-1]) switches[a.plans[i-1]][a.plans[i]]++;
    const fixed=runs.slice(0,5).filter(r=>r.win);
    fixedWinCount[fixed.length]++;
    if (fixed.length===1) exclusiveFixed[policies.indexOf(fixed[0].player)]++;
    const c=byCommander[a.commander]??={n:0,adaptiveOnly:0,noWin:0};
    c.n++;
    if (a.win && !fixed.length) {
      novel++; c.adaptiveOnly++;
      if (a.switches>=2) examples.adaptiveBeatsAllFixed??=seed;
    }
    if (!a.win && fixed.length) { missed++; examples.adaptiveMiss??=seed; }
    if (!runs.some(r=>r.win)) { none++; c.noWin++; examples.noWinner??=seed; }
    if (a.win && a.low<=6) examples.recovery??=seed;
    if (a.win && !runs[6].win && !runs[7].win && !fixed.length) examples.uniqueWin??=seed;
    if (!a.win && runs[6].win) examples.switchingBackfires??=seed;
  }
  return {outcomes,versus,sensitivity,sixContact,fixedWinCount,exclusiveFixed,opening,switches,
    adaptiveAloneVsFixed:novel,adaptiveMissedFixedWin:missed,noneOfEight:none,byCommander,examples};
}
