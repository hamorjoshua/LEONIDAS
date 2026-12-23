import test from 'node:test';
import assert from 'node:assert/strict';
import {initial,forecast,legalOrders,step} from '../sim/campaign.js';
import {guardPlan,baseOrder,toggleDefender,pickUp} from '../src/guard-plan.js';
import {commit,draft,record,restore} from '../src/retreat-model.js';
import {board} from '../src/retreat-board.js';
import {groups,journal,prediction} from '../src/retreat-panels.js';

const opening=()=>restore(638,[],true);
const hold=guardPlan(initial(638)).a;
const toggle=(p,id)=>guardPlan(p.s,toggleDefender(p,id));
const all=Array.from({length:12},(_,k)=>k);

test('keep the pioneers and grenadiers ready, pay with infantry and cavalry, replay the same rotation',()=>{
  const game=opening(), s=game.s;
  const auto=guardPlan(s);
  assert.deepEqual(auto.log.defenders,[0,1,2]);
  assert.deepEqual(auto.following[0].ready,[3,4,5,6]);
  assert.deepEqual(auto.next,draft(s).next);
  const incomplete=toggle(auto,0);
  assert.ok(incomplete.pending);
  assert.equal(incomplete.next,null);
  assert.doesNotMatch(board(game,incomplete),/data-do="issue"/);
  const plan=toggle(toggle(incomplete,1),3);
  assert.deepEqual(plan.a.defenders,[2,3]);
  assert.deepEqual(plan.next.ready,[0,1]);
  assert.deepEqual(plan.next.road,[4,5,6,7,8,9,10,11,2,3]);
  assert.deepEqual(plan.following[0].ready,[0,1,4,5]);
  assert.equal(plan.payment.total,3);
  assert.match(prediction(plan),/3rd Infantry, 4th Cavalry/);
  assert.deepEqual(guardPlan(s,baseOrder(plan.a)).next,auto.next);
  assert.deepEqual(s,initial(638));
  commit(game,plan.a);
  assert.deepEqual(game.s,plan.next);
  assert.deepEqual(forecast(game.s),plan.following);
  assert.match(journal(game),/Defenders chosen/);
  const saved=JSON.parse(JSON.stringify(record(game)));
  assert.deepEqual(restore(saved.seed,saved.moves,true),game);
  assert.throws(()=>restore(saved.seed,saved.moves),/unavailable/);
});

test('lifting a piece is reversible and cannot issue a turn or duplicate a regiment',()=>{
  const game=opening();
  const partial=toggle(guardPlan(game.s),0);
  const inspecting=guardPlan(game.s,pickUp(partial,1));
  const back=guardPlan(game.s,pickUp(inspecting,1));
  assert.equal(back.pending,partial.pending);
  assert.deepEqual(back.payment.selected,partial.payment.selected);
  for (const lift of [0,1,2,3]) {
    const p=guardPlan(game.s,{route:0,lift});
    assert.ok(p.pending);
    assert.equal(p.log.contact.defence,5-game.s.strength[lift]);
    assert.ok(!p.log.contact.line.includes(lift));
    assert.deepEqual(groups(game.s,p).flatMap(g=>g[1]).sort((a,b)=>a-b),all);
    const html=board(game,p);
    assert.doesNotMatch(html,/data-do="issue"|undefined|NaN/);
    assert.match(html,/Return to line/);
    assert.equal(html.includes('data-op="pontoon"'),lift===0);
    assert.equal(html.includes('data-op="counter"'),lift===1);
  }
  assert.deepEqual(game,opening());
});

test('equivalent regiments remain distinct in B, with unchanged reference orders',()=>{
  const s=initial(7);
  const horses=legalOrders(s,true).filter(a=>a.op==='scout'&&a.route===0);
  assert.deepEqual(horses.map(a=>a.unit),[0,2]);
  assert.throws(()=>step(s,horses[1]),/Illegal/);
  const game=restore(7,[],true);
  commit(game,horses[1]);
  assert.equal(game.moves[0].unit,2);
  assert.deepEqual(restore(7,game.moves,true),game);
});

