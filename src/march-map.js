// Coordinates are in a 390-point field book. Y always increases in the
// direction of retreat. Keep each junction anchored to the same sheet.
import {queue,roadNames,foes,ordinal,jobs,roadOrdinal,showCount} from './retreat-model.js';

export const WIDTH=390, HEIGHT=514, FORK=86;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
export const center=194;
// The whole close-up, including the far bank, fits on the printed sheet.
export const riverY=452, magnification=4, crossingY=280, lastJunction=425;
const levels=[FORK,199,312,lastJunction];
export const initialView=s=>s.leg===3?'bridge':s.route<0?'map':'field';
export const bridgeWindow={
  x:center-center/magnification, y:riverY-crossingY/magnification,
  width:WIDTH/magnification, height:HEIGHT/magnification
};
// The two close views have the same scale. Only the position changes.
export function cameraAt(t,area=bridgeWindow) {
  const k=clamp(t,0,1);
  return {scale:1+(magnification-1)*k,x:-area.x*magnification*k,y:-area.y*magnification*k};
}
export function onSheet(x,y){
  return [bridgeWindow.x+x/magnification,bridgeWindow.y+y/magnification];
}
export function frameAt(t,area=bridgeWindow){
  const {scale,x,y}=cameraAt(t,area);
  return {left:area.x*scale+x,top:area.y*scale+y,
    width:area.width*scale,height:area.height*scale};
}
export function bridgeTap(x,y,atBridge=false) {
  // Until the column arrives, the upper part of the frame is still a
  // playable stretch of Road III. Leave the convoy and its escorts tappable.
  return (atBridge?y>=bridgeWindow.y:y>lastJunction)&&y<=bridgeWindow.y+bridgeWindow.height&&
    x>=bridgeWindow.x&&x<=bridgeWindow.x+bridgeWindow.width;
}
export const signPosition=leg=>leg<3?(levels[leg]+levels[leg+1])*50/HEIGHT:0;
export const approachAt=t=>[center+(1-t)*(7*Math.cos(6*t)+3*Math.sin(14*t)),FORK*t];

// Lateral distances at six intervals of equal southward travel. A causeway
// crosses its marsh in a straight run, a ridge road bends along a spur and
// the village road skirts the edge of the square. The march is always down.
const courses={
  ridge:    [0,13,38,44,35,24,0],
  plain:    [0,17,27,37,36,15,0],
  ford:     [0,22,32,34,40,26,0],
  causeway: [0,21,39,40,38,21,0],
  orchard:  [0,19,44,48,38,17,0],
  village:  [0,23,39,41,48,32,0]
};
function interpolate(positions,t){
  const n=positions.length-1,u=t*n,i=Math.floor(u),r=u-i;
  const a=positions[i],b=positions[i+1];
  const m=i?(b-positions[i-1])*.5:b-a;
  const p=i+2>n?b-a:(positions[i+2]-a)*.5;
  return a+r*(m+r*((3-2*r)*(b-a)+(r-2)*m+(r-1)*p));
}
export function roadsFor(map,leg=0) {
  const sway=Math.sin(map.seed*.3187)<0?-1:1;
  const forks=[center,center+sway*(12+map.seed%6),center-sway*(9+map.seed%7),center];
  return map.roads.slice(leg).map((pair,index)=>pair.map(({type,extra},lane)=>{
    const i=index+leg,start=levels[i],end=levels[i+1];
    const phase=map.seed*2.013+i*3.123+lane*59;
    const direction=lane?1:-1;
    const reverse=Math.sin(phase)<0;
    const course=courses[type];
    const offsets=course.map((_,j)=>{
      const t=j/(course.length-1);
      if(!j)return forks[i];
      if(t===1)return forks[i+1];
      const base=course[reverse?course.length-1-j:j];
      const bend=base*(1+.043*Math.cos(phase)+extra*.024)+
        Math.sin(phase+2.4*j)*(type==='causeway'?.65:3.2);
      return forks[i]*(1-t)+forks[i+1]*t+direction*bend;
    });
    const at=t=>{
      if(t<=0)return [forks[i],start];
      if(t>=1)return [forks[i+1],end];
      return [interpolate(offsets,t),start+(end-start)*t];
    };
    return {type,lane,start,end,at,path:Array.from({length:81},(_,k)=>at(k/80))};
  }));
}

// Rescaled positions for animation only. No campaign state is mutated here.
export function movement(p,journal=[]) {
  const {s,f,log}=p;
  if (s.leg===3) return null;
  // Excess movement on the previous road reduces both new choices.
  const entry=journal.findLast(e=>e.leg===s.leg-1);
  const total=(entry?.remaining??s.map.loads[s.leg])+s.map.roads[s.leg][f.route].extra;
  const remaining=s.left+f.extra;
  const from=total>0?clamp(1-remaining/total,0,1):1;
  const to=remaining<=log.advance?1:clamp(from+log.advance/total,from,1);
  return {from,to,remaining,total};
}
export function columnPoint(way,progress,behind=0,incoming) {
  const y=way.start+progress*(way.end-way.start)-behind;
  const path=y<way.start?incoming:way;
  if(!path||y<path.start)return y>=0&&y<FORK?approachAt(y/FORK):[center,y];
  return path.at((y-path.start)/(path.end-path.start));
}

