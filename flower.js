const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d');

let W, H, cx, potTop, s, baseY;
let tree = [], leaves = [], blossoms = [], sand = [], fallen = [];
let sprites = {};


const LOOP = 50;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = x => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const palette = [
  { fill: '#f4f6ff', light: '#ffffff', edge: '#c9d0ff', glow: [200, 215, 255] },
  { fill: '#c9a2ff', light: '#e6d4ff', edge: '#a27be6', glow: [190, 140, 255] },
  { fill: '#ff9fd6', light: '#ffd6ee', edge: '#e478b8', glow: [255, 130, 210] },
  { fill: '#9d7bff', light: '#d3c4ff', edge: '#7458e0', glow: [150, 120, 255] }
];

let seedCounter = 0;
const rnd = () => hash(seedCounter++ * 7.31 + 1.7);

function makeSprite(r, g, b) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const grd = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, `rgba(${r},${g},${b},1)`);
  grd.addColorStop(0.25, `rgba(${r},${g},${b},0.55)`);
  grd.addColorStop(0.6, `rgba(${r},${g},${b},0.15)`);
  grd.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = grd;
  x.fillRect(0, 0, 128, 128);
  return c;
}

function getSprite(key, rgb) {
  if (!sprites[key]) sprites[key] = makeSprite(rgb[0], rgb[1], rgb[2]);
  return sprites[key];
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgCanvas.width = canvas.width; bgCanvas.height = canvas.height;
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx = W / 2;
  s = Math.min(W / 400, H / 640);
  potTop = H * 0.80;
  baseY = potTop - 6 * s;
  buildBackground();
  buildTree();
  buildSand();
  buildFallen();
}
window.addEventListener('resize', resize);

function buildBackground() {
  const g = bgCtx;
  g.clearRect(0, 0, W, H);
  const bg = g.createRadialGradient(cx, H * 0.45, 10, cx, H * 0.45, Math.max(W, H) * 0.7);
  bg.addColorStop(0, '#0b0d1c');
  bg.addColorStop(1, '#000000');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const floor = g.createLinearGradient(0, potTop, 0, H);
  floor.addColorStop(0, 'rgba(20,24,40,0.9)');
  floor.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = floor;
  g.fillRect(0, potTop + 30 * s, W, H);
}

// ---------- Tree structure (birth/duration decide when each part grows) ----------
function buildTree() {
  tree = []; leaves = []; blossoms = [];
  seedCounter = 0;

  // Two seed leaves on the first sprout
  addLeaf(cx - 3 * s, baseY - 8 * s, -0.9, 1.2, 10 * s);
  addLeaf(cx + 3 * s, baseY - 10 * s, 0.9, 1.8, 10 * s);

  function grow(x, y, ang, len, w, depth, birth) {
    const a = ang + (rnd() - 0.5) * 0.12;
    const dur = 9 * Math.pow(0.8, depth);          // thinner branches take less time to extend
    const x1 = x + Math.sin(a) * len;
    const y1 = y - Math.cos(a) * len;
    const endT = birth + dur;
    tree.push({ x0: x, y0: y, x1, y1, w0: w, w1: Math.max(w * 0.6, 0.9 * s), birth, dur, depth });

    if (depth >= 6 || len < 5 * s) {
      tips(x1, y1, endT, depth, a);
      return;
    }
    const n = depth === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const spread = (i - (n - 1) / 2) * (0.5 + rnd() * 0.25);
      // Child buds start while the parent is still extending
      grow(x1, y1, a + spread, len * (0.72 + rnd() * 0.08), w * 0.62, depth + 1, birth + dur * 0.6 + rnd() * 0.6);
    }
    if (depth >= 1) {
      const cntL = 3;
      for (let k = 0; k < cntL; k++) {
        const f = 0.2 + (k + rnd() * 0.6) / cntL * 0.8;   // evenly spaced along the branch
        const side = rnd() < 0.5 ? -1 : 1;
        addLeaf(x + (x1 - x) * f + (rnd() - 0.5) * 8 * s,
                y + (y1 - y) * f + (rnd() - 0.5) * 6 * s,
                a + side * (0.4 + rnd() * 0.4),
                birth + dur * f + 1 + rnd() * 1.5);
      }
    }
  }

  function tips(x, y, birth, depth, dir) {
    const cnt = 3 + Math.floor(rnd() * 2);
    for (let k = 0; k < cnt; k++) addLeaf(x + (rnd() - 0.5) * 10 * s, y + (rnd() - 0.5) * 8 * s, dir + (rnd() - 0.5) * 1.8, birth + 0.5 + rnd() * 2.5);
    if (depth >= 3) {
      const bc = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < bc; k++) addBlossom(x + (rnd() - 0.5) * 14 * s, y - (3 + rnd() * 7) * s);
    }
  }

  grow(cx, baseY, 0, 115 * s, 12 * s, 0, 3.0);

  tree.forEach(b => {
    if (b.depth >= 3 && rnd() < 0.6) addBlossom((b.x0 + b.x1) / 2 + (rnd() - 0.5) * 8 * s, (b.y0 + b.y1) / 2 + (rnd() - 0.5) * 6 * s);
    if (b.depth >= 1 && b.depth <= 2 && rnd() < 0.7) {
      const f = 0.3 + rnd() * 0.6;
      addBlossom(b.x0 + (b.x1 - b.x0) * f + (rnd() - 0.5) * 10 * s, b.y0 + (b.y1 - b.y0) * f - 3 * s);
    }
  });
}

