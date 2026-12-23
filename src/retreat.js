import './retreat.css';
import './atlas.css';
import './guard.css';
import {guardPlan,baseOrder,toggleDefender,pickUp} from './guard-plan.js';
import {attachAtlas,animateOrder} from './atlas.js';
import {guardEdges} from './scroll-guard.js';
import {won,legalOrders,step} from '../sim/campaign.js';
import {adaptive,choose} from '../sim/players.js';
import {draft,restore,commit,record,randomSeed,validSeed,nameOf,jobs,endTitle,planOperation,same} from './retreat-model.js';
import {mast,board,button,operations,guard,resources} from './retreat-board.js';
import {ico} from './insignia.js';
import {army,dossier,pursuit,overview,prediction,recommendation,journal,campaigns,guide,guardGuide} from './retreat-panels.js';

const $=q=>document.querySelector(q);
const main=$('#game'), modal=$('#sheet'), scroller=$('#board-scroll');
guardEdges(document);
$('#mast').innerHTML=mast;
$('#close').innerHTML=ico('x');
const individual=new URLSearchParams(location.search).get('prototype')==='b';
const key=individual?'leonidas.guard.v1':'leonidas.in-good-order.v2';
let game,history=[],p,proposal,pending,focusBefore;
let resolving=false;
function notice(message) {
  $('#notice').hidden=false;
  $('#notice').textContent=message;
}
try {
  const value=localStorage.getItem(key);
  if (value) {
    const data=JSON.parse(value);
    game=restore(data.seed,data.moves,individual);
    if (Array.isArray(data.history)) history=data.history.filter(x=>x&&validSeed(x.seed)&&
      Number.isInteger(x.saved)&&x.saved>=0&&x.saved<=12&&typeof x.win==='boolean'&&
      Number.isInteger(x.turn)&&x.turn>0&&x.turn<=22).slice(0,10);
  }
} catch {
  // Leave incompatible records untouched until the next intentional action.
  notice('Cannot resume the last save. A fresh campaign is open.');
}
game??=restore(undefined,[],individual);
function save() {
  try {
    localStorage.setItem(key,JSON.stringify({...record(game),history}));
    $('#notice').hidden=true;
  } catch {notice('Device storage is unavailable. Keep this page open to continue.');}
}
function show(title,html) {
  if (!modal.open) focusBefore=document.activeElement;
  $('#heading').textContent=title;
  $('#content').innerHTML=html;
  if (!modal.open) modal.showModal();
  $('#content').scrollTop=0;
  $('#close').focus({preventScroll:true});
}
function close() {
  if (modal.open) modal.close();
  if (focusBefore?.isConnected) focusBefore.focus({preventScroll:true});
  focusBefore=null;
}
function render(requested,announce='',reason=requested?'plan':'reset') {
  const old=document.activeElement;
  const keyboard=old?.matches('button:focus-visible');
  const scroll=main.querySelector('.column')?.scrollLeft??0;
  p=individual?guardPlan(game.s,requested):draft(game.s,requested);
  main.innerHTML=board(game,p);
  attachAtlas(main,p,game.journal,dispatch,reason);
  if (requested && main.querySelector('.column')) main.querySelector('.column').scrollLeft=scroll;
  if (keyboard && old.dataset.do) {
    const target=Array.from(main.querySelectorAll('button')).find(b=>b.getClientRects().length&&b.dataset.do===old.dataset.do &&
      b.dataset.op===old.dataset.op && b.dataset.n===old.dataset.n);
    target?.focus({preventScroll:true});
  }
  const defence=p?.payment?p.payment.total+p.payment.reserve+' committed against '+p.log.contact.attack+'. ':'';
  const order=p&&p.lift===undefined?jobs[p.a.op]+'. ':'';
  $('#spoken').textContent=announce||(p?order+defence+p.description+' '+p.outcome+'. '+p.advance:endTitle(game.s));
}
function select(a,reason='plan') {
  close();
  render(a,'',reason);
}
function start(seed) {
  if (!validSeed(seed)) return;
  close();
  game=restore(seed,[],individual);
  proposal=null;
  save();
  render(null,'Campaign '+seed+' begins.');
  scroller.scrollTop=0;
}
function requestStart(seed) {
  pending=seed;
  if (!game.moves.length || game.s.result) return start(seed);
  show('Replace this campaign?',`<p>Starting campaign ${seed} will replace your current position on turn ${game.s.turn+1}. You can replay campaign ${game.s.map.seed} from the beginning.</p><div class="actions">${button('close','Keep playing',null,'outline')}${button('confirmStart','Start campaign','flag','commit')}</div>`);
}
function issue() {
  const entry=commit(game,p.a);
  if (game.s.result) {
    history.unshift({seed:game.s.map.seed,saved:game.s.safe.length,win:won(game.s),turn:game.s.turn});
    history=history.slice(0,10);
  }
  const report='Turn '+entry.turn+'. '+jobs[entry.order.op]+'. '+entry.outcome+'. '+entry.advance+'. '+entry.events.join('. ');
  save();
  close();
  resolving=true;
  scroller.scrollTop=0;
  main.classList.add('resolving');
  main.setAttribute('aria-busy','true');
  animateOrder(()=>{
    resolving=false;
    main.classList.remove('resolving');
    main.removeAttribute('aria-busy');
    const arriving=p.s.leg<3&&game.s.leg===3&&!game.s.result;
    const fork=game.s.leg<3&&game.s.route<0&&!game.s.result;
    render(null,report+(arriving?' The army has reached the river.':fork?' Choose the next road.':''),'next');
    main.classList.remove('issued');
    requestAnimationFrame(()=>main.classList.add('issued'));
  });
}
function confirmOrder() {
  const {a,s,next,outcome,events,advance}=p;
  const final=a.op==='light'&&!next.result;
  const forced=final?step(next,legalOrders(next)[0]):null;
  const message=final?`Once the fuse is lit, the last wave must follow. ${forced.safe.length} of 12 will reach safety. ${won(forced)?'The bridge will be destroyed.':'This will end in defeat.'}`:
    next.result?'This ends the campaign in defeat. '+next.safe.length+' of twelve reach safety.':
    'The lost regiments cannot rejoin the army.';
  show(final?'Light the fuse?':next.result?'Accept defeat?':'Abandon troops?',
    `<p>${message}</p><p><b>${outcome} · ${advance}</b></p>${events.map(t=>'<p>'+t+'</p>').join('')}
    <div class="actions">${button('close','Reconsider',null,'outline')}${button('confirmOrder',final?'Light fuse':'Issue anyway','flag','commit')}</div>`);
}

