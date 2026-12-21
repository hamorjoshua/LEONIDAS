// Three decisions at the river: keep the span open, commit the demolition
// party, or complete the one remaining evacuation wave on a lit fuse.
export function skilled(s, id) {
  return s.map.roster[id] === 'pioneers' || Boolean(s.tools & (1 << id));
}

export function bridgeOrders(s, f) {
  const out = [];
  const width = s.map.bridgeWidth + Number(s.pontoon && s.road.length===f.arrived);
  if (s.party >= 0) {
    // With the fuse burning there is time for the party and one other
    // formation. An improvised crew gets only itself out. The ferry can
    // still run in parallel.
    const lastWidth=1+Number(skilled(s,s.party))+Number(s.pontoon && s.road.length===f.arrived);
    return [{route:-1, op:'last', unit:s.party, target:Math.min(lastWidth, f.ready.length)}];
  }
  const add = (op,unit,target) => out.push({route:-1,op,unit,target});
  const line = f.ready.slice().sort((a,b)=>s.strength[a]-s.strength[b]);
  const expert = line.find(i=>(s.tools & (1<<i))) ?? line.find(i=>skilled(s,i));
  const party = expert ?? line[0];
  // The party is busy wiring and cannot defend or cross this turn. Troops
  // without tools need a cartload of powder, occupying one crossing place.
  const cap = Math.min(width, line.length-1);
  const rig = Math.min(width - Number(expert===undefined), line.length-1);
  for (let n=0; n<=rig; n++) add('light',party,n);
  if (s.turn + 2 < s.map.deadline) {
    for (let n=0; n<=cap; n++) {
      add('cross',-1,n);
      // This formation neither defends nor crosses. It is guaranteed to
      // be available for the next decision.
      if (expert!==undefined) add('keep',expert,n);
    }
  }
  return out;
}

export function crossRiver(s,t,a,f,log,finish) {
  // The auxiliary ferry takes a waiting formation from the rear of the
  // column. Only when the queue is empty does it add a place at the head.
  if (s.pontoon && t.road.length) {
    const id=t.road.pop();
    t.safe.push(id);
    if (log) log.ferry=id;
  }
  if (a.op==='last') {
    if (log) log.contact={attack:0,line:[],defence:0};
    // The demolition party has first call on the final crossing.
    t.safe.push(...t.ready.splice(0,a.target));
    return finish(t,'withdrawn');
  }
  const wiring = a.op==='light';
  const isolate = wiring || a.op==='keep';
  if (isolate) t.ready.splice(t.ready.indexOf(a.unit),1);
  t.ready.sort((i,j)=>s.strength[i]-s.strength[j]);
  t.safe.push(...t.ready.splice(0,a.target));
  if (log) log.contact={attack:0,line:t.ready.slice(),
    defence:t.ready.reduce((v,id)=>v+t.strength[id],0)};

  if (wiring) {
    t.party=a.unit;
    if (log) log.trained=skilled(s,a.unit);
  }
  let need=0;
  if (s.grace>0) {
    t.grace--;
    if (log) log.free=true;
  } else {
    t.foes.push(t.foes.splice(f.index,1)[0]);
    // A pre-fitted kit leaves a covering section in position while the
    // demolition party wires the charges.
    need=f.power-Number(wiring && Boolean(s.tools & (1<<a.unit)));
    if (log) log.contact.attack=need;
    while (need>0 && t.ready.length) {
      const i=t.ready.pop();
      need-=t.strength[i];
      t.road.push(i);
    }
    // The far bank fires on the agreed signal when the party prepares the fuse.
    if (wiring && need>0 && need<=2 && t.guns>0) {
      t.guns--;
      need=0;
      if (log) {
        log.support=true;
        log.contact.attack=log.contact.defence;
      }
    }
  }
  if (isolate) t.ready.unshift(a.unit);
  if (need>0) return finish(t,'captured');
  if (t.turn >= s.map.deadline) return finish(t,'overtaken');
  return t;
}
