import { TUTORIALS } from './data/tutorials.js';
import { PROGRAMS, CALCULATOR_OPS } from './data/programs.js';
import { runRattleSource } from './rattleEngine.js';

const state = {
  route: 'home',
  programs: PROGRAMS,
  calculatorOps: CALCULATOR_OPS,
  selectedCategory: 'All',
  searchQuery: '',
  selectedProgramId: null,
  activeTutorialId: 1,
  selectedCalcOp: 'add',
  calcHistory: [],
  buildHistory: [],
  activeResultPanel: 'program',
  lastResponse: null,
  monacoEditor: null,
  internalNavDepth: 0,
  routeCache: {},
  code: `#![targets("x86_64-linux")]

// Native Rattle example with AnTT contracts
#[total]
pub fn max_two(x: u64, y: u64) -> u64
    ensures { (x ≤ result) × (y ≤ result) × ((result ≡ x) ⊎ (result ≡ y)) }
{
    if x < y { y } else { x }
}

#[unconfined]
fn main() {
    println!("Largest: {}", max_two(44, 89));
}
`
};

// ---------------- LIO STUDIO HALFTONE DOT-MATRIX SKY + "Y O G E N D R A" GRADIENT MORPH ----------------
function sampleWordDots(word) {
  const off = document.createElement('canvas');
  off.width = 520;
  off.height = 84;
  const octx = off.getContext('2d');
  octx.clearRect(0, 0, off.width, off.height);
  octx.fillStyle = '#ffffff';
  octx.font = '800 44px "Host Grotesk", system-ui, sans-serif';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';

  // Draw each letter with generous spacing so every character is super clear
  const chars = word.split('');
  const letterSpacing = 48;
  const totalW = (chars.length - 1) * letterSpacing;
  const startX = (off.width - totalW) / 2;
  chars.forEach((ch, i) => {
    octx.fillText(ch, startX + i * letterSpacing, off.height / 2);
  });

  const img = octx.getImageData(0, 0, off.width, off.height).data;
  const pts = [];
  const sampleStep = 5;
  let minX = off.width, maxX = 0;
  for (let y = 0; y < off.height; y += sampleStep) {
    for (let x = 0; x < off.width; x += sampleStep) {
      if (img[(y * off.width + x) * 4 + 3] > 110) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        pts.push({ dx: x - off.width / 2, dy: y - off.height / 2, rawX: x });
      }
    }
  }
  const span = Math.max(1, maxX - minX);
  return pts.map((p) => ({ dx: p.dx, dy: p.dy, u: (p.rawX - minX) / span }));
}

function gradientColorAt(u, alpha = 1) {
  // Multi-stop gradient: Sprout Mint -> Cyan -> Lavender -> Warm Gold
  const stops = [
    [155, 224, 143], // #9BE08F
    [125, 249, 255], // #7DF9FF
    [216, 180, 254], // #D8B4FE
    [253, 230, 138]  // #FDE68A
  ];
  const scaled = Math.max(0, Math.min(1, u)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - i;
  const c0 = stops[i], c1 = stops[i + 1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * f);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * f);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * f);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildCloudDots(rx, ry, step = 12) {
  const pts = [];
  for (let gx = -rx; gx <= rx; gx += step) {
    for (let gy = -ry; gy <= ry; gy += step) {
      const dx = gx / rx;
      const dy = gy / ry;
      const d = dx * dx + dy * dy + 0.18 * Math.sin(gx * 0.04 + gy * 0.03);
      if (d < 0.86) {
        pts.push({ dx: gx, dy: gy, r: Math.max(1.1, (1 - d) * 4.3) });
      }
    }
  }
  return pts;
}

