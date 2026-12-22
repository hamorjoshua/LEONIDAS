// Coordinates are in a 390-point field book. Y always increases in the
// direction of retreat. Keep each junction anchored to the same sheet.
import {queue,roadNames,foes,ordinal,jobs,roadOrdinal} from './retreat-model.js';

export const WIDTH=390, HEIGHT=514, FORK=143;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
export const center=194;
// The whole close-up, including the far bank, fits on the printed sheet.
export const riverY=452, magnification=4, crossingY=280, lastJunction=425;
const levels=[FORK,237,331,lastJunction];
export const bridgeWindow={
  x:center-center/magnification, y:riverY-crossingY/magnification,
  width:WIDTH/magnification, height:HEIGHT/magnification
};
// The fixed point lets both scales share the same physical bridge. Use
// identical coordinates for paper, miniatures, the frame and the locator.
export const pivot={x:center,y:bridgeWindow.y*magnification/(magnification-1)};
export function cameraAt(t) {
  const scale=1+(magnification-1)*clamp(t,0,1);
  return {scale,x:pivot.x*(1-scale),y:pivot.y*(1-scale)};
}
export function onSheet(x,y){
  return [bridgeWindow.x+x/magnification,bridgeWindow.y+y/magnification];
}
export function frameAt(t){
  const {scale,x,y}=cameraAt(t);
  return {left:bridgeWindow.x*scale+x,top:bridgeWindow.y*scale+y,
    width:bridgeWindow.width*scale,height:bridgeWindow.height*scale};
}
export function bridgeTap(x,y,atBridge=false) {
  // Until the column arrives, the upper part of the frame is still a
  // playable stretch of Road III. Leave the convoy and its escorts tappable.
  return (atBridge?y>=bridgeWindow.y:y>lastJunction)&&y<=bridgeWindow.y+bridgeWindow.height&&
    x>=bridgeWindow.x&&x<=bridgeWindow.x+bridgeWindow.width;
}
export const signPosition=leg=>leg<3?(levels[leg]+levels[leg+1])*50/HEIGHT:0;
export function roadsFor(map,leg=0) {
  return map.roads.slice(leg).map((pair,index)=>pair.map(({type},lane)=>{
    const i=index+leg,start=levels[i],end=levels[i+1];
    const bias=Math.sin(map.seed*2.013+i*3.123+lane*59);
    const direction=lane?1:-1;
    const sweep=89+i*1.5+bias*3;
    const at=t=>{
      t=clamp(t,0,1);
      if(t===0||t===1)return [center,t?end:start];
      const x=center+direction*Math.pow(Math.sin(Math.PI*t),.75)*
        (sweep+3*Math.sin(4*Math.PI*t+bias)+2*Math.cos(7*Math.PI*t));
      return [x,start+(end-start)*t];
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
  if (!path||y<path.start) return [center,y];
  return path.at((y-path.start)/(path.end-path.start));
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
  const point=leg===3?[center,riverY]:columnPoint(trail.at(-1),progress);
  const poly=(way,end=1)=>Array.from({length:21},(_,i)=>way.at(i*end/20).map(Math.round).join(',')).join(' ');
  const ink=trail.map((way,i)=>poly(way,i===leg?progress:1));
  if(leg===3)ink.push(point.join(','));
  return {roads:paths.flat().map(way=>poly(way)),ink:ink.join(' '),point};
}

export function roadTap(paths,s,x,y) {
  for (const [leg,pair] of paths.entries()) {
    if(y<pair[0].start+3||y>pair[0].end-3)continue;
    if (Math.abs(y-(pair[0].start+pair[0].end)/2)<15&&
        (Math.abs(x-55)<36||Math.abs(x-334)<36)) {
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
  const name=onRiver?'River crossing':roadNames[f.type]+' · '+(s.left+f.extra)+' sections left';
  const summary=[name,threat,'Rear guard '+defence,'Column '+waiting.length,...(onRiver?[p.wave.split]:[]),
    ...detached,s.scattered.length+' scattered',s.safe.length+' safe',p.outcome,p.advance].join('. ');
  return {line,figures,slots,attack,defence,free,waiting,onDuty,casualties,threat,ferry,span,summary};
}

export function roadCaption(p) {
  const {s,f}=p;
  if (s.leg===3) return s.party>=0?'Fuse burning':s.turn+2>=s.map.deadline?'Light the fuse now':'Wave '+(s.turn-s.bridgeTurn+1);
  return 'Road '+roadOrdinal[s.leg]+' · '+roadNames[f.type];
}
