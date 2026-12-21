import {WIDTH,HEIGHT,center,riverY,roadsFor,columnPoint,movement,situation,marchTrail,roadTap} from './march-map.js';
import {brushes,ready} from './field-art.js';
import {ordinal,jobs,roadNames,roadOrdinal} from './retreat-model.js';
import {rear,opponent} from './miniatures.js';

const blue='#072b5d',red='#910f0a',green='#174f38',amber='#784119';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=k=>k*k*(3-2*k);
const stepAt=(k,lo,hi)=>ease(clamp((k-lo)/(hi-lo),0,1));
const offset=(i,n,step)=>(i-(n-1)/2)*step;

function caption(b,hits,action,x,y,label,color,n){
  const w=b.plaque(x,y,label,color);
  hits.push({action,n,x,y,w:w+4,h:13});
}
function regiment(b,hits,s,id,x,y,size,front=false,opacity=1){
  b.soldier(rear[s.map.roster[id]]+(front?4:0),x,y,size,opacity);
  hits.push({action:'unit',n:id,x,y:y-size*.45,w:size*.28,h:size*.47});
}

function contact(b,p,v,k,hits,x,y,ex=center){
  const {s,f,a}=p;
  const ey=y-46+Math.sin(k*Math.PI)*6;
  if(v.free){
    caption(b,hits,'pursuit',center,ey-23,a.op==='last'?'Last wave':'Unopposed',green);
  }else{
    const wide=['battery','screen'].includes(f.kind);
    const n=Math.max(1,v.attack);
    const dx=Math.min(wide?34:23,104/n);
    const size=Math.min(42,dx*(wide?1.05:1.86));
    for(let i=0;i<n;i++){
      const id=f.kind==='cavalry'&&i===Math.floor(n/2)?11:opponent[f.kind];
      b.soldier(id,ex+offset(i,n,dx),ey,size,v.attack?1:.52);
    }
    caption(b,hits,'pursuit',ex+(ex<178?1:-1)*(dx*n/2+39),ey-21,v.threat,red);
    hits.push({action:'pursuit',x:ex,y:ey-19,w:60,h:23});
  }
  if(a.op!=='last'){
    // Each point of strength has a figure. The whole file still selects
    // its actual regiment, including a reserve or a late arrival.
    const troops=v.figures;
    const dx=Math.min(20,118/Math.max(1,troops.length));
    troops.forEach((id,i)=>regiment(b,hits,s,id,x+offset(i,troops.length,dx),y,Math.min(37,dx*1.84)));
    const sign=x<159?1:-1;
    caption(b,hits,'army',x+sign*(dx*troops.length/2+29),y-17,'Guard '+v.defence,v.attack>v.defence?red:blue);
  }
  if(s.works||a.op==='works'||a.op==='burn'){
    b.terrain(a.op==='burn'?14:15,x+(x<159?-1:1)*70,y,28);
  }
  if(a.op==='volley')b.soldier(15,x+(x<159?-1:1)*73,y-18,30);
}

