// The browser may take the graphics card away at any time: sleep, a driver update, a phone in the background, too many heavy tabs.
// Everything on it is gone then, so the canvases inside a host are built anew once the card answers again.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const answers = () => { const gl = document.createElement('canvas').getContext('webgl2'), ok = !!gl && !gl.isContextLost(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; };

/** Watches every canvas below `host`. lost(): the picture is gone. back(times): build it again; `times` counts the losses of the last two minutes. dead(): it will not come back. */
export function watchGraphics(host, { lost, back, dead }) {
  let live = true, busy = false; const seen = [];
  const on = async (e) => {
    e.preventDefault(); if (busy || !e.target.isConnected) return; busy = true; lost?.(); seen.push(Date.now()); const times = seen.filter((t) => Date.now() - t < 120000).length;
    for (let tries = 0; live && tries < 25 && times < 5; tries += document.hidden ? 0 : 1) { await wait(400); if (live && !document.hidden && answers()) { busy = false; back(times); return; } }
    busy = false; if (live) dead?.();
  };
  host.addEventListener('webglcontextlost', on, true); // the event does not bubble, but it can be caught on its way down
  return () => { live = false; host.removeEventListener('webglcontextlost', on, true); };
}
