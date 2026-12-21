// Both maps use the same printed sheet and the same set of loose pieces.
// A miniature is anchored at the centre of its base, in field-book points.
import {WIDTH,HEIGHT,center,riverY} from './march-map.js';
import {roadNames} from './retreat-model.js';

const stock='#f9e4c7',ink='#3b3e43';
const landAspect=[.55,.76,.73,.76,1,.82,.71,1,.77,1,1,.4,.57,1,1,1];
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
export const ready=Promise.all([land.ready,army.ready]);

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
  function piece(sheet,aspect,i,x,y,size,opacity=1){
    const w=size*aspect[i];
    c.save();
    c.globalAlpha=opacity;
    c.shadowColor='#371d0b75';
    c.shadowBlur=scale*size*.045;
    c.shadowOffsetX=scale*size*.07;
    c.shadowOffsetY=scale*size*.055;
    oval(x+w*.26,y-size*.04,w*.64,size*.061,'#4325097a',.09);
    c.drawImage(sheet.image,i%4*192,(i>>2)*192,192,192,x-size/2,y-size,size,size);
    c.restore();
  }
  const terrain=(...args)=>piece(land,landAspect,...args);
  const soldier=(...args)=>piece(army,armyAspect,...args);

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
    const hue=weather==='rain'?'#e8decd':weather==='fog'?'#f8edda':stock;
    c.fillStyle=gradient(0,0,WIDTH,0,['#d9b38a',hue,hue,'#ffedd4',hue,hue,'#dcb996']);
    c.fillRect(0,0,WIDTH,HEIGHT);
    for(let i=0;i<21000;i++){
      c.fillStyle=random()>.54?'#86502210':'#fffefa38';
      c.fillRect(random()*WIDTH,random()*HEIGHT,range(.3,2),range(.2,1));
    }
    // Broken groups of closely ruled furrows and the boundaries of fields.
    for(let j=0;j<12;j++) for(let i=0;i<5;i++){
      const w=range(25,55),h=range(10,21),a=range(-.65,.65),bow=range(-5,6);
      local(i*83+range(0,46),j*47+range(-6,15),a,()=>{
        const rule=(t,r)=>[t*w+r*6,r*h+bow*(1-t*t)];
        for(let r=-1;r<1;r+=.092){
          const offset=range(-.12,.14);
          line(points(12,t=>rule((t*2-1)*(.84+offset),r)),'#5c493542',.38);
        }
        line([rule(-1,-1),rule(-1,1),...points(15,t=>rule(2*t-1,1))],'#57492f4a',.55);
      });
    }
    for(let i=0;i<12;i++){
      const y=range(5,HEIGHT);
      const run=points(80,t=>[t*WIDTH,y+11*Math.sin(t*12+i)+8*Math.sin(t*21)]);
      line(run,'#ffefd5',1.55);line(run,'#76573b50',.5);
    }
    c.fillStyle=gradient(center-8,0,center+6,0,['#d5a66700','#9462331c','#74481229','#fff5db55','#fff6e000']);
    c.fillRect(center-8,0,14,HEIGHT);
    line([[center,0],[center,HEIGHT]],'#91643a45',.55);
    line([[center+.8,0],[center+.8,HEIGHT]],'#fff9e380',.8);
  }
  // Parallel engraver's lines describe relief and running water on flat paper.
  function hills(x,y,w,h,flip){
    local(x,y,0,()=>{
      if(flip)c.scale(-1,1);
      for(let j=0;j<7;j++){
        const rise=(j-3)*h*.143,peak=w*(.49+.21*Math.sin(j*3.7));
        const silhouette=(t,r)=>{
          const u=t*w,fall=Math.exp(-Math.pow((u-peak)/(.28*w),2));
          const crest=fall*(.25+.035*Math.sin(14*t+j))+.04*Math.cos(10*t+j)+.015*Math.sin(24*t);
          return [u,rise+h*(.19*r-crest*(1-.46*r))];
        };
        const edge=points(80,t=>silhouette(t,0));
        const foot=points(80,t=>silhouette(1-t,1.15));
        shape([...edge,...foot],gradient(0,rise-h*.18,0,rise+h*.15,['#f7e5cf','#eedbc1','#f7e2c600']));
        line(edge,'#433e3dc0',.54);
        for(let i=0;i<28;i++){
          const r=i/28;
          const left=.015*random(),right=.9+.1*random()-.09*r;
          line(points(56,t=>silhouette(left+t*right,r)),i<8?'#41424bb0':'#45455277',.32);
        }
        for(let j=0;j<56;j++){
          const t=j/56;
          const slant=(t<peak/w?-1:1)*range(.03,.08);
          line([silhouette(t,0),silhouette(t+slant,range(.28,.9))],'#25253390',.31);
        }
      }
    });
  }
  function river(y,depth){
    const edge=(t,r)=>[t*WIDTH,y+depth*r+3*Math.sin(16*t)+2*Math.sin(45*t+r)+1.3*Math.sin(63*t+3*r)+.63*Math.sin(161*t+23*r)];
    shape([...points(185,t=>edge(t,-.5)),...points(185,t=>edge(1-t,.5))],'#e2d6c2');
    const count=depth>50?45:17;
    for(let i=0;i<=count;i++){
      const bank=Math.min(i,count-i);
      const r=i/count-.5;
      line(points(185,t=>edge(t,r)),bank===0?ink:bank<5?'#343745cb':'#424957a0',bank===0?1.25:.6);
    }
  }
  function stream(way){
    const [x,y]=way.at(.5),d=way.lane?-1:1;
    const run=(t,r)=>[x+d*t,y+4*Math.sin(t*.085)+t*.29+r*(8+2*Math.sin(t*.05))*Math.min(1,(82-t)/56)+.5*Math.sin(t*.78+6*r)];
    for(let i=-8;i<=8;i++){
      line(points(125,t=>run(237*t-155,i/8)),Math.abs(i)===8?ink:'#3e4859cc',Math.abs(i)===8?1:.55);
    }
  }
  function roads(paths){
    const routes=paths.flat().map(t=>t.path);
    routes.push([[center,paths.length?456:0],[center,HEIGHT+2]]);
    for(const [w,col] of [[9,'#ffedd0'],[6.4,'#484342'],[4.75,'#ffe4c1'],[2.4,'#907967'],[1.6,'#ffeac9']]){
      for(const path of routes)line(path,col,w);
    }
    for(const [way] of paths){
      oval(center,way.end,1.25,1.25,ink);
    }
  }
  function landscape(paths,weather){
    paper(weather);
    const decor=[];
    const place=(...pieces)=>decor.push(...pieces);
    const clump=(x,y,s)=>place([0,x-8,y-7,s],[1,x+8,y-5,s*.78],[0,x,y+6,s*.91]);
    clump(39,40,35);clump(338,42,36);
    place([0,87,30,30],[1,64,40,29],[4,72,68,38],[0,24,79,31],[1,39,94,28],[9,67,91,32],
      [1,285,36,32],[0,264,55,30],[0,311,32,32],[1,352,77,35],[0,367,101,33],[1,317,64,31]);
    if(paths.length){
      for(const [i,pair] of paths.entries()){
        for(const way of pair){
          const {start,end,type,lane}=way;
          const mid=(start+end)/2,dir=lane?-1:1;
          const edge=lane?WIDTH:0;
          const x=n=>edge+dir*n;
          if(type==='ridge')hills(x(i?0:7),mid-5,i?67:85,i?79:126,lane);
          if(type==='ford'||type==='causeway')stream(way);
          if(type==='causeway')place([12,way.at(.5)[0],mid+20,41]);
          // A sign occupies the outer margin of the first pair. The other
          // districts sit inside the road loops, leaving the roads passable.
          const u=i?124:57,v=i?mid+11:start+6;
          if(type==='village'){
            place([4,x(u+27),v-3,30],[i?6:5,x(u-7),v,i?50:60]);
            if(i)place([4,x(u+56),v-1,26]);
            else place([11,x(23),v-11,33],[11,x(17),v-1,27]);
          }
          if(type==='orchard'){
            for(let row=0;row<2;row++)for(let col=0;col<4;col++)
              place([2,x(u-26+col*19+row*3),v-21+row*21,23]);
          }
          if(type==='plain'){
            place([8,x(u-14),v-5,25],[8,x(u+6),v,23],[8,x(u+24),v-6,26],
              [7,x(i?36:49),i?end-13:mid+46,38]);
          }
          if(type==='ridge'||type==='causeway'||type==='ford'){
            place([type==='ridge'?0:3,x(i?39:64),v,35],[0,x(26),v-4,29]);
            if(i)place([1,x(152),v+9,25]);
          }
          if(i){
            clump(x(32),mid+range(-5,7),31);
            if(type==='orchard'||type==='village')place([0,x(47),mid-17,30]);
          }
          else {
            if(type!=='plain'||end-start>148)clump(x(35),end+1,30);
            if(end-start<130&&(type==='village'||type==='ridge'))place([1,x(62),end+11,29]);
            if(end-start>148){
              if(type!=='plain'){
                place([1,x(56),mid+36,29]);
                if(end-start>200)place([10,x(50),mid+57,49]);
              }
              if(end-start>200)place([8,x(28),mid-46,30],[8,x(53),mid-39,31]);
            }
          }
        }
      }
      const mid=(paths[0][0].end+paths[0][0].start)/2;
      place([1,189,mid+4,32],[1,213,mid+13,35],[9,176,mid+26,46]);
      if(paths.length===3)place([1,140,mid+22,28]);
      if(paths.length===1){
        clump(191,222,35);
        place([4,174,395,34],[7,209,404,37],[8,169,421,27],[10,204,433,41]);
      }
      if(paths.length===3){
        place([9,342,362,37],[10,76,461,39],[0,367,438,29],[1,57,348,25],[1,315,357,22]);
      }
      river(riverY,24);
      roads(paths);
      place([3,111,491,39],[3,292,483,38],[1,45,477,30],[1,346,468,31],[12,center,513,60]);
    }else{
      hills(2,415,88,121,0);hills(WIDTH,134,79,85,1);
      river(280,97);roads(paths);
      clump(45,155,36);clump(343,197,41);
      place([7,68,202,42],[10,34,218,40],[8,99,211,30],[3,34,243,44],[3,353,341,54],
        [3,61,351,53],[4,314,387,39],[5,353,392,64],[11,374,401,47],[9,319,410,40],
        [1,94,377,36],[9,57,415,54],[0,42,452,37],[0,362,452,40],
        [8,336,481,29],[8,315,491,33],[1,62,493,42],[1,36,477,38]);
    }
    decor.sort((a,b)=>a[2]-b[2]).forEach(piece=>terrain(...piece));
    paths.slice(1).flat().forEach(way=>{
      text(roadNames[way.type],way.lane?259:131,(way.start+way.end)/2+26,13);
    });
  }
  function bridge(broken=false){
    if(!broken)return terrain(12,center,361,161);
    for(const side of [-1,1]){
      c.save();
      c.beginPath();c.rect(center-65,side<0?185:309,130,65);c.clip();
      local(center,280,side*.085,()=>terrain(12,0,81,161));
      c.restore();
    }
    for(let j=0;j<9;j++){
      const x=center+27*Math.sin(j*27),y=260+j*5;
      line([[x,y],[x+14*Math.sin(j),y+6]],'#73401f',3);
    }
  }
  return {landscape,shape,line,local,oval,plaque,terrain,soldier,text,bridge};
}
