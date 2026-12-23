import './style.css';
import './formation.css';
import { ico, finishes, crest } from '../insignia.js';
import { miniature } from '../miniatures.js';
import { roadsFor } from '../march-map.js';
import { finished, home } from '../../sim/withdrawal/model.js';
import { names, actions, ground, roads, postures, ordinal, name, miles, shortest, distance,
  preview, fresh, reconstruct, issue, reorganize, undo } from './campaign.js';
import { formationPlan } from './formation.js';
import { bindMovement } from './movement.js';
import { drawField, overview } from './field.js';

const $ = id => document.getElementById(id);
const ledger = $('ledger');
const key = 'leonidas.withdrawal.v1';
const icon = { defend:'stand', withdraw:'march', delay:'delay', obstruct:'works', counter:'counter' };
const foe = { line:'infantry', horse:'cavalry', guns:'battery' };
const intent = {
  press:'The enemy presses', harass:'Cavalry harass', regroup:'The enemy regroups',
  reinforce:'Reserves arrive', assault:'The enemy assaults'
};
const effect = {
  press:'The pursuers advance in line.',
  harass:'One fewer position. Withdraw loses a mile.',
  regroup:'No attack this turn. A full line forms next.',
  reinforce:'An extra enemy joins. Gain one more mile.',
  assault:'Attack rises by one. All attackers retire after contact.'
};
let storage = true;
function resume() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Number.isInteger(saved?.seed) && saved.seed >= 1 && saved.seed <= 999999) {
      reconstruct(saved);
      return saved;
    }
  } catch { storage = false; }
  return fresh();
}
let record = resume(), state = reconstruct(record), game;
let lane, order, count, exchange = -1, inspecting = false;
function update(next, choice) {
  state = reconstruct(next);
  record = next;
  lane = choice?.route;
  order = choice?.op;
  count = choice?.commit;
  exchange = -1;
  inspecting = false;
  try { localStorage.setItem(key,JSON.stringify(record)); storage = true; }
  catch { storage = false; }
  if (ledger.open) ledger.close();
  render();
  if (window.scrollY > 0) window.scrollTo(0,0);
}

const tile = (id, style) => miniature(game.map.arms[id],style);
const roll = ids => ids.map(id=>name(game.map,id)).join(', ') || 'None';
const small = (label, value) => `<span><small>${label}</small><b>${value}</b></span>`;
const pressed = bool => `aria-pressed="${bool}"`;
const cost = (loss,gain) => `${loss} lost · ${gain} mi`;
const turn = s => `Turn ${s.turn+1}`;
const roadTitle = (s,l) => `Road ${roads[s.leg]} · ${ground[s.map.roads[s.leg][l].type]}`;
const away = (s,route) => s.leg===roads.length ? (home(s)?'Across the river':'At the crossing') : roadTitle(s,route);
function masthead({s,route}) {
  return `${finishes}<div class="bar">
    <button data-act="army" class="counter">${miniature('line')}<span>${s.map.arms.length-s.lost.length}<small>Regiments</small></span></button>
    <button data-act="campaign" class="title">${crest}<span>In Good Order</span>${crest}</button>
    <button data-act="map" class="counter"><span>${distance(s,route)}<small>Miles to safety</small></span>${ico('flag')}</button>
  </div>`;
}

function lanes({s,route,phase}) {
  const atFork = s.route < 0 && phase!=='end';
  if (!atFork) {
    const label = away(s,route), note = phase==='end' ? (home(s)?'Retreat complete':'Column lost') :
      `${miles(s.map.roads[s.leg][route].length-s.offset)} to ${s.leg===2?'safety':'the fork'}`;
    return `<button class="itinerary" data-act="map">${ico('route')}<strong>${label}</strong><span>${note}</span>${ico('chevron-right')}</button>`;
  }
  const pair = roadsFor(s.map)[s.leg].sort((a,b)=>a.side-b.side);
  return `<div class="fork"><small>${phase==='reform'?'Preview':'Choose'} road ${roads[s.leg]}</small>${pair.map(({lane:i,side,type})=>{
    const r=s.map.roads[s.leg][i];
    return `<button data-act="lane" data-id="${i}" ${pressed(route===i)}>
      <span class="direction">${side<0?'↙':'↘'}</span><span><strong>${ground[type]} · ${r.length} mi</strong>
      <span>${r.friendly} guard · ${r.enemy} enemy</span></span>
    </button>`;
  }).join('')}</div>`;
}

