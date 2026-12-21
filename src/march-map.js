// Coordinates are in a 390-point field book. Y always increases in the
// direction of retreat. The current road is enlarged at each new junction.
import {queue,roadNames,foes,ordinal,jobs,roadOrdinal} from './retreat-model.js';
import {skilled} from '../sim/bridge.js';

export const WIDTH=390, HEIGHT=514, FORK=151;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
export const center=194;
export const riverY=484;
const levels=[[FORK,253,356,456],[FORK,304,456],[FORK,456]];
export const signPosition=leg=>leg<3?(FORK+levels[leg][1])*50/HEIGHT:0;
export function roadsFor(map,leg) {
  if (leg===3) return [];
  const ys=levels[leg];
  return map.roads.slice(leg).map((pair,i)=>pair.map(({type},lane)=>{
    const start=ys[i], end=ys[i+1];
    const bias=Math.sin(map.seed*2.013+(leg+i)*3.123+lane*59);
    const direction=lane?1:-1;
    const sweep=(i===0?89:111+i*9)+bias*4;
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
  const to=total>0?clamp(from+log.advance/total,from,1):1;
  return {from,to,remaining,total};
}
export function columnPoint(way,progress,behind=0) {
  const y=way.start+progress*(way.end-way.start)-behind;
  if (y<way.start) return [center,y];
  return way.at((y-way.start)/(way.end-way.start));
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
  // When the back of the queue is empty, the pontoon adds one place at
  // the head. The engine counts its passenger in the same rescue list.
  const width=a.op==='last'?1+Number(skilled(s,a.unit)):
    s.map.bridgeWidth-Number(a.op==='light'&&!log.trained);
  const ferry=log.ferry??(onRiver&&s.pontoon&&rescued.length>width?rescued.at(-1):undefined);
  const span=onRiver?rescued.filter(i=>i!==ferry):[];
  const name=onRiver?'River crossing':roadNames[f.type]+' · '+(s.left+f.extra)+' sections left';
  const summary=[name,threat,'Rear guard '+defence,'Column '+waiting.length,
    ...detached,s.scattered.length+' scattered',s.safe.length+' safe',p.outcome,p.advance].join('. ');
  return {line,figures,slots,attack,defence,free,waiting,onDuty,casualties,threat,ferry,span,summary};
}

export function roadCaption(p) {
  const {s,f}=p;
  if (s.leg===3) return s.party>=0?'Fuse burning':s.turn+2>=s.map.deadline?'Light the fuse now':'Wave '+(s.turn-s.bridgeTurn+1);
  return 'Road '+roadOrdinal[s.leg]+' · '+roadNames[f.type];
}
