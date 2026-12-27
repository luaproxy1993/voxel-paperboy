import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { sfx } from './sfx.js';

// ------------------------------------------------------------------ setup
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
// 180° turn so the rider travels toward screen-up with the delivery side (houses) on screen LEFT
const stage = new THREE.Group();  scene.add(stage);
const camera = new THREE.PerspectiveCamera(40, 9 / 16, 0.1, 400);

// sky gradient
{
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#5b4a8c');
  grd.addColorStop(0.45, '#c9787a');
  grd.addColorStop(0.75, '#f4a55e');
  grd.addColorStop(1, '#ffd58a');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  scene.background = t;
}
scene.fog = new THREE.Fog(0xf6b27c, 48, 125);

// lights: golden hour key + indigo fill
const hemi = new THREE.HemisphereLight(0xffd2a0, 0x2c2260, 0.62);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc27a, 3.1);
// warm rim/back light so the rider, bike and newspaper pop off the road
const rim = new THREE.DirectionalLight(0xffe0b0, 0.55);
scene.add(rim); scene.add(rim.target);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
sun.shadow.camera.top = 40; sun.shadow.camera.bottom = -26;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;
sun.shadow.radius = 1.0;
scene.add(sun); scene.add(sun.target);

// ------------------------------------------------------------------ textures (canvas hatch / wear / inked voxel edges)
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function mkTex(kind) {
  const S = 256; const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
  const g = cv.getContext('2d'); const R = rng(kind.length * 977 + 13);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  const ink = (a) => 'rgba(28,16,38,' + a + ')';
  const hatch = (alpha, n, len, ang, lw = 1.6) => {
    g.strokeStyle = ink(alpha); g.lineWidth = lw;
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, l = len * (0.5 + R());
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); g.stroke();
    }
  };
  // comic corner cross-hatching: short strokes fanning from corners
  const cornerHatch = (alpha, n = 5) => {
    g.strokeStyle = ink(alpha); g.lineWidth = 1.6;
    const corners = [[0, 0, 1, 1], [S, 0, -1, 1], [0, S, 1, -1], [S, S, -1, -1]];
    for (const [cx, cy, dx, dy] of corners) {
      for (let i = 1; i <= n; i++) {
        const o = 6 + i * 6;
        g.beginPath(); g.moveTo(cx + dx * o, cy + dy * 3); g.lineTo(cx + dx * 3, cy + dy * o); g.stroke();
      }
    }
  };
  const speckle = (n, a, sz = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = R() < 0.5 ? ink(a) : 'rgba(255,255,255,' + a + ')'; g.fillRect(R() * S, R() * S, sz * (0.5 + R()), sz * (0.5 + R())); } };
  const cracks = (n, a, lw = 2.2) => {
    g.strokeStyle = ink(a); g.lineWidth = lw; g.lineJoin = 'round';
    for (let c = 0; c < n; c++) {
      let x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y);
      const segs = 3 + Math.floor(R() * 4);
      for (let k = 0; k < segs; k++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; g.lineTo(x, y); if (R() < 0.35) { g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 22, y + (R() - 0.5) * 22); g.moveTo(x, y); } }
      g.stroke();
    }
  };
  const edge = (a, w) => { g.strokeStyle = ink(a); g.lineWidth = w; g.strokeRect(w / 2, w / 2, S - w, S - w); };
  // inner bevel highlight along top/left, shade along bottom/right
  const bevel = () => {
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(4, 4, S - 8, 4); g.fillRect(4, 4, 4, S - 8);
    g.fillStyle = ink(0.16); g.fillRect(4, S - 9, S - 8, 5); g.fillRect(S - 9, 4, 5, S - 8);
  };

  if (kind === 'asphalt') {
    speckle(1400, 0.10, 2.5);
    // tire-track darkening bands
    g.fillStyle = ink(0.07); g.fillRect(0, 40, S, 46); g.fillRect(0, 170, S, 46);
    // oil spots
    for (let i = 0; i < 3; i++) { g.fillStyle = ink(0.13); g.beginPath(); g.ellipse(R() * S, R() * S, 10 + R() * 16, 6 + R() * 10, R() * 3, 0, Math.PI * 2); g.fill(); }
    cracks(5, 0.62, 2.4);
    // tar repair seams
    g.strokeStyle = ink(0.28); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128 + R() * 20); g.bezierCurveTo(80, 110, 170, 150, S, 130); g.stroke();
    hatch(0.20, 70, 18, -0.95);
    cornerHatch(0.22, 4);
  } else if (kind === 'siding') {
    const rows = 6; const h = S / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * h;
      // board gradient: lighter top, darker bottom
      const grd = g.createLinearGradient(0, y, 0, y + h);
      grd.addColorStop(0, 'rgba(255,255,255,0.16)'); grd.addColorStop(0.7, 'rgba(255,255,255,0)'); grd.addColorStop(1, 'rgba(28,16,38,0.10)');
      g.fillStyle = grd; g.fillRect(0, y, S, h);
      // inked shadow seam under each board
      g.fillStyle = ink(0.55); g.fillRect(0, y + h - 3, S, 3);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y, S, 1.5);
      // wood grain
      g.strokeStyle = ink(0.16); g.lineWidth = 1.2;
      for (let k = 0; k < 3; k++) { const yy = y + 6 + R() * (h - 12); g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(S * 0.3, yy + 3, S * 0.6, yy - 3, S, yy); g.stroke(); }
      // nail heads
      g.fillStyle = ink(0.45); for (const nx of [18, S - 18]) { g.beginPath(); g.arc(nx, y + h * 0.5, 2.2, 0, Math.PI * 2); g.fill(); }
    }
    // bottom grime
    const gg = g.createLinearGradient(0, S - 40, 0, S); gg.addColorStop(0, 'rgba(28,16,38,0)'); gg.addColorStop(1, ink(0.22)); g.fillStyle = gg; g.fillRect(0, S - 40, S, 40);
    hatch(0.16, 40, 16, -1.05);
    cornerHatch(0.2, 4);
  } else if (kind === 'roof') {
    const rows = 5; const h = S / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * h;
      const off = (i % 2) * 26;
      for (let x = -26 + off; x < S; x += 52) {
        const v = 0.92 + R() * 0.12;
        g.fillStyle = 'rgba(' + Math.round(255 * Math.min(1, v)) + ',' + Math.round(250 * Math.min(1, v)) + ',' + Math.round(245 * Math.min(1, v)) + ',0.0)';
        if (R() < 0.5) { g.fillStyle = ink(0.07); g.fillRect(x + 2, y + 2, 48, h - 4); } else { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 2, y + 2, 48, h - 4); }
        // shingle side seam
        g.fillStyle = ink(0.42); g.fillRect(x + 50, y + 3, 2.5, h - 3);
        // chipped corner
        if (R() < 0.3) { g.fillStyle = ink(0.3); g.beginPath(); g.moveTo(x + 4, y + h - 4); g.lineTo(x + 12, y + h - 4); g.lineTo(x + 4, y + h - 12); g.fill(); }
      }
      // ink ridge shadow under each course
      g.fillStyle = ink(0.62); g.fillRect(0, y + h - 5, S, 5);
      g.fillStyle = 'rgba(255,255,255,0.30)'; g.fillRect(0, y, S, 2);
    }
    hatch(0.14, 30, 14, -0.8);
    cornerHatch(0.2, 4);
  } else if (kind === 'grass') {
    speckle(300, 0.08, 3);
    // comic grass tufts
    for (let i = 0; i < 70; i++) {
      const x = R() * S, y = R() * S;
      g.strokeStyle = R() < 0.55 ? 'rgba(18,52,22,0.55)' : 'rgba(255,255,220,0.35)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 4, y - 9 - R() * 4); g.moveTo(x, y); g.lineTo(x + 1, y - 12 - R() * 4); g.moveTo(x, y); g.lineTo(x + 5, y - 8 - R() * 4); g.stroke();
    }
    hatch(0.10, 26, 14, -0.9);
    cornerHatch(0.16, 3);
  } else if (kind === 'foliage') {
    // layered leaf clusters
    for (let i = 0; i < 90; i++) {
      const x = R() * S, y = R() * S, r = 6 + R() * 10;
      g.fillStyle = R() < 0.5 ? 'rgba(255,255,210,0.20)' : ink(0.16);
      g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.4, y - r * 0.8); g.lineTo(x + r * 0.5, y - r * 0.6); g.lineTo(x + r, y + r * 0.2); g.lineTo(x, y + r * 0.7); g.closePath(); g.fill();
      g.strokeStyle = ink(0.35); g.lineWidth = 1.4; g.stroke();
    }
    hatch(0.18, 40, 14, -0.9);
    cornerHatch(0.26, 5);
    bevel();
  } else if (kind === 'concrete') {
    speckle(700, 0.09, 2.5);
    // slab joints (2x2 per tile)
    g.strokeStyle = ink(0.55); g.lineWidth = 3;
    g.beginPath(); g.moveTo(S / 2, 0); g.lineTo(S / 2, S); g.moveTo(0, S / 2); g.lineTo(S, S / 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(S / 2 + 3, 0); g.lineTo(S / 2 + 3, S); g.moveTo(0, S / 2 + 3); g.lineTo(S, S / 2 + 3); g.stroke();
    cracks(3, 0.4, 1.6);
    // chips
    for (let i = 0; i < 8; i++) { g.fillStyle = ink(0.22); g.beginPath(); g.arc(R() * S, R() * S, 2 + R() * 3, 0, Math.PI * 2); g.fill(); }
    hatch(0.16, 36, 16, -0.9);
    cornerHatch(0.2, 4);
  } else if (kind === 'wood') {
    for (let x = 0; x < S; x += 64) {
      g.fillStyle = ink(0.5); g.fillRect(x, 0, 3, S);
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 3, 0, 2, S);
    }
    g.strokeStyle = ink(0.28); g.lineWidth = 1.6;
    for (let k = 0; k < 26; k++) { const x = R() * S; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, S * 0.3, x - 6, S * 0.7, x + 2, S); g.stroke(); }
    // knots
    for (let i = 0; i < 4; i++) { const x = R() * S, y = R() * S; g.strokeStyle = ink(0.45); g.lineWidth = 1.8; for (let r = 2; r < 8; r += 2.5) { g.beginPath(); g.ellipse(x, y, r, r * 1.6, 0, 0, Math.PI * 2); g.stroke(); } }
    hatch(0.14, 26, 14, -0.9);
    cornerHatch(0.2, 4);
  } else if (kind === 'metal') {
    // scuffed painted metal: scratches, chips, panel seam, rivets
    g.strokeStyle = ink(0.45); g.lineWidth = 2.5; g.strokeRect(14, 14, S - 28, S - 28);
    g.fillStyle = ink(0.5);
    for (const [x, y] of [[22, 22], [S - 22, 22], [22, S - 22], [S - 22, S - 22]]) { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6;
    for (let i = 0; i < 22; i++) { const x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + R() * 16, y + (R() - 0.5) * 6); g.stroke(); }
    for (let i = 0; i < 10; i++) { g.fillStyle = ink(0.35); const x = R() * S, y = R() * S; g.beginPath(); g.ellipse(x, y, 3 + R() * 5, 2 + R() * 3, R() * 3, 0, Math.PI * 2); g.fill(); }
    hatch(0.18, 30, 14, -0.9);
    cornerHatch(0.22, 4);
    bevel();
  } else if (kind === 'fabric') {
    // woven cloth + stitching
    g.strokeStyle = ink(0.12); g.lineWidth = 1;
    for (let x = 0; x < S; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
    for (let y = 0; y < S; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
    g.setLineDash([6, 5]); g.strokeStyle = ink(0.55); g.lineWidth = 2.2; g.strokeRect(12, 12, S - 24, S - 24); g.setLineDash([]);
    hatch(0.16, 26, 14, -0.9);
    cornerHatch(0.18, 3);
  } else if (kind === 'window') {
    // warm amber pane, dark frame, mullion cross, diagonal sky reflection streaks
    const grd = g.createLinearGradient(0, 0, S, S); grd.addColorStop(0, '#fff4c8'); grd.addColorStop(0.5, '#ffd27a'); grd.addColorStop(1, '#f2a24a');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath(); g.moveTo(40, S); g.lineTo(S, 40); g.lineTo(S, 80); g.lineTo(80, S); g.fill();
    g.beginPath(); g.moveTo(0, S - 30); g.lineTo(S - 30, 0); g.lineTo(S - 10, 0); g.lineTo(0, S - 10); g.fill();
    g.fillStyle = ink(0.9); g.fillRect(S / 2 - 5, 0, 10, S); g.fillRect(0, S / 2 - 5, S, 10);
    g.lineWidth = 18; g.strokeStyle = ink(0.95); g.strokeRect(9, 9, S - 18, S - 18);
  } else if (kind === 'paper') {
    g.strokeStyle = ink(0.25); g.lineWidth = 1.5;
    for (let y = 20; y < S; y += 22) { g.beginPath(); g.moveTo(10, y); g.lineTo(S - 10, y); g.stroke(); }
    for (let i = 0; i < 12; i++) { g.fillStyle = ink(0.35); g.fillRect(20 + R() * (S - 60), 24 + Math.floor(R() * 9) * 22, 10 + R() * 40, 3); }
    edge(0.5, 6);
  } else if (kind === 'hazard') {
    for (let i = -S; i < S * 2; i += 64) { g.fillStyle = ink(0.85); g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 0); g.lineTo(i + 32 - S, S); g.lineTo(i - S, S); g.fill(); }
    speckle(200, 0.18, 3);
    edge(0.8, 8);
  } else if (kind === 'brick') {
    const rows = 8, h = S / rows, bw = 64;
    g.fillStyle = 'rgba(225,215,200,0.55)'; g.fillRect(0, 0, S, S); // mortar
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * bw / 2;
      for (let x = -bw; x < S + bw; x += bw) {
        const v = R();
        g.fillStyle = v < 0.25 ? ink(0.16) : v < 0.5 ? 'rgba(255,255,255,0.10)' : ink(0.04);
        g.fillRect(x + off + 3, r * h + 3, bw - 6, h - 6);
        g.fillStyle = ink(0.35); g.fillRect(x + off + 3, r * h + h - 5, bw - 6, 2.5);
        if (R() < 0.2) { g.strokeStyle = ink(0.4); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + off + 10, r * h + 6); g.lineTo(x + off + 22, r * h + h - 8); g.stroke(); }
      }
    }
    hatch(0.14, 30, 14, -0.9); cornerHatch(0.2, 4);
  } else if (kind === 'stone') {
    g.fillStyle = ink(0.45); g.fillRect(0, 0, S, S);
    const rows = 4, h = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 37) % 50);
      while (x < S) {
        const w = 40 + R() * 40;
        const v = R();
        g.fillStyle = v < 0.3 ? 'rgba(255,255,255,0.22)' : v < 0.6 ? 'rgba(255,255,255,0.08)' : ink(0.12);
        g.fillRect(x + 3, r * h + 3, w - 6, h - 6);
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 3, r * h + 3, w - 6, 2);
        x += w;
      }
    }
    speckle(300, 0.1, 2.5); hatch(0.16, 30, 14, -0.9); cornerHatch(0.22, 4);
  } else if (kind === 'plain') {
    speckle(200, 0.06, 2);
    hatch(0.18, 44, 16, -0.9);
    hatch(0.09, 18, 12, 0.6);
    cornerHatch(0.22, 4);
    bevel();
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const TEXKINDS = ['brick', 'stone', 'asphalt', 'siding', 'roof', 'grass', 'foliage', 'concrete', 'wood', 'metal', 'fabric', 'window', 'paper', 'hazard', 'plain'];
const TEX = {}; for (const k of TEXKINDS) TEX[k] = mkTex(k);
// world units per texture tile
const TILE = { brick: 1.6, stone: 1.4, asphalt: 3.2, siding: 1.6, roof: 1.8, grass: 1.6, foliage: 1.2, concrete: 1.6, wood: 1.0, metal: 1.0, fabric: 0.6, window: 0, paper: 0, hazard: 0, plain: 1.0 };

// 4-band toon gradient
const gradMap = (() => {
  const d = new Uint8Array([92, 82, 128, 255, 140, 128, 162, 255, 214, 204, 202, 255, 255, 248, 232, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
})();

const matCache = new Map();
function toon(color, tex = 'plain', opts = {}) {
  const key = color + '|' + tex + '|' + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradMap, map: tex ? TEX[tex] : null, ...opts });
  matCache.set(key, m); return m;
}
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x0c0810, side: THREE.BackSide });
const OUTLINE = 0.055;

