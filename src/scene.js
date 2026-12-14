import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { BEATS, beatAt } from './beats.js';

const params = new URLSearchParams(location.search);
const W = parseInt(params.get('w') || '720', 10);
const H = parseInt(params.get('h') || '1280', 10);

window.__state = 'loading';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);
// composite canvas: WebGL + overlay (headline/subtitle/watermark/vignette/grain)
// so the encoded video carries exactly one clean overlay layer.
const comp = document.createElement('canvas'); comp.width = W; comp.height = H;
comp.style.cssText = 'position:fixed;inset:0;width:100%;height:100%';
document.body.appendChild(comp);
const cx2 = comp.getContext('2d');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0e1e);
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);

let seed = 42; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = x => Math.max(0, Math.min(1, x));

// ---------- canvas texture helpers ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4; return t;
}
function chartTex(up) {
  return canvasTex(512, 320, (x, w, h) => {
    x.fillStyle = '#0d1226'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(120,140,220,.25)'; x.lineWidth = 1;
    for (let i = 1; i < 6; i++) { x.beginPath(); x.moveTo(0, h * i / 6); x.lineTo(w, h * i / 6); x.stroke(); }
    for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(w * i / 8, 0); x.lineTo(w * i / 8, h); x.stroke(); }
    let y = up ? h * 0.72 : h * 0.22;
    for (let i = 0; i < 26; i++) {
      const px = 18 + i * 18.5;
      const drift = up ? -7.5 : 8.5;
      const open = y, close = y + drift + (rnd() - 0.5) * 26;
      const col = close < open ? '#2ee6a8' : '#ff4d5e';
      x.strokeStyle = col; x.lineWidth = 3;
      x.beginPath(); x.moveTo(px + 6, Math.min(open, close) - 10 - rnd() * 8);
      x.lineTo(px + 6, Math.max(open, close) + 10 + rnd() * 8); x.stroke();
      x.fillStyle = col; x.fillRect(px, Math.min(open, close), 12, Math.max(6, Math.abs(close - open)));
      y = Math.max(36, Math.min(h - 40, close));
    }
    x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'left';
    x.fillText(up ? 'BTC/USDT  +4.2%' : 'BTC/USDT  -12.8%', 18, 40);
    x.font = 'bold 22px sans-serif'; x.fillStyle = up ? '#2ee6a8' : '#ff4d5e';
    x.fillText(up ? 'stabil...' : 'DUMP!', 18, h - 18);
  });
}
const newsTex = canvasTex(512, 320, (x, w, h) => {
  x.fillStyle = '#141021'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#c8102e'; x.fillRect(0, 0, w, 58);
  x.fillStyle = '#fff'; x.font = 'bold 34px sans-serif'; x.textAlign = 'left';
  x.fillText('BREAKING NEWS', 20, 42);
  x.font = 'bold 40px sans-serif';
  x.fillText('QUANTUM', 20, 122); x.fillText('THREAT TO BTC?', 20, 170);
  x.font = '24px sans-serif'; x.fillStyle = '#cfc7ff';
  x.fillText('Crypto signatures at risk', 20, 222);
  x.fillText('as quantum research advances', 20, 256);
  x.strokeStyle = '#a78bfa'; x.lineWidth = 4;
  x.beginPath(); x.ellipse(420, 238, 58, 24, 0.5, 0, 7); x.stroke();
  x.beginPath(); x.ellipse(420, 238, 58, 24, -0.5, 0, 7); x.stroke();
  x.fillStyle = '#ffe93d'; x.beginPath(); x.arc(420, 238, 10, 0, 7); x.fill();
});
const timelineTex = canvasTex(512, 320, (x, w, h) => {
  x.fillStyle = '#0f1626'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#fff'; x.font = 'bold 28px sans-serif'; x.fillText('timeline', 20, 42);
  const rows = [['@satoshi_fan', 'quantum = BTC tamat??', '#ff8a94'],
    ['@hodler_id', 'dev BTC tidur?? bangun!!', '#ffd166'],
    ['@quantumdaily', 'signatures are the weak point', '#9fd8ff'],
    ['@panic_seller', 'jual semua?? 😱', '#ff8a94']];
  rows.forEach((r, i) => {
    const y = 78 + i * 60;
    x.fillStyle = r[2]; x.beginPath(); x.arc(42, y, 17, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText(r[0], 72, y - 2);
    x.font = '22px sans-serif'; x.fillStyle = '#c9d4f2'; x.fillText(r[1], 72, y + 26);
  });
});
function windowTex(morning) {
  return canvasTex(512, 640, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    if (morning) { g.addColorStop(0, '#7ec8f7'); g.addColorStop(0.6, '#cdeffd'); g.addColorStop(1, '#ffe9c4'); }
    else { g.addColorStop(0, '#0a1030'); g.addColorStop(1, '#1b2450'); }
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (morning) {
      x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(390, 130, 52, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.9)';
      for (const [cx, cy, s] of [[110, 120, 1], [300, 200, 0.8], [150, 300, 0.65]]) {
        for (const [dx, dy, r] of [[0, 0, 42], [44, 8, 32], [-44, 10, 30]])
          { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); x.fill(); }
      }
    } else {
      x.fillStyle = '#f5efce'; x.beginPath(); x.arc(405, 105, 38, 0, 7); x.fill();
      x.fillStyle = '#fff';
      for (let i = 0; i < 90; i++) x.fillRect(rnd() * w, rnd() * h * 0.6, 2.4, 2.4);
    }
    // city silhouette + lit windows
    x.fillStyle = morning ? '#5b7fa6' : '#0d1330';
    let bx = 0;
    while (bx < w) { const bw = 46 + rnd() * 70, bh = 130 + rnd() * 220;
      x.fillRect(bx, h - bh, bw, bh);
      x.fillStyle = morning ? 'rgba(255,255,255,.55)' : '#ffd166';
      for (let wy = h - bh + 16; wy < h - 18; wy += 26)
        for (let wx = bx + 9; wx < bx + bw - 12; wx += 20)
          if (rnd() > 0.45) x.fillRect(wx, wy, 9, 12);
      x.fillStyle = morning ? '#5b7fa6' : '#0d1330'; bx += bw + 6; }
    if (!morning) { // rain streaks
      x.strokeStyle = 'rgba(180,205,255,.5)'; x.lineWidth = 2;
      for (let i = 0; i < 110; i++) { const rx = rnd() * w, ry = rnd() * h;
        x.beginPath(); x.moveTo(rx, ry); x.lineTo(rx - 5, ry + 26 + rnd() * 22); x.stroke(); }
    }
  });
}
const posterTex = canvasTex(384, 512, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#f7931a'); g.addColorStop(1, '#c25e00');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, 190, 112, 0, 7); x.fill();
  x.fillStyle = '#f7931a'; x.font = 'bold 150px sans-serif'; x.textAlign = 'center';
  x.fillText('₿', w / 2, 245);
  x.fillStyle = '#fff'; x.font = 'bold 44px sans-serif';
  x.fillText('HODL', w / 2, 392);
  x.font = 'bold 27px sans-serif'; x.fillText('not your keys,', w / 2, 440);
  x.fillText('not your coins', w / 2, 476);
});
const boardTex = canvasTex(1024, 640, (x, w, h) => {
  x.fillStyle = 'rgba(8,30,48,1)'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#35e0ff'; x.lineWidth = 6; x.strokeRect(14, 14, w - 28, h - 28);
  x.fillStyle = '#bffbff'; x.textAlign = 'center';
  x.font = 'bold 58px sans-serif'; x.fillText('POST-QUANTUM BITCOIN', w / 2, 92);
  x.font = 'bold 40px sans-serif'; x.fillStyle = '#ffe93d';
  x.fillText('alamat baru, dua jalur kunci', w / 2, 152);
  const card = (cx, title, lines, col) => {
    x.strokeStyle = col; x.lineWidth = 5;
    x.strokeRect(cx - 205, 205, 410, 300);
    x.fillStyle = col; x.font = 'bold 64px sans-serif'; x.fillText(title, cx, 295);
    x.fillStyle = '#eafcff'; x.font = '33px sans-serif';
    lines.forEach((l, i) => x.fillText(l, cx, 365 + i * 52));
  };
  card(272, 'SHRINCS', ['tanda tangan hash', 'tahan quantum', 'jalur utama'], '#35e0ff');
  card(752, 'P-521', ['kurva eliptik besar', 'jalur transisi', 'ada tripwire'], '#a78bfa');
  x.fillStyle = '#fff'; x.font = 'bold 72px sans-serif'; x.fillText('+', w / 2, 385);
  x.font = 'bold 36px sans-serif'; x.fillStyle = '#8be9c8';
  x.fillText('target draf: akhir Januari 2027', w / 2, 578);
});
const coinTex = canvasTex(640, 640, (x, w, h) => {
  const g = x.createRadialGradient(260, 240, 60, 320, 320, 330);
  g.addColorStop(0, '#ffd97a'); g.addColorStop(0.65, '#f7931a'); g.addColorStop(1, '#b45f06');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,240,200,.85)'; x.lineWidth = 14;
  x.beginPath(); x.arc(320, 320, 268, 0, 7); x.stroke();
  x.strokeStyle = 'rgba(140,70,0,.55)'; x.lineWidth = 5;
  x.beginPath(); x.arc(320, 320, 238, 0, 7); x.stroke();
  x.fillStyle = '#fff7e0'; x.font = 'bold 360px sans-serif'; x.textAlign = 'center';
  x.fillText('₿', 320, 452);
});
const labPanelTex = canvasTex(512, 640, (x, w, h) => {
  x.fillStyle = '#071426'; x.fillRect(0, 0, w, h);
  x.strokeStyle = '#35e0ff'; x.lineWidth = 4; x.strokeRect(12, 12, w - 24, h - 24);
  x.fillStyle = '#bffbff'; x.textAlign = 'left';
  x.font = 'bold 44px sans-serif'; x.fillText('QUBIT', 36, 78);
  x.font = '30px monospace'; x.fillStyle = '#8be9c8';
  ['|ψ⟩ = α|0⟩ + β|1⟩', '', "Shor's algorithm", 'public key', '   ↓  ???', 'private key', '', 'secp256k1', 'ECDSA / Schnorr'].forEach((l, i) =>
    x.fillText(l, 36, 150 + i * 52));
});
const phoneTex = canvasTex(360, 640, (x, w, h) => {
  x.fillStyle = '#101828'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.textAlign = 'left';
  x.fillText('09:41', 24, 48);
  x.fillStyle = '#1d2a44'; x.beginPath(); x.roundRect(18, 90, w - 36, 300, 24); x.fill();
  x.fillStyle = '#f7931a'; x.beginPath(); x.arc(62, 142, 26, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 34px sans-serif'; x.fillText('₿', 50, 155);
  x.font = 'bold 27px sans-serif'; x.fillText('Bitcoin devs', 102, 138);
  x.font = '23px sans-serif'; x.fillStyle = '#c9d4f2';
  ['"Post-quantum signatures', 'are our top priority."', '', 'Draf proposal:', 'akhir Januari 2027'].forEach((l, i) =>
    x.fillText(l, 38, 212 + i * 38));
  x.fillStyle = '#2ee6a8'; x.font = 'bold 28px sans-serif';
  x.fillText('✓ 9 developer bergerak', 38, 452);
  x.fillStyle = '#8fa3c8'; x.font = '22px sans-serif';
  x.fillText('belum ada serangan nyata', 38, 496);
});
const skyTex = canvasTex(1024, 1024, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3a6fd8'); g.addColorStop(0.42, '#7ec8f7');
  g.addColorStop(0.68, '#ffd9a0'); g.addColorStop(0.85, '#ffb37a'); g.addColorStop(1, '#ff9a7a');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  const sg = x.createRadialGradient(512, 700, 30, 512, 700, 330);
  sg.addColorStop(0, 'rgba(255,246,200,1)'); sg.addColorStop(0.25, 'rgba(255,214,140,.9)');
  sg.addColorStop(1, 'rgba(255,180,110,0)');
  x.fillStyle = sg; x.fillRect(0, 0, w, h);
  x.fillStyle = '#fff6d8'; x.beginPath(); x.arc(512, 700, 86, 0, 7); x.fill();
  x.fillStyle = 'rgba(255,255,255,.85)';
  for (const [cx, cy, s] of [[170, 210, 1.1], [800, 160, 0.9], [660, 330, 0.7], [250, 400, 0.6]])
    for (const [dx, dy, r] of [[0, 0, 52], [58, 10, 40], [-58, 12, 38], [20, -24, 40]])
      { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, 7); x.fill(); }
  x.fillStyle = '#4a5f8a';
  let bx = 0;
  while (bx < w) { const bw = 60 + rnd() * 110, bh = 90 + rnd() * 190;
    x.fillRect(bx, h - bh, bw, bh); bx += bw + 8; }
});
const woodTex = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#6d4a2f'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = ['#77522f', '#654326', '#7d5836'][i % 3];
    x.fillRect(0, i * 64, w, 62);
    x.strokeStyle = 'rgba(40,22,10,.5)';
    for (let k = 0; k < 5; k++) { x.beginPath();
      x.moveTo(0, i * 64 + 10 + k * 12);
      x.bezierCurveTo(w * 0.3, i * 64 + 6 + k * 13, w * 0.7, i * 64 + 16 + k * 11, w, i * 64 + 10 + k * 12);
      x.stroke(); }
  }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 3);

