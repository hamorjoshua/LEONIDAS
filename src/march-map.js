// Coordinates are in a 390-point field book. Y always increases in the
// direction of retreat. Keep each junction anchored to the same sheet.
import {queue,roadNames,foes,ordinal,jobs,roadOrdinal,showCount} from './retreat-model.js';

export const WIDTH=390, HEIGHT=514, FORK=86;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
export const center=194;
// The whole close-up, including the far bank, fits on the printed sheet.
export const riverY=452, magnification=4, crossingY=280, lastJunction=425;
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
export const approachAt=t=>[center+(1-t)*(7*Math.cos(6*t)+3*Math.sin(14*t)),FORK*t];

// A sheet has a principal road with three local deviations. Each line in
// the survey locates the main landmark, the detour landmark, the confluence
// and the next decision. A stretch of ordinary road separates the forks.
// Coordinates deliberately vary in both axes. Lane 0 is always the direct
// road, regardless of which side of the valley it runs through.
const surveys=[
  [[156,131,239,119,142,166,164,194],
   [193,240,121,255,211,293,248,313],
   [190,360,265,357,185,405,194,425]],
  [[222,131,142,148,208,179,170,209],
   [148,242,232,256,164,290,203,319],
   [224,362,132,351,207,408,194,425]],
  [[163,124,256,145,205,173,236,198],
   [222,254,137,246,159,295,143,326],
   [159,360,241,367,186,400,194,425]],
  [[184,136,262,122,213,177,245,214],
   [196,252,263,253,175,293,141,316],
   [166,353,247,357,207,395,194,425]],
  [[203,121,123,130,169,161,146,205],
   [183,259,258,238,210,293,223,312],
   [209,357,127,361,174,407,194,425]],
  [[169,135,244,147,151,187,181,212],
   [211,246,136,253,229,293,242,324],
   [218,368,135,355,181,399,194,425]]
];

// Cubic interpolation of easting along the march. A change of sign is a
// bend, never an overshoot. Flat reaches keep the planks over the water.
function course(knots){
  const slope=knots.slice(1).map(([x,y],i)=>(x-knots[i][0])/(y-knots[i][1]));
  const tangent=knots.map((_,i)=>{
    if(!i)return slope[0];
    if(i===slope.length)return slope[i-1];
    const a=slope[i-1],b=slope[i];
    return a*b<=0?0:2*a*b/(a+b);
  });
  return y=>{
    let i=0;
    while(i+2<knots.length&&y>knots[i+1][1])i++;
    const [x,a]=knots[i],[u,b]=knots[i+1],t=(y-a)/(b-a);
    return x+(u-x)*t*t*(3-2*t)+(b-a)*t*(1-t)*((1-t)*tangent[i]-t*tangent[i+1]);
  };
}

