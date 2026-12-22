import test from 'node:test';
import assert from 'node:assert/strict';
import {generate} from '../sim/scenario.js';
import {initial,legalOrders} from '../sim/campaign.js';
import {play} from '../sim/play.js';
import {adaptive} from '../sim/players.js';
import {draft,restore,commit,record,scenarios,planOperation} from '../src/retreat-model.js';
import {survey,aspect} from '../src/map-scenery.js';
import {board} from '../src/retreat-board.js';
import {groups,overview} from '../src/retreat-panels.js';
import {roadsFor,columnPoint,movement,situation,center,riverY,roadTap,marchTrail,
  WIDTH,HEIGHT,cameraAt,frameAt,bridgeTap,onSheet,bridgeWindow,crossingY,lastJunction,
  fieldLayout,initialView,magnification} from '../src/march-map.js';

const sorted=ids=>ids.slice().sort((a,b)=>a-b);

test('a continuous fourfold zoom fills the field book with the marked part of the march map',()=>{
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
  const {x,y,width,height}=bridgeWindow;
  assert.ok(x>0&&y>0&&x+width<=WIDTH&&y+height<=HEIGHT);
  assert.deepEqual(frameAt(0),{left:x,top:y,width,height});
  assert.deepEqual(onSheet(center,crossingY),[center,riverY]);
  const full=cameraAt(1);
  assert.equal(full.scale,4);
  // Both rectangle corners, the bridge, ferry and battery must register.
  for(const [u,v] of [[0,0],[WIDTH,HEIGHT],[center,crossingY],[90,257],[271,390]]){
    const [xx,yy]=onSheet(u,v);
    near(xx*full.scale+full.x,u);
    near(yy*full.scale+full.y,v);
  }
  let old=0;
  for(let i=0;i<=40;i++){
    const t=i/40,pose=cameraAt(t),r=frameAt(t);
    assert.ok(r.width>old);
    old=r.width;
    near(r.left+center*r.width/WIDTH,center);
    near(r.top+crossingY*r.height/HEIGHT,riverY*pose.scale+pose.y);
    assert.ok(r.left>=0&&r.top>=0&&r.left+r.width<=WIDTH&&r.top+r.height<=HEIGHT);
  }
  assert.deepEqual(frameAt(1),{left:0,top:0,width:WIDTH,height:HEIGHT});
  assert.ok(bridgeTap(center,riverY));
  assert.ok(!bridgeTap(center,lastJunction));
  assert.ok(bridgeTap(center,lastJunction,true));
  assert.ok(!bridgeTap(30,riverY));
});

test('the close view tracks the wagon at bridge scale on both sides of every fork',()=>{
  for(const seed of [1,11,79,638,4146,6546,9999]){
    const paths=roadsFor(generate(seed));
    for(const [leg,pair] of paths.entries())for(const road of pair){
      for(const prior of paths[leg-1]??[null]){
        const trail=prior?[prior,road]:[road];
        if(prior)assert.deepEqual(fieldLayout([prior],1),fieldLayout(trail,0));
        let lastY=-1;
        for(let step=0;step<=40;step++){
          const {area,point,column,guard,enemy,fileX}=fieldLayout(trail,step/40);
          assert.equal(area.width,bridgeWindow.width);
          assert.equal(area.height,bridgeWindow.height);
          assert.ok(area.x>=0&&area.x+area.width<=WIDTH);
          assert.ok(area.y>lastY&&area.y+area.height<=HEIGHT);
          lastY=area.y;
          const pose=cameraAt(1,area);
          assert.equal(pose.scale,magnification);
          assert.ok(Math.abs(point[0]*pose.scale+pose.x-column[0])<1e-8);
          assert.ok(Math.abs(point[1]*pose.scale+pose.y-column[1])<1e-8);
          const [fx,fy]=columnPoint(road,step/40,15,prior);
          assert.ok(Math.abs(fx*pose.scale+pose.x-fileX)<1e-8);
          assert.ok(Math.abs(fy*pose.scale+pose.y-(column[1]-60))<1e-8);
          assert.ok(column[0]>=107&&column[0]<=WIDTH-107);
          assert.ok(guard[0]>=80&&guard[0]<=WIDTH-80);
          assert.ok(enemy[0]>=80&&enemy[0]<=WIDTH-80);
          assert.ok(enemy[0]-64>0&&enemy[0]+64<WIDTH);
          assert.ok(enemy[1]<guard[1]&&guard[1]<column[1]);
        }
      }
    }
  }
});