// ------------------------------------------------------------------ voxel builder
const BOX = new THREE.BoxGeometry(1, 1, 1);
class VB {
  constructor() { this.list = []; }
  // add box centered at (x,y,z)
  box(x, y, z, sx, sy, sz, color, tex = 'plain', ry = 0, rz = 0) { this.list.push({ x, y, z, sx, sy, sz, color, tex, ry, rz }); return this; }
  build(parent, { outline = true, shadow = true, thickness = OUTLINE, pos = null } = {}) {
    const groups = new Map();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
    for (const b of this.list) {
      e.set(b.rx || 0, -(b.ry || 0), -(b.rz || 0)); q.setFromEuler(e); p.set(-b.x, b.y, b.z); s.set(b.sx, b.sy, b.sz); m.compose(p, q, s);
      const g = BOX.clone().applyMatrix4(m);
      const tile = TILE[b.tex] || 0;
      if (tile > 0) {
        const uv = g.attributes.uv;
        // BoxGeometry: 4 verts per face, order +x,-x,+y,-y,+z,-z
        const fs = [[b.sz, b.sy], [b.sz, b.sy], [b.sx, b.sz], [b.sx, b.sz], [b.sx, b.sy], [b.sx, b.sy]];
        for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
          const i = f * 4 + v;
          uv.setXY(i, uv.getX(i) * fs[f][0] / tile, uv.getY(i) * fs[f][1] / tile);
        }
      }
      const k = b.color + '|' + b.tex;
      if (!groups.has(k)) groups.set(k, { color: b.color, tex: b.tex, geos: [] });
      groups.get(k).geos.push(g);
    }
    const root = new THREE.Group();
    const all = [];
    for (const { color, tex, geos } of groups.values()) {
      const merged = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(merged, toon(color, tex));
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      root.add(mesh); all.push(merged);
    }
    if (outline && all.length) {
      const og = mergeGeometries(all, false);
      // expand along normals in the vertex shader for uniform ink thickness
      const om = outlineMat.clone();
      om.onBeforeCompile = (sh) => {
        sh.uniforms.uThick = { value: thickness };
        sh.vertexShader = 'uniform float uThick;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normalize(normal) * uThick;');
      };
      om.customProgramCacheKey = () => 'outline';
      const o = new THREE.Mesh(og, om);
      o.userData.outline = true;
      root.add(o);
    }
    if (pos) root.position.set(...pos);
    if (parent) parent.add(root);
    return root;
  }
}

// ------------------------------------------------------------------ world constants
const ROAD_L = -3.2, ROAD_R = 3.2;        // road edges
const CURB_L = -3.2, SIDEWALK_L0 = -5.0;   // left sidewalk -5.0..-3.2
const MAILBOX_X = -3.75;
const HOUSE_FRONT = -8.2;
const LOT = 12;                            // lot length along z
const STREET_LEN = 240;

const world = new THREE.Group(); stage.add(world);

// ground base (far grass / right verge)
{
  const vb = new VB();
  vb.box(-16, -0.12, STREET_LEN / 2, 26, 0.2, STREET_LEN + 80, 0x6f9a3e, 'grass');
  vb.box(9.5, -0.12, STREET_LEN / 2, 14, 0.2, STREET_LEN + 80, 0x6a9440, 'grass');
  vb.build(world, { outline: false });
}
// road
{
  const vb = new VB();
  vb.box(0, -0.05, STREET_LEN / 2, ROAD_R - ROAD_L, 0.1, STREET_LEN + 80, 0x36323f, 'asphalt');
  // dashed center line
  for (let z = -20; z < STREET_LEN + 40; z += 4) vb.box(0, 0.012, z, 0.22, 0.02, 2.0, 0xf2c230, null);
  // curbs
  vb.box(ROAD_L - 0.15, 0.08, STREET_LEN / 2, 0.3, 0.18, STREET_LEN + 80, 0xcfc6b4, 'concrete');
  vb.box(ROAD_R + 0.15, 0.08, STREET_LEN / 2, 0.3, 0.18, STREET_LEN + 80, 0xcfc6b4, 'concrete');
  // sidewalks
  vb.box(-4.1, 0.05, STREET_LEN / 2, 1.5, 0.12, STREET_LEN + 80, 0xbdb3a2, 'concrete');
  vb.box(4.15, 0.05, STREET_LEN / 2, 1.6, 0.12, STREET_LEN + 80, 0xb8ae9d, 'concrete');
  vb.build(world, { outline: false });
}


// ------------------------------------------------------------------ houses (v3: varied archetypes)
const WALLS = [
  { wall: 0xd9a93a, roof: 0x8a3b2a, trim: 0xf3ead2 }, // mustard
  { wall: 0x3f9a96, roof: 0x4a3b55, trim: 0xf1eadb }, // teal
  { wall: 0xefe3c4, roof: 0x6b4a3a, trim: 0x3f6f8f }, // cream
  { wall: 0xb24a3a, roof: 0x3d3446, trim: 0xeadfc8 }, // brick red
  { wall: 0x7d9a4a, roof: 0x5a3a30, trim: 0xf3ead2 }, // sage
  { wall: 0xd98a4a, roof: 0x4b3a55, trim: 0xf6efdc }, // orange
];
const houses = [];
const windows = [];
let curLot = 0;
function regWin(x, y, z, h, w) { windows.push({ lot: curLot, x, y, z, h, w, hw: w / 2 + 0.15, hh: h / 2 + 0.15, subscriber: mod(curLot, 4) !== 3, broken: false }); }
const mailboxes = [];
const ARCH = ['bungalow', 'colonial', 'cottage', 'shop', 'modern'];
const mod = (a, n) => ((a % n) + n) % n;

// window on the street-facing (+x) wall
function winF(vb, fx, y, z, h, w, trim, shut = 0) {
  vb.box(fx + 0.05, y, z, 0.1, h + 0.22, w + 0.22, trim, 'wood');
  vb.box(fx + 0.1, y, z, 0.06, h, w, 0xffffff, 'window');
  vb.box(fx + 0.14, y, z, 0.04, h, 0.07, trim, null);
  vb.box(fx + 0.14, y, z, 0.04, 0.07, w, trim, null);
  vb.box(fx + 0.12, y - h / 2 - 0.16, z, 0.2, 0.1, w + 0.34, trim, 'wood'); // sill
  regWin(fx + 0.2, y, z, h, w);
  if (shut) for (const s of [-1, 1]) vb.box(fx + 0.07, y, z + s * (w / 2 + 0.3), 0.06, h + 0.1, 0.3, shut, 'wood');
}
function doorF(vb, fx, z, color, w = 1.1, h = 2.1, y0 = 0.4) {
  vb.box(fx + 0.04, y0 + h / 2, z, 0.1, h + 0.2, w + 0.24, 0xf1eadb, 'wood');
  vb.box(fx + 0.08, y0 + h / 2, z, 0.1, h, w, color, 'wood');
  vb.box(fx + 0.14, y0 + h * 0.5, z + w * 0.32, 0.05, 0.12, 0.12, 0xf2c230, null);
}
// pitched roof, ridge running along z
function gableZ(vb, cx, z0, w, d, base, steps, rise, color, over = 0.7) {
  for (let s = 0; s < steps; s++) {
    const ww = w + over - s * ((w + over) / steps);
    vb.box(cx, base + rise / 2 + s * rise, z0, ww, rise + 0.02, d + over, color, 'roof');
  }
  return base + steps * rise;
}
// pitched roof, ridge running along x (gable faces the street)
function gableX(vb, cx, z0, w, d, base, steps, rise, color, over = 0.6) {
  for (let s = 0; s < steps; s++) {
    const dd = d + over - s * ((d + over) / steps);
    vb.box(cx, base + rise / 2 + s * rise, z0, w + over, rise + 0.02, dd, color, 'roof');
  }
  return base + steps * rise;
}
function chimney(vb, x, z, yTop, color = 0x9c4a38, tex = 'brick') {
  vb.box(x, yTop + 0.7, z, 0.8, 2.0, 0.8, color, tex);
  vb.box(x, yTop + 1.78, z, 1.0, 0.2, 1.0, 0x4a3a3a, 'plain');
}
function lantern(vb, x, y, z) {
  vb.box(x, y + 0.16, z, 0.06, 0.16, 0.06, 0x1c1a20, null);
  vb.box(x, y, z, 0.24, 0.32, 0.24, 0xffd98a, null);
  vb.box(x, y - 0.2, z, 0.28, 0.07, 0.28, 0x1c1a20, null);
}
function pot(vb, x, z, y0, flower, s = 1) {
  vb.box(x, y0 + 0.2 * s, z, 0.42 * s, 0.4 * s, 0.42 * s, 0xb5623a, 'plain');
  vb.box(x, y0 + 0.55 * s, z, 0.56 * s, 0.36 * s, 0.56 * s, 0x3f7f36, 'foliage');
  if (flower) for (const [dx, dz] of [[-0.14, 0.1], [0.12, -0.08], [0.02, 0.16]]) vb.box(x + dx * s, y0 + 0.78 * s, z + dz * s, 0.14 * s, 0.12 * s, 0.14 * s, flower, null);
}
function flowerBed(vb, x, z, len, cols) {
  vb.box(x, 0.12, z, 0.7, 0.22, len, 0x5a3a26, 'wood');
  vb.box(x, 0.26, z, 0.58, 0.08, len - 0.12, 0x3a6e2e, 'foliage');
  const n = Math.max(2, Math.floor(len / 0.42));
  for (let k = 0; k < n; k++) {
    const zz = z - len / 2 + 0.25 + k * ((len - 0.5) / (n - 1));
    vb.box(x + ((k % 2) ? 0.12 : -0.12), 0.36, zz, 0.3, 0.18, 0.3, 0x4c9140, 'foliage');
    vb.box(x + ((k % 2) ? 0.12 : -0.12), 0.5, zz, 0.18, 0.14, 0.18, cols[k % cols.length], null);
  }
}
function rockingChair(vb, x, z, c = 0xd8c39a) {
  for (const s of [-1, 1]) vb.box(x, 0.5, z + s * 0.3, 0.8, 0.08, 0.08, 0x6b4526, 'wood', 0, 0.0);
  vb.box(x, 0.66, z, 0.6, 0.1, 0.62, c, 'wood');
  vb.box(x - 0.26, 1.08, z, 0.1, 0.8, 0.62, c, 'wood');
  for (const s of [-1, 1]) vb.box(x, 0.86, z + s * 0.34, 0.56, 0.08, 0.08, c, 'wood');
}
function bench(vb, x, z, c = 0x8a5a36) {
  vb.box(x, 0.62, z, 0.55, 0.1, 1.5, c, 'wood');
  vb.box(x - 0.24, 1.0, z, 0.08, 0.7, 1.5, c, 'wood');
  for (const s of [-1, 1]) vb.box(x, 0.42, z + s * 0.62, 0.5, 0.36, 0.1, c, 'wood');
}
function trashCan(vb, x, z, c = 0x4d6a5a) {
  vb.box(x, 0.5, z, 0.62, 0.9, 0.62, c, 'metal');
  vb.box(x, 0.99, z, 0.7, 0.1, 0.7, 0x2e2a30, 'plain');
  vb.box(x, 1.08, z, 0.16, 0.1, 0.16, 0x2e2a30, 'plain');
}
function flamingo(vb, x, z) {
  for (const s of [-1, 1]) vb.box(x, 0.4, z + s * 0.08, 0.06, 0.8, 0.06, 0x2a2630, null);
  vb.box(x, 0.95, z, 0.42, 0.34, 0.7, 0xf27aa8, 'plain');
  vb.box(x + 0.1, 1.3, z + 0.3, 0.1, 0.5, 0.1, 0xf27aa8, 'plain');
  vb.box(x + 0.2, 1.58, z + 0.34, 0.26, 0.18, 0.18, 0xf7a0c0, 'plain');
  vb.box(x + 0.38, 1.54, z + 0.34, 0.14, 0.08, 0.08, 0x1c1a20, null);
}
function gnome(vb, x, z) {
  vb.box(x, 0.26, z, 0.34, 0.5, 0.34, 0x3b6fb5, 'plain');
  vb.box(x, 0.6, z, 0.28, 0.22, 0.28, 0xf1c9a0, 'plain');
  vb.box(x + 0.15, 0.52, z, 0.08, 0.22, 0.2, 0xf4f0e6, 'plain');
  for (let s = 0; s < 3; s++) vb.box(x, 0.76 + s * 0.14, z, 0.32 - s * 0.1, 0.15, 0.32 - s * 0.1, 0xd0302a, 'plain');
}
function birdbath(vb, x, z) {
  vb.box(x, 0.08, z, 0.6, 0.14, 0.6, 0xa8a094, 'stone');
  vb.box(x, 0.5, z, 0.22, 0.75, 0.22, 0xb8b0a2, 'stone');
  vb.box(x, 0.92, z, 0.8, 0.14, 0.8, 0xc4bcac, 'stone');
  vb.box(x, 1.0, z, 0.6, 0.03, 0.6, 0x5a9ad8, null);
}
function oak(vb, x, z, cols = [0x3f7f36, 0x4c9140, 0x5aa048], s = 1) {
  vb.box(x, 1.1 * s, z, 0.45 * s, 2.2 * s, 0.45 * s, 0x6b4526, 'wood');
  vb.box(x, 2.9 * s, z, 2.4 * s, 1.2 * s, 2.4 * s, cols[0], 'foliage');
  vb.box(x + 0.2 * s, 3.9 * s, z - 0.1 * s, 1.7 * s, 0.9 * s, 1.7 * s, cols[1], 'foliage');
  vb.box(x, 4.6 * s, z, 0.9 * s, 0.6 * s, 0.9 * s, cols[2], 'foliage');
}
function pine(vb, x, z, s = 1) {
  vb.box(x, 0.5 * s, z, 0.4 * s, 1.0 * s, 0.4 * s, 0x5a3a22, 'wood');
  const cols = [0x2c5e34, 0x336a38, 0x3a763e, 0x42823f];
  for (let k = 0; k < 5; k++) {
    const w = (2.4 - k * 0.42) * s;
    vb.box(x, (1.3 + k * 0.75) * s, z, w, 0.8 * s, w, cols[Math.min(k, 3)], 'foliage');
  }
  vb.box(x, 5.0 * s, z, 0.3 * s, 0.5 * s, 0.3 * s, 0x42823f, 'foliage');
}
const AUTUMN = [0xc4622a, 0xd9822e, 0xe0a23a];
function bush(vb, x, z, s = 1, c = 0x3f7f36) {
  vb.box(x, 0.42 * s, z, 1.0 * s, 0.8 * s, 1.0 * s, c, 'foliage');
  vb.box(x, 0.9 * s, z, 0.6 * s, 0.3 * s, 0.6 * s, c, 'foliage');
}

