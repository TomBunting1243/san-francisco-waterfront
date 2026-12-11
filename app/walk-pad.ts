// The pad and the scene capture their own pointers. Keeping pad intent separate
// from key state also lets a hardware key stay held when the thumb lifts.
export function attachWalkPad(pad: HTMLElement, setMotion: (forward: number, strafe: number) => void) {
  const thumb = pad.firstElementChild as HTMLElement;
  let owner: number | null = null;

  function move(event: PointerEvent) {
    if (event.pointerId !== owner) return;
    const bounds = pad.getBoundingClientRect();
    const x = event.clientX - bounds.left - bounds.width / 2;
    const y = event.clientY - bounds.top - bounds.height / 2;
    const length = Math.hypot(x, y);
    const scale = Math.min(1, bounds.width * .28 / (length || 1));
    thumb.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
    const threshold = Math.max(bounds.width * .12, length * .45);
    setMotion(Math.abs(y) > threshold ? -Math.sign(y) : 0, Math.abs(x) > threshold ? Math.sign(x) : 0);
  }

  function down(event: PointerEvent) {
    if (owner !== null || event.button !== 0) return;
    event.preventDefault();
    pad.setPointerCapture(event.pointerId);
    owner = event.pointerId;
    move(event);
  }

  function release() {
    if (owner === null) return;
    const id = owner;
    owner = null;
    setMotion(0, 0);
    thumb.style.transform = '';
    if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
  }

  function end(event: PointerEvent) {
    if (event.pointerId === owner) release();
  }
  function visibility() {
    if (document.hidden) release();
  }

  const listeners = new AbortController();
  const options = {signal: listeners.signal};
  pad.addEventListener('pointerdown', down, options);
  pad.addEventListener('pointermove', move, options);
  pad.addEventListener('pointerup', end, options);
  pad.addEventListener('pointercancel', end, options);
  pad.addEventListener('lostpointercapture', end, options);
  window.addEventListener('blur', release, options);
  document.addEventListener('visibilitychange', visibility, options);
  return () => {
    listeners.abort();
    release();
  };
}