test('only route choices automatically open the map on a resumed campaign',()=>{
  const game=restore(638);
  const forks=[];
  for(const {order} of play(638,adaptive,{trace:true,horizon:3}).moves){
    const {s,journal}=game;
    const saved=record(game),reload=restore(saved.seed,saved.moves);
    const p=draft(s,order);
    const view=initialView(s);
    assert.equal(initialView(reload.s),view);
    if(view==='map'){
      forks.push(s.leg);
      assert.equal(p.fronts.length,2);
      const other=draft(s,{route:1-order.route});
      const paths=roadsFor(s.map);
      const area=preview=>fieldLayout(marchTrail(paths,preview,journal),movement(preview,journal).from).area;
      assert.deepEqual(area(p),area(other));
      assert.match(board(game,p),/Compare roads/);
      assert.equal(overview(game,p).match(/data-do="route"/g).length,2);
      assert.equal(board(game,p).match(/class="road-sign"/g).length,2);
      assert.deepEqual(record(game),saved);
    }else{
      assert.equal(view,s.leg===3?'bridge':'field');
      assert.equal(p.fronts.length,1);
      assert.doesNotMatch(board(game,p),/Compare roads|class="road-sign"/);
      assert.doesNotMatch(overview(game,p),/data-do="route"/);
    }
    commit(game,order);
  }
  assert.deepEqual(forks,[0,1,2]);
});

test('every leg and wave has a continuous map without camera buttons',()=>{
  const game=restore(638),paths=roadsFor(game.s.map);
  const seen=new Set();
  for(const {order} of play(638,adaptive,{trace:true,horizon:3}).moves){
    const saved=structuredClone(game);
    const preview=draft(game.s,order),leg=game.s.leg;
    const html=board(game,preview);
    seen.add(leg);
    assert.match(html,/aria-describedby="map-help"/);
    assert.doesNotMatch(html,/map-lens|Change road|Full map|data-do="(zoom|compare|bridge|column)"/);
    assert.match(html,/class="army-frame"/);
    const reload=restore(saved.s.map.seed,saved.moves);
    const resume=draft(reload.s);
    assert.deepEqual(movement(resume,reload.journal)?.from,movement(preview,game.journal)?.from);
    if(leg===3){
      assert.match(html,/data-view="bridge"/);
    }else{
      const {from}=movement(preview,game.journal);
      const current=fieldLayout(marchTrail(paths,preview,game.journal),from);
      assert.deepEqual(current.point,columnPoint(paths[leg][order.route],from));
      assert.deepEqual(current.area,fieldLayout(marchTrail(paths,resume,reload.journal),from).area);
      assert.ok(html.includes('data-view="'+(game.s.route<0?'map':'field')+'"'));
    }
    assert.deepEqual(game,saved);
    assert.deepEqual(preview.a,order);
    commit(game,order);
  }
  assert.deepEqual([...seen],[0,1,2,3]);
});

test('every generated fork runs down to its junction, with the enemy behind the guard',()=>{
  for(let seed=1;seed<=10000;seed++){
    const map=generate(seed);
    const all=roadsFor(map);
    for(let leg=0;leg<3;leg++){
      const paths=leg?roadsFor(map,leg):all;
      assert.equal(paths.length,3-leg);
      for(const [i,pair] of paths.entries()){
        for(const way of pair){
          assert.equal(way.type,map.roads[leg+i][way.lane].type);
          if(!leg&&!i)assert.equal(way.start,86);
          if(leg+i===2)assert.equal(way.end,lastJunction);
          assert.ok(way.end-way.merge>=14);
          assert.equal(way.merge,pair[0].merge);
          assert.equal(way.xAt(way.merge+6),pair[0].xAt(way.merge+6));
          assert.ok(pair[1].length>pair[0].length);
          assert.deepEqual(way.at(.5),all[leg+i][way.lane].at(.5));
          assert.deepEqual(way.at(0),pair[0].at(0));
          assert.deepEqual(way.at(1),pair[0].at(1));
          if(leg+i===0)assert.equal(way.at(0)[0],center);
          else assert.deepEqual(way.at(0),all[leg+i-1][0].at(1));
          if(leg+i===2)assert.equal(way.at(1)[0],center);
          assert.ok(way.path.every(([x])=>x>104&&x<WIDTH-104));
          assert.equal(pair[0].side,-pair[1].side);
          assert.ok((way.site[0]-pair[1-way.lane].xAt(way.site[1]))*way.side>50);
          for(const f of [.15,.33,.50,.78,.95]){
            const y=way.start+(way.merge-way.start)*f;
            assert.ok((pair[1].xAt(y)-pair[0].xAt(y))*pair[1].side>0);
          }
          assert.ok(way.path.every(([,y],j)=>!j||y>way.path[j-1][1]));
          assert.ok(way.end<riverY);
          if(!i)for(const t of [0,.5,1]){
            const [enemy,guard,head]=[58,33,0].map(d=>columnPoint(way,t,d)[1]);
            assert.ok(0<enemy && enemy<guard && guard<head && head<riverY);
          }
        }
      }
    }
  }
});

