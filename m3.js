/* M3 flat-continuum explainer (Fano–Anderson model). Used on m3-flat-continuum.html and the Research page. */
(() => {
  // ---------- physics: one level at E=0 coupled to a continuum with leak strength G(E) ----------
  const EMIN = -30, EMAX = 30, NE = 3001, dE = (EMAX - EMIN) / (NE - 1);
  const Eg = Float64Array.from({length: NE}, (_, i) => EMIN + i * dE);
  const TMAX = 6, NT = 301;
  const cut = E => 1 / (1 + Math.exp((Math.abs(E) - 24) / 1.5));
  const ETH = -1.2, EB = 0.9, WB = 0.22;
  const MODES = {
    flat: {G: E => cut(E),
      text: 'The leak strength is the same everywhere in the window. One leak strength gives one rate Γ: the population falls as a clean exponential (a straight line on the log plot) and the window is a symmetric Lorentzian. This is M3.'},
    edge: {G: E => { if (E <= ETH) return 0; const x = (E - ETH) / (-ETH); return Math.SQRT2 * Math.sqrt(x / (1 + x)) * cut(E); },
      text: 'A threshold sits inside the window: below it the electron cannot get out. The leak rate now changes across the window, so the decay bends away from the straight line (a slow tail), the window becomes lopsided and the line moves.'},
    bump: {G: E => (0.35 + 2.2 * WB * WB / ((E - EB) ** 2 + WB * WB)) * cut(E),
      text: 'Another structure sits inside the window: the leak strength has a bump. The electron leaks out and partly comes back, so the population beats instead of falling smoothly, the window is distorted and the line moves.'}
  };
  const cache = {};
  function solve(key) {
    if (cache[key]) return cache[key];
    const G = Float64Array.from(Eg, MODES[key].G);
    // level shift: Delta(E) = (1/2pi) P int G(E')/(E-E') dE'
    const D = new Float64Array(NE);
    for (let i = 0; i < NE; i++) { let s = 0; const Ei = Eg[i];
      for (let j = 0; j < NE; j++) if (j !== i) s += G[j] / (Ei - Eg[j]);
      D[i] = s * dE / (2 * Math.PI); }
    const rho = new Float64Array(NE); let norm = 0;
    for (let i = 0; i < NE; i++) { const g = G[i] / 2, x = Eg[i] - D[i];
      rho[i] = g > 0 ? (g / Math.PI) / (x * x + g * g) : 0; norm += rho[i] * dE; }
    const P = new Float64Array(NT);
    for (let k = 0; k < NT; k++) { const t = k * TMAX / (NT - 1); let re = 0, im = 0;
      for (let i = 0; i < NE; i++) { const r = rho[i]; if (r === 0) continue; re += r * Math.cos(Eg[i] * t); im -= r * Math.sin(Eg[i] * t); }
      re *= dE / norm; im *= dE / norm; P[k] = re * re + im * im; }
    // CDF of rho on the drawn window, for sampling electron energies
    const lo = Math.round((-5 - EMIN) / dE), hi = Math.round((5 - EMIN) / dE);
    const cdf = []; let c = 0; for (let i = lo; i <= hi; i++) { c += rho[i]; cdf.push(c); }
    const G0 = MODES[key].G(0);
    return cache[key] = {G, rho, P, cdf, lo, G0};
  }

  // ---------- drawing ----------
  const host = document.querySelector('.m3[data-m3]'); if (!host) return;
  const q = s => host.querySelector(s);
  const cA = q('[data-c="A"]'), cB = q('[data-c="B"]'), cC = q('[data-c="C"]');
  const css = n => getComputedStyle(host).getPropertyValue(n).trim();
  function fit(c) { const r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
    const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); return [x, r.width, r.height]; }
  const EV = 5;   // drawn energy range -EV..EV (shared by A and B)
  const PAD = {t: 14, b: 26};
  const yOfE = (E, h) => PAD.t + (EV - E) / (2 * EV) * (h - PAD.t - PAD.b);

  function drawA(S) { if (!cA) return;
    const [x, w, h] = fit(cA); x.clearRect(0, 0, w, h);
    const L = 34, R = w - 8, mono = '11px ' + css('--f-mono');
    x.font = mono; x.fillStyle = css('--muted'); x.strokeStyle = css('--grid'); x.lineWidth = 1;
    for (let E = -4; E <= 4; E += 2) { const y = yOfE(E, h); x.beginPath(); x.moveTo(L, y); x.lineTo(R, y); x.stroke(); x.fillText((E > 0 ? '+' : '') + E, 4, y + 4); }
    x.fillText('E', 4, PAD.t + 2);
    // energy window rho(E), scaled to its max on the window
    let rmax = 0; for (let i = S.lo; i < S.lo + S.cdf.length; i++) rmax = Math.max(rmax, S.rho[i]);
    x.beginPath(); x.moveTo(L, yOfE(-EV, h));
    for (let i = S.lo; i < S.lo + S.cdf.length; i++) x.lineTo(L + 0.9 * (R - L) * S.rho[i] / rmax, yOfE(Eg[i], h));
    x.lineTo(L, yOfE(EV, h)); x.closePath(); x.globalAlpha = 0.22; x.fillStyle = css('--state'); x.fill(); x.globalAlpha = 1;
    x.strokeStyle = css('--state'); x.lineWidth = 1.2; x.stroke();
    // leak strength G(E), max 2.6
    x.beginPath(); let first = true;
    for (let i = S.lo; i < S.lo + S.cdf.length; i++) { const px = L + (R - L) * Math.min(S.G[i], 2.6) / 2.6, py = yOfE(Eg[i], h);
      first ? x.moveTo(px, py) : x.lineTo(px, py); first = false; }
    x.strokeStyle = css('--couple'); x.lineWidth = 2.2; x.stroke();
    x.fillStyle = css('--muted'); x.fillText('Γ(E), window →', L + 4, h - 8);
  }

  let parts = [];
  function drawB(S, P, t) { if (!cB) return;
    const [x, w, h] = fit(cB); x.clearRect(0, 0, w, h);
    const lx0 = 16, lx1 = Math.min(150, w * 0.3), bx = lx1 + 26;
    // continuum band shaded by leak strength
    for (let i = S.lo; i < S.lo + S.cdf.length; i += 4) { const y = yOfE(Eg[i], h);
      x.globalAlpha = 0.05 + 0.25 * Math.min(S.G[i], 2.6) / 2.6; x.fillStyle = css('--couple'); x.fillRect(bx, y - 2, w - bx - 6, 4); }
    x.globalAlpha = 1;
    x.font = '11px ' + css('--f-mono'); x.fillStyle = css('--muted'); x.fillText('continuum (darker = leaks more)', bx + 6, PAD.t + 4);
    // the state: line at E=0, glow ~ population
    const y0 = yOfE(0, h);
    x.globalAlpha = 0.15 + 0.85 * Math.sqrt(P); x.strokeStyle = css('--state'); x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(lx0, y0); x.lineTo(lx1, y0); x.stroke(); x.globalAlpha = 1; x.lineCap = 'butt';
    x.fillStyle = css('--fg'); x.font = '500 12px ' + css('--f-body'); x.fillText('2s2p', lx0, y0 - 12);
    x.fillStyle = css('--muted'); x.font = '11px ' + css('--f-mono'); x.fillText('left: ' + (100 * P).toFixed(1) + '%', lx0, y0 + 22);
    // electrons
    x.fillStyle = css('--state');
    for (const p of parts) { const y = yOfE(p.E, h), px = lx1 + p.s * (w - lx1 - 10);
      x.globalAlpha = Math.max(0, 1 - p.s); x.beginPath(); x.arc(px, y, 2.4, 0, 2 * Math.PI); x.fill(); }
    x.globalAlpha = 1;
    x.fillStyle = css('--muted'); x.fillText('t = ' + t.toFixed(2) + ' / Γ', w - 104, h - 8);
  }

  function drawC(S, k) { if (!cC) return;
    const [x, w, h] = fit(cC); x.clearRect(0, 0, w, h);
    const L = 42, R = w - 10, T = 10, B = h - 24, lmin = -3;
    const X = t => L + (R - L) * t / TMAX, Y = p => T + (B - T) * (0 - Math.log10(Math.max(p, 1e-6))) / (-lmin);
    x.font = '11px ' + css('--f-mono'); x.strokeStyle = css('--grid'); x.fillStyle = css('--muted'); x.lineWidth = 1;
    for (let e = 0; e >= lmin; e--) { const y = Y(10 ** e); x.beginPath(); x.moveTo(L, y); x.lineTo(R, y); x.stroke(); x.fillText(e === 0 ? '1' : '1e' + e, 4, y + 4); }
    for (let t = 0; t <= TMAX; t++) { const px = X(t); x.beginPath(); x.moveTo(px, T); x.lineTo(px, B); x.stroke(); x.fillText(String(t), px - 3, h - 8); }
    x.textAlign = 'right'; x.fillText('time × Γ', R - 4, B - 6); x.textAlign = 'left';
    // M3 reference with Gamma at the state's energy
    x.save(); x.beginPath(); x.rect(L, T, R - L, B - T); x.clip();
    x.setLineDash([5, 4]); x.strokeStyle = css('--ref'); x.lineWidth = 1.5; x.beginPath();
    for (let i = 0; i <= 120; i++) { const t = i * TMAX / 120, px = X(t), py = Y(Math.exp(-S.G0 * t)); i ? x.lineTo(px, py) : x.moveTo(px, py); }
    x.stroke(); x.setLineDash([]);
    // exact curve: faint full, solid up to now
    const path = (n) => { x.beginPath(); for (let i = 0; i <= n; i++) { const px = X(i * TMAX / (NT - 1)), py = Y(S.P[i]); i ? x.lineTo(px, py) : x.moveTo(px, py); } };
    x.strokeStyle = css('--state'); x.globalAlpha = 0.25; x.lineWidth = 2; path(NT - 1); x.stroke();
    x.globalAlpha = 1; x.lineWidth = 2.6; path(k); x.stroke();
    x.fillStyle = css('--state'); x.beginPath(); x.arc(X(k * TMAX / (NT - 1)), Y(S.P[k]), 4, 0, 2 * Math.PI); x.fill();
    x.restore();
  }

  // ---------- animation ----------
  let mode = 'flat', k = 0, playing = !window.matchMedia('(prefers-reduced-motion: reduce)').matches, last = 0, hold = 0, acc = 0;
  const cap = q('[data-caption]'), playBtn = q('[data-play]'), resBtn = q('[data-restart]');
  function sample(S) { const c = S.cdf, u = Math.random() * c[c.length - 1]; let a = 0, b = c.length - 1;
    while (a < b) { const m = (a + b) >> 1; c[m] < u ? a = m + 1 : b = m; } return Eg[S.lo + a]; }
  function render() { const S = solve(mode); drawA(S); drawB(S, S.P[k], k * TMAX / (NT - 1)); drawC(S, k); }
  function setMode(m) { mode = m; k = 0; parts = []; hold = 0;
    host.querySelectorAll('.mode').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    if (cap) cap.textContent = MODES[m].text; if (!playing) k = Math.round(NT * 0.4); render(); }
  function frame(ts) {
    const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
    if (playing) {
      const S = solve(mode);
      if (k < NT - 1) { acc += dt * 38; while (acc >= 1 && k < NT - 1) { acc -= 1;
          const drop = S.P[k] - S.P[k + 1]; k++;
          let n = drop * 900; while (n > 0) { if (n >= 1 || Math.random() < n) parts.push({E: sample(S), s: 0, v: 0.35 + 0.25 * Math.random()}); n -= 1; } } }
      else if ((hold += dt) > 1.6) { k = 0; hold = 0; parts = []; }
      for (const p of parts) p.s += p.v * dt; parts = parts.filter(p => p.s < 1);
    }
    render(); requestAnimationFrame(frame);
  }
  host.querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  if (playBtn) { playBtn.addEventListener('click', () => { playing = !playing; playBtn.textContent = playing ? 'pause' : 'play'; }); playBtn.textContent = playing ? 'pause' : 'play'; }
  if (resBtn) resBtn.addEventListener('click', () => { k = 0; parts = []; hold = 0; });
  setMode('flat');
  requestAnimationFrame(frame);
})();
