import {WIDTH,HEIGHT,center,roadsFor,columnPoint,movement,situation} from './march-map.js';
import {brushes} from './field-art.js';
import {ordinal,jobs,roadNames,roadOrdinal} from './retreat-model.js';

const blue='#304e70',red='#96352d',green='#26614f',amber='#9e5c25',ink='#382945';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=k=>k*k*(3-2*k);
const stepAt=(k,lo,hi)=>ease(clamp((k-lo)/(hi-lo),0,1));
const role={march:'Escort',reserve:'Reserve',counter:'Counter',raid:'Raid',sortie:'Sortie',
  equip:'Tools',works:'Digging',burn:'Demolition',pontoon:'Ferry',scout:'Scout',rally:'Rally'};

function enemy(b,p,v,x,y,guardX,guardY) {
  if(v.free){
    b.label(195,y,'Unopposed wave',green);
    return;
  }
  const {token,line,local,box,marker,shape,oval}=b;
  const flank=p.f.kind==='flank';
  if(flank)x+=40;
  const step=Math.min(25,106/Math.max(1,v.attack));
  if(v.attack>0){
    const target=flank?guardX+41:guardX;
    const push=b.curve([[x,y+6],[(x+target)*.5+5,y+18],[target,guardY-16]]);
    line(push,'#f8deb9',5.5);line(push,red,3);
    shape([[target,guardY-10],[target-6,guardY-20],[target,guardY-18],[target+6,guardY-20]],red,'#f2dfbd',.8);
  }
  for(let k=0;k<v.attack;k++){
    const j=k-(v.attack-1)/2;
    local(x+j*step,y-2*Math.abs(j),-j*.06,()=>{
      if(p.f.kind==='battery'){
        box(-5,-6,10,10,1,red,'#603728',.7);
        box(-1.9,-5,3.8,16,.8,'#44372b');
        for(let sign of [-1,1])box(4*sign-1.5,-3,3,8,.7,'#52341f');
      }else if(p.f.kind==='screen'){
        for(let dx of [-6,0,6])oval(dx,0,2.6,2.6,red);
      }else{
        token(0,0,step-3,11,red);
        if(p.f.kind==='cavalry'||flank)line([[-5,3],[4,-3]],'#ffce95',1.2);
      }
    });
  }
  marker(x+v.attack*step/2+1,y+6,red,true,.84);
  b.label(61,y,v.threat,red);
}
function unitColour(v,id){
  return v.casualties.includes(id)?red:blue;
}

function defenders(b,p,v,gx,gy,hits) {
  const {s,a}=p;
  const ids=v.slots;
  const w=ids.length===5?23:27;
  const left=gx-(ids.length-1)*w/2;
  ids.forEach((id,i)=>{
    const dx=i-(ids.length-1)/2,x=left+i*w,y=gy-dx*dx*.91;
    if(!v.line.includes(id)){
      b.box(x-w*.44,y-8,w*.88,16,1,'#f5e9c4af','#826645',1);
      b.line([[x-5,y],[x+5,y]],'#846245',1);
      return;
    }
    b.token(x,y,w-3,18,id===s.reserve?green:unitColour(v,id),id+1,dx*.06);
    const power=s.strength[id]+Number(a.op==='equip'&&id===a.target);
    for(let j=0;j<power;j++)b.oval(x+5*(j-(power-1)*.5),y+8,1.65,1.65,'#ffd784');
    hits.push({x,y,n:id,action:'unit',w:w/2,h:16});
  });
  b.label(334,gy,'Guard  '+v.defence,v.attack>v.defence&&!v.free?red:blue);
  hits.push({x:334,y:gy,w:53,h:19,action:'army'});
  if(s.works||a.op==='works'){
    const stake=a.op==='works'?'#815930':'#644229';
    b.line([[-62,-9],[-53,-16],[-38,-13],[-26,-19],[26,-19],[38,-13],[53,-16],[62,-9]].map(([a,d])=>[gx+a,gy+d]),stake,3);
    for(let j=-5;j<=5;j++)b.line([[gx+j*10,gy-15],[gx+j*10+1,gy-20]],stake,1.3);
  }
}

function scattered(b,s,casualties,y,hits) {
  if(!s.scattered.length)return;
  b.label(61,y,'Scattered  '+s.scattered.length,amber,true);
  s.scattered.forEach((id,i)=>{
    const x=33+(i%5)*13;
    b.token(x,y+16+Math.floor(i/5)*11,9,6,casualties.includes(id)?red:amber,null,Math.sin(id)*.55);
  });
  hits.push({x:61,y,w:57,h:20,action:'army'});
}