// lot boundary along the front lawn edge; gaps: walkway at z0, driveway [d0,d1]
function boundary(vb, kind, z0, gaps, trim) {
  const fx = -5.25;
  const inGap = (z) => gaps.some(([a, b]) => z > a && z < b);
  const za = z0 - LOT / 2 + 0.3, zb = z0 + LOT / 2 - 0.3;
  if (kind === 'picket') {
    for (let z = za; z < zb; z += 0.55) {
      if (inGap(z)) continue;
      vb.box(fx, 0.55, z, 0.1, 1.0, 0.16, 0xf1eadb, 'wood');
      vb.box(fx, 1.1, z, 0.1, 0.14, 0.16, 0xf1eadb, 'wood');
    }
    for (const y of [0.4, 0.85]) vb.box(fx - 0.07, y, z0, 0.06, 0.1, LOT - 0.6, 0xe6dfcc, 'wood');
  } else if (kind === 'stone') {
    for (let z = za; z < zb; z += 0.6) {
      if (inGap(z)) continue;
      vb.box(fx, 0.3, z, 0.42, 0.56, 0.58, 0x9a9084, 'stone');
      vb.box(fx, 0.62, z, 0.5, 0.1, 0.6, 0xb0a698, 'stone');
    }
    for (const [a, b] of gaps) for (const z of [a - 0.1, b + 0.1]) if (z > za && z < zb) vb.box(fx, 0.45, z, 0.56, 0.9, 0.5, 0x8a8074, 'stone');
  } else if (kind === 'rail') {
    for (let z = za; z <= zb + 0.01; z += 1.9) {
      if (inGap(z)) continue;
      vb.box(fx, 0.55, z, 0.2, 1.1, 0.2, 0x7a5532, 'wood');
    }
    for (const y of [0.5, 0.9]) for (let z = za; z < zb; z += 0.3) {
      if (inGap(z) || inGap(z + 0.3)) continue;
      vb.box(fx, y + ((Math.round(z * 10) % 2) ? 0.03 : -0.03), z + 0.15, 0.1, 0.12, 0.32, 0x8a6238, 'wood');
    }
  } else if (kind === 'hedge') {
    for (let z = za; z < zb; z += 0.5) {
      if (inGap(z)) continue;
      vb.box(fx, 0.45, z, 0.7, 0.86, 0.52, 0x356e30, 'foliage');
      vb.box(fx, 0.9, z, 0.56, 0.1, 0.5, 0x3f7f36, 'foliage');
    }
  } else if (kind === 'slat') {
    for (let z = za; z <= zb + 0.01; z += 2.2) {
      if (inGap(z)) continue;
      vb.box(fx, 0.6, z, 0.18, 1.2, 0.18, 0x2e2a30, 'plain');
    }
    for (const y of [0.35, 0.62, 0.89, 1.14]) for (let z = za; z < zb; z += 0.4) {
      if (inGap(z) || inGap(z + 0.4)) continue;
      vb.box(fx, y, z + 0.2, 0.08, 0.16, 0.42, 0xa8703e, 'wood');
    }
  }
}