// ---------- small builders ----------
const noiseTex = canvasTex(256, 256, (x, w, h) => {
  x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 96 + Math.floor(rnd() * 64);
    x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
  for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(70,70,70,.35)';
    x.beginPath(); x.moveTo(0, rnd() * h); x.lineTo(w, rnd() * h); x.stroke(); }
});
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.repeat.set(3, 3);
const weaveTex = canvasTex(128, 128, (x, w, h) => {
  x.fillStyle = '#7a7a7a'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4) { x.fillStyle = i % 8 ? '#8c8c8c' : '#666';
    x.fillRect(i, 0, 2, h); x.fillRect(0, i, w, 2); }
});
weaveTex.wrapS = weaveTex.wrapT = THREE.RepeatWrapping; weaveTex.repeat.set(6, 6);
const M = (color, rough = 0.9, metal = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal,
    bumpMap: noiseTex, bumpScale: 0.07, roughnessMap: noiseTex });
const B = (color) => new THREE.MeshBasicMaterial({ color });
function box(g, w, h, d, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
}
function cyl(g, r0, r1, h, mat, x, y, z, seg = 18) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat);
  m.position.set(x, y, z); g.add(m); return m;
}
function sph(g, r, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), mat);
  m.position.set(x, y, z); g.add(m); return m;
}
function plane(g, w, h, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m;
}
function blobShadow(g, x, z, s = 0.42) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(s, 32),
    new THREE.MeshBasicMaterial({ color: 0x05070f, transparent: true, opacity: 0.45 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.006, z); m.scale.set(1, 0.6, 1); g.add(m); return m;
}
const anim = { rings: [], electrons: [], particles: [], shield: null, cracks: null,
  chartMats: [], windowMats: [], alarm: null, steam: [], stringLights: [] };

// ---------- SET: kamar (malam + pagi) ----------
function buildRoom() {
  const g = new THREE.Group();
  g.add(new THREE.AmbientLight(0x8fa3d8, 0.9));
  const key = new THREE.DirectionalLight(0xbdd0ff, 1.15); key.position.set(2.5, 4.2, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-4; key.shadow.camera.right=4; key.shadow.camera.top=4; key.shadow.camera.bottom=-2; key.shadow.bias=-0.0004; key.shadow.radius=4; g.add(key); g.add(key.target); key.target.position.set(0,0.6,-1);
  const rgb = new THREE.PointLight(0x8b5cf6, 8, 9, 1.7); rgb.position.set(0, 2.3, -1.2); g.add(rgb);
  const warm = new THREE.PointLight(0xffb45e, 4.5, 7, 1.8); warm.position.set(-1.9, 1.9, 0.7); g.add(warm);
  const sun = new THREE.PointLight(0xffd9a0, 0, 12, 1.4); sun.position.set(2.7, 2.4, -0.7); g.add(sun);
  anim.roomLights = { rgb, warm, key, sun };

  const floor = plane(g, 9, 8, new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 }), 0, 0, 0.4);
  floor.rotation.x = -Math.PI / 2;
  box(g, 9, 4.6, 0.15, M(0x2c3358), 0, 2.3, -2.4);
  box(g, 0.15, 4.6, 8, M(0x252c4e), -3.15, 2.3, 0.4);
  box(g, 0.15, 4.6, 8, M(0x232a4a), 3.15, 2.3, 0.4);
  const rug = cyl(g, 1.4, 1.4, 0.02, M(0x4c3a78), 0.1, 0.011, 0.55, 36); rug.scale.z = 0.78;
  const rug2 = cyl(g, 1.08, 1.08, 0.022, M(0x5d4890), 0.1, 0.012, 0.55, 36); rug2.scale.z = 0.78;

  // window right wall + curtains
  const winMat = new THREE.MeshBasicMaterial({ map: windowTex(false) });
  anim.windowMats.push(winMat);
  plane(g, 1.75, 2.2, winMat, 3.06, 2.1, -0.7, -Math.PI / 2);
  box(g, 0.09, 2.35, 0.11, M(0x171d38), 3.06, 2.1, -1.63);
  box(g, 0.09, 2.35, 0.11, M(0x171d38), 3.06, 2.1, 0.23);
  box(g, 0.09, 0.11, 1.97, M(0x171d38), 3.06, 3.24, -0.7);
  box(g, 0.09, 0.11, 1.97, M(0x171d38), 3.06, 0.96, -0.7);
  box(g, 0.07, 2.2, 0.06, M(0x171d38), 3.05, 2.1, -0.7);
  for (const cz of [-1.78, 0.38]) box(g, 0.12, 2.55, 0.36, M(0x7a4a72), 2.98, 2.05, cz);
  cyl(g, 0.03, 0.03, 2.5, M(0x8a93b8, 0.4, 0.7), 2.98, 3.38, -0.7).rotation.x = Math.PI / 2;

  // poster, sticky notes, clock, LED strip, string lights
  box(g, 0.86, 1.12, 0.03, M(0x141a33), -2.2, 2.3, -2.31);
  plane(g, 0.8, 1.06, new THREE.MeshBasicMaterial({ map: posterTex }), -2.2, 2.3, -2.29);
  const noteCols = [0xffe93d, 0xff9ecb, 0x8be9c8, 0x9fd8ff];
  for (let i = 0; i < 8; i++)
    plane(g, 0.17, 0.17, B(noteCols[i % 4]), 1.8 + (i % 4) * 0.23, 2.62 - Math.floor(i / 4) * 0.25, -2.31);
  const clock = cyl(g, 0.22, 0.22, 0.05, M(0xe8ecf7), 2.45, 3.35, -2.31); clock.rotation.x = Math.PI / 2;
  box(g, 0.025, 0.16, 0.02, B(0x22263f), 2.45, 3.42, -2.27);
  const hand = box(g, 0.02, 0.13, 0.02, B(0xc8102e), 2.5, 3.32, -2.27); hand.rotation.z = -0.9;
  anim.led = box(g, 5.8, 0.05, 0.05, B(0xa78bfa), 0, 3.78, -2.3);
  for (let i = 0; i < 15; i++)
    anim.stringLights.push(sph(g, 0.037, B([0xff7eb6, 0x35e0ff, 0xffe93d, 0x8be9c8][i % 4]),
      -2.8 + i * 0.4, 3.62 - Math.sin(i / 14 * Math.PI) * 0.18, -2.26));

  // desk + 3 monitors
  box(g, 3.2, 0.09, 1.05, M(0x5a4230, 0.65), 0, 0.79, -1.55);
  for (const lx of [-1.45, 1.45]) box(g, 0.09, 0.76, 0.9, M(0x3c2d20), lx, 0.38, -1.55);
  box(g, 3.2, 0.05, 0.05, B(0x35e0ff), 0, 0.72, -1.04); // desk LED edge
  const chartDown = new THREE.MeshBasicMaterial({ map: chartTex(false) });
  const chartUp = new THREE.MeshBasicMaterial({ map: chartTex(true) });
  anim.chartMats = { down: chartDown, up: chartUp };
  const monDefs = [
    { x: -1.08, ry: 0.38, mat: new THREE.MeshBasicMaterial({ map: newsTex }) },
    { x: 0, ry: 0, mat: chartDown },
    { x: 1.08, ry: -0.38, mat: new THREE.MeshBasicMaterial({ map: timelineTex }) },
  ];
  anim.centerMonitor = null;
  for (const md of monDefs) {
    const mg = new THREE.Group(); mg.position.set(md.x, 0, -1.78); mg.rotation.y = md.ry; g.add(mg);
    box(mg, 1.06, 0.68, 0.05, M(0x11131f, 0.5), 0, 1.32, 0);
    const scr = plane(mg, 0.98, 0.6, md.mat, 0, 1.32, 0.032);
    if (md.x === 0) anim.centerMonitor = scr;
    box(mg, 0.09, 0.34, 0.07, M(0x1a1d2e), 0, 0.93, -0.03);
    box(mg, 0.44, 0.04, 0.3, M(0x1a1d2e), 0, 0.85, 0.02);
    box(mg, 1.06, 0.035, 0.02, B(0xa78bfa), 0, 0.975, 0.03);
  }
  // keyboard with keys, mouse, mug, notebook, phone on desk
  const kb = new THREE.Group(); kb.position.set(-0.12, 0.845, -1.18); kb.rotation.y = 0.04; g.add(kb);
  box(kb, 0.92, 0.035, 0.32, M(0x1c2036, 0.5), 0, 0, 0);
  const keyCols = [0x2c3358, 0x3a4470, 0xa78bfa, 0x35e0ff];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++)
    box(kb, 0.055, 0.02, 0.055, B(keyCols[(r + c) % 7 === 0 ? 2 + (c % 2) : c % 2]),
      -0.4 + c * 0.067, 0.026, -0.11 + r * 0.072);
  const mouse = sph(g, 0.055, M(0x232946, 0.35), 0.62, 0.865, -1.16); mouse.scale.set(0.85, 0.55, 1.25);
  sph(g, 0.02, B(0xff7eb6), 0.62, 0.9, -1.13);
  cyl(g, 0.055, 0.045, 0.11, M(0xff8a5e, 0.5), -0.85, 0.895, -1.05); cyl(g, 0.05, 0.05, 0.012, M(0x3a2412, 0.35), -0.85, 0.952, -1.05);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 18), M(0xff8a5e, 0.5));
  handle.position.set(-0.785, 0.9, -1.05); g.add(handle);
  for (let i = 0; i < 3; i++) {
    const st = sph(g, 0.02 + i * 0.008,
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }),
      -0.85, 1.0 + i * 0.09, -1.05);
    anim.steam.push(st);
  }
  box(g, 0.34, 0.025, 0.46, M(0xe8ecf7), 0.95, 0.85, -1.28, -0.3);
  box(g, 0.3, 0.028, 0.42, M(0xffd166), 0.95, 0.855, -1.28, -0.22);
  // alarm clock on desk (beat 1)
  const alarm = new THREE.Group(); alarm.position.set(-1.32, 0.84, -1.15); alarm.rotation.y = 0.5; g.add(alarm);
  cyl(alarm, 0.09, 0.09, 0.05, M(0xc8102e, 0.5), 0, 0.1, 0).rotation.x = Math.PI / 2;
  cyl(alarm, 0.072, 0.072, 0.055, M(0xfff6e0), 0, 0.1, 0.004).rotation.x = Math.PI / 2;
  sph(alarm, 0.035, M(0xffd166, 0.35, 0.6), -0.07, 0.21, 0);
  sph(alarm, 0.035, M(0xffd166, 0.35, 0.6), 0.07, 0.21, 0);
  anim.alarm = alarm;

  // gaming chair
  const chair = new THREE.Group(); chair.position.set(0, 0, -0.62); g.add(chair);
  anim.chair = chair;
  box(chair, 0.62, 0.11, 0.6, M(0x3a2c5e, 0.85), 0, 0.5, 0);
  const back = box(chair, 0.6, 1.05, 0.13, M(0x46356e, 0.85), 0, 1.12, 0.32); back.rotation.x = 0.1;
  box(chair, 0.34, 0.22, 0.1, M(0xff7eb6, 0.8), 0, 1.52, 0.36);
  box(chair, 0.5, 0.3, 0.06, M(0x2c2148), 0, 1.05, 0.26);
  for (const ax of [-0.38, 0.38]) {
    box(chair, 0.09, 0.06, 0.44, M(0x2c2148), ax, 0.74, 0.02);
    box(chair, 0.06, 0.24, 0.06, M(0x1c1830), ax, 0.6, 0.16);
  }
  cyl(chair, 0.045, 0.045, 0.42, M(0x8a93b8, 0.35, 0.8), 0, 0.26, 0.05);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const leg = box(chair, 0.42, 0.045, 0.07, M(0x1c1830), Math.cos(a) * 0.2, 0.07, 0.05 + Math.sin(a) * 0.2);
    leg.rotation.y = -a;
    sph(chair, 0.05, M(0x11131f), Math.cos(a) * 0.4, 0.05, 0.05 + Math.sin(a) * 0.4);
  }

  // PC tower with RGB fans
  const pc = new THREE.Group(); pc.position.set(1.85, 0, -1.5); pc.rotation.y = -0.25; g.add(pc);
  box(pc, 0.42, 0.95, 0.85, M(0x141828, 0.4, 0.3), 0, 0.48, 0);
  box(pc, 0.02, 0.82, 0.72, new THREE.MeshBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0.16 }), -0.22, 0.48, 0);
  for (let i = 0; i < 3; i++) {
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 28),
      B([0xff7eb6, 0xa78bfa, 0x35e0ff][i]));
    fan.position.set(-0.23, 0.24 + i * 0.26, 0.18); fan.rotation.y = Math.PI / 2; pc.add(fan);
    anim.rings.push({ m: fan, sp: 2.5 + i, ax: 'x' });
  }

  // shelf with books + plush cat, plant, floor lamp
  const shelf = new THREE.Group(); shelf.position.set(-2.72, 0, -0.9); shelf.rotation.y = Math.PI / 2; g.add(shelf);
  for (let s = 0; s < 3; s++) box(shelf, 1.3, 0.05, 0.34, M(0x5a4230), 0, 0.55 + s * 0.62, 0);
  for (const sx of [-0.62, 0.62]) box(shelf, 0.05, 1.9, 0.34, M(0x4a3626), sx, 0.95, 0);
  const bookCols = [0xc94f6d, 0x3f7f8c, 0xd98a4b, 0x7a5fa8, 0x4a7a5e, 0xd9c24b];
  for (let s = 0; s < 3; s++) {
    let bx = -0.52;
    while (bx < 0.42) { const bw = 0.05 + rnd() * 0.045, bh = 0.3 + rnd() * 0.16;
      box(shelf, bw, bh, 0.24, M(bookCols[Math.floor(rnd() * 6)]), bx, 0.58 + s * 0.62 + bh / 2, 0);
      bx += bw + 0.012; }
  }
  const plush = new THREE.Group(); plush.position.set(0.42, 1.86, 0); shelf.add(plush);
  sph(plush, 0.14, M(0xf2c4d8, 1), 0, 0.1, 0).scale.y = 0.85;
  sph(plush, 0.11, M(0xf7d3e2, 1), 0, 0.28, 0.02);
  for (const ex of [-0.07, 0.07]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 10), M(0xf2c4d8, 1));
    ear.position.set(ex, 0.39, 0.02); plush.add(ear);
  }
  sph(plush, 0.018, B(0x22263f), -0.04, 0.29, 0.12);
  sph(plush, 0.018, B(0x22263f), 0.04, 0.29, 0.12);

  const lampG = new THREE.Group(); lampG.position.set(-2.35, 0, 0.95); g.add(lampG);
  cyl(lampG, 0.16, 0.2, 0.05, M(0x2c2148), 0, 0.03, 0);
  cyl(lampG, 0.025, 0.025, 1.55, M(0x8a93b8, 0.4, 0.7), 0, 0.8, 0);
  cyl(lampG, 0.17, 0.24, 0.34, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 0, 1.72, 0);
  const plant = new THREE.Group(); plant.position.set(2.55, 0, 0.85); g.add(plant);
  cyl(plant, 0.19, 0.14, 0.34, M(0xb85c38), 0, 0.17, 0);
  for (let i = 0; i < 9; i++) {
    const leaf = sph(plant, 0.16, M(i % 2 ? 0x2e7d4f : 0x3da35d, 1),
      Math.cos(i * 2.4) * 0.16, 0.55 + (i % 3) * 0.17, Math.sin(i * 2.4) * 0.16);
    leaf.scale.set(0.55, 1.25, 0.55); leaf.rotation.z = Math.cos(i * 2.4) * 0.5;
  }
  // bed corner left foreground
  const bed = new THREE.Group(); bed.position.set(-2.45, 0, 1.85); bed.rotation.y = 0.12; g.add(bed);
  box(bed, 1.5, 0.32, 2.2, M(0x3a4470), 0, 0.2, 0);
  box(bed, 1.42, 0.16, 2.1, M(0x8fa8e8), 0, 0.42, 0);
  box(bed, 1.42, 0.1, 1.25, M(0x7a5fa8), 0, 0.5, 0.38);
  const pillow = box(bed, 0.72, 0.16, 0.45, M(0xf2ecff, 1), 0, 0.55, -0.72); pillow.rotation.x = -0.18;
  box(bed, 1.5, 0.85, 0.1, M(0x4a3626), 0, 0.55, -1.12);
  sph(bed, 0.17, M(0xffd166, 1), 0.38, 0.62, -0.35).scale.y = 0.8; // plush ball
  blobShadow(g, 0, -0.55, 0.55);
  return g;
}