test('the same seed places the same landmarks in the field, on the map and after reloading',()=>{
  for(const seed of [1,3,11,17,79,638,4146,6546,10000]){
    const map=generate(seed);
    const {pieces,tracks,plots}=survey(roadsFor(map),seed);
    const restored=restore(seed);
    const replay=survey(roadsFor(restored.s.map),seed);
    assert.deepEqual(replay.pieces,pieces);
    assert.deepEqual(replay.plots,plots);
    assert.deepEqual(replay.tracks,tracks);
    assert.ok(pieces.every((p,i)=>i===0||pieces[i-1].y<=p.y));
    assert.ok(pieces.every(p=>aspect[p.tile]&&p.x-p.w/2>=10&&p.x+p.w/2<=WIDTH-10&&p.y-p.h>=0&&p.y<HEIGHT));
  }
});

test('miniature bases leave both roads open across the campaign pool',()=>{
  const seen=new Set();
  for(let seed=1;seed<=10000;seed++){
    const paths=roadsFor(generate(seed));
    const {pieces,water,hills,plots}=survey(paths,seed);
    const count=t=>paths.flat().filter(w=>w.type===t).length;
    assert.equal(hills.length,count('ridge'));
    assert.equal(pieces.filter(p=>p.tile===24).length,1+count('ford'));
    assert.equal(plots.filter(p=>p.kind==='orchard').length,count('orchard'));
    assert.equal(plots.filter(p=>p.kind==='village').length,1+count('village'));
    for(const piece of pieces){
      const {x,y,tile}=piece;
      if(tile===12)continue;
      for(const r of water){
        if(x>=r.start&&x<=r.end)assert.ok(y<r.bank(x,-1)||y>r.bank(x,1));
      }
      if(tile===24)assert.ok(water.some(r=>x>=r.start&&x<=r.end&&Math.abs(y-r.bank(x,-1))<6));
    }
    for(const pair of paths){
      for(const way of pair){
        const {type,start,end}=way;
        seen.add(type);
        let fruitTrees=0,spans=0;
        for(const {tile,x,y,w,h} of pieces){
          if(y<start||y>end)continue;
          if(tile===2)fruitTrees++;
          if(tile===12){
            assert.equal(x,pair[0].site[0]);
            const channel=water.find(w=>w.cy===pair[0].site[1]);
            assert.ok(channel.marsh&&y>=channel.bank(x,1)&&y-h<=channel.bank(x,-1));
            assert.equal(pair[0].xAt(y),x);
            assert.equal(pair[0].xAt(y-22),x);
            spans++;
            continue;
          }
          // Check the foot of each base and the middle of its silhouette.
          for(const height of [y,y-h*.46]){
            const dx=Math.abs(x-way.xAt(height));
            if(dx<3+w*.46)assert.fail('Seed '+seed+' piece '+tile+' covers '+type);
          }
        }
        if(type==='orchard')assert.equal(fruitTrees,9);
        if(!way.lane)assert.equal(spans,Number(type==='causeway'));
      }
    }
  }
  assert.equal(seen.size,6);
});

test('the trail, guard and convoy stay on the same sheet through both junctions and reloads',()=>{
  const game=restore(638),paths=roadsFor(game.s.map);
  const legs=[];
  for(const {order} of play(638,adaptive,{trace:true,horizon:3}).moves){
    const p=draft(game.s,order);
    if(p.s.leg===3)break;
    const before=marchTrail(paths,p,game.journal);
    const to=movement(p,game.journal).to;
    commit(game,order);
    const {s}=game;
    if(s.leg===3)break;
    const saved=record(game),reload=restore(saved.seed,saved.moves);
    for(const [leg,pair] of paths.entries())for(const road of pair){
      const tap=s.route<0&&s.leg===leg?{action:'route',n:road.lane}:{action:'overview'};
      assert.deepEqual(roadTap(paths,s,...road.at(.5)),tap);
      assert.deepEqual(roadTap(paths,s,...road.label),tap);
    }
    if(p.s.leg===s.leg)continue;
    legs.push(s.leg);
    for(const route of [0,1]){
      const preview=draft(reload.s,{route});
      const trail=marchTrail(paths,preview,reload.journal);
      assert.deepEqual(trail.slice(0,-1),before);
      assert.equal(trail.at(-1).lane,route);
      for(const d of [0,15,33,58]){
        assert.deepEqual(columnPoint(trail.at(-1),0,d,trail.at(-2)),columnPoint(before.at(-1),to,d));
      }
      assert.ok(overview(reload,preview).includes((s.left+preview.f.extra)+' sections · '));
    }
  }
  assert.deepEqual(legs,[1,2]);
});

