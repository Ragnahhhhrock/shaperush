  window.__bot = (dt) => {
    if (typeof st === 'undefined' || st !== 'play') return;
    const B = window.__B || (window.__B = { g: null, wait: 0.4 });
    if (!B.g) {
      B.wait -= dt; if (B.wait > 0) return;
      const c = cards.filter((x) => !x.dead && x.y > H * 0.22).sort((a, b) => b.y - a.y)[0]; if (!c) return;
      const paths = ghostPath(c.k), tot = paths.reduce((a, p) => a + p.length, 0);
      B.g = { paths, tot, shown: 0, t: 0, dur: 0.42 + Math.min(0.4, tot / 180), hold: 0.1, cur: null, si: 0, pi: 0 }; return;
    }
    const g = B.g; g.t += dt;
    const want = Math.min(g.tot, Math.floor(g.tot * g.t / g.dur));
    while (g.shown < want) { const p = g.paths[g.si]; if (!p) break; if (!g.cur) { g.cur = []; ink.push(g.cur); } g.cur.push(p[g.pi++]); g.shown++; if (g.pi >= p.length) { g.si++; g.pi = 0; g.cur = null; } }
    if (g.shown >= g.tot) { g.hold -= dt; if (g.hold <= 0) { finish(); B.g = null; B.wait = 0.1 + Math.random() * 0.25; } }
  };