document.addEventListener('click',e=>{
  const el=e.target.closest('button[data-do]');
  if (!el) return;
  dispatch(el.dataset.do,Number(el.dataset.n),el.dataset.op);
});
function dispatch(action,n,op){
  if(resolving)return;
  const s=game.s;
  switch(action) {
    case 'close': return close();
    case 'orders': return show('All orders',operations(p)+guard(p)+resources(s)+button('advice','Staff advice','quill','link'));
    case 'route': return select({...baseOrder(p.a),route:n},'route');
    case 'lift': return select(pickUp(p,n));
    case 'return': return select(pickUp(p,p.lift??p.a.unit));
    case 'defend': return select(toggleDefender(p,n));
    case 'auto': return select(baseOrder(p.a));
    case 'operation': return select(planOperation(p,op));
    case 'select':
      if (p.payment?.manual && same(p.legal[n],p.a)) return close();
      return select(p.legal[n]);
    case 'issue':
      if (p.pending) return;
      if (p.a.op==='light'||(p.next.result&&!won(p.next)&&p.a.op!=='last')||(!p.next.result&&p.losses.length)) return confirmOrder();
      return issue();
    case 'confirmOrder': return issue();
    case 'army': return show('Army roll',army(s,p));
    case 'unit': return show(nameOf(s,n),dossier(s,p,n));
    case 'guide': return show('Field guide',individual?guardGuide:guide);
    case 'pursuit': return show('The pursuit',pursuit(s,p));
    case 'forecast': return show('Order forecast',prediction(p));
    case 'overview': return show('Itinerary',overview(game,p));
    case 'advice': {
      const rec=choose(s,adaptive,-1,undefined,6);
      proposal=rec.order;
      return show('Staff advice',recommendation(s,draft(s,proposal,individual),rec.plan));
    }
    case 'adopt': return select(proposal);
    case 'journal': return show('Campaign journal',journal(game));
    case 'campaign': return show('Campaigns',campaigns(game,history));
    case 'scenario': return requestStart(n);
    case 'restart': return requestStart(s.map.seed);
    case 'new': return requestStart(randomSeed(s.map.seed));
    case 'confirmStart': return start(pending);
  }
}
modal.addEventListener('click',e=>{
  if (e.target!==modal) return;
  const r=modal.getBoundingClientRect();
  if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close();
});
modal.addEventListener('submit',e=>{
  if (e.target.id!=='seed-form') return;
  e.preventDefault();
  const seed=$('#seed').valueAsNumber;
  if (!validSeed(seed)) {
    $('#error').textContent='This campaign has no verified win. Choose another seed from 1 to 10,000.';
    return;
  }
  requestStart(seed);
});
render();