function hint({a,f,next}) {
  if (home(next)) return 'Every surviving regiment crosses the river.';
  if (finished(next)) return 'Your last regiments will be overrun.';
  if (!a.commit) return 'Everyone is resting. The convoy moves alone.';
  switch (a.op) {
    case 'defend': return 'Drive the entire enemy line back into reserve.';
    case 'delay': return next.column.slice(0,2).some(id=>next.map.arms[id]==='grenadiers') ?
      'Block one arrival. Lead with grenadiers to counter.' :
      'Block one arrival. No grenadiers in reach to counter.';
    case 'obstruct': return 'Block one enemy arrival on each of the next two turns.';
    case 'counter': return `Hit ${a.hits.length===1?'one regiment':a.hits.length+' regiments'} first. Attack ${f.pressure===a.pressure?'stays at '+a.pressure:f.pressure+' → '+a.pressure}.`;
    case 'withdraw': return a.loss ? 'Trade the exposed rear guard for distance.' : 'Gain ground without losing a regiment.';
  }
}
function guard({f,a,next}) {
  if (!f.capacity) return `<div class="empty">No guard available · ${next.lost.length-game.s.lost.length} at risk</div>`;
  return `<div class="guard">${game.line.slice(0,4).map((id,i)=>{
    const status = i<a.loss ? 'Lost' : home(next) ? 'Safe' : i>=f.capacity ? 'Reserve' : i<a.commit ? 'Rest' : 'Ready';
    return `<button data-act="army" aria-label="${name(game.map,id)}, ${status}. View army">
      <span class="number">${ordinal(id)}</span>${tile(id)}
      <b>${names[game.map.arms[id]]}</b><span class="status ${status}">${status}</span></button>`;
  }).join('')}</div>`;
}

function outcome(p) {
  if (finished(p.next)) return home(p.next)?'Safety reached':'Column destroyed';
  const next = p.next.column[0];
  return next==null ? 'No guard next turn' : `Next up · ${name(p.next.map,next)}`;
}

function orders({s,p}) {
  const { f, a, options, group, gain }=p;
  const opChoices = Object.keys(actions).map(op=>op===a.op?a:options.findLast(x=>x.op===op)).filter(Boolean);
  const choices = opChoices.map(x=>{
    const move = Math.min(x.move, distance(s,f.route));
    return `<button data-act="order" data-id="${x.op}" ${pressed(x===a)}>
      <strong>${ico(icon[x.op])}${actions[x.op]}</strong><span>${cost(x.loss,move)}</span></button>`;
  }).join('');
  const leaders = f.front.slice(0,1).map(u=>miniature(foe[u.arm])).join('');
  const note = s.turn===0 ? 'Get as many regiments across the river as you can.' :
    !f.pressure && f.posture==='press' ? 'The road is clear. Withdraw without losses.' :
    f.posture==='press' && s.massing ? 'A fresh enemy line returns.' : effect[f.posture];
  return `<button class="intent" data-act="enemy">
      <span class="seal">${leaders || ico('delay')}</span>
      <span><small>${turn(s)} · ${ground[f.road.type]}</small><h2>${!f.pressure && f.posture==='press'?'No contact':intent[f.posture]}</h2></span>
      <span class="attack"><b>${f.pressure}</b> Attack ${ico('chevron-right')}</span>
    </button>
    <div class="note${!s.turn || f.posture!=='press' || !f.pressure?' important':''}">${note}</div>
    <div class="decision">
      <div class="section-title"><h3>Your orders</h3><button data-act="guide">${ico('book-open')} Field guide</button></div>
      <div class="choices">${choices}</div>
      <p class="hint">${hint(p)}</p>
    </div>
    <div class="formation">
      <div class="section-title"><h3>Rear guard · ${f.capacity}</h3><div class="commit">
        ${group.length>1 ? `<span>Commit</span>${group.map(x=>`<button data-act="count" data-id="${x.commit}" aria-label="Commit ${x.commit} regiments" ${pressed(a===x)}>${x.commit}</button>`).join('')}` : `<span>${a.commit} committed</span>`}
      </div></div>
      ${guard(p)}
      <button class="tomorrow" data-act="army">${ico('people')} ${outcome(p)} ${ico('chevron-right')}</button>
    </div>
    <div class="send"><div class="forecast">${small('Regiments',`${12-s.lost.length} → ${12-p.next.lost.length}`)}
      ${small('Miles left',`${distance(s,f.route)} → ${distance(s,f.route)-gain}`)}</div>
      <button class="primary" data-act="issue">${ico('flag')} Issue order</button></div>`;
}

