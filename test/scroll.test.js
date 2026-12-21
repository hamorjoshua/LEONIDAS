import test from 'node:test';
import assert from 'node:assert/strict';
import {guardEdges} from '../src/scroll-guard.js';

function gestures({vertical,horizontal,scale=1}={}) {
  const listeners={};
  guardEdges({
    defaultView:{navigator:{maxTouchPoints:5},visualViewport:{scale}},
    addEventListener(name,fn) {listeners[name]=fn;},
  });
  const target={closest:selector=>selector==='.column'?horizontal:vertical};
  const point=(clientX,clientY)=>({clientX,clientY});
  listeners.touchstart({touches:[point(0,0)]});
  return (x,y,secondFinger=false)=>{
    let blocked=false;
    const touches=[point(x,y)];
    if (secondFinger) touches.push(point(25,25));
    listeners.touchmove({target,touches,cancelable:true,preventDefault(){blocked=true;}});
    return blocked;
  };
}

test('block outward pulls only, including a reversal at a fractional scroll limit',()=>{
  const vertical={scrollTop:0,scrollHeight:1500,clientHeight:790};
  const blocked=gestures({vertical});
  assert.equal(blocked(0,10),true);
  assert.equal(blocked(0,5),false);
  vertical.scrollTop=390;
  assert.equal(blocked(0,20),false);
  assert.equal(blocked(0,-20),false);
  vertical.scrollTop=709.75;
  assert.equal(blocked(0,-30),true);
  assert.equal(blocked(0,-25),false);
});

test('short dialogs and backdrop stop drags without suppressing ordinary scroll or zoom',()=>{
  const vertical={scrollTop:0,scrollHeight:400,clientHeight:400};
  assert.equal(gestures({vertical})(0,-20),true);
  assert.equal(gestures()(0,10),true);
  vertical.scrollHeight=800;
  assert.equal(gestures({vertical})(0,-20),false);
  assert.equal(gestures({vertical})(0,0),false);
  assert.equal(gestures({vertical,scale:2})(0,20),false);
  const pinch=gestures({vertical});
  assert.equal(pinch(0,20,true),false);
  assert.equal(pinch(0,30),false);
});

test('regiment strip keeps lateral swipes and passes vertical ones to the board',()=>{
  const horizontal={scrollLeft:0,scrollWidth:360,clientWidth:280};
  const vertical={scrollTop:50,scrollHeight:1600,clientHeight:720};
  const blocked=gestures({vertical,horizontal});
  assert.equal(blocked(20,2),true);
  assert.equal(blocked(15,30),false);
  assert.equal(blocked(-20,29),false);
  horizontal.scrollLeft=80;
  assert.equal(blocked(-45,29),true);
  assert.equal(blocked(-30,28),false);
});
