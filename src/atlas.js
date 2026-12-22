import {WIDTH,HEIGHT,center,riverY,roadsFor,movement,situation,marchTrail,roadTap,
  magnification,bridgeWindow,bridgeTap,cameraAt,lastJunction,fieldLayout,initialView} from './march-map.js';
import {scenery} from './map-scenery.js';
import {brushes,ready} from './field-art.js';
import {ordinal,jobs,roadNames,roadOrdinal} from './retreat-model.js';
import {rear,opponent} from './miniatures.js';

const blue='#072b5d',red='#910f0a',green='#174f38',amber='#784119';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=k=>k*k*(3-2*k);
const stepAt=(k,lo,hi)=>ease(clamp((k-lo)/(hi-lo),0,1));
const offset=(i,n,step)=>(i-(n-1)/2)*step;

function caption(b,hits,action,x,y,label,color,n,font){
  const w=b.plaque(x,y,label,color,font);
  hits.push({action,n,x,y,w:w+4,h:13});
}
function regiment(b,hits,s,id,x,y,size,front=false,opacity=1){
  b.soldier(rear[s.map.roster[id]]+(front?4:0),x,y,size,opacity);
  hits.push({action:'unit',n:id,x,y:y-size*.45,w:size*.28,h:size*.47});
}

function contact(b,p,v,k,hits,x,y,ex=center,field=false){
  const {s,f,a}=p;
  const ey=(field?60:y-46)+Math.sin(k*Math.PI)*6;
  if(v.free){
    caption(b,hits,'pursuit',center,ey-23,a.op==='last'?'Last wave':'Unopposed',green);
  }else{
    const wide=['battery','screen'].includes(f.kind);
    const n=Math.max(1,v.attack);
    const dx=Math.min(wide?34:23,(field?126:104)/n);
    const size=Math.min(field?48:42,dx*(wide?1.05:1.86));
    for(let i=0;i<n;i++){
      const id=f.kind==='cavalry'&&i===Math.floor(n/2)?11:opponent[f.kind];
      b.soldier(id,ex+offset(i,n,dx),ey,size,v.attack?1:.52);
    }
    if(field)caption(b,hits,'pursuit',ex,ey+14,v.threat,red,null,12.5);
    else caption(b,hits,'pursuit',ex+(ex<178?1:-1)*(dx*n/2+39),ey-21,v.threat,red);
    hits.push({action:'pursuit',x:ex,y:ey-19,w:64,h:23});
  }
  if(a.op!=='last'){
    // One miniature per point. Deploy a strong guard in two ranks.
    const troops=v.figures;
    const back=field&&troops.length>6?Math.floor(troops.length/2):0;
    const dx=Math.min(field?23:20,(field?132:118)/Math.max(1,troops.length-back));
    troops.forEach((id,i)=>{
      const x0=i<back?offset(i,back,dx):offset(i-back,troops.length-back,dx);
      regiment(b,hits,s,id,x+x0,y-(i<back?32:0),Math.min(field?43:37,dx*1.84));
    });
    const color=v.attack>v.defence?red:blue;
    if(field)caption(b,hits,'army',x,y+14,'Guard '+v.defence,color,null,12.5);
    else caption(b,hits,'army',x+(x<159?1:-1)*(dx*troops.length/2+29),y-17,'Guard '+v.defence,color);
  }
  const side=x<194?1:-1;
  if(s.works||a.op==='works'||a.op==='burn'){
    b.terrain(a.op==='burn'?14:15,x+side*83,y,34);
  }
  if(a.op==='volley')b.soldier(15,x+side*88,y-9,40);
}

