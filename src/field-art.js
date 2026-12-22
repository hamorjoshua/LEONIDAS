// The march and river close-up share the printed paper and loose pieces.
// A miniature is anchored at the centre of its base, in field-book points.
import {WIDTH,HEIGHT,center,riverY,magnification,onSheet,crossingY} from './march-map.js';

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
    c.globalAlpha*=opacity;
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
      c.fillRect(random()*WIDTH,random()*HEIGHT,range(.15,.8),range(.1,.5));
    }
    // Broken groups of closely ruled furrows and the boundaries of fields.
    for(let j=0;j<12;j++) for(let i=0;i<5;i++){
      const w=range(25,55),h=range(10,21),a=range(-.65,.65),bow=range(-5,6);
      local(i*83+range(0,46),j*47+range(-6,15),a,()=>{
        const rule=(t,r)=>[t*w+r*6,r*h+bow*(1-t*t)];
        for(let r=-1;r<1;r+=.092){
          const offset=range(-.12,.14);
          line(points(12,t=>rule((t*2-1)*(.84+offset),r)),'#5c49354a',.18);
        }
        line([rule(-1,-1),rule(-1,1),...points(15,t=>rule(2*t-1,1))],'#57492f4a',.26);
      });
    }
    for(let i=0;i<12;i++){
      const y=range(5,HEIGHT);
      const run=points(80,t=>[t*WIDTH,y+11*Math.sin(t*12+i)+8*Math.sin(t*21)]);
      line(run,'#ffefd5',.82);line(run,'#76573b50',.23);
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
    const count=45;
    for(let i=0;i<=count;i++){
      const bank=Math.min(i,count-i);
      const r=i/count-.5;
      line(points(185,t=>edge(t,r)),bank===0?ink:bank<5?'#343745cb':'#424957a0',(bank===0?1.25:.6)/magnification);
    }
  }
  function stream(way){
    const [x,y]=way.at(.5),d=way.lane?-1:1;
    const run=(t,r)=>[x+d*t,y+2*Math.sin(t*.14)+t*.12+r*(4+Math.sin(t*.11))*Math.min(1,(26-t)/19)+.16*Math.sin(t*.78+6*r)];
    for(let i=-8;i<=8;i++){
      line(points(182,t=>run(206*t-180,i/8)),Math.abs(i)===8?ink:'#3e4859cc',Math.abs(i)===8?.35:.16);
    }
  }
  function roads(paths){
    const routes=paths.flat().map(t=>t.path);
    routes.push([[center,0],[center,paths[0][0].start]],[[center,paths.at(-1)[0].end],[center,HEIGHT+2]]);
    for(const [w,col] of [[6.4,'#ffedd0'],[5.3,'#514737'],[4.35,'#ffe4c1'],[2.1,'#998673'],[1.5,'#ffeac9']]){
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
    // Use the same miniature sizes throughout the sheet. Clusters are
    // assembled from separate pieces, including every tree and fence.
    const grove=(x,y,d=1)=>place([0,x-3*d,y-4,12],[1,x+3*d,y-2,10],[0,x,y+2,11]);
    const farm=(x,y,d=1)=>place([7,x,y,12],[4,x+9*d,y+2,9],[9,x+3*d,y+5,11],[8,x-7*d,y+5,7]);
    const sheaves=(x,y)=>place([8,x-5,y-2,7],[8,x+4,y-3,8],[8,x,y+1,8]);
    // The approach to the first junction.
    grove(159,35);grove(224,40);grove(230,33);
    farm(165,65);place([1,151,64,11],[11,172,71,9],[1,233,77,13]);
    sheaves(221,62);place([9,221,68,14],[0,164,89,11],[0,228,94,12]);
    // Outlying fields on either side of the route plan.
    for(const side of [-1,1]){
      const edge=n=>center+side*n;
      hills(edge(112),38,66,57,side<0);
      grove(edge(86),26);farm(edge(76),48,side);grove(edge(111),66);
      for(let k=0;k<7;k++){
        const y=28+61*k+range(-15,16);
        grove(edge(range(138,170)),y,side);
        if(k%2===0)farm(edge(range(126,149)),y+22,side);
        else sheaves(edge(range(148,164)),y+21);
        grove(edge(range(90,111)),y+37,side);
      }
    }
    for(const [i,pair] of paths.entries()){
      for(const way of pair){
        const {start,end,type,lane}=way;
        const side=lane?1:-1,mid=(start+end)/2,x=way.at(.5)[0];
        const edge=n=>x+side*n;
        const road=(t,offset)=>way.at(t)[0]+side*offset;
        if(type==='ridge')hills(edge(16),mid,49,68,!lane);
        if(type==='ford'||type==='causeway')stream(way);
        if(type==='causeway')place([12,x,mid+9,19]);
        grove(road(.22,33),start+25,side);
        if(type==='village'){
          place([5,edge(33),mid-4,20],[4,edge(23),mid,11],[6,edge(43),mid+3,15],
            [4,edge(30),mid+10,12],[11,edge(20),mid+7,12],[9,edge(38),mid+12,12]);
        }else if(type==='orchard'){
          for(let row=0;row<3;row++)for(let col=0;col<3;col++)
            place([2,edge(23+col*7+row%2),mid+row*8-4,9]);
          place([9,edge(26),mid+16,12],[9,edge(37),mid+16,12]);
        }else if(type==='plain'){
          sheaves(edge(27),mid+4);farm(edge(39),mid-9,side);
        }else{
          place([type==='ridge'?0:3,edge(30),mid+14,15],[1,edge(22),mid+16,10]);
          grove(edge(37),mid-10,side);
        }
        if(i<2){
          place([1,road(.75,29),end-25,11],[0,road(.75,34),end-30,13]);
          if(lane)farm(road(.92,30),end-4,side);
          else grove(road(.94,29),end-6,side);
        }
        // Keep the centre of both lanes open for the marching figures.
        if(!lane&&i<2){
          if(type==='plain')sheaves(center,mid+3);
          else grove(center,mid+2);
          place([9,center+3,mid+10,12]);
        }
        if(i<2)grove(edge(66),end-17,side);
      }
    }
    // The two banks are placed once. The full map shows this same farm,
    // church, hay and trees with the same bridge between them.
    const bank=(i,x,y,size)=>place([i,...onSheet(x,y),size/magnification]);
    bank(7,68,202,42);bank(10,34,218,40);bank(8,99,211,30);
    bank(3,34,243,44);bank(3,353,341,54);bank(3,61,351,53);
    bank(4,314,387,39);bank(5,353,392,64);bank(11,374,401,47);bank(9,319,410,40);
    bank(1,94,377,36);bank(9,57,415,54);bank(0,42,452,37);bank(0,362,452,40);
    bank(8,336,481,29);bank(8,315,491,33);bank(1,62,493,42);bank(1,36,477,38);
    for(const [x,y] of [[48,155],[333,197]]){
      bank(0,x-8,y-7,36);bank(1,x+8,y-5,28);bank(0,x,y+6,32);
    }
    grove(115,433);grove(267,427);farm(108,484);grove(73,493);
    place([3,126,474,15],[3,265,478,16],[1,281,486,12]);
    river(riverY,97/magnification);
    roads(paths);
    decor.sort((a,b)=>a[2]-b[2]).forEach(piece=>terrain(...piece));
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
  return {landscape,shape,line,local,oval,plaque,terrain,soldier,text,bridge};
}