// ---------- SET: lab quantum ----------
function buildLab() {
  const g = new THREE.Group();
  g.add(new THREE.AmbientLight(0x7fb8ff, 0.95));
  const key = new THREE.DirectionalLight(0xcfe8ff, 1.0); key.position.set(3, 5, 3); key.castShadow = true; key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-4.5; key.shadow.camera.right=4.5; key.shadow.camera.top=4.5; key.shadow.camera.bottom=-2; key.shadow.bias=-0.0004; key.shadow.radius=4; g.add(key); g.add(key.target); key.target.position.set(0,0.6,-1);
  const cyan = new THREE.PointLight(0x35e0ff, 9, 11, 1.6); cyan.position.set(0, 2.6, -1.6); g.add(cyan);
  const purp = new THREE.PointLight(0xa78bfa, 6, 10, 1.7); purp.position.set(-2.4, 2, 1); g.add(purp);

  const floor = plane(g, 11, 10, M(0x0a1830, 0.35, 0.4), 0, 0, -0.6);
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(11, 22, 0x35e0ff, 0x17456e);
  grid.position.set(0, 0.012, -0.6); grid.material.transparent = true; grid.material.opacity = 0.5; g.add(grid);
  box(g, 11, 5.5, 0.15, M(0x0d1d3d), 0, 2.75, -3.6);
  // glowing wall panels
  for (let i = 0; i < 7; i++)
    box(g, 0.06, 3.6, 0.06, B(i % 2 ? 0x35e0ff : 0xa78bfa), -3.6 + i * 1.2, 2.2, -3.48);

  // giant qubit rings (chandelier)
  const ringG = new THREE.Group(); ringG.position.set(0.55, 2.45, -2.1); g.add(ringG);
  const ringCols = [0x35e0ff, 0xa78bfa, 0xff7eb6, 0xffe93d];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95 - i * 0.17, 0.035, 10, 64),
      new THREE.MeshBasicMaterial({ color: ringCols[i] }));
    ring.rotation.set(i * 0.7, i * 1.1, 0); ringG.add(ring);
    anim.rings.push({ m: ring, sp: 0.7 + i * 0.45, ax: i % 2 ? 'x' : 'y' });
  }
  sph(ringG, 0.3, new THREE.MeshBasicMaterial({ color: 0xbffbff }), 0, 0, 0);
  sph(ringG, 0.52, new THREE.MeshBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0.18 }), 0, 0, 0);
  cyl(g, 0.035, 0.035, 1.6, M(0x8a93b8, 0.35, 0.8), 0.55, 4.1, -2.1);
  for (let i = 0; i < 3; i++) cyl(g, 0.34 - i * 0.07, 0.4 - i * 0.07, 0.14,
    M(0xd9b45c, 0.3, 0.85), 0.55, 3.62 - i * 0.2, -2.1, 28);
  // atom model left
  const atom = new THREE.Group(); atom.position.set(-1.85, 1.85, -1.5); g.add(atom);
  sph(atom, 0.21, B(0xff8a5e), 0, 0, 0);
  sph(atom, 0.14, B(0xffd166), 0.16, 0.1, 0.05);
  sph(atom, 0.14, B(0xff7eb6), -0.15, -0.09, -0.04);
  for (let i = 0; i < 3; i++) {
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.014, 8, 56),
      new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.75 }));
    orbit.rotation.set(i * 1.05, i * 0.7, 0); atom.add(orbit);
    const el = sph(atom, 0.055, B(0x35e0ff), 0.62, 0, 0);
    anim.electrons.push({ m: el, orbit, ph: i * 2.1, r: 0.62 });
  }
  cyl(g, 0.04, 0.06, 1.55, M(0x33507e, 0.4, 0.6), -1.85, 0.78, -1.5);
  cyl(g, 0.34, 0.4, 0.09, M(0x1c3460, 0.4, 0.5), -1.85, 0.05, -1.5, 28);

  // side panels with formulas + server racks
  for (const [px, ry] of [[-2.75, 0.5], [2.85, -0.5]]) {
    const pg = new THREE.Group(); pg.position.set(px, 0, -1.7); pg.rotation.y = ry; g.add(pg);
    box(pg, 1.06, 1.5, 0.08, M(0x10233f, 0.4, 0.4), 0, 1.75, 0);
    plane(pg, 0.96, 1.4, new THREE.MeshBasicMaterial({ map: labPanelTex }), 0, 1.75, 0.05);
    cyl(pg, 0.04, 0.05, 1.0, M(0x33507e, 0.4, 0.6), 0, 0.5, 0);
    cyl(pg, 0.32, 0.38, 0.08, M(0x1c3460), 0, 0.04, 0, 24);
  }
  for (const rx of [-3.3, 3.4]) {
    const rack = new THREE.Group(); rack.position.set(rx, 0, -2.9); rack.rotation.y = rx < 0 ? 0.35 : -0.35; g.add(rack);
    box(rack, 0.85, 2.5, 0.7, M(0x101c33, 0.45, 0.4), 0, 1.25, 0);
    for (let i = 0; i < 9; i++) {
      box(rack, 0.72, 0.16, 0.03, M(0x1c3460, 0.4, 0.5), 0, 0.3 + i * 0.24, 0.36);
      for (let k = 0; k < 5; k++)
        sph(rack, 0.018, B([0x2ee6a8, 0x35e0ff, 0xffe93d][(i + k) % 3]), -0.28 + k * 0.13, 0.3 + i * 0.24, 0.385);
    }
  }
  // floating qubit spheres + particles
  for (let i = 0; i < 14; i++) {
    const s = sph(g, 0.045 + rnd() * 0.05,
      new THREE.MeshBasicMaterial({ color: ringCols[i % 4], transparent: true, opacity: 0.9 }),
      (rnd() - 0.5) * 5.4, 0.7 + rnd() * 2.9, -3 + rnd() * 3.6);
    anim.particles.push({ m: s, base: s.position.clone(), ph: i * 1.37, amp: 0.14 });
  }
  const plat = cyl(g, 1.05, 1.15, 0.09, M(0x14335e, 0.35, 0.55), 0, 0.045, 0.1, 40);
  const platRing = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.025, 8, 56), B(0x35e0ff));
  platRing.rotation.x = Math.PI / 2; platRing.position.set(0, 0.1, 0.1); g.add(platRing);
  anim.rings.push({ m: platRing, sp: 0.5, ax: 'z' });
  blobShadow(g, 0, 0.1, 0.5);
  return g;
}

