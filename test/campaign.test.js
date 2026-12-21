import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, commanders } from '../sim/scenario.js';
import { initial, forecast, orders, step, won, legalOrders, applyOrder } from '../sim/campaign.js';
import { doctrines, adaptive, generalist, locked, choose } from '../sim/players.js';
import { play } from '../sim/play.js';
import { settings } from '../sim/controls.js';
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
  assert.ok(s.guns===0 || s.guns===1);
  if (s.party>=0 && !s.result) {
    assert.equal(s.ready[0],s.party);
    assert.deepEqual(legalOrders(s).map(a=>a.op),['last']);
  }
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
  for (const name of ['rally','works','burn','sortie','counter','march','equip','pontoon','cross','keep','light','last','volley']) {
    assert.ok(ops.has(name),name);
  }
  assert.throws(()=>step(initial(54001),{op:'cheat'}),/Illegal/);
});

test('recoil defers a contact, rally recovers the formation and destroyed enemies stay gone',()=>{
  const s=initial(54005), event={};
  const next=step(s,{route:0,op:'stand',unit:-1,target:-1},event);
  assert.equal(event.bypassed,1);
  assert.deepEqual(next.scattered,[4]);
  assert.equal(next.foes.at(-1),1);
  const recovered=step(next,{route:0,op:'rally',unit:6,target:-1});
  assert.ok(recovered.road.includes(4));
  const a=initial(54002);
  const b=step(a,{route:0,op:'counter',unit:0,target:-1});
  assert.equal(b.hp[forecast(a)[0].id],0);
  check(b);
});

