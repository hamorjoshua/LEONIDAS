// The two trays are arranged in rows of four. Locations below are centres
// of bases, measured on the paper, so a single tree stays put across views.
import {WIDTH,HEIGHT,center,riverY,onSheet,magnification,approachAt,FORK} from './march-map.js';

const fir=0,linden=1,apple=2,willow=3,house=4,church=5,barn=7;
const sheaf=8,rail=9,gate=10,cypress=11,span=12;
const oak=16,poplar=17,spruce=18,maple=19,manor=20,clock=21,inn=22,tower=23;
const watermill=24,chapel=25,thatch=26,windmill=27,wall=28,fence=29,rick=30,cart=31;
export const aspect=[.55,.76,.73,.76,1,.82,.71,1,.77,1,1,.4,.57,1,1,1,
  .98,.41,.58,.86,1.06,.57,1.04,.83,1.08,.83,1.16,.77,1.63,1.56,.84,1.40];

// A stream is surveyed once. The printer, the millwright and the model
// bridge all use these same bank coordinates, including in a mirrored valley.
export function stream(way){
  const main=!way,marsh=way?.type==='causeway';
  const [cx,cy]=main?[center,riverY]:way.site;
  const side=main?1:way.side;
  const start=main?0:side<0?0:cx-25,end=main?WIDTH:side<0?cx+25:WIDTH;
  const bank=(x,r)=>{
    const u=(x-cx)*side;
    const reach=Math.max(0,Math.min(1,-u/25));
    const turn=main?0:reach*reach*(3-2*reach);
    const depth=main?12.2:marsh?8.2:4;
    const bend=main?2.3*Math.sin(.053*u)+1.8*Math.sin(.107*u):
      (4.2*Math.sin(.084*u)+2*Math.sin(.151*u)+Math.sin(.039*u)*5)*(1-turn)+turn*(marsh?-2:-5)+turn*(1.75*Math.sin(u*.32)+1.25*Math.sin(u*.19));
    const taper=main?1:Math.sqrt(Math.max(0,1-Math.max(0,(reach-.47)/.53)**2));
    const ripple=.59*Math.sin(.26*u+.8*r)+.26*Math.cos(.53*u+1.5*r)+.16*Math.sin(.81*u-2*r);
    const pool=turn*((marsh?2.8:4.4)+1.5*Math.sin(.45*u));
    return cy+bend+taper*(r*(depth+pool+1.1*Math.sin(u*.12))+ripple);
  };
  return {start,end,main,marsh,cx,cy,side,bank};
}