// ---------- SET: vault koin BTC ----------
function buildVault() {
  const g = new THREE.Group();
  g.add(new THREE.AmbientLight(0x9aa8d8, 0.8));
  const key = new THREE.DirectionalLight(0xffe0b3, 1.0); key.position.set(2.5, 4.5, 3); key.castShadow = true; key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-4.5; key.shadow.camera.right=4.5; key.shadow.camera.top=4.5; key.shadow.camera.bottom=-2; key.shadow.bias=-0.0004; key.shadow.radius=4; g.add(key); g.add(key.target); key.target.position.set(0,0.6,-1);
  const red = new THREE.PointLight(0xff4d5e, 6, 9, 1.7); red.position.set(-2.2, 2.6, -0.6); g.add(red);
  const gold = new THREE.PointLight(0xffb45e, 6, 9, 1.7); gold.position.set(0.6, 2.2, 0.8); g.add(gold);
  anim.vaultLights = { red, gold };

  const floor = plane(g, 11, 10, M(0x141a30, 0.3, 0.55), 0, 0, -0.6);
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(11, 22, 0xf7931a, 0x2c3358);
  grid.position.set(0, 0.012, -0.6); grid.material.transparent = true; grid.material.opacity = 0.32; g.add(grid);
  box(g, 11, 5.5, 0.15, M(0x1a2140), 0, 2.75, -3.4);
  // vault door ring behind coin
  const door = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.16, 14, 64),
    M(0x8a93b8, 0.3, 0.85));
  door.position.set(0.35, 1.95, -2.55); g.add(door);
  const doorIn = cyl(g, 1.72, 1.72, 0.12, M(0x232c52, 0.45, 0.6), 0.35, 1.95, -2.68, 48);
  doorIn.rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    sph(g, 0.07, M(0xd9b45c, 0.3, 0.85), 0.35 + Math.cos(a) * 1.75, 1.95 + Math.sin(a) * 1.75, -2.42);
  }
  // pillars + alert beacons
  for (const px of [-2.5, 3.1]) {
    box(g, 0.5, 3.6, 0.5, M(0x2c3358, 0.6, 0.3), px, 1.8, -2.2);
    box(g, 0.66, 0.22, 0.66, M(0xd9b45c, 0.35, 0.8), px, 3.7, -2.2);
    box(g, 0.66, 0.22, 0.66, M(0xd9b45c, 0.35, 0.8), px, 0.11, -2.2);
    const beacon = sph(g, 0.11, B(0xff4d5e), px, 3.95, -2.2);
    anim.particles.push({ m: beacon, base: beacon.position.clone(), ph: px, amp: 0.02, beacon: true });
  }
  // big BTC coin on pedestal
  const coinG = new THREE.Group(); coinG.position.set(0.35, 1.95, -1.85); g.add(coinG);
  anim.coin = coinG;
  const coinSide = M(0xd97c0e, 0.32, 0.75);
  const coinFace = new THREE.MeshStandardMaterial({ map: coinTex, roughness: 0.35, metalness: 0.55 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.16, 56),
    [coinSide, coinFace, coinFace]);
  coin.rotation.x = Math.PI / 2; coinG.add(coin);
  // cracks (dark jagged lines on coin face)
  const crackG = new THREE.Group(); crackG.position.z = 0.09; coinG.add(crackG);
  anim.cracks = crackG;
  const crackMat = new THREE.LineBasicMaterial({ color: 0x2a1400 });
  const crackPaths = [
    [[-0.15, 0.95], [-0.05, 0.62], [-0.22, 0.38], [-0.08, 0.1], [-0.2, -0.25], [-0.05, -0.6], [-0.16, -0.92]],
    [[-0.08, 0.1], [0.28, 0.22], [0.55, 0.12], [0.85, 0.3]],
    [[-0.2, -0.25], [-0.52, -0.38], [-0.8, -0.3]],
    [[-0.05, 0.62], [0.3, 0.72], [0.6, 0.62]],
  ];
  for (const path of crackPaths) {
    const pts = path.map(p => new THREE.Vector3(p[0], p[1], 0));
    crackG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), crackMat));
    const pts2 = path.map(p => new THREE.Vector3(p[0] + 0.018, p[1] - 0.012, 0));
    crackG.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts2),
      new THREE.LineBasicMaterial({ color: 0xffe9c4 })));
  }
  // padlock in front-bottom of coin
  const lock = new THREE.Group(); lock.position.set(0.95, 0.95, -1.55); lock.rotation.z = -0.12; g.add(lock);
  anim.lock = lock;
  box(lock, 0.52, 0.44, 0.16, M(0xd9b45c, 0.3, 0.85), 0, 0, 0);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 10, 28, Math.PI),
    M(0xb8c2dc, 0.3, 0.9));
  shackle.position.y = 0.22; lock.add(shackle);
  cyl(lock, 0.07, 0.07, 0.05, M(0x2a1c05, 0.5), 0, 0.05, 0.09).rotation.x = Math.PI / 2;
  box(lock, 0.05, 0.13, 0.05, M(0x2a1c05), 0, -0.06, 0.09);
  // pedestal + gold bars + small coins
  cyl(g, 0.75, 0.95, 0.55, M(0x2c3358, 0.5, 0.4), 0.35, 0.28, -1.85, 36);
  const platRing = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.03, 8, 48), B(0xf7931a));
  platRing.rotation.x = Math.PI / 2; platRing.position.set(0.35, 0.57, -1.85); g.add(platRing);
  for (let i = 0; i < 7; i++) {
    const bar = box(g, 0.42, 0.13, 0.2, M(0xd9b45c, 0.28, 0.9),
      -1.9 + (i % 3) * 0.46, 0.07 + Math.floor(i / 3) * 0.14, -1.1 + (i % 2) * 0.24);
    bar.rotation.y = (rnd() - 0.5) * 0.7;
  }
  for (let i = 0; i < 12; i++) {
    const c = cyl(g, 0.11, 0.11, 0.03, M(0xf7931a, 0.3, 0.8),
      1.9 + (rnd() - 0.5) * 0.9, 0.03 + Math.floor(i / 4) * 0.035, -0.9 + (rnd() - 0.5) * 0.7, 24);
    c.rotation.y = rnd() * 3;
  }
  // shield sphere (beat 8)
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.32, 36, 26),
    new THREE.MeshBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0,
      side: THREE.DoubleSide, depthWrite: false }));
  shield.position.copy(coinG.position); g.add(shield); anim.shield = shield;
  const shieldRing = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.022, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0xbffbff, transparent: true, opacity: 0 }));
  shieldRing.position.copy(coinG.position); shieldRing.rotation.x = 1.1; g.add(shieldRing);
  anim.shieldRing = shieldRing;
  for (let i = 0; i < 16; i++) {
    const s = sph(g, 0.035 + rnd() * 0.04, B(0xffd97a),
      (rnd() - 0.5) * 5.6, 0.5 + rnd() * 3.2, -2.8 + rnd() * 3.2);
    anim.particles.push({ m: s, base: s.position.clone(), ph: i * 1.71, amp: 0.12 });
  }
  blobShadow(g, -0.7, 0.1, 0.5);
  return g;
}

// ---------- SET: ruang hologram dev ----------
function buildHolo() {
  const g = new THREE.Group();
  g.add(new THREE.AmbientLight(0x8fd8ff, 0.95));
  const key = new THREE.DirectionalLight(0xd8f4ff, 0.95); key.position.set(3, 5, 3); key.castShadow = true; key.shadow.mapSize.set(1024,1024); key.shadow.camera.left=-4.5; key.shadow.camera.right=4.5; key.shadow.camera.top=4.5; key.shadow.camera.bottom=-2; key.shadow.bias=-0.0004; key.shadow.radius=4; g.add(key); g.add(key.target); key.target.position.set(0,0.6,-1);
  const cyan = new THREE.PointLight(0x35e0ff, 8, 11, 1.6); cyan.position.set(0.4, 2.6, -1.4); g.add(cyan);
  const purp = new THREE.PointLight(0xa78bfa, 5, 10, 1.7); purp.position.set(-2.4, 2, 1.2); g.add(purp);

  const floor = plane(g, 11, 10, M(0x0a1c33, 0.35, 0.45), 0, 0, -0.6);
  floor.rotation.x = -Math.PI / 2;
  const grid = new THREE.GridHelper(11, 22, 0x35e0ff, 0x14456e);
  grid.position.set(0, 0.012, -0.6); grid.material.transparent = true; grid.material.opacity = 0.45; g.add(grid);
  box(g, 11, 5.5, 0.15, M(0x0d2440), 0, 2.75, -3.7);
  // main hologram board
  const board = new THREE.Group(); board.position.set(0.55, 2.05, -2.65); board.scale.setScalar(0.62); g.add(board);
  anim.board = board;
  box(board, 3.3, 2.1, 0.07, M(0x0a2c44, 0.35, 0.4), 0, 0, -0.05);
  plane(board, 3.16, 1.98, new THREE.MeshBasicMaterial({ map: boardTex }), 0, 0, 0.0);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.001, 0.001, 2, 3), B(0x35e0ff)); board.add(frame);
  for (const [fx, fy, fw, fh] of [[0, 1.08, 3.36, 0.05], [0, -1.08, 3.36, 0.05],
    [-1.68, 0, 0.05, 2.2], [1.68, 0, 0.05, 2.2]])
    box(board, fw, fh, 0.05, B(0x35e0ff), fx, fy, 0.01);
  cyl(g, 0.05, 0.07, 1.05, M(0x33507e, 0.4, 0.6), 0.45, 0.52, -2.5);
  cyl(g, 0.42, 0.5, 0.09, M(0x14335e, 0.4, 0.5), 0.45, 0.05, -2.5, 28);
  // floating side panels
  const panelWords = [['BIP', 'draft'], ['2027', 'Januari'], ['tripwire', 'siaga']];
  panelWords.forEach((words, i) => {
    const tex = canvasTex(320, 320, (x, w, h) => {
      x.fillStyle = '#08283f'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#35e0ff'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20);
      x.fillStyle = '#bffbff'; x.textAlign = 'center';
      x.font = 'bold 74px sans-serif'; x.fillText(words[0], w / 2, 148);
      x.font = 'bold 52px sans-serif'; x.fillStyle = '#ffe93d'; x.fillText(words[1], w / 2, 228);
    });
    const p = plane(g, 0.78, 0.78, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.94 }),
      [-2.35, 2.75, -2.5][i], [2.5, 2.35, 1.15][i], [-1.6, -1.7, -2.2][i], [0.45, -0.45, 0.3][i]);
    anim.particles.push({ m: p, base: p.position.clone(), ph: i * 2.2, amp: 0.07 });
  });
  // dev avatar holograms (simple glowing figures) at side desks
  for (const dx of [-2.6, 3.0]) {
    const deskG = new THREE.Group(); deskG.position.set(dx, 0, -0.7); deskG.rotation.y = dx < 0 ? 0.5 : -0.5; g.add(deskG);
    box(deskG, 1.15, 0.07, 0.6, M(0x14335e, 0.4, 0.5), 0, 0.74, 0);
    for (const lx of [-0.5, 0.5]) box(deskG, 0.07, 0.72, 0.5, M(0x0f2a4a), lx, 0.37, 0);
    box(deskG, 0.72, 0.46, 0.04, M(0x0a1c33), 0, 1.12, -0.14);
    plane(deskG, 0.66, 0.4, new THREE.MeshBasicMaterial({ map: labPanelTex }), 0, 1.12, -0.11);
    const holoMat = new THREE.MeshBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0.4 });
    const fig = new THREE.Group(); fig.position.set(0, 0, 0.42); deskG.add(fig);
    cyl(fig, 0.17, 0.23, 0.62, holoMat, 0, 1.02, 0, 16);
    sph(fig, 0.16, holoMat, 0, 1.52, 0);
    for (const ax of [-0.26, 0.26]) {
      const arm = cyl(fig, 0.05, 0.045, 0.5, holoMat, ax, 1.05, -0.12, 10);
      arm.rotation.x = 0.9;
    }
    anim.particles.push({ m: fig, base: fig.position.clone(), ph: dx, amp: 0.025 });
  }
  // presenter platform + pointer light
  cyl(g, 0.85, 0.95, 0.08, M(0x14335e, 0.35, 0.55), -0.85, 0.04, -0.55, 36);
  const pring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.024, 8, 48), B(0xa78bfa));
  pring.rotation.x = Math.PI / 2; pring.position.set(-0.85, 0.09, -0.55); g.add(pring);
  anim.rings.push({ m: pring, sp: 0.6, ax: 'z' });
  for (let i = 0; i < 18; i++) {
    const s = sph(g, 0.03 + rnd() * 0.04, B(i % 2 ? 0x35e0ff : 0xa78bfa),
      (rnd() - 0.5) * 6, 0.5 + rnd() * 3.4, -3.2 + rnd() * 3.8);
    anim.particles.push({ m: s, base: s.position.clone(), ph: i * 1.93, amp: 0.13 });
  }
  blobShadow(g, -0.85, -0.55, 0.48);
  return g;
}