function buildHouse(i) {
  curLot = i;
  const z0 = i * LOT + 6;
  const arch = ARCH[mod(i, 5)];
  const vb = new VB();
  const lawnC = [0x7cab45, 0x74a340, 0x82b04a][mod(i, 3)];
  vb.box(-6.6, 0.0, z0, 3.4, 0.06, LOT - 0.3, lawnC, 'grass');
  const gaps = [[z0 - 0.8, z0 + 0.8]];
  const treeKind = mod(i, 3); // 0 oak, 1 pine, 2 autumn

  if (arch === 'bungalow') {
    const pal = [{ wall: 0xefe3c4, roof: 0x6b4a3a, trim: 0x3f6f8f }, { wall: 0x7d9a4a, roof: 0x5a3a30, trim: 0xf3ead2 }][mod(i, 2)];
    const w = 5.6, d = 8.4, front = -8.3, cx = front - w / 2, wallH = 2.6, base = 0.45;
    vb.box(-6.65, 0.025, z0, 3.2, 0.06, 1.2, 0xc9bfae, 'concrete');
    vb.box(cx, 0.22, z0, w + 0.3, 0.46, d + 0.3, 0x8d8478, 'stone');
    vb.box(cx, base + wallH / 2, z0, w, wallH, d, pal.wall, 'siding');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) vb.box(cx + sx * w / 2, base + wallH / 2, z0 + sz * d / 2, 0.22, wallH, 0.22, pal.trim, 'wood');
    const top = gableZ(vb, cx, z0, w, d, base + wallH, 5, 0.4, pal.roof, 1.0);
    chimney(vb, cx - 1.2, z0 - d / 3, top - 1.0, 0x9c4a38);
    doorF(vb, front, z0, 0x3f6f8f);
    for (const wz of [-2.6, 2.6]) winF(vb, front, 1.85, z0 + wz, 1.2, 1.2, pal.trim, 0x3f6f8f);
    // full covered porch
    vb.box(front + 1.0, 0.32, z0, 2.0, 0.3, d - 0.4, 0xa88a62, 'wood');
    vb.box(front + 2.2, 0.16, z0, 0.5, 0.22, 1.5, 0xb89a72, 'wood');
    for (const pz of [-3.7, -1.35, 1.35, 3.7]) {
      vb.box(front + 1.8, 0.72, z0 + pz, 0.42, 0.5, 0.42, 0x9a9084, 'stone');
      vb.box(front + 1.8, 1.85, z0 + pz, 0.26, 1.8, 0.26, pal.trim, 'wood');
    }
    vb.box(front + 1.85, 2.72, z0, 0.2, 0.5, d - 0.2, pal.trim, 'wood'); // porch beam
    for (let s = 0; s < 3; s++) vb.box(front + 1.05 + s * 0.0, 3.0 + s * 0.26, z0, 2.5 - s * 0.7, 0.26, d + 0.2 - s * 0.0, pal.roof, 'roof');
    rockingChair(vb, front + 1.0, z0 - 2.3);
    bench(vb, front + 1.0, z0 + 2.4, 0x6f8f9a);
    pot(vb, front + 1.6, z0 - 3.3, 0.47, 0xe0507a);
    pot(vb, front + 1.6, z0 + 3.4, 0.47, 0xf2c230);
    lantern(vb, front + 0.2, 2.3, z0 + 0.85);
    boundary(vb, 'picket', z0, gaps);
    flowerBed(vb, -6.0, z0 - 2.6, 2.0, [0xe0507a, 0xf2c230, 0xf4f0e6]);
    flamingo(vb, -6.4, z0 + 2.6);
    if (treeKind === 1) pine(vb, -7.2, z0 - 4.9, 0.95); else oak(vb, -7.0, z0 - 4.9, treeKind === 2 ? AUTUMN : undefined, 0.9);
    trashCan(vb, -4.75, z0 + 4.6);
  } else if (arch === 'colonial') {
    const pal = [{ wall: 0xd9d2c0, roof: 0x3d3446, trim: 0x2f4a6a }, { wall: 0x8fb0c8, roof: 0x4a3b55, trim: 0xf1eadb }][mod(i, 2)];
    const w = 5.8, d = 6.2, zc = z0 - 2.2, front = -9.0, cx = front - w / 2, wallH = 5.2, base = 0.4;
    const gz = z0 + 3.3, gfront = -8.4, gw = 5.2, gd = 4.0, gcx = gfront - gw / 2;
    // driveway across lawn to garage
    vb.box(-6.7, 0.02, gz, 3.6, 0.06, 3.2, 0xa9a090, 'concrete');
    vb.box(-7.0, 0.025, z0 - 0.4, 4.2, 0.06, 1.1, 0xc9bfae, 'concrete');
    gaps.push([gz - 1.8, gz + 1.8]);
    // main two-story block
    vb.box(cx, 0.2, zc, w + 0.3, 0.4, d + 0.3, 0x8d8478, 'stone');
    vb.box(cx, base + wallH / 2, zc, w, wallH, d, pal.wall, 'siding');
    vb.box(cx, base + 2.75, zc, w + 0.12, 0.16, d + 0.12, pal.trim, 'wood'); // floor band
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) vb.box(cx + sx * w / 2, base + wallH / 2, zc + sz * d / 2, 0.24, wallH, 0.24, pal.trim, 'wood');
    const top = gableZ(vb, cx, zc, w, d, base + wallH, 5, 0.42, pal.roof, 0.8);
    chimney(vb, cx - 1.6, zc - d / 2 + 0.6, top - 1.2, 0x9c4a38);
    doorF(vb, front, zc, 0x8a2e26);
    vb.box(front + 0.7, 2.75, zc, 1.4, 0.16, 2.0, pal.trim, 'wood'); // door hood
    for (const s of [-1, 1]) vb.box(front + 1.2, 1.5, zc + s * 0.9, 0.16, 2.3, 0.16, pal.trim, 'wood');
    for (const wz of [-2.0, 2.0]) winF(vb, front, 1.8, zc + wz, 1.3, 1.0, pal.trim, pal.trim === 0x2f4a6a ? 0x2f4a6a : 0x2f4a6a);
    for (const wz of [-2.0, 0, 2.0]) winF(vb, front, 4.35, zc + wz, 1.2, 1.0, pal.trim, 0x2f4a6a);
    // second-floor bay window over the door
    vb.box(front + 0.35, 4.3, zc, 0.7, 1.5, 1.8, pal.wall, 'siding');
    vb.box(front + 0.72, 4.3, zc, 0.06, 1.15, 1.3, 0xffffff, 'window');
    regWin(front + 0.8, 4.3, zc, 1.15, 1.3);
    vb.box(front + 0.4, 5.15, zc, 0.9, 0.18, 2.1, pal.roof, 'roof');
    lantern(vb, front + 0.2, 2.35, zc + 0.9);
    // attached garage
    vb.box(gcx, 0.15, gz, gw + 0.2, 0.3, gd + 0.2, 0x8d8478, 'concrete');
    vb.box(gcx, 0.3 + 1.4, gz, gw, 2.8, gd, pal.wall, 'siding');
    const gt = gableZ(vb, gcx, gz, gw, gd, 3.1, 4, 0.36, pal.roof, 0.6);
    // paneled garage door
    vb.box(gfront + 0.05, 1.45, gz, 0.1, 2.3, 3.0, 0xf1eadb, 'wood');
    for (let r = 0; r < 4; r++) for (const s of [-1, 1]) vb.box(gfront + 0.11, 0.62 + r * 0.56, gz + s * 0.72, 0.04, 0.4, 1.2, 0xd8d0bc, 'wood');
    vb.box(gfront + 0.12, 2.25, gz, 0.03, 0.3, 2.6, 0xfff1d0, 'window');
    // driveway basketball hoop
    const hz = gz;
    vb.box(-5.95, 1.75, hz, 0.2, 3.5, 0.2, 0x2e2a30, 'plain');
    vb.box(-6.35, 3.4, hz, 0.8, 0.14, 0.14, 0x2e2a30, 'plain');
    vb.box(-6.8, 3.3, hz, 0.1, 1.0, 1.5, 0xf4f0e6, 'plain');
    vb.box(-6.86, 3.25, hz, 0.03, 0.36, 0.5, 0xd0302a, null);
    vb.box(-7.12, 2.76, hz, 0.52, 0.06, 0.52, 0xe0602a, null);
    vb.box(-5.95, 0.12, hz, 0.7, 0.24, 0.7, 0x6a6a72, 'concrete');
    boundary(vb, 'hedge', z0, gaps);
    bush(vb, front + 0.6, zc - 2.0, 0.8);
    bush(vb, front + 0.6, zc + 2.0, 0.8);
    if (treeKind === 1) pine(vb, -7.0, z0 - 5.2, 1.05); else oak(vb, -6.9, z0 - 5.2, treeKind === 2 ? AUTUMN : undefined, 1.0);
    trashCan(vb, -4.75, gz + 2.1, 0x3d5a80);
  } else if (arch === 'cottage') {
    const pal = [{ wall: 0xd98a4a, roof: 0x4b3a55, trim: 0xf6efdc }, { wall: 0xefe3c4, roof: 0x6e3a4a, trim: 0x4a6a4a }][mod(i, 2)];
    const w = 5.0, d = 5.8, front = -9.2, cx = front - w / 2, wallH = 2.7, base = 0.75;
    // winding stepping-stone path
    const stones = [[-5.6, 0], [-6.3, 0.35], [-7.0, -0.1], [-7.7, 0.4], [-8.5, 0.1]];
    for (const [sx, dz] of stones) vb.box(sx, 0.05, z0 + dz, 0.62, 0.08, 0.56, 0xb8b0a2, 'stone', (dz * 2));
    // stone foundation
    vb.box(cx, 0.37, z0, w + 0.4, 0.75, d + 0.4, 0x8a8074, 'stone');
    vb.box(cx, base + wallH / 2, z0, w, wallH, d, pal.wall, 'siding');
    const rb = base + wallH;
    const top = gableX(vb, cx, z0, w, d, rb, 7, 0.46, pal.roof, 0.7);
    chimney(vb, cx - w / 2 + 0.7, z0 - d / 2 + 0.9, top - 1.4, 0x8a8074, 'stone');
    doorF(vb, front, z0 - 1.2, 0x4a7a5a, 1.0, 2.0, base);
    winF(vb, front, base + 1.5, z0 + 1.2, 1.1, 1.2, pal.trim, pal.trim);
    // dormer protruding from the street-facing roof slope
    vb.box(front - 0.2, rb + 1.3, z0, 1.6, 1.7, 2.1, pal.wall, 'siding');
    vb.box(front + 0.62, rb + 1.3, z0, 0.08, 1.15, 1.25, pal.trim, 'wood');
    vb.box(front + 0.67, rb + 1.3, z0, 0.06, 0.95, 1.05, 0xffffff, 'window');
    regWin(front + 0.78, rb + 1.3, z0, 0.95, 1.05);
    vb.box(front + 0.71, rb + 1.3, z0, 0.04, 0.95, 0.07, pal.trim, null);
    for (let s = 0; s < 3; s++) vb.box(front - 0.15, rb + 2.24 + s * 0.24, z0, 1.9 - s * 0.1, 0.24, 2.6 - s * 0.8, pal.roof, 'roof');
    // steps
    vb.box(front + 0.35, base - 0.2, z0 - 1.2, 0.7, 0.36, 1.4, 0x9a9084, 'stone');
    vb.box(front + 0.9, 0.2, z0 - 1.2, 0.5, 0.3, 1.4, 0xa89e90, 'stone');
    // garden arch / trellis over the path
    for (const s of [-1, 1]) vb.box(-7.3, 1.2, z0 + s * 0.95, 0.14, 2.4, 0.14, 0xf1eadb, 'wood');
    vb.box(-7.3, 2.45, z0, 0.16, 0.14, 2.1, 0xf1eadb, 'wood');
    vb.box(-7.3, 2.62, z0, 0.5, 0.2, 1.4, 0x4c8a3c, 'foliage');
    for (const s of [-1, 1]) vb.box(-7.22, 1.4, z0 + s * 0.95, 0.2, 1.4, 0.22, 0x4c8a3c, 'foliage');
    vb.box(-7.2, 2.3, z0 + 0.6, 0.16, 0.16, 0.16, 0xe0507a, null);
    vb.box(-7.2, 1.8, z0 - 0.95, 0.16, 0.16, 0.16, 0xf2c230, null);
    boundary(vb, 'stone', z0, gaps);
    flowerBed(vb, -6.2, z0 - 3.0, 2.4, [0xe0507a, 0xb060d0, 0xf2c230, 0xf4f0e6]);
    flowerBed(vb, -6.2, z0 + 3.0, 2.4, [0xf2c230, 0xe0507a, 0xffffff]);
    gnome(vb, -6.0, z0 + 1.5);
    if (treeKind === 1) pine(vb, -7.4, z0 + 4.8, 1.0); else oak(vb, -7.2, z0 + 4.9, treeKind === 2 ? AUTUMN : undefined, 0.85);
    lantern(vb, front + 0.2, base + 2.1, z0 - 0.3);
  } else if (arch === 'shop') {
    const brick = [0xb5563e, 0xa04a38][mod(i, 2)];
    const w = 6.2, d = 9.2, front = -8.0, cx = front - w / 2, wallH = 5.4, base = 0.3;
    vb.box(-6.5, 0.025, z0 - 1.0, 3.0, 0.06, 1.4, 0xc9bfae, 'concrete');
    vb.box(cx, 0.15, z0, w + 0.3, 0.3, d + 0.3, 0x7a7268, 'stone');
    vb.box(cx, base + wallH / 2, z0, w, wallH, d, brick, 'brick');
    // upper story band + cornice
    vb.box(cx, base + 2.9, z0, w + 0.16, 0.2, d + 0.16, 0xe8dcc0, 'stone');
    vb.box(cx, base + wallH + 0.15, z0, w + 0.5, 0.3, d + 0.5, 0xe8dcc0, 'stone');
    vb.box(cx, base + wallH + 0.42, z0, w + 0.2, 0.26, d + 0.2, 0x4a3a3a, 'roof');
    // rooftop vent / AC
    vb.box(cx - 0.6, base + wallH + 0.95, z0 + 1.6, 1.4, 0.9, 1.6, 0x9aa0a6, 'metal');
    for (let k = 0; k < 3; k++) vb.box(cx + 0.12, base + wallH + 0.75 + k * 0.22, z0 + 1.6, 0.04, 0.08, 1.3, 0x3a3a42, null);
    vb.box(cx + 1.2, base + wallH + 0.9, z0 - 2.4, 0.6, 0.8, 0.6, 0x7a7268, 'metal');
    // storefront: wide glowing window + door
    vb.box(front + 0.05, 1.55, z0 + 1.7, 0.1, 2.1, 3.6, 0x2f4a3a, 'wood');
    vb.box(front + 0.1, 1.6, z0 + 1.7, 0.06, 1.8, 3.3, 0xffffff, 'window');
    regWin(front + 0.2, 1.6, z0 + 1.7, 1.8, 3.3);
    for (const dz of [-0.8, 0.8]) vb.box(front + 0.14, 1.6, z0 + 1.7 + dz, 0.04, 1.8, 0.08, 0x2f4a3a, null);
    vb.box(front + 0.1, 0.62, z0 + 1.7, 0.12, 0.5, 3.6, 0x2f4a3a, 'wood');
    doorF(vb, front, z0 - 1.6, 0x6a2e26, 1.1, 2.2, base);
    // striped awning
    for (let k = 0; k < 9; k++) {
      const zz = z0 - 0.4 + k * 0.5;
      vb.box(front + 0.75, 2.75, zz, 1.5, 0.12, 0.5, k % 2 ? 0xf4efe2 : 0xc8372d, 'fabric', 0, -0.28);
      vb.box(front + 1.45, 2.36, zz, 0.08, 0.36, 0.5, k % 2 ? 0xf4efe2 : 0xc8372d, 'fabric');
    }
    // upper windows
    for (const wz of [-3.0, -1.0, 1.0, 3.0]) winF(vb, front, 4.25, z0 + wz, 1.2, 1.0, 0xe8dcc0);
    // sidewalk A-frame chalkboard + newspaper rack near curb
    vb.box(-5.75, 0.55, z0 - 3.6, 0.1, 0.95, 0.7, 0x2a3a30, 'wood', 0, 0.18);
    vb.box(-5.45, 0.55, z0 - 3.6, 0.1, 0.95, 0.7, 0x3a2a22, 'wood', 0, -0.18);
    vb.box(-5.76, 0.62, z0 - 3.6, 0.02, 0.5, 0.46, 0xd8d0b0, null, 0, 0.18);
    vb.box(-4.55, 0.62, z0 + 4.2, 0.5, 1.0, 0.56, 0xd8a020, 'metal');
    vb.box(-4.28, 0.8, z0 + 4.2, 0.04, 0.42, 0.42, 0xf4f0e6, 'paper');
    vb.box(-4.55, 1.18, z0 + 4.2, 0.56, 0.12, 0.62, 0x2e5aa0, 'metal');
    boundary(vb, 'open', z0, gaps);
    pot(vb, front + 0.5, z0 - 3.8, 0.05, 0xe0507a, 1.2);
    pot(vb, front + 0.5, z0 + 4.0, 0.05, 0xf2c230, 1.2);
    birdbath(vb, -6.6, z0 + 3.6);
  } else {
    // mid-century split-level / flat roof
    const pal = [{ wall: 0xe6dcc4, roof: 0x3a3440, trim: 0xc8703a }, { wall: 0xc8b89a, roof: 0x3a3440, trim: 0x3f7f86 }][mod(i, 2)];
    const w = 5.6, d = 8.6, front = -8.8, cx = front - w / 2, base = 0.35;
    const dz0 = z0 + 3.2;
    vb.box(-6.7, 0.02, dz0, 3.6, 0.06, 2.8, 0xb0a694, 'concrete');
    vb.box(-6.8, 0.025, z0 - 1.2, 3.0, 0.06, 1.2, 0xc9bfae, 'concrete');
    gaps.push([dz0 - 1.6, dz0 + 1.6]);
    vb.box(cx, 0.18, z0, w + 0.3, 0.36, d + 0.3, 0x8d8478, 'concrete');
    // lower wing (front-left part) with carport-ish garage
    vb.box(cx + 0.3, base + 1.35, z0 + 2.6, w - 0.6, 2.7, 3.2, pal.trim, 'wood');
    vb.box(front - 0.25, 1.5, dz0, 0.1, 2.2, 2.4, 0x5a4636, 'wood');
    for (let r = 0; r < 5; r++) vb.box(front - 0.19, 0.62 + r * 0.44, dz0, 0.03, 0.06, 2.3, 0x3a2c22, null);
    // upper main volume, cantilevered toward the street
    vb.box(cx + 0.5, base + 1.35, z0 - 1.6, w - 1.0, 2.7, 5.2, pal.wall, 'siding');
    vb.box(cx + 0.9, base + 4.0, z0 - 1.0, w + 0.6, 2.6, 6.6, pal.wall, 'siding');
    // tall picture windows
    vb.box(front + 0.95, 4.35, z0 - 2.6, 0.08, 1.9, 2.2, 0x2a2630, 'wood');
    vb.box(front + 1.0, 4.35, z0 - 2.6, 0.05, 1.7, 2.0, 0xffffff, 'window');
    regWin(front + 1.08, 4.35, z0 - 2.6, 1.7, 2.0);
    vb.box(front + 1.03, 4.35, z0 - 2.6, 0.03, 1.7, 0.07, 0x2a2630, null);
    vb.box(front + 0.06, 1.9, z0 - 2.4, 0.08, 1.6, 1.8, 0x2a2630, 'wood');
    vb.box(front + 0.1, 1.9, z0 - 2.4, 0.05, 1.4, 1.6, 0xffffff, 'window');
    regWin(front + 0.18, 1.9, z0 - 2.4, 1.4, 1.6);
    doorF(vb, front + 0.02, z0 - 0.2, pal.trim, 1.0, 2.1, base);
    // flat overhanging roof with exposed beams
    vb.box(cx + 0.9, base + 5.45, z0 - 1.0, w + 2.0, 0.3, 7.8, pal.roof, 'roof');
    for (let k = 0; k < 7; k++) vb.box(cx + 0.9, base + 5.22, z0 - 4.4 + k * 1.1, w + 2.3, 0.16, 0.18, 0x6b4526, 'wood');
    vb.box(cx + 0.3, 3.2, z0 + 2.6, w + 0.4, 0.26, 3.8, pal.roof, 'roof');
    // geometric planter boxes
    for (const [px, pz, s] of [[-6.3, z0 - 3.8, 1.0], [-7.1, z0 - 4.6, 0.8], [-6.2, z0 + 0.9, 0.9]]) {
      vb.box(px, 0.3 * s, pz, 0.9 * s, 0.6 * s, 0.9 * s, 0xb8b0a2, 'concrete');
      vb.box(px, 0.72 * s, pz, 0.7 * s, 0.3 * s, 0.7 * s, 0x3f7f36, 'foliage');
      vb.box(px, 1.05 * s, pz, 0.36 * s, 0.5 * s, 0.36 * s, 0x4c8a3c, 'foliage');
    }
    boundary(vb, 'slat', z0, gaps);
    if (treeKind === 1) pine(vb, -7.3, z0 - 5.0, 1.1); else oak(vb, -7.0, z0 + 5.2, treeKind === 2 ? AUTUMN : undefined, 0.9);
    lantern(vb, front + 0.2, 2.4, z0 + 0.55);
  }
  // vary boundary a bit across repeats: every other cycle swap fence style for extra variety
  const root = vb.build(world, { thickness: 0.05 });
  houses.push(root);

  const subscriber = mod(i, 4) !== 3;
  buildMailbox(z0 + 1.3, subscriber, i);
}