function result(p) {
  const loss = p.casualties.length ? `Lost ${roll(p.casualties)}.` : 'No losses.';
  return `<h2>${actions[p.a.op]} · ${miles(p.gain)} gained</h2><p>${loss}</p>`;
}
const arrows = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/></svg>`;
function pairNames(s,i) {
  return `${ordinal(s.column[i])} &amp; ${ordinal(s.column[i+1])}`;
}

function roster({s,line,plan,p}) {
  const width=(p ?? plan.selected).f.capacity;
  const movable=!p && exchange<0 && line.length>1;
  const heading=(label,n)=>`<small>${label} · ${n}</small>`;
  const rows=line.map((id,i)=>{
    const active=exchange>=0 && (i===exchange || i===exchange+1);
    const isReserve=i>=width;
    const pair=!p && i<line.length-1 && (exchange<0 || i===exchange);
    const useful=plan?.openings.some(x=>x.index===i);
    const label=pair?`${name(s.map,s.column[i])} and ${name(s.map,s.column[i+1])}`:'';
    const ranks=tile(id).repeat(s.map.arms[id]==='horse'?3:5);
    const face=`<span class="figures">${ranks}</span>
      <span class="designation"><span>${ordinal(id)}</span> <b>${names[s.map.arms[id]]}</b></span>`;
    return `${i===width && width?heading('Reserve',line.length-width):''}
      <div class="file-row${isReserve?' reserve':''}${active?' paired':''}">
        ${movable?`<button class="regiment" aria-pressed="false" aria-label="${name(s.map,id)}, position ${i+1}">${face}</button>`:
          `<div class="regiment">${face}</div>`}
        ${pair?`<button class="exchange${useful?' opening':''}" data-act="swap" data-id="${i}"
          ${pressed(i===exchange)} aria-label="${i===exchange?'Cancel swap of':'Preview swap of'} ${label}">
          <span>${arrows}</span></button>`:''}
      </div>`;
  }).join('');
  return `<div class="files" role="group" aria-label="Ready column, first to fight at the top">
    ${heading('Rear guard',width)}${rows || '<p>No ready regiments</p>'}</div>`;
}

function recovery({s,p}) {
  if (!s.recovering.length) return '';
  const units=s.recovering.map(id=>`<div>${tile(id)}<span>${ordinal(id)} <b>${names[s.map.arms[id]]}</b></span></div>`);
  return `<div class="recovery"><div><small>Resting · ${units.length}</small>
    <span>${p?'Return after this turn':'Rejoin at the back after next turn'}</span></div>
    <div class="resting-units">${units.join('')}</div></div>`;
}

function nextOrder({op,before,after,change}) {
  let detail='';
  const quote=after ?? before;
  if (change==='new') detail='<em>New order</em>';
  if (change==='lost') detail='<em>Unavailable</em>';
  if (change==='changed') {
    const past=before.loss!==after.loss || before.gain!==after.gain ?
      'Was '+cost(before.loss,before.gain) : `${before.commit} → ${after.commit} committed`;
    detail=`<em>${past}</em>`;
  }
  return `<div class="projection ${change}">
    <strong>${ico(icon[op])}${actions[op]}</strong>
    <span>${cost(quote.loss,quote.gain)}</span>${detail}</div>`;
}

function suggestions(s,openings) {
  const pairs=new Map();
  for (const {index,op,order,old} of openings) {
    const benefit=!old?'Unlock '+actions[op]:old.loss>order.loss?
      `${actions[op]} · save ${old.loss-order.loss}`:`${actions[op]} · +${order.gain-old.gain} mi`;
    if (!pairs.has(index)) pairs.set(index,[]);
    pairs.get(index).push(`<span class="benefit"><b>${benefit}</b>${cost(order.loss,order.gain)}</span>`);
  }
  return '<small>Try a swap</small>'+Array.from(pairs,([index,benefits])=>
    `<button class="suggestion" data-act="try" data-id="${index}">
      <span>${arrows} ${pairNames(s,index)}</span>
      <span class="benefits">${benefits.join('')}</span></button>`
  ).join('');
}

function outlook({s,plan}) {
  const {base,selected,differences,openings}=plan;
  const { f }=selected;
  const pressure=base.f.pressure===f.pressure ? f.pressure : `${base.f.pressure} → ${f.pressure}`;
  let moves='';
  if (openings.length) {
    moves=suggestions(s,openings);
  } else if (exchange>=0 && differences.every(d=>d.change==='same')) {
    const unit=name(s.map,selected.line[exchange]);
    const effect=exchange===0 ? 'takes the lead' : exchange===f.capacity-1 ?
      'joins the rear guard' : exchange>=f.capacity ?
      'moves one place closer to the guard' : 'moves one place closer to the front';
    moves=`<p class="unchanged">Same orders and costs. ${unit} ${effect}.</p>`;
  }
  return `<div class="outlook">
    <small>Next turn</small>
    <button class="next-enemy" data-act="enemy">${ground[f.road.type]} · ${pressure} attack ${ico('chevron-right')}</button>
    ${differences.map(nextOrder).join('')}
    ${moves}</div>`;
}

function inspection({s,p}) {
  const {a,f,casualties,next}=p;
  const labels=(heading,ids)=>ids.length?`<small>${heading}</small><p>${roll(ids)}</p>`:'';
  return `<div class="outlook inspection">
    <small>Turn ${s.turn+1} · ${ground[f.road.type]}</small>
    <h3>${ico(icon[a.op])} ${actions[a.op]}</h3>
    <p>${a.commit} committed · ${miles(p.gain)}</p>
    ${labels('Would be lost',casualties)}
    ${home(next)?'<p>All survivors reach safety.</p>':labels('Would rest',next.recovering)}
    ${!finished(next)?`<p class="unchanged">${outcome(p)}</p>`:''}
    ${!finished(next) && next.column.length>1?'<p>You can swap two neighbors after this order.</p>':''}
  </div>`;
}

function armyBoard(view) {
  const {s,line,log,p}=view;
  const chosen=exchange>=0;
  const instruction=p?'First to fight at the top':line.length<2?'No pair ready to swap':chosen?
    `Previewing ${pairNames(s,exchange)}`:'Drag one place or tap two neighbors';
  const last=log.at(-1);
  const receipt=p?'':`<button class="receipt" data-act="log">
    ${ico(icon[last.a.op])}<span><strong>Turn ${s.turn} · ${actions[last.a.op]} · ${miles(last.gain)} gained</strong>
    ${last.casualties.length ? `Lost ${roll(last.casualties)}` : 'No losses'}</span>${ico('chevron-right')}</button>`;
  const controls=p?`<button class="primary" data-act="return">${ico('map')} Back to orders</button>`:
    `${chosen?`<button class="secondary" data-act="clear">${ico('undo-2')} Reset</button>`:''}
    <button class="primary" data-act="confirm">${chosen?'Confirm swap':'Keep order'} ${ico('arrow-right')}</button>`;
  return `<div class="reform-title"><div><h2>${p?'Army formation':'Reorganize'}</h2>
      <span role="status">${instruction}</span></div>
      <button data-act="losses">${s.lost.length} lost ${ico('chevron-right')}</button></div>
    ${receipt}
    ${!p && s.route<0?lanes(view):''}
    ${roster(view)}
    ${p?inspection(view):outlook(view)}
    ${recovery(view)}
    <div class="reform-actions">${controls}</div>`;
}

function end({s,log}) {
  return `<section class="finish">${crest}
    <small>${s.turn} turns · ${miles(log.reduce((n,x)=>n+x.gain,0))} marched</small>
    <h1>${home(s)?'Across the river':'Overrun'}</h1>
    <div class="score">${12-s.lost.length} <span>/ 12</span></div>
    <h3>Regiments saved</h3>
    <p>${home(s)?'The survivors have reached safety.':distance(s)===0?'Your last regiment fell at the crossing.':`The column fell ${miles(distance(s))} short of safety.`}</p>
    <button class="text" data-act="log">${ico('book')} Review the march</button>
    <button class="primary" data-act="retry">${ico('rotate-ccw')} Replay this march</button>
    <button class="secondary" data-act="new">New campaign</button>
  </section>`;
}

function render() {
  const {s,phase}=state;
  const route = lane ?? shortest(s);
  const p = phase==='order' ? preview(s,route,order,count) : null;
  const plan=phase==='reform' ? formationPlan(s,route,exchange) : null;
  const forecast=plan?.selected;
  game={...state,route,p,plan,forecast,line:forecast?.line ?? s.column};
  $('header').innerHTML=masthead(game);
  const showArmy=phase==='reform' || inspecting;
  document.querySelector('main').classList.toggle('army-view',showArmy);
  $('routes').innerHTML=showArmy?'':lanes(game);
  $('orders').className=showArmy?'reform':phase;
  $('orders').setAttribute('aria-label',showArmy?'Army formation':'Orders');
  $('orders').innerHTML=showArmy?armyBoard(game):phase==='order'?orders(game):end(game);
  if (plan && exchange<0 && game.line.length>1) {
    bindMovement(document.querySelector('.files'),document.querySelector('.reform-title span'),index=>{
      exchange=index;
      render();
    });
  }
  const armyLink=showArmy?['map','map','Map']:['army','people','Army'];
  $('tools').innerHTML=[['campaign','menu','Campaign'],armyLink,['log','book','Journal'],['undo','undo-2','Undo'],['guide','book-open','Guide']]
    .map(([act,i,title])=>`<button data-act="${act}" ${act==='undo'&&!s.turn?'disabled':''}>${ico(i)} ${title}</button>`).join('');
  $('map').setAttribute('aria-label',`${away(s,route)}, ${miles(distance(s,route))} to safety`);
  $('announce').textContent=`${12-s.lost.length} regiments, ${miles(distance(s,route))} to safety. `+
    (p?`${actions[p.a.op]}, ${cost(p.a.loss,p.gain)}. ${outcome(p)}.`:phase==='reform'?
      $('orders').querySelector('.reform-title span').textContent+'. '+$('orders').querySelector('.outlook').innerText:'Campaign over.');
  drawField(game);
}


function army({s,line,p}) {
  const roster = (ids,active=false) => ids.map((id,i)=>{
    let note = i===0?'Leads':'In column';
    if (p && i<p.f.capacity) note=i<p.a.loss?'Will be lost':home(p.next)?'Safe':i<p.a.commit?'Will rest':'Ready';
    return `<li>${tile(id)} <b>${name(s.map,id)}</b> ${active?`<span>${note}</span>`:''}</li>`;
  }).join('');
  if (finished(s)) return `<h3>Saved · ${line.length+s.recovering.length}</h3><ul>${roster(line.concat(s.recovering))}</ul>
    <h3>Lost · ${s.lost.length}</h3><ul>${roster(s.lost)}</ul>`;
  return `<p>Regiments fight in order from the head of the column. Each survivor you commit rests next turn and then joins the back.</p>
    <h3>Ready · ${line.length}</h3><ol>${roster(line,true)}</ol>
    <h3>Resting · ${s.recovering.length}</h3><ul>${roster(s.recovering)}</ul>
    <h3>Lost · ${s.lost.length}</h3><ul>${roster(s.lost)}</ul>`;
}
function enemyLine({s,p}) {
  const f=p?.f ?? game.forecast?.f ?? s;
  const units = list => list.map(u=>{
    const hit=p?.a.hits.find(h=>h.id===u.id);
    const dots = '●'.repeat(u.hp)+'○'.repeat((u.arm==='guns'?3:2)-u.hp);
    return `<li>${miniature(foe[u.arm])}<b>${ordinal(u.id)} ${names[u.arm]}</b>
      <span>${hit?hit.repel?'Repelled':hit.hp?'Hit':'Destroyed':u.age?'Tired':''} <em aria-label="${u.hp} strength">${dots}</em></span></li>`;
  }).join('');
  return `${f.posture?`<h3>${postures[f.posture]} · ${f.pressure} attack</h3><p>${effect[f.posture]}</p>`:''}
    <p>Two strength points give one attack, rounded up. A ridge reduces attack by one, down to a minimum of one while engaged.</p>
    <h3>In contact · ${f.front.length}</h3><ul>${units(f.front)}</ul>
    <p>After two exchanges, tired regiments rotate out. A successful defense sends the whole line to the back.</p>
    <h3>In reserve</h3><ul>${units(f.queue)}</ul>
    <p>Destroyed regiments are replaced at the back. You can slow the pursuit, but their reserves never run out.</p>`;
}
function historyPage({log}) {
  return log.slice().reverse().map(p=>{
    const i=p.exchange;
    return `<article><small>${turn(p.before)} · ${ground[p.f.road.type]} · ${postures[p.f.posture]} ${p.f.pressure}</small>
      ${result(p)}<p>${p.a.commit} committed. ${p.next.recovering.length} resting. ${miles(distance(p.next))} left.</p>
      ${i>=0 && i!==null?`<p>Swapped ${name(p.next.map,p.next.column[i])} and ${name(p.next.map,p.next.column[i+1])}.</p>`:''}</article>`;
  }).join('') || '<p>Your orders, losses and swaps will be recorded here after each exchange.</p>';
}
function fullMap({s,route}) {
  return `<p><b>${miles(distance(s,route))} to safety.</b> The count follows your selected road, then the shortest way at each future fork. A longer detour adds miles.</p>
    <canvas id="whole-map" aria-label="Three forks leading to the river crossing"></canvas>
    <p>Choose a road before issuing your first order at each fork. The two numbers below a road show how many of your regiments and theirs can fight at once.</p>`;
}
function guide() {
  return `<h3>Save as many of the twelve as you can</h3>
    <p>Reach the river with at least one regiment to escape. Every survivor counts, even if resting. There is no turn limit. The enemy has endless reserves.</p>
    <h3>Each turn</h3>
    <p>The enemy acts first. At a fork, tap either road to see its distance and the pursuit you’ll face. Giving an order locks in that road until the next fork.</p>
    <p>Choose an order and how many regiments to commit from the front. Losses are exact. <b>Lost</b> is permanent. <b>Rest</b> means sitting out one exchange before returning to the back. <b>Ready</b> stays in the column. <b>Reserve</b> is beyond the fighting width of this road or engagement.</p>
    <p>After each order you may swap one neighboring pair. Read the column from top to bottom. Drag a regiment one place, tap two neighbors, or use the arrows between them. Confirm the swap or reset to try another. Resting regiments return at the back after the next exchange. Next turn’s costs assume the largest legal commitment. At forks you can compare roads before committing. Without a ready guard, any attack destroys the column.</p>
    <h3>Orders</h3>
    <p><b>Defend</b> moves one mile and sends all attackers back. You lose at least one. A larger guard can reduce losses. Four require two neighboring infantry or grenadier regiments. Commit at least two. Attack cannot exceed your commitment by more than one.</p>
    <p><b>Withdraw</b> moves two miles, three on plains. Lose one regiment per point of attack up to your exposed line. Leading cavalry shelter one on the plain unless harassed.</p>
    <p><b>Delay</b> requires cavalry first. Block one arrival and open a counterattack next turn. No consecutive delays. Commit at least one regiment per two attack.</p>
    <p><b>Counter</b> requires grenadiers first after a delay with an enemy in contact. Strike before losses. Villages hit the whole line hard, forests lightly. Passes and fords repel a unit. Elsewhere strike one for two damage.</p>
    <p><b>Obstruct</b> needs infantry or grenadiers first, pioneers second. Block one enemy arrival for each of two turns. Unavailable on plains or while already obstructed.</p>
    <h3>The pursuit</h3>
    <p>The enemy weighs continuing the attack against falling back to regroup and returning in force. Tap the red map label to inspect enemy strength and reserves.</p>
    <p>Only available orders are shown. Each travels one mile unless withdrawing or gaining a bonus when the enemy reinforces. Any extra miles carry through the next fork.</p>`;
}
function campaign() {
  return `<p>Lead as many of your twelve regiments as possible across the river. Every survivor counts.</p>
    <h3>Campaign № ${record.seed}</h3>
    <p>${storage?'Orders are saved automatically on this device.':'Storage unavailable. Your game lasts until you close this page.'}</p>
    <button class="primary" data-act="close">Continue</button>
    <button class="secondary" data-act="retry">Restart this march</button>
    <button class="secondary" data-act="new">New campaign</button>`;
}
function openPage(title,body) {
  ledger.innerHTML=`<div class="spine"><h2 id="heading">${title}</h2>
    <button data-act="close" aria-label="Close">${ico('x')}</button></div>
    <div class="pages">${body}</div>`;
  if (!ledger.open) ledger.showModal();
  ledger.scrollTop=0;
}
function losses({s}) {
  return s.lost.length ? `<ul>${s.lost.map(id=>`<li>${tile(id)} <b>${name(s.map,id)}</b></li>`).join('')}</ul>` :
    '<p>All twelve regiments are still with the column.</p>';
}
const pages = { army:['Army roll',army], losses:['Regiments lost',losses], enemy:['The pursuit',enemyLine], map:['Marching map',fullMap],
  log:['Campaign journal',historyPage], guide:['Field guide',guide], campaign:['In Good Order',campaign] };

document.addEventListener('click',e=>{
  if(e.target===ledger) {
    const r=ledger.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) ledger.close();
    return;
  }
  const button=e.target.closest('button[data-act]');
  if (!button || button.disabled) return;
  const {act,id}=button.dataset;
  if ((act==='army' && state.phase==='order' && !inspecting) || act==='return') {
    inspecting=act==='army';
    render();
    window.scrollTo(0,0);
    if (e.detail===0) document.querySelector(inspecting?'[data-act="return"]':'#tools [data-act="army"]').focus();
    return;
  }
  if (Object.hasOwn(pages,act)) {
    const [title,content]=pages[act];
    openPage(title,content(game));
    if (act==='map') overview($('whole-map'));
    return;
  }
  switch (act) {
    case 'close': return ledger.close();
    case 'new': case 'retry': {
      const seed = act==='retry'?record.seed:(record.seed+Math.floor(Math.random()*999998))%999999+1;
      if (state.phase==='end' || !state.s.turn) return update(fresh(seed));
      return openPage(act==='retry'?'Restart this march?':'Start a new march?',
        `<p>Your current campaign will be replaced.</p>
        <button class="primary" data-act="replace" data-id="${seed}">Start over</button>
        <button class="secondary" data-act="close">Cancel</button>`);
    }
    case 'replace': return update(fresh(+id));
    case 'lane': lane=+id; count=undefined; break;
    case 'order': order=id; count=undefined; break;
    case 'count': order=game.p.a.op; count=+id; break;
    case 'issue': return update(issue(record,game.p));
    case 'undo': return update(undo(record),record.entries.at(-1));
    case 'clear': exchange=-1; break;
    case 'try': case 'swap':
      exchange=exchange===+id?-1:+id;
      break;
    case 'confirm': return update(reorganize(record,exchange),{route:game.route});
    default: return;
  }
  render();
  if (e.detail===0) {
    const target=act==='try'?'swap':act;
    const selector=act==='clear'?'[data-act="confirm"]':`[data-act="${target}"][data-id="${id}"]`;
    document.querySelector(selector)?.focus();
  }
});
render();
