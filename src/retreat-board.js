import {situation,roadCaption,signPosition,locator,WIDTH,HEIGHT,center,riverY,initialView,FORK,lastJunction} from './march-map.js';
import {active,won} from '../sim/campaign.js';
import {ico,crest,finishes} from './insignia.js';
import {miniature} from './miniatures.js';
import {arms,foes,roadNames,jobs,projects,weather,ordinal,nameOf,hasKit,
  showCount,ids,capitalize,endTitle,endReason,roadOrdinal} from './retreat-model.js';

export const button=(doThis,title,glyph,cls='')=>`<button class="${cls}" data-do="${doThis}">${glyph?ico(glyph):''}<span>${title}</span></button>`;
export const mast=`${finishes}<div class="wrap mast-inner">
  <button data-do="campaign" title="Campaigns" aria-label="Campaigns">${crest}</button>
  <h1>In Good Order</h1>
  <button data-do="guide" title="Field guide" aria-label="Field guide">${ico('book-open')}</button>
</div>`;
function hero(s) {
  return `<div class="hero"><div class="wrap">
    <div class="land">
    <h2>${endTitle(s)}</h2>
    <div class="mission">${s.safe.length} of 12 regiments saved</div></div>
    <button class="terrain" data-do="overview" aria-label="Campaign map and conditions">${ico(s.map.weather)}${weather[s.map.weather]}<span></span>${ico('map')} ${capitalize(s.map.train)} train</button></div></div>`;
}
function counters(s) {
  const cells=[
    ['delay','Turn',Math.min(s.turn+Number(!s.result),s.map.deadline),s.map.deadline,'overview',''],
    ['people','In order',active(s),null,'army',active(s)<7?'warn':''],
    ['flag','Scattered',s.scattered.length,null,'army',s.scattered.length?'warn':''],
    ['heart-crack','Lost',s.lost.length,null,'army',s.lost.length?'bad':''],
    ['pontoon','Safe',s.safe.length,7,'army',s.safe.length>=7?'good':''],
  ];
  return `<section class="metrics"><div class="wrap">${cells.map(([ic,label,n,max,page,style])=>
    `<button data-do="${page}" class="${style}">${ico(ic)}<span>${label}</span><b>${n}${max?`<small>/${max}</small>`:''}</b></button>`).join('')}</div></section>`;
}
function mapLens(p,journal){
  const {roads,ink,point,area}=locator(p,journal);
  const {x,y,width,height}=area;
  return `<span aria-hidden="true" class="lens-frame" style="left:${x*100/WIDTH}%;top:${y*100/HEIGHT}%;width:${width*100/WIDTH}%;height:${height*100/HEIGHT}%"></span>
    <button class="map-lens" data-do="zoom">
      <span class="zoom-in">${ico('zoomIn')} ${p.wave?'Bridge':'Column'}</span>
      <span class="zoom-out">
        <svg aria-hidden="true" class="locator" viewBox="0 0 ${WIDTH} ${HEIGHT}">
          <path d="M0 ${riverY}H${WIDTH}" stroke="#81949b" stroke-width="22"/>
          <g fill="none" stroke="#695842" stroke-width="8" stroke-linejoin="round">
            <path d="M${center} 0V${FORK} M${center} ${lastJunction}V${HEIGHT}"/>
            ${roads.map(points=>`<polyline points="${points}"/>`).join('')}
            <polyline points="${ink}" stroke="#a22b19" stroke-width="12"/>
          </g>
          <rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#b328161a" stroke="#ab2114" stroke-width="10"/>
          <circle cx="${point[0]}" cy="${point[1]}" r="18" fill="#092c5c" stroke="#fff2b4" stroke-width="6"/>
        </svg>
        <b>${ico('zoomOut')} Full map</b>
      </span>
    </button>`;
}
function atlas(p,v,journal) {
  const {s,f,fronts}=p;
  const roads=s.leg<3;
  const detail=roads?showCount(s.left+f.extra,'section')+' left':
    showCount(s.map.deadline-s.turn,'order')+' left';
  return `<section class="theatre" aria-label="Retreat map">
    <div class="atlas" style="--fork:${signPosition(s.leg)}%">
      <div class="sheet" role="img" aria-label="${v.summary}"></div>
      <p class="fallback">${v.summary}</p>
      ${mapLens(p,journal)}
      ${roads?`<button class="inspect-bridge" data-do="bridge">${ico('zoomIn')} Bridge</button>`:''}
      ${fronts.length===2?`<button class="change-road" data-road="${f.route}" data-do="zoom">${ico('route')} Change road</button>`:''}
      ${fronts.length===2?fronts.map(r=>`<button class="road-sign" data-terrain="${r.type}" data-do="route" data-n="${r.route}" aria-pressed="${f===r}" aria-label="${roadNames[r.type]} · ${r.route?'Detour, recover one straggler':'Direct, gain field guns'} · ${showCount(s.left+r.extra,'section')}"><b>${roadNames[r.type]}</b><span>${showCount(s.left+r.extra,'section')}</span></button>`).join(''):''}
    </div>
    <div class="map-foot">
      <button data-do="overview" class="map-name" aria-label="Campaign map and conditions. ${roadCaption(p)}. ${detail}. ${weather[s.map.weather]}, ${s.map.train} train">
        ${ico(s.map.weather)}<span class="road-detail"><b>${roadCaption(p)}</b><small>${detail}</small></span>
        ${fronts.length===2?`<span class="fork-detail"><b>Road ${roadOrdinal[s.leg]}</b><small>Itinerary</small></span>`:''}
      </button>
      ${button('pursuit','Pursuit','counter')}
      ${button('journal','Journal','book')}
      ${button('advice','Advice','quill','more-orders')}
      ${roads?button('orders','All orders','book-open','more-orders'):button('army','Army','people','more-orders')}
    </div>
  </section>`;
}
function routeChoice(p){
  if(p.fronts.length!==2)return '';
  return `<section class="route-choice" aria-label="Compare roads">
    <div class="section-title"><h3>Road ${roadOrdinal[p.s.leg]} · Choose a route</h3><button class="link" data-do="advice">${ico('quill')} Advice</button></div>
    <div class="alternatives">${p.fronts.map(r=>`<button data-do="route" data-n="${r.route}" class="outline">
      <b>${roadNames[r.type]} · ${p.s.left+r.extra}</b>
      <span>${r.route?'Recover a straggler':'Gain field guns'}</span>
      <small>${foes[r.kind]} ${r.power} · Guard ${r.defence}</small>
    </button>`).join('')}</div>
    <p>Tap a road to preview it. Your first order locks it in.</p>
  </section>`;
}
function inspection(p){
  const {s,a,wave}=p,atRiver=s.leg===3;
  const order=jobs[a.op]+(a.unit>=0?' · '+nameOf(s,a.unit):'')+(a.op==='equip'?' / '+nameOf(s,a.target):'');
  return routeChoice(p)+`<section class="inspection map-inspection">
    <h3>${atRiver?'At the river':roadCaption(p)}</h3>
    <p>${atRiver?'Your army has reached the bridge.':showCount(s.left,'section')+' to the '+(s.leg===2?'bridge.':'next fork.')}</p>
    <div class="section-title"><b>Planned order</b><span>Turn ${s.turn+1}</span></div>
    <p>${order} · ${wave?wave.split:p.advance}</p>
    <button class="outline" data-do="zoom">${ico('zoomIn')} Back to ${atRiver?'the bridge':'the column'}</button>
  </section>`+(atRiver?'':`<section class="inspection bridge-inspection">
    <h3>The river crossing</h3>
    <p>The bridge takes ${showCount(s.map.bridgeWidth,'regiment')} per wave. ${s.pontoon?'The ferry can carry one more.':s.posted.some(t=>t.job==='pontoon')?'Your pioneers are building the ferry.':'A pontoon adds one ferry place.'}</p>
    <div class="section-title"><b>${roadCaption(p)}</b><span>Turn ${s.turn+1}</span></div>
    <p>${order} · ${p.advance}</p>
    <button class="outline" data-do="column">${ico('road')} Back to Road ${roadOrdinal[s.leg]}</button>
  </section>`);
}
export const portrait=arm=>miniature(arm,'portrait');
export const mark=arm=>miniature(arm);
const unitCard=(p,id)=>{
  const {s,a,dispersed,losses,rescued}=p;
  const arm=s.map.roster[id];
  const selected=a.unit===id || (a.op==='equip'&&a.target===id);
  const state=rescued.includes(id)?'safe':losses.includes(id)?'lost':dispersed.includes(id)?'scatter':selected?'assigned':'';
  return `<button data-do="unit" data-n="${id}" aria-label="${nameOf(s,id)}, strength ${s.strength[id]}${hasKit(s,id)?', equipped':''}. View orders" class="regiment ${arm} ${state}">
    <div class="face">${portrait(arm)}
      <span class="serial">${ordinal(id+1)}</span>
      <span class="power">${s.strength[id]}</span>
      ${hasKit(s,id)?'<i class="tool">'+ico('equip')+'</i>':''}
      ${state?`<span class="role">${({safe:'Across',lost:'Lost',scatter:'Scatter',assigned:a.op==='equip'&&a.target===id?'Equipped':jobs[a.op]})[state]}</span>`:''}
    </div>
    <div class="rank"><b>${arms[arm]}</b></div>
  </button>`;
};
export function guard(p,v=situation(p)) {
  const {s,f,a}=p;
  // A delayed arrival joins the front. A committed reserve keeps its
  // own position beneath the column, even with all four slots occupied.
  const front=a.op==='last'?p.rescued:v.slots.filter(id=>id!==s.reserve);
  return `<div class="section-title"><h3>${p.wave?'At the crossing':'Rear guard'}</h3><button class="link" data-do="army">${ico('people')}Army roll</button></div>
    <div class="guard">${[0,1,2,3].map(k=>k<front.length?unitCard(p,front[k]):`<span class="empty">${k>=f.capacity?ico('lock-keyhole'):'<i>+</i>'}<small>${k>=f.capacity?'Narrow':'Vacant'}</small></span>`).join('')}</div>`;
}
function column(p,v) {
  const {s}=p;
  const {waiting:line,line:defending}=v;
  const posts=s.posted.map(q=>ordinal(q.id+1)+' · '+jobs[q.job]+' ('+(q.due-s.turn)+')');
  if(s.reserve>=0)posts.push((defending.includes(s.reserve)?'Reserve committed':'Reserve')+' · '+ordinal(s.reserve+1));
  if(p.wave?.automatic&&p.a.op!=='last')posts.push('Ferry · '+ordinal(p.wave.ferry+1));
  if(s.scattered.length)posts.push('Scattered · '+ids(s.scattered));
  return `<div class="linehead"><h4>Marching column <span>· ${line.length}</span></h4><small>${line.length?'Front first':''}</small></div>
    ${line.length?`<div class="column" style="--columns:${Math.max(8,line.length)}">${line.map(i=>{
      const arm=s.map.roster[i],risk=p.dispersed.includes(i)||p.losses.includes(i);
      return `<button data-do="unit" data-n="${i}" aria-label="${nameOf(s,i)}, strength ${s.strength[i]}" class="piece ${arm} ${risk?'risk':''} ${p.rescued.includes(i)?'leaving':''}">${mark(arm)}<span>${i+1}</span><b>${s.strength[i]}</b></button>`;
    }).join('')}</div>`:'<p class="muted">No regiments waiting in the column.</p>'}
    ${posts.length?`<button data-do="army" class="postings">${posts.map(x=>`<span>${x}</span>`).join('')}</button>`:''}`;
}
export function resources(s) {
  const build=s.posted.find(x=>x.job==='pontoon');
  return `<button data-do="overview" class="resources">
    <span class="${s.guns?'live':''}">${ico('volley')}${s.guns?'1 volley':'No guns'}</span>
    <span class="${s.pontoon||build?'live':''}">${ico('cross')}${s.pontoon?'Ferry ready':build?'Ferry in '+(build.due-s.turn):'No ferry'}</span>
    <span class="live">${ico('pontoon')}Bridge · ${s.map.bridgeWidth}</span>
    ${s.works?`<span class="live">${ico('works')}Cover · ${s.works}</span>`:''}
    ${ico('chevron-right')}</button>`;
}
const priority=['stand','march','reserve','delay','yield','volley','counter','sortie','raid','scout','rally','works','burn','equip','pontoon','cross','keep','light','last'];
function selection(p) {
  const {s,a,legal}=p;
  const options=legal.filter(x=>x.op===a.op);
  const river=s.leg===3;
  if (river && a.op!=='last') {
    return `<div class="pickwave"><span>Wave size<small>${p.wave.split}</small></span>
      <div>${options.map(x=>`<button data-do="select" data-n="${legal.indexOf(x)}" aria-pressed="${x===a}">${x.target+Number(p.wave.automatic)}</button>`).join('')}</div></div>`;
  }
  if (options.length<2) return '';
  return `<div class="picker"><span>${a.op==='equip'?'Pioneer / recipient':'Assign regiment'}</span>
    <div>${options.map(x=>`<button data-do="select" data-n="${legal.indexOf(x)}" aria-pressed="${a===x}">${mark(s.map.roster[x.unit])}${ordinal(x.unit+1)}${x.op==='equip'?' / '+ordinal(x.target+1):''}</button>`).join('')}</div></div>`;
}
export function operations(p) {
  const {s,a,legal}=p;
  const ops=priority.filter(op=>legal.some(x=>x.op===op));
  return `<div class="ops ${s.leg===3?'waves':''}" role="group" aria-label="Plan an order">${ops.map(op=>
    `<button data-do="operation" data-op="${op}" aria-pressed="${op===a.op}">${ico(op)}<span>${jobs[op]}</span></button>`).join('')}</div>`;
}