export function survey(paths,seed){
  const pieces=[],plots=[],tracks=[],hills=[],groves=[];
  const water=[stream(),...paths.flat().filter(w=>['ford','causeway'].includes(w.type)).map(stream)];
  let state=seed;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const sizeOf=(tile,x,y,size)=>({tile,x,y,size,w:Math.min(1,aspect[tile])*size,h:Math.min(1,1/aspect[tile])*size});
  const lanes=paths.flat();
  function dry(x,y,margin=0){
    return !water.some(r=>x>=r.start&&x<=r.end&&y>=r.bank(x,-1)-margin&&y<=r.bank(x,1)+margin);
  }
  function fits({x,y,w,h,tile}){
    if(x-w/2<15||x+w/2>WIDTH-15||y>HEIGHT-7||y-h<6)return false;
    if(x<101&&y<91)return false;
    if(!dry(x,y,.35)||!dry(x-w*.32,y,.15)||!dry(x+w*.32,y,.15))return false;
    if(tile!==apple&&pieces.some(p=>Math.abs(p.y-y)<(p.h+h)*.18&&Math.abs(p.x-x)<(p.w+w)*.42))return false;
    for(const way of lanes){
      if(y<way.start||y-h>way.end)continue;
      for(const v of [y,y-h*.22,y-h*.46,y-h*.74]){
        if(v>=way.start&&v<=way.end&&Math.abs(x-way.xAt(v))<4+w*.50)return false;
      }
    }
    return true;
  }
  function put(tile,x,y,size){
    const piece=sizeOf(tile,x,y,size);
    if(!fits(piece))return null;
    pieces.push(piece);
    return [x,y];
  }
  // Tracks are fine, uncoloured double ruts. Each one runs from a real
  // junction on the post road to a courtyard, a gate or a look-out.
  function track(from,to,bend=0){
    if(!to)return;
    const [x,y]=from,[u,v]=to;
    tracks.push([from,[x*.63+u*.37,y*.63+v*.37+bend],[x*.27+u*.73,y*.27+v*.73+bend*.6],to]);
  }
  // Carry local lanes through the settlement and out to the next farm.
  // They are printed only as cart ruts, distinct from either march road.
  function outlane(from,side,rise){
    if(!from)return;
    const [x,y]=from;
    const turn=[x+side*26,y+rise*.36],edge=[side>0?WIDTH-12:12,y+rise];
    track(from,turn,side*2);
    track(turn,edge,rise*.58);
  }
  function yard(kind,x,y,w,h,slant=0){
    const corners=[[-w,-h*.65],[w*.72,-h],[w,h*.74],[-w*.87,h]];
    plots.push({kind,points:corners.map(([u,v])=>[x+u,y+v+u*slant])});
  }
  function wood(x,y,rx,ry,conifer,count){
    const trees=conifer?[fir,spruce,fir]:[linden,oak,poplar,maple];
    const old=pieces.length;
    for(let j=0;j<count*3&&pieces.length<old+count;j++){
      const r=Math.sqrt(random()),a=random()*Math.PI*2;
      put(trees[Math.floor(random()*trees.length)],x+rx*r*Math.cos(a),y+ry*r*Math.sin(a),10+random()*7);
    }
    if(pieces.length-old>1)groves.push({x,y,rx:rx+4,ry:ry+3});
  }
  function homestead(from,x,y,building,side){
    const houseAt=put(building,x,y,17);
    if(!houseAt)return;
    yard('yard',x+side*4,y+2,16,10,.12*side);
    track(from,houseAt,3.5*side);
    put(building===barn?rick:thatch,x+side*14,y+2,12);
    put(rail,x-side*3,y+9,13);
    put(poplar,x-side*10,y-5,15);
  }

  // The first farmstead straddles the road out of the northern woods.
  wood(156,38,17,12,true,6);
  wood(232,35,17,13,false,6);
  const entry=y=>approachAt(y/FORK);
  yard('yard',163,67,18,12,-.16);
  track(entry(56),put(thatch,163,66,18),-1.8);
  put(cypress,151,69,16);put(rail,167,74,14);
  put(fir,152,84,16);put(linden,166,86,12);
  yard('furrow',238,61,29,15,-.15);
  track(entry(73),put(cart,224,69,14),2);
  put(rick,222,58,12);put(sheaf,234,58,9);put(gate,239,71,15);
  put(oak,223,83,15);put(poplar,235,81,17);
  homestead(entry(19),113,30,chapel,1);
  homestead(entry(53),293,57,manor,1);
  wood(340,46,29,18,true,9);

  function district(way,i){
    const {type,side,site:[cx,cy],xAt}=way;
    const verge=(dy)=>[xAt(cy+dy),cy+dy];
    // Walk out from a bend just far enough to clear the entire silhouette.
    function place(tile,d,dy,size,room=16){
      const dir=Math.sign(d)*side,y=cy+dy;
      for(let n=0;n<=room;n+=2){
        const x=xAt(y)+dir*(Math.abs(d)+n);
        const at=put(tile,x,y,size);
        if(at)return at;
      }
    }
    switch(type){
      case 'pass': {
        for (const dir of [-1,1]) {
          const x=cx+dir*31,y=cy+dir*7;
          hills.push({x,y,side:dir,way});
          wood(x,y+5,15,21,true,9);
        }
        place(tower,18,-6,16);
        break;
      }
      case 'forest': {
        for(const dir of [-1,1]) {
          wood(cx+dir*29,cy,20,19,true,15);
          wood(cx+dir*45,cy+14,18,12,false,6);
        }
        break;
      }
      case 'village': {
        // A common with an inn on the coach road, a churchyard and a
        // narrower lane to the houses on the other side of the green.
        const square=place(i===1?manor:inn,20,2,17);
        const steeple=place(i===0?clock:church,35,-5,21);
        if(square){
          const [x,y]=square;
          yard('village',x+side*7,y+1,20,14,-side*.12);
          track(verge(9),square,2);
          if(steeple)track(square,steeple,-1);
          outlane(steeple??square,side,-15);
          put(wall,x+side*4,y+8,15);
          put(poplar,x+side*27,y,17);
          put(house,x+side*16,y+9,13);
        }
        const cottage=place(thatch,-23,6,14,10);
        if(cottage){
          yard('yard',cottage[0],cottage[1],11,7,.13);
          track(verge(8),cottage,1);
        }
        place(house,-24,-6,12,6);place(cypress,19,-11,17);
        place(linden,24,17,12);place(rail,36,16,14);
        break;
      }
      case 'ridge': {
        const watch=place(tower,24,1,17);
        if(watch){
          const [x,y]=watch;
          hills.push({x,y,side,way});
          track(verge(-12),watch,-1.7);
          put(wall,x-side*2,y+8,15);
          wood(x+side*16,y+11,12,14,true,5);
          wood(x+side*21,y-15,13,12,true,4);
        }
        place(fir,-25,-8,15,5);place(spruce,-21,6,13,4);
        break;
      }
      case 'orchard': {
        // One surveyed enclosure. The gate, the three planting rows and
        // the angle of the plough lines all share these two basis vectors.
        const u=[side*9.5,-1.35],v=[side*1.4,10];
        const grid=(a,b)=>[cx+side*20+u[0]*a+v[0]*b,cy-11+u[1]*a+v[1]*b];
        for(let j=0;j<3;j++)for(let k=0;k<3;k++){
          const [x,y]=grid(k,j);
          pieces.push(sizeOf(apple,x,y,10.6));
        }
        plots.push({kind:'orchard',points:[grid(-.65,-.63),grid(2.75,-.63),grid(2.75,2.82),grid(-.65,2.82)]});
        const entry=grid(-.58,3.28);
        track(verge(14),entry,1);
        outlane(entry,side,17);
        put(gate,...grid(.15,2.84),14);put(fence,...grid(1.87,2.84),16);
        const stable=place(barn,-24,2,16,7);
        if(stable){
          yard('yard',stable[0],stable[1],12,9,-.1);
          track(verge(9),stable,2);
        }
        place(cart,-18,11,12,7);
        place(linden,51,4,17);
        break;
      }
      case 'plain': {
        const sail=place(windmill,28,-6,21);
        if(sail){
          const [x,y]=sail;
          yard('furrow',x+side*7,y+9,25,16,.18*side);
          track(verge(7),sail,-2);
          outlane(sail,side,-14);
          put(house,x+side*14,y+5,13);
          put(fence,x+side*7,y+12,17);
          put(sheaf,x-side*5,y+16,10);
        }
        const wagon=place(cart,-21,9,13,6);
        if(wagon){
          yard('stubble',wagon[0],wagon[1]-7,15,13,-.14*side);
          track(verge(8),wagon,1);
          place(rick,-23,-5,12,5);place(sheaf,-16,0,9,5);
        }
        break;
      }
      case 'ford':
      case 'causeway': {
        const r=water.find(w=>w.cy===cy);
        if(r.marsh)pieces.push(sizeOf(span,cx,cy+11,23));
        const x=cx+side*27;
        const y=Math.min(...[-5,0,5].map(u=>r.bank(x+u,-1)))-.6;
        if(r.marsh){
          put(willow,x,y,17);
          place(wall,19,17,15);
          place(wall,-20,-16,15,6);
        }else{
          const millAt=put(watermill,x,y,17);
          if(millAt){
            yard('yard',x+side*3,y-2,13,7,-side*.1);
            track(verge(-11),millAt,-3);
            put(poplar,x+side*12,y-3,16);
          }
        }
        for(const [d,b,tile] of [[19,1,willow],[-16,-1,willow],[-15,1,linden],[44,1,willow]]){
          const x=cx+side*d;
          put(tile,x,r.bank(x,b)+3.1*b,14);
        }
        break;
      }
    }
  }
  for(const [i,pair] of paths.entries()){
    for(const way of pair)district(way,i);
    const way=pair[0],y=(way.merge+way.end)/2;
    const x=way.xAt(y);
    if(i<2){
      // A single roadside settlement on the shared reach between decisions.
      const sign=x>center?-1:1;
      homestead([x,y],x+sign*41,y+(i?2:-4),i?chapel:house,sign);
      wood(x-sign*34,y,14,10,true,4);
      for(const dir of [-1,1]){
        const siteX=dir<0?60+random()*27:300+random()*30;
        const sy=y+random()*18-9;
        if(dir===sign)wood(siteX,sy,23,19,i===1,10);
        else homestead([x,y],siteX,sy,i?windmill:barn,dir);
      }
    }
    // Small plantations at field edges, clear of the river and compass.
    for(const w of pair){
      const dx=w.side<0?44:342;
      wood(dx,w.site[1]+30,21,11,w.type==='ridge',6);
      wood(dx+w.side*9,w.site[1]-33,12,11,true,4);
    }
  }

  // River quays, mill yard and the hamlet on the far bank.
  const bank=(tile,x,y,size)=>put(tile,...onSheet(x,y),size/magnification);
  const near=bank(watermill,64,211,62);
  track([center,433],near,-3);
  yard('yard',163,432,14,6,-.13);
  bank(poplar,26,201,66);bank(sheaf,106,210,31);
  bank(willow,32,249,49);bank(willow,352,352,58);bank(willow,51,363,55);
  const far=bank(inn,310,393,38);
  track([center,477],far,2);
  yard('village',228,481,14,12,.05);
  bank(church,353,382,62);bank(cypress,374,405,46);
  bank(wall,323,422,48);bank(linden,95,377,40);bank(gate,57,411,52);
  bank(spruce,35,451,47);bank(poplar,361,461,50);
  bank(sheaf,341,482,32);bank(rick,311,492,39);
  bank(linden,79,489,44);bank(oak,33,485,40);
  bank(spruce,340,179,56);bank(fir,313,190,43);bank(linden,365,198,42);
  bank(fence,335,220,53);
  homestead([center,492],107,482,manor,-1);
  wood(49,491,25,13,false,7);wood(318,487,28,12,false,8);
  return {pieces:pieces.sort((a,b)=>a.y-b.y),plots,tracks,hills,water,groves};
}