function trace(b,way,advance,progress){
  const part=(a,z)=>Array.from({length:75},(_,i)=>way.at(mix(a,z,i/74)));
  if(progress)b.line(part(0,progress),'#954533',2.1);
  if(advance.to>progress)b.line(part(progress,advance.to),'#b1160a',2.8);
  for(let i=1;i<advance.total;i++){
    if(i/advance.total<=progress)continue;
    const [x,y]=way.at(i/advance.total);
    b.oval(x,y,1.3,1.3,i/advance.total<=advance.to?'#fff2ad':'#8b6539');
  }
  if(advance.to<=progress)return;
  const [x,y]=way.at(advance.to),[u,v]=way.at(Math.max(0,advance.to-.04));
  b.local(x,y,Math.atan2(y-v,x-u),()=>{
    // The arrow must stop at the junction instead of pointing up the other lane.
    if(advance.to===1)return b.shape([[0,0],[-16,-6],[-13,0],[-16,6]],'#ffcb49','#693510',1.4);
    b.shape([[9,0],[-7,-6],[-4,0],[-7,6]],'#fcc13f','#693510',1.6);
    b.shape([[7,0],[-6,-5],[-4,0]],'#fff5a4');
    b.shape([[7,0],[-6,5],[-4,0]],'#c66d07');
  });
}
function retreat(b,paths,trail,p,v,advance,k,hits,demolished){
  const {s,a,f}=p,way=trail.at(-1),incoming=trail.at(-2);
  const progress=mix(advance.from,advance.to,stepAt(k,.08,1));
  const [x,y]=columnPoint(way,progress);
  const [gx,gy]=columnPoint(way,progress,50,incoming);
  const [ex]=columnPoint(way,progress,96,incoming);
  const dir=f.route?-1:1;
  for(const previous of trail.slice(0,-1))b.line(previous.path,'#954533',2.1);
  trace(b,way,advance,progress);
  for(const [i,pair] of paths.entries()){
    if(i===s.leg&&s.route<0&&!k)continue;
    for(const t of pair){
      const label=roadOrdinal[i]+' · '+roadNames[t.type];
      b.text(label,t.lane?334:55,(t.start+t.end)/2,12.5);
    }
  }
  if(s.pontoon)b.terrain(13,245,494,34);
  hits.push({action:'overview',x:center,y:riverY,w:50,h:29});
  if(demolished)b.terrain(15,center,gy>157?93:24,27);
  // Keep the plaques facing the player even when the line rounds a bend.
  contact(b,p,v,k,hits,clamp(gx,133,257),gy,clamp(ex,129,259));
  const detached=v.onDuty;
  if(detached.length){
    const first=detached.find(t=>t.id===a.unit)??detached[0];
    const dx=gy>157?center:300;
    const dy=gy>157?34:85;
    detached.forEach(({id},i)=>regiment(b,hits,s,id,dx+offset(i,detached.length,17),dy,29,true));
    caption(b,hits,'army',dx,dy+10,ordinal(first.id+1)+' '+jobs[first.op]+(detached.length>1?' +'+(detached.length-1):''),green);
  }
  if(v.waiting.length)regiment(b,hits,s,v.waiting[0],x-21,y-3,37,true);
  b.soldier(13,x,y,47);
  if(v.waiting.length>1)regiment(b,hits,s,v.waiting.at(-1),x+21,y-3,37,true);
  caption(b,hits,'army',x+dir*66,y-22,'Column '+v.waiting.length,v.casualties.length?amber:blue);
  hits.push({action:'army',x,y:y-20,w:39,h:22});
}

function crossing(b,p,v,k,hits){
  const {s,a}=p;
  const final=a.op==='last',lit=final||a.op==='light';
  const broken=final&&k>.82;
  contact(b,p,v,k,hits,center,99);
  b.bridge(broken);
  if(s.guns)b.soldier(15,271,390,47);
  if(v.waiting.length){
    const dx=Math.min(16,127/v.waiting.length);
    v.waiting.forEach((id,i)=>regiment(b,hits,s,id,center+offset(i,v.waiting.length,dx),142,dx*1.8,true));
    caption(b,hits,'army',302,132,'Waiting '+v.waiting.length,final?red:blue);
  }
  if(a.op==='keep'||a.op==='light'){
    if(a.op==='keep')regiment(b,hits,s,a.unit,268,203,46,true);
    else {
      b.soldier(14,263,203,46);
      hits.push({action:'unit',n:a.unit,x:264,y:185,w:23,h:22});
    }
    caption(b,hits,'unit',278,213,a.op==='light'?'Fuse party':'Held back',green,a.unit);
  }
  if(!broken)b.terrain(14,249,243,33);
  if(s.pontoon){
    const fy=v.ferry===undefined?257:mix(257,356,stepAt(k,.04,.8));
    b.terrain(13,90,fy,62);
    if(v.ferry!==undefined)regiment(b,hits,s,v.ferry,90,fy-14,32,true);
    caption(b,hits,'army',90,fy+12,v.ferry===undefined?'Ferry':ordinal(v.ferry+1)+' · Ferry',green);
  }
  const label=broken?'Span destroyed':lit?'Fuse '+(final?'burning':'ready'):'Bridge '+v.span.length+'/'+p.wave.capacity;
  caption(b,hits,'overview',297,287,label,lit?red:blue);
  const wave=v.span;
  wave.forEach((id,i)=>{
    const t=stepAt(k,.055*i,.72+.04*i);
    regiment(b,hits,s,id,center+offset(i,wave.length,22),mix(213,400,t),41,true);
  });
  if(!k&&wave.length)caption(b,hits,'forecast',center,162,'On bridge '+wave.length,green);
  s.safe.forEach((id,i)=>{
    const row=Math.floor(i/6);
    regiment(b,hits,s,id,center+offset(i%6,Math.min(6,s.safe.length-row*6),29),443+row*36,36,true);
  });
  caption(b,hits,'army',center,496,s.safe.length+' safe  ·  7 required',s.safe.length>=7?green:blue);
}