test('verify payments against the modified line, tools, reserves, reinforcements and unavoidable breaches',()=>{
  const s=initial(638);
  const equip=guardPlan(s,{op:'equip',unit:0,target:3,pick:[3]});
  assert.deepEqual(equip.log.defenders,[3]);
  assert.equal(equip.payment.total,3);
  assert.deepEqual(equip.next.ready,[1,2]);
  assert.deepEqual(equip.next.road.slice(-2),[0,3]);
  const counter=guardPlan(s,{op:'counter'});
  assert.equal(counter.payment.editable,false);
  assert.equal(counter.log.contact.attack,0);
  assert.deepEqual(counter.log.defenders,[]);
  assert.throws(()=>step(s,{...counter.a,defenders:[0]},null,true));
  const r=initial(638);
  r.reserve=r.road.pop();
  r.map.headStart=r.delay=0;
  for (const e of r.map.enemy){e.force=8;e.interval=1}
  const delayed=guardPlan(r,{op:'delay'});
  assert.equal(delayed.payment.reserve,r.strength[r.reserve]);
  assert.deepEqual(delayed.log.defenders,[0,1,2]);
  assert.ok(delayed.log.broke);
  assert.equal(delayed.payment.editable,false);
  assert.deepEqual(step(r,{...delayed.a,defenders:[0,1,2]},null,true),delayed.next);
  assert.throws(()=>step(r,{...delayed.a,defenders:[0,1]},null,true));
  assert.throws(()=>step(r,{...delayed.a,defenders:[0,1,2,r.reserve]},null,true));
});

test('invalid payments fail on replay and cannot mutate the campaign',()=>{
  for (const defenders of [[1,1,3],[3,2],[0,1],[3,4],[0,1,2,12],[],['0',1,2],null,{},'123']) {
    const game=opening();
    assert.throws(()=>commit(game,{...hold,defenders}));
    assert.deepEqual(game,opening());
  }
  const s=initial(638);
  const assigned=guardPlan(s,{op:'pontoon'}).a;
  assert.throws(()=>restore(638,[{...assigned,defenders:[0,3]}],true));
  const river={...s,leg:3};
  assert.throws(()=>step(river,{...legalOrders(river)[0],defenders:[0]},null,true));
});

test('every subset at the opening forks agrees with resolution, even overpaying or falling short',()=>{
  for(const seed of [638,7,11,48,4146,6546]){
    const s=initial(seed);
    for(const a of legalOrders(s,true)){
      const auto=guardPlan(s,a),{payment,log}=auto;
      const ids=log.contact.line;
      const valid=[];
      if(!log.contact.attack)continue;
      for(let mask=0;mask<2**ids.length;mask++){
        const defenders=ids.filter((id,k)=>mask&(1<<k));
        const spent=defenders.reduce((n,i)=>n+payment.strength(i),0);
        const order={...a,defenders};
        if(spent<Math.min(log.contact.defence,log.contact.attack)){
          assert.throws(()=>step(s,order,null,true));
          continue;
        }
        valid.push(order);
        const plan=guardPlan(s,{...a,pick:defenders});
        assert.deepEqual(plan.next,step(s,order,null,true));
        assert.deepEqual(plan.log.defenders,defenders);
        assert.deepEqual(plan.following,forecast(plan.next));
      }
      assert.equal(payment.editable,valid.length>1);
    }
  }
});

test('a custom opening survives both forks, staff advice, the river and a fresh load',async()=>{
  const {choose,adaptive}=await import('../sim/players.js');
  const game=opening();
  commit(game,{...hold,defenders:[2,3]});
  const legs=new Set();
  while (!game.s.result) {
    const {s}=game;
    legs.add(s.leg);
    const {order}=choose(s,adaptive,-1,undefined,6);
    const plan=guardPlan(s,order);
    if (plan.following.length===2) {
      for (const f of plan.following) {
        assert.deepEqual(f.ready,guardPlan(plan.next,{route:f.route}).f.ready);
      }
    }
    assert.doesNotMatch(board(game,plan),/undefined|NaN/);
    commit(game,plan.a);
    assert.deepEqual(game.s,plan.next);
  }
  assert.deepEqual([...legs],[0,1,2,3]);
  assert.equal(game.s.result,'withdrawn');
  assert.equal(game.s.safe.length,10);
  assert.deepEqual(restore(638,game.moves,true),game);
});
