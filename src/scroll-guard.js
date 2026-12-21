// On touch devices a drag that begins at a scroll limit can reach the viewport.
// Keep native momentum inside each pane and leave zoom gestures to the browser.
export function guardEdges(doc) {
  const win=doc.defaultView;
  if (!win.navigator.maxTouchPoints) return;
  let previous;
  doc.addEventListener('touchstart',event=>{
    previous=event.touches.length===1 ? event.touches[0] : null;
  },{passive:true,capture:true});
  doc.addEventListener('touchmove',event=>{
    if (event.touches.length!==1 || win.visualViewport?.scale>1) {
      previous=null;
      return;
    }
    if (!previous || !event.cancelable) return;
    const touch=event.touches[0];
    const dx=touch.clientX-previous.clientX, dy=touch.clientY-previous.clientY;
    previous=touch;
    if (!dx && !dy) return;

    const horizontal=Math.abs(dx)>Math.abs(dy);
    const pane=event.target.closest(horizontal ? '.column' : '#board-scroll, #content');
    if (pane) {
      const position=horizontal ? pane.scrollLeft : pane.scrollTop;
      const limit=horizontal ? pane.scrollWidth-pane.clientWidth : pane.scrollHeight-pane.clientHeight;
      if (limit>0 && ((horizontal ? dx : dy)>0 ? position>0 : position<limit-0.5)) return;
    }
    event.preventDefault();
  },{passive:false,capture:true});
}