export function roadsFor(map,leg=0){
  const {seed}=map;
  const plan=surveys[seed%surveys.length];
  const mirror=Math.sin(seed*1.367)<0?-1:1;
  const east=x=>center+(x-center)*mirror;
  let fork=[center,FORK];
  return plan.map(([mx,my,dx,dy,jx,jy,fx,fy],i)=>{
    const start=fork[1],from=fork;
    const wobble=k=>Math.sin(seed*.729+i*7.41+k*19.8);
    const join=[east(jx)+4*wobble(1),jy+2*wobble(2)];
    fork=i===2?[center,lastJunction]:[east(fx)+5*wobble(3),fy+3*wobble(4)];
    const end=fork[1],merge=join[1];
    const trunk=course([join,[(join[0]+fork[0])/2+6*wobble(6),merge+(end-merge)*.54],fork]);
    return map.roads[i].map(({type,extra},lane)=>{
      const side=Math.sign((lane?dx-mx:mx-dx)*mirror);
      const wet=type==='ford'||type==='causeway';
      const [cx,cy]=[east(lane?dx:mx)+side*(lane?2*extra-3:0)+3*wobble(7+lane),
        (lane?dy:my)+3*wobble(10+lane)];
      const site=[cx,cy];
      // The post road takes the valley floor. The longer lane reaches a
      // settlement, rounds an orchard boundary or skirts the foot of a spur.
      const legIn=cy-start,legOut=merge-cy;
      const corner=type==='orchard'||type==='village';
      const [a,b]=corner?[.74,.82]:type==='ridge'?[.49,.72]:[.51,.47];
      const near=(pt,k)=>pt[0]+(cx-pt[0])*k;
      const before=[near(from,a)+wobble(14+lane)*6,start+legIn*(corner ? .49 : .52)];
      const after=[near(join,b)+wobble(16+lane)*6,cy+legOut*(corner ? .38 : .44)];
      const branch=course(wet?
        [from,[near(from,.60)+3*wobble(9),start+legIn*.38],[cx,cy-11],[cx,cy+11],join]:
        [from,before,site,after,join]);
      const forkX=fork[0];
      const xAt=y=>y<=start?from[0]:y>=end?forkX:y>=merge?trunk(y):branch(y);
      const path=Array.from({length:121},(_,k)=>{
        const y=start+(end-start)*k/120;
        return [xAt(y),y];
      });
      // Progress follows distance travelled around a bend. Scenery always
      // uses xAt(y), so an uphill switchback doesn't shift a landmark.
      const measure=[0];
      for(let k=1;k<path.length;k++){
        measure.push(measure[k-1]+Math.hypot(path[k][0]-path[k-1][0],path[k][1]-path[k-1][1]));
      }
      const length=measure.at(-1);
      const at=t=>{
        if(t<=0)return [from[0],start];
        if(t>=1)return [forkX,end];
        const d=t*length;
        let lo=0,hi=measure.length-1;
        while(hi>lo+1){
          const mid=(lo+hi)>>1;
          if(measure[mid]<d)lo=mid;else hi=mid;
        }
        const y=start+(end-start)*(lo+(d-measure[lo])/(measure[hi]-measure[lo]))/120;
        return [xAt(y),y];
      };
      // Leave the church, mill and orchards visible beside their sign.
      const offset=Math.abs(cx-center)>37 ? (legIn>legOut?-34:32) : (wet?-16:lane?8:-6);
      const label=[side<0?62:328,clamp(cy+offset,start+16,end-17)];
      return {type,lane,side,start,end,merge,site,label,at,xAt,length,path};
    });
  }).slice(leg);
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
  // The figure rows are fixed distances up the sheet from the wagon.
  // At a bend, sample the road directly under the base of each row.
  const point=way.at(progress);
  if(!behind)return point;
  const y=point[1]-behind;
  if(y>=way.start)return [way.xAt(y),y];
  if(incoming)return [incoming.xAt(y),y];
  return y>=0&&y<FORK?approachAt(y/FORK):[center,y];
}

// Space the pursuit and leave room for the movement arrow on the road ahead.
// The camera depends on committed position, never the size of a draft move.
export function fieldLayout(trail,progress){
  const way=trail.at(-1),previous=trail.at(-2);
  const [x,y]=columnPoint(way,progress);
  const [fx]=columnPoint(way,progress,15,previous);
  const [gx]=columnPoint(way,progress,33,previous);
  const [ex]=columnPoint(way,progress,58,previous);
  const [bend]=way.at(progress+34/way.length);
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
    fileX:(fx-left)*magnification,
    guard:[clamp((gx-left)*magnification,84,304),160],
    enemy:[clamp((ex-left)*magnification,84,304),60]};
}

// A single trail from the march's start, including the currently previewed
// fork. Rebuild it from committed orders, including after resuming a save.
export function marchTrail(paths,p,journal) {
  return paths.slice(0,p.s.leg+1).map((pair,i)=>{
    const lane=i===p.s.leg?p.f.route:journal.find(e=>e.leg===i).order.route;
    return pair[lane];
  });
}

export function roadTap(paths,s,x,y,scale=1) {
  for (const [leg,pair] of paths.entries()) {
    if(scale<=1.4){
      const sign=pair.find(({label:[u,v]})=>Math.abs(y-v)<18/scale&&Math.abs(x-u)<48/scale);
      if(sign)return leg===s.leg&&s.route<0?{action:'route',n:sign.lane}:{action:'overview'};
    }
    if(y<pair[0].start+3||y>pair[0].end)continue;
    const distance=pair.map(t=>Math.min(...t.path.map(([a,b])=>Math.hypot(x-a,y-b))));
    if(Math.min(...distance)>Math.max(5,26/scale))return null;
    if(leg!==s.leg||s.route>=0||y>=pair[0].merge)return {action:'overview'};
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
  if (p.lift!==undefined) onDuty.push({id:p.lift,op:'assign'});
  const detached=onDuty.map(t=>ordinal(t.id+1)+' '+(jobs[t.op]??'Awaiting orders'));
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