// ---------- SET: balkon sunrise ----------
function buildBalcony() {
  const g = new THREE.Group();
  g.add(new THREE.AmbientLight(0xffe3c2, 1.05));
  const sun = new THREE.DirectionalLight(0xffc98a, 1.9); sun.position.set(-2.5, 3.8, -3.5); sun.castShadow = true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-4.5; sun.shadow.camera.right=4.5; sun.shadow.camera.top=4.5; sun.shadow.camera.bottom=-2; sun.shadow.bias=-0.0004; sun.shadow.radius=5; g.add(sun); g.add(sun.target); sun.target.position.set(0,0.5,0);
  const fill = new THREE.DirectionalLight(0xfff2e0, 0.75); fill.position.set(2.5, 3, 4); g.add(fill);
  const warm = new THREE.PointLight(0xffb45e, 3.5, 8, 1.8); warm.position.set(-1.8, 2.2, 0.8); g.add(warm);

  plane(g, 17, 10.5, new THREE.MeshBasicMaterial({ map: skyTex }), 0, 3.4, -7.5);
  const floor = plane(g, 9, 7, M(0x8a6a52, 0.85), 0, 0, 0.6);
  floor.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 9; i++) box(g, 0.035, 0.012, 6.6, M(0x6d5138), -3.2 + i * 0.8, 0.008, 0.6);
  // railing
  box(g, 7.6, 0.09, 0.12, M(0x4a3626, 0.7), 0, 1.08, -1.55);
  box(g, 7.6, 0.06, 0.09, M(0x5a4230, 0.7), 0, 0.55, -1.55);
  for (let i = 0; i < 19; i++) cyl(g, 0.028, 0.028, 1.05, M(0x3c2d20, 0.6, 0.3), -3.6 + i * 0.4, 0.54, -1.55, 10);
  for (const px of [-3.75, 3.75]) box(g, 0.16, 1.25, 0.16, M(0x4a3626), px, 0.62, -1.55);
  // side walls / sliding door frame
  box(g, 0.18, 4.2, 4.5, M(0xe8dcc8, 0.95), -3.3, 2.1, 0.9);
  box(g, 0.18, 4.2, 4.5, M(0xe2d4bc, 0.95), 3.3, 2.1, 0.9);
  box(g, 6.8, 0.22, 0.3, M(0xd8c8a8), 0, 3.55, -1.2);
  // string lights
  for (let i = 0; i < 13; i++) {
    const x = -3 + i * 0.5, y = 3.32 - Math.sin(i / 12 * Math.PI) * 0.34;
    anim.stringLights.push(sph(g, 0.045, B([0xffd166, 0xffb45e, 0xff9ecb][i % 3]), x, y, -1.25));
    sph(g, 0.09, new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.2 }), x, y, -1.25);
  }
  // plants, small table + coffee, chair, watering can
  for (const [px, pz, s] of [[-2.5, -1.05, 1.15], [2.55, -1.0, 1], [-2.85, 0.35, 0.85], [2.9, 0.5, 0.9]]) {
    const plant = new THREE.Group(); plant.position.set(px, 0, pz); plant.scale.setScalar(s); g.add(plant);
    cyl(plant, 0.24, 0.17, 0.42, M(0xb85c38), 0, 0.21, 0);
    cyl(plant, 0.035, 0.05, 0.55, M(0x4a3626), 0, 0.65, 0);
    for (let i = 0; i < 8; i++) {
      const leaf = sph(plant, 0.19, M(i % 2 ? 0x2e7d4f : 0x3da35d, 1),
        Math.cos(i * 2.4) * 0.2, 1.0 + (i % 3) * 0.18, Math.sin(i * 2.4) * 0.2);
      leaf.scale.set(0.55, 1.2, 0.55);
    }
    for (let i = 0; i < 5; i++)
      sph(plant, 0.045, B([0xff7eb6, 0xffd166, 0xff8a5e][i % 3]),
        Math.cos(i * 1.7) * 0.26, 1.05 + (i % 2) * 0.24, Math.sin(i * 1.7) * 0.26);
  }
  const table = new THREE.Group(); table.position.set(1.55, 0, -0.55); g.add(table);
  cyl(table, 0.42, 0.42, 0.05, M(0xe8dcc8, 0.7), 0, 0.72, 0, 28);
  cyl(table, 0.04, 0.05, 0.7, M(0x6d5138), 0, 0.36, 0);
  cyl(table, 0.26, 0.3, 0.04, M(0x6d5138), 0, 0.02, 0, 24);
  cyl(table, 0.055, 0.045, 0.11, M(0xff8a5e, 0.5), -0.14, 0.8, 0.08);
  box(table, 0.3, 0.035, 0.42, M(0x3f7f8c), 0.16, 0.765, -0.05, 0.4);
  const bchair = new THREE.Group(); bchair.position.set(-1.6, 0, -0.5); bchair.rotation.y = 0.55; g.add(bchair);
  box(bchair, 0.58, 0.08, 0.55, M(0xd8c8a8), 0, 0.46, 0);
  const bb = box(bchair, 0.58, 0.74, 0.08, M(0xcbb894), 0, 0.86, 0.27); bb.rotation.x = 0.14;
  for (const [lx, lz] of [[-0.25, -0.22], [0.25, -0.22], [-0.25, 0.22], [0.25, 0.22]])
    cyl(bchair, 0.03, 0.03, 0.46, M(0x6d5138), lx, 0.23, lz, 10);
  box(bchair, 0.44, 0.12, 0.4, M(0xff9ecb, 1), 0, 0.55, 0.02);
  // birds
  anim.birds = [];
  for (let i = 0; i < 5; i++) {
    const bird = new THREE.Group();
    for (const s of [-1, 1]) {
      const wing = box(bird, 0.34, 0.02, 0.1, B(0x2c3a5e), s * 0.17, 0, 0);
      wing.rotation.z = s * 0.45;
    }
    bird.position.set(-3 + i * 1.4, 3.1 + (i % 3) * 0.35, -5.6);
    g.add(bird); anim.birds.push({ m: bird, ph: i * 1.9 });
  }
  blobShadow(g, 0, -0.35, 0.5);
  return g;
}

// ---------- assemble sets ----------
const SET_X = { room: 0, roomAm: 0, lab: 40, vault: 80, holo: 120, balcony: 160 };
const sets = {
  room: buildRoom(), lab: buildLab(), vault: buildVault(),
  holo: buildHolo(), balcony: buildBalcony(),
};
for (const [name, g] of Object.entries(sets)) { g.position.x = SET_X[name]; scene.add(g);
  g.traverse(o => { if (o.isMesh) {
    const basic = o.material && o.material.isMeshBasicMaterial;
    o.castShadow = !basic; o.receiveShadow = true; } }); }
const rim = new THREE.DirectionalLight(0xa78bfa, 1.6); scene.add(rim); scene.add(rim.target);
const faceFill = new THREE.PointLight(0xfff0e0, 2.2, 7, 1.8); scene.add(faceFill);

// phone prop (beat 6) + mug prop (beat 9), positioned each frame near hands approx
const phone = new THREE.Group();
box(phone, 0.17, 0.34, 0.025, M(0x11131f, 0.4), 0, 0, 0);
plane(phone, 0.155, 0.32, new THREE.MeshBasicMaterial({ map: phoneTex }), 0, 0, 0.016);
scene.add(phone);
const mug = new THREE.Group();
cyl(mug, 0.055, 0.045, 0.11, M(0xff8a5e, 0.5), 0, 0, 0);
const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 18), M(0xff8a5e, 0.5));
mugHandle.position.x = 0.065; mug.add(mugHandle);
scene.add(mug);

// ---------- Luna ----------
const loader = new GLTFLoader();
loader.register(parser => new VRMLoaderPlugin(parser));
let vrm, bones = {};
try {
  const gltf = await loader.loadAsync('/assets/Luna-rok-acuan.vrm');
  vrm = gltf.userData.vrm;
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  scene.add(vrm.scene);
  vrm.scene.traverse(o => { if (o.isMesh) {
    o.castShadow = true; o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach(m => { if (/outline/i.test(m.name || '')) m.visible = false;
      if (m && 'roughness' in m) { m.roughness = Math.max(m.roughness ?? 0.9, 0.82);
        if (!m.bumpMap) { m.bumpMap = weaveTex; m.bumpScale = 0.03; } } });
  } });
  window.__exprs = vrm.expressionManager ? Object.keys(vrm.expressionManager.expressionMap || {}) : [];
  const names = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
    'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
    'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
    'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot'];
  for (const n of names) bones[n] = vrm.humanoid?.getNormalizedBoneNode(n);
  // spring bones: hair/skirt heavily damped (no wind explosion), chest soft natural bounce
  try {
    const joints = Array.from(vrm.springBoneManager?.joints || []);
    window.__springJoints = joints.map(j => j.bone?.name || '?');
    for (const j of joints) {
      const nm = (j.bone?.name || '').toLowerCase();
      const st = j.settings; if (!st) continue;
      if (/bust|chest|breast|mune/.test(nm)) {
        st.stiffness = Math.max(0.35, (st.stiffness || 1) * 0.55);
        st.dragForce = Math.min(0.92, (st.dragForce || 0.4) + 0.3);
        st.gravityPower = (st.gravityPower || 0) * 0.45;
      } else {
        st.stiffness = (st.stiffness || 1) * 1.9;
        st.dragForce = Math.min(0.97, (st.dragForce || 0.4) + 0.42);
        st.gravityPower = (st.gravityPower || 0) * 0.65;
      }
    }
  } catch (e) { window.__springErr = String(e); }
  window.__state = 'ready';
} catch (e) { window.__state = 'error: ' + (e?.stack || e); }

