// Painted terrain and counters share the same field-book coordinates.
import {WIDTH as width,HEIGHT as height,center,riverY} from './march-map.js';

export function brushes(c,ratio=1,initialSeed=638) {
  let seed=initialSeed;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*random();
  const pick=arr=>arr[Math.floor(random()*arr.length)];
  const tau=Math.PI*2;
  function shape(p,fill,edge,weight=1,close=true){
    c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(close)c.closePath();
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke()}
  }
  function line(p,color,w=1){shape(p,null,color,w,false)}
  function oval(x,y,a,b,color,angle=0){c.beginPath();c.ellipse(x,y,a,b,angle,0,tau);c.fillStyle=color;c.fill()}
  function box(x,y,w,h,r,fill,edge,weight=1){
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
    if(edge){c.lineWidth=weight;c.strokeStyle=edge;c.stroke()}
  }
  function local(x,y,a,fn){c.save();c.translate(x,y);c.rotate(a);fn();c.restore()}
  function curve(ps){
    const out=[];
    for(let j=0;j<ps.length-1;j++){
      const a=ps[j-1]||ps[j],b=ps[j],d=ps[j+1],e=ps[j+2]||d;
      for(let k=0;k<22;k++){
        const t=k/22;
        out.push(b.map((v,i)=>v+.5*t*((d[i]-a[i])+t*((2*a[i]-5*v+4*d[i]-e[i])+t*(3*v-a[i]-3*d[i]+e[i])))));
      }
    }
    out.push(ps[ps.length-1]);return out;
  }
  function track(ps){
    const path=curve(ps), lengths=[0];
    for(let i=1;i<path.length;i++) lengths.push(lengths[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    const length=lengths[lengths.length-1];
    function at(s){
      s=Math.max(0,Math.min(s,length));let i=1;
      while(lengths[i]<s && i<lengths.length-1)i++;
      const t=(s-lengths[i-1])/(lengths[i]-lengths[i-1]);
      const [x,y]=path[i-1],dx=path[i][0]-x,dy=path[i][1]-y;
      return [x+t*dx,y+t*dy,Math.atan2(dy,dx)];
    }
    return {path,length,at};
  }
  function text(str,x,y,size,font='DM',color='#332d28',weight=620,align='center',halo=0,ital=false){
    c.font=(ital?'italic ':'')+weight+' '+Math.max(11.3/ratio,size)+'px '+font+',Georgia,serif';
    c.textAlign=align;c.textBaseline='middle';
    if(halo){c.lineWidth=halo;c.strokeStyle='#f1e4c6';c.strokeText(str,x,y)}
    c.fillStyle=color;c.fillText(str,x,y);
  }
  function tree(x,y,k,form=false){
    local(x,y,0,()=>{
      c.scale(k,k);
      oval(1.8,1.5,3.4,1.8,'#3b3c2760',.36);
      if(form){
        line([[0,-1],[0,1.4]],'#554931',.8);
        shape([[-2.5,-.3],[-1.1,-2.1],[-1.9,-2.2],[-.7,-4],[-1.3,-4],[0,-7],[1.7,-4],[1.1,-4],[2.5,-2],[1.6,-2],[2.7,0],[.3,.4]],'#425442','#4a4a31',.33);
        shape([[-2.5,-.3],[-1,-2],[-1.8,-2.3],[-.7,-4],[-1.1,-4],[0,-6.7],[.2,-1]],pick(['#899359','#9e9d65','#70885f']));
      }else{
        const hue=pick(['#979e5f','#818e5e','#8e9155','#859665','#b0a966']);
        oval(.3,-.7,3.1,2.8,'#465136');
        oval(-.7,-1.3,2.6,2.4,hue);
        oval(.9,-1.5,1.35,1.4,hue);
        oval(-1.3,-2.3,1.3,.8,'#e7dd9699',-.49);
        oval(.6,-.2,.8,1,'#43512f70');
      }
    });
  }
  function grove(x,y,w,h,n,pine=false){
    const pts=[];
    for(let i=0;i<n;i++){
      const a=range(0,tau),d=Math.sqrt(random())*(.87+.15*Math.cos(5*a));
      const X=x+d*w*Math.cos(a),Y=y+d*h*Math.sin(a)+Math.sin(X/9)*3;
      oval(X,Y,range(2,6),range(2,6),'#68733c32');
      pts.push([X,Y,range(.44,1.09),pine||random()<.14]);
    }
    pts.sort((a,b)=>a[1]-b[1]).forEach(p=>tree(...p));
  }
  function hill(x,y,w,h,theta){
    local(x,y,theta,()=>{
      function pt(t,r){
        const amp=1+.13*Math.cos(3*t+r)+.07*Math.sin(6*t+r*2)+.033*Math.cos(10*t)+.016*Math.sin(t*19+r);
        return [Math.cos(t)*w*r*amp+Math.sin(t*3)*1.2,Math.sin(t)*h*r*amp];
      }
      for(let k=10;k>0;k--){
        const p=Array.from({length:161},(_,i)=>pt(i*tau/160,.1*k));
        shape(p,k===1?'#f2e2bd77':'#946e3210','#86673d6a',.55);
        for(let i=0;i<155;i++){
          const a=i*tau/155,r=k*.1,light=Math.sin(a+theta-.1)+Math.cos(a+theta);
          if(random()<.35-light*.28) continue;
          line([pt(a,r),pt(a+range(-.009,.009),r-range(.028,.105))],light>0?'#77523188':'#fff1beab',range(.25,.78))
        }
      }
    });
  }
  function cottage(x,y,size,angle,red=true){
    local(x,y,angle,()=>{
      c.scale(size,size);
      shape([[-4,0],[5,-2],[9,3],[6,5],[-2,5]],'#59483062');
      box(-4,-2,8,6,.1,'#ffefc7','#554331',.7);
      shape([[-4,0],[4,0],[4,3],[-4,3]],red?'#8c422a':'#66635b');
      shape([[-4,0],[4,0],[4,-3],[-4,-3]],red?'#cf7650':'#848783','#6c452e',.45);
      line([[-4,0],[4,0]],'#ffdda9',.5);
      line([[2,2.9],[2,4]],'#52351c',.9)
    })
  }
  function settlement(x,y,z){
    local(x,y,0,()=>{
      c.scale(z,z);
      const locs=[[-21,9,-.5],[-19,-6,-.9],[-13,18,-.2],[-11,5,-.45],[-12,-14,.23],[0,-13,-.07],[8,15,-.46],[18,13,-.19],[14,2,.73],[22,-3,.34],[3,23,.25],[6,-7,-.25],[-4,13,.12],[18,-13,.21],[27,7,-.25]];
      for(const [a,b,t] of locs){cottage(a,b,range(.65,1.12),t,random()>.17)}
      cottage(-2,1,1.5,-.65,false);
      box(-3,-6,5,7,0,'#e1cb99','#544638',.7);
      shape([[-4,-6],[3,-6],[-1,-14]],'#485562','#4d3923',.6);
      tree(12,21,.9);tree(18,21,.7);tree(-23,17,.85);tree(-7,-6,.64);tree(9,-16,.85)
    })
  }
  function road(t,major=false){
    const w=major?6.5:3.6;
    line(t.path,'#826540b3',w+1.4);line(t.path,'#fff0c8',w);
    line(t.path,major?'#e1be88':'#ceb281',w*.47);
  }
  function marker(x,y,color,foe=false,scale=1){
    local(x,y,0,()=>{
      c.scale(scale,scale);
      oval(4,2,7.5,2.5,'#38251c42',-.3);
      line([[0,2],[0,-23]],'#392c2a',1.5);
      oval(0,-23,1.5,1.5,'#e1b453');
      shape([[0,-22],[8,-23],[18,-20],[14,-16],[18,-12],[9,-14],[0,-12]],color,'#503128',.64);
      line([[0,-21],[7,-22],[17,-19]],'#f5d180',.96);
      if(foe)line([[5,-16],[10,-19],[11,-16]],'#fff2cf',1.3);
      else line([[4,-15],[7,-20],[10,-15]],'#ffe2a1',1.5);
    })
  }
  function token(x,y,w,h,colour,number,rot=0){
    local(x,y,rot,()=>{
      box(-w/2+1,-h/2+2,w,h,1.5,'#3021187d');
      box(-w/2,-h/2,w,h,1.5,colour,'#302a26',.8);
      line([[-w/2+1,-h/2+1.1],[w/2-1,-h/2+1.1]],'#fff2cbdf',1);
      if(number)text(String(number),0,.8,12.2,'DM','#fff9d7',760);
      else line([[-w/2+2,h/2-.9],[w/2-1,h/2-.9]],'#1a0c1947',1);
    })
  }
  function wagon(x,y,a,train){
    local(x,y,a+Math.PI*.5,()=>{
      oval(2,2,9,11,'#52382061');
      for(let k of [-1,1]){
        line([[k*3,7],[k*3,-12]],'#73502d',1.8);
        for(let j of [-4,5])box(k*6-1,j-2.35,2.5,5,.5,'#49341c');
      }
      box(-5.4,-8,10.8,16,2.5,'#d5a761','#584128',.88);
      box(-4.8,-7,8,14,2,'#fff4ca');
      if (train==='hospital'){
        line([[-4,0],[4,0]],'#9c3932',2);line([[0,-4],[0,4]],'#9c3932',2);
      } else if (train==='ordnance'){
        for(let y of [-4,0,4])oval(0,y,2,2,'#3a3641');
      } else {
        for(let y of [-4,4])line([[-5,y],[5,y]],'#7f5234',1.8);
      }
    });
  }
  function label(x,y,str,color,light=false){
    const f=Math.max(12.5,11.5/ratio);
    c.font='690 '+f+'px DM,system-ui';
    const w=c.measureText(str).width+15,h=f+9;
    x=Math.max(w/2+5,Math.min(width-w/2-5,x));
    box(x-w/2+1,y-h/2+1.8,w,h,3,'#37212e3a');
    box(x-w/2,y-h/2,w,h,3,light?'#fff2cd':color,light?'#8b7454':'#f2daa7',.8);
    text(str,x,y+.5,f,'DM',light?color:'#fff7de',690);
  }

  function fields(){
    const grad=c.createLinearGradient(0,0,width,height);
    grad.addColorStop(0,'#e5d9be');grad.addColorStop(.42,'#f5eac5');grad.addColorStop(1,'#d5c899');
    c.fillStyle=grad;c.fillRect(0,0,width,height);
    for(let i=0;i<420;i++)oval(range(0,390),range(0,436),range(4,44),range(3,22),pick(['#ffeeb01c','#8970380c','#f8f6ca20','#9cac7210']),range(-1,1));
    for(let [x,y,w,h,angle] of [[207,92,178,43,-.28],[309,319,186,171,.34],[28,387,131,105,-.28],[343,182,90,140,.29],[77,45,138,80,-.15]]){
      local(x,y,angle,()=>{
        for(let yy=-h/2;yy<h/2;){
          const dh=range(11,27);
          for(let xx=-w/2;xx<w/2;){
            const dw=range(16,46),shift=range(-3,4);
            shape([[xx,yy],[xx+dw,yy],[xx+dw+shift,yy+dh],[xx+shift,yy+dh]],pick(['#bdb67169','#e0b24f5e','#dbc38970','#b2a54d40','#a1af6243','#e5cca560']),'#917c4960',.42);
            for(let p=xx+1;p<xx+dw;p+=range(1.3,2.2))line([[p,yy],[p+shift,yy+dh]],'#8c733533',.52);
            if(random()<.36)for(let p=xx;p<xx+dw;p+=3.4)oval(p,yy+range(-1,1),1.8,.96,'#706b3799');
            xx+=dw+.5;
          }
          yy+=dh+1;
        }
      });
    }

  }
  function stream(ps,size){
    const t=track(ps);
    line(t.path,'#faf1d3',size+5);line(t.path,'#607d77',size+2);line(t.path,'#72a5a6',size);
    line(t.path,'#9dc6be',size*.77);
    for(let n=0;n<size*20;n++){
      const [x,y,a]=t.at(range(0,t.length));local(x,y,a,()=>{
        const depth=range(-.45,.45)*size;
        line([[0,depth],[range(2,11),depth+range(-.68,.68)]],pick(['#ffffdbad','#42787d70']),range(.38,.95));
      });
    }
  }

  function bridge(x,y,length,breadth,broken=false){
    local(x,y,0,()=>{
      const half=length/2, w=breadth/2;
      for (const sign of [-1,1]) {
        c.save();c.scale(1,sign);
        const cut=broken?length*.18:0;
        box(-w+2,cut,breadth+3,half-cut+2,0,'#45433666');
        box(-w,cut,breadth,half-cut,.4,'#ebc88f','#5b4635',1);
        for(let j=cut;j<half;j+=length/15)line([[-w,j],[w,j]],'#7e5e3a',.48);
        for(let a of [-w,w]){
          line([[a,cut],[a,half]],'#593d28',breadth*.13);
          const post=breadth*.25;
          for(let b of [cut+3,half*.7,half])box(a-post/2,b-post/2,post,post,.3,'#facf83','#5e4631',.66);
        }
        c.restore();
      }
      if(broken){
        for(let i=-2;i<=2;i++){
          const j=Math.abs(i);
          line([[i*6,-15],[i*7,3-j*7]],'#463328',2.8);
          line([[i*5,17],[i*7,6+j*5]],'#694731',2.9);
          oval(i*6,-16,j+4,j+3,'#504238bb');
        }
      }
    });
  }

  function district(t,large){
    const left=!t.lane,x=left?59:330,y=(t.start+t.end)/2;
    const scale=large?1:.6;
    switch(t.type){
      case 'ridge':
        hill(x,y,82*scale,40*scale,left?-.7:.6);
        hill(x+(left?30:-30),y+13*scale,62*scale,18*scale,left?-.94:.86);
        grove(x-9,y-20*scale,35*scale,14*scale,40*scale,true);
        break;
      case 'village':
        grove(x-18,y-14*scale,34,16*scale,43*scale);
        settlement(x+(left?16:-14),y+29*scale,scale*1.1);
        break;
      case 'orchard':
        for(let i=0;i<11;i++)for(let j=0;j<(large?10:5);j++)
          tree(x-30+i*7-j*2+random(),y-(large?43:18)+j*8+i*.97,.77);
        cottage(x-26,y+33*scale,.92,-.24);
        break;
      case 'causeway':
      case 'ford':{
        const [u,v]=t.at(.54),d=left?1:-1;
        stream([[u-154*d,v-17],[u-113*d,v+2],[u-65*d,v-7],[u-26*d,v+9],[u,v],[u+23*d,v-4],[u+40*d,v+3]],t.type==='ford'?6:17);
        if(t.type==='causeway')for(let i=-1;i<=1;i+=.08)oval(u-16*d,v+18*i,range(.3,1.8),1,'#657647aa');
        break;
      }
      default:
        for(let j=0;j<4;j++){
          for(let i=0;i<17;i++)line([[x+i*4-32,y+j*7],[x+i*4-31,y+j*7-3]],'#ab874596',.7);
        }
        grove(x+15,y-26*scale,25,8,20);
    }
  }

  function landscape(roads,weather) {
    const crossing=!roads.length;
    fields();
    hill(40,20,81,48,-.4);hill(350,92,76,42,.51);
    grove(337,16,76,38,166,true);grove(29,90,48,35,138,true);
    grove(325,131,38,22,86);grove(123,32,28,19,46);
    grove(213,90,21,17,41);grove(88,122,16,20,28,true);
    grove(73,428,75,20,115,true);grove(368,423,48,21,81,true);
    if(crossing){
      hill(71,340,85,34,-.3);
      grove(367,306,45,32,84);grove(16,202,37,22,85);
      settlement(304,358,1.2);
      road(track([[200,-14],[185,52],[206,108],[181,141],[193,182],[194,325],[179,367],[204,446]]),true);
      stream([[-10,245],[47,222],[88,232],[139,229],[200,234],[266,253],[308,250],[362,223],[410,210]],76);
      for(let i=0;i<4;i++){
        cottage(133+i*13,299+i*2,.87,.2);
        tree(218+i*8,309+i*2,.92,true);
      }
    }else{
      roads.forEach((pair,i)=>pair.forEach(t=>district(t,!i)));
      for(const x of [24,365])grove(x,282,36,15,42);
      stream([[-15,399],[29,385],[86,392],[135,383],[194,riverY],[240,396],[297,388],[343,391],[407,407]],17);
      road({path:Array.from({length:154},(_,k)=>[center+10*Math.sin((151-k)*.062),k])},true);
      road(track([[center,371],[center,406],[217,442]]),true);
      bridge(center,riverY,29,11);
      for(const [k,pair] of roads.entries()){
        for(const t of pair){
          road(t,k===0);
          if(t.type==='causeway')bridge(...t.at(.54),23,7);
          if(t.type==='ford'){
            const [x,y]=t.at(.54);
            line([[x-6,y],[x+6,y]],'#7bacad',2.8);
            for(let u=-1;u<=1;u++)oval(x+u*1.7,y+1.5*u,1.1,.86,'#785c36');
          }
        }
        for(const y of [pair[0].start,pair[0].end]){
          oval(center,y,3.6,3.6,'#573e2c');oval(center,y,2.2,2.2,'#fff3cc');
        }
      }
      for(let i=0;i<11;i++)tree(206+Math.sin(i*.4)*4,291+7*i,.66,true);
    }
    if(weather==='rain'){
      c.fillStyle='#46617d2d';c.fillRect(0,0,width,height);
      for(let i=0;i<360;i++){
        const x=random()*width,y=random()*height;
        line([[x,y],[x-2,y+5]],'#fbfbf657',.7);
      }
    }
    if(weather==='fog'){
      const fog=c.createLinearGradient(0,0,0,height);
      fog.addColorStop(0,'#fbfcf8ac');fog.addColorStop(.62,'#f2efea3b');fog.addColorStop(1,'#efebe680');
      c.fillStyle=fog;c.fillRect(0,0,width,height);
    }
    for(let k=0;k<17000;k++)oval(random()*width,random()*height,random()*.58+.2,.3,random()<.48?'#41261220':'#ffffed48',random()*3);
  }

  c.lineJoin='round';c.lineCap='round';
  return {shape,line,oval,box,local,curve,text,marker,token,wagon,label,landscape,bridge};
}