// Project the selected order onto the printed road. Long moves continue
// below the visible field, so stop the arrow at the last visible point.
function trace(b,way,advance,progress,area){
  const at=t=>{
    const [x,y]=way.at(t);
    return [(x-area.x)*magnification,(y-area.y)*magnification];
  };
  const end=Math.min(advance.to,progress+49/(way.end-way.start));
  if(end<=progress)return;
  const part=[];
  for(let i=0;i<=64;i++){
    const point=at(mix(progress,end,i/64));
    if(point[0]<25||point[0]>WIDTH-25)break;
    part.push(point);
  }
  if(part.length<2)return;
  b.line(part,'#b1160a',3.2);
  for(let i=1;i<advance.total;i++){
    if(i/advance.total<=progress||i/advance.total> end)continue;
    const [x,y]=at(i/advance.total);
    if(y>part.at(-1)[1])continue;
    b.oval(x,y,3.3,3.3,'#793a13');
    b.oval(x,y,2.1,2.1,'#fff1a9');
  }
  const [x,y]=part.at(-1),[u,v]=part.at(-2);
  b.local(x,y,Math.atan2(y-v,x-u),()=>{
    b.shape([[0,0],[-23,-9],[-18,0],[-23,9]],'#fcc13f','#693510',1.6);
    b.shape([[-2,0],[-21,-7],[-17,0]],'#fff5a4');
    b.shape([[-2,0],[-21,7],[-17,0]],'#c66d07');
  });
}
function retreat(b,p,v,k,hits,layout,demolished){
  const {s,a}=p;
  const [x,y]=layout.column,[gx,gy]=layout.guard,[ex]=layout.enemy;
  // A second rank reaches into the same band as the inset.
  const gxSafe=layout.insetLeft?Math.max(178,gx):Math.min(212,gx);
  contact(b,p,v,k,hits,v.figures.length>6?gxSafe:gx,gy,ex,true);
  if(demolished)b.terrain(15,ex+(ex<165?1:-1)*79,49,31);
  const detached=v.onDuty;
  if(detached.length){
    const first=detached.find(t=>t.id===a.unit)??detached[0];
    const dx=x>center?68:WIDTH-68;
    detached.forEach(({id},i)=>regiment(b,hits,s,id,dx+offset(i,detached.length,18),222,34,true));
    caption(b,hits,'army',dx,236,ordinal(first.id+1)+' '+jobs[first.op]+(detached.length>1?' +'+(detached.length-1):''),green,null,12);
  }
  // A marching file behind the wagon, with an escort on either side.
  const flank=Math.min(6,v.waiting.length),file=v.waiting.length-flank;
  v.waiting.slice(flank).forEach((id,i)=>regiment(b,hits,s,id,x+offset(i,file,21),y-60,39,true));
  v.waiting.slice(0,flank).forEach((id,i)=>{
    const side=i%2?1:-1;
    regiment(b,hits,s,id,x+side*(33+Math.floor(i/2)*21),y-9,40,true);
  });
  b.soldier(13,x,y,62);
  // A single section can end immediately under the plaque. Leave the
  // arrowhead visible by placing the count beside short moves.
  const ahead=layout.shortMove;
  const labelX=ahead?x+(ahead[0]<layout.point[0]?54:-54):x;
  caption(b,hits,'army',labelX,y+15,'Column '+v.waiting.length,v.casualties.length?amber:blue,null,12.5);
  hits.push({action:'army',x,y:y-24,w:22,h:27});
}

