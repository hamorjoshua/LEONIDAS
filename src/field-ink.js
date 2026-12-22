// Fine marks are printed once at paper resolution. Only paint tracks that
// have a destination, and use the same survey as the tray of miniatures.
import {WIDTH,HEIGHT,FORK,lastJunction,center,approachAt} from './march-map.js';

export function printDistricts(c,paths,land,{range,shape,line,oval,points}){
  const {hills,plots,tracks,groves}=land;
  const pen='#664c31',pale='#fcf0d5';
  const interpolate=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];
  const surround=p=>p.concat([p[0]]);
  function stroke(p,noise=.17){
    const out=[];
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/1.4);
      for(let j=0;j<n;j++){
        const [x,y]=interpolate(a,b,j/n);
        out.push(j?[x+range(-noise,noise),y+range(-noise,noise)]:a);
      }
    }
    return out.concat([p.at(-1)]);
  }
  // Curved strips of arable ground follow the road verge. Alternate the
  // direction of cultivation from parcel to parcel. Leave some in pasture.
  function parcel(quad,kind){
    const [a,b,d,e]=quad;
    const arable=['crop','furrow','orchard'].includes(kind);
    const yard=kind==='yard'||kind==='village';
    const boundary=stroke(surround(quad),yard ? .14 : .32);
    const colour={crop:'#b68c4d26',furrow:'#e3c995dc',orchard:'#e9d7ac',yard:'#f3e3c4e8',
      village:'#ebd2a8',stubble:'#efd9aa',pasture:'#f5eaca42',meadow:'#b9a27d13'};
    shape(boundary,colour[kind],yard?'#77502ed0':'#69523380',yard ? .34 : .31);
    if(arable){
      const n=kind==='orchard'?12:Math.max(4,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/1.65));
      for(let i=1;i<n;i++){
        const t=i/n,start=interpolate(a,b,t),end=interpolate(e,d,t);
        const arc=Math.sin(t*Math.PI)*range(.36,.90);
        const body=points(12,z=>{
          const u=.055+.89*z,[x,y]=interpolate(start,end,u);
          return [x+arc*Math.sin(3.14*z)+range(-.08,.08),y+range(-.09,.09)];
        });
        line(body,i%4?'#66472771':'#573e2a93',i%4 ? .18 : .26);
        if(i%3===0)line(body.map(([x,y])=>[x+.36,y+.05]),pale,.21);
      }
    }
    if(yard){
      const middle=interpolate(a,d,.5);
      line(surround(quad.map(p=>interpolate(p,middle,.11))),'#82583592',.31);
    }
    for(let i=0;i<(arable?12:32);i++){
      const t=range(.04,.96),u=range(.04,.96);
      const [x,y]=interpolate(interpolate(a,b,t),interpolate(e,d,t),u);
      line([[x,y],[x+range(.3,1.3),y+range(-.32,.32)]],pen+'69',.17);
      if(!arable&&!yard&&i%3===0)line([[x+.41,y-.8],[x+.55,y],[x+1,y-.54]],pen+'97',.17);
    }
  }

  function verge(y,side){
    if(y<FORK)return approachAt(y/FORK)[0];
    if(y>=lastJunction)return center;
    const pair=paths.find(pair=>pair[0].end>=y);
    return pair.find(w=>w.side===side).xAt(y);
  }
  for(const side of [-1,1]){
    const edge=side===1?WIDTH-16:16;
    let y=7;
    const cross=y=>{
      const outer=range(27,64);
      return [[verge(y,side)+side*5,y],[edge-side*(outer+range(23,36)),y+range(-8,8)],
        [edge-side*outer,y+range(-12,12)],[edge,y+range(-16,16)]];
    };
    let last=cross(y);
    while(y<HEIGHT-12){
      const next=Math.min(HEIGHT-7,y+range(22,53));
      const row=cross(next);
      // Subdivide the broadest strip. The inner boundary follows the
      // bends rather than drawing a straight field across the carriageway.
      const n=Math.max(4,Math.ceil((next-y)/3));
      const vergeLine=points(n,t=>{
        const v=y+(next-y)*t;
        return [verge(v,side)+side*5,v];
      });
      const field=[...vergeLine,row[1],last[1]];
      shape(field,'#ebce9826','#69523375',.33);
      for(let j=1;j<=2;j++){
        const q=[last[j],last[j+1],row[j+1],row[j]];
        if(range(0,1)<.5)q.push(q.shift());
        parcel(q,range(0,1)<(j===2 ? .19 : .6)?'crop':'pasture');
      }
      if(range(0,1)<.51){
        const t=range(.28,.7);
        line(stroke([interpolate(last[0],last[1],t),interpolate(row[0],row[1],t)]),'#76553272',.35);
      }
      last=row;
      y=next;
    }
  }

  // Ridges and strips in the land between two roads. Strip ends meet
  // the same grass verge even where one of the approaches turns sharply.
  for(const pair of paths){
    const [west,east]=pair[0].side<0?pair:[pair[1],pair[0]];
    const {start,merge}=west,rise=merge-start;
    const inner=(u,v)=>{
      const y=start+v*rise;
      const left=west.xAt(y),right=east.xAt(y);
      const edge=Math.min(5,(right-left)*.32);
      return [left+edge+u*(right-left-edge*2),y];
    };
    const seam=range(.29,.61),breakAt=range(.36,.64);
    const cross=(u,v)=>inner(u,v+Math.sin(Math.PI*v)*(.17*(u-.5)+.018*Math.sin(u*7)));
    const beds=[[0,breakAt,.11,seam],[breakAt,1,.11,seam],[0,1,seam,.86]];
    for(const [i,[lo,hi,a,b]] of beds.entries()){
      const row=(t,v)=>cross(lo+(hi-lo)*t,v);
      const parcel=[...points(26,t=>row(0,a+(b-a)*t)),...points(28,t=>row(t,b)),
        ...points(26,t=>row(1,b+(a-b)*t)),...points(28,t=>row(1-t,a))];
      shape(parcel,i===0?'#a1783c21':'#d0ae721a','#69442a68',.24);
      if(i===1||i===2&&west.type==='ridge'){
        const n=12+i*4;
        for(let j=1;j<n;j++){
          const v=a+(b-a)*j/n;
          const curve=points(24,t=>{
            const [x,y]=row(.025+t*.95,v);
            return [x,y+range(-.095,.095)];
          });
          line(curve,'#6f512e77',j%4===0 ? .26 : .165);
          line(curve.map(([x,y])=>[x,y+.27]),'#fff9e399',.22);
        }
      }else for(let j=0;j<86;j++){
        const [x,y]=row(range(.05,.95),range(a,b));
        line([[x-.5,y-.65],[x,y],[x+.6,y-.45],[x+1.6,y-.53]],'#644b3397',.19);
      }
    }
  }

  // Hachures wrap a surveyed spur. A stone tower occupies the crown
  // and the steepest face follows the road around its foot.
  for(const {x,y,side,way} of hills){
    const slope=(way.xAt(y+16)-way.xAt(y-16))/32;
    const angle=Math.atan(slope)*.65;
    function contour(t,r){
      const a=t*Math.PI*2;
      const k=1+.16*Math.sin(3*a+.45)+.06*Math.cos(5*a)+.02*Math.sin(11*a);
      const u=side*r*k*(19*Math.cos(a)+7),v=r*k*38*Math.sin(a);
      return [x+u*Math.cos(angle)+v*Math.sin(angle),y+v*Math.cos(angle)-u*Math.sin(angle)];
    }
    // Clip at the road's verge rather than pinching hachures into a line.
    c.save();
    c.beginPath();
    for(let j=-52;j<=52;j++)c.lineTo(way.xAt(y+j)+side*4,y+j);
    c.lineTo(x+side*68,y+52);c.lineTo(x+side*68,y-52);c.closePath();c.clip();
    shape(points(128,t=>contour(t,1.1)),'#e6c895be');
    for(let j=0;j<20;j++){
      const r=.17+.045*j;
      line(points(112,t=>contour(t,r)),j%4===0?'#543d2fb4':'#55332176',j%4===0 ? .32 : .18);
    }
    for(let i=0;i<141;i++){
      const t=i/141,a=range(.47,.78),b=range(.91,1.15);
      line(points(6,k=>contour(t+k*.002,a+(b-a)*k)),'#49341f85',range(.13,.29));
    }
    c.restore();
  }
  // Flecks and a scalloped wood edge sit under the tree bases.
  for(const {x,y,rx,ry} of groves){
    const phase=range(0,6);
    const canopy=t=>{
      const a=t*Math.PI*2,r=.98+.11*Math.cos(5*a+phase)+.06*Math.sin(9*a);
      return [x+rx*r*Math.cos(a),y+ry*r*Math.sin(a)];
    };
    const edge=points(88,canopy);
    shape(edge,'#87704428','#6e532882',.38);
    for(let i=0;i<85;i++){
      const p=canopy(range(0,1));
      const [u,v]=interpolate([x,y],p,Math.sqrt(range(.03,1)));
      oval(u,v,range(.15,.46),.18,'#49342178',range(-.85,.6));
    }
  }
  for(const {kind,points} of plots)parcel(points,kind);
  for(const track of tracks){
    const path=points(24,t=>{
      const [a,b,d]=track.slice(1).map((v,i)=>interpolate(track[i],v,t));
      const [x,y]=interpolate(interpolate(a,b,t),interpolate(b,d,t),t);
      return [x,y+Math.sin(t*Math.PI*2)*.7+range(-.08,.08)];
    });
    line(path,'#765335a1',1.72);
    line(path,'#fff0cedb',1.14);
    c.save();
    c.setLineDash([1.1,1.4]);
    line(path,'#67422295',.23);
    c.restore();
  }
}
