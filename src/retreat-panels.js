import {legalOrders,step,active,won} from '../sim/campaign.js';
import {doctrines} from '../sim/players.js';
import {ico} from './insignia.js';
import {situation} from './march-map.js';
import {button,portrait,mark} from './retreat-board.js';
import {pool,scenarios,arms,foes,roadNames,jobs,weather,nameOf,hasKit,queue,
  showCount,ids,capitalize,roadOrdinal,endTitle,planOperation} from './retreat-model.js';

const role={
  grenadiers:'Counter an attacker to reduce its strength, or launch a sortie to speed the convoy.',
  pioneers:'Build cover, demolish the road, issue tools or build a pontoon. A pioneer can also rig the bridge.',
  horse:'Scout to improve arrivals, or raid the next enemy in the column.',
  line:'Rally scattered regiments to the back of the column at strength 1. A hospital train recovers one more.',
};
const doctrine={
  Pursuer:'Seeks fast contacts and cavalry attacks. Expect fewer reinforcements at the front.',
  Methodical:'Takes longer to deploy and adds one attack. Prefers artillery and infantry.',
  Manoeuvrist:'Can bring forward one of the first four contingents. Flankers threaten detached units.',
  Opportunist:'Sends cavalry after stragglers and skirmishers against thin lines. A breach can cost a scattered regiment.',
  Cautious:'Favors intact contingents. Against prepared positions or two waiting defenders, arrives later and hits harder.',
};
const train={
  baggage:'The baggage convoy moves one extra section on plains.',
  hospital:'The hospital train gives each rally one extra regiment.',
  ordnance:'Rain adds an extra section to every detour for the ordnance train.',
};
const weatherNote={dry:'Normal marching conditions.',rain:'Rain slows artillery and weakens guns and cavalry. Fords take longer.',fog:'Fog shortens warning for non-artillery attacks and strengthens flankers.'};
const info=(title,content)=>`<article><h3>${title}</h3>${content}</article>`;
const section=(title,content)=>info(title,`<p>${content}</p>`);
const detail=(key,val)=>`<div class="kv"><span>${key}</span><b>${val}</b></div>`;
const miniatureRow=(type,label,summary)=>`<div class="illustrated">${mark(type)}<div><b>${label}</b><p>${summary}</p></div></div>`;
const line=(s,ids)=>ids.map(i=>nameOf(s,i)).join(', ')||'None';
const when=s=>s.leg===3?'River':('Road '+roadOrdinal[s.leg]);
const regimen=(s,i)=>`<button class="rollrow" data-do="unit" data-n="${i}">${mark(s.map.roster[i])}<span>${nameOf(s,i)}</span>${hasKit(s,i)?ico('equip'):''}<b>${s.strength[i]}</b>${ico('chevron-right')}</button>`;
export function groups(s,p) {
  const groups=[];
  if (p) {
    const {line,waiting,span,ferry,onDuty}=situation(p);
    groups.push(['Guard in formation',line],['Marching column',waiting],['On the bridge',span]);
    if(ferry!==undefined)groups.push(['Aboard the ferry',[ferry]]);
    for(const {op,id} of onDuty) {
      const post=s.posted.find(q=>q.id===id);
      const time=post?' · '+showCount(post.due-s.turn,'contact')+' left':'';
      groups.push([(jobs[op]??'Awaiting orders')+time,[id]]);
    }
  }
  return [...groups,['Scattered',s.scattered],['Lost',s.lost],['Safe',s.safe]].filter(([,reg])=>reg.length);
}
export function army(s,p) {
  return '<p>'+(p?'Assignments reflect your planned order. ':'')+'Each number on the right is a regiment’s strength. Tap a regiment for details.</p>'+
    groups(s,p).map(([name,reg])=>info(name,reg.map(i=>regimen(s,i)).join(''))).join('');
}
export function dossier(s,p,i) {
  const state=groups(s,p).find(([,reg])=>reg.includes(i))[0];
  const arm=s.map.roster[i];
  const list=p?.legal.filter(a=>a.unit===i || (a.op==='equip'&&a.target===i))??[];
  const ops=[...new Set(list.map(a=>a.op))];
  return `<div class="dossier">${portrait(arm)}<div><strong>${state}</strong>
  <p>Strength ${s.strength[i]}${hasKit(s,i)?' · Equipped':''}</p></div></div>
  <p>${role[arm]}</p>${hasKit(s,i)?'<p>Tools permit demolition, fieldworks and a skilled fuse party. Discarded on the first overrun.</p>':''}
  ${ops.length?info('Plan an order',`<div class="ops">${ops.map(op=>{
    const a=p.wave?planOperation(p,op):list.find(o=>o.op===op);
    return `<button data-do="select" data-n="${p.legal.indexOf(a)}">${ico(op)}${jobs[op]}</button>`;
  }).join('')}</div>`):!s.result?'<p class="muted">No individual assignment is available for this regiment on the current road.'+(p.individual?'':' Equivalent regiments use the first eligible unit in line.')+'</p>':''}
  ${button('army','Full army roll','people','outline')}`;
}
export function pursuit(s,p) {
  const {f}=p;
  const free=s.grace||s.party>=0;
  return section('The '+s.map.commander,doctrine[s.map.commander])+
    info('At this contact',detail('Contingent',foes[f.kind]+' · '+(f.id+1))+detail('Incoming attack',free?'Unopposed':f.power)+
    detail('Guard before orders',f.defence)+detail('Ready',f.ready.length+' of '+f.capacity)+
    detail('After orders',free?'Unopposed':p.log.contact.attack+' attack vs '+p.log.contact.defence+' guard')+
    '<p>Terrain, weather and existing cover are included. Your order can change both totals. The forecast shows the result.</p>')+
    info('Enemy column',s.foes.map((id,k)=>{
      const e=s.map.enemy[id];
      return `<div class="hostile ${id===f.id?'now':''}">${mark(e.kind)}<b>${k+1}. ${foes[e.kind]} ${id===f.id?'· Selected':''}</b><small>${s.hp[id]} / ${e.hp} HP</small>
      <p>Base attack ${e.force} · Interval ${e.interval}</p></div>`;
    }).join('')+'<p>The commander chooses from the first '+(s.map.commander==='Manoeuvrist'?4:3)+' units. Each lost HP reduces attack. An interval is the base number of arrivals before contact.</p>');
}
export function overview(game,p) {
  const {s,journal}=game, m=s.map;
  return section('Campaign '+m.seed,'Save at least seven of the twelve regiments and deny the enemy the bridge by turn '+m.deadline+'. Destroying the whole pursuit also clears the road for organized survivors.')+
    section(weather[m.weather]+' · '+capitalize(m.train)+' train',weatherNote[m.weather]+' '+train[m.train])+
    m.roads.map((roads,k)=>{
      const entry=journal.find(x=>x.leg===k);
      const distance=journal.findLast(x=>x.leg===k-1)?.remaining??m.loads[k];
      return info('Road '+roadOrdinal[k]+(k===s.leg&&!s.result?' · Current':''),roads.map((r,i)=>{
        const picked=entry?.order.route===i,selected=!entry&&k===s.leg&&p?.a.route===i;
        const length=picked&&s.leg===k?showCount(s.left,'section')+' left':showCount(distance+r.extra,'section');
        const option=k===s.leg&&s.route<0?p?.fronts[i]:null;
        const cls='itinerary'+(picked||selected?' current':'');
        const label=`${mark(r.type)}<span><b>${roadNames[r.type]} · ${i?'Detour':'Direct'}${picked?' · Taken':selected?' · Planned':''}</b><small>${length} · ${i?'Recover a straggler':'Deliver a battery'}</small></span>`;
        if(!option)return `<div class="${cls}">${label}</div>`;
        return `<button class="${cls}" data-do="route" data-n="${i}" aria-pressed="${selected}">${label}${ico('chevron-right')}</button>`;
      }).join(''));
    }).join('')+
    '<p>Excess movement shortens both roads at the next junction. Distances include any ground already gained.</p>'+
    info('At the river',detail('Bridge places per wave',m.bridgeWidth)+detail('Battery',s.guns?'One volley':'Empty')+
    detail('Pontoon',s.pontoon?'Ready':s.posted.some(x=>x.job==='pontoon')?'Under construction':'None')+
    detail('Fieldwork cover',s.works?showCount(s.works,'contact'):'None')+
    (s.leg<3?detail('Engineering project',s.kitSpent?'Already used':'Available'):'')+
    '<p>A battery can cover up to two missing strength when you light the fuse. A pontoon ferries one regiment per wave. A strong finish on the last road can buy an unopposed first wave.</p>')+
    button('campaign','Campaigns','map','outline');
}
export function prediction(p) {
  const {s,a,f,next,events,outcome,advance,description,following,log}=p;
  const nextWave=next.leg===3;
  const route=s.leg<3?(f.route?'A covered finish can recover one straggler.':'Finishing this road provides a battery. '):'';
  const fuse=next.party>=0&&!next.result;
  return miniatureRow(a.unit>=0?s.map.roster[a.unit]:f.type,jobs[a.op]+(a.unit>=0?' · '+nameOf(s,a.unit):''),description)+
    info(outcome,detail('This order',advance)+(p.wave?detail('Wave',p.wave.split):'')+events.map(e=>`<p>${e}</p>`).join('')+
      detail('Organized',active(s)+' before · '+active(next)+' after')+
      detail('Scattered',next.scattered.length)+detail('Lost',next.lost.length)+detail('Safe',next.safe.length)+
      detail('Orders remaining',next.map.deadline-next.turn))+
    (p.payment?info('Defence',detail('Rotate to the rear',line(s,log.defenders))+
      detail('Stay ready',line(s,log.contact.line.filter(i=>i!==s.reserve&&!log.defenders.includes(i))))+
      (p.payment.reserve?detail('Reserve committed',nameOf(s,s.reserve)):'')):'')+
    (next.result?section(endTitle(next),won(next)?'The withdrawal succeeds.':'This order ends the campaign in defeat.'):
      info('Next contact',following.map(x=>`<div class="future">${detail(roadNames[x.type],fuse?'Final wave':next.grace?'Unopposed':foes[x.kind]+' '+x.power+' vs guard '+x.defence)}
       <p>Ready · ${line(next,x.ready)}</p><p>In column · ${ids(queue(next,x))||'None'}</p></div>`).join(''))+
      section('Crossing outlook',fuse?'The last wave is forced. '+step(next,legalOrders(next)[0]).safe.length+' of 12 will reach safety.':
        (nextWave?'The guard must still light the fuse and survive a wave. ':route+' ')+
        (next.guns?'One volley in reserve. ':'No guns in reserve. ')+(next.pontoon?'The ferry is ready. ':'')+
        (nextWave?'At most '+(next.safe.length+active(next))+' can now get home.':'The bridge takes '+s.map.bridgeWidth+' regiments per wave.')))+
    button('close','Return to orders','check','outline');
}
export function recommendation(s,p,plan) {
  return miniatureRow(s.leg===3?'bridge':p.a.unit>=0?s.map.roster[p.a.unit]:p.f.type,s.leg===3?'Bridge captain':doctrines[plan],
    s.leg===3?'The captain compares the next three decisions and the final wave.':
    'Your officers compared five doctrines up to six contacts ahead. This is their preferred first order. They can be wrong.')+
    (p.individual&&!p.wave?'<p>Staff advice assumes automatic defence. You can change the defenders after previewing the order.</p>':'')+
    info(jobs[p.a.op],(p.wave?detail('Send across',p.wave.split):detail('Road',roadNames[p.f.type]))+
      (p.a.unit>=0?detail('Regiment',nameOf(s,p.a.unit)):'')+'<p>'+p.description+'</p>'+detail(p.outcome,p.advance))+
    button('adopt','Preview this order','quill','commit');
}
export function journal(game) {
  return section('Campaign '+game.s.map.seed,'Your orders are recorded on this device. Replaying the same campaign gives you the same armies and roads.')+
    (!game.journal.length?'<p>No orders issued yet.</p>':game.journal.slice().reverse().map(e=>
      info('Turn '+e.turn+' · '+jobs[e.order.op],
        `<div class="encounter">${mark(e.terrain)}${roadNames[e.terrain]}<b>${foes[e.foe]}</b>${mark(e.foe)}</div>`+(e.order.unit>=0?detail('Assigned',nameOf(game.s,e.order.unit)):'')+
        (e.order.op==='equip'?detail('Equipped',nameOf(game.s,e.order.target)):'')+
        (e.defenders?detail(e.order.defenders?'Defenders chosen':'Auto defence',line(game.s,e.defenders)):'')+
        (e.split?detail('Sent across',e.split):'')+detail(e.outcome,e.advance)+
        e.events.map(event=>'<p>'+event+'</p>').join('')+
        `<small>${e.active} organized · ${e.safe} safe</small>`)).join(''));
}
export function campaigns(game,history) {
  const s=game.s;
  return `<div class="current-run"><b>Campaign ${s.map.seed} · ${s.result?endTitle(s):when(s)}</b>
  <p>${weather[s.map.weather]} · ${capitalize(s.map.train)} train · ${s.map.commander}</p>
  <div class="actions">${button('overview','Itinerary','map','outline')}${button('restart','Restart','rotate-ccw','outline')}</div></div>
  ${button('new','Random campaign','flag','commit')}
  <form id="seed-form"><label for="seed">Play a seed from 1 to 10,000</label><div class="actions"><input required id="seed" name="seed" type="number" min="1" max="10000" step="1" inputmode="numeric" placeholder="Seed number"><button type="submit" class="outline">Choose</button></div><p id="error" role="alert"></p></form>
  ${info('Selected campaigns',scenarios.map(([n,title,note])=>`<button data-do="scenario" data-n="${n}" class="scenario"><b>${n}</b><span><strong>${title}</strong><small>${note}</small></span>${ico('chevron-right')}</button>`).join(''))}
  ${history.length?info('Recent results',history.map(r=>`<button class="scenario" data-do="scenario" data-n="${r.seed}"><b>${r.seed}</b><span>${r.win?'Victory':'Defeat'} · ${r.saved} saved · ${r.turn} turns</span>${ico('rotate-ccw')}</button>`).join('')):''}
  <p class="muted">${pool.eligible.toLocaleString('en-US')} verified starts. Seven unverified or impossible starts are excluded.</p>
  <a class="classic" href="${game.individual?'./campaign.html':'?prototype=b'}">${game.individual?'Return to the standard campaign':'Try Prototype B · Choose your defenders'}</a>
  <small>Each version keeps a separate save.</small>
  <a class="classic" href="./classic.html">Play the original Buffer Stack</a>`;
}
const fieldGuide=individual=>
  '<div class="actions">'+button('journal','Journal','book','outline')+button('campaign','Campaigns','map','outline')+'</div>'+
  miniatureRow('horse','Bring seven home','Lead twelve regiments over three roads. Get at least seven across the river and destroy the bridge by the deadline. If you eliminate every pursuer first, the organized troops escape automatically. Both endings require seven survivors.')+
  section('Choose a road','At each fork the map pulls back. Compare the distance, reward and opening attack on each road. Tap a road or a route card to preview it. To switch, pinch back out and tap the other road, or pick it in the itinerary. Your first order on a road locks it in.')+
  section('Follow the column','Retreat down the page. The enemy approaches from above in red. Each rear guard figure represents one point of strength. Several can belong to one regiment. The figures around the wagon are the regiments waiting in the column. Tap a figure to identify it or a plate to inspect the formation. The gold arrow shows the proposed move. The red trail marks the ground already covered.')+
  section('Explore the map','Pinch to zoom and drag with one finger to move across the paper. You can take over any camera movement, even during a march. Red corners mark your army from a distance. Scouting costs no turns and keeps your planned order. On a computer, use the wheel and drag, or focus the map and use the arrow keys, plus and minus, 0 for the whole map and Home to follow the army.')+
  (individual?
  section('Choose a duty','Tap a portrait to take a regiment out of line and see the remaining strength. Choose a duty or tap Return to line. Changing orders restores automatic defence.')+
  section('Choose the defenders','The shields show who will defend and rotate to the rear. Tap a shield to keep that regiment ready. Tap Ready to commit another. Match or exceed the attack, or use every defender if the attack is too strong. An existing reserve joins automatically when needed. Tap Auto defence to undo your picks.')+
  section('Look ahead','Next guard shows who will be ready after this order. At a fork, compare both possible guards. Only Issue order spends a turn and locks the road.'):
  section('Your first order','On a phone, the four keys below the map select quick orders. All orders opens the full list. The map previews each change to attack and defense. Tap the predicted outcome beside Issue order for the full forecast. Only issuing an order advances time and locks the road.'))+
  section('Keep the column moving','A regiment’s top-right number is its strength. Up to four regiments arrive from the front, three on a ford or causeway. Your assigned unit usually leaves the line. By default the rest defend in order until their strength covers the attack. Used troops rotate to the rear. You advance one section, plus one if the guard holds, plus any bonuses.')+
  section('When the line breaks','A shortfall scatters troops from the front of the waiting column. Cavalry can pick off stragglers and flankers can catch detached troops. A deep recoil can also bypass a pursuer. A deficit the column cannot cover, or fewer than four organized troops on the road, means a rout.')+
  info('Know your regiments',Object.entries(role).map(([arm,text])=>`<div class="guide-unit">${mark(arm)}<p><b>${arms[arm]}.</b> ${text}</p></div>`).join(''))+
  section('The two roads','Finish the direct road to gain one battery, with room for one at most. A longer detour recovers the first scattered regiment at strength one. Excess movement carries forward. Tap the landscape conditions or turn counter for the full itinerary.')+
  section('One project per road','Demolition delays pursuit but loses all scattered troops. Fieldworks protect upcoming contacts. Tools give strength and the ability to build or light the fuse. The pontoon needs two more road contacts after work starts. A broken flank can cost the builders.')+
  miniatureRow('bridge','The last crossing','Wave size counts all regiments crossing by bridge and ferry. You can leave the bridge empty. The weakest cross first. The strongest left behind must cover the wave. A specialist held back can neither defend nor cross. The ferry automatically takes the last regiment in the column. When the column is empty, you can use that place for one more at the front. Hold the final road contact while moving at least three sections to earn one free wave. Pressure rises every two waves.')+
  section('Leave time for the fuse','Allow at least two orders. Choose how many to send while the demolition party lights the fuse. A stored battery covers a shortage of up to two. The last wave is forced. A skilled party brings one companion, while an improvised crew uses a place for powder and escapes alone. Anyone left behind is lost. Losing the bridge is a defeat even with seven safe.')+
  section('Consult the staff','Advice compares plans from this position. You can preview the recommendation without issuing it. All campaigns are deterministic. Use the journal to see where the situation changed, then replay the same seed.');
export const guide=fieldGuide(false);
export const guardGuide=fieldGuide(true);
