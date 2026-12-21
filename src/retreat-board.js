import {active,won} from '../sim/campaign.js';
import {ico,crest} from './insignia.js';
import {symbol} from './symbols.js';
import {arms,foes,marks,roadNames,jobs,projects,weather,ordinal,nameOf,hasKit,queue,
  showCount,ids,capitalize,roadOrdinal,endTitle,endReason} from './retreat-model.js';

export const button=(doThis,title,glyph,cls='')=>`<button class="${cls}" data-do="${doThis}">${glyph?ico(glyph):''}<span>${title}</span></button>`;
const nav=(action,title,glyph)=>`<button data-do="${action}" title="${title}" aria-label="${title}">${ico(glyph)}<span>${title}</span></button>`;
export const mast=`<div class="wrap flex"><div class="brand">${crest}<h1>LEONIDAS</h1></div>
<nav>${nav('campaign','Campaign','map')}${nav('journal','Journal','book')}${nav('guide','Field guide','book-open')}</nav></div>`;
const routeLabel=(s,f)=>s.leg===3?'Final crossing':`Road ${roadOrdinal[s.leg]} of III`;
const stages=s=>`<span class="path" aria-hidden="true">${[0,1,2,3].map(i=>`<i class="${s.leg===i?'now':s.leg>i?'through':''}"></i>`).join('')}</span>`;
function hero(s,p) {
  const title=s.result?endTitle(s):s.leg===3?'The River':('The '+roadNames[p.f.type]);
  return `<div class="hero ${s.map.weather}"><div class="wrap">
    <div class="land"><div class="route-ind">${s.result?'Campaign '+s.map.seed:stages(s)+routeLabel(s,p.f)}</div>
    <h2>${title}</h2>
    <div class="mission">${s.result?`${s.safe.length} of 12 regiments saved`:'Save 7 regiments and destroy the bridge.'}</div></div>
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
function fork({s,f,fronts}) {
  if (s.leg===3) {
    const forced=s.party>=0;
    return `<button data-do="overview" class="fixed river ${forced?'lit':''}">${ico(forced?'light':'pontoon')}<span><b>${forced?'Fuse burning':s.turn+2>=s.map.deadline?'Light the fuse now':'Wave '+(s.turn-s.bridgeTurn+1)}</b>
      <small>${forced?'Last crossing':s.map.bridgeWidth+' bridge places'+(s.pontoon?' + ferry':'')}</small></span>
      <strong>${showCount(s.map.deadline-s.turn,'order')} left</strong>${ico('chevron-right')}</button>`;
  }
  const direct=f.route===0;
  if (fronts.length===1) {
    return `<button data-do="overview" class="fixed">${ico(direct?'road':'ridge')}<span><b>${direct?'Direct road':'Detour'}</b>
      <small>${direct?'Field guns at the end':'Recover one straggler'}</small></span>
      <div class="progress"><strong>${showCount(s.left,'section')} left</strong><div><i style="width:${Math.min(100,100*s.left/(s.map.loads[s.leg]+s.map.roads[s.leg][f.route].extra))}%"></i></div></div>${ico('chevron-right')}</button>`;
  }
  return `<div class="routes" role="group" aria-label="Choose the road for this stretch">${fronts.map(x=>
    `<button class="lane" data-do="route" data-n="${x.route}" aria-pressed="${x===f}">
      ${ico(x.route?'ridge':'road')}<span><b>${roadNames[x.type]} <em>${x.route?'Detour':'Direct'}</em></b>
      <small>${showCount(s.left+x.extra,'section')} · ${x.route?'Rally 1':'Guns'}</small></span>
      <i>${x===f?ico('check'):''}</i></button>`).join('')}</div>`;
}

function facing({s,f}) {
  const safe=s.party>=0||s.grace;
  return `<button data-do="pursuit" class="facing" aria-label="Inspect pursuit and incoming attack">
    <span>${ico('counter')}${safe?'Unopposed':foes[f.kind]+' <b>'+f.power+'</b>'}</span>
    <span class="versus">${safe?'·':'vs'}</span><span>${ico('stand')}Guard <b>${f.defence}</b></span>
    <small>${s.map.commander}</small>${ico('chevron-right')}</button>`;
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
  const {f,s}=p;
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
function orderPanel(p) {
  const {s,a,legal,next,description,danger,outcome,advance,events}=p;
  const ops=priority.filter(o=>legal.some(x=>x.op===o));
  const warning=next.result?(a.op==='last'?(won(next)?'The army will be saved.':'The retreat will fail.'):endReason(next)):s.leg===3&&next.safe.length+active(next)<7?'Fewer than seven can still get out.':
    s.leg===3 && a.op==='light'?'Only the last wave will follow.':projects.includes(a.op)?'Uses this road’s only project.':'';
  return `<section class="orders" aria-labelledby="orders-heading">
    <div class="section-title"><h3 id="orders-heading">${s.leg===3?'Crossing orders':'Orders'}</h3>${button('advice','Advice','quill','link')}</div>
    <div class="ops ${s.leg===3?'waves':''}" role="group" aria-label="Plan an order">${ops.map(op=>
      `<button data-do="operation" data-op="${op}" aria-pressed="${op===a.op}">${ico(op)}<span>${jobs[op]}</span></button>`).join('')}</div>
    ${selection(p)}
    <div class="description"><p>${description}</p>${warning?`<small class="${danger?'bad':''}">${warning}</small>`:''}</div>
    <div class="order-bottom">
    <button class="preview ${danger?'danger':''}" data-do="forecast">
      <span class="pre-top">${ico('eye')} Forecast ${ico('chevron-right')}</span>
      <span class="outcome">${ico(danger?'triangle-alert':'check')} ${outcome} <b>${advance}</b></span>
      ${events.length?`<span class="detail">${events.slice(0,2).join(' · ')}</span>`:''}
      ${!next.result && p.following.length===1?`<span class="detail">${next.party>=0?'Next · Final crossing':next.grace?'Next · Free wave':'Next · '+foes[p.following[0].kind]+' '+p.following[0].power+' vs guard '+p.following[0].defence}</span>`:''}
      ${!next.result && p.following.length===2?'<span class="detail">Next · Choose a new road</span>':''}
    </button>
    <button class="commit" data-do="issue">${ico(a.op==='light'||a.op==='last'?'flame':'flag')}<span>${a.op==='last'?'Destroy the bridge':a.op==='light'?'Light the fuse':'Issue order'}</span></button>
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
  return hero(s,p)+(s.result?endgame(game):counters(s)+`
    <div class="wrap battle">
      <section class="line">
      ${fork(p)}${facing(p)}${guard(p)}${column(p)}${resources(s)}
      </section>${orderPanel(p)}
      ${lastReport(game.journal.at(-1))}
    </div>`);
}
