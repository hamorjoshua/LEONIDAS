import {WIDTH,HEIGHT} from './march-map.js';

const clamp=(n,low,high)=>Math.max(low,Math.min(high,n));
export const maxZoom=6;
export const whole={scale:1,x:0,y:0};

// An order preview rebuilds the DOM. Carry a player's vantage point across
// that rebuild, and across ordinary turns. Only new decisions cue a move.
export function cameraPlan(s,route,previous,reason){
  const comparing=s.leg<3&&s.route<0&&(reason==='reset'||reason==='next');
  const normal=s.leg===3?'bridge':'field';
  if(!previous||reason==='reset')return {comparing,target:comparing?'map':normal};
  const legChange=s.leg!==previous.leg;
  const choosing=reason==='route'||reason==='plan'&&(previous.comparing||route!==previous.route);
  if((legChange&&!previous.interrupted)||choosing)return {comparing,target:comparing?'map':normal};
  return {comparing,target:previous.follow?normal:null};
}

export function sheetPoint({scale,x,y},point){
  return {x:(point.x-x)/scale,y:(point.y-y)/scale};
}
export function visibleArea(pose){
  const {x,y}=sheetPoint(pose,{x:0,y:0});
  return {x,y,width:WIDTH/pose.scale,height:HEIGHT/pose.scale};
}

// Keep the paper under the original contact between the moving fingers.
// The printed edges are hard stops, including at the fully opened sheet.
export function moveCamera(pose,from,to,factor=1){
  const scale=clamp(pose.scale*factor,1,maxZoom);
  if(scale===1)return whole;
  const anchor=sheetPoint(pose,from);
  return {scale,
    x:clamp(to.x-anchor.x*scale,WIDTH*(1-scale),0),
    y:clamp(to.y-anchor.y*scale,HEIGHT*(1-scale),0)};
}

// Follow a visible wagon at the player's scale and offset. When scouting
// beyond it, leave that part of the map in place as the turn resolves.
export function followWagon(pose,origin,point){
  const x=origin[0]*pose.scale+pose.x,y=origin[1]*pose.scale+pose.y;
  if(x<0||x>WIDTH||y<0||y>HEIGHT)return pose;
  return moveCamera(pose,{x:0,y:0},{
    x:(origin[0]-point[0])*pose.scale,y:(origin[1]-point[1])*pose.scale
  });
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function screenPoint({x,y},bounds){
  return {x:(x-bounds.left)*WIDTH/bounds.width,y:(y-bounds.top)*HEIGHT/bounds.height};
}
function contacts(points,bounds){
  const [a,b]=points.values();
  const x=b?(a.x+b.x)/2:a.x,y=b?(a.y+b.y)/2:a.y;
  return {...screenPoint({x,y},bounds),span:b?Math.max(1,distance(a,b)):1};
}

// Track contacts in CSS pixels. Rebase when a finger joins or lifts, so a
// pinch can become a one-finger drag without a jump or a stray tap.
export function gesture(){
  const points=new Map();
  let dragging=false;
  return {
    get active(){return dragging&&points.size>0},
    get moved(){return dragging},
    down(id,point){
      if(!points.size)dragging=false;
      points.set(id,point);
      if(points.size>1)dragging=true;
    },
    move(id,point,bounds,pose){
      const last=points.get(id);
      if(!last||(!dragging&&distance(last,point)<5))return;
      dragging=true;
      const a=contacts(points,bounds);
      points.set(id,point);
      const b=contacts(points,bounds);
      return moveCamera(pose,a,b,b.span/a.span);
    },
    up(id,cancelled=false){
      if(points.delete(id)&&cancelled)dragging=true;
    },
    clear(){points.clear();dragging=true},
    has(id){return points.has(id)},
    ids(){return points.keys()}
  };
}

const position=e=>({x:e.clientX,y:e.clientY});
const centre={x:WIDTH/2,y:HEIGHT/2};
const arrows={ArrowRight:[-48,0],ArrowLeft:[48,0],ArrowDown:[0,-48],ArrowUp:[0,48]};

// The root survives the turn-by-turn rebuild of the board. Capture drags
// there, leaving short taps and keyboard activation on the original buttons.
export function bindMapInput(root,current){
  const drag=gesture();
  const onMap=e=>e.target.closest('.atlas');
  function takeOver(){
    for(const id of drag.ids()){
      if(!root.hasPointerCapture(id))root.setPointerCapture(id);
    }
  }
  root.addEventListener('pointerdown',e=>{
    const map=current();
    if(!map||!onMap(e)||e.button!==0)return;
    drag.down(e.pointerId,position(e));
    if(drag.active){
      takeOver();
      map.move(map.pose);
    }else e.target.setPointerCapture(e.pointerId);
  });
  root.addEventListener('pointermove',e=>{
    const map=current();
    if(!map||!drag.has(e.pointerId))return;
    const next=drag.move(e.pointerId,position(e),map.bounds(),map.pose);
    if(!next)return;
    takeOver();
    map.move(next);
  });
  root.addEventListener('pointerup',e=>drag.up(e.pointerId));
  root.addEventListener('pointercancel',e=>drag.up(e.pointerId,true));
  root.addEventListener('lostpointercapture',e=>{
    if(!root.hasPointerCapture(e.pointerId))drag.up(e.pointerId,true);
  });
  root.ownerDocument.defaultView.addEventListener('blur',()=>drag.clear());
  root.addEventListener('click',e=>{
    if(!onMap(e))return;
    if(e.detail&&drag.moved){
      e.preventDefault();
      e.stopPropagation();
    }else if(e.target.matches('.atlas-troops'))current()?.tap(e);
  },true);
  // Safari also emits native gesture events. Leave page magnification and
  // ordinary scrolling alone everywhere outside the map.
  for(const type of ['gesturestart','gesturechange']){
    root.addEventListener(type,e=>{if(onMap(e))e.preventDefault()},{passive:false});
  }
  root.addEventListener('wheel',e=>{
    const map=current();
    if(!map||!onMap(e)||!e.deltaY)return;
    e.preventDefault();
    const anchor=screenPoint(position(e),map.bounds());
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?HEIGHT:1);
    const factor=Math.exp(clamp(-delta*(e.ctrlKey ? .01 : .0025),-.65,.65));
    map.move(moveCamera(map.pose,anchor,anchor,factor));
  },{passive:false});
  root.addEventListener('keydown',e=>{
    const map=current();
    if(!map||!e.target.matches('.sheet')||e.ctrlKey||e.metaKey||e.altKey)return;
    const offset=arrows[e.key];
    if(offset)map.move(moveCamera(map.pose,centre,{x:centre.x+offset[0],y:centre.y+offset[1]}));
    else if(['+','=','-'].includes(e.key))map.move(moveCamera(map.pose,centre,centre,e.key==='-' ? .8 : 1.25));
    else if(e.key==='0')map.move(whole);
    else if(e.key==='Home')map.recenter();
    else return;
    e.preventDefault();
  });
  return drag;
}
