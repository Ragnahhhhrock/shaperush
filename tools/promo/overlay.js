window.__ov = (() => {
  const css = document.createElement('style');
  css.textContent = `
  #pv{position:fixed;inset:0;pointer-events:none;z-index:9999;font-family:"Audiowide",sans-serif}
  #pv .cap{position:absolute;left:0;right:0;top:50%;margin-top:-58px;padding:20px 0 22px;text-align:center;opacity:0;transition:none;background:linear-gradient(90deg,rgba(16,4,42,0),rgba(16,4,42,.62) 18%,rgba(16,4,42,.62) 82%,rgba(16,4,42,0))}
  #pv .cap b{display:block;font-size:38px;font-style:italic;letter-spacing:.03em;color:#fff3fb;text-shadow:0 0 6px #ff2d95,0 0 18px #ff2d95,3px 3px 0 #00e5ff;font-weight:400}
  #pv .cap i{display:block;font:700 19px "Rajdhani",sans-serif;font-style:normal;letter-spacing:.22em;text-transform:uppercase;color:#c9fbff;text-shadow:0 0 8px #00e5ff;margin-top:6px}
  #pv .tap{position:absolute;border-radius:50%;border:4px solid #fff;box-shadow:0 0 18px #00e5ff;opacity:0}
  #pv .end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;opacity:0;background:radial-gradient(ellipse at 50% 42%,rgba(16,4,42,.72),rgba(16,4,42,.93) 70%)}
  #pv .end .logo{transform:scale(1.18);margin-bottom:34px}
  #pv .end .url{font-size:40px;color:#ffe3f2;text-shadow:0 0 6px #ff2d95,0 0 20px #ff2d95;letter-spacing:.02em;margin-top:18px}
  #pv .end .sub{font:700 20px "Rajdhani",sans-serif;letter-spacing:.24em;text-transform:uppercase;color:#c9fbff;text-shadow:0 0 8px #00e5ff;margin-top:14px}
  #pv .end .pill{margin-top:34px;padding:14px 34px;border-radius:12px;border:2px solid #ffe3f2;background:linear-gradient(180deg,#ff9a3c,#ff2d95);color:#10042a;font-size:24px;box-shadow:0 0 24px rgba(255,45,149,.7)}
  `;
  document.head.appendChild(css);
  const pv = document.createElement('div'); pv.id = 'pv';
  pv.innerHTML = '<div class="cap"><b></b><i></i></div><div class="tap"></div><div class="end"><div class="slot"></div><div class="sub">Free · no download</div><div class="url">shaperush.me</div><div class="pill">Play now</div></div>';
  document.body.appendChild(pv);
  const logo = document.querySelector('.logo'); if (logo) pv.querySelector('.slot').appendChild(logo.cloneNode(true));
  const cap = pv.querySelector('.cap'), tap = pv.querySelector('.tap'), end = pv.querySelector('.end');
  return {
    cap(t, s, a, dy) { cap.querySelector('b').textContent = t; cap.querySelector('i').textContent = s; cap.style.opacity = a; cap.style.transform = `translateY(${dy}px) scale(${1 + (1 - a) * 0.08})`; },
    tap(p) { const r = document.querySelector('button.go').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = 30 + p * 110;
      tap.style.left = cx - d / 2 + 'px'; tap.style.top = cy - d / 2 + 'px'; tap.style.width = tap.style.height = d + 'px'; tap.style.opacity = p > 0 ? 1 - p : 0; },
    end(a, k) { end.style.opacity = a; end.querySelector('.logo').style.transform = `scale(${1.18 + 0.04 * k})`; },
  };
})();