function buildMailbox(z, subscriber, i) {
  const g = new THREE.Group(); g.position.set(-MAILBOX_X, 0.1, z); world.add(g);
  const vb = new VB();
  const body = subscriber ? 0x3b5fa8 : 0x6d6a70;
  const mv = subscriber ? 0 : mod(Math.floor(i / 4), 3); // non-subscribers vary: 0 rural, 1 flower-box post, 2 brick pillar
  if (mv === 2) {
    vb.box(0, 0.55, 0, 0.5, 1.1, 0.5, 0xa8563e, 'brick');
    vb.box(0, 1.12, 0, 0.62, 0.1, 0.62, 0xd8ccb4, 'stone');
  } else {
    vb.box(0, 0.55, 0, 0.18, 1.1, 0.18, mv === 1 ? 0xf1eadb : 0x6b4526, 'wood');
  }
  if (mv === 1) {
    vb.box(0, 0.92, 0.0, 0.36, 0.26, 0.9, 0x8a5a36, 'wood');
    for (const dz of [-0.28, 0, 0.28]) vb.box(0, 1.12, dz, 0.3, 0.18, 0.2, [0xe0507a, 0xf2c230, 0xd060c0][Math.round(dz * 3) + 1], 'foliage');
  }
  vb.box(0, 1.25, 0, 0.62, 0.5, 0.95, body, 'metal');
  vb.box(0, 1.52, 0, 0.5, 0.1, 0.95, mv === 1 ? 0x3f6f5a : body, 'metal');
  if (mv === 0 && !subscriber) { vb.box(0, 1.6, 0, 0.42, 0.1, 0.95, body, 'metal'); vb.box(0, 1.68, 0, 0.22, 0.08, 0.95, body, 'metal'); }
  // door facing road (+x)
  const door = new VB();
  door.box(0.33, 1.27, 0, 0.06, 0.46, 0.86, subscriber ? 0x2c4a8a : 0x5a5860, 'metal');
  const doorMesh = door.build(g, { thickness: 0.03 });
  // flag
  const flag = new VB();
  flag.box(0.0, 0.0, 0.0, 0.05, 0.5, 0.05, 0x222222, null);
  flag.box(0.0, 0.42, 0.12, 0.04, 0.2, 0.26, subscriber ? 0xe0302a : 0x777777, null);
  const flagMesh = flag.build(g, { thickness: 0.025 });
  flagMesh.position.set(0.36, 1.15, 0.25);
  if (!subscriber) flagMesh.rotation.z = Math.PI; // flag down
  vb.build(g, { thickness: 0.035 });
  let beacon = null;
  if (subscriber) {
    beacon = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 4, 1), new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 4; ring.position.y = 0.04;
    beacon.add(ring);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.22, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 0.5), beamMat); beam.position.y = 3.2; beam.rotation.y = Math.PI / 4;
    beacon.add(beam);
    const star = new VB();
    star.box(0, 0, 0, 0.34, 0.34, 0.34, 0xffe14a, null, Math.PI / 4, Math.PI / 4);
    const sm = star.build(beacon, { thickness: 0.03, shadow: false }); sm.position.y = 5.0;
    beacon.userData.star = sm;
    g.add(beacon);
  }
  mailboxes.push({ g, z, x: MAILBOX_X, subscriber, door: doorMesh, flag: flagMesh, beacon, hit: false, broken: false });
}

const NLOTS = Math.ceil(STREET_LEN / LOT) + 1;
for (let i = -1; i < NLOTS; i++) buildHouse(i);

// ------------------------------------------------------------------ right side dressing
function buildCar(color, len = 3.6) {
  const vb = new VB();
  vb.box(0, 0.62, 0, 1.7, 0.6, len, color, 'metal');
  vb.box(0, 1.15, -0.2, 1.5, 0.55, len * 0.5, color, 'metal');
  vb.box(0, 1.18, -0.2 + len * 0.25 + 0.02, 1.36, 0.42, 0.06, 0xfff1d0, 'window');
  vb.box(0, 1.18, -0.2 - len * 0.25 - 0.02, 1.36, 0.42, 0.06, 0xfff1d0, 'window');
  for (const sx of [-0.78, 0.78]) vb.box(sx, 1.18, -0.2, 0.05, 0.4, len * 0.42, 0xfff1d0, 'window');
  for (const sx of [-0.85, 0.85]) for (const sz of [-len * 0.32, len * 0.32]) vb.box(sx, 0.36, sz, 0.25, 0.7, 0.7, 0x1c1a20, 'plain');
  vb.box(0, 0.62, len / 2 + 0.03, 1.5, 0.2, 0.08, 0xd8d2c4, null);
  vb.box(0, 0.62, -len / 2 - 0.03, 1.5, 0.2, 0.08, 0xd8d2c4, null);
  for (const sx of [-0.55, 0.55]) vb.box(sx, 0.72, len / 2 + 0.04, 0.35, 0.2, 0.06, 0xfff1b0, null);
  return vb;
}
{
  const vb = new VB();
  for (let z = 4, k = 0; z < STREET_LEN; z += 12, k++) {
    // lampposts
    if (k % 2 === 0) {
      vb.box(5.3, 2.4, z, 0.22, 4.8, 0.22, 0x2e2a36, 'plain');
      vb.box(4.9, 4.75, z, 0.9, 0.16, 0.16, 0x2e2a36, 'plain');
      vb.box(4.5, 4.6, z, 0.4, 0.35, 0.4, 0xffe6a0, null);
    }
    // hedges / trees
    if (k % 3 === 1) {
      vb.box(6.6, 0.6, z + 3, 1.4, 1.1, 3.2, 0x3c7a34, 'foliage');
    }
    if (k % 2 === 1) {
      vb.box(7.6, 1.4, z + 6, 0.5, 2.8, 0.5, 0x6b4526, 'wood');
      vb.box(7.6, 3.4, z + 6, 2.6, 1.3, 2.6, k % 4 === 1 ? 0x3f7f36 : 0xb5762e, 'foliage');
      vb.box(7.6, 4.4, z + 6, 1.8, 0.9, 1.8, k % 4 === 1 ? 0x4c9140 : 0xc98a36, 'foliage');
    }
    // right side houses far
    vb.box(12.5, 2.0, z + 2, 6, 4, 8, WALLS[(k + 2) % WALLS.length].wall, 'siding');
    for (let s = 0; s < 4; s++) vb.box(12.5, 4.2 + s * 0.42, z + 2, 6.8 - s * 1.6, 0.44, 8.8, WALLS[(k + 2) % WALLS.length].roof, 'roof');
  }
  vb.build(world, { thickness: 0.05 });
  // parked cars on right curb
  const carCols = [0xc8453a, 0x3d6fb5, 0xe0d8c0, 0x3f8f6a, 0xd9a93a];
  for (let z = 14, k = 0; z < STREET_LEN; z += 22, k++) {
    const c = buildCar(carCols[k % carCols.length]).build(world, { thickness: 0.05 });
    c.position.set(-2.35, 0, z);
  }
}

// ------------------------------------------------------------------ obstacles
const obstacles = []; // {type, x, z, r, h, mesh, ...}
function addObstacle(type, x, z, opts = {}) {
  let mesh; let r = 0.6, h = 0.8, jumpable = true;
  if (type === 'cone') {
    const vb = new VB();
    vb.box(0, 0.06, 0, 0.7, 0.12, 0.7, 0x2a2630, 'plain');
    vb.box(0, 0.3, 0, 0.5, 0.36, 0.5, 0xf26a1b, 'hazard');
    vb.box(0, 0.52, 0, 0.52, 0.1, 0.52, 0xf6f1e6, 'hazard');
    vb.box(0, 0.72, 0, 0.34, 0.32, 0.34, 0xf26a1b, 'hazard');
    vb.box(0, 0.95, 0, 0.2, 0.16, 0.2, 0xf26a1b, 'plain');
    mesh = vb.build(world, { thickness: 0.035 }); r = 0.45; h = 1.0;
  } else if (type === 'trench') {
    const vb = new VB();
    vb.box(0, -0.25, 0, 4.2, 0.5, 1.8, 0x2a1f1a, 'concrete');
    vb.box(0, -0.02, 0, 3.8, 0.04, 1.5, 0x120d0b, null);
    // striped barricades front and back
    for (const sz of [-1.25, 1.25]) {
      for (const sx of [-1.8, 1.8]) vb.box(sx, 0.45, sz, 0.14, 0.9, 0.14, 0x6b4526, 'wood');
      for (let k = 0; k < 6; k++) vb.box(-1.75 + k * 0.7 + 0.35, 0.78, sz, 0.7, 0.34, 0.1, 0xf2c230, 'hazard');
    }
    mesh = vb.build(world, { thickness: 0.035 }); r = 1.0; h = 0.0;
    obstacles.push({ type, x, z, hw: 2.1, hd: 0.95, h, mesh, hit: false });
    mesh.position.set(-x, 0, z); return;
  } else if (type === 'puddle') {
    const vb = new VB();
    vb.box(0, 0.015, 0, 2.2, 0.03, 1.8, 0x2f6fc0, null);
    vb.box(0.3, 0.035, -0.2, 1.0, 0.01, 0.3, 0x7fb4ee, null);
    mesh = vb.build(world, { outline: false, shadow: false }); r = 1.0;
    obstacles.push({ type, x, z, hw: 1.1, hd: 0.9, h: 0, mesh, hit: false });
    mesh.position.set(-x, 0, z); return;
  } else if (type === 'ramp') {
    const vb = new VB();
    for (let s = 0; s < 4; s++) vb.box(0, 0.08 + s * 0.0, -0.6 + s * 0.35, 1.8, 0.16 + s * 0.14, 0.36, 0xb08a55, 'wood');
    mesh = vb.build(world, { thickness: 0.035 });
    obstacles.push({ type, x, z, hw: 0.9, hd: 0.8, h: 0, mesh, hit: false });
    mesh.position.set(-x, 0, z); return;
  } else if (type === 'dog') {
    const vb = new VB();
    const c = 0xa8703a, dk = 0x6e4422;
    vb.box(0, 0.55, 0, 0.5, 0.45, 1.0, c, 'plain');
    vb.box(0, 0.85, 0.6, 0.46, 0.44, 0.46, c, 'plain');
    vb.box(0, 0.72, 0.92, 0.26, 0.22, 0.26, dk, 'plain');
    vb.box(-0.16, 1.12, 0.55, 0.12, 0.26, 0.16, dk, 'plain');
    vb.box(0.16, 1.12, 0.55, 0.12, 0.26, 0.16, dk, 'plain');
    vb.box(-0.12, 0.9, 0.84, 0.08, 0.08, 0.04, 0x111111, null);
    vb.box(0.12, 0.9, 0.84, 0.08, 0.08, 0.04, 0x111111, null);
    for (const sx of [-0.17, 0.17]) for (const sz of [-0.35, 0.35]) vb.box(sx, 0.18, sz, 0.16, 0.36, 0.16, dk, 'plain');
    vb.box(0, 0.85, -0.6, 0.12, 0.12, 0.4, dk, 'plain', 0, 0.6);
    vb.box(0, 0.62, 0.1, 0.54, 0.12, 0.2, 0xd0302a, null); // collar
    mesh = vb.build(world, { thickness: 0.035 });
    obstacles.push({ type, x, z, r: 0.55, h: 0.9, mesh, hit: false, baseX: x, phase: Math.random() * 6 });
    mesh.position.set(-x, 0, z); return;
  } else if (type === 'car') {
    mesh = buildCar(opts.color || 0xd8d0b8, 3.8).build(world, { thickness: 0.05 });
    obstacles.push({ type, x, z, hw: 0.95, hd: 2.0, h: 1.6, mesh, hit: false, vz: opts.vz || 0 });
    mesh.position.set(-x, 0, z); return;
  }
  mesh.position.set(-x, 0, z);
  obstacles.push({ type, x, z, r, h, mesh, hit: false });
}

// authored obstacle layout (ahead of start so screenshots read well)
addObstacle('cone', 1.6, 17);
addObstacle('cone', 2.2, 18.6);
addObstacle('dog', -3.9, 24);
addObstacle('trench', -0.9, 33);
addObstacle('puddle', 1.8, 41);
addObstacle('cone', -1.8, 47);
addObstacle('car', 1.2, 56, { vz: 2.2, color: 0xc8453a });
addObstacle('ramp', -1.2, 66);
addObstacle('dog', -1.0, 76);
addObstacle('cone', 0.6, 84);
addObstacle('trench', 1.0, 94);
addObstacle('car', -1.6, 106, { vz: 0, color: 0x3d6fb5 });
addObstacle('puddle', -0.4, 116);
for (let z = 126; z < STREET_LEN - 12; z += 11) {
  const k = Math.floor(z / 11) % 5;
  const x = [-2.0, 1.4, -0.4, 2.0, -1.2][k];
  addObstacle(['cone', 'dog', 'puddle', 'trench', 'cone'][k], x, z);
}
for (const o of obstacles) { o.initX = o.x; o.initZ = o.z; }

// ------------------------------------------------------------------ finish arch at STREET_LEN
{
  const vb = new VB();
  const fz = STREET_LEN;
  // checkered asphalt finish strip
  for (let k = 0; k < 8; k++) {
    for (let r = 0; r < 2; r++) {
      const col = (k + r) % 2 === 0 ? 0xf6f2e6 : 0x16121c;
      vb.box(-2.8 + k * 0.8, 0.018, fz - 0.4 + r * 0.8, 0.78, 0.02, 0.78, col, null);
    }
  }
  // left & right striped pillars
  for (const px of [-3.65, 3.65]) {
    vb.box(px, 0.25, fz, 0.85, 0.5, 0.85, 0x262030, 'concrete');
    for (let s = 0; s < 6; s++) {
      vb.box(px, 0.9 + s * 0.8, fz, 0.52, 0.8, 0.52, s % 2 === 0 ? 0xd8302a : 0xf6f2e6, 'plain');
    }
    vb.box(px, 5.95, fz, 0.75, 0.45, 0.75, 0xffd23a, null);
  }
  // overhead banner beam + checkered trim
  vb.box(0, 5.45, fz, 8.2, 1.05, 0.55, 0x17131d, 'plain');
  vb.box(0, 5.45, fz - 0.3, 7.2, 0.65, 0.08, 0xffd23a, null);
  for (let k = 0; k < 10; k++) {
    vb.box(-3.6 + k * 0.8, 6.1, fz, 0.76, 0.26, 0.62, k % 2 === 0 ? 0xf6f2e6 : 0x17131d, null);
  }
  vb.build(world, { thickness: 0.045 });
}

