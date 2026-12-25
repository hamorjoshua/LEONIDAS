import { brushes, ready } from '../field-art.js';
import { survey } from '../map-scenery.js';
import { WIDTH, HEIGHT, riverY, center, roadsFor, bridgeWindow, columnPoint } from '../march-map.js';
import { rear } from '../miniatures.js';
import { ground, postures, roads } from './campaign.js';
import { home } from '../../sim/withdrawal/model.js';

const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
const red = { line:9, horse:8, guns:12 };
const offset = (index,n,step) => (index-(n-1)/2)*step;
let sheet, loaded = false, current;
const canvas = document.querySelector('#map');
const pins = document.querySelector('#pins');

function atlas(map) {
  if (sheet?.seed === map.seed) return sheet;
  const paths = roadsFor(map), district = survey(paths,map.seed);
  const backdrop = document.createElement('canvas');
  const zoom = 5;
  backdrop.width = WIDTH*zoom;
  backdrop.height = HEIGHT*zoom;
  const c = backdrop.getContext('2d');
  c.scale(zoom,zoom);
  const b = brushes(c,map.seed);
  b.landscape(paths,'dry',{...district,pieces:[]});
  c.translate(bridgeWindow.x,bridgeWindow.y);
  c.scale(.25,.25);
  b.bridge();
  sheet = { seed:map.seed, paths, backdrop, pieces:district.pieces };
  return sheet;
}

function context(el,w,h) {
  const scale = clamp(devicePixelRatio, 1.5, 3);
  el.width = Math.round(w*scale);
  el.height = Math.round(h*scale);
  const ctx = el.getContext('2d');
  ctx.scale(el.width/w, el.height/h);
  return ctx;
}

// One continuous printed route. Terrain, the tactical crop, the overview
// and the arrow all use the same mile positions along its curves.
function routeInfo(game) {
  const { s, route, routes } = game;
  const { paths, backdrop, pieces } = atlas(s.map);
  const leg = Math.min(s.leg,2);
  const trail = paths.slice(0,leg).map((pair,i)=>pair[routes[i]]);
  const lane = s.leg === 3 ? routes[2] : route;
  const way = paths[leg][lane];
  const length = s.map.roads[leg][lane].length;
  const progress = s.leg === 3 ? 1 : s.offset / length;
  const point = s.leg === 3 ? [center,riverY+21] : way.at(progress);
  return { paths, backdrop, pieces, trail, way, length, progress, point };
}

function track(c, info, k) {
  const { trail, way, progress } = info;
  const b = brushes(c);
  for (const lane of trail) b.line(lane.path,'#954337',1.8/k);
  if (progress) b.line(Array.from({length: 85},(_,i)=>way.at(i*progress/84)),'#954337',1.8/k);
}

function sign(action, text, x, y, kind) {
  return `<button type="button" class="pin ${kind}" data-act="${action}" style="left:${x}px;top:${y}px">${text}</button>`;
}