function crossing(b,p,v,k,hits){
  const {s,a}=p;
  if(s.leg<3){
    b.bridge();
    b.terrain(14,249,243,33);
    if(s.guns)b.soldier(15,271,390,47);
    if(s.pontoon)b.terrain(13,90,257,62);
    if(hits){
      if(s.leg<2)b.text('End of Road III',center,91,17);
      b.text('Far bank',center,451,18);
      caption(b,hits,'overview',296,287,'Bridge · '+s.map.bridgeWidth,blue);
      if(s.pontoon)caption(b,hits,'overview',90,269,'Ferry · 1',green);
      if(s.guns)caption(b,hits,'overview',270,402,'Battery',blue);
    }
    return;
  }
  const final=a.op==='last',lit=final||a.op==='light';
  const broken=final&&k>.82;
  contact(b,p,v,k,hits,center,99);
  b.bridge(broken);
  if(s.guns)b.soldier(15,271,390,47);
  if(v.waiting.length){
    const dx=Math.min(19,138/v.waiting.length);
    v.waiting.forEach((id,i)=>regiment(b,hits,s,id,center+offset(i,v.waiting.length,dx),142,dx*1.8,true));
    caption(b,hits,'army',89,134,'Waiting '+v.waiting.length,final?red:blue);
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

// The cached terrain is a single sheet. Crop it for either camera, then
// draw the live formation at screen resolution on the same coordinates.
let surfaces,instance;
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

export function attachAtlas(main,p,journal,choose,previousView) {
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
  surfaces??={canvas:document.createElement('canvas'),backdrop:document.createElement('canvas')};
  const {canvas,backdrop}=surfaces;
  canvas.className='atlas-troops';
  sheet.append(canvas);
  const {s}=p;
  const board=sheet.closest('.command-board'),lens=board.querySelector('.map-lens');
  const corners=board.querySelector('.lens-frame');
  const atBridge=s.leg===3,normal=atBridge?'bridge':'field';
  const paths=roadsFor(s.map),trail=marchTrail(paths,p,journal);
  const advance=movement(p,journal);
  const demolished=journal.at(-1)?.order.op==='burn';
  const v=situation(p);
  const hits=[];
  let loaded=false,ctx,elapsed=0,frame,active=true,travelling=false;
  // A fork opens the map. Selecting a road, including a proposed staff
  // order, always returns to the field without locking the choice.
  const initial=previousView?normal:initialView(s);
  let view=previousView||initial;
  const reduced=()=>document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches;
  function updateBoard(mode){
    board.dataset.view=mode;
    const name=mode==='map'?'Full march map':mode==='field'?'Marching column':'Bridge inspection';
    sheet.setAttribute('aria-label',mode==='bridge'&&atBridge?v.summary:name+'. '+v.summary);
    // When scouting ahead, the dot stays with the column while the
    // rectangle moves to the river. Both use the same sheet coordinates.
    const formation=procession();
    const area=windowFor(mode,formation);
    lens.classList.toggle('left',mode==='field'&&formation.insetLeft);
    const rect=lens.querySelector('.locator rect');
    rect.setAttribute('x',area.x);
    rect.setAttribute('y',area.y);
  }
  updateBoard(initial);
  function procession(){
    if(atBridge)return null;
    const progress=mix(advance.from,advance.to,stepAt(elapsed,.03,1));
    const way=trail.at(-1);
    const distance=(advance.to-advance.from)*(way.end-way.start)*magnification;
    const shortMove=distance>0&&distance<55?way.at(advance.to):null;
    return {...fieldLayout(trail,progress),progress,shortMove};
  }
  function windowFor(mode,formation){
    return mode==='bridge'||atBridge?bridgeWindow:formation.area;
  }
  function poseFor(mode,formation){
    return cameraAt(mode==='map'?0:1,windowFor(mode,formation));
  }
  function draw(k,camera=null,focus=null){
    elapsed=k;
    hits.length=0;
    if(!ctx)return;
    const formation=procession();
    const pose=camera??poseFor(view,formation);
    const {scale,x,y}=pose;
    const detail=!travelling&&view!=='map';
    const field=detail&&view==='field';
    const river=detail&&view==='bridge';
    const box=focus??windowFor(normal,formation);
    if(!detail){
      corners.style.cssText=`left:${(box.x*scale+x)*100/WIDTH}%;top:${(box.y*scale+y)*100/HEIGHT}%;width:${box.width*scale*100/WIDTH}%;height:${box.height*scale*100/HEIGHT}%`;
    }
    ctx.save();
    ctx.transform(scale,0,0,scale,x,y);
    ctx.drawImage(backdrop,0,0,WIDTH,HEIGHT);
    const b=brushes(ctx);
    b.sceneryPass(surfaces.pieces,{x:-x/scale,y:-y/scale,width:WIDTH/scale,height:HEIGHT/scale});
    const stroke=1.85/Math.sqrt(scale);
    for(const way of trail.slice(0,s.leg))b.line(way.path,'#954533',stroke);
    if(atBridge)b.line([[center,lastJunction],[center,riverY]],'#954533',stroke);
    if(formation){
      const current=trail.at(-1);
      if(formation.progress>0)b.line(Array.from({length:65},(_,i)=>current.at(formation.progress*i/64)),'#954533',stroke);
      else if(view==='map'&&!travelling){
        ctx.save();
        ctx.setLineDash([4,4]);
        b.line(current.path,'#a32d1b',2);
        ctx.restore();
      }
    }
    // The bridge and the column use identical transforms. Their miniatures
    // get smaller together as we pull out to compare the two roads.
    function inWindow(area,show,paint){
      ctx.save();
      ctx.translate(area.x,area.y);
      ctx.scale(1/magnification,1/magnification);
      const brush=brushes(ctx);
      if(!show)brush.plaque=()=>0;
      paint(brush);
      ctx.restore();
    }
    inWindow(bridgeWindow,river,brush=>crossing(brush,p,v,k,river?hits:atBridge?[]:null));
    if(formation){
      inWindow(formation.area,field,brush=>{
        if(field)trace(brush,trail.at(-1),advance,formation.progress,formation.area);
        retreat(brush,p,v,k,field?hits:[],formation,demolished);
      });
    }
    if(view==='map'&&!travelling){
      for(const [i,pair] of paths.entries()){
        if(i===s.leg&&s.route<0)continue;
        for(const t of pair){
          b.text(roadOrdinal[i]+' · '+roadNames[t.type],t.lane?325:65,(t.start+t.end)/2,14.5);
        }
      }
      if(atBridge)caption(b,hits,'army',center,349,s.safe.length+' safe  ·  7 required',s.safe.length>=7?green:blue);
    }
    ctx.restore();
  }
  function failed(){
    ctx=null;
    sheet.parentElement.classList.add('art-error');
  }
  function layout(){
    if(!active||!loaded)return;
    const size=Math.round(sheet.getBoundingClientRect().width*clamp(window.devicePixelRatio||1,2,3));
    if(!size)return;
    if(ctx&&size===canvas.width)return;
    ctx=resize(canvas,size);
    if(!ctx)return failed();
    if(surfaces.seed!==s.map.seed){
      // One bounded texture (2340 x 3084), shared across every order.
      const paper=resize(backdrop,WIDTH*6);
      if(!paper)return failed();
      surfaces.pieces=scenery(paths,s.map.seed);
      brushes(paper,s.map.seed).landscape(paths,s.map.weather,surfaces.pieces);
      surfaces.seed=s.map.seed;
    }
    sheet.parentElement.classList.remove('art-error');
    draw(elapsed);
  }
  function restoreCanvas(){
    surfaces.seed=null;
    ctx=null;
    layout();
  }
  function travel(target,finish){
    if(!active||travelling)return;
    const from=view,formation=procession();
    const a=poseFor(from,formation),b=poseFor(target,formation);
    const focus=windowFor(target==='map'?from:target,formation);
    function arrived(){
      travelling=false;
      board.classList.remove('moving-lens');
      if(finish)return finish();
      view=target;
      updateBoard(view);
      draw(elapsed);
      if(board.contains(document.activeElement)&&!document.activeElement.getClientRects().length){
        const visible=target==='map'&&p.fronts.length===2?board.querySelector('.road-sign'):lens;
        visible.focus({preventScroll:true});
      }
    }
    if(!ctx||reduced()||from===target)return arrived();
    travelling=true;
    board.classList.add('moving-lens');
    const start=performance.now();
    const tick=now=>{
      const t=ease(clamp((now-start)/570,0,1));
      if(t>=1)return arrived();
      draw(elapsed,{scale:mix(a.scale,b.scale,t),x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)},focus);
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  }
  function tap(event){
    if(!active||elapsed||travelling)return;
    const r=canvas.getBoundingClientRect();
    const x=(event.clientX-r.left)*WIDTH/r.width,y=(event.clientY-r.top)*HEIGHT/r.height;
    if(view==='map'&&bridgeTap(x,y,atBridge))return choose('bridge');
    const hit=hits.filter(t=>Math.abs(t.x-x)<=t.w&&Math.abs(t.y-y)<=t.h)
      .sort((a,b)=>a.w*a.h-b.w*b.h)[0];
    if(hit)return choose(hit.action,hit.n);
    if(view==='map'){
      if(!atBridge){
        const box=procession().area;
        if(x>=box.x&&x<=box.x+box.width&&y>=box.y&&y<=box.y+box.height&&
           (s.route>=0||y<=trail.at(-1).start))return choose('column');
      }
      const road=roadTap(paths,s,x,y);
      if(road)choose(road.action,road.n);
    }
  }
  canvas.addEventListener('click',tap);
  for(const layer of [canvas,backdrop]){
    layer.addEventListener('contextlost',failed);
    layer.addEventListener('contextrestored',restoreCanvas);
  }
  const observer=new ResizeObserver(layout);
  observer.observe(sheet);
  ready.then(()=>{
    if(!active)return;
    loaded=true;
    layout();
    if(previousView&&view!==initial)travel(initial);
  },()=>{if(active){failed();view=initial;updateBoard(view)}});
  document.fonts.ready.then(()=>{if(active)draw(elapsed)});
  instance={
    toggle(destination){
      if(travelling)return;
      const target=destination??(view==='map'?normal:'map');
      travel(target);
      return target==='map'?'Full march map.':target==='bridge'?'River crossing.':'Marching column.';
    },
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
      const duration=!atBridge?clamp(480+advance.total*(advance.to-advance.from)*65,540,930):p.a.op==='last'?1120:760;
      const tick=now=>{
        const k=clamp((now-start)/duration,0,1);
        draw(k);
        if(k<1)frame=requestAnimationFrame(tick);
        else if(!p.next.result&&p.next.leg!==s.leg)travel(initialView(p.next),finish);
        else finish();
      };
      frame=requestAnimationFrame(tick);
    }
  };
}
export function toggleAtlas(destination){return instance?.toggle(destination)}
export function animateOrder(finish){
  if(!instance||document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches)return finish();
  instance.animate(finish);
}