function roads(b,paths,p,advance,progress) {
  const {line,oval,shape,local,text}=b;
  paths.forEach((pair,i)=>{
    if(i){
      pair.forEach(t=>text(roadNames[t.type],t.lane?317:72,(t.start+t.end)/2,13.8,'Fraunces','#514431',580,'center',3.9,true));
      text(roadOrdinal[p.s.leg+i],center,(pair[0].start+pair[0].end)/2,12,'Fraunces','#685639',640,'center',3);
      return;
    }
    for(const way of pair){
      const selected=way.lane===p.f.route;
      if(!selected&&p.s.route!==-1)continue;
      const remaining=selected?advance.total:p.s.left+p.fronts[way.lane].extra;
      if(selected){
        const part=(a,z)=>Array.from({length:62},(_,i)=>way.at(mix(a,z,i/61)));
        line(way.path,'#fff2c6',7);
        line(way.path,'#948267',3.2);
        line(part(progress,1),'#403253',4.7);
        line(part(progress,advance.to),'#f1ac3b',3.5);
      }
      for(let j=1;j<remaining;j++){
        if(selected&&j/remaining<progress)continue;
        const [x,y]=way.at(j/remaining);
        oval(x,y,selected?3.65:3,selected?3.65:3,selected?ink:'#81653c');
        oval(x,y,selected?2.15:1.9,selected?2.15:1.9,selected&&j/remaining<=advance.to?'#ffca51':'#fff1cc');
      }
      if(selected&&advance.to>progress){
        const [x,y]=way.at(advance.to),[u,v]=way.at(advance.to-.04);
        local(x,y,Math.atan2(y-v,x-u),()=>shape([[9,0],[-6,-6],[-3,0],[-6,6]],'#ffcd62','#4d332a',1.1));
      }
    }
  });
  text(p.s.pontoon?'Bridge + ferry':'The bridge',218,408,16,'Fraunces','#2f3244',650,'left',3.8);
  text('Save 7 of 12',218,424,12.5,'DM','#353443',640,'left',3);
  b.marker(188,402,green,false,.85);
}

function retreat(b,paths,p,v,advance,k,hits,demolished) {
  const {s,a}=p,way=paths[0][p.f.route];
  const progress=mix(advance.from,advance.to,stepAt(k,.1,1));
  roads(b,paths,p,advance,progress);
  const point=d=>columnPoint(way,progress,d);
  const [hx,hy]=point(0),[tx,ty]=point(39);
  const [tailX,gy]=point(76);
  const edge=v.slots.length===5?58:v.slots.length*13.5;
  const gx=clamp(tailX,(s.scattered.length?123:26)+edge,288-edge);
  const ey=gy-50+Math.sin(Math.PI*k)*8;
  const ex=clamp(point(127)[0],171,210);
  enemy(b,p,v,ex,ey,gx,gy);
  hits.push({x:137,y:ey,w:132,h:20,action:'pursuit'});
  scattered(b,s,v.casualties,gy-12,hits);
  defenders(b,p,v,gx,gy,hits);
  if(demolished){
    for(let i=-2;i<=2;i++)b.line([[ex+i*8-3,ey+14],[ex+i*8+3,ey+20]],'#573b29',3);
  }
  if(a.op==='burn'){
    for(let x=-24;x<=24;x+=8){
      b.line([[gx+x-4,gy-23],[gx+x+3,gy-15]],'#52392c',3.8);
      b.shape([[gx+x,gy-18],[gx+x+3,gy-28],[gx+x+6,gy-17]],'#c7592d');
    }
  }
  if(a.op==='volley'||a.op==='counter'||a.op==='sortie'||a.op==='raid'){
    const x=gx-38,y=gy-24;
    if(a.unit>=0)b.token(x,y,22,16,ink,a.unit+1,-.24);
    else b.label(312,ey,'Volley −3',green);
  }
  v.waiting.forEach((id,j)=>{
    const d=61-j*Math.min(6.5,45/Math.max(1,v.waiting.length-1));
    const [x,y]=point(d),[u,z]=point(d-1);
    b.token(x,y,13,4.4,unitColour(v,id),null,Math.atan2(z-y,u-x)-Math.PI/2);
  });
  b.label(57,ty+2,'Column  '+v.waiting.length,ink,true);
  hits.push({x:57,y:ty,w:52,h:20,action:'army'},{x:tx,y:ty,w:30,h:23,action:'army'});
  const [u,z]=point(3);
  b.wagon(hx,hy,Math.atan2(hy-z,hx-u),s.map.train);
  const detail=v.onDuty.filter(t=>!['sortie','raid','counter'].includes(t.op));
  if(detail.length){
    const x=hx>center+5?63:327;
    const y=hy+1;
    const first=detail.find(t=>t.id===a.unit)??detail[0];
    b.label(x,y,ordinal(first.id+1)+' '+(role[first.op]||jobs[first.op])+(detail.length>1?' +'+(detail.length-1):''),green,true);
    hits.push({x,y,w:61,h:18,action:'army'});
    detail.forEach(({id},i)=>b.token(x+(i-(detail.length-1)*.5)*19,y-17,16,7,v.casualties.includes(id)?red:green));
  }
  if(s.works&&a.op!=='works')b.label(321,gy-28,'Cover · '+s.works,green,true);
  hits.push({x:236,y:407,w:111,h:26,action:'overview'});
}