function field() {
  if (!loaded || !current) return;
  if (current.charting) return chart();
  const { s, phase, p, line, forecast } = current;
  const contact = (p ?? forecast)?.f;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  // The road's tab hangs from the top edge. Draw the armies below it.
  const tab = document.querySelector('#routes .itinerary')?.offsetHeight ?? 0, room = h-tab;
  // Short screens need the full height to keep figures clear of the signs.
  const [van,guard,train] = room<200 ? [.17,.48,.79] : h<400 ? [.155,.395,.64] : [.155,.395,.58];
  const c = context(canvas,w,h);
  const info = routeInfo(current);
  const { backdrop, point, trail, way, length, progress } = info;
  const scale = Math.max(w/350, h/146, Math.min(w/145,h/100));
  const left = clamp(point[0]-w*.5/scale, 14, WIDTH-w/scale-14);
  const top = clamp(point[1]-(tab+room*train)/scale, 5, HEIGHT-h/scale-6);
  const xy = ([x,y])=>[(x-left)*scale,(y-top)*scale];
  const [cx,cy] = xy(point);
  const step = clamp(Math.min(room*.108,w*.108), 20, 66);
  const compact = h < 400;
  const textY = compact ? 13 : 18;
  const mid = (y,n) => {
    const [x] = xy(columnPoint(way,progress,(cy-y)/scale,trail.at(-1)));
    return clamp(x,Math.min(.46*w,n),Math.max(.54*w,w-n));
  };
  const enemies = contact?.front ?? [];
  const blue = line.slice(0,contact?.capacity ?? 0);
  const ey = tab+room*van, gy = tab+room*guard;
  const span = n => Math.min(step*1.45*n,w*.68);
  const anchor = (y,n) => mid(y,Math.max(84,span(n)/2+8));
  const formations = phase==='end' ? [] : [
    [anchor(ey,enemies.length),ey,Math.max(70,span(enemies.length)/2)],
    [anchor(gy,blue.length),gy,Math.max(64,span(blue.length)/2)],
    [cx,cy,step*1.45]
  ];
  c.save();
  c.scale(scale,scale);
  c.translate(-left,-top);
  c.drawImage(backdrop,0,0,WIDTH,HEIGHT);
  // Leave the table clear under the guard, guns and baggage train.
  const scenery = brushes(c);
  for(const piece of info.pieces){
    const [x,y]=xy([piece.x,piece.y]);
    const half=piece.w*scale/2, height=piece.h*scale;
    if(x+half<0 || x-half>w || y<0 || y-height>h) continue;
    if(formations.some(([u,v,r])=>Math.abs(u-x)<r+half && y>v-step && y-height<v+textY)) continue;
    scenery.terrain(piece.tile,piece.x,piece.y,piece.size);
  }
  track(c,info,scale*.65);
  if (phase === 'order') {
    const b = brushes(c);
    c.setLineDash([2.6,1.8]);
    b.line(Array.from({length: 80},(_,i)=>way.at(progress+(1-progress)*i/79)),'#943221',1.85);
  }
  c.restore();
  const b = brushes(c);
  if (phase === 'order') {
    // Keep the arrowhead visible on long advances.
    const route = [];
    const end = Math.min(1,progress+p.gain/length);
    for(let j=0;j<=90;j++){
      const pos=xy(way.at(progress+(end-progress)*j/90));
      if (pos[1]>h-14 || pos[0]<14 || pos[0]>w-14) break;
      route.push(pos);
    }
    if(route.length>2){
      b.line(route,'#6d3711',8);
      b.line(route,'#fbce55',5);
      b.line(route,'#fff5a2',1.3);
      const [x,y]=route.at(-1), [u,v]=route.at(-3);
      b.local(x,y,Math.atan2(y-v,x-u),()=>{
        b.shape([[4,0],[-15,-9],[-11,0],[-15,9]],'#ffd056','#6d3711',1.6);
        b.shape([[1,0],[-14,-8],[-11,0]],'#fff7be');
      });
    }
  }
  let html = '';
  // Figures stand in close order on their original painted bases.
  function ranks(units, y, hostile) {
    const spacing = span(units.length)/Math.max(1,units.length);
    const x0 = anchor(y,units.length);
    const size = Math.min(step,spacing*.75);
    units.forEach((unit,i)=>{
      const x = x0+offset(i,units.length,spacing);
      const tile = hostile ? red[unit.arm] : rear[s.map.arms[unit]];
      if(tile === 12) b.soldier(tile,x,y,size*1.2);
      else {
        const flanks = tile===8 || tile===3 ? 2 : 3;
        for(let j=0;j<flanks;j++) {
          const dx=offset(j,flanks,size*.43);
          b.soldier(tile,x+dx,y+(j===1?1:0),size*(j===1?1:.93));
        }
      }
    });
    return x0;
  }
  if(phase !== 'end') {
    const ex = ranks(enemies,ey,true);
    const gx = ranks(blue,gy,false);
    const label = contact.pressure ? (phase==='reform'?'Next':postures[contact.posture])+' · '+contact.pressure+' attack' :
      contact.posture==='regroup'?'Regrouping':'No contact';
    html += sign('enemy',label,ex,ey+textY,'red');
    html += sign('army',blue.length ? 'Rear guard · '+blue.length : 'Recovering',gx,gy+textY,'navy');
  }
  if(phase !== 'end' || home(s)){
    const size = Math.min(step*1.18,room*(compact?.24:.18)-textY*1.65);
    const escort = line.slice(blue.length,blue.length+4);
    for(const [i,id] of escort.entries()) {
      const side = i%2 ? 1 : -1;
      b.soldier(rear[s.map.arms[id]]+4,cx+side*size*(.59+Math.floor(i/2)*.37),cy-1,size*.74);
    }
    b.soldier(13,cx,cy,size);
  }
  if (phase === 'end') html+=sign('army',home(s)?'Safety':'Overrun',cx,cy+textY,'navy');
  pins.innerHTML = html;
}

