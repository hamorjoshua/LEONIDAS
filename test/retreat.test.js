import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initial,legalOrders,step,won} from '../sim/campaign.js';
import {play} from '../sim/play.js';
import {adaptive} from '../sim/players.js';
import {restore,record,commit,validSeed,randomSeed,pool,draft,jobs,scenarios,starter} from '../src/retreat-model.js';
import {board} from '../src/retreat-board.js';
import {groups,dossier,prediction,overview,pursuit,journal,army} from '../src/retreat-panels.js';

const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const rows=gunzipSync(readFileSync(new URL('../sim/results/witnesses.csv.gz',import.meta.url)))
  .toString().trimEnd().split('\n').slice(1).map(r=>r.split(','));
const complete=Array.from({length:12},(_,i)=>i);
const clean=html=>assert.doesNotMatch(html,/undefined|NaN|\[object Object\]/);
function load(game) {
  const {seed,moves}=JSON.parse(JSON.stringify(record(game)));
  return restore(seed,moves);
}

test('all verified campaigns can be completed and scored through the player command path',()=>{
  let count=0;
  for (const [id,source,saved,letters] of rows) {
    const seed=Number(id);
    assert.equal(validSeed(seed),!!letters);
    if (!letters) {
      assert.ok(source==='unresolved'||source==='exhausted');
      assert.throws(()=>restore(seed));
      continue;
    }
    const game=restore(seed);
    for (const letter of letters) {
      const a=legalOrders(game.s)[alphabet.indexOf(letter)];
      commit(game,a);
    }
    assert.ok(won(game.s),'Seed '+seed);
    assert.equal(game.s.safe.length,Number(saved));
    assert.equal(game.journal.length,game.s.turn);
    count++;
  }
  assert.equal(count,pool.eligible);
  assert.equal(count,9993);
});

test('all assignments and ferry sizes preview the exact outcome before issuing and after reloading',()=>{
  const seen=new Set(), waves=new Set();
  for(const [seed] of scenarios) {
    const game=restore(seed);
    const r=play(seed,adaptive,{trace:true,horizon:seed===11?6:3});
    for (const {order} of r.moves) {
      const s=game.s;
      const copy=structuredClone(s);
      const p=draft(s,order);
      clean(overview(game,p));
      clean(pursuit(s,p));
      clean(army(s,p));
      for(const [,reg] of groups(s,p)) for(const id of reg) clean(dossier(s,p,id));
      for (const a of legalOrders(s)) {
        const other=draft(s,a);
        assert.deepEqual(other.a,a);
        assert.deepEqual(other.next,step(s,a));
        assert.deepEqual(groups(s,other).flatMap(([,ids])=>ids).sort((a,b)=>a-b),complete);
        const html=board(game,other);
        clean(html);
        clean(prediction(other));
        assert.ok(html.includes('data-op="'+a.op+'" aria-pressed="true"'));
        if (other.legal.filter(b=>a.op===b.op).length>1) {
          assert.ok(html.includes('data-n="'+other.legal.indexOf(other.a)+'" aria-pressed="true"'));
        }
        seen.add(a.op);
        if (a.op==='keep') waves.add(a.target);
      }
      assert.deepEqual(copy,s);
      commit(game,order);
      assert.deepEqual(game.s,p.next);
      assert.deepEqual(load(game),game);
    }
    clean(journal(game));
    clean(board(game,null));
    assert.deepEqual(groups(game.s,null).flatMap(([,ids])=>ids).sort((a,b)=>a-b),complete);
    assert.equal(game.s.safe.length,r.saved);
    assert.equal(won(game.s),r.win);
    if(seed===6546){
      assert.equal(r.saved,10);
      assert.equal(game.journal.filter(e=>e.order.op==='keep'&&e.order.target===0).length,2);
    }
    if(seed===48) assert.equal(r.saved,7);
    if(seed===11) assert.equal(r.saved,10);
    if(seed===4146) assert.equal(r.win,false);
  }
  assert.deepEqual([...seen].sort(),Object.keys(jobs).sort());
  assert.ok([0,1,2].every(n=>waves.has(n)));
});

test('seed choice, illegal commands, untrusted records and replay after defeat',()=>{
  for (const id of [0,1.25,null,'1',-1,10001,NaN,...pool.exclude]) assert.throws(()=>restore(id));
  for(let n=0;n<100;n++){
    const seed=randomSeed(starter);
    assert.ok(validSeed(seed)&&seed!==starter);
  }
  const move=legalOrders(initial(1))[0];
  assert.throws(()=>restore(1,[{...move,route:27}]));
  assert.throws(()=>restore(1,[{...move,op:'<p>injected</p>'}]));
  const game=restore(1,[{...move,description:'<p>injected</p>'}]);
  assert.deepEqual(record(game).moves,[move]);
  const r=play(4146,adaptive,{trace:true});
  const lost=restore(4146,r.moves.map(m=>m.order));
  assert.ok(lost.s.result && !won(lost.s));
  assert.throws(()=>commit(lost,move));
  assert.equal(restore(lost.s.map.seed).s.turn,0);
});