// ---------- poses & staging ----------
// Bone rotation conventions (from festival pipeline): BASE arms down z=+-1.15;
// upperArm x+ = arm forward, z toward 0/-+ = raise sideways; head x+ = look up.
const BASE = { leftUpperArm: [0, 0, 1.18], rightUpperArm: [0, 0, -1.18],
  leftLowerArm: [0, -0.12, 0.08], rightLowerArm: [0, 0.12, -0.08],
  head: [0, 0, 0], neck: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], hips: [0, 0, 0],
  leftHand: [0, 0, 0], rightHand: [0, 0, 0],
  leftUpperLeg: [0, 0, 0.03], rightUpperLeg: [0, 0, -0.03],
  leftLowerLeg: [0, 0, 0], rightLowerLeg: [0, 0, 0] };
const SIT = { leftUpperLeg: [-1.5, 0, 0.07], rightUpperLeg: [-1.5, 0, -0.07],
  leftLowerLeg: [1.45, 0, 0], rightLowerLeg: [1.45, 0, 0],
  leftFoot: [0.1, 0, 0], rightFoot: [0.1, 0, 0] };
const POSES = {
  sleep: { ...SIT, head: [-0.5, 0.3, 0.3], neck: [-0.18, 0, 0.08], spine: [0.4, 0, 0],
    leftUpperArm: [0.85, 0, 0.95], leftLowerArm: [0.35, 0, 0.1],
    rightUpperArm: [0.85, 0, -0.95], rightLowerArm: [0.35, 0, -0.1] },
  shock: { ...SIT, head: [0.2, 0, -0.06], spine: [-0.1, 0, 0],
    leftUpperArm: [0.45, 0, 0.92], leftLowerArm: [0.3, 0, -1.85],
    rightUpperArm: [0.45, 0, -0.92], rightLowerArm: [0.3, 0, 1.85] },
  pointPanic: { head: [0.1, -0.3, 0.05], spine: [0.05, -0.15, 0],
    rightUpperArm: [1.25, 0, -0.88], rightLowerArm: [0.06, 0, 0],
    leftUpperArm: [0.35, 0, 0.95], leftLowerArm: [1.15, 0, 0.2] },
  typing: { ...SIT, head: [-0.05, 0.12, 0.03], spine: [0.14, 0, 0],
    leftUpperArm: [1.0, 0, 0.92], leftLowerArm: [0.25, 0, -0.25],
    rightUpperArm: [1.0, 0, -0.92], rightLowerArm: [0.25, 0, 0.25] },
  calm: { ...SIT, head: [0.08, 0.08, 0.04], spine: [0.04, 0, 0],
    leftUpperArm: [0.7, 0, 0.92], leftLowerArm: [0.25, 0, 0.05],
    rightUpperArm: [0.7, 0, -0.92], rightLowerArm: [0.25, 0, -0.05] },
  walkAwe: { head: [0.3, -0.25, 0.06], neck: [0.12, -0.08, 0], spine: [-0.04, 0.06, 0],
    leftUpperArm: [0.25, 0, 1.0], leftLowerArm: [0.75, 0, 0.1],
    rightUpperArm: [0.2, 0, -0.98], rightLowerArm: [0.7, 0, -0.1] },
  think: { head: [-0.06, 0.28, 0.2], neck: [0, 0.08, 0.06], spine: [0.03, 0.08, 0],
    rightUpperArm: [0.45, 0, -0.9], rightLowerArm: [0.3, 0, 1.8],
    leftUpperArm: [0.3, 0, 0.95], leftLowerArm: [1.05, 0, 0.3] },
  stop: { head: [0.12, 0.2, 0.04], spine: [0.07, 0.12, 0],
    leftUpperArm: [1.15, 0, 0.85], leftLowerArm: [0.1, 0, 0.05],
    rightUpperArm: [1.15, 0, -0.85], rightLowerArm: [0.1, 0, -0.05],
    leftUpperLeg: [-0.3, 0, 0.06], rightUpperLeg: [0.22, 0, -0.06],
    leftLowerLeg: [0.28, 0, 0], rightLowerLeg: [0.1, 0, 0] },
  phone: { head: [-0.3, 0.06, 0.08], neck: [-0.1, 0, 0.03], spine: [0.08, 0, 0],
    leftUpperArm: [0.55, 0, 0.92], leftLowerArm: [0.5, 0, -1.95],
    rightUpperArm: [0.55, 0, -0.92], rightLowerArm: [0.5, 0, 1.95] },
  relief: { head: [0.22, 0, 0.1], spine: [-0.06, 0, 0],
    leftUpperArm: [0.55, 0, 0.92], leftLowerArm: [0.5, 0, -1.95],
    rightUpperArm: [0.55, 0, -0.92], rightLowerArm: [0.5, 0, 1.95] },
  present: { head: [0.08, -0.38, 0.04], spine: [0.02, -0.18, 0],
    rightUpperArm: [1.0, 0, -0.85], rightLowerArm: [0.15, 0, -0.1],
    leftUpperArm: [0.35, 0, 0.95], leftLowerArm: [0.95, 0, 0.2] },
  presentCam: { head: [0.1, 0.28, 0.08], spine: [0.02, 0.15, 0],
    rightUpperArm: [0.7, 0, -0.9], rightLowerArm: [0.85, 0, -0.15],
    leftUpperArm: [0.45, 0, 0.92], leftLowerArm: [1.05, 0, 0.25] },
  shield: { head: [0.28, -0.18, 0.03], neck: [0.1, -0.05, 0], spine: [-0.07, -0.08, 0],
    leftUpperArm: [0.95, 0, 0.88], leftLowerArm: [0.35, 0, -0.2],
    rightUpperArm: [0.95, 0, -0.88], rightLowerArm: [0.35, 0, 0.2] },
  stretch: { head: [0.26, 0.15, -0.12], spine: [-0.08, 0.06, -0.08],
    leftUpperArm: [0.05, 0, 0.5], leftLowerArm: [0.1, 0, -0.35],
    rightUpperArm: [0.05, 0, -0.5], rightLowerArm: [0.1, 0, 0.35] },
  wave: { head: [0.12, 0.04, 0.11], spine: [0.03, 0, 0.04],
    leftUpperArm: [0.15, 0, 0.85], leftLowerArm: [0.05, 0, -2.1],
    rightUpperArm: [0.25, 0, -1.05], rightLowerArm: [0.55, 0, -0.15] },
};
// staging per beat: luna pos/rotY/y, camera from->to, look from->to, fov, pose sequence
const STAGE = {
  1: { luna: [0, -0.62], rotY: 2.8, y: -0.42, poses: ['sleep', 'shock'],
       cam: [[1.75, 1.5, 1.9], [0.75, 1.32, 1.05], [0.55, 1.28, 0.85]], look: [[-0.2, 1.0, -0.9], [0, 1.08, -0.6], [0, 1.1, -0.6]], fov: 44 },
  2: { luna: [-0.55, 0.1], rotY: 1.85, y: 0, poses: ['pointPanic'],
       cam: [[-1.7, 1.9, 3.3], [-1.5, 1.8, 3.0]], look: [[0, 1.2, -1.1], [0, 1.22, -1.1]], fov: 47 },
  3: { luna: [0, -0.72], rotY: 0.15, y: -0.42, poses: ['typing', 'calm'],
       cam: [[-2.25, 1.45, 0.45], [-2.0, 1.38, 0.3]], look: [[0.1, 1.0, -1.1], [0.1, 1.02, -1.1]], fov: 42 },
  4: { luna: [-0.45, -0.3], rotY: 2.3, y: 0, poses: ['walkAwe', 'think'],
       cam: [[1.6, 1.8, 3.4], [1.35, 1.68, 3.05]], look: [[-0.05, 1.35, -1.05], [0, 1.4, -1.0]], fov: 47 },
  5: { luna: [-0.35, 0.35], rotY: 2.35, y: 0, poses: ['stop'],
       cam: [[0.45, 1.8, 4.1], [0.35, 1.72, 3.8]], look: [[0, 1.45, -1.2], [0, 1.5, -1.2]], fov: 47 },
  6: { luna: [0.3, 0.25], rotY: 2.9, y: 0, poses: ['phone', 'relief'],
       cam: [[1.45, 1.55, 2.45], [0.55, 1.5, 1.55], [0.4, 1.47, 1.35]], look: [[0.08, 1.22, -0.65], [0.28, 1.34, 0.2], [0.3, 1.36, 0.25]], fov: 42 },
  7: { luna: [-0.65, -0.2], rotY: 2.15, y: 0.08, poses: ['present', 'presentCam'],
       cam: [[0.1, 1.85, 3.9], [0, 1.78, 3.6]], look: [[0, 1.5, -1.5], [0, 1.5, -1.45]], fov: 47 },
  8: { luna: [-0.4, 0.35], rotY: 2.45, y: 0, poses: ['shield'],
       cam: [[0.5, 1.85, 4.1], [0.4, 1.76, 3.8]], look: [[0, 1.5, -1.3], [0, 1.54, -1.3]], fov: 47 },
  9: { luna: [0.65, 0.05], rotY: 2.75, y: 0, poses: ['stretch'],
       cam: [[-0.45, 1.72, 3.35], [-0.32, 1.64, 3.05]], look: [[0.42, 1.2, -0.7], [0.42, 1.23, -0.7]], fov: 46 },
  10: { luna: [0, -0.35], rotY: Math.PI, y: 0, poses: ['wave'],
       cam: [[0.85, 1.6, 2.75], [0.4, 1.54, 1.7], [0.32, 1.5, 1.3]], look: [[0, 1.3, -0.6], [0, 1.36, -0.35], [0, 1.38, -0.35]], fov: 42 },
};
const EXPR = { 1: ['Surprised', 0.75], 2: ['Surprised', 0.5], 3: ['relaxed', 0.12],
  4: ['happy', 0.22], 5: ['angry', 0.15], 6: ['happy', 0.28], 7: ['happy', 0.25],
  8: ['happy', 0.22], 9: ['relaxed', 0.15], 10: ['happy', 0.3] };

// ---------- overlay: headline + word-by-word subtitle ----------
const headlineEl = document.getElementById('headline');
const subBox = document.querySelector('#subtitle .box');
let subBeat = -1, subWords = [], wordTimes = [];
function setupSubtitle(beat) {
  subBeat = beat.n;
  const words = beat.dialog.split(/\s+/);
  subWords = words;
  // word timing: speech window inside beat, duration ~ word length + pause after punctuation
  const start = beat.t0 + 0.3, end = beat.t1 - 0.3;
  const weights = words.map(w => 2.2 + w.replace(/[^A-Za-zÀ-ÿ]/g, '').length
    + (/[.!?…]$/.test(w) ? 5 : /,$/.test(w) ? 2.5 : 0));
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = start; wordTimes = [];
  words.forEach((w, i) => {
    const dur = (end - start) * weights[i] / total;
    wordTimes.push([acc, acc + dur]); acc += dur;
  });
}
function updateSubtitle(t, beat) {
  if (subBeat !== beat.n) setupSubtitle(beat);
  let active = -1;
  wordTimes.forEach(([a, b], i) => { if (t >= a && t < b) active = i; });
  return active;
}