// ------------------------------------------------------------------ newspaper bundle pickups (+6 papers)
const pickups = [];
function addPickup(x, z) {
  const g = new THREE.Group();
  g.position.set(-x, 0, z);
  const vb = new VB();
  // stack of 4 rolled newspapers tied with a crimson band
  for (const [dx, dy] of [[-0.18, 0.48], [0.18, 0.48], [-0.14, 0.74], [0.14, 0.74]]) {
    vb.box(dx, dy, 0, 0.24, 0.24, 0.9, 0xf6f2e6, 'paper');
  }
  vb.box(0, 0.61, 0, 0.66, 0.56, 0.16, 0xd8302a, null);
  const stack = vb.build(g, { thickness: 0.03 });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.68, 0.88, 16),
    new THREE.MeshBasicMaterial({ color: 0x5fd0c5, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);
  world.add(g);
  pickups.push({ x, z, g, stack, ring, taken: false });
}
for (const [px, pz] of [[1.3, 50], [-1.4, 100], [1.5, 150], [-1.2, 198]]) {
  addPickup(px, pz);
}

// ------------------------------------------------------------------ paperboy + bike
const rider = new THREE.Group(); stage.add(rider);
const bikeLean = new THREE.Group(); rider.add(bikeLean);
const bikeBody = new THREE.Group(); bikeLean.add(bikeBody);
const wheels = [];
function buildWheel() {
  const vb = new VB();
  const R = 0.42, N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    vb.box(0, Math.cos(a) * R, Math.sin(a) * R, 0.1, 0.2, 0.24, 0x1a1820, 'plain', 0, 0);
  }
  // rotate blocks to follow rim: redo manually below
  vb.list.length = 0;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const b = { x: 0, y: Math.cos(a) * R, z: Math.sin(a) * R, sx: 0.1, sy: 0.22, sz: 0.2, color: 0x1c1a22, tex: 'plain', ry: 0, rz: 0 };
    vb.list.push(b);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    vb.list.push({ x: 0, y: 0, z: 0, sx: 0.05, sy: R * 2, sz: 0.05, color: 0xd8d4cc, tex: null, ry: 0, rz: a });
  }
  vb.box(0, 0, 0, 0.14, 0.14, 0.14, 0x888888, null);
  const w = vb.build(null, { thickness: 0.03 });
  // fix rim block orientation: rotate each rim segment -> instead rotate whole? we approximate by rotating blocks around X
  return w;
}
// Build wheel with oriented blocks properly
function buildWheel2() {
  const root = new THREE.Group();
  const vb = new VB();
  const R = 0.42, N = 10;
  vb.box(0, 0, 0, 0.16, 0.16, 0.16, 0x9a9a9a, null);
  for (let i = 0; i < 3; i++) vb.list.push({ x: 0, y: 0, z: 0, sx: 0.045, sy: R * 1.95, sz: 0.045, color: 0xe0dcd2, tex: null, ry: 0, rz: 0, rx: (i / 3) * Math.PI });
  const inner = vb.build(root, { thickness: 0.025 });
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.28), toon(0x1c1a22, 'plain'));
    seg.position.set(0, Math.cos(a) * R, Math.sin(a) * R);
    seg.rotation.x = -a;
    seg.castShadow = true;
    root.add(seg);
    const ol = new THREE.Mesh(new THREE.BoxGeometry(0.11 + 0.05, 0.2 + 0.05, 0.28 + 0.05), outlineMat);
    ol.position.copy(seg.position); ol.rotation.x = seg.rotation.x; root.add(ol);
  }
  return root;
}
{
  // bike frame (BMX), bike faces +z
  const vb = new VB();
  const frame = 0xd8302a;
  vb.list.push({ x: 0, y: 0.62, z: -0.05, sx: 0.1, sy: 0.1, sz: 1.1, color: frame, tex: 'plain', ry: 0, rz: 0, rx: 0.25 });
  vb.box(0, 0.55, 0.5, 0.1, 0.1, 0.55, frame, 'plain');
  vb.box(0, 0.75, -0.5, 0.1, 0.55, 0.1, frame, 'plain'); // seat tube
  vb.box(0, 0.95, 0.52, 0.1, 0.7, 0.1, frame, 'plain'); // head tube
  // fork
  vb.box(0, 0.6, 0.72, 0.08, 0.5, 0.08, 0xcccccc, null);
  // seat
  vb.box(0, 1.05, -0.55, 0.22, 0.1, 0.42, 0x1c1a22, 'plain');
  // handlebar
  vb.box(0, 1.32, 0.5, 0.8, 0.08, 0.08, 0x222028, null);
  vb.box(-0.4, 1.32, 0.5, 0.12, 0.1, 0.14, 0xd8c040, null);
  vb.box(0.4, 1.32, 0.5, 0.12, 0.1, 0.14, 0xd8c040, null);
  // crank
  vb.box(0, 0.5, -0.05, 0.3, 0.08, 0.08, 0x888888, null);
  vb.build(bikeBody, { thickness: 0.03 });
  for (const z of [-0.72, 0.74]) { const w = buildWheel2(); w.position.set(0, 0.46, z); bikeBody.add(w); wheels.push(w); }

  // kid
  const kid = new VB();
  const skin = 0xf0b890, jacket = 0x2f6fd0, pants = 0x3a4a7a;
  kid.box(0, 1.35, -0.35, 0.46, 0.62, 0.36, jacket, 'fabric'); // torso
  kid.box(0, 1.78, -0.28, 0.4, 0.4, 0.4, skin, 'plain'); // head
  kid.box(0, 2.02, -0.28, 0.46, 0.14, 0.46, 0xd8302a, 'plain'); // cap
  kid.box(0, 1.96, -0.02, 0.4, 0.06, 0.22, 0xd8302a, 'plain'); // brim
  kid.box(-0.1, 1.8, -0.07, 0.06, 0.06, 0.03, 0x111111, null);
  kid.box(0.1, 1.8, -0.07, 0.06, 0.06, 0.03, 0x111111, null);
  // satchel
  kid.box(0.0, 1.3, -0.62, 0.56, 0.42, 0.26, 0xc8a060, 'fabric');
  kid.box(0.0, 1.52, -0.6, 0.58, 0.08, 0.28, 0x8a6432, 'wood');
  // rolled papers in satchel
  kid.box(-0.15, 1.58, -0.64, 0.12, 0.12, 0.34, 0xf4f0e4, 'paper');
  kid.box(0.05, 1.58, -0.64, 0.12, 0.12, 0.34, 0xf4f0e4, 'paper');
  kid.box(0.22, 1.56, -0.64, 0.12, 0.12, 0.34, 0xece6d6, 'paper');
  // arms to handlebar
  kid.list.push({ x: -0.3, y: 1.45, z: 0.05, sx: 0.13, sy: 0.13, sz: 0.75, color: jacket, tex: 'fabric', ry: 0, rz: 0, rx: -0.35 });
  kid.list.push({ x: 0.3, y: 1.45, z: 0.05, sx: 0.13, sy: 0.13, sz: 0.75, color: jacket, tex: 'fabric', ry: 0, rz: 0, rx: -0.35 });
  kid.build(bikeBody, { thickness: 0.03 });
}
// legs animated separately
const legs = [];
for (const sx of [-0.2, 0.2]) {
  const lv = new VB();
  lv.box(0, -0.25, 0.08, 0.16, 0.5, 0.18, 0x3a4a7a, 'fabric');
  lv.box(0, -0.5, 0.2, 0.17, 0.12, 0.32, 0xf4f0e4, 'plain');
  const l = lv.build(bikeBody, { thickness: 0.025 });
  l.position.set(sx, 1.05, -0.42);
  legs.push(l);
}

// blob shadow
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.7, 20), new THREE.MeshBasicMaterial({ color: 0x140c22, transparent: true, opacity: 0.35, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; blob.scale.set(0.8, 1.6, 1); stage.add(blob);

// ------------------------------------------------------------------ papers & fx
const papers = [];
function makePaper() {
  const vb = new VB();
  vb.box(0, 0, 0, 0.36, 0.36, 0.8, 0xf6f2e6, 'paper');
  vb.box(0, 0, 0, 0.4, 0.4, 0.16, 0xd8302a, null);
  return vb.build(null, { thickness: 0.03 });
}
const bursts = [];
function burst(x, y, z, colors, n = 14, speed = 4) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: colors[i % colors.length] }));
    m.position.set(x, y, z);
    stage.add(m);
    const a = Math.random() * Math.PI * 2, e = Math.random() * 1.2;
    bursts.push({ m, v: new THREE.Vector3(Math.cos(a) * speed * (0.4 + Math.random()), 2 + Math.random() * speed * 0.8, Math.sin(a) * speed * (0.4 + Math.random())), life: 0.7 + Math.random() * 0.3 });
  }
}

// landing indicator: dashed arc + reticle
const ARC_N = 26;
const arcDots = [];
for (let i = 0; i < ARC_N; i++) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfff4c0 : 0xffd23a }));
  stage.add(m); arcDots.push(m);
}
const reticle = new THREE.Group(); stage.add(reticle);
{
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe14a, depthTest: true });
  const dark = new THREE.MeshBasicMaterial({ color: 0x0c0810 });
  const ringO = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 24), dark); ringO.rotation.x = -Math.PI / 2; ringO.position.y = 0.0;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.76, 24), mat);
  ring.rotation.x = -Math.PI / 2;
  reticle.add(ringO, ring);
  for (let k = 0; k < 4; k++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(k % 2 ? 0.12 : 0.5, 0.03, k % 2 ? 0.5 : 0.12), mat);
    const a = (k / 4) * Math.PI * 2;
    t.position.set(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0);
    reticle.add(t);
  }
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.18), mat); reticle.add(c);
  reticle.children.forEach((o, i) => { o.position.y = 0.13 + i * 0.002; o.renderOrder = 2; });
}

// ------------------------------------------------------------------ state
const TOTAL_SUBSCRIBERS = mailboxes.filter((m) => m.subscriber && m.z >= 0 && m.z <= STREET_LEN).length;
let gameState = 'title'; // 'title' | 'playing' | 'finished' | 'gameover'
let endShownAt = 0;

const P = {
  x: 0.4, z: 4, y: 0, vy: 0, speed: 8, vx: 0,
  papers: 20, score: 0, combo: 1, hits: 0, lives: 3,
  airborne: false, invuln: 0, stumble: 0, pedal: 0, lean: 0,
  throwCd: 0,
  stats: {
    delivered: 0,
    totalSubscribers: TOTAL_SUBSCRIBERS,
    windowsSmashed: 0,
    dogsBonked: 0,
    maxCombo: 1,
    obstaclesHit: 0,
  },
};
const keys = {};
const joy = { active: false, x: 0, y: 0, id: null };
let time = 0, shake = 0;
const GRAV = 18;
// fixed base throw impulse in the rider's local frame (left = toward the houses, fwd = along the street)
const BASE_THROW_LEFT = 6.3;
const BASE_THROW_UP = 4.3;
const BASE_THROW_FWD = 0;
const INHERIT = 1.15;

// launch vector = fixed base impulse + bike motion coupling (speed, accel/brake, lateral steering)
function throwVector() {
  const accel = P.iy || 0;          // +1 accelerating, -1 braking
  const punch = accel >= 0 ? 1 + 0.18 * accel : 1 + 0.14 * accel; // accel adds punch, braking softens
  // steering left (toward houses) = negative ix / negative vx in sim space
  const steerIn = -(P.ix || 0);     // + when steering toward the houses
  const latVel = -(P.vx || 0);      // + when the bike is moving toward the houses
  const lateralPush = steerIn * 3.0 + latVel * 0.45;
  const vLeft = Math.max(1.2, BASE_THROW_LEFT * punch + lateralPush);
  const accelBoost = accel >= 0 ? accel * 2.6 : accel * 1.8;
  return {
    sx: P.x - 0.35, sy: 1.35 + P.y, sz: P.z + 0.1,
    vx: -vLeft,
    vy: BASE_THROW_UP * punch + (P.airborne ? P.vy * 0.5 : 0),
    vz: BASE_THROW_FWD + P.speed * INHERIT + accelBoost,
    g: GRAV, punch,
  };
}

// integrate the launch vector until ground / impact height; returns samples
function predictPath(tv, step = 1 / 90) {
  const pts = [];
  let x = tv.sx, y = tv.sy, z = tv.sz, vy = tv.vy, t = 0;
  let hitWin = null;
  for (let k = 0; k < 400; k++) {
    const px = x, py = y, pz = z;
    vy -= tv.g * step; x += tv.vx * step; y += vy * step; z += tv.vz * step; t += step;
    for (const w of windows) {
      if (w.broken) continue;
      if ((px - w.x) * (x - w.x) <= 0 && Math.abs(z - w.z) < w.hw && Math.abs(y - w.y) < w.hh) { hitWin = w; break; }
    }
    pts.push({ x, y, z, t });
    if (hitWin || y <= 0.15 || x < -16) break;
  }
  const last = pts[pts.length - 1];
  return { pts, end: last, hitWin, t };
}

function landingPrediction() {
  const tv = throwVector();
  const pr = predictPath(tv);
  return { x: pr.end.x, z: pr.end.z, y: pr.end.y, t: pr.t, vz: tv.vz, hitWin: pr.hitWin, pts: pr.pts, tv };
}

function throwPaper() {
  if (gameState !== 'playing') return;
  if (P.throwCd > 0 || P.papers <= 0) return;
  P.throwCd = 0.35; P.papers--;
  sfx.throw();
  const m = makePaper(); stage.add(m);
  const tv = throwVector();
  const sx = tv.sx, sy = tv.sy, sz = tv.sz;
  m.position.set(-sx, sy, sz);
  papers.push({ m, v: new THREE.Vector3(tv.vx, tv.vy, tv.vz), g: tv.g, spin: 0, sim: new THREE.Vector3(sx, sy, sz), bounced: false, prev: new THREE.Vector3(sx, sy, sz) });
  updateHUD();
}
function jump() {
  if (gameState !== 'playing') return;
  if (P.airborne) return;
  P.airborne = true; P.vy = 7.2;
  sfx.jump();
}

