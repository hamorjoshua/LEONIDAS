// The two trays are arranged in rows of four. Locations below are centres
// of bases, measured on the paper, so a single tree stays put across views.
import {WIDTH,HEIGHT,center,riverY,onSheet,magnification} from './march-map.js';

const fir=0,linden=1,apple=2,willow=3,house=4,church=5,mill=6,barn=7;
const sheaf=8,rail=9,gate=10,cypress=11,span=12;
const oak=16,poplar=17,spruce=18,maple=19,manor=20,clock=21,inn=22,tower=23;
const watermill=24,chapel=25,thatch=26,windmill=27,wall=28,fence=29,rick=30,cart=31;
export const aspect=[.55,.76,.73,.76,1,.82,.71,1,.77,1,1,.4,.57,1,1,1,
  .98,.41,.58,.86,1.06,.57,1.04,.83,1.08,.83,1.16,.77,1.63,1.56,.84,1.40];

export function scenery(paths,seed) {
  const pieces=[];
  const put=(tile,x,y,size)=>{
    const w=Math.min(1,aspect[tile])*size,h=Math.min(1,1/aspect[tile])*size;
    pieces.push({tile,x,y,size,w,h});
  };
  // Leave a corridor for escorts. Check the whole silhouette on an outside
  // bend so that the roof of a building cannot hide the road above its base.
  const shoulder=(way,tile,t,offset,size)=>{
    const y=way.at(t)[1],dir=Math.sign(offset);
    const roadAbove=way.at(t-size*.7/(way.end-way.start))[0];
    const x=way.at(t)[0]+offset;
    const limit=roadAbove+dir*(6+Math.min(1,aspect[tile])*size/2);
    put(tile,dir>0?Math.max(x,limit):Math.min(x,limit),y,size);
  };

  // The northern edge of the sheet, visible in the very first close view.
  put(spruce,154,38,19);put(oak,166,42,16);put(fir,148,47,14);
  put(spruce,173,34,13);put(linden,157,52,10);
  put(thatch,164,69,18);put(rail,168,74,13);put(cypress,152,73,16);
  put(fir,157,92,16);put(spruce,146,87,22);
  put(poplar,228,41,19);put(linden,220,46,12);put(oak,236,51,16);
  put(rick,224,63,12);put(sheaf,234,64,9);put(gate,225,70,14);
  put(linden,231,88,14);put(poplar,240,84,17);
  put(oak,221,85,14);

  for(const [i,pair] of paths.entries()){
    const [left,right]=pair;
    const mid=left.at(.5)[1],cx=(left.at(.5)[0]+right.at(.5)[0])/2;
    for(const way of pair){
      const {lane,type}=way;
      const sign=lane?1:-1;
      const edge=(tile,t,d,size)=>shoulder(way,tile,t,d*sign,size);
      const x=way.at(.5)[0];
      // Group a few specific landmarks around the part of the road they
      // describe. Each has a distinct silhouette even on the distant sheet.
      switch(type){
        case 'village':
          edge(i===1?manor:clock,.39,-27,i===1?19:23);
          edge(i===1?clock:inn,.50,-32,i===1?20:16);
          edge(house,.52,-19,12);
          edge(wall,.565,-25,16);
          edge(i===2?mill:church,.55,29,22);
          edge(poplar,.53,43,17);
          edge(thatch,.66,26,14);
          edge(cypress,.63,37,18);
          if(i!==2)edge(rail,.723,29,15);
          break;
        case 'ridge':
          edge(tower,.46,24,16);
          edge(wall,.54,23,15);
          edge(spruce,.59,41,18);
          edge(fir,.645,31,14);
          edge(spruce,.70,25,15);
          edge(fir,.61,-24,13);
          edge(spruce,.76,41,19);
          break;
        case 'orchard': {
          // Individually mounted fruit trees in staggered planting rows.
          const origin=Math.max(cx+3,x-39);
          for(let row=0;row<3;row++){
            const y=mid-11+row*10;
            const limit=Math.min(...[y+3,y-2].map(h=>way.at((h-way.start)/(way.end-way.start))[0]))-9;
            const x0=Math.min(origin-row*1.8,limit-18);
            for(let col=0;col<3;col++)put(apple,x0+9*col,y+col*1.3,10.7);
          }
          const gateX=Math.min(origin+8,way.at(.66)[0]-22);
          put(fence,gateX-7,mid+18,14);put(fence,gateX+7,mid+17,13);
          edge(barn,.44,30,17);edge(rick,.51,23,10);
          edge(cart,.60,32,13);edge(linden,.65,48,14);
          break;
        }
        case 'plain':
          edge(windmill,.48,24,20);edge(house,.54,40,13);
          edge(fence,.55,26,16);
          edge(rick,.43,-28,12);edge(sheaf,.47,-22,9);
          edge(rick,.52,-26,11);edge(cart,.62,-25,14);
          edge(sheaf,.65,30,9);edge(sheaf,.67,22,9);
          break;
        case 'ford':
          edge(watermill,.45,24,17);
          edge(poplar,.41,38,19);
          edge(willow,.65,26,17);
          edge(willow,.343,-26,15);
          edge(linden,.655,-28,13);
          edge(gate,.707,-24,14);
          break;
        case 'causeway':
          put(span,x,mid+12,25);
          edge(willow,.43,27,17);edge(oak,.42,42,14);
          edge(willow,.68,-24,14);edge(willow,.75,-33,16);
          edge(wall,.695,24,17);edge(wall,.345,-26,15);
          break;
      }
      // A separate piece of scenery signals the approach to a junction.
      if(i){
        edge(type==='village'?cypress:oak,.17,38,16);
        edge(type==='ridge'?fir:linden,.215,27,12);
      }
      if(i<2){
        if(type!=='ridge')edge(poplar,.79,35,18);
        edge(lane?linden:fir,.85,27,12);
      }
    }
    if(right.type!=='orchard'){
      const neck=(left.at(.32)[0]+right.at(.32)[0])*.5;
      if(left.type==='ridge')put(oak,neck-5,mid-13,14);
      if(right.type==='ridge'){
        put(linden,cx+7,mid+4,12);put(rail,cx+2,mid+12,16);
      }
    }
    if(i<2){
      const exit=left.at(1)[0];
      put(i?chapel:house,exit+36,left.end-1,15);
      put(maple,exit-32,left.end+1,14);
    }
  }

  // The same mill and poplars seen from the road stand on the near bank.
  const bank=(tile,x,y,size)=>put(tile,...onSheet(x,y),size/magnification);
  bank(watermill,64,211,62);bank(poplar,26,201,66);bank(sheaf,106,210,31);
  bank(willow,32,245,49);bank(willow,352,342,58);bank(willow,51,354,55);
  bank(inn,310,393,38);bank(church,353,382,62);bank(cypress,374,405,46);
  bank(wall,323,422,48);bank(linden,95,377,40);bank(gate,57,411,52);
  bank(spruce,35,451,47);bank(poplar,361,461,50);
  bank(sheaf,341,482,32);bank(rick,311,492,39);
  bank(linden,79,489,44);bank(oak,33,485,40);
  bank(oak,40,140,40);
  bank(spruce,340,179,56);bank(fir,313,190,43);bank(linden,365,198,42);
  bank(fence,335,220,53);

  // Small outlying hamlets and woods frame the sheet. No symbols in the
  // engraved compass, on the water or in the panels used for road names.
  const free=(x,y,w,h)=>!pieces.some(p=>
    Math.abs(p.x-x)<.47*(p.w+w)&&p.y-p.h*.81<y&&p.y>y-h*.81);
  let state=seed;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  for(const side of [-1,1]){
    const across=x=>center+side*x;
    for(const [j,[offset,y]] of [[96,53],[135,203],[99,311],[128,411],[89,488]].entries()){
      const x=across(offset);
      const landmark=(side>0?[manor,windmill,barn,tower,house]:[chapel,barn,chapel,manor,inn])[j];
      if(free(x,y,22,20)){
        put(landmark,x,y,20);
        put(j%2?barn:thatch,x-16*side,y+5,14);
        put(fence,x+2*side,y+7,17);
      }
    }
    for(let group=0;group<19;group++){
      const x0=across(72+88*rand()),y0=26+480*rand();
      const pines=rand()<.45;
      for(let j=0;j<6;j++){
        const x=x0+rand()*36-18,y=y0+rand()*25-12;
        const tile=(pines?[fir,spruce,spruce]:[linden,oak,poplar,maple])[Math.floor(rand()*(pines?3:4))];
        const size=10+rand()*7;
        if(x<22||x>WIDTH-22||y<25||y>HEIGHT-8||Math.abs(y-riverY)<23)continue;
        if(Math.abs(x-center)<84)continue;
        if(x<105&&y<97||x>268&&y>455)continue;
        if(paths.some(([way])=>Math.abs(y-way.at(.5)[1])<30))continue;
        if(free(x,y,size*aspect[tile],size))put(tile,x,y,size);
      }
    }
  }
  return pieces.sort((a,b)=>a.y-b.y);
}