// The bridge is a close-up of the same route. Preview passengers wait at the
// lip of the span. Only a committed wave moves them onto the far bank.
function crossing(b,p,v,k,hits) {
  const {s,a,next,log}=p;
  const final=a.op==='last',lit=s.party>=0||a.op==='light';
  const broken=final&&k>.81;
  b.bridge(194,232,102,s.map.bridgeWidth===2?38:48,broken);
  enemy(b,p,v,191,27,191,83);
  hits.push({x:153,y:27,w:148,h:22,action:'pursuit'});
  scattered(b,s,v.casualties,77,hits);
  if(!final)defenders(b,p,v,191,83,hits);
  else b.label(192,74,'Last wave',red);
  const waiting=v.waiting;
  const hold=a.op==='keep'||a.op==='light';
  b.label(76,136,final?'Left behind  '+waiting.length:'Waiting  '+waiting.length,final?red:ink,true);
  waiting.forEach((id,i)=>b.token(143+(i%5)*25,124+Math.floor(i/5)*21,22,16,unitColour(v,id),id+1));
  hits.push({x:146,y:136,w:140,h:21,action:'army'});
  if(hold){
    b.token(291,145,23,18,amber,a.unit+1);
    b.label(315,117,a.op==='light'?'Wiring':'Held back',amber,true);
    hits.push({x:301,y:143,w:40,h:22,action:'unit',n:a.unit});
  }
  if(s.pontoon){
    const y=mix(200,305,stepAt(k,0,.8));
    b.line([[79,178],[79,277]],'#5b503d',1.3);
    b.shape([[62,y-12],[96,y-12],[92,y+8],[79,y+13],[66,y+8]],'#a26d43','#543e2f',1.35);
    b.label(78,167,'Ferry',green,true);
    if(v.ferry!==undefined)b.token(79,y,21,15,green,v.ferry+1);
  }
  if(lit&&!broken){
    b.line([[211,185],[245,179],[266,204]],'#813220',2.8);
    b.oval(266,204,6,6,'#cf5229');b.oval(265,202,3,3,'#ffdb69');
    b.label(318,230,final?'Fuse lit':'Light fuse',red);
  }else if(!broken)b.label(309,226,s.map.bridgeWidth+' places',ink,true);
  if(log.support)b.label(312,273,'Guns cover',green);
  v.span.forEach((id,j)=>{
    const x=194+(j-(v.span.length-1)*.5)*26;
    const t=stepAt(k,j*.055,.72+j*.04);
    b.token(mix(x,194,t*(1-t)*2.6),mix(175,305,t),23,17,green,id+1);
  });
  if(broken)b.label(194,234,'Span destroyed',red);
  b.label(193,343,'Far bank  ·  '+s.safe.length+' / 7 safe',green);
  s.safe.forEach((id,i)=>b.token(119+30*(i%6),371+24*Math.floor(i/6),25,18,green,id+1));
  if(v.ferry===undefined&&!v.span.length&&!final)b.label(193,171,'No crossing',ink,true);
  if(k>.94&&next.result==='captured')b.label(195,233,'Bridge taken',red);
  hits.push({x:194,y:360,w:143,h:49,action:'army'},{x:199,y:234,w:140,h:45,action:'overview'});
}

let painting;
let instance;
function resize(canvas,w) {
  const factor=Math.min(3,window.devicePixelRatio||1);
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
  let brushesNow,elapsed=0,width=0,frame,active=true;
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
    if(!w||!active)return;
    width=w;
    const key=[s.map.seed,s.leg,w,window.devicePixelRatio].join(':');
    const c=resize(backdrop,w);
    if(painting?.key===key)c.drawImage(painting.image,0,0,WIDTH,HEIGHT);
    else{
      brushes(c,w/WIDTH,s.map.seed+s.leg*7829).landscape(paths,s.map.weather);
      painting={key,image:backdrop};
    }
    brushesNow=brushes(resize(canvas,w),w/WIDTH);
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
    const hit=hits.find(t=>Math.abs(t.x-x)<=t.w&&Math.abs(t.y-y)<=t.h);
    if(hit)choose(hit.action,hit.n);
  });
  const observer=new ResizeObserver(()=>{
    if(canvas.getBoundingClientRect().width!==width)layout();
  });
  observer.observe(canvas);
  layout();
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
