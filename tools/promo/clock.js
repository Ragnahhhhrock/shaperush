(() => {
  let T = 0; const cbs = [];
  performance.now = () => T;
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.cancelAnimationFrame = () => {};
  window.__step = (ms) => { T += ms; const l = cbs.splice(0); for (const cb of l) { try { cb(T); } catch (e) { console.error(e); } } };
  HTMLMediaElement.prototype.play = function () { return Promise.reject(new Error('silent')); };
})();
