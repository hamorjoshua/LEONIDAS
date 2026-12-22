import test from 'node:test';
import assert from 'node:assert/strict';
import {WIDTH,HEIGHT,roadsFor,roadTap} from '../src/march-map.js';
import {restore} from '../src/retreat-model.js';
import {whole,maxZoom,moveCamera,visibleArea,screenPoint,sheetPoint,followWagon,
  gesture,bindMapInput,cameraPlan} from '../src/map-camera.js';

const bounds={left:0,top:0,width:WIDTH,height:HEIGHT};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b);
const point=(x,y)=>({x,y});

test('pinch tracks a moving midpoint and continues as a drag after either finger lifts',()=>{
  for(const released of [0,7]){
    const g=gesture(),start={scale:2,x:-120,y:-158};
    g.down(0,point(140,220));
    g.down(7,point(240,220));
    const pin=sheetPoint(start,point(190,220));
    let pose=g.move(0,point(120,260),bounds,start);
    pose=g.move(7,point(295,260),bounds,pose);
    near(pose.scale,3.5);
    const after=sheetPoint(pose,point(207.5,260));
    near(after.x,pin.x);
    near(after.y,pin.y);
    g.up(released);
    const moved=g.move(7-released,point((released?120:295)+13,233),bounds,pose);
    near(moved.x,pose.x+13);
    near(moved.y,pose.y-27);
    near(moved.scale,pose.scale);
    g.up(7-released);
    assert.equal(g.active,false);
    assert.equal(g.moved,true);
  }
});

test('zoom and pan reach every edge without pulling past the printed sheet',()=>{
  const mid=point(170,250);
  const enlarged=moveCamera(whole,mid,mid,80);
  assert.equal(enlarged.scale,maxZoom);
  for(const x of [-10000,10000])for(const y of [-10000,10000]){
    const corner=moveCamera(enlarged,mid,point(x,y));
    const visible=visibleArea(corner);
    near(x<0?visible.x+visible.width:visible.x,x<0?WIDTH:0);
    near(y<0?visible.y+visible.height:visible.y,y<0?HEIGHT:0);
    assert.deepEqual(moveCamera(corner,mid,mid,.001),whole);
  }
  assert.deepEqual(moveCamera(whole,mid,point(21,421)),whole);
});

test('taps on a road survive off-centre zoom on short and tall phone layouts',()=>{
  const {s}=restore(638),paths=roadsFor(s.map);
  for(const [width,height] of [[320,395],[390,514],[450,553]]){
    const rect={width,height,left:17,top:99};
    for(const road of paths[0]){
      const [x,y]=road.at(.5);
      const pose=moveCamera(whole,point(x,y),point(194,250),3.7);
      const screen=screenPoint(point(rect.left+194*width/WIDTH,rect.top+250*height/HEIGHT),rect);
      const tap=sheetPoint(pose,screen);
      assert.deepEqual(roadTap(paths,s,tap.x,tap.y,pose.scale),{action:'route',n:road.lane});
      assert.equal(roadTap(paths,s,road.lane?323:67,y,pose.scale),null);
    }
  }
});

test('automatic cues respect scouting, a drag across a turn boundary and the selected road',()=>{
  const prev={leg:0,route:0,comparing:false,follow:false};
  const fork={leg:0,route:-1};
  assert.deepEqual(cameraPlan(fork,0,null,'reset'),{comparing:true,target:'map'});
  assert.deepEqual(cameraPlan(fork,1,prev,'plan'),{comparing:false,target:'field'});
  assert.deepEqual(cameraPlan(fork,0,prev,'plan'),{comparing:false,target:null});
  assert.equal(cameraPlan({leg:0,route:0},0,prev,'next').target,null);
  assert.deepEqual(cameraPlan({leg:1,route:-1},0,prev,'next'),{comparing:true,target:'map'});
  assert.deepEqual(cameraPlan({leg:1,route:-1},0,{...prev,interrupted:true},'next'),{comparing:true,target:null});
  assert.equal(cameraPlan({leg:3,route:-1},0,{...prev,leg:2},'next').target,'bridge');
  assert.equal(cameraPlan({leg:3,route:-1},0,{...prev,leg:3},'plan').target,null);
});

test('orders keep the wagon under its original point at custom zoom and leave distant scouting alone',()=>{
  const pose={scale:3.25,x:-460,y:-215};
  const before=[185,135],after=[165,172];
  const next=followWagon(pose,before,after);
  near(next.scale,pose.scale);
  near(next.x+after[0]*next.scale,pose.x+before[0]*pose.scale);
  near(next.y+after[1]*next.scale,pose.y+before[1]*pose.scale);
  const ahead={...pose,y:-1100};
  assert.deepEqual(followWagon(ahead,before,after),ahead);
});

test('map events suppress a drag, cancelled touch and pinch click while preserving the next tap',()=>{
  const events={},captured=new Set();
  const root={ownerDocument:{defaultView:{addEventListener(){}}},
    addEventListener(type,fn){events[type]=fn},
    setPointerCapture(id){captured.add(id)},
    hasPointerCapture(id){return captured.has(id)}};
  const canvas={closest:()=>true,matches:()=>true,setPointerCapture(){}};
  let taps=0,blocked=0;
  const map={bounds:()=>bounds,pose:whole,move(pose){this.pose=pose},tap(){taps++}};
  const input=bindMapInput(root,()=>map);
  const send=(type,pointerId,clientX=100,detail=1)=>events[type]({target:canvas,button:0,
    clientX,clientY:120,pointerId,detail,preventDefault(){blocked++},stopPropagation(){}});
  send('pointerdown',1);
  send('pointermove',1,103);
  send('pointerup',1);
  send('click',1);
  assert.equal(taps,1);
  send('pointerdown',2);
  send('pointerdown',3,180);
  send('pointermove',3,260);
  near(map.pose.scale,2);
  assert.ok(captured.has(2)&&captured.has(3));
  send('pointerup',3);
  send('pointerup',2);
  send('click',2);
  send('pointerdown',4);
  send('pointermove',4,135);
  send('pointerup',4);
  send('click',4);
  send('pointerdown',5);
  send('pointercancel',5);
  send('click',5);
  assert.equal(input.active,false);
  assert.equal(taps,1);
  assert.equal(blocked,3);
  send('pointerdown',6);
  send('pointerup',6);
  send('click',6);
  assert.equal(taps,2);
});