// ------------------------------------------------------------------ input
function syncMuteUI() {
  const btn = document.getElementById('btnMute');
  const on = document.getElementById('icoSoundOn');
  const off = document.getElementById('icoSoundOff');
  if (btn) btn.classList.toggle('muted', sfx.muted);
  if (on) on.style.display = sfx.muted ? 'none' : 'block';
  if (off) off.style.display = sfx.muted ? 'block' : 'none';
}
document.getElementById('btnMute').addEventListener('click', () => {
  sfx.unlock();
  sfx.toggle();
  syncMuteUI();
});

window.addEventListener('keydown', (e) => {
  sfx.unlock();
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') { sfx.toggle(); syncMuteUI(); return; }
  if (gameState === 'title' && (e.code === 'Space' || e.code === 'Enter')) { startGame(); return; }
  if ((gameState === 'finished' || gameState === 'gameover') && (e.code === 'Space' || e.code === 'Enter') && performance.now() - endShownAt > 400) {
    restartGame(); return;
  }
  if (e.code === 'Space' || e.code === 'KeyJ') throwPaper();
  if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') jump();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

const joyEl = document.getElementById('joy'), knobEl = document.getElementById('knob');
function joyMove(cx, cy) {
  const r = joyEl.getBoundingClientRect();
  let dx = (cx - (r.left + r.width / 2)) / (r.width * 0.42);
  let dy = (cy - (r.top + r.height / 2)) / (r.height * 0.42);
  const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
  joy.x = dx; joy.y = dy;
  knobEl.style.transform = 'translate(' + dx * 55 + '%, ' + dy * 55 + '%)';
}
joyEl.addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  sfx.unlock();
  if (joy.active) return;
  joy.active = true; joy.id = e.pointerId;
  try { joyEl.setPointerCapture(e.pointerId); } catch (_) {}
  joyMove(e.clientX, e.clientY);
});
joyEl.addEventListener('pointermove', (e) => {
  if (joy.active && e.pointerId === joy.id) { e.preventDefault(); joyMove(e.clientX, e.clientY); }
});
const joyEnd = (e) => {
  if (e.pointerId === joy.id) {
    joy.active = false; joy.id = null; joy.x = 0; joy.y = 0;
    knobEl.style.transform = '';
  }
};
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);

function bindBtn(id, fn) {
  const el = document.getElementById(id);
  let activeId = null;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    sfx.unlock();
    activeId = e.pointerId;
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    el.classList.add('down');
    fn();
  });
  const up = (e) => {
    if (activeId !== null && e.pointerId === activeId) {
      activeId = null;
      el.classList.remove('down');
    }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
bindBtn('btnThrow', throwPaper);
bindBtn('btnJump', jump);

// ------------------------------------------------------------------ HUD
const $ = (id) => document.getElementById(id);
const appEl = $('app');
function updateHUD() {
  $('vScore').textContent = String(P.score).padStart(6, '0');
  $('vPapers').textContent = String(P.papers);
  $('vCombo').textContent = '×' + P.combo;
  $('vSpeed').textContent = String(Math.round(P.speed * 2.4));
  const f = (P.speed - 4) / 10;
  $('speedfill').style.width = Math.round(Math.max(0.05, Math.min(1, f)) * 100) + '%';
  const pr = Math.max(0, Math.min(1, P.z / STREET_LEN));
  $('progfill').style.width = pr * 100 + '%';
  $('progdot').style.left = 'calc(' + pr * 100 + '% - 0.55cqh)';
  document.querySelectorAll('#heartsRow .heart').forEach((el) => {
    const idx = Number(el.dataset.h);
    el.classList.toggle('lost', idx > P.lives);
  });
}
const pops = [];
function pop(text, x, y, z, cls = '') {
  const el = document.createElement('div'); el.className = 'pop ' + cls; el.textContent = text;
  $('pops').appendChild(el);
  pops.push({ el, p: new THREE.Vector3(-x, y, z), life: cls === 'bonk' || cls === 'crash' || cls === 'bad' ? 1.8 : 1.1 });
}
function projectToScreen(v) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H };
}

// ------------------------------------------------------------------ resize & camera
let W = 0, H = 0;
function resize() {
  W = appEl.clientWidth || window.innerWidth;
  H = appEl.clientHeight || window.innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = 40;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

// ------------------------------------------------------------------ game lifecycle
function resetWorldEntities() {
  for (const p of papers) stage.remove(p.m);
  papers.length = 0;
  for (const b of bursts) stage.remove(b.m);
  bursts.length = 0;
  for (const q of pops) q.el.remove();
  pops.length = 0;
  for (const mb of mailboxes) {
    mb.hit = false;
    mb.door.rotation.x = 0;
    mb.door.userData.open = 0;
    if (mb.beacon) mb.beacon.visible = true;
  }
  for (const w of windows) {
    if (w.mesh) { world.remove(w.mesh); w.mesh = null; }
    w.broken = false;
  }
  for (const o of obstacles) {
    o.hit = false;
    o.stunned = 0;
    o.x = o.initX; o.z = o.initZ;
    if (o.type === 'dog') o.baseX = o.initX;
    o.mesh.position.set(-o.x, 0, o.z);
    o.mesh.rotation.set(0, 0, 0);
    if (o.stars) o.stars.visible = false;
  }
  for (const pk of pickups) {
    pk.taken = false;
    pk.g.visible = true;
  }
}

function resetPlayerState() {
  P.x = 0.4; P.z = 4; P.y = 0; P.vy = 0; P.speed = 8; P.vx = 0;
  P.ix = 0; P.iy = 0;
  P.papers = 20; P.score = 0; P.combo = 1; P.hits = 0; P.lives = 3;
  P.airborne = false; P.invuln = 0; P.stumble = 0; P.pedal = 0; P.lean = 0; P.throwCd = 0;
  P.stats.delivered = 0;
  P.stats.totalSubscribers = TOTAL_SUBSCRIBERS;
  P.stats.windowsSmashed = 0;
  P.stats.dogsBonked = 0;
  P.stats.maxCombo = 1;
  P.stats.obstaclesHit = 0;
  rider.visible = true;
  rider.position.set(-P.x, 0, P.z);
  camera.position.set(-(P.x * 0.35 + CAM.right), CAM.up, P.z - CAM.back);
  updateHUD();
}

function startGame() {
  sfx.unlock();
  resetWorldEntities();
  resetPlayerState();
  gameState = 'playing';
  document.body.classList.remove('in-overlay');
  $('titleOverlay').classList.add('hidden');
  $('endOverlay').classList.add('hidden');
}

function finishGame(won) {
  if (gameState !== 'playing') return;
  gameState = won ? 'finished' : 'gameover';
  endShownAt = performance.now();
  joy.active = false; joy.id = null; joy.x = 0; joy.y = 0; knobEl.style.transform = '';
  document.body.classList.add('in-overlay');
  $('endBadge').textContent = won ? 'ROUTE COMPLETE' : 'BIKE WRECKED';
  $('endTitle').textContent = won ? 'OAK ST. COMPLETE!' : 'WIPEOUT!';
  $('endTitle').classList.toggle('over', !won);
  $('endScore').textContent = String(P.score).padStart(6, '0');
  $('stSub').textContent = P.stats.delivered + ' / ' + P.stats.totalSubscribers;
  $('stCombo').textContent = '×' + P.stats.maxCombo;
  $('stDogs').textContent = String(P.stats.dogsBonked);
  $('stWins').textContent = String(P.stats.windowsSmashed);
  $('stObs').textContent = String(P.stats.obstaclesHit);
  $('endOverlay').classList.remove('hidden');
  if (won) {
    sfx.finish();
    burst(-P.x, 2.2, P.z + 2, [0xffe14a, 0x5fd0c5, 0xff5a4a, 0xffffff], 28, 5.5);
  } else {
    sfx.gameover();
  }
}

function restartGame() {
  startGame();
}

$('btnPlay').addEventListener('click', startGame);
$('btnAgain').addEventListener('click', restartGame);

const CAM = { back: 15.5, up: 13.0, right: 6.2, lookAhead: 7.2, lookLeft: -2.2 };
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

// ------------------------------------------------------------------ hit reactions: dogs & windows
function stunDog(o, pos) {
  o.stunned = 3.5;
  o.baseX = o.x + 0.5; o.x += 0.5; // knocked back slightly away from the houses side
  o.mesh.position.x = -o.x;
  if (!o.stars) {
    o.stars = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const st = new VB();
      st.box(0, 0, 0, 0.34, 0.34, 0.1, 0xffd23a, null, 0, Math.PI / 4);
      st.box(0, 0, 0, 0.16, 0.16, 0.14, 0xfff4b0, null);
      const sm = st.build(o.stars, { thickness: 0.025, shadow: false });
      const a = (k / 3) * Math.PI * 2;
      sm.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
      sm.userData.spin = true;
    }
    stage.add(o.stars);
  }
  o.stars.visible = true;
  P.score += 150;
  P.stats.dogsBonked++;
  sfx.bonk();
  pop('BONK! +150', o.x, 2.6, o.z, 'bonk');
  burst(-pos.x, pos.y, pos.z, [0xffffff, 0xffd23a, 0xfff4c0], 12, 3.5);
  shake = Math.max(shake, 0.28);
  updateHUD();
}

function makeBrokenPane(w) {
  const vb = new VB();
  // dark interior void
  vb.box(0, 0, 0, 0.05, w.h * 0.96, w.w * 0.96, 0x07060a, null);
  // jagged glass teeth around the frame
  const teeth = Math.max(3, Math.round(w.w / 0.28));
  for (let k = 0; k < teeth; k++) {
    const zz = -w.w / 2 + (k + 0.5) * (w.w / teeth);
    const hTop = 0.18 + ((k * 7) % 3) * 0.12, hBot = 0.16 + ((k * 5) % 3) * 0.1;
    vb.box(0.03, w.h / 2 - hTop / 2, zz, 0.05, hTop, (w.w / teeth) * 0.55, k % 2 ? 0xd8fbff : 0xffffff, null);
    vb.box(0.03, -w.h / 2 + hBot / 2, zz + 0.04, 0.05, hBot, (w.w / teeth) * 0.5, k % 2 ? 0xffffff : 0xbff6ff, null);
  }
  for (const s of [-1, 1]) {
    vb.box(0.03, w.h * 0.1 * s, s * (w.w / 2 - 0.1), 0.05, w.h * 0.3, 0.2, 0xd8fbff, null);
  }
  const m = vb.build(world, { thickness: 0.02, shadow: false });
  m.position.set(-(w.x + 0.06), w.y, w.z);
  return m;
}

function shardBurst(x, y, z) {
  const cols = [0xd8fbff, 0xffffff, 0x9fe8ff, 0xffd27a, 0xfff1c0];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16 + Math.random() * 0.16, 0.34 + Math.random() * 0.26, 0.06), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }));
    m.position.set(x, y, z);
    stage.add(m);
    bursts.push({ m, v: new THREE.Vector3(1.5 + Math.random() * 3.5, 1.0 + Math.random() * 4.0, (Math.random() - 0.5) * 5.0), life: 1.3 + Math.random() * 0.4, shard: true });
  }
}

function smashWindow(w, pos) {
  w.broken = true;
  w.mesh = makeBrokenPane(w);
  shardBurst(-w.x - 0.2, w.y, w.z);
  shake = Math.max(shake, 0.38);
  P.stats.windowsSmashed++;
  sfx.glass();
  if (w.subscriber) {
    P.score = Math.max(0, P.score - 100); P.combo = 1; P.hits = 0;
    pop('OOPS! -100', w.x + 1.0, w.y + 2.0, w.z + 0.4, 'bad');
  } else {
    P.score += 200;
    pop('CRASH! +200', w.x + 1.0, w.y + 2.0, w.z + 0.4, 'crash');
  }
  updateHUD();
}

// ------------------------------------------------------------------ update
function hitObstacle(o) {
  if (P.invuln > 0 || gameState !== 'playing') return;
  P.invuln = 1.4; P.stumble = 0.6; shake = 0.5;
  P.speed = Math.max(4, P.speed * 0.55);
  P.combo = 1; P.hits = 0;
  P.lives = Math.max(0, P.lives - 1);
  P.stats.obstaclesHit++;
  sfx.stumble();
  burst(-P.x, 0.8, P.z, [0xffffff, 0xffd23a, 0xff5a4a], 10, 3);
  pop('OUCH!', P.x, 2.6, P.z, 'bad');
  updateHUD();
  if (P.lives <= 0) finishGame(false);
}