test('forecast changes actual orders, lock stays fixed and the adaptive controller can also err',()=>{
  const r=play(54004,adaptive,{trace:true}), f=play(54004,locked,{trace:true});
  assert.deepEqual(r.moves.slice(0,5).map(m=>m.order),f.moves.slice(0,5).map(m=>m.order));
  assert.equal(r.moves[5].changed,true);
  assert.equal(r.moves[5].order.op,'march');
  assert.equal(f.moves[5].order.op,'equip');
  assert.ok(r.win && !f.win);
  assert.equal(r.saved,9);
  assert.equal(f.switches,0);
  assert.ok(!play(54112,adaptive).win && play(54112,locked).win);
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

function column() {
  const s=initial(54001);
  Object.assign(s.map,{commander:'Pursuer',headStart:0,weather:'fog',train:'ordnance',bridgeWidth:3});
  s.delay=0;
  s.map.roads[0]=[{type:'plain',extra:0},{type:'village',extra:1}];
  s.map.enemy.forEach(e=>Object.assign(e,{kind:'infantry',force:1,interval:1}));
  s.map.roster.fill('line');
  s.map.roster[0]='pioneers';
  s.strength.fill(1);
  return s;
}
function river(saved=0) {
  const s=column();
  s.safe=s.road.splice(0,saved);
  Object.assign(s,{leg:3,turn:10,left:0,bridgeTurn:10});
  return s;
}
function order(s,op,target,route=s.leg===3?-1:0) {
  const a=legalOrders(s).find(a=>a.route===route && a.op===op && (target===undefined || a.target===target));
  assert.ok(a,op+' should be legal');
  return a;
}

test('direct roads deliver one usable volley and covered roads recover one straggler',()=>{
  const s=column();
  s.strength[10]=2;
  s.scattered=s.road.splice(10);
  s.left=1;
  const direct=step(s,order(s,'stand'));
  const detour=step(s,order(s,'stand',undefined,1));
  assert.equal(direct.guns,1);
  assert.deepEqual(direct.scattered,[10,11]);
  assert.equal(detour.guns,0);
  assert.equal(detour.strength[10],1);
  assert.deepEqual(detour.scattered,[11]);
  assert.equal(detour.left,direct.left+1);
  assert.equal(step(direct,order(direct,'volley')).guns,0);
  check(direct); check(detour);
});

test('fog and pursuit speed share a penalty, with a second opening slot and earned delay',()=>{
  const s=column();
  s.map.enemy.forEach(e=>e.interval=4);
  assert.equal(forecast(s)[0].arrival,3);
  s.map.enemy.forEach(e=>e.interval=1);
  assert.equal(forecast(s)[0].ready.length,2);
  const t=step(s,order(s,'burn'));
  assert.equal(forecast(t)[0].arrival,3);
  t.delay=0;
  assert.equal(forecast(t)[0].arrival,1);
});

test('one project per road, and equipped troops can work on the next road or discard tools once',()=>{
  const s=column();
  s.map.enemy.forEach(e=>e.force=2);
  const t=step(s,order(s,'equip',1));
  assert.equal(t.scattered.length,0);
  assert.equal(t.strength[1],2);
  assert.equal(t.tools,2);
  assert.ok(!legalOrders(t).some(a=>['works','burn','equip','pontoon'].includes(a.op)));
  s.left=1;
  const n=step(s,order(s,'equip',1));
  assert.equal(n.kitSpent,false);
  n.road.unshift(n.road.pop());
  assert.equal(order(n,'works').unit,1);
  const a=structuredClone(t);
  a.road.splice(a.road.indexOf(1),1);
  a.road.splice(1,0,1);
  a.map.enemy.forEach(e=>e.force=3);
  const log={};
  const b=step(a,order(a,'stand'),log);
  assert.deepEqual(log.discarded,[1]);
  assert.equal(b.strength[1],1);
  assert.equal(b.tools,0);
  assert.ok(b.road.includes(1));
  check(b);
});

test('pioneers work for two more contacts, and the ferry clears the rear in parallel',()=>{
  const s=column();
  const a=step(s,order(s,'pontoon'));
  assert.deepEqual(a.posted,[{id:0,job:'pontoon',due:3}]);
  const b=step(a,order(a,'stand'));
  assert.equal(b.pontoon,false);
  const c=step(b,order(b,'stand'));
  assert.equal(c.pontoon,true);
  assert.ok(c.road.includes(0));
  assert.ok(!legalOrders(c).some(a=>a.op==='pontoon'));
  const t=river();
  t.pontoon=true;
  const log={};
  const u=step(t,order(t,'cross',2),log);
  assert.equal(log.ferry,11);
  assert.deepEqual(u.safe,[11,0,1]);
  check(u);
  const early=structuredClone(a);
  early.leg=2; early.left=1;
  const r=step(early,order(early,'stand'));
  assert.equal(r.leg,3);
  assert.equal(r.pontoon,false);
  assert.equal(r.posted.length,0);
  check(r);
});

test('holding a pioneer preserves the last wave, and an improvised fuse costs two crossing places',()=>{
  const s=river();
  const keep=step(s,order(s,'keep',2));
  assert.equal(keep.ready[0],0);
  assert.deepEqual(keep.safe,[1,2]);
  const wired=step(keep,order(keep,'light',2));
  assert.equal(wired.party,0);
  assert.ok(!wired.safe.includes(0));
  assert.deepEqual(legalOrders(wired).map(a=>a.op),['last']);
  const t=step(wired,order(wired,'last'));
  assert.equal(t.safe.length,6);
  assert.equal(won(t),false);
  check(t);
  const untrained=step(s,order(s,'cross',2));
  assert.ok(!legalOrders(untrained).some(a=>a.op==='light' && a.target===3));
  const lit=step(untrained,order(untrained,'light',2));
  assert.equal(order(lit,'last').target,1);
  check(lit);
});

test('a lit fuse still needs a defence and a final wave before the deadline',()=>{
  const s=river(7);
  s.map.roster[7]='pioneers';
  s.map.enemy.forEach(e=>e.force=2);
  const a=order(s,'light',3);
  const failed=step(s,a);
  assert.equal(failed.result,'captured');
  assert.equal(failed.safe.length,10);
  assert.equal(won(failed),false);
  s.guns=1;
  const covered=step(s,a);
  assert.equal(covered.guns,0);
  assert.equal(covered.result,null);
  assert.ok(won(step(covered,order(covered,'last'))));
  s.map.deadline=s.turn+1;
  assert.ok(legalOrders(s).every(a=>a.op==='light'));
  assert.equal(step(s,a).result,'overtaken');
  check(failed);
});

test('late pressure rises and bridge controls change only decisions at the river',()=>{
  const s=river();
  const pressure=forecast(s)[0].power;
  s.turn+=2;
  assert.equal(forecast(s)[0].power,pressure+1);
  const run=name=>play(54004,adaptive,{trace:true,...(name?settings(name):{})});
  const road=r=>r.moves.filter(m=>m.leg!==3);
  assert.deepEqual(road(run('shortBridge')),road(run()));
  assert.deepEqual(road(run('noKeep')),road(run()));
  assert.equal(run('noKeep').uses.keep,undefined);
  assert.equal(run('longNoEquip').uses.equip,undefined);
  assert.equal(run('longNoPontoon').uses.pontoon,undefined);
  assert.throws(()=>play(54001,adaptive,{horizon:0}));
});