// All distances are on the same printed map. Keep the pursuit clear of
// the inset and show enough of the road ahead to read the movement arrow.
// The camera depends on committed position, never the size of a draft move.
export function fieldLayout(trail,progress){
  const way=trail.at(-1),previous=trail.at(-2);
  const [x,y]=columnPoint(way,progress);
  const [gx]=columnPoint(way,progress,33,previous);
  const [ex]=columnPoint(way,progress,58,previous);
  const [bend]=way.at(progress+34/(way.end-way.start));
  // Centre a junction on arrival, before either of its two roads is
  // chosen. Ease into the next bend and leave room for the march arrow.
  const weight=clamp(Math.min(progress,1-progress)*7,0,1);
  const ahead=x+(bend-x)*weight;
  const ideal=(x*2+gx+ex+ahead)/5-center/magnification;
  const low=Math.max(x-70,ahead-89),high=Math.min(x-27,ahead-8);
  const goal=clamp(clamp(ideal,low,high),x-70,x-27);
  const left=(1-weight)*(x-center/magnification)+weight*goal;
  const area={x:left,y:y-73,width:bridgeWindow.width,height:bridgeWindow.height};
  return {area,point:[x,y],
    column:[(x-left)*magnification,292],
    guard:[clamp((gx-left)*magnification,84,304),160],
    enemy:[clamp((ex-left)*magnification,84,304),60],
    insetLeft:(ex-left)*magnification>210};
}

// A single trail from the march's start, including the currently previewed
// fork. Rebuild it from committed orders, including after resuming a save.
export function marchTrail(paths,p,journal) {
  return paths.slice(0,p.s.leg+1).map((pair,i)=>{
    const lane=i===p.s.leg?p.f.route:journal.find(e=>e.leg===i).order.route;
    return pair[lane];
  });
}

// The little map in the close-up uses the actual roads, including the
// distance already covered on the current road. No projected move is inked.
export function locator(p,journal) {
  const paths=roadsFor(p.s.map);
  const trail=marchTrail(paths,p,journal);
  const leg=p.s.leg;
  const progress=movement(p,journal)?.from;
  const {point,area}=leg===3?{point:[center,riverY],area:bridgeWindow}:fieldLayout(trail,progress);
  const poly=(way,end=1)=>Array.from({length:21},(_,i)=>way.at(i*end/20).map(Math.round).join(',')).join(' ');
  const ink=trail.map((way,i)=>poly(way,i===leg?progress:1));
  if(leg===3)ink.push(point.join(','));
  return {roads:paths.flat().map(way=>poly(way)),approach:poly({at:approachAt}),ink:ink.join(' '),point,area};
}

export function roadTap(paths,s,x,y) {
  for (const [leg,pair] of paths.entries()) {
    if(y<pair[0].start+3||y>pair[0].end-3)continue;
    if (Math.abs(y-(pair[0].start+pair[0].end)/2)<15&&
        (Math.abs(x-67)<49||Math.abs(x-323)<49)) {
      return leg===s.leg&&s.route<0?{action:'route',n:Number(x>center)}:{action:'overview'};
    }
    const distance=pair.map(t=>Math.min(...t.path.map(([a,b])=>Math.hypot(x-a,y-b))));
    if(Math.min(...distance)>26)return null;
    if(leg!==s.leg||s.route>=0)return {action:'overview'};
    return {action:'route',n:distance[0]<distance[1]?0:1};
  }
  return null;
}

export function situation(p) {
  const {s,a,f,log,losses,rescued,dispersed}=p;
  const {attack,defence,line}=log.contact;
  const onRiver=s.leg===3;
  const free=onRiver&&(s.party>=0||s.grace>0);
  // Keep gaps where an order took someone out of the original line. An
  // extra arrival and a committed reserve can join it on the same turn.
  const slots=f.ready.concat(line.filter(id=>!f.ready.includes(id)));
  // Equipment raises the recipient's strength before the attack, even
  // if the kit is lost again while resolving this same contact.
  const figures=line.flatMap(id=>Array(s.strength[id]+Number(a.op==='equip'&&a.target===id)).fill(id));
  const waiting=queue(s,f).filter(id=>!line.includes(id)&&(!onRiver||!rescued.includes(id)));
  if (a.op==='last') waiting.push(...f.ready.filter(id=>!rescued.includes(id)));
  const onDuty=s.posted.map(t=>({id:t.id,op:t.job}));
  if (s.reserve>=0&&!line.includes(s.reserve)) onDuty.push({id:s.reserve,op:'reserve'});
  if (a.unit>=0&&!line.includes(a.unit)&&!rescued.includes(a.unit)) onDuty.push({id:a.unit,op:a.op});
  const detached=onDuty.map(t=>ordinal(t.id+1)+' '+jobs[t.op]);
  const casualties=losses.concat(dispersed);
  const threat=free?'Unopposed':foes[f.kind]+' '+attack;
  const {span=[],ferry}=p.wave??{};
  const name=onRiver?'River crossing':roadNames[f.type]+' · '+showCount(s.left+f.extra,'section')+' left';
  const summary=[name,threat,'Rear guard '+defence,'Column '+waiting.length,...(onRiver?[p.wave.split]:[]),
    ...detached,s.scattered.length+' scattered',s.safe.length+' safe',p.outcome,p.advance].join('. ');
  return {line,figures,slots,attack,defence,free,waiting,onDuty,casualties,threat,ferry,span,summary};
}

export function roadCaption(p) {
  const {s,f}=p;
  if (s.leg===3) return s.party>=0?'Fuse burning':s.turn+2>=s.map.deadline?'Light the fuse now':'Wave '+(s.turn-s.bridgeTurn+1);
  return 'Road '+roadOrdinal[s.leg]+' · '+roadNames[f.type];
}