// ---------- composite overlay (single clean layer, burned into encode) ----------
function drawOverlay(t, beat, activeWord) {
  const u = W / 720;
  cx2.clearRect(0, 0, W, H);
  cx2.drawImage(renderer.domElement, 0, 0, W, H);
  // cinematic grade wash + vignette
  const warm = beat.set === 'balcony' || beat.set === 'roomAm';
  cx2.fillStyle = warm ? 'rgba(255,170,80,0.07)' : 'rgba(70,60,180,0.08)';
  cx2.fillRect(0, 0, W, H);
  const vg = cx2.createRadialGradient(W/2, H*0.46, H*0.32, W/2, H*0.5, H*0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,4,14,0.42)');
  cx2.fillStyle = vg; cx2.fillRect(0, 0, W, H);
  // fine film grain (deterministic per frame)
  let gs = (Math.floor(t * 30) * 2654435761) >>> 0;
  cx2.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 260; i++) { gs = (gs * 16807) % 2147483647;
    cx2.fillRect((gs % 1000) / 1000 * W, ((gs >> 8) % 1000) / 1000 * H, 1.4 * u, 1.4 * u); }
  const local = t - beat.t0, dur = beat.t1 - beat.t0;
  const fade = Math.min(1, local / 0.22, (dur - local) / 0.22);
  // headline pill (one at a time, fades at beat edges)
  cx2.save(); cx2.globalAlpha = Math.max(0, fade);
  cx2.font = `800 ${37 * u}px "Segoe UI", system-ui, sans-serif`;
  cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
  const hw = cx2.measureText(beat.headline).width + 44 * u;
  const hx = W / 2 - hw / 2, hy = H * 0.032;
  cx2.fillStyle = beat.n === 1 ? 'rgba(150,18,28,0.88)' : 'rgba(10,10,18,0.62)';
  cx2.strokeStyle = beat.n === 1 ? '#ffb3ba' : 'rgba(255,255,255,0.4)';
  cx2.lineWidth = 2 * u;
  cx2.beginPath(); cx2.roundRect(hx, hy, hw, 58 * u, 16 * u); cx2.fill(); cx2.stroke();
  cx2.fillStyle = '#fff'; cx2.shadowColor = 'rgba(0,0,0,.8)'; cx2.shadowBlur = 8 * u;
  cx2.fillText(beat.headline, W / 2, hy + 30 * u);
  cx2.restore();
  // phone UI inset (beat 6, first half) — deliberate inset, never floats in world
  if (beat.n === 6 && local < dur * 0.58) {
    const pw = 235 * u, ph = 330 * u, px = 26 * u, py = H * 0.52;
    cx2.save();
    cx2.shadowColor = 'rgba(0,0,0,.6)'; cx2.shadowBlur = 18 * u;
    cx2.fillStyle = '#101828'; cx2.strokeStyle = 'rgba(255,255,255,.55)'; cx2.lineWidth = 2.5 * u;
    cx2.beginPath(); cx2.roundRect(px, py, pw, ph, 26 * u); cx2.fill(); cx2.stroke();
    cx2.shadowBlur = 0; cx2.textAlign = 'left';
    cx2.fillStyle = '#fff'; cx2.font = `700 ${24 * u}px "Segoe UI", system-ui, sans-serif`;
    cx2.fillText('09:41', px + 20 * u, py + 34 * u);
    cx2.fillStyle = '#f7931a'; cx2.beginPath();
    cx2.arc(px + 32 * u, py + 78 * u, 15 * u, 0, 7); cx2.fill();
    cx2.fillStyle = '#fff'; cx2.font = `800 ${21 * u}px "Segoe UI", system-ui, sans-serif`;
    cx2.fillText('₿', px + 25 * u, py + 79 * u);
    cx2.font = `700 ${23 * u}px "Segoe UI", system-ui, sans-serif`;
    cx2.fillText('Bitcoin devs', px + 58 * u, py + 79 * u);
    cx2.fillStyle = '#dbe4ff'; cx2.font = `400 ${20 * u}px "Segoe UI", system-ui, sans-serif`;
    const lines = ['"Post-quantum', 'signatures are', 'our top priority."', '', 'Draft proposal:', 'akhir Januari 2027'];
    lines.forEach((ln, i) => cx2.fillText(ln, px + 20 * u, py + 122 * u + i * 29 * u));
    cx2.restore();
  }
  // subtitle: words with normal spacing, only active word highlighted
  const words = subWords;
  cx2.font = `700 ${33 * u}px "Segoe UI", system-ui, sans-serif`;
  const spaceW = cx2.measureText(' ').width * 1.9;
  const widths = words.map(w => cx2.measureText(w).width);
  const maxW = W * 0.88, lines = [[]]; let lineW = 0;
  words.forEach((w, i) => {
    const add = widths[i] + (lines[lines.length - 1].length ? spaceW : 0);
    if (lineW + add > maxW && lines[lines.length - 1].length) { lines.push([]); lineW = 0; }
    lines[lines.length - 1].push(i);
    lineW += widths[i] + (lines[lines.length - 1].length > 1 ? spaceW : 0);
  });
  const lh = 44 * u, boxH = lines.length * lh + 20 * u;
  const boxY = H * 0.905 - boxH;
  const widest = Math.max(...lines.map(l =>
    l.reduce((a, i) => a + widths[i], 0) + spaceW * (l.length - 1)));
  cx2.fillStyle = 'rgba(0,0,0,0.48)';
  cx2.beginPath();
  cx2.roundRect(W / 2 - widest / 2 - 20 * u, boxY, widest + 40 * u, boxH, 14 * u);
  cx2.fill();
  cx2.textAlign = 'left';
  lines.forEach((line, li) => {
    const lw = line.reduce((a, i) => a + widths[i], 0) + spaceW * (line.length - 1);
    let x = W / 2 - lw / 2;
    const y = boxY + 10 * u + lh * li + lh / 2;
    line.forEach(i => {
      cx2.save();
      if (i === activeWord) {
        cx2.translate(x + widths[i] / 2, y); cx2.scale(1.07, 1.07); cx2.rotate(-0.02);
        cx2.translate(-(x + widths[i] / 2), -y);
        cx2.fillStyle = '#ffe93d';
        cx2.shadowColor = 'rgba(167,139,250,.95)'; cx2.shadowBlur = 16 * u;
      } else {
        cx2.fillStyle = '#ffffff';
        cx2.shadowColor = 'rgba(0,0,0,.9)'; cx2.shadowBlur = 6 * u;
      }
      cx2.fillText(words[i], x, y);
      cx2.restore();
      x += widths[i] + spaceW;
    });
  });
  // watermark pill
  cx2.font = `600 ${24 * u}px "Segoe UI", system-ui, sans-serif`;
  const wm = 'mfahmi_btc';
  const ww = cx2.measureText(wm).width + 36 * u;
  cx2.fillStyle = 'rgba(0,0,0,0.38)';
  cx2.beginPath(); cx2.roundRect(W / 2 - ww / 2, H * 0.945, ww, 40 * u, 20 * u); cx2.fill();
  cx2.fillStyle = 'rgba(255,255,255,0.96)'; cx2.textAlign = 'center';
  cx2.fillText(wm, W / 2, H * 0.945 + 21 * u);
}

