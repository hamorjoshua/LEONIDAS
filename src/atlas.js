import {WIDTH,HEIGHT,center,roadsFor,columnPoint,movement,situation} from './march-map.js';
import {brushes,ready} from './field-art.js';
import {ordinal,jobs,roadNames} from './retreat-model.js';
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

function contact(b,p,v,k,hits,x,y){
  const {s,f,a}=p;
  const ey=y-46+Math.sin(k*Math.PI)*6;
  const ex=mix(x,center,.5);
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
  if(progress)b.line(part(0,progress),'#96453596',1.6);
  b.line(part(progress,advance.to),'#b1160a',2.8);
  for(let i=1;i<advance.total;i++){
    if(i/advance.total<=progress)continue;
    const [x,y]=way.at(i/advance.total);
    b.oval(x,y,1.3,1.3,i/advance.total<=advance.to?'#fff2ad':'#8b6539');
  }
  const [x,y]=way.at(advance.to),[u,v]=way.at(Math.max(0,advance.to-.018));
  b.local(x,y,Math.atan2(y-v,x-u),()=>{
    b.shape([[9,0],[-7,-6],[-4,0],[-7,6]],'#fcc13f','#693510',1.6);
    b.shape([[7,0],[-6,-5],[-4,0]],'#fff5a4');
    b.shape([[7,0],[-6,5],[-4,0]],'#c66d07');
  });
}
function retreat(b,paths,p,v,advance,k,hits,demolished){
  const {s,a,f}=p,way=paths[0][f.route];
  const progress=mix(advance.from,advance.to,stepAt(k,.08,1));
  const [x,y]=columnPoint(way,progress);
  const [gx,gy]=columnPoint(way,progress,50);
  const dir=f.route?-1:1;
  trace(b,way,advance,progress);
  if(s.route>=0){
    paths[0].forEach(t=>{
      const side=t.lane?1:-1;
      b.text(roadNames[t.type],center+side*144,(t.start+t.end)/2,14);
    });
  }
  if(s.pontoon)b.terrain(13,245,494,34);
  hits.push({action:'overview',x:center,y:484,w:50,h:29});
  if(demolished)b.terrain(15,center,24,27);
  // Keep the plaques facing the player even when the line rounds a bend.
  contact(b,p,v,k,hits,clamp(gx,133,257),gy);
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
  const side=progress===0?1:dir;
  caption(b,hits,'army',x+side*66,y-22,'Column '+v.waiting.length,v.casualties.length?amber:blue);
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
    const fy=mix(257,356,stepAt(k,.04,.8));
    b.terrain(13,90,fy,62);
    if(v.ferry!==undefined)regiment(b,hits,s,v.ferry,90,fy-14,32,true);
    caption(b,hits,'army',90,fy+12,v.ferry===undefined?'Ferry':ordinal(v.ferry+1)+' · Ferry',green);
  }
  const label=broken?'Span destroyed':lit?'Fuse '+(final?'burning':'ready'):s.map.bridgeWidth+' places';
  caption(b,hits,'overview',297,287,label,lit?red:blue);
  const wave=v.span;
  wave.forEach((id,i)=>{
    const t=stepAt(k,.055*i,.72+.04*i);
    regiment(b,hits,s,id,center+offset(i,wave.length,22),mix(213,400,t),41,true);
  });
  if(!k&&wave.length)caption(b,hits,'forecast',center,162,'Crossing '+wave.length,green);
  s.safe.forEach((id,i)=>{
    const row=Math.floor(i/6);
    regiment(b,hits,s,id,center+offset(i%6,Math.min(6,s.safe.length-row*6),29),443+row*36,36,true);
  });
  caption(b,hits,'army',center,496,s.safe.length+' safe  ·  7 required',s.safe.length>=7?green:blue);
}
let painting;
let instance;
function resize(canvas,w) {
  const factor=clamp(window.devicePixelRatio||1,2,3);
  canvas.width=Math.round(w*factor);
  canvas.height=Math.round(canvas.width*HEIGHT/WIDTH);
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
  return c;
}

export function attachAtlas(main,p,journal,choose) {
  instance?.stop();
  instance=null;
  const canvas=main.querySelector('.atlas-troops');
  if(!canvas||!p)return;
  const {s}=p,paths=roadsFor(s.map,s.leg);
  const advance=movement(p,journal);
  const demolished=journal.at(-1)?.order.op==='burn';
  const v=situation(p);
  const backdrop=main.querySelector('.atlas-paper');
  const hits=[];
  let loaded=false,brushesNow,elapsed=0,width=0,frame,active=true;
  function draw(k){
    elapsed=k;
    hits.length=0;
    if(!brushesNow)return;
    canvas.getContext('2d').clearRect(0,0,WIDTH,HEIGHT);
    if(paths.length)retreat(brushesNow,paths,p,v,advance,k,hits,demolished);
    else crossing(brushesNow,p,v,k,hits);
  }
  function layout(){
    const w=canvas.getBoundingClientRect().width;
    if(!w||!active||!loaded)return;
    width=w;
    const key=[s.map.seed,s.leg,w,window.devicePixelRatio].join(':');
    if(painting?.image===backdrop&&painting.key===key)return;
    const c=resize(backdrop,w);
    if(painting?.key===key)c.drawImage(painting.image,0,0,WIDTH,HEIGHT);
    else{
      brushes(c,s.map.seed+s.leg*7829).landscape(paths,s.map.weather);
      painting={key,image:backdrop};
    }
    brushesNow=brushes(resize(canvas,w));
    draw(elapsed);
  }
  canvas.addEventListener('click',event=>{
    if(!active||elapsed)return;
    const r=canvas.getBoundingClientRect();
    const x=(event.clientX-r.left)*WIDTH/r.width,y=(event.clientY-r.top)*HEIGHT/r.height;
    if(paths.length&&s.route<0&&y>paths[0][0].start+6&&y<paths[0][0].end-4){
      const distances=paths[0].map(t=>Math.min(...t.path.map(([a,b])=>Math.hypot(x-a,y-b))));
      if(Math.min(...distances)<30)return choose('route',distances[0]<distances[1]?0:1);
    }
    // A label wins over the larger surrounding group hit area.
    const hit=hits.filter(t=>Math.abs(t.x-x)<=t.w&&Math.abs(t.y-y)<=t.h)
      .sort((a,b)=>a.w*a.h-b.w*b.h)[0];
    if(hit)choose(hit.action,hit.n);
  });
  const observer=new ResizeObserver(()=>{
    if(canvas.getBoundingClientRect().width!==width)layout();
  });
  observer.observe(canvas);
  ready.then(()=>{loaded=true;layout()},()=>{if(active)canvas.parentElement.classList.add("art-error")});
  document.fonts.ready.then(()=>{if(active)draw(elapsed)});
  instance={
    stop(){active=false;observer.disconnect();cancelAnimationFrame(frame)},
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