test('changing a road never substitutes a different recipient for tools',()=>{
  const game=restore(79);
  const order=draft(game.s,{route:0,op:'equip',unit:1,target:2}).a;
  assert.equal(order.target,2);
  const other=draft(game.s,{...order,route:1});
  assert.ok(other.legal.some(a=>a.op==='equip'&&a.target===0));
  assert.equal(other.a.op,'stand');
  assert.match(board(game,other),/Equip unavailable here. Hold selected/);
  assert.equal(game.moves.length,0);
});

test('changing a crossing to an improvised fuse party keeps as many passengers as possible',()=>{
  const s=initial(638);
  Object.assign(s,{leg:3,turn:14,bridgeTurn:10,ready:[4,5,6,7],road:[],safe:[0,1,2,3,8,9,10,11],pontoon:true,tools:0});
  const cross=draft(s,{op:'cross',target:3});
  assert.equal(cross.wave.split,'Bridge 2 · Ferry 1');
  const light=draft(s,planOperation(cross,'light'));
  assert.equal(light.a.target,2);
  assert.equal(light.wave.split,'Bridge 1 · Ferry 1');
  assert.equal(planOperation(light,'cross').target,2);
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
  const html=board({s,journal:[]},p);
  assert.match(html,/Reserve committed/);
  assert.ok(html.includes('Marching column <span>· '+v.waiting.length+'</span>'));
  assert.ok(html.includes('data-do="unit" data-n="'+s.road[p.f.arrived]+'"'));
});

test('a stalled convoy previews no movement',()=>{
  const run=play(4146,adaptive,{trace:true,horizon:3});
  const game=restore(4146,run.moves.slice(0,3).map(m=>m.order));
  const p=draft(game.s);
  assert.equal(p.log.advance,0);
  const {from,to}=movement(p,game.journal);
  assert.equal(to,from);
  assert.match(board(game,p),/No advance/);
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
        const assignments=new Map(groups(s,p));
        assert.deepEqual(assignments.get('Marching column')??[],v.waiting);
        assert.deepEqual(assignments.get('Guard in formation')??[],v.line);
        assert.deepEqual(sorted([...s.lost,...s.safe,...s.scattered,...v.waiting,...v.line,
          ...v.onDuty.map(t=>t.id),...aboard]),everyone);
        if(s.leg===3){
          assert.deepEqual(sorted(aboard),sorted(p.rescued));
          assert.ok(v.span.length<=p.wave.capacity);
          assert.equal(a.target+Number(p.wave.automatic),p.rescued.length);
          if(a.op!=='last'){
            assert.ok(board(game,p).includes(`data-n="${p.legal.indexOf(p.a)}" aria-pressed="true">${p.rescued.length}</button>`));
          }
          if(v.ferry!==undefined){
            assert.ok(s.pontoon);
            seen.add(p.wave.automatic?'automatic':'optional');
            assert.deepEqual(assignments.get('Aboard the ferry'),[v.ferry]);
          }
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
  assert.ok(seen.has('automatic')&&seen.has('optional')&&seen.has('carryover'));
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

test('signs and route cards follow the physical side of a fork even when the valley is mirrored',()=>{
  const sides=new Set();
  for(const seed of [638,3,5,4146,11,79,289,9999]){
    const game=restore(seed),p=draft(game.s);
    const paths=roadsFor(game.s.map);
    const html=board(game,p).split('class="alternatives">')[1];
    const left=paths[0].find(w=>w.side===-1);
    assert.equal(Number(html.match(/data-n="([01])"/)[1]),left.lane);
    sides.add(left.lane);
    for(const [leg,pair] of paths.entries()){
      const state={route:-1,leg};
      for(const way of pair){
        assert.equal(Math.sign(way.label[0]-center),way.side);
        assert.deepEqual(roadTap(paths,state,...way.label),{action:'route',n:way.lane});
        assert.deepEqual(roadTap(paths,state,...way.site,4),{action:'route',n:way.lane});
        assert.deepEqual(roadTap(paths,state,way.xAt(way.end-2),way.end-2),{action:'overview'});
      }
    }
  }
  assert.equal(sides.size,2);
});

test('every command has a matching enamel key on the board and in the order book',async()=>{
  const {jobs}=await import('../src/retreat-model.js');
  const {ico}=await import('../src/insignia.js');
  for(const key of Object.keys(jobs)){
    assert.match(ico(key),/class="ic cast"/);
    assert.doesNotMatch(ico(key),/undefined|NaN/);
  }
});