function addLeaf(x, y, dir, birth, lenOverride) {
  leaves.push({
    x, y,
    ang: dir,
    len: lenOverride || (12 + rnd() * 7) * s,
    birth,
    seed: rnd() * 100,
    hue: 100 + rnd() * 24
  });
}

// Flowers open late in the cycle, after the tree has matured
function addBlossom(x, y) {
  const bloom = 32 + rnd() * 12;
  blossoms.push({
    x, y,
    bud: bloom - 3 - rnd() * 2,
    bloom,
    r: (10 + rnd() * 4) * s,
    pal: palette[Math.floor(rnd() * palette.length)],
    phase: rnd() * Math.PI * 2
  });
}

// ---------- Ground: sand and fallen petals ----------
function buildSand() {
  const potW = 200 * s, potH = 46 * s;
  sand = Array.from({ length: 260 }, (_, i) => ({
    x: cx + (hash(i + 5000) - 0.5) * potW * 2.2,
    y: potTop + potH - 4 * s + hash(i + 5100) * 16 * s,
    r: (0.8 + hash(i + 5200) * 1.4) * s,
    thr: hash(i + 5300),
    tone: hash(i + 5400)
  }));
}

function drawSand(t, fade) {
  const p = seg(t, 28, 44);
  sand.forEach(g => {
    const a = clamp((p - g.thr * 0.9) / 0.1) * fade;
    if (a <= 0) return;
    ctx.fillStyle = `rgba(${200 + g.tone * 40},${170 + g.tone * 30},${115 + g.tone * 25},${0.55 * a})`;
    ctx.beginPath();
    ctx.ellipse(g.x, g.y, g.r * 1.3, g.r, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function buildFallen() {
  const potW = 200 * s, potH = 46 * s;
  fallen = Array.from({ length: 70 }, (_, i) => ({
    x: cx + (hash(i + 6000) - 0.5) * potW * 2.6,
    y: potTop + potH + hash(i + 6100) * 14 * s,
    len: (4 + hash(i + 6200) * 3) * s,
    ang: hash(i + 6300) * Math.PI * 2,
    thr: hash(i + 6400),
    pal: palette[Math.floor(hash(i + 6500) * palette.length)]
  }));
}

function drawFallen(t, fade) {
  const p = seg(t, 38, 47);
  fallen.forEach(f => {
    const a = clamp((p - f.thr * 0.8) / 0.15) * fade;
    if (a <= 0) return;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.ang);
    ctx.fillStyle = f.pal.fill;
    ctx.globalAlpha = 0.85 * a;
    ctx.beginPath();
    ctx.ellipse(0, 0, f.len, f.len * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.globalAlpha = 1;
}

// ---------- Pot ----------
function drawPot() {
  const potW = 200 * s, potH = 46 * s;
  const g = ctx.createLinearGradient(cx - potW / 2, 0, cx + potW / 2, 0);
  g.addColorStop(0, '#15202c');
  g.addColorStop(0.45, '#26384a');
  g.addColorStop(1, '#0f1822');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - potW / 2, potTop);
  ctx.quadraticCurveTo(cx - potW / 2 - 4 * s, potTop + potH * 0.5, cx - potW * 0.42, potTop + potH);
  ctx.lineTo(cx + potW * 0.42, potTop + potH);
  ctx.quadraticCurveTo(cx + potW / 2 + 4 * s, potTop + potH * 0.5, cx + potW / 2, potTop);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,190,255,0.35)';
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.ellipse(cx, potTop, potW / 2, 8 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a2018';
  ctx.beginPath();
  ctx.ellipse(cx, potTop + 1 * s, potW / 2 - 6 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- Branch: grows in length, thickens, and browns with age ----------
// Colour mixes from fresh green (new growth) to brown bark (old wood)
function barkColor(age, light) {
  const h = lerp(100, 28, age);
  const sat = lerp(45, 38, age);
  const l = lerp(light[0], light[1], age);
  return `hsl(${h},${sat}%,${l}%)`;
}

function drawBranch(b, t) {
  const grow = ease(seg(t, b.birth, b.birth + b.dur));
  if (grow <= 0) return;
  const thick = 0.3 + 0.7 * ease(seg(t, b.birth, b.birth + b.dur * 1.6));
  const age0 = seg(t, b.birth + b.dur * 1.6, b.birth + b.dur * 1.6 + 14);
  const x1 = b.x0 + (b.x1 - b.x0) * grow;
  const y1 = b.y0 + (b.y1 - b.y0) * grow;
  const dx = x1 - b.x0, dy = y1 - b.y0;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const w0 = (b.w0 * thick) / 2, w1 = (b.w1 * thick) / 2;

  const grd = ctx.createLinearGradient(b.x0, b.y0, x1, y1);
  // Same warm brown as the earlier version: darker at the base, lighter toward the tip
  grd.addColorStop(0, barkColor(age0, [30, 30]));
  grd.addColorStop(1, barkColor(age0, [42, 46]));
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(b.x0 + nx * w0, b.y0 + ny * w0);
  ctx.lineTo(x1 + nx * w1, y1 + ny * w1);
  ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
  ctx.lineTo(b.x0 - nx * w0, b.y0 - ny * w0);
  ctx.closePath();
  ctx.fill();
}

// ---------- Leaves: unfurl from buds, start pale and darken ----------
function leafOutline(L, w) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(w, -L * 0.3, w * 0.8, -L * 0.8, 0, -L);
  ctx.bezierCurveTo(-w * 0.8, -L * 0.8, -w, -L * 0.3, 0, 0);
  ctx.closePath();
}

function drawLeaf(l, t) {
  const grow = ease(seg(t, l.birth, l.birth + 3));
  if (grow <= 0) return;
  const age = seg(t, l.birth + 3, l.birth + 12);
  const sway = Math.sin(t * 0.7 + l.seed) * 0.05;
  const L = l.len * (0.2 + 0.8 * grow);
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.rotate(l.ang + sway);
  leafOutline(L, L * 0.32);
  const light = lerp(58, 40, age);
  const g = ctx.createLinearGradient(0, 0, 0, -L);
  g.addColorStop(0, `hsl(${l.hue},55%,${light - 10}%)`);
  g.addColorStop(0.55, `hsl(${l.hue + 4},62%,${light}%)`);
  g.addColorStop(1, `hsl(${l.hue + 6},68%,${light + 8}%)`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

// ---------- Flowers ----------
function petalPath(len, w) {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(w, -len * 0.2, w * 1.05, -len * 0.82, w * 0.35, -len);
  ctx.quadraticCurveTo(0, -len * 0.9, -w * 0.35, -len);
  ctx.bezierCurveTo(-w * 1.05, -len * 0.82, -w, -len * 0.2, 0, 0);
  ctx.closePath();
}

function drawBlossom(b, t) {
  const bud = ease(seg(t, b.bud, b.bud + 2));
  if (bud <= 0) return;
  const open = ease(seg(t, b.bloom, b.bloom + 3));
  const R = b.r;
  ctx.save();
  ctx.translate(b.x, b.y);

  if (open < 0.02) {
    ctx.fillStyle = 'hsl(120,50%,30%)';
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.35 * bud, R * 0.5 * bud, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b.pal.fill;
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.3 * bud, R * 0.25 * bud, R * 0.35 * bud, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.rotate(b.phase + open * 0.25);
  const n = 8;
  const len = R * (0.35 + 0.65 * open);
  const grad = ctx.createRadialGradient(0, 0, R * 0.1, 0, 0, len);
  grad.addColorStop(0, b.pal.light);
  grad.addColorStop(0.7, b.pal.fill);
  grad.addColorStop(1, b.pal.fill);
  for (let k = 0; k < n; k++) {
    ctx.save();
    ctx.rotate((k / n) * Math.PI * 2);
    petalPath(len, R * 0.3 * (0.4 + 0.6 * open));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = b.pal.edge;
    ctx.lineWidth = 0.8 * s;
    ctx.stroke();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.34 * (0.4 + 0.6 * open), 0, Math.PI * 2);
  ctx.fillStyle = '#ffd34d';
  ctx.fill();
  ctx.restore();
}

// Soft additive-style glow behind flowers and leaves; grows with each bloom
function drawGlow(t, fade) {
  blossoms.forEach(b => {
    const open = ease(seg(t, b.bloom, b.bloom + 3));
    if (open <= 0) return;
    const pulse = 0.9 + 0.1 * Math.sin(t * 2 + b.phase);
    const sp = getSprite('p' + b.pal.glow.join(','), b.pal.glow);
    const size = b.r * (2.0 + 1.0 * open) * pulse;
    ctx.globalAlpha = (0.05 + 0.2 * open) * pulse * fade;
    ctx.drawImage(sp, b.x - size / 2, b.y - size / 2, size, size);
  });
  const leafGlow = getSprite('leaf', [120, 255, 170]);
  leaves.forEach(l => {
    const grow = ease(seg(t, l.birth, l.birth + 3));
    if (grow <= 0) return;
    const size = l.len * 2.2 * grow;
    ctx.globalAlpha = 0.07 * grow * fade;
    ctx.drawImage(leafGlow, l.x - size / 2, l.y - size / 2, size, size);
  });
  ctx.globalAlpha = 1;
}

function frame(ms) {
  const t = (ms / 1000) % LOOP;
  let alpha = 1;
  if (t > LOOP - 2.5) alpha = 1 - seg(t, LOOP - 2.5, LOOP);
  else if (t < 0.8) alpha = seg(t, 0, 0.8);

  ctx.drawImage(bgCanvas, 0, 0, W, H);
  drawPot();
  drawSand(t, alpha);
  drawFallen(t, alpha);

  ctx.globalAlpha = alpha;
  tree.forEach(b => drawBranch(b, t));
  drawGlow(t, alpha);
  leaves.forEach(l => drawLeaf(l, t));
  blossoms.forEach(b => drawBlossom(b, t));
  ctx.globalAlpha = 1;

  requestAnimationFrame(frame);
}

resize();
requestAnimationFrame(frame);