// The march and river close-up share the printed paper and loose pieces.
// A miniature is anchored at the centre of its base, in field-book points.
import {WIDTH,HEIGHT,center,riverY,crossingY,approachAt} from './march-map.js';
import {aspect} from './map-scenery.js';

const stock='#ffedce',ink='#3b3730';
const armyAspect=[.47,.45,.57,.5,.49,.42,.53,.44,.48,.5,.91,.43,.89,.58,.98,.95];

function sheet(url) {
  const image=new Image();
  const ready=new Promise((resolve,reject)=>{
    image.onload=resolve;
    image.onerror=reject;
  });
  image.src=url;
  return {image,ready};
}
const land=sheet(new URL('./land.webp',import.meta.url));
const army=sheet(new URL('./army.webp',import.meta.url));
const districts=sheet(new URL('./districts.webp',import.meta.url));
const engraving=sheet(new URL('./engraving.webp',import.meta.url));
export const ready=Promise.all([land.ready,army.ready,districts.ready,engraving.ready]);

export function brushes(c,initialSeed=638) {
  let seed=initialSeed;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*random();
  const points=(n,at)=>Array.from({length:n+1},(_,i)=>at(i/n,i));
  const scale=c.getTransform().a;
  c.lineJoin='round';
  c.lineCap='round';
  c.imageSmoothingQuality='medium';

  function shape(p,fill,edge,weight=1){
    c.beginPath();
    p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke()}
  }
  function line(p,color,w=1){shape(p,null,color,w)}
  function oval(x,y,a,b,color,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function local(x,y,a,fn){
    c.save();c.translate(x,y);c.rotate(a);fn();c.restore();
  }
  function gradient(x,y,u,v,colors) {
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function piece(sheet,ratios,i,x,y,size,opacity=1){
    const w=size*Math.min(1,ratios[i]);
    c.save();
    c.globalAlpha*=opacity;
    c.shadowColor='#351a0b8c';
    c.shadowBlur=scale*size*.046;
    c.shadowOffsetX=scale*size*.084;
    c.shadowOffsetY=scale*size*.062;
    oval(x+w*.095,y-size*.033,w*.49,size*.048,'#40230778',.05);
    c.drawImage(sheet.image,i%4*192,((i%16)>>2)*192,192,192,x-size/2,y-size,size,size);
    c.restore();
  }
  const terrain=(i,...args)=>piece(i<16?land:districts,aspect,i,...args);
  const soldier=(...args)=>piece(army,armyAspect,...args);

  // The map cache holds the impression of each base and its cast shadow.
  // Use the original enamel surfaces at the final camera resolution.
  function sceneryPass(pieces,view){
    for(const {x,y,size,tile} of pieces){
      if(x+size/2<view.x||x-size/2>view.x+view.width||
        y<view.y||y-size>view.y+view.height)continue;
      const sheet=tile<16?land:districts;
      c.drawImage(sheet.image,tile%4*192,((tile%16)>>2)*192,192,192,x-size/2,y-size,size,size);
    }
  }

  function text(str,x,y,size=12){
    c.font='italic bold '+size+'px Georgia, "Times New Roman", serif';
    c.textAlign='center';c.textBaseline='middle';
    c.strokeStyle='#fbe9ce';c.lineWidth=3.6;
    c.strokeText(str,x,y);c.fillStyle='#292827';c.fillText(str,x,y);
  }
  function plaque(x,y,str,color='#092c5c',font=11){
    c.save();
    c.font='bold '+font+'px Georgia, "Times New Roman", serif';
    const w=Math.ceil(c.measureText(str).width/2)+7,h=font*.85;
    local(x,y,0,()=>{
      const rim=(w,h)=>[[-w+3,-h],[w-3,-h],[w,-h+3],[w,h-3],[w-3,h],[-w+3,h],[-w,h-3],[-w,-h+3]];
      c.shadowColor='#3c2118aa';c.shadowBlur=2*scale;c.shadowOffsetY=scale*2;
      shape(rim(w,h),'#492303','#542d08',.8);
      c.shadowColor='transparent';
      shape(rim(w-.4,h-.4),gradient(0,-h,0,h,['#ffe486','#ae5600','#fff79a','#cd7b05']));
      shape(rim(w-1.7,h-1.7),color,'#613300',.6);
      shape(rim(w-2,h-2),gradient(0,-h,0,h,['#ffffff32','#ffffff00','#00000042']));
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle='#fff0c9';c.fillText(str,0,.75);
    });
    c.restore();
    return w;
  }
  function paper(weather){
    c.fillStyle=weather==='rain'?'#d0d5cd':weather==='fog'?'#fcf9ef':stock;
    c.fillRect(0,0,WIDTH,HEIGHT);
    c.save();
    c.globalAlpha=weather==='fog'?.46:weather==='rain'?.52:.59;
    c.drawImage(engraving.image,0,0,WIDTH,HEIGHT);
    c.restore();
    c.fillStyle=gradient(0,0,WIDTH,0,['#77320842','#98450905','#ffffff00','#98450905','#77320842']);
    c.fillRect(0,0,WIDTH,HEIGHT);
  }

  // Fine engraved hachures on the shoulder of the ridge, curving around
  // each spur. Ink stays on the paper under the stone and pine pieces.
  function relief(way){
    const side=way.lane?1:-1;
    // Each contour begins farther up the hill than the previous one.
    // Avoid collapsing them to a single point at either end of the spur.
    const contour=(t,r)=>{
      const [x,y]=way.at(t);
      const spine=13+4*Math.cos(8*t+.45*r)+3.8*Math.cos(15*t-.32*r)+1.8*Math.sin(30*t+.6*r);
      const offset=spine+24*r+3*r*Math.sin(13*t);
      return [x+side*offset,y+2*Math.sin(t*8+r)-r*3];
    };
    for(let j=0;j<=28;j++){
      const r=j/28,depth=Math.sin(r*Math.PI);
      const from=.16-depth*.095+range(-.018,.018),to=.80+depth*.14+range(-.02,.02);
      line(points(90,t=>contour(from+(to-from)*t,r)),'#65534099',.14+.13*depth);
    }
    for(let i=0;i<98;i++){
      const t=.12+.76*(i+.5)/98;
      const from=.27+.09*Math.cos(t*27);
      line([contour(t,from),contour(t+.015*Math.sin(15*t),from+range(.11,.33))],'#47382a84',.17);
    }
  }

  // Both banks share the same centre line. The small streams narrow at
  // their springs. Reed strokes and sandbanks pick out shallow water.
  function water(way){
    const large=!way,marsh=way?.type==='causeway';
    const [x0,y0]=large?[center,riverY]:way.at(.5);
    const width=large?WIDTH:x0+32;
    const bank=(t,r)=>{
      const x=t*width,u=x-x0;
      // Round the head of the millpond and let it bend up the valley.
      const end=Math.max(0,u/32);
      const upstream=end*end*(3-2*end);
      const bend=large?2.8*Math.sin(u*.053)+2*Math.sin(u*.107):
        (4.7*Math.sin(u*.09)+1.7*Math.sin(u*.166))*(1-upstream)-upstream*(marsh?6:8);
      const depth=large?12.65:marsh?9:4.5;
      const round=Math.max(0,(end-.76)/.24);
      const taper=large?1:Math.sqrt(Math.max(0,1-round*round));
      const pool=large?0:3.8*upstream;
      const ripples=.82*Math.sin(.26*u+.8*r)+.33*Math.cos(.56*u+1.5*r)+.22*Math.sin(.81*u-2*r);
      return [x,y0+bend+taper*(r*(depth+pool+1.2*Math.sin(u*.12))+ripples)];
    };
    const n=large?295:290;
    const bed=[...points(n,t=>bank(t,-1)),...points(n,t=>bank(1-t,1))];
    shape(bed,marsh?'#d3ccb4':'#ddd6c5','#534f40',.6);
    const count=large?18:marsh?13:9;
    for(let i=-count;i<=count;i++){
      const r=i/count;
      line(points(n,t=>bank(t,r)),Math.abs(r)>.83?'#39444da0':'#43505985',Math.abs(r)>.96?.31:.155);
    }
    for(let j=0;j<width*1.25;j++){
      const t=random(),r=random()<.5?-1:1,[x,y]=bank(t,r);
      const dy=r*range(.38,1.48);
      line([[x,y],[x+dy*.45,y+dy]],'#41312287',.17);
      if((marsh||!large&&t>.91)&&random()<.42){
        for(let h=-1;h<2;h++)line([[x,y+dy],[x+h*.82,y+dy-range(1,2)]],'#594c32b8',.22);
      }
    }
    if(!large&&!marsh){
      for(const side of [-1,1])for(let i=0;i<13;i++){
        const t=(x0+side*range(4,16))/width;
        const [x,y]=bank(t,range(-.67,.67));
        oval(x,y,range(.48,1.3),.43,'#5f5446');
        oval(x-.07,y-.12,.46,.29,'#fff2cf');
      }
    }
  }

  function roads(paths){
    const routes=paths.flat().map(t=>t.path);
    routes.push(points(70,approachAt),
      [[center,paths.at(-1)[0].end],[center,HEIGHT+2]]);
    // Two fine edges enclose an unruled, pale roadbed. Outline the whole
    // network before filling it to leave the junctions open.
    for(const [w,col] of [[6,'#fff2d5'],[4.95,'#48403b'],[4.12,'#f3d9af'],[3.42,'#ffedcc']]){
      for(const path of routes)line(path,col,w);
    }
    for(const pair of paths){
      for(const way of pair){
        if(way.type==='ford'){
          const [x,y]=way.at(.5);
          local(x,y,-.18,()=>{
            for(let i=-4;i<=4;i++)line([[-3.9,i*.97],[3.9,i*.97-.25]],'#515b5c9b',.22);
          });
        }
        for(let i=0;i<118;i++){
          const [x,y]=way.at(random());
          oval(x+range(-1.6,1.6),y,range(.06,.21),.1,'#99663488');
        }
      }
      const [x,y]=pair[0].at(1);
      oval(x,y,3.45,3.45,ink);oval(x,y,2.95,2.95,stock);oval(x,y,1.05,1.05,ink);
    }
  }

  function compass(){
    local(58,51,0,()=>{
      for(const radius of [24,22,18]){
        oval(0,0,radius,radius,ink);
        oval(0,0,radius-(radius===22?1:.48),radius-(radius===22?1:.48),'#fce6c4');
      }
      for(let j=0;j<48;j++)local(0,0,j*Math.PI/24,()=>{
        line([[0,18],[0,j%3?19.6:21]],ink,.42);
      });
      for(let j=0;j<8;j++)local(0,0,j*Math.PI/4,()=>{
        const tip=j%2?-15:-27;
        shape([[0,0],[-3,-3],[0,tip],[3,-3]],'#f9e6bd',ink,.6);
        shape([[0,0],[0,tip],[3,-3]],j%2?'#7d644b':'#342f28');
      });
      oval(0,0,2.9,2.9,ink);oval(0,0,2,2,'#cfad72');
      text('N',0,-33,10);
    });
  }

  function margins(){
    for(const d of [12,14]){
      line([[d,5],[WIDTH-d,5],[WIDTH-d,HEIGHT-5],[d,HEIGHT-5],[d,5]],'#503411a8',.45);
    }
    for(let i=0;i<=62;i++){
      const y=8+8*i;
      for(const side of [12,WIDTH-14]){
        if(i%2===0){c.fillStyle='#47321eca';c.fillRect(side,y,2,8)}
      }
    }
  }

  function landscape(paths,weather,pieces){
    paper(weather);
    for(const way of paths.flat()){
      if(way.type==='ridge')relief(way);
      if(way.type==='ford'||way.type==='causeway')water(way);
    }
    water();
    roads(paths);
    compass();
    // Offset the originals off the paper to bake only the contact shadows.
    const shift=WIDTH*2;
    for(const {tile,x,y,size,w} of pieces){
      const img=tile<16?land:districts;
      const tree=tile<4||tile===11||tile>=16&&tile<=19;
      oval(x+w*.055,y-size*.025,w*(tree?.32:.475),size*.043,'#381f108f',.04);
      c.save();
      c.shadowColor='#341a0a91';
      c.shadowOffsetX=scale*(shift+size*(tree?.14:.085));
      c.shadowOffsetY=scale*size*.072;
      c.shadowBlur=scale*size*.049;
      c.drawImage(img.image,tile%4*192,((tile%16)>>2)*192,192,192,x-size/2-shift,y-size,size,size);
      c.restore();
    }
    margins();
  }
  function bridge(broken=false){
    if(!broken)return terrain(12,center,361,161);
    for(const side of [-1,1]){
      c.save();
      c.beginPath();c.rect(center-65,side<0?185:309,130,65);c.clip();
      local(center,crossingY,side*.085,()=>terrain(12,0,81,161));
      c.restore();
    }
    for(let j=0;j<9;j++){
      const x=center+27*Math.sin(j*27),y=260+j*5;
      line([[x,y],[x+14*Math.sin(j),y+6]],'#73401f',3);
    }
  }
  return {landscape,sceneryPass,shape,line,local,oval,plaque,terrain,soldier,text,bridge};
}