// Keep two backing stores for the life of the board. A preview only moves
// figures, so it must not allocate or repaint another full-size paper map.
let surfaces,instance;
function makeCanvas(name){
  const canvas=document.createElement('canvas');
  canvas.className=name;
  return canvas;
}
function resize(canvas,width) {
  const height=Math.round(width*HEIGHT/WIDTH);
  if(canvas.width!==width||canvas.height!==height){
    canvas.width=width;
    canvas.height=height;
  }
  const c=canvas.getContext('2d');
  if(!c||c.isContextLost?.())return null;
  c.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
  return c;
}

export function attachAtlas(main,p,journal,choose) {
  instance?.stop();
  instance=null;
  const sheet=main.querySelector('.atlas .sheet');
  if(!sheet||!p){
    if(surfaces){
      surfaces.canvas.width=surfaces.backdrop.width=0;
      surfaces=null;
    }
    return;
  }
  surfaces??={canvas:makeCanvas('atlas-troops'),backdrop:makeCanvas('atlas-paper')};
  const {canvas,backdrop}=surfaces;
  sheet.append(backdrop,canvas);
  const {s}=p;
  const paths=s.leg===3?[]:roadsFor(s.map);
  const trail=paths.length?marchTrail(paths,p,journal):[];
  const advance=movement(p,journal);
  const demolished=journal.at(-1)?.order.op==='burn';
  const v=situation(p);
  const hits=[];
  let loaded=false,brushesNow,ctx,elapsed=0,frame,active=true;
  function draw(k){
    elapsed=k;
    hits.length=0;
    if(!brushesNow)return;
    ctx.clearRect(0,0,WIDTH,HEIGHT);
    if(paths.length)retreat(brushesNow,paths,trail,p,v,advance,k,hits,demolished);
    else crossing(brushesNow,p,v,k,hits);
  }
  function failed(){
    brushesNow=null;
    sheet.parentElement.classList.add('art-error');
  }
  function layout(){
    if(!active||!loaded)return;
    const width=Math.round(sheet.getBoundingClientRect().width*clamp(window.devicePixelRatio||1,2,3));
    if(!width)return;
    const key=[s.map.seed,paths.length,width].join(':');
    if(!brushesNow||surfaces.key!==key){
      const c=resize(backdrop,width);
      ctx=resize(canvas,width);
      if(!c||!ctx)return failed();
      if(surfaces.key!==key){
        brushes(c,s.map.seed).landscape(paths,s.map.weather);
        surfaces.key=key;
      }
      brushesNow=brushes(ctx);
      sheet.parentElement.classList.remove('art-error');
      draw(elapsed);
    }
  }
  function restoreCanvas(){
    surfaces.key=null;
    layout();
  }
  function tap(event){
    if(!active||elapsed)return;
    const r=canvas.getBoundingClientRect();
    const x=(event.clientX-r.left)*WIDTH/r.width,y=(event.clientY-r.top)*HEIGHT/r.height;
    // Soldiers and plaques sit above the roads. Tapping one should never
    // silently switch lanes when a fork is behind it.
    const hit=hits.filter(t=>Math.abs(t.x-x)<=t.w&&Math.abs(t.y-y)<=t.h)
      .sort((a,b)=>a.w*a.h-b.w*b.h)[0]??roadTap(paths,s,x,y);
    if(hit)choose(hit.action,hit.n);
  }
  canvas.addEventListener('click',tap);
  for(const layer of [canvas,backdrop]){
    layer.addEventListener('contextlost',failed);
    layer.addEventListener('contextrestored',restoreCanvas);
  }
  const observer=new ResizeObserver(layout);
  observer.observe(sheet);
  ready.then(()=>{loaded=true;layout()},()=>{if(active)failed()});
  document.fonts.ready.then(()=>{if(active)draw(elapsed)});
  instance={
    stop(){
      active=false;
      observer.disconnect();
      cancelAnimationFrame(frame);
      canvas.removeEventListener('click',tap);
      for(const layer of [canvas,backdrop]){
        layer.removeEventListener('contextlost',failed);
        layer.removeEventListener('contextrestored',restoreCanvas);
      }
    },
    animate(finish){
      const start=performance.now();
      const duration=paths.length?540:p.a.op==='last'?1120:760;
      const tick=now=>{
        const k=clamp((now-start)/duration,0,1);
        draw(k);
        if(k<1)frame=requestAnimationFrame(tick);
        else finish();
      };
      frame=requestAnimationFrame(tick);
    }
  };
}
export function animateOrder(finish){
  if(!instance||document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches)return finish();
  instance.animate(finish);
}
