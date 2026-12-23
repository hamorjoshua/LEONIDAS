import {WIDTH,HEIGHT,center,riverY,roadsFor,movement,situation,marchTrail,roadTap,
  magnification,bridgeWindow,bridgeTap,cameraAt,lastJunction,fieldLayout} from './march-map.js';
import {bindMapInput,cameraPlan,followWagon,screenPoint,sheetPoint,visibleArea,whole} from './map-camera.js';
import {survey} from './map-scenery.js';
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
function trace(b,way,advance,progress,area,visible){
  const at=t=>{
    const [x,y]=way.at(t);
    return [(x-area.x)*magnification,(y-area.y)*magnification];
  };
  const end=advance.to;
  if(end<=progress)return;
  const left=(visible.x-area.x)*magnification,top=(visible.y-area.y)*magnification;
  const right=left+visible.width*magnification,bottom=top+visible.height*magnification;
  const part=[];
  for(let i=0;i<=64;i++){
    const point=at(mix(progress,end,i/64));
    if(point[0]<left+22||point[0]>right-22||point[1]<top+12||point[1]>bottom-20){
      if(part.length)break;
      continue;
    }
    part.push(point);
  }
  if(part.length<2)return;
  b.line(part,'#b1160a',3.2);
  for(let i=1;i<advance.total;i++){
    if(i/advance.total<=progress||i/advance.total> end)continue;
    const [x,y]=at(i/advance.total);
    if(y<part[0][1]||y>part.at(-1)[1])continue;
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
  contact(b,p,v,k,hits,gx,gy,ex,true);
  if(demolished)b.terrain(15,ex+(ex<165?1:-1)*79,49,31);
  const flank=Math.min(4,v.waiting.length),file=v.waiting.length-flank;
  // Only move a rank off the bend as far as its actual width requires.
  const margin=16+file*10;
  const fileX=clamp(layout.fileX,margin,WIDTH-margin);
  const detached=v.onDuty;
  if(detached.length){
    const first=detached.find(t=>t.id===(p.lift??a.unit))??detached[0];
    const dx=fileX>center?68:WIDTH-68;
    detached.forEach(({id},i)=>regiment(b,hits,s,id,dx+offset(i,detached.length,18),222,34,true));
    caption(b,hits,'army',dx,236,ordinal(first.id+1)+' '+(jobs[first.op]??'Orders')+(detached.length>1?' +'+(detached.length-1):''),green,null,12);
  }
  // Keep the escorts close to the wagon so they clear the roadside buildings.
  v.waiting.slice(flank).forEach((id,i)=>regiment(b,hits,s,id,fileX+offset(i,file,20),y-60,38,true));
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

// The cached terrain is a single sheet. Crop it to the visible area, then
// draw the live formation at screen resolution on the same coordinates.
let surfaces,instance,input;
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

export function attachAtlas(main,p,journal,choose,reason='reset'){
  const previous=reason==='reset'?null:instance?.snapshot();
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
  input??=bindMapInput(main,()=>instance);
  surfaces??={canvas:document.createElement('canvas'),backdrop:document.createElement('canvas')};
  const {canvas,backdrop}=surfaces;
  canvas.className='atlas-troops';
  sheet.append(canvas);
  const {s}=p;
  const board=sheet.closest('.command-board');
  const corners=board.querySelector('.army-frame');
  const signs=[...board.querySelectorAll('.road-sign')];
  const atBridge=s.leg===3,normal=atBridge?'bridge':'field';
  const paths=roadsFor(s.map),trail=marchTrail(paths,p,journal);
  const advance=movement(p,journal);
  const demolished=journal.at(-1)?.order.op==='burn';
  const v=situation(p);
  const hits=[];
  let loaded=false,ctx,elapsed=0,orderFrame,cameraFrame,paintFrame,active=true;
  const plan=cameraPlan(s,p.f.route,previous,reason);
  const {comparing}=plan;
  board.classList.toggle('comparing',comparing);
  let follow=plan.target===normal,interrupted=false;
  let pose=previous?.pose??targetPose(plan.target);
  const reduced=()=>document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches;
  const bounds=()=>sheet.getBoundingClientRect();
  function updateBoard(){
    const view=follow?normal:pose.scale===1?'map':'free';
    if(board.dataset.view!==view)board.dataset.view=view;
    const name=follow?'Marching column':view==='map'?'Full march map':'Retreat map';
    sheet.setAttribute('aria-label',follow&&atBridge?v.summary:name+'. '+v.summary);
  }
  function updateMarkers(formation){
    const box=formation?.area??bridgeWindow;
    const {x,y,scale}=pose;
    const wide=scale<=1.4;
    corners.hidden=!wide;
    if(wide){
      corners.style.cssText=`left:${(box.x*scale+x)*100/WIDTH}%;top:${(box.y*scale+y)*100/HEIGHT}%;width:${box.width*scale*100/WIDTH}%;height:${box.height*scale*100/HEIGHT}%`;
    }
    signs.forEach(sign=>{
      const [u,v]=paths[s.leg][Number(sign.dataset.n)].label;
      const sx=u*scale+x,sy=v*scale+y;
      sign.hidden=!wide||sx<51||sx>WIDTH-51||sy<28||sy>HEIGHT-28;
      if(!sign.hidden){
        sign.style.left=(sx/WIDTH*100-12.3)+'%';
        sign.style.top=sy/HEIGHT*100+'%';
      }
    });
  }
  function procession(){
    if(atBridge)return null;
    const progress=mix(advance.from,advance.to,stepAt(elapsed,.03,1));
    const way=trail.at(-1);
    const distance=(advance.to-advance.from)*way.length*magnification;
    const shortMove=distance>0&&distance<55?way.at(advance.to):null;
    return {...fieldLayout(trail,progress),progress,shortMove};
  }
  function targetPose(target){
    if(target==='map')return whole;
    const area=target==='bridge'?bridgeWindow:procession().area;
    // Fit the wagon and both lines above the hand on a phone. Retain the
    // sheet's coordinate system so taps, panning and zoom stay registered.
    if(p.individual&&target==='field'&&matchMedia('(max-width:900px)').matches){
      const scale=2.95;
      return {scale,x:WIDTH/2-(area.x+area.width/2)*scale,y:-area.y*scale};
    }
    return cameraAt(1,area);
  }
  function draw(k){
    elapsed=k;
    hits.length=0;
    if(!ctx)return;
    const formation=procession();
    const {scale,x,y}=pose;
    const visible=visibleArea(pose);
    updateMarkers(formation);
    const detail=scale>=2.35;
    ctx.save();
    ctx.transform(scale,0,0,scale,x,y);
    ctx.drawImage(backdrop,0,0,WIDTH,HEIGHT);
    const b=brushes(ctx);
    b.sceneryPass(surfaces.pieces,visible);
    const stroke=1.85/Math.sqrt(scale);
    for(const way of trail.slice(0,s.leg))b.line(way.path,'#954533',stroke);
    if(atBridge)b.line([[center,lastJunction],[center,riverY]],'#954533',stroke);
    if(formation){
      const current=trail.at(-1);
      if(formation.progress>0)b.line(Array.from({length:65},(_,i)=>current.at(formation.progress*i/64)),'#954533',stroke);
      else if(!detail){
        ctx.save();
        ctx.setLineDash([4,4]);
        b.line(current.path,'#a32d1b',2/Math.sqrt(scale));
        ctx.restore();
      }
    }
    // The two formations are authored at 4x. Store hit boxes on the sheet
    // so the bridge and marching army can be inspected in the same frame.
    function inWindow(area,paint){
      ctx.save();
      ctx.translate(area.x,area.y);
      ctx.scale(1/magnification,1/magnification);
      const brush=brushes(ctx);
      if(!detail)brush.plaque=()=>0;
      const local=[];
      paint(brush,local);
      if(detail)for(const t of local){
        hits.push({...t,x:area.x+t.x/magnification,y:area.y+t.y/magnification,
          w:t.w/magnification,h:t.h/magnification});
      }
      ctx.restore();
    }
    inWindow(bridgeWindow,(brush,local)=>crossing(brush,p,v,k,detail||atBridge?local:null));
    if(formation){
      inWindow(formation.area,(brush,local)=>{
        if(detail)trace(brush,trail.at(-1),advance,formation.progress,formation.area,visible);
        retreat(brush,p,v,k,local,formation,demolished);
      });
    }
    if(scale<=1.4){
      for(const [i,pair] of paths.entries()){
        for(const t of pair){
          if(i===s.leg&&signs.length&&!signs[t.lane].hidden)continue;
          b.text(roadOrdinal[i]+' · '+roadNames[t.type],...t.label,14.5/scale);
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
    if(follow&&p.individual&&!atBridge)pose=targetPose(normal);
    const size=Math.round(sheet.getBoundingClientRect().width*clamp(window.devicePixelRatio||1,2,3));
    if(!size)return;
    if(ctx&&size===canvas.width)return;
    ctx=resize(canvas,size);
    if(!ctx)return failed();
    if(surfaces.seed!==s.map.seed){
      // One bounded texture (2340 x 3084), shared across every order.
      const paper=resize(backdrop,WIDTH*6);
      if(!paper)return failed();
      const land=survey(paths,s.map.seed);
      surfaces.pieces=land.pieces;
      brushes(paper,s.map.seed).landscape(paths,s.map.weather,land);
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
  // Camera travel can be interrupted at any frame. An order has its own
  // animation clock and always completes, even while the map is dragged.
  function move(next){
    cancelAnimationFrame(cameraFrame);
    if(main.classList.contains('resolving'))interrupted=true;
    const changed=follow||(pose.scale===1)!==(next.scale===1);
    follow=false;
    pose=next;
    if(changed)updateBoard();
    if(!paintFrame)paintFrame=requestAnimationFrame(()=>{
      paintFrame=0;
      draw(elapsed);
    });
  }
  function travel(target){
    cancelAnimationFrame(cameraFrame);
    const start=performance.now(),from=pose,to=targetPose(target);
    follow=target===normal;
    function arrived(){
      pose=to;
      updateBoard();
      draw(elapsed);
    }
    if(!ctx||reduced()||from.scale===to.scale&&from.x===to.x&&from.y===to.y)return arrived();
    updateBoard();
    function tick(now){
      const t=ease(clamp((now-start)/480,0,1));
      if(t>=1)return arrived();
      pose={scale:mix(from.scale,to.scale,t),x:mix(from.x,to.x,t),y:mix(from.y,to.y,t)};
      draw(elapsed);
      cameraFrame=requestAnimationFrame(tick);
    }
    cameraFrame=requestAnimationFrame(tick);
  }
  function tap(event){
    if(!active||elapsed||!ctx)return;
    const screen=screenPoint({x:event.clientX,y:event.clientY},bounds());
    const {x,y}=sheetPoint(pose,screen);
    const hit=hits.filter(t=>Math.abs(t.x-x)<=t.w&&Math.abs(t.y-y)<=t.h)
      .sort((a,b)=>a.w*a.h-b.w*b.h)[0];
    if(hit)return choose(hit.action,hit.n);
    if(bridgeTap(x,y,atBridge))return choose('overview');
    if(!atBridge&&pose.scale<2.35){
      const {point:[cx,cy]}=procession();
      if(Math.abs(x-cx)<22&&y>=cy-50&&y<=cy+3)return choose('army');
    }
    const road=roadTap(paths,s,x,y,pose.scale);
    if(road)choose(road.action,road.n);
  }
  for(const layer of [canvas,backdrop]){
    layer.addEventListener('contextlost',failed);
    layer.addEventListener('contextrestored',restoreCanvas);
  }
  const observer=new ResizeObserver(layout);
  observer.observe(sheet);
  updateBoard();
  ready.then(()=>{
    if(!active)return;
    loaded=true;
    layout();
    if(previous&&plan.target)travel(plan.target);
  },()=>{if(active)failed()});
  document.fonts.ready.then(()=>{if(active)draw(elapsed)});
  instance={
    get pose(){return pose},
    bounds,move,tap,
    snapshot(){
      return {pose,follow,comparing,leg:s.leg,route:p.f.route,interrupted:interrupted||input.active};
    },
    recenter(){if(!main.classList.contains('resolving'))travel(normal)},
    stop(){
      active=false;
      observer.disconnect();
      cancelAnimationFrame(cameraFrame);
      cancelAnimationFrame(paintFrame);
      cancelAnimationFrame(orderFrame);
      for(const layer of [canvas,backdrop]){
        layer.removeEventListener('contextlost',failed);
        layer.removeEventListener('contextrestored',restoreCanvas);
      }
    },
    animate(finish){
      cancelAnimationFrame(cameraFrame);
      const startPose=pose,origin=procession()?.point;
      interrupted=input.active;
      const start=performance.now();
      const duration=!atBridge?clamp(480+advance.total*(advance.to-advance.from)*65,540,930):p.a.op==='last'?1120:760;
      const tick=now=>{
        elapsed=clamp((now-start)/duration,0,1);
        if(follow)pose=targetPose(normal);
        else if(origin&&!interrupted)pose=followWagon(startPose,origin,procession().point);
        draw(elapsed);
        if(elapsed<1)orderFrame=requestAnimationFrame(tick);
        else finish();
      };
      orderFrame=requestAnimationFrame(tick);
    }
  };
}
export function animateOrder(finish){
  if(!instance||document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches)return finish();
  instance.animate(finish);
}