// The whole march on one sheet. While choosing a road, both branches of
// the current fork stand out and their signs are left to the page as buttons.
function sheetOf(c, k, choosing) {
  const info = routeInfo(current), { paths, point, backdrop } = info;
  const { s, route, routes, taken } = current;
  const b = brushes(c);
  c.drawImage(backdrop,0,0,WIDTH,HEIGHT);
  if (choosing) {
    // Edge both roads before filling either, so their shared stretch joins.
    const faint = r => taken!==undefined && r.lane!==taken;
    const pair = paths[s.leg].toSorted((a,b)=>faint(b)-faint(a));
    for (const r of pair) b.line(r.path,faint(r)?'#7a5a34':'#5c2d0d',faint(r)?4:6.5);
    for (const r of pair) b.line(r.path,faint(r)?'#efd9b0':'#fbce55',faint(r)?2.2:4);
  }
  for (const piece of info.pieces) b.terrain(piece.tile,piece.x,piece.y,piece.size);
  track(c,info,1);
  for(const [i,pair] of paths.entries()) for(const r of pair){
    if (choosing && i === s.leg) continue;
    const chosen = (i === s.leg ? route : routes[i]) === r.lane;
    const [x,y] = r.label;
    const road = s.map.roads[i][r.lane];
    if (i === s.leg && chosen) {
      c.save();
      c.setLineDash([3,3]);
      b.line(r.path,'#183a60',1.8);
      c.restore();
    }
    b.plaque(x,y,roads[i]+' · '+ground[road.type]+' '+road.length,chosen?'#123863':'#64523b',11/Math.min(1,k));
  }
  b.oval(...point,6,6,'#123863');
  b.oval(...point,4,4,'#ffdf78');
  b.soldier(3,point[0],point[1]-3,32);
  b.plaque(center,HEIGHT-19,'Safety','#184a3c',12);
}

export function overview(el) {
  if (loaded && el) sheetOf(context(el,WIDTH,HEIGHT),1);
}

function chartFrame() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const k = Math.min(w/WIDTH,h/HEIGHT);
  return { w, h, k, x:(w-WIDTH*k)/2, y:(h-HEIGHT*k)/2 };
}

function chart() {
  const { w, h, k, x, y } = chartFrame();
  if (!w || !h) return;
  const { s, taken } = current;
  const c = context(canvas,w,h);
  c.translate(x,y);
  c.scale(k,k);
  sheetOf(c,k,true);
  pins.innerHTML = `<span class="chart-title">Choose road ${roads[s.leg]}</span>`+
    atlas(s.map).paths[s.leg].map(r=>{
      const type = ground[s.map.roads[s.leg][r.lane].type];
      return `<button type="button" class="pin ${taken===undefined || r.lane===taken?'navy':'plain'}" data-act="lane" data-id="${r.lane}"
        style="left:${clamp(x+r.label[0]*k,48,w-48)}px;top:${y+r.label[1]*k}px">${type}</button>`;
    }).join('');
}

// Let the player tap the drawn road itself, not only its sign.
export function roadAt(clientX, clientY) {
  const box = canvas.getBoundingClientRect(), { k, x, y } = chartFrame();
  const px = clientX-box.left-x, py = clientY-box.top-y;
  let best, near = 24;
  for (const r of atlas(current.s.map).paths[current.s.leg]) for (const [u,v] of r.path) {
    const d = Math.hypot(u*k-px,v*k-py);
    if (d < near) { near = d; best = r.lane; }
  }
  return best;
}

export function drawField(game) {
  current = game;
  field();
}
new ResizeObserver(field).observe(canvas);
ready.then(()=>{
  loaded=true;
  field();
  overview(document.querySelector('#whole-map'));
}).catch(()=> { pins.textContent='Map unavailable. Reload to restore the field.'; });
