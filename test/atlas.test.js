import test from 'node:test';
import assert from 'node:assert/strict';
import {generate} from '../sim/scenario.js';
import {initial,legalOrders} from '../sim/campaign.js';
import {play} from '../sim/play.js';
import {adaptive} from '../sim/players.js';
import {draft,restore,commit,record,scenarios} from '../src/retreat-model.js';
import {board} from '../src/retreat-board.js';
import {roadsFor,columnPoint,movement,situation,center,riverY} from '../src/march-map.js';

const sorted=ids=>ids.slice().sort((a,b)=>a-b);

test('every generated fork runs down to its junction, with the enemy behind the guard',()=>{
  for(let seed=1;seed<=10000;seed++){
    const map=generate(seed);
    for(let leg=0;leg<3;leg++){
      const paths=roadsFor(map,leg);
      assert.equal(paths.length,3-leg);
      for(const [i,pair] of paths.entries()){
        for(const way of pair){
          assert.equal(way.type,map.roads[leg+i][way.lane].type);
          assert.equal(way.start,i?paths[i-1][0].end:151);
          assert.equal(way.at(0)[0],center);
          assert.equal(way.at(1)[0],center);
          assert.ok(way.path.every(([,y],j)=>!j||y>way.path[j-1][1]));
          assert.ok(way.end<riverY);
          if(!i)for(const t of [0,.5,1]){
            const [enemy,guard,head]=[126,76,0].map(d=>columnPoint(way,t,d)[1]);
            assert.ok(0<enemy && enemy<guard && guard<head && head<riverY);
          }
        }
      }
    }
  }
});

test('a route and an assignment preview together, but only issuing locks the road',()=>{
  const game=restore(638);
  const ridge=draft(game.s);
  const village=draft(game.s,{route:1,op:'march',unit:3});
  assert.equal(situation(ridge).attack,3);
  assert.equal(situation(ridge).defence,5);
  const v=situation(village);
  assert.equal(v.attack,2);
  assert.equal(v.defence,3);
  assert.deepEqual(v.line,[0,1,2]);
  assert.deepEqual(v.onDuty,[{id:3,op:'march'}]);
  assert.equal(movement(village).to,3/11);
  assert.equal(game.moves.length,0);
  assert.equal((board(game,village).match(/class="road-sign"/g)||[]).length,2);
  commit(game,village.a);
  const next=draft(game.s);
  assert.equal(next.f.route,1);
  assert.equal(next.fronts.length,1);
  assert.doesNotMatch(board(game,next),/class="road-sign"/);
});

test('a delayed arrival and an automatic reserve take distinct guard positions',()=>{
  const s=initial(638);
  s.reserve=s.road.pop();
  s.map.headStart=s.delay=0;
  for(const e of s.map.enemy){e.interval=1;e.force=7}
  const p=draft(s,{op:'delay'});
  assert.equal(p.a.op,'delay');
  const v=situation(p);
  assert.deepEqual(v.slots,[...p.f.ready,s.road[p.f.arrived],s.reserve]);
  assert.deepEqual(v.line,v.slots);
  assert.ok(!v.waiting.includes(s.road[p.f.arrived]));
});

test('the last party and each straggler are counted only once with a short queue',()=>{
  const s=initial(638);
  Object.assign(s,{leg:3,turn:16,bridgeTurn:12,party:0,ready:[0],road:[1,2,3],safe:[4,5,6,7,8,9,10,11]});
  const p=draft(s);
  const v=situation(p);
  assert.equal(p.a.op,'last');
  assert.deepEqual(v.span,[0,1]);
  assert.deepEqual(v.waiting,[2,3]);
  assert.deepEqual(sorted(p.losses),v.waiting);
  s.pontoon=true;
  const ferry=situation(draft(s));
  assert.equal(ferry.ferry,2);
  assert.deepEqual(ferry.waiting,[3]);
});