function initHalftoneSky() {
  const canvas = document.getElementById('halftone-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  window.addEventListener('resize', resize);
  resize();

  const wordDots = sampleWordDots('YOGENDRA');
  const clouds = [
    { x: 0.22, y: 0.25, rx: 140, ry: 82, phase: 0.0, morph: 0, touchHoldUntil: 0 },
    { x: 0.78, y: 0.22, rx: 130, ry: 72, phase: 2.1, morph: 0, touchHoldUntil: 0 },
    { x: 0.78, y: 0.72, rx: 125, ry: 66, phase: 4.2, morph: 0, touchHoldUntil: 0 }
  ].map((c) => {
    const baseDots = buildCloudDots(c.rx, c.ry, 12);
    const count = Math.max(baseDots.length, wordDots.length);
    const pairs = Array.from({ length: count }, (_, idx) => {
      const b = baseDots[idx % baseDots.length];
      const w = wordDots[idx % wordDots.length];
      return { bx: b.dx, by: b.dy, br: b.r, wx: w.dx, wy: w.dy, wu: w.u, activeInCloud: idx < baseDots.length, activeInWord: idx < wordDots.length };
    });
    return { ...c, pairs, cx: 0, cy: 0 };
  });

  const pointer = { x: -9999, y: -9999, active: false };
  const updatePointer = (x, y, isTouch = false) => {
    pointer.x = x;
    pointer.y = y;
    pointer.active = true;
    if (isTouch) {
      const now = performance.now();
      for (const c of clouds) {
        if (Math.hypot(x - c.cx, y - c.cy) < Math.max(c.rx, 160)) {
          c.touchHoldUntil = now + 2800;
        }
      }
    }
  };
  window.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY, e.pointerType === 'touch'), { passive: true });
  window.addEventListener('pointerdown', (e) => updatePointer(e.clientX, e.clientY, true), { passive: true });
  window.addEventListener('pointerleave', () => { pointer.active = false; pointer.x = -9999; pointer.y = -9999; });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = 0;

  function draw() {
    if (!reduced) t += 0.008;
    ctx.clearRect(0, 0, W, H);
    const now = performance.now();
    const wordScale = W < 540 ? 0.62 : (W < 820 ? 0.82 : 1.0);

    for (const c of clouds) {
      // Gentle balloon-like vertical float in place (no horizontal drifting across screen)
      const floatY = reduced ? 0 : Math.sin(t * 1.5 + c.phase) * 11 * (1 - c.morph * 0.7);
      const swayX = reduced ? 0 : Math.cos(t * 0.9 + c.phase) * 3 * (1 - c.morph);
      const rawCx = c.x * W + swayX;
      const rawCy = c.y * H + floatY;
      const margin = 235 * wordScale;
      c.cx = c.morph > 0.05 ? Math.max(margin, Math.min(W - margin, rawCx)) : rawCx;
      c.cy = rawCy;

      const hovered = pointer.active && Math.hypot(pointer.x - c.cx, pointer.y - c.cy) < Math.max(c.rx + 28, 165);
      const touched = now < c.touchHoldUntil;
      const targetMorph = (hovered || touched) ? 1 : 0;
      c.morph += (targetMorph - c.morph) * 0.12;
      if (Math.abs(c.morph - targetMorph) < 0.002) c.morph = targetMorph;

      const m = c.morph;
      for (const p of c.pairs) {
        const px = c.cx + p.bx * (1 - m) + (p.wx * wordScale) * m;
        const py = c.cy + p.by * (1 - m) + (p.wy * wordScale) * m;
        const rCloud = p.activeInCloud ? p.br : 0;
        const rWord = p.activeInWord ? (W < 540 ? 2.0 : 2.55) : 0;
        const r = rCloud * (1 - m) + rWord * m;
        if (r < 0.35) continue;

        ctx.fillStyle = m > 0.2
          ? gradientColorAt(p.wu, (0.86 + 0.14 * m).toFixed(2))
          : 'rgba(244, 243, 238, 0.82)';
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (state.route === 'home') {
      const step = 14;
      const cx = W * 0.5, cy = H * 0.44, rad = Math.min(W, H) * 0.22;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      for (let gx = Math.floor((cx - rad) / step) * step; gx <= cx + rad; gx += step) {
        for (let gy = Math.floor((cy - rad) / step) * step; gy <= cy + rad; gy += step) {
          const dist = Math.hypot(gx - cx, gy - cy) / rad;
          if (dist < 1) {
            const r = (1 - dist) * 2.5;
            if (r > 0.5) {
              ctx.beginPath();
              ctx.arc(gx, gy, r, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
}

// ---------------- WATER BALLOON BURST EFFECT ----------------
function triggerWaterBalloonBurst(btn, onDone) {
  if (!btn || btn.classList.contains('bursting')) { onDone(); return; }
  const rect = btn.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  btn.classList.add('bursting');

  // Expanding water splash ring
  const ring = document.createElement('div');
  ring.className = 'splash-ring';
  ring.style.left = `${cx}px`;
  ring.style.top = `${cy}px`;
  ring.style.width = `${Math.max(rect.width, 60)}px`;
  ring.style.height = `${Math.max(rect.width, 60)}px`;
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), 460);

  // 22 physics-driven water droplets bursting outward
  const palette = ['#ffffff', '#7df9ff', '#9be08f', '#bde0fe', '#d8b4fe'];
  const drops = [];
  for (let i = 0; i < 22; i++) {
    const el = document.createElement('div');
    el.className = 'water-drop';
    const size = 6 + Math.random() * 9;
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.background = palette[i % palette.length];
    document.body.appendChild(el);

    const angle = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.35;
    const speed = 4.5 + Math.random() * 7.5;
    drops.push({
      el, x: cx, y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2.2,
      life: 1, rot: (angle * 180) / Math.PI
    });
  }

  function stepDrops() {
    let alive = false;
    for (const d of drops) {
      d.x += d.vx;
      d.y += d.vy;
      d.vy += 0.34; // gravity
      d.life -= 0.042;
      if (d.life > 0) {
        alive = true;
        d.el.style.left = `${d.x}px`;
        d.el.style.top = `${d.y}px`;
        d.el.style.opacity = d.life.toFixed(2);
        d.el.style.transform = `translate(-50%, -50%) rotate(${d.rot}deg) scale(${d.life.toFixed(2)})`;
      } else if (d.el.parentNode) {
        d.el.remove();
      }
    }
    if (alive) requestAnimationFrame(stepDrops);
  }
  requestAnimationFrame(stepDrops);

  setTimeout(() => {
    btn.classList.remove('bursting');
    onDone();
  }, 310);
}

// ---------------- HISTORY API SPA ROUTER (Back / Forward / State Preservation) ----------------
const VALID_ROUTES = ['home', 'learn', 'compiler', 'calculator', 'programs', 'datastructures', 'verification', 'performance', 'docs'];

function parseRouteFromLocation() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').split('?')[0].toLowerCase();
  return VALID_ROUTES.includes(raw) ? raw : 'home';
}

function captureCurrentPageState() {
  const snap = {
    route: state.route,
    scrollY: window.scrollY || 0,
    selectedCategory: state.selectedCategory,
    searchQuery: state.searchQuery,
    selectedProgramId: state.selectedProgramId,
    activeTutorialId: state.activeTutorialId,
    activeResultPanel: state.activeResultPanel,
    selectedCalcOp: state.selectedCalcOp
  };
  state.routeCache[state.route] = snap;
  return snap;
}

function renderRouteView(target, restoreSnap = null) {
  state.route = target;

  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${target}`));
  document.querySelectorAll('[data-route]').forEach((b) => {
    if (b.tagName === 'BUTTON' && !b.classList.contains('balloon-btn')) {
      b.classList.toggle('active', b.dataset.route === target);
    }
  });
  document.getElementById('mobile-drawer').classList.remove('open');
  document.querySelector('.navbar')?.classList.remove('nav-hidden');

  // Restore saved UI state when navigating via Back/Forward
  const snap = restoreSnap || state.routeCache[target];
  if (snap) {
    if (target === 'programs') {
      state.selectedCategory = snap.selectedCategory || 'All';
      state.searchQuery = snap.searchQuery || '';
      const searchEl = document.getElementById('prog-search');
      if (searchEl) searchEl.value = state.searchQuery;
      renderPrograms();
      if (snap.selectedProgramId) showProgramDetail(snap.selectedProgramId, false);
      else document.getElementById('prog-detail-wrap').style.display = 'none';
    } else if (target === 'learn' && snap.activeTutorialId) {
      renderTutorials(snap.activeTutorialId);
    } else if (target === 'compiler' && snap.activeResultPanel) {
      selectResultPanel(snap.activeResultPanel);
    } else if (target === 'calculator' && snap.selectedCalcOp) {
      state.selectedCalcOp = snap.selectedCalcOp;
      renderCalculator();
    }
  }

  if (target === 'compiler' && state.monacoEditor) {
    setTimeout(() => state.monacoEditor.layout(), 50);
  }
  if (target === 'performance') refreshTelemetry();

  const targetScrollY = restoreSnap ? (restoreSnap.scrollY || 0) : 0;
  requestAnimationFrame(() => window.scrollTo({ top: targetScrollY, behavior: 'instant' }));
}

function setRoute(route, { push = true, restoreSnap = null } = {}) {
  const target = VALID_ROUTES.includes(route) ? route : 'home';

  if (push) {
    if (target === state.route) {
      document.getElementById('mobile-drawer').classList.remove('open');
  document.querySelector('.navbar')?.classList.remove('nav-hidden');
      return;
    }
    // Save current page state into the current history entry before pushing next
    const prevSnap = captureCurrentPageState();
    try { history.replaceState(prevSnap, '', `#${state.route}`); } catch {}

    state.internalNavDepth += 1;
    const nextSnap = { route: target, scrollY: 0 };
    try { history.pushState(nextSnap, '', `#${target}`); } catch { window.location.hash = target; }
  }

  renderRouteView(target, restoreSnap);
}

// Handle browser Back & Forward buttons cleanly without ever closing the site
window.addEventListener('popstate', (e) => {
  const snap = e.state && VALID_ROUTES.includes(e.state.route) ? e.state : null;
  const target = snap ? snap.route : parseRouteFromLocation();
  if (state.internalNavDepth > 0) state.internalNavDepth -= 1;
  renderRouteView(target, snap || state.routeCache[target] || { route: target, scrollY: 0 });
});

document.addEventListener('click', (e) => {
  // Handle in-app Back button
  const backBtn = e.target.closest('[data-back]');
  if (backBtn) {
    e.preventDefault();
    if (state.internalNavDepth > 0) history.back();
    else setRoute('home', { push: true });
    return;
  }

  // Never hijack external links
  const link = e.target.closest('a[href]');
  if (link && /^https?:\/\//i.test(link.getAttribute('href'))) return;

  const el = e.target.closest('[data-route]');
  if (el) {
    e.preventDefault();
    const dest = el.dataset.route;
    if (el.dataset.balloon === 'true') {
      triggerWaterBalloonBurst(el, () => setRoute(dest, { push: true }));
    } else {
      setRoute(dest, { push: true });
    }
  }
});
document.getElementById('hamburger').addEventListener('click', () => {
  document.getElementById('mobile-drawer').classList.toggle('open');
});

// ---------------- CLIENT-SIDE METRICS ----------------
function recordRun(action, crateName, res) {
  state.buildHistory.unshift({
    timestamp: new Date().toISOString(),
    action,
    crateName,
    buildType: action === 'verify' ? 'proved' : 'browser-ast',
    status: res.status,
    compilationMs: res.timings?.compilationMs ?? null,
    executionMs: res.timings?.executionMs ?? null,
    totalRequestMs: res.timings?.totalRequestMs ?? 0
  });
  if (state.buildHistory.length > 100) state.buildHistory.pop();
  refreshTelemetry();
}

// ---------------- MONACO IDE (Single-File Clean Editor) ----------------
function initEditor() {
  const host = document.getElementById('monaco-host');
  const mountFallback = () => {
    host.innerHTML = `<textarea class="fallback-editor" id="fallback-textarea" spellcheck="false"></textarea>`;
    const ta = document.getElementById('fallback-textarea');
    ta.value = state.code;
    ta.addEventListener('input', () => { state.code = ta.value; });
  };

  if (typeof window.require !== 'function') {
    mountFallback();
    return;
  }

  window.require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.52.2/min/vs' } });
  window.require(['vs/editor/editor.main'], () => {
    monaco.languages.register({ id: 'rattle' });
    monaco.languages.setMonarchTokensProvider('rattle', {
      keywords: [
        'fn', 'pub', 'let', 'mut', 'if', 'else', 'while', 'for', 'in', 'loop', 'return',
        'struct', 'enum', 'impl', 'trait', 'use', 'mod', 'match', 'const', 'type', 'where',
        'unsafe', 'async', 'await', 'pin', 'as', 'ref', 'move', 'break', 'continue',
        'requires', 'ensures', 'always', 'ghost', 'prove', 'abbrev', 'from', 'record', 'elim'
      ],
      typeKeywords: ['u8', 'u16', 'u32', 'u64', 'usize', 'i8', 'i16', 'i32', 'i64', 'isize', 'f32', 'f64', 'bool', 'char', 'str', 'String', 'Vec', 'Box', 'Option', 'Result', 'Self', 'Drop', 'Copy', 'Clone', 'Model'],
      tokenizer: {
        root: [
          [/\/\/.*$/, 'comment'],
          [/--.*$/, 'comment'],
          [/#!?\[[^\]]*\]/, 'annotation'],
          [/"([^"\\]|\\.)*"/, 'string'],
          [/[≡×⊎→≤≥≢ℕℤ⊤⊥λ]/, 'operator'],
          [/\b\d+(\.\d+)?\b/, 'number'],
          [/[a-zA-Z_][\w]*/, {
            cases: { '@keywords': 'keyword', '@typeKeywords': 'type', '@default': 'identifier' }
          }]
        ]
      }
    });

    monaco.editor.defineTheme('lio-cobalt', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '9BE08F', fontStyle: 'bold' },
        { token: 'type', foreground: 'BDE0FE' },
        { token: 'annotation', foreground: 'F7D794' },
        { token: 'comment', foreground: '8AA9D6', fontStyle: 'italic' },
        { token: 'string', foreground: 'F4F3EE' },
        { token: 'operator', foreground: '9BE08F', fontStyle: 'bold' }
      ],
      colors: {
        'editor.background': '#09162e',
        'editor.lineHighlightBackground': '#11254a',
        'editorLineNumber.foreground': '#5f82b8'
      }
    });

    state.monacoEditor = monaco.editor.create(host, {
      value: state.code,
      language: 'rattle',
      theme: 'lio-cobalt',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: 14.5,
      minimap: { enabled: false },
      automaticLayout: true,
      scrollBeyondLastLine: false,
      padding: { top: 14 }
    });

    state.monacoEditor.onDidChangeModelContent(() => {
      state.code = state.monacoEditor.getValue();
    });
  }, mountFallback);
}

function setEditorCode(code) {
  state.code = code;
  if (state.monacoEditor) {
    state.monacoEditor.setValue(code);
  } else {
    const ta = document.getElementById('fallback-textarea');
    if (ta) ta.value = code;
  }
}

function selectResultPanel(panel) {
  state.activeResultPanel = panel;
  document.querySelectorAll('.result-tab').forEach((t) => t.classList.toggle('active', t.dataset.panel === panel));
  renderResultPanel();
}

function renderResultPanel() {
  const el = document.getElementById('ide-result-body');
  const r = state.lastResponse;
  if (!r) {
    el.textContent = 'Ready. Click "Compile & run" to execute your Rattle code in real time.';
    return;
  }
  const p = state.activeResultPanel;
  if (p === 'compiler') {
    el.textContent = `Status:  ${r.status.toUpperCase()}\nEngine:  ${r.engine}\nDialect: ${r.dialect || 'Auto'}\n\n${r.compilerOutput || ''}`;
  } else if (p === 'program') {
    el.textContent = r.ok ? r.programOutput : `(${r.status})\n${(r.errors || []).join('\n')}`;
  } else if (p === 'verification') {
    const v = r.verification || {};
    const lines = (v.clauses || []).map((c) => `  [${c.passed ? 'PASS' : 'FAIL'}] ${c.fn} :: ${c.kind} { ${c.clause} } — ${c.note}`).join('\n');
    el.textContent = `Checked: ${v.checked ? 'Yes' : 'No'}\nStatus:  ${v.status}\nSummary: ${v.message}${lines ? '\n\nObligations:\n' + lines : ''}`;
  } else if (p === 'performance') {
    const t = r.timings || {};
    el.textContent = `Lexer:       ${t.lexMs ?? '—'} ms\nParser:      ${t.parseMs ?? '—'} ms\nCompile:     ${t.compilationMs ?? '—'} ms\nExecution:   ${t.executionMs ?? '—'} ms\nTotal:       ${t.totalRequestMs ?? '—'} ms`;
  } else if (p === 'errors') {
    el.textContent = r.errors?.length ? r.errors.join('\n\n') : '0 errors, 0 warnings.';
  }
}

function runIdeAction(mode) {
  const res = runRattleSource(state.code, { mode });
  state.lastResponse = res;
  recordRun(mode, 'playground', res);
  if (!res.ok) selectResultPanel('errors');
  else if (mode === 'compile') selectResultPanel('compiler');
  else if (mode === 'verify') selectResultPanel('verification');
  else selectResultPanel('program');
}

// ---------------- CALCULATOR ----------------
function renderCalculator() {
  const opsEl = document.getElementById('calc-ops');
  opsEl.innerHTML = state.calculatorOps.map((op) => `
    <button class="calc-btn ${op.id === state.selectedCalcOp ? 'selected' : ''}" data-op="${op.id}" title="${op.name}">${op.symbol}</button>
  `).join('');
  const curOp = state.calculatorOps.find((o) => o.id === state.selectedCalcOp) || state.calculatorOps[0];
  if (!curOp) return;
  document.getElementById('calc-op-label').textContent = `${curOp.name} (${curOp.symbol}) · ${curOp.dialect}`;
  document.getElementById('calc-b-wrap').style.opacity = curOp.arity === 1 ? '0.35' : '1';
  document.getElementById('calc-b').disabled = curOp.arity === 1;
  updateCalcPreview();
}

function updateCalcPreview() {
  const curOp = state.calculatorOps.find((o) => o.id === state.selectedCalcOp);
  if (!curOp) return;
  const a = document.getElementById('calc-a').value.trim() || '0';
  const b = document.getElementById('calc-b').value.trim() || '0';
  document.getElementById('calc-source-view').textContent = curOp.template.replaceAll('{{A}}', a).replaceAll('{{B}}', b);
}

function executeCalculator() {
  const curOp = state.calculatorOps.find((o) => o.id === state.selectedCalcOp);
  if (!curOp) return;
  const a = document.getElementById('calc-a').value.trim();
  const b = document.getElementById('calc-b').value.trim() || '0';
  const disp = document.getElementById('calc-display');
  const timingEl = document.getElementById('calc-timing');
  const outEl = document.getElementById('calc-output-view');

  if (!/^-?\d+(\.\d+)?$/.test(a) || (curOp.arity === 2 && !/^-?\d+(\.\d+)?$/.test(b))) {
    disp.textContent = 'Invalid number';
    outEl.textContent = 'Enter valid numeric operands.';
    return;
  }

  const source = curOp.template.replaceAll('{{A}}', a).replaceAll('{{B}}', b);
  document.getElementById('calc-source-view').textContent = source;

  const res = runRattleSource(source, { mode: 'run' });
  recordRun('calc', `calc_${curOp.id}`, res);

  if (res.ok) {
    const val = res.programOutput.trim();
    disp.textContent = val;
    timingEl.textContent = `Compile: ${res.timings.compilationMs} ms · Exec: ${res.timings.executionMs} ms`;
    outEl.textContent = `${res.compilerOutput}\n\nOutput:\n${val}\n\nContracts:\n${res.verification.message}`;
  } else {
    disp.textContent = 'Error';
    timingEl.textContent = `Total: ${res.timings.totalRequestMs} ms`;
    outEl.textContent = res.errors.join('\n');
  }

  state.calcHistory.unshift({
    time: new Date().toLocaleTimeString(),
    op: curOp.symbol,
    a, b: curOp.arity === 1 ? '' : b,
    output: res.ok ? res.programOutput.trim() : res.errors[0]
  });
  document.getElementById('calc-history').innerHTML = state.calcHistory.slice(0, 8).map((h) =>
    `<div style="padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.16);">[${h.time}] ${h.b ? `${h.a} ${h.op} ${h.b}` : `${h.op}(${h.a})`} = <strong>${escapeHtml(h.output)}</strong></div>`
  ).join('');
}

// ---------------- 72 PROGRAMS & DATA STRUCTURES ----------------
function renderPrograms() {
  const cats = ['All', 'Basic', 'Number Programs', 'Loops', 'Arrays', 'Data Structures', 'Advanced'];
  document.getElementById('prog-cats').innerHTML = cats.map((c) => `
    <button class="chip ${c === state.selectedCategory ? 'active' : ''}" data-cat="${c}">${c}</button>
  `).join('');

  const q = state.searchQuery.toLowerCase();
  const list = state.programs.filter((p) => {
    const matchCat = state.selectedCategory === 'All' || p.category === state.selectedCategory;
    const matchQ = !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.code.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  document.getElementById('prog-grid').innerHTML = list.map((p) => `
    <div class="prog-card" data-prog-id="${p.id}">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:8px;">
          <span class="badge">#${String(p.id).padStart(2, '0')} · ${p.category}</span>
          <span class="badge">${p.dialect}</span>
        </div>
        <h3 style="font-size:1.08rem;font-weight:600;margin-bottom:6px;">${p.title}</h3>
        <p style="font-size:0.9rem;color:rgba(255,255,255,0.88);line-height:1.55;">${p.description}</p>
      </div>
      <div class="mono" style="font-size:0.82rem;color:rgba(255,255,255,0.75);">${p.file}</div>
    </div>
  `).join('');

  const dsList = state.programs.filter((p) => p.category === 'Data Structures' || p.id === 71 || p.id === 72);
  document.getElementById('ds-grid').innerHTML = dsList.map((p) => `
    <div class="prog-card" data-open-ide="${p.id}">
      <div>
        <span class="badge">${p.dialect}</span>
        <h3 style="font-size:1.08rem;font-weight:600;margin:8px 0 6px;">${p.title}</h3>
        <p style="font-size:0.9rem;color:rgba(255,255,255,0.88);line-height:1.55;">${p.description}</p>
      </div>
      <button class="btn-secondary" style="width:100%;">Open &amp; run in compiler</button>
    </div>
  `).join('');
}

function showProgramDetail(id, scrollInto = true) {
  const p = state.programs.find((x) => x.id === Number(id));
  if (!p) return;
  state.selectedProgramId = p.id;
  const wrap = document.getElementById('prog-detail-wrap');
  wrap.style.display = 'block';
  wrap.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:start;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <span class="badge">#${p.id} · ${p.category} · ${p.difficulty} · ${p.dialect}</span>
          <h2 style="font-size:1.45rem;font-weight:600;letter-spacing:-0.02em;margin-top:8px;">${p.title}</h2>
          <p style="font-size:0.84rem;color:rgba(244,243,238,0.8);margin-top:4px;">${p.description}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn-primary" id="pd-run">Run now</button>
          <button class="btn-secondary" id="pd-open-ide">Edit in compiler</button>
          <button class="btn-secondary" id="pd-close">Close</button>
        </div>
      </div>
      <div class="grid-2">
        <div>
          <div style="font-size:0.74rem;color:rgba(244,243,238,0.68);margin-bottom:6px;">Native Rattle source (${p.file})</div>
          <pre class="code-block">${escapeHtml(p.code)}</pre>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <div style="font-size:0.74rem;color:rgba(244,243,238,0.68);margin-bottom:6px;">Live execution output</div>
            <pre class="code-block" id="pd-live-out"></pre>
          </div>
          <div>
            <div style="font-size:0.74rem;color:rgba(244,243,238,0.68);margin-bottom:6px;">Explanation</div>
            <div style="font-size:0.82rem;line-height:1.6;color:rgba(244,243,238,0.84);">${escapeHtml(p.explanation)}</div>
          </div>
        </div>
      </div>
    </div>
  `;
  if (scrollInto) wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const runNow = () => {
    const out = document.getElementById('pd-live-out');
    const r = runRattleSource(p.code, { mode: 'run' });
    recordRun('program', p.slug, r);
    out.textContent = r.ok
      ? `${r.programOutput.trim()}\n\n[Compile: ${r.timings.compilationMs} ms · Exec: ${r.timings.executionMs} ms · ${r.verification.message}]`
      : `Error (${r.status}):\n${r.errors.join('\n')}`;
  };
  document.getElementById('pd-close').onclick = () => { state.selectedProgramId = null; wrap.style.display = 'none'; };
  document.getElementById('pd-open-ide').onclick = () => { setEditorCode(p.code); setRoute('compiler'); runIdeAction('run'); };
  document.getElementById('pd-run').onclick = runNow;
  runNow();
}

// ---------------- VERIFICATION & TUTORIALS ----------------
function renderVerification() {
  const verifiedProgs = state.programs.filter((p) => p.dialect === 'Plain Rattle').slice(0, 6);
  document.getElementById('verif-cards').innerHTML = verifiedProgs.map((p) => `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span class="badge">${p.title}</span>
        <button class="btn-secondary" data-verif-id="${p.id}">Open &amp; verify</button>
      </div>
      <p style="font-size:0.9rem;color:rgba(255,255,255,0.88);margin-bottom:10px;">${p.explanation}</p>
      <pre class="code-block">${escapeHtml(p.code)}</pre>
    </div>
  `).join('');
}

function renderTutorials(activeId = 1) {
  state.activeTutorialId = activeId;
  document.getElementById('tut-list').innerHTML = TUTORIALS.map((t) => `
    <button class="tut-item ${t.id === activeId ? 'active' : ''}" data-tut="${t.id}">
      <span class="mono" style="opacity:0.6;margin-right:6px;">${String(t.id).padStart(2, '0')}</span>${t.title}
    </button>
  `).join('');

  const cur = TUTORIALS.find((t) => t.id === activeId) || TUTORIALS[0];
  document.getElementById('tut-content').innerHTML = `
    <span class="badge">Lesson ${cur.id} of ${TUTORIALS.length} · ${cur.level}</span>
    <h2 style="font-size:1.65rem;font-weight:600;margin:10px 0 12px;">${cur.title}</h2>
    <p style="font-size:1rem;color:#ffffff;margin-bottom:12px;line-height:1.6;">${escapeHtml(cur.summary)}</p>
    <p style="font-size:0.95rem;color:rgba(255,255,255,0.9);line-height:1.7;margin-bottom:16px;">${escapeHtml(cur.body)}</p>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
      <span style="font-size:0.86rem;color:rgba(255,255,255,0.82);">Example code</span>
      <button class="btn-secondary" id="tut-load-ide">Load in compiler</button>
    </div>
    <pre class="code-block">${escapeHtml(cur.code)}</pre>
  `;
  document.getElementById('tut-load-ide').onclick = () => { setEditorCode(cur.code); setRoute('compiler'); };
}

// ---------------- TELEMETRY & DOCS ----------------
function refreshTelemetry() {
  const completed = state.buildHistory.filter((h) => typeof h.compilationMs === 'number');
  const times = completed.map((h) => h.compilationMs);
  const fastest = times.length ? Math.min(...times) : null;
  const slowest = times.length ? Math.max(...times) : null;
  const avg = times.length ? Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(3)) : null;

  const kpiB = document.getElementById('home-kpi-builds');
  const kpiF = document.getElementById('home-kpi-fast');
  if (kpiB) kpiB.textContent = String(completed.length);
  if (kpiF) kpiF.textContent = avg != null ? `${avg} ms` : '<1 ms';

  document.getElementById('perf-kpis').innerHTML = `
    <div class="kpi"><div class="label">Measured runs</div><div class="val">${completed.length}</div></div>
    <div class="kpi"><div class="label">Fastest compile</div><div class="val">${fastest != null ? fastest + ' ms' : '—'}</div></div>
    <div class="kpi"><div class="label">Average compile</div><div class="val">${avg != null ? avg + ' ms' : '—'}</div></div>
    <div class="kpi"><div class="label">Slowest compile</div><div class="val">${slowest != null ? slowest + ' ms' : '—'}</div></div>
  `;

  const chartEl = document.getElementById('perf-chart');
  const measured = completed.slice(0, 12).reverse();
  if (measured.length === 0) {
    chartEl.innerHTML = `<div style="font-size:0.8rem;color:rgba(244,243,238,0.72);padding:16px 0;">Run any program in the Compiler, Calculator, or Program library to record live timings.</div>`;
  } else {
    const maxV = Math.max(...measured.map((m) => m.compilationMs), 0.1);
    chartEl.innerHTML = `<svg viewBox="0 0 600 160" style="width:100%;height:160px;">
      ${measured.map((m, idx) => {
        const h = Math.max(10, (m.compilationMs / maxV) * 115);
        const x = idx * 48 + 16;
        return `<rect x="${x}" y="${138 - h}" width="32" height="${h}" rx="8" fill="#f4f3ee" opacity="0.88"></rect>
                <text x="${x + 16}" y="154" fill="#f4f3ee" font-size="9" text-anchor="middle">${m.compilationMs}ms</text>`;
      }).join('')}
    </svg>`;
  }

  const rows = state.buildHistory.slice(0, 20);
  document.getElementById('perf-history-table').innerHTML = `
    <thead><tr><th>Time</th><th>Action</th><th>Crate</th><th>Status</th><th>Compile</th><th>Exec</th><th>Total</th></tr></thead>
    <tbody>
      ${rows.length ? rows.map((r) => `
        <tr>
          <td class="mono">${new Date(r.timestamp).toLocaleTimeString()}</td>
          <td>${r.action}</td>
          <td class="mono">${r.crateName}</td>
          <td class="mono">${r.status}</td>
          <td class="mono">${r.compilationMs != null ? r.compilationMs + ' ms' : '—'}</td>
          <td class="mono">${r.executionMs != null ? r.executionMs + ' ms' : '—'}</td>
          <td class="mono">${r.totalRequestMs} ms</td>
        </tr>`).join('') : '<tr><td colspan="7">No runs recorded yet.</td></tr>'}
    </tbody>
  `;

  document.getElementById('docs-security-notice').textContent =
    'Static GitHub Pages mode: All 72 Rattle programs, the calculator, and the compiler studio execute 100% locally in your browser using the Rattle.dev AST engine and contract checker — zero backend server and zero API keys.';
  document.getElementById('docs-grid').innerHTML = `
    <div class="card">
      <h3 style="font-size:0.96rem;font-weight:600;margin-bottom:10px;">Repository &amp; engine</h3>
      <div class="mono" style="font-size:0.78rem;line-height:1.85;color:rgba(244,243,238,0.85);">
        Upstream: https://github.com/anthropics/rattle<br/>
        Commit: 3237c1496 Initial release<br/>
        License: Apache-2.0 (Copyright 2026 Anthropic PBC)<br/>
        Runtime: Rattle.dev Client-Side AST &amp; Contract Engine<br/>
        Hosting: 100% Static (GitHub Pages ready)
      </div>
    </div>
    <div class="card">
      <h3 style="font-size:0.96rem;font-weight:600;margin-bottom:10px;">Deploy to GitHub Pages</h3>
      <pre class="code-block">git init
git add index.html styles.css app.js rattleEngine.js data/
git commit -m "Deploy Rattle.dev"
git branch -M main
git push -u origin main
# Repo Settings -> Pages -> Branch: main / (root)</pre>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------------- BOOT ----------------
function boot() {
  initHalftoneSky();
  initEditor();
  renderTutorials(1);
  renderPrograms();
  renderCalculator();
  renderVerification();
  refreshTelemetry();

  document.getElementById('result-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.result-tab');
    if (btn) selectResultPanel(btn.dataset.panel);
  });

  document.getElementById('btn-compile').onclick = () => runIdeAction('compile');
  document.getElementById('btn-compile-run').onclick = () => runIdeAction('run');
  document.getElementById('btn-verify').onclick = () => runIdeAction('verify');
  document.getElementById('btn-reset').onclick = () => setEditorCode(`#![dialect(Rust)]\n\nfn main() {\n    println!("Hello, Rattle!");\n}\n`);
  document.getElementById('ide-copy').onclick = () => navigator.clipboard?.writeText(state.code);
  document.getElementById('ide-download').onclick = () => {
    const blob = new Blob([state.code], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'main.rt'; a.click();
  };
  document.getElementById('ide-upload').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) setEditorCode(await file.text());
  });

  document.getElementById('calc-ops').addEventListener('click', (e) => {
    const btn = e.target.closest('.calc-btn');
    if (!btn) return;
    state.selectedCalcOp = btn.dataset.op;
    renderCalculator();
  });
  document.getElementById('calc-a').addEventListener('input', updateCalcPreview);
  document.getElementById('calc-b').addEventListener('input', updateCalcPreview);
  document.getElementById('calc-exec').onclick = executeCalculator;
  document.getElementById('calc-clear').onclick = () => {
    document.getElementById('calc-a').value = '';
    document.getElementById('calc-b').value = '';
    document.getElementById('calc-display').textContent = '—';
    updateCalcPreview();
  };
  document.getElementById('calc-copy').onclick = () => navigator.clipboard?.writeText(document.getElementById('calc-source-view').textContent);
  document.getElementById('calc-open-ide').onclick = () => {
    setEditorCode(document.getElementById('calc-source-view').textContent);
    setRoute('compiler');
    runIdeAction('run');
  };

  document.getElementById('prog-cats').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.selectedCategory = chip.dataset.cat;
    renderPrograms();
  });
  document.getElementById('prog-search').addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderPrograms();
  });
  document.getElementById('prog-grid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-prog-id]');
    if (card) showProgramDetail(card.dataset.progId);
  });
  document.getElementById('ds-grid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-open-ide]');
    if (!card) return;
    const p = state.programs.find((x) => x.id === Number(card.dataset.openIde));
    if (p) { setEditorCode(p.code); setRoute('compiler'); runIdeAction('run'); }
  });
  document.getElementById('verif-cards').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-verif-id]');
    if (!btn) return;
    const p = state.programs.find((x) => x.id === Number(btn.dataset.verifId));
    if (p) { setEditorCode(p.code); setRoute('compiler'); runIdeAction('verify'); }
  });
  document.getElementById('tut-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tut]');
    if (btn) renderTutorials(Number(btn.dataset.tut));
  });
  document.getElementById('perf-refresh').onclick = refreshTelemetry;

  // Keyboard ↑/↓ navigation on Home index
  const idxItems = Array.from(document.querySelectorAll('#lio-index .lio-index-item'));
  let spotIdx = 0;
  window.addEventListener('keydown', (e) => {
    if (state.route !== 'home') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      spotIdx = (spotIdx + (e.key === 'ArrowDown' ? 1 : -1) + idxItems.length) % idxItems.length;
      idxItems.forEach((b, i) => b.classList.toggle('active', i === spotIdx));
    } else if (e.key === 'Enter' && idxItems[spotIdx]?.dataset.route) {
      setRoute(idxItems[spotIdx].dataset.route);
    }
  });

  // Instant auto-hide top navbar on ANY scroll down (scrollbar drag, wheel, touch, PageDown/ArrowDown/Space), reveal on scroll up
  const navbarEl = document.querySelector('.navbar');
  const drawerEl = document.getElementById('mobile-drawer');
  const getScrollTop = () => Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0, document.body.scrollTop || 0);
  let lastScrollY = getScrollTop();

  const hideNav = () => {
    navbarEl?.classList.add('nav-hidden');
    drawerEl?.classList.remove('open');
  };
  const showNav = () => {
    navbarEl?.classList.remove('nav-hidden');
  };

  const onScrollChange = () => {
    const y = getScrollTop();
    if (y <= 2) {
      showNav();
    } else if (y > lastScrollY) {
      hideNav();
    } else if (y < lastScrollY) {
      showNav();
    }
    lastScrollY = y;
  };
  window.addEventListener('scroll', onScrollChange, { passive: true });
  document.addEventListener('scroll', onScrollChange, { passive: true, capture: true });

  window.addEventListener('wheel', (e) => {
    if (e.deltaY > 0) hideNav();
    else if (e.deltaY < 0) showNav();
  }, { passive: true });

  let touchStartY = 0;
  window.addEventListener('touchstart', (e) => { touchStartY = e.touches[0]?.clientY ?? 0; }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    const cy = e.touches[0]?.clientY ?? touchStartY;
    const diff = touchStartY - cy;
    if (diff > 6) { hideNav(); touchStartY = cy; }
    else if (diff < -6) { showNav(); touchStartY = cy; }
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
    if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) || (e.key === 'ArrowDown' && state.route !== 'home')) {
      hideNav();
    } else if (e.key === 'PageUp' || e.key === 'Home' || (e.key === 'ArrowUp' && state.route !== 'home')) {
      showNav();
    }
  });

  // Seed initial History API state so Back/Forward never loses Home or closes the tab
  const initialRoute = parseRouteFromLocation();
  try {
    history.replaceState({ route: initialRoute, scrollY: 0 }, '', `#${initialRoute}`);
  } catch {}
  renderRouteView(initialRoute, { route: initialRoute, scrollY: 0 });
}

boot();