// ---------- frame ----------
let lastT = 0, lastBeat = -1, lastPose = null, blendPose = null, blendT0 = -9, settle = 0;
window.__frame = (t) => {
  if (!vrm) return window.__state;
  const dt = Math.max(0.001, Math.min(0.05, t - lastT || 1 / 30)); lastT = t;
  const beat = beatAt(t);
  if (beat.n !== lastBeat) { lastBeat = beat.n;
    blendPose = lastPose; blendT0 = t; settle = 10;
    try { vrm.springBoneManager?.reset(); } catch (e) { /* optional */ } }
  const st = STAGE[beat.n];
  const local = t - beat.t0, dur = beat.t1 - beat.t0, lp = clamp01(local / dur);
  const setName = beat.set === 'roomAm' ? 'room' : beat.set;
  for (const [name, g] of Object.entries(sets)) g.visible = name === setName;
  const ox = SET_X[beat.set];

  // room morning vs night
  if (setName === 'room') {
    const morning = beat.set === 'roomAm';
    const L = anim.roomLights;
    L.sun.intensity = morning ? 14 : 0;
    L.rgb.intensity = morning ? 1.2 : 8;
    L.warm.intensity = morning ? 1.5 : 4.5;
    L.key.intensity = morning ? 1.25 : 0.9;
    anim.windowMats[0].map = morning ? (anim.winAm ||= windowTex(true)) : (anim.winNight ||= windowTex(false));
    if (anim.centerMonitor) anim.centerMonitor.material = morning ? anim.chartMats.up : anim.chartMats.down;
    anim.led.material.color.set(morning ? 0xffd9a0 : 0xa78bfa);
    if (anim.alarm) anim.alarm.rotation.z = beat.n === 1 && local > 0.7 && local < 2.2
      ? Math.sin(t * 40) * 0.14 : 0;
    anim.steam.forEach((s, i) => {
      s.position.y = 0.98 + ((t * 0.16 + i * 0.33) % 0.3);
      s.material.opacity = 0.35 * (1 - ((t * 0.16 + i * 0.33) % 0.3) / 0.3);
    });
  }
  // shield / cracks state
  if (anim.shield) {
    const on = beat.n === 8 ? smooth((local - 0.4) / 1.1) : 0;
    anim.shield.material.opacity = on * (0.16 + Math.sin(t * 3.2) * 0.045);
    anim.shieldRing.material.opacity = on * 0.85;
    anim.shieldRing.rotation.z = t * 0.7;
    anim.shield.scale.setScalar(1 + Math.sin(t * 2.4) * 0.02);
  }
  if (anim.cracks) anim.cracks.visible = beat.n === 5 || (beat.n === 8 && local < 0.9);
  if (anim.coin) anim.coin.rotation.y = Math.sin(t * 0.55) * 0.1;
  if (anim.lock) anim.lock.rotation.z = -0.12 + (beat.n === 5 ? Math.sin(t * 9) * 0.03 : 0);
  if (anim.board) anim.board.position.y = 2.05 + Math.sin(t * 1.3) * 0.03;

  // ambient animation
  for (const r of anim.rings) r.m.rotation[r.ax] += dt * r.sp;
  for (const e of anim.electrons) {
    const a = t * 2.6 + e.ph;
    e.m.position.set(Math.cos(a) * e.r, Math.sin(a) * e.r, 0);
    e.m.position.applyEuler(e.orbit.rotation);
  }
  for (const p of anim.particles) {
    p.m.position.y = p.base.y + Math.sin(t * 1.6 + p.ph) * p.amp;
    if (p.beacon) p.m.material.color.setHex(Math.sin(t * 6 + p.ph) > 0 ? 0xff4d5e : 0x7a1622);
  }
  anim.stringLights.forEach((s, i) => {
    const tw = 0.75 + 0.25 * Math.sin(t * 3.4 + i * 1.7);
    s.scale.setScalar(tw);
  });
  if (anim.birds) for (const b of anim.birds) {
    b.m.position.x += dt * 0.32;
    if (b.m.position.x > 5.2) b.m.position.x = -5.2;
    b.m.position.y += Math.sin(t * 5 + b.ph) * dt * 0.35;
    b.m.children.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * (0.45 + Math.sin(t * 9 + b.ph) * 0.4));
  }

  // pose: blend pose sequence inside beat + idle breathing + gestures
  const seq = st.poses;
  let poseName = seq[0], blendFrom = seq[0], blendK = 1;
  if (seq.length > 1) {
    const switchAt = beat.n === 1 ? 0.85 : dur * 0.52;
    if (local >= switchAt) { poseName = seq[1]; blendFrom = seq[0];
      blendK = smooth((local - switchAt) / 0.65); }
  }
  const pose = {};
  const keys = new Set([...Object.keys(BASE), ...Object.keys(POSES[poseName]), ...Object.keys(POSES[blendFrom])]);
  for (const b of keys) {
    const base = BASE[b] || [0, 0, 0];
    const a = POSES[blendFrom][b] || base, c = POSES[poseName][b] || base;
    pose[b] = [lerp(a[0], c[0], blendK), lerp(a[1], c[1], blendK), lerp(a[2], c[2], blendK)];
  }
  // breathing: chest/spine/shoulders subtle, deeper sigh on beats 3 & 6 second half
  const sigh = ((beat.n === 3 && local > dur * 0.52) || (beat.n === 6 && local > dur * 0.7))
    ? Math.sin(clamp01((local - dur * 0.52) / 1.1) * Math.PI) : 0;
  const breath = Math.sin(t * 1.9) * 0.016 - sigh * 0.05;
  if (pose.chest) pose.chest[0] += breath;
  if (pose.spine) pose.spine[0] += breath * 0.6;
  if (pose.head) { pose.head[2] += Math.sin(t * 0.8) * 0.028; pose.head[1] += Math.sin(t * 0.55) * 0.04; }
  // beat gestures
  if (beat.n === 2) { // point at monitors alternately
    pose.rightUpperArm[1] = Math.sin(t * 2.6) * 0.38;
    pose.head[1] = -0.35 + Math.sin(t * 2.6) * 0.3;
    pose.leftLowerArm[0] += Math.max(0, Math.sin(t * 5.2)) * 0.35;
  }
  if (beat.n === 3 && poseName === 'typing') {
    pose.leftLowerArm[2] += Math.sin(t * 13) * 0.07;
    pose.rightLowerArm[2] -= Math.cos(t * 14.5) * 0.07;
    pose.head[1] = 0.18 + Math.sin(t * 1.7) * 0.16;
  }
  if (beat.n === 4) { // walking steps + explaining hand alternation
    const sw = Math.sin(t * 5.6) * 0.42;
    pose.leftUpperLeg = [sw, 0, 0.04]; pose.rightUpperLeg = [-sw, 0, -0.04];
    pose.leftLowerLeg = [Math.max(0, -Math.sin(t * 5.6)) * 0.5, 0, 0];
    pose.rightLowerLeg = [Math.max(0, Math.sin(t * 5.6)) * 0.5, 0, 0];
    if (poseName === 'walkAwe') {
      pose.leftLowerArm[0] += Math.max(0, Math.sin(t * 3.4)) * 0.4;
      pose.rightLowerArm[0] += Math.max(0, Math.cos(t * 3.4)) * 0.4;
    }
  }
  if (beat.n === 5) { pose.leftHand[2] = Math.sin(t * 7) * 0.18; pose.rightHand[2] = -Math.sin(t * 7) * 0.18; }
  if (beat.n === 7) {
    if (poseName === 'present') pose.rightLowerArm[2] += Math.sin(t * 3.2) * 0.16;
    else { pose.leftLowerArm[0] += Math.max(0, Math.sin(t * 3.8)) * 0.3;
           pose.rightLowerArm[0] += Math.max(0, Math.cos(t * 3.8)) * 0.3; }
  }
  if (beat.n === 8) {
    const lift = smooth((local - 0.3) / 1.0);
    pose.leftUpperArm[0] = lerp(0.45, 0.95, lift); pose.rightUpperArm[0] = lerp(0.45, 0.95, lift);
    pose.leftHand[2] = Math.sin(t * 4.4) * 0.14; pose.rightHand[2] = -Math.sin(t * 4.4) * 0.14;
  }
  if (beat.n === 9) { pose.spine[2] += Math.sin(t * 1.5) * 0.045;
    pose.leftLowerArm[2] = -2.2 + Math.sin(t * 2.2) * 0.1; }
  if (beat.n === 10) { // wave: upper arm steady, elbow + wrist small (per Fahmi rule)
    pose.leftLowerArm[2] = -2.1 + Math.sin(t * 4.6) * 0.12;
    pose.leftHand[2] = Math.sin(t * 4.6 + 0.5) * 0.32;
    pose.spine[0] += 0.05 + Math.sin(t * 2.3) * 0.02; // lean toward camera
  }
  if (blendPose && t - blendT0 < 0.4) {
    const bk = smooth((t - blendT0) / 0.4);
    for (const b of Object.keys(pose)) if (blendPose[b])
      pose[b] = pose[b].map((v, i) => lerp(blendPose[b][i], v, bk));
  }
  lastPose = JSON.parse(JSON.stringify(pose));
  for (const [b, r] of Object.entries(pose)) if (bones[b]) bones[b].rotation.set(r[0], r[1], r[2]);

  // Luna placement (walk drift on beat 4, step back on beat 1 wake, bounce on 6/10)
  let lx = st.luna[0], lz = st.luna[1], ly = st.y;
  if (beat.n === 1) lz += smooth((local - 0.85) / 0.6) * 0.14;
  if (beat.n === 4) { lx += lp * 0.55; lz += lp * 0.35; ly += Math.abs(Math.sin(t * 5.6)) * 0.03; }
  if (beat.n === 6 && poseName === 'relief') ly += Math.abs(Math.sin((local - dur * 0.52) * 6)) * 0.035 * blendK;
  if (beat.n === 10) ly += Math.abs(Math.sin(t * 3.4)) * 0.02;
  ly += Math.sin(t * 1.9) * 0.006; // idle breath bob
  vrm.scene.position.set(ox + lx, ly, lz);
  vrm.scene.rotation.y = st.rotY + Math.sin(t * 0.7) * 0.02;
  if (anim.chair) {
    anim.chair.visible = setName === 'room';
    anim.chair.rotation.y = (beat.n === 1 || beat.n === 3) ? st.rotY : 0;
    anim.chair.position.set(beat.n === 1 || beat.n === 3 ? st.luna[0] : 0.5, 0,
      beat.n === 1 || beat.n === 3 ? st.luna[1] : -0.55);
  }
  // props in hands (approx anchor in front of chest, facing direction)
  const face = new THREE.Vector3(-Math.sin(st.rotY), 0, -Math.cos(st.rotY));
  phone.visible = false; // phone shown as clean UI inset in overlay (beat 6)
  if (phone.visible) {
    // held with both hands in front of chest, tilted up toward her face
    phone.position.set(ox + lx + face.x * 0.3, 1.02 + ly, lz + face.z * 0.3);
    phone.scale.setScalar(0.72);
    phone.rotation.set(-0.38, 0.1, 0.03);
  }
  mug.visible = false; // coffee sits on the desk with steam (beat 9), never floats

  // expressions + blink + lip-sync flap tied to active word
  const activeWord = updateSubtitle(t, beat);
  const em = vrm.expressionManager;
  if (em) {
    for (const name of window.__exprs) em.setValue(name, 0);
    const [expr, val] = EXPR[beat.n];
    if (window.__exprs.includes(expr)) em.setValue(expr, val);
    if (beat.n === 1 && poseName === 'sleep' && window.__exprs.includes('relaxed'))
      em.setValue('relaxed', 0.25);
    const blinkPhase = t % 3.3;
    let blink = blinkPhase < 0.12 ? Math.sin(blinkPhase / 0.12 * Math.PI) : 0;
    if (beat.n === 1 && poseName === 'sleep') blink = 1;
    if (beat.n === 9) blink = Math.max(blink, 0.1); // slight morning sleepiness, eyes stay open
    if (window.__exprs.includes('blink')) em.setValue('blink', blink);
    if (beat.n === 10 && local > dur - 1.15) { // wink at the end
      const wk = Math.sin(clamp01((local - (dur - 1.15)) / 0.55) * Math.PI);
      if (window.__exprs.includes('blinkLeft')) em.setValue('blinkLeft', wk);
      else if (window.__exprs.includes('blink')) em.setValue('blink', Math.max(blink, wk * 0.75));
    }
    const vowels = ['aa', 'ih', 'ou', 'ee', 'oh', 'a', 'i', 'u', 'e', 'o']
      .filter(v => window.__exprs.includes(v));
    if (vowels.length && activeWord >= 0) {
      const [wa, wb] = wordTimes[activeWord];
      const wp = clamp01((t - wa) / Math.max(0.05, wb - wa));
      const amp = Math.sin(wp * Math.PI) * (0.55 + 0.3 * Math.sin(t * 17));
      const vi = activeWord % Math.min(5, vowels.length);
      em.setValue(vowels[vi], Math.max(0, Math.min(0.85, amp)));
      if (vowels.length > 1)
        em.setValue(vowels[(vi + 2) % Math.min(5, vowels.length)], Math.max(0, amp * 0.4));
    }
  }

  // camera move inside beat
  const seg = (pts) => {
    if (pts.length < 3) { const k = smooth(lp);
      return [lerp(pts[0][0], pts[1][0], k), lerp(pts[0][1], pts[1][1], k), lerp(pts[0][2], pts[1][2], k)]; }
    const split = 0.55;
    const [a, b, k] = lp < split ? [pts[0], pts[1], smooth(lp / split)]
      : [pts[1], pts[2], smooth((lp - split) / (1 - split))];
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  };
  const camP = seg(st.cam), lookP = seg(st.look);
  camera.fov = st.fov; camera.updateProjectionMatrix();
  camera.position.set(ox + camP[0] + Math.sin(t * 0.6) * 0.03, camP[1], camP[2]);
  camera.lookAt(ox + lookP[0], lookP[1], lookP[2]);
  vrm.update(dt);
  while (settle > 0) { vrm.update(1 / 60); settle--; } // settle hair/skirt/chest after cut
  // rim + face fill follow Luna; grade color by set
  rim.position.set(ox + lx - 2.2, 2.6, lz - 2.4);
  rim.target.position.set(ox + lx, 1.3, lz);
  rim.color.set(beat.set === 'balcony' || beat.set === 'roomAm' ? 0xffc98a : 0xa78bfa);
  faceFill.position.set(camera.position.x, camera.position.y + 0.4, camera.position.z);
  scene.fog = new THREE.Fog(beat.set === 'balcony' ? 0xffd9a0 : 0x0b1026,
    beat.set === 'balcony' ? 9 : 7, 18);
  renderer.render(scene, camera);
  drawOverlay(t, beat, activeWord);
  return 'ok';
};

// ---------- encode hooks (WebCodecs, used on laptop GPU Chrome) ----------
window.__encInit = async (fps) => {
  const { Muxer, ArrayBufferTarget } = await import('/node_modules/mp4-muxer/build/mp4-muxer.mjs');
  const c = comp;
  window.__muxer = new Muxer({ target: new ArrayBufferTarget(),
    video: { codec: 'avc', width: c.width, height: c.height }, fastStart: 'in-memory' });
  window.__enc = new VideoEncoder({
    output: (ch, m) => window.__muxer.addVideoChunk(ch, m),
    error: e => { window.__encErr = String(e); } });
  window.__enc.configure({ codec: 'avc1.640033', width: c.width, height: c.height,
    bitrate: 16000000, framerate: fps, latencyMode: 'quality' });
  return 'init';
};
window.__encChunk = async (f0, f1, fps) => {
  const c = comp;
  for (let f = f0; f < f1; f++) {
    window.__frame(f / fps);
    const vf = new VideoFrame(c, { timestamp: Math.round(f * 1e6 / fps),
      duration: Math.round(1e6 / fps) });
    window.__enc.encode(vf, { keyFrame: f % 90 === 0 }); vf.close();
    if (window.__enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 12));
  }
  return window.__enc.encodeQueueSize;
};
window.__encFinish = async () => {
  await window.__enc.flush(); window.__muxer.finalize();
  const bytes = new Uint8Array(window.__muxer.target.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 32768)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  return btoa(bin);
};