function update(dt) {
  time += dt;
  const playing = gameState === 'playing';
  // input
  let ix = 0, iy = 0;
  if (playing) {
    if (keys['ArrowLeft'] || keys['KeyA']) ix -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) ix += 1;
    if (keys['ArrowUp'] || keys['KeyW']) iy += 1;
    if (keys['ArrowDown'] || keys['KeyS']) iy -= 1;
    if (joy.active) { ix = joy.x; iy = -joy.y; }
  } else if (gameState === 'title') {
    // gentle live attract cruise down Oak St.
    P.x = 0.2 + Math.sin(time * 0.7) * 0.4;
    P.speed = 6.5;
    P.z += P.speed * dt;
    if (P.z > STREET_LEN - 30) P.z = 4;
  }
  P.ix = ix; P.iy = iy;
  if (playing) {
    // steering
    const targetVx = ix * 5.2;
    P.vx += (targetVx - P.vx) * Math.min(1, dt * 10);
    P.x += P.vx * dt;
    P.x = Math.max(-4.6, Math.min(2.9, P.x));
    // speed
    const cruise = 8;
    if (iy > 0.05) P.speed += iy * 6.5 * dt;
    else if (iy < -0.05) P.speed += iy * 8 * dt;
    else P.speed += (cruise - P.speed) * dt * 0.6;
    P.speed = Math.max(4, Math.min(14, P.speed));
    if (P.stumble > 0) { P.stumble -= dt; }
    P.z += P.speed * dt;
    if (P.z >= STREET_LEN) {
      P.z = STREET_LEN;
      finishGame(true);
    }
  }
  // jump
  if (P.airborne) {
    P.vy -= 20 * dt; P.y += P.vy * dt;
    if (P.y <= 0) { P.y = 0; P.airborne = false; P.vy = 0; burst(P.x, 0.1, P.z - 0.4, [0xd8cdb8, 0xbfb39e], 8, 2.2); }
  }
  if (P.invuln > 0) P.invuln -= dt;
  if (P.throwCd > 0) P.throwCd -= dt;

  // rider transform
  rider.position.set(-P.x, P.y, P.z);
  P.lean += ((-P.vx / 5.2) * 0.28 - P.lean) * Math.min(1, dt * 8);
  bikeLean.rotation.z = P.lean;
  bikeLean.rotation.y = (-P.vx / 5.2) * 0.18;
  bikeBody.rotation.x = P.airborne ? -0.18 : 0;
  bikeBody.rotation.z = P.stumble > 0 ? Math.sin(time * 40) * 0.18 : 0;
  P.pedal += dt * P.speed * 1.3;
  wheels.forEach((w) => { w.rotation.x = P.pedal; });
  legs.forEach((l, i) => { const a = P.pedal * 0.8 + i * Math.PI; l.rotation.x = Math.sin(a) * 0.55 - 0.2; });
  const blink = P.invuln > 0 && Math.floor(time * 14) % 2 === 0;
  rider.visible = !blink;
  blob.position.set(-P.x, 0.14, P.z);
  blob.material.opacity = 0.38 * (1 - Math.min(0.6, P.y * 0.3));
  blob.scale.set(0.8 * (1 - P.y * 0.1), 1.6 * (1 - P.y * 0.1), 1);

  // obstacles
  for (const o of obstacles) {
    if (o.type === 'car' && o.vz) { o.z += o.vz * dt; o.mesh.position.z = o.z; }
    if (o.type === 'dog') {
      if (o.stunned > 0) {
        o.stunned -= dt;
        // flopped on its side, wobbling; knocked back slightly
        o.mesh.rotation.z += ((Math.PI / 2) - o.mesh.rotation.z) * Math.min(1, dt * 10);
        o.mesh.rotation.z += Math.sin(time * 18) * 0.04 * Math.min(1, o.stunned);
        o.mesh.position.y = 0.12;
        if (o.stars) {
          o.stars.visible = true;
          o.stars.position.set(-o.x, 1.35 + Math.sin(time * 4) * 0.06, o.z);
          o.stars.rotation.y += dt * 5;
        }
        if (o.stunned <= 0) { o.stunned = 0; o.mesh.rotation.z = 0; o.mesh.position.y = 0; if (o.stars) o.stars.visible = false; o.hit = false; }
      } else {
        o.x = o.baseX + Math.sin(time * 1.3 + o.phase) * 1.3; o.mesh.position.x = -o.x; o.mesh.rotation.y = Math.cos(time * 1.3 + o.phase) > 0 ? Math.PI / 2 : -Math.PI / 2; o.mesh.position.y = Math.abs(Math.sin(time * 8 + o.phase)) * 0.08;
      }
    }
    if (!playing || o.hit) continue;
    if (o.type === 'dog' && o.stunned > 0) continue;
    let overlap = false;
    if (o.hw !== undefined) overlap = Math.abs(P.x - o.x) < o.hw + 0.35 && Math.abs(P.z - o.z) < o.hd + 0.6;
    else overlap = Math.hypot(P.x - o.x, P.z - o.z) < o.r + 0.45;
    if (!overlap) continue;
    if (o.type === 'ramp') { if (!P.airborne) { P.airborne = true; P.vy = 6.0; } continue; }
    const clearH = o.type === 'car' ? 99 : 0.75;
    if (P.y > clearH) continue;
    o.hit = true;
    if (o.type === 'cone') { o.mesh.rotation.z = 1.3; o.mesh.position.x -= 0.6; }
    hitObstacle(o);
  }

  // newspaper bundle pickups
  for (const pk of pickups) {
    if (pk.taken) continue;
    pk.stack.rotation.y = time * 2.2;
    pk.stack.position.y = Math.sin(time * 4.5 + pk.z) * 0.14;
    const sc = 1 + Math.sin(time * 5 + pk.z) * 0.08;
    pk.ring.scale.set(sc, sc, 1);
    if (playing && Math.abs(P.x - pk.x) < 1.15 && Math.abs(P.z - pk.z) < 1.35) {
      pk.taken = true;
      pk.g.visible = false;
      P.papers += 6;
      sfx.pickup();
      pop('+6 PAPERS!', pk.x, 2.3, pk.z, 'pickup');
      burst(-pk.x, 0.9, pk.z, [0x5fd0c5, 0xffe14a, 0xffffff], 14, 3.8);
      updateHUD();
    }
  }

  // papers
  for (let i = papers.length - 1; i >= 0; i--) {
    const p = papers[i];
    p.prev.copy(p.sim);
    p.v.y -= p.g * dt;
    p.sim.addScaledVector(p.v, dt);
    p.m.position.copy(p.sim); p.m.position.x = -p.sim.x;
    p.m.rotation.x += dt * 9; p.m.rotation.z += dt * 4;
    const pos = p.sim;
    let done = false;
    for (const mb of mailboxes) {
      if (mb.hit) continue;
      if (Math.abs(pos.x - mb.x) < 0.6 && Math.abs(pos.z - mb.z) < 0.75 && pos.y < 1.9 && pos.y > 0.6) {
        mb.hit = true; done = true;
        if (mb.subscriber) {
          P.combo = Math.min(9, P.hits > 0 ? P.combo + 1 : 1); P.hits++;
          P.stats.delivered++;
          if (P.combo > P.stats.maxCombo) P.stats.maxCombo = P.combo;
          const gain = 250 * P.combo; P.score += gain;
          sfx.mailbox(P.combo);
          pop('MAILBOX! +' + gain, mb.x, 3.2, mb.z);
          if (P.combo > 1) pop('×' + P.combo + ' COMBO', mb.x - 0.5, 4.4, mb.z + 1.5, 'combo');
          burst(-mb.x, 1.4, mb.z, [0xffe14a, 0xffffff, 0xff8a3a, 0x5fd0c5], 18, 4.5);
          mb.door.rotation.x = 0; mb.door.userData.open = 1;
          if (mb.beacon) mb.beacon.visible = false;
        } else {
          P.combo = 1; P.hits = 0; P.score = Math.max(0, P.score - 50);
          sfx.bad();
          pop('NOT A SUBSCRIBER', mb.x, 3.0, mb.z, 'bad');
        }
        updateHUD();
        break;
      }
    }
    // dog hit -> stun
    if (!done && !p.bounced) {
      for (const o of obstacles) {
        if (o.type !== 'dog' || o.stunned > 0) continue;
        if (Math.abs(pos.x - o.x) < 0.75 && Math.abs(pos.z - o.z) < 0.95 && pos.y < 1.5 && pos.y > 0.1) {
          done = false; p.bounced = true;
          stunDog(o, pos);
          p.v.x = Math.abs(p.v.x) * 0.45 + 1.5; p.v.y = 3.2; p.v.z *= 0.3;
          break;
        }
      }
    }
    // window hit -> shatter
    if (!done && !p.bounced) {
      for (const w of windows) {
        if (w.broken) continue;
        const crossed = (p.prev.x - w.x) * (pos.x - w.x) <= 0 || Math.abs(pos.x - w.x) < 0.3;
        if (crossed && pos.x <= w.x + 0.35 && Math.abs(pos.z - w.z) < w.hw && Math.abs(pos.y - w.y) < w.hh) {
          p.bounced = true;
          smashWindow(w, pos);
          p.v.x = Math.abs(p.v.x) * 0.5 + 1.2; p.v.y = 2.4; p.v.z *= 0.4;
          break;
        }
      }
    }
    // porch delivery
    if (!done && pos.x < -8.0 && pos.x > -9.6 && pos.y < 1.0) {
      // landed on porch?
      const li = Math.round((pos.z - 6) / LOT);
      if (Math.abs(pos.z - (li * LOT + 6)) < 1.4) {
        done = true; P.score += 150; sfx.porch(); pop('+150! PORCH', pos.x, 2.4, pos.z); burst(-pos.x, 0.6, pos.z, [0xffe14a, 0xffffff], 12, 3); updateHUD();
      }
    }
    if (!done && pos.y <= 0.15) {
      done = true;
      burst(pos.x, 0.2, pos.z, [0xf6f2e6, 0xd8cdb8], 5, 1.5);
      if (pos.x < -5.0) { /* missed on lawn */ }
      P.combo = 1; P.hits = 0; updateHUD();
    }
    if (done || pos.z < P.z - 20) { stage.remove(p.m); papers.splice(i, 1); }
  }
  for (const mb of mailboxes) {
    if (mb.door.userData.open) { mb.door.rotation.x = Math.min(1.4, mb.door.rotation.x + dt * 6); }
    if (mb.beacon) { mb.beacon.userData.star.rotation.y += dt * 2; mb.beacon.userData.star.position.y = 5.0 + Math.sin(time * 3 + mb.z) * 0.2; }
  }

  for (const o of obstacles) if (o.stars && o.stars.visible) o.stars.children.forEach((c) => { c.rotation.y += dt * 6; c.rotation.z += dt * 3; });

  // bursts
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]; b.life -= dt; b.v.y -= 12 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 8; b.m.rotation.y += dt * 6;
    b.m.scale.setScalar(Math.max(0.01, Math.min(1, b.life * 2)));
    if (b.life <= 0 || b.m.position.y < 0) { stage.remove(b.m); bursts.splice(i, 1); }
  }

  // indicator: same launch vector & gravity as the real throw
  const lp = landingPrediction();
  const nPts = lp.pts.length;
  const deep = lp.hitWin || lp.x < -6.6;
  const arcCol = lp.hitWin ? 0x7ff0ff : deep ? 0xff8a3a : (lp.x > -3.0 ? 0xfff4c0 : 0xffd23a);
  for (let i = 0; i < ARC_N; i++) {
    const d = arcDots[i];
    const idx = Math.min(nPts - 1, Math.floor(((i + 1) / (ARC_N + 1)) * nPts));
    const q = lp.pts[Math.max(0, idx)];
    d.position.set(-q.x, q.y, q.z);
    d.rotation.y = time * 2 + i;
    d.material.color.setHex(i % 2 ? 0xfff4c0 : arcCol);
    if (deep && i % 2 === 0) d.material.color.setHex(arcCol);
    d.visible = playing && P.papers > 0 && idx < nPts;
    d.scale.setScalar((deep ? 1.15 : 0.85) + 0.3 * Math.sin(time * 6 - i * 0.5));
  }
  reticle.visible = playing && P.papers > 0;
  reticle.position.set(-lp.x, Math.max(0, lp.hitWin ? lp.y : 0), lp.z);
  reticle.children.forEach((c) => { if (c.material && c.material.color && c.userData.base !== 0x0c0810) c.material.color.setHex(lp.hitWin ? 0x7ff0ff : deep ? 0xff8a3a : 0xffe14a); });
  reticle.rotation.y = time * 0.8;
  const pulse = 1 + Math.sin(time * 5) * 0.06; reticle.scale.set(pulse, 1, pulse);

  // pops (clamped horizontally & vertically inside viewport so badges never clip)
  for (let i = pops.length - 1; i >= 0; i--) {
    const q = pops[i]; q.life -= dt; q.p.y += dt * 1.2;
    const s = projectToScreen(q.p);
    const halfW = Math.max(64, (q.el.offsetWidth || 140) * 0.56 + 10);
    const sx = Math.max(halfW, Math.min(W - halfW, s.x));
    const sy = Math.max(96, Math.min(H - 160, s.y));
    q.el.style.left = sx + 'px'; q.el.style.top = sy + 'px';
    q.el.style.opacity = Math.min(1, q.life * 2);
    const sc = 1 + (1.1 - q.life) * 0.25;
    q.el.style.transform = 'translate(-50%,-50%) rotate(-8deg) scale(' + sc + ')';
    if (q.life <= 0) { q.el.remove(); pops.splice(i, 1); }
  }

  // camera
  const spdF = (P.speed - 4) / 10;
  camera.fov = 40 + spdF * 4; camera.updateProjectionMatrix();
  const tx = P.x * 0.35;
  camPos.set(-(tx + CAM.right), CAM.up + P.y * 0.3, P.z - CAM.back);
  camLook.set(-(tx + CAM.lookLeft), 0.6, P.z + CAM.lookAhead);
  if (shake > 0) { shake -= dt; camPos.x += (Math.random() - 0.5) * shake * 0.6; camPos.y += (Math.random() - 0.5) * shake * 0.6; }
  camera.position.lerp(camPos, Math.min(1, dt * 6 + 0.2));
  camera.lookAt(camLook);

  // low golden-hour sun from the side-front (screen right / ahead) -> long shadows stretch across road toward the left lawns
  sun.position.set(-(P.x - 28), 7.0, -(P.z + 12));
  sun.target.position.set(-(P.x + 2), 0, -(P.z + 6));
  rim.position.set(-(P.x + 14), 9, -(P.z - 18));
  rim.target.position.set(-(P.x), 1, -(P.z));

  $('speedlines').style.opacity = '0';

  updateHUD();
}

// speed lines css
$('speedlines').style.background = 'repeating-linear-gradient(100deg, rgba(255,255,255,0) 0 40px, rgba(255,255,255,.35) 40px 43px, rgba(255,255,255,0) 43px 90px)';

let last = performance.now();
let manual = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!manual) update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
camera.position.set(-CAM.right, CAM.up, -CAM.back + 4);
requestAnimationFrame(frame);

window.__game = {
  P, papers, obstacles, mailboxes, windows, pickups, CAM, camera, throwVector, landingPrediction, keys, sfx,
  throwPaper, jump, startGame, restartGame, finishGame,
  get state() { return gameState; },
  setManual(v) { manual = v; },
  step(dt, n = 1) { for (let i = 0; i < n; i++) update(dt); renderer.render(scene, camera); },
  render() { renderer.render(scene, camera); },
  screenOf(x, y, z) { return projectToScreen(new THREE.Vector3(x, y, z)); },
  info() { return { state: gameState, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, z: P.z, x: P.x, y: P.y, speed: P.speed, lives: P.lives, score: P.score, papersLeft: P.papers, papersInFlight: papers.length, stats: { ...P.stats } }; },
};
window.__ready = true;
