import {situation,roadCaption} from './march-map.js';
import {active,won} from '../sim/campaign.js';
import {ico,crest} from './insignia.js';
import {symbol} from './symbols.js';
import {arms,foes,marks,roadNames,jobs,projects,weather,ordinal,nameOf,hasKit,queue,
  showCount,ids,capitalize,endTitle,endReason} from './retreat-model.js';

export const button=(doThis,title,glyph,cls='')=>`<button class="${cls}" data-do="${doThis}">${glyph?ico(glyph):''}<span>${title}</span></button>`;
const nav=(action,title,glyph)=>`<button data-do="${action}" title="${title}" aria-label="${title}">${ico(glyph)}<span>${title}</span></button>`;
export const mast=`<div class="wrap flex"><div class="brand">${crest}<h1>LEONIDAS</h1></div>
<nav>${nav('campaign','Campaign','map')}${nav('journal','Journal','book')}${nav('guide','Field guide','book-open')}</nav></div>`;
function hero(s) {
  return `<div class="hero ${s.map.weather}"><div class="wrap">
    <div class="land"><div class="route-ind">Campaign ${s.map.seed}</div>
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
    `<button data-do="${page}" class="${style}">${ico(ic)}<span>${label}</span><b>${n}${max?`<small> / ${max}</small>`:''}</b></button>`).join('')}</div></section>`;
}
function atlas(p) {
  const {s,f,fronts}=p,v=situation(p);
  const roads=s.leg<3;
  const detail=roads?(fronts.length===2?'':s.left+f.extra+' left · ')+(f.route?'Rally 1':'Field guns'):
    showCount(s.map.deadline-s.turn,'order')+' left';
  return `<section class="theatre" aria-label="Retreat map">
    <div class="atlas" style="--fork:${[49,52,58,0][s.leg]}%">
      <canvas class="atlas-paper" aria-hidden="true"></canvas>
      <canvas class="atlas-troops" role="img" aria-label="${v.summary}"></canvas>
      ${fronts.length===2?fronts.map(r=>`<button class="road-sign" data-do="route" data-n="${r.route}" aria-pressed="${f===r}" aria-label="${roadNames[r.type]} · ${r.route?'Detour, recover one straggler':'Direct, gain field guns'} · ${s.left+r.extra} sections"><b>${roadNames[r.type]}</b><span>${showCount(s.left+r.extra,'section')}</span></button>`).join(''):''}
    </div>
    <div class="map-foot">
      <button data-do="overview" class="map-name" aria-label="Campaign map and conditions. ${roadCaption(p)}. ${detail}. ${weather[s.map.weather]}, ${s.map.train} train">
        ${ico(s.map.weather)}<span><b>${roadCaption(p)}</b><small>${detail}</small></span>${ico('chevron-right')}
      </button>
      <button data-do="pursuit" class="contact-link">${ico('counter')}Pursuit</button>
      ${roads?button('orders','All orders','book-open','more-orders'):button('army','Army','people','more-orders')}
    </div>
  </section>`;
}
export const portrait=arm=>`<span class="portrait ${arm}" aria-hidden="true"></span>`;
export const mark=arm=>symbol(marks[arm]);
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
    <div class="rank">${mark(arm)}<b>${arms[arm]}</b></div>
  </button>`;
};
export function guard(p) {
  const {f}=p;
  return `<div class="section-title"><h3>Rear guard</h3><button class="link" data-do="army">${ico('people')}Army roll</button></div>
    <div class="guard">${[0,1,2,3].map(k=>k<f.ready.length?unitCard(p,f.ready[k]):`<span class="empty">${k>=f.capacity?ico('lock-keyhole'):'<i>+</i>'}<small>${k>=f.capacity?'Narrow':'Vacant'}</small></span>`).join('')}</div>`;
}
function column(p) {
  const {s,f}=p;
  const line=queue(s,f);
  return `<div class="linehead"><h4>Marching column <span>· ${line.length}</span></h4><small>${line.length?'Front first':''}</small></div>
    ${line.length?`<div class="column" style="--columns:${Math.max(8,line.length)}">${line.map(i=>{
      const arm=s.map.roster[i],risk=p.dispersed.includes(i)||p.losses.includes(i);
      return `<button data-do="unit" data-n="${i}" aria-label="${nameOf(s,i)}, strength ${s.strength[i]}" class="piece ${arm} ${risk?'risk':''} ${p.rescued.includes(i)?'leaving':''}">${mark(arm)}<span>${i+1}</span><b>${s.strength[i]}</b></button>`;
    }).join('')}</div>`:'<p class="muted">No regiments waiting in the column.</p>'}
    ${s.posted.length||s.reserve>=0||s.scattered.length?
    `<button data-do="army" class="postings">${[...s.posted.map(q=>ordinal(q.id+1)+' · '+jobs[q.job]+' ('+(q.due-s.turn)+')'),s.reserve>=0?'Reserve · '+ordinal(s.reserve+1):'',s.scattered.length?'Scattered · '+ids(s.scattered):''].filter(Boolean).map(x=>`<span>${x}</span>`).join('')}</button>`:''}`;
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
    return `<div class="pickwave"><b>On the bridge</b><div>${options.map(x=>`<button data-do="select" data-n="${legal.indexOf(x)}" aria-pressed="${x===a}">${x.target}</button>`).join('')}</div></div>`;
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
    const arm=plan.unit>=0?s.map.roster[plan.unit]:op==='stand'?'line':null;
    return `<button data-do="select" data-n="${legal.indexOf(plan)}" aria-pressed="${plan===a}" aria-label="${jobs[op]}${plan.unit>=0?' · '+nameOf(s,plan.unit):''}">
      ${arm?portrait(arm):ico(op)}<b>${({stand:'Hold',works:'Dig in',burn:'Demolish'})[op]||jobs[op]}</b></button>`;
  }).join('')}</div>`;
}
function orderPanel(p) {
  const {s,a,next,description,danger,outcome,advance,events}=p;
  const warning=next.result?(a.op==='last'?(won(next)?'The army will be saved.':'The retreat will fail.'):endReason(next)):s.leg===3&&next.safe.length+active(next)<7?'Fewer than seven can still get out.':
    s.leg===3&&a.op==='light'?'Only the last wave will follow.':projects.includes(a.op)?'Uses this road’s only project.':'';
  return `<section class="orders" aria-labelledby="orders-heading">
    <div class="staff">${guard(p)}${column(p)}${resources(s)}</div>
    <div class="section-title order-title"><h3 id="orders-heading">${s.leg===3?'Crossing orders':'Orders'}</h3>${button('advice','Advice','quill','link')}</div>
    ${s.leg===3?'':shortcuts(p)}
    ${operations(p)}
    ${selection(p)}
    <div class="description"><p>${description}</p>${warning?`<small class="${danger?'bad':''}">${warning}</small>`:''}</div>
    <div class="order-bottom">
    <button class="preview ${danger?'danger':''}" data-do="forecast">
      <span class="pre-top">${ico('eye')} Forecast ${ico('chevron-right')}</span>
      <span class="outcome">${ico(danger?'triangle-alert':'check')} ${outcome} <b>${advance}</b></span>
      ${events.length?`<span class="detail">${events.slice(0,2).join(' · ')}</span>`:''}
      ${!next.result&&p.following.length===1?`<span class="detail next-order">${next.party>=0?'Next · Final crossing':next.grace?'Next · Free wave':'Next · '+foes[p.following[0].kind]+' '+p.following[0].power+' vs guard '+p.following[0].defence}</span>`:''}
      ${!next.result&&p.following.length===2?'<span class="detail next-order">Next · Choose a new road</span>':''}
    </button>
    <div class="issue-line">${button('advice','Advice','quill','link')}<button class="commit" data-do="issue">${ico(a.op==='light'||a.op==='last'?'flame':'flag')}<span>${a.op==='last'?'Destroy the bridge':a.op==='light'?'Light the fuse':'Issue order'}</span></button></div>
    </div>
  </section>`;
}
export function lastReport(entry) {
  if (!entry) return '';
  return `<button class="last" data-do="journal">${ico('book')}<span><b>Turn ${entry.turn} · ${jobs[entry.order.op]}</b> ${[entry.outcome,entry.advance,...entry.events].join(' · ')}</span>${ico('chevron-right')}</button>`;
}
function endgame(game) {
  const {s,moves}=game;
  const evacuated=s.safe.length, n=s.map.enemy.length-s.foes.length;
  return `<div class="wrap"><section class="final">
    <div class="seal">${ico(won(s)?'medal':'flag')}</div><p class="kicker">${won(s)?'Victory':'Defeat'} · Campaign ${s.map.seed}</p>
    <h2>${evacuated} of 12 saved</h2><p>${endReason(s)}</p>
    <div class="tally">${[['Turns',s.turn+' / '+s.map.deadline],['Lost',s.lost.length],['Foes defeated',n],['Rallies',moves.filter(x=>x.op==='rally').length]].map(([t,v])=>`<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>
    <div class="result-units">${s.map.roster.map((arm,i)=>`<button class="${s.safe.includes(i)?'survivor':'fallen'}" data-do="unit" data-n="${i}" aria-label="${nameOf(s,i)} ${s.safe.includes(i)?'saved':'lost'}">${portrait(arm)}<span>${ordinal(i+1)}</span></button>`).join('')}</div>
    <p class="muted">Faded regiments did not return.</p>
    <div class="actions">${button('restart','Replay seed','rotate-ccw','outline')}${button('new','New campaign','flag','commit')}</div>
    ${button('journal','Review campaign','book','link')}</section></div>`;
}
export function board(game,p) {
  const s=game.s;
  if(s.result)return hero(s)+endgame(game);
  return counters(s)+`<div class="wrap command-board">
    <div class="map-side">${atlas(p)}${lastReport(game.journal.at(-1))}</div>
    ${orderPanel(p)}
    <div class="mobile-log">${lastReport(game.journal.at(-1))}</div>
  </div>`;
}