test('guard, convoy, bridge and ferry account for each regiment across all starting scenarios',()=>{
  const everyone=Array.from({length:12},(_,i)=>i);
  const seen=new Set();
  for(const [seed] of scenarios){
    const game=restore(seed);
    const run=play(seed,adaptive,{trace:true,horizon:seed===11?6:3});
    for(const {order} of run.moves){
      const s=game.s;
      for(const a of legalOrders(s)){
        const p=draft(s,a),v=situation(p);
        const power=v.line.reduce((n,id)=>n+s.strength[id]+Number(a.op==='equip'&&a.target===id),0);
        assert.equal(v.defence,power);
        assert.equal(v.figures.length,power);
        assert.ok(v.figures.every(id=>v.line.includes(id)));
        assert.equal(new Set(v.slots).size,v.slots.length);
        const aboard=v.span.concat(v.ferry===undefined?[]:[v.ferry]);
        assert.deepEqual(sorted([...s.lost,...s.safe,...s.scattered,...v.waiting,...v.line,
          ...v.onDuty.map(t=>t.id),...aboard]),everyone);
        if(s.leg===3){
          assert.deepEqual(sorted(aboard),sorted(p.rescued));
          assert.ok(v.span.length<=s.map.bridgeWidth);
          if(v.ferry!==undefined){assert.ok(s.pontoon);seen.add('ferry')}
          if(v.free)assert.equal(v.attack,0);
          assert.equal(v.attack>v.defence,p.next.result==='captured');
        }else{
          assert.equal(v.attack>v.defence,p.log.broke);
          const {from,to,total,remaining}=movement(p,game.journal);
          assert.ok(0<=from&&from<=to&&to<=1);
          if(s.route<0){
            assert.equal(remaining,total);
            if(total<s.map.loads[s.leg]+p.f.extra)seen.add('carryover');
          }
        }
      }
      const move=movement(draft(s,order),game.journal);
      commit(game,order);
      if(game.s.result||game.s.leg===3)continue;
      const current=movement(draft(game.s),game.journal);
      if(game.s.leg===s.leg)assert.ok(Math.abs(current.from-move.to)<1e-9);
      else assert.equal(current.from,0);
      const saved=record(game),reload=restore(saved.seed,saved.moves);
      assert.deepEqual(movement(draft(reload.s),reload.journal),current);
    }
  }
  assert.ok(seen.has('ferry')&&seen.has('carryover'));
});

test('the same miniatures identify every arm, attacker and district in the field book',async()=>{
  const {miniature,rear,opponent}=await import('../src/miniatures.js');
  const {arms,foes,roadNames}=await import('../src/retreat-model.js');
  for(const kind of [...Object.keys(arms),...Object.keys(foes),...Object.keys(roadNames)]){
    const html=miniature(kind);
    assert.match(html,/--x:[0-3];--y:[0-3]/);
    if(arms[kind])assert.match(html,new RegExp('--x:'+rear[kind]+';--y:1'));
    if(foes[kind])assert.match(html,new RegExp('--x:'+opponent[kind]%4+';--y:'+Math.floor(opponent[kind]/4)));
    if(roadNames[kind])assert.match(html,/scenery/);
  }
});

test('road signs stay on the active fork as the book zooms in',async()=>{
  const {HEIGHT,signPosition}=await import('../src/march-map.js');
  for(let leg=0;leg<3;leg++){
    const paths=roadsFor(generate(638),leg);
    for(const way of paths[0]){
      assert.ok(Math.abs(signPosition(leg)*HEIGHT/100-way.at(.5)[1])<1e-6);
    }
  }
});

test('every command has a matching enamel key on the board and in the order book',async()=>{
  const {jobs}=await import('../src/retreat-model.js');
  const {ico}=await import('../src/insignia.js');
  for(const key of Object.keys(jobs)){
    assert.match(ico(key),/class="ic cast"/);
    assert.doesNotMatch(ico(key),/undefined|NaN/);
  }
});