// Four shortcuts fit below the map. The full set remains available in one tap.
function shortcuts(p) {
  const {a,s,legal}=p;
  const ops=[...new Set(['stand','march','works','sortie','rally','counter','scout','raid','volley','reserve',...priority])]
    .filter(op=>legal.some(x=>x.op===op)).slice(0,4);
  if(!ops.includes(a.op))ops[ops.length-1]=a.op;
  return `<div class="shortcuts" role="group" aria-label="Quick orders">${ops.map(op=>{
    const plan=op===a.op?a:(op==='march'&&legal.find(x=>x.op===op&&s.map.roster[x.unit]==='horse'))||legal.find(x=>x.op===op);
    return `<button data-do="select" data-n="${legal.indexOf(plan)}" aria-pressed="${plan===a}" aria-label="${jobs[op]}${plan.unit>=0?' · '+nameOf(s,plan.unit):''}">
      ${ico(op)}<b>${jobs[op]}</b></button>`;
  }).join('')}</div>`;
}
function orderPanel(p,v) {
  const {s,a,next,description,danger,outcome,advance,events}=p;
  const warning=next.result?(a.op==='last'?(won(next)?'The army will be saved.':'The retreat will fail.'):endReason(next)):s.leg===3&&next.safe.length+active(next)<7?'Fewer than seven can still get out.':
    s.leg===3&&a.op==='light'?'Only the last wave will follow.':projects.includes(a.op)?'Uses this road’s only project.':'';
  return `<section class="orders ${s.leg===3?'river-orders':''}" aria-labelledby="orders-heading">
    <div class="staff">${guard(p,v)}${column(p,v)}${resources(s)}</div>
    <div class="section-title order-title"><h3 id="orders-heading">${s.leg===3?'Crossing orders':'Orders'}</h3>${button('advice','Advice','quill','link')}</div>
    ${p.change?`<p class="order-change" role="status">${p.change}</p>`:''}
    ${s.leg===3?'':shortcuts(p)}
    ${operations(p)}
    ${selection(p)}
    <div class="description" data-op="${a.op}"><p>${description}</p>${warning?`<small class="${danger?'bad':''}">${warning}</small>`:''}</div>
    <div class="order-bottom">
    <button class="preview ${danger?'danger':''}" data-do="forecast" aria-label="${outcome} · ${advance}. Open order forecast">
      <span class="pre-top">Forecast ${ico('chevron-right')}</span>
      <span class="outcome"><strong>${outcome}</strong> <b>${advance}</b></span>
      ${events.length?`<span class="detail">${events.slice(0,2).join(' · ')}</span>`:''}
      ${!next.result&&p.following.length===1?`<span class="detail next-order">${next.party>=0?'Next · Final crossing':next.grace?'Next · Free wave':'Next · '+foes[p.following[0].kind]+' '+p.following[0].power+' vs guard '+p.following[0].defence}</span>`:''}
      ${!next.result&&p.following.length===2?'<span class="detail next-order">Next · Choose a new road</span>':''}
    </button>
    <div class="issue-line"><button class="commit" data-do="issue">${ico(a.op==='light'||a.op==='last'?'flame':'flag')}<span>${a.op==='last'?'Destroy the bridge':a.op==='light'?'Light the fuse':'Issue order'}</span></button></div>
    </div>
  </section>`;
}
export function lastReport(entry) {
  if (!entry) return '';
  return `<button class="last" data-do="journal">${ico('book')}<span><b>Turn ${entry.turn} · ${jobs[entry.order.op]}</b> ${[entry.outcome,entry.advance,...entry.events].join(' · ')}</span>${ico('chevron-right')}</button>`;
}
function endgame(game) {
  const {s,moves}=game;
  const n=s.map.enemy.length-s.foes.length;
  return `<div class="wrap"><section class="final">
    <div class="seal">${crest}</div><p class="kicker">${won(s)?'Victory':'Defeat'} · Campaign ${s.map.seed}</p>
    <p>${endReason(s)}</p>
    <div class="tally">${[['Turns',s.turn+' / '+s.map.deadline],['Lost',s.lost.length],['Foes defeated',n],['Rallies',moves.filter(x=>x.op==='rally').length]].map(([t,v])=>`<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>
    <div class="result-units">${s.map.roster.map((arm,i)=>`<button class="${s.safe.includes(i)?'survivor':'fallen'}" data-do="unit" data-n="${i}" aria-label="${nameOf(s,i)} ${s.safe.includes(i)?'saved':'lost'}">${portrait(arm)}<span>${ordinal(i+1)}</span></button>`).join('')}</div>
    <p class="muted">Faded regiments did not return.</p>
    <div class="actions">${button('restart','Replay seed','rotate-ccw','outline')}${button('new','New campaign','flag','commit')}</div>
    ${button('journal','Review campaign','book','link')}</section></div>`;
}
export function board(game,p) {
  const s=game.s;
  if(s.result)return hero(s)+endgame(game);
  const v=situation(p);
  return counters(s)+`<div class="wrap command-board ${p.fronts.length===2?'fork':''} ${p.wave?'at-river':''}" data-view="${initialView(s)}">
    <div class="map-side">${atlas(p,v,game.journal)}${lastReport(game.journal.at(-1))}</div>
    ${orderPanel(p,v)}
    ${inspection(p)}
    <div class="mobile-log">${lastReport(game.journal.at(-1))}</div>
  </div>`;
}
