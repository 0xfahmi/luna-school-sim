import './style.css';
import * as THREE from 'three';
import { VrmCharacter } from './vrm/VrmCharacter.js';
import { ProceduralStudent } from './vrm/ProceduralStudent.js';
import { SchoolWorld } from './scene/SchoolWorld.js';
import { QUIZ_BANK, getQuestText, getNpcDialogue } from './game/StoryData.js';

const SAVE_KEY = 'luna_school_save_v1';

const defaultState = () => ({
  day: 1,
  minutes: 7 * 60 + 30, // 07:30
  energy: 100,
  academic: 40,
  social: 40,
  flags: {},
});

let state = loadState();
function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch {}
  return defaultState();
}
function saveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

// UI Elements
const $ = (id) => document.getElementById(id);
const loadingScreen = $('loading-screen');
const loadingBar = $('loading-bar');
const loadingText = $('loading-text');
const hud = $('hud');
const controlsHint = $('controls-hint');
const interactPrompt = $('interact-prompt');
const interactLabel = $('interact-label');
const dialogueBox = $('dialogue-box');
const dialogueSpeaker = $('dialogue-speaker');
const dialogueRole = $('dialogue-role');
const dialogueText = $('dialogue-text');
const dialogueChoices = $('dialogue-choices');
const dialogueNext = $('dialogue-next');
const quizModal = $('quiz-modal');
const menuModal = $('menu-modal');
const summaryModal = $('summary-modal');
const bioModal = $('bio-modal');
const creatorPill = $('creator-pill');
const touchControls = $('touch-controls');
const touchInteract = $('touch-interact');

// Three.js Setup
const canvas = $('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x93c5fd);
scene.fog = new THREE.Fog(0x93c5fd, 25, 68);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.15);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
sunLight.position.set(14, 22, 16);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 65;
const d = 22;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

const world = new SchoolWorld(scene);

// Characters
const luna = new VrmCharacter(scene, '/models/Luna-rok-acuan.vrm', {
  position: new THREE.Vector3(0, 0, 15.5),
  rotationY: Math.PI,
});

const busari = new VrmCharacter(scene, '/models/Bu_Sari.vrm', {
  position: new THREE.Vector3(-7, 0, -11.4),
  rotationY: 0,
});

const nadia = new VrmCharacter(scene, '/models/Nadia.vrm', {
  position: new THREE.Vector3(6.2, 0, -9.8),
  rotationY: -0.5,
});

const raka = new ProceduralStudent(scene, {
  position: new THREE.Vector3(-4.2, 0, -1.8),
  rotationY: 0.3,
});

const npcs = [
  { id: 'busari', name: 'Bu Sari', char: busari, radius: 2.5 },
  { id: 'raka', name: 'Raka', char: raka, radius: 2.3 },
  { id: 'nadia', name: 'Nadia', char: nadia, radius: 2.4 },
];

// Camera & Input State
let camYaw = Math.PI;
let camPitch = 0.28;
let camDist = 4.2;
let isDragging = false;
let prevMouse = { x: 0, y: 0 };
const keys = {};
let joyVec = { x: 0, y: 0 };
let activeTarget = null;
let activeDialogue = null;
let activeNpc = null;
let typeTimer = null;

// Load VRM Models
async function initModels() {
  const progress = { luna: 0, busari: 0, nadia: 0 };
  const updateBar = () => {
    const avg = ((progress.luna + progress.busari + progress.nadia) / 3) * 100;
    loadingBar.style.width = `${Math.round(avg)}%`;
    loadingText.textContent = `Memuat karakter VRM... ${Math.round(avg)}%`;
  };

  await Promise.all([
    luna.load((p) => { progress.luna = p; updateBar(); }),
    busari.load((p) => { progress.busari = p; updateBar(); }),
    nadia.load((p) => { progress.nadia = p; updateBar(); }),
  ]);

  loadingScreen.classList.remove('active');
  hud.classList.remove('hidden');
  controlsHint.classList.remove('hidden');
  creatorPill.classList.remove('hidden');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    touchControls.classList.remove('hidden');
  }
  refreshHud();
}

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2600);
}

function refreshHud() {
  $('hud-day').textContent = `Hari ${state.day}`;
  const hh = String(Math.floor(state.minutes / 60)).padStart(2, '0');
  const mm = String(Math.floor(state.minutes % 60)).padStart(2, '0');
  $('hud-clock').textContent = `${hh}:${mm}`;
  $('hud-period').textContent = state.minutes < 11 * 60 ? 'Pagi' : state.minutes < 13 * 60 + 30 ? 'Siang' : 'Sore';

  state.energy = THREE.MathUtils.clamp(state.energy, 0, 100);
  state.academic = THREE.MathUtils.clamp(state.academic, 0, 100);
  state.social = THREE.MathUtils.clamp(state.social, 0, 100);

  $('bar-energy').style.width = `${state.energy}%`;
  $('val-energy').textContent = state.energy;
  $('bar-academic').style.width = `${state.academic}%`;
  $('val-academic').textContent = state.academic;
  $('bar-social').style.width = `${state.social}%`;
  $('val-social').textContent = state.social;
  $('hud-quest').textContent = getQuestText(state);

  // Shift sky color by time of day
  const t = THREE.MathUtils.clamp((state.minutes - 450) / 480, 0, 1);
  const skyColor = new THREE.Color(0x93c5fd).lerp(new THREE.Color(0xfdba74), t * 0.75);
  scene.background.copy(skyColor);
  scene.fog.color.copy(skyColor);
  saveState();
}

function advanceTime(mins) {
  state.minutes = Math.min(16 * 60, state.minutes + mins);
  refreshHud();
}

// Dialogue System
function startDialogue(lines, npcRef = null) {
  activeDialogue = { lines, idx: 0 };
  activeNpc = npcRef;
  dialogueBox.classList.remove('hidden');
  interactPrompt.classList.add('hidden');
  if (npcRef) {
    npcRef.char.lookAtPoint(luna.root.position);
    luna.lookAtPoint(npcRef.char.root.position);
  }
  renderDialogueLine();
}

function renderDialogueLine() {
  const line = activeDialogue.lines[activeDialogue.idx];
  if (!line) {
    closeDialogue();
    return;
  }

  dialogueSpeaker.textContent = line.speaker;
  dialogueRole.textContent = line.role || '';
  dialogueChoices.innerHTML = '';
  dialogueNext.classList.add('hidden');

  const isLunaSpeaking = line.speaker === 'Luna';
  luna.setExpression(isLunaSpeaking ? (line.emo || 'neutral') : 'neutral');
  luna.setTalking(isLunaSpeaking);
  if (activeNpc) {
    activeNpc.char.setExpression(!isLunaSpeaking ? (line.emo || 'neutral') : 'neutral');
    activeNpc.char.setTalking(!isLunaSpeaking);
  }

  clearInterval(typeTimer);
  dialogueText.textContent = '';
  let i = 0;
  typeTimer = setInterval(() => {
    dialogueText.textContent += line.text[i] || '';
    i++;
    if (i >= line.text.length) {
      clearInterval(typeTimer);
      luna.setTalking(false);
      if (activeNpc) activeNpc.char.setTalking(false);

      if (line.choices && line.choices.length) {
        line.choices.forEach((ch) => {
          const btn = document.createElement('button');
          btn.className = 'choice-btn';
          btn.textContent = ch.label;
          btn.onclick = () => {
            if (ch.effect) {
              if (ch.effect.social) state.social += ch.effect.social;
              if (ch.effect.academic) state.academic += ch.effect.academic;
              if (ch.effect.energy) state.energy += ch.effect.energy;
              if (ch.effect.flag) state.flags[ch.effect.flag] = true;
              advanceTime(25);
            }
            if (ch.reply) {
              activeDialogue.lines.splice(activeDialogue.idx + 1, 0, ch.reply);
            }
            activeDialogue.idx++;
            renderDialogueLine();
          };
          dialogueChoices.appendChild(btn);
        });
      } else {
        dialogueNext.classList.remove('hidden');
      }
    }
  }, 18);
}

dialogueNext.onclick = () => {
  if (!activeDialogue) return;
  activeDialogue.idx++;
  renderDialogueLine();
};

function closeDialogue() {
  clearInterval(typeTimer);
  dialogueBox.classList.add('hidden');
  activeDialogue = null;
  luna.setTalking(false);
  luna.setExpression('neutral');
  if (activeNpc) {
    activeNpc.char.setTalking(false);
    activeNpc.char.setExpression('neutral');
    activeNpc = null;
  }
  refreshHud();
}

// Quiz & World Interactions
function openQuiz() {
  const flagKey = `d${state.day}_quiz`;
  if (state.flags[flagKey]) {
    showToast('Kamu sudah mengikuti pelajaran hari ini!');
    return;
  }
  const q = QUIZ_BANK[state.day];
  luna.isSitting = true;
  luna.root.position.set(-7, 0, -6.05);
  luna.targetYaw = Math.PI;

  $('quiz-subject').textContent = q.subject;
  $('quiz-question').textContent = q.question;
  const opts = $('quiz-options');
  opts.innerHTML = '';

  q.options.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.textContent = opt.text;
    btn.onclick = () => {
      quizModal.classList.remove('active');
      luna.isSitting = false;
      state.flags[flagKey] = true;
      state.energy -= 20;
      if (opt.correct) {
        state.academic += 18;
        luna.setExpression('joy');
        showToast('Jawaban benar! +18 Akademik');
      } else {
        state.academic += 5;
        luna.setExpression('sorrow');
        showToast('Kurang tepat, tapi tetap dapat +5 Akademik');
      }
      setTimeout(() => luna.setExpression('neutral'), 2200);
      advanceTime(90);
    };
    opts.appendChild(btn);
  });

  quizModal.classList.add('active');
}

function handleInteract() {
  if (activeDialogue || quizModal.classList.contains('active') || menuModal.classList.contains('active') || bioModal.classList.contains('active')) return;
  if (!activeTarget) return;

  if (activeTarget.type === 'npc') {
    const lines = getNpcDialogue(activeTarget.npc.id, state);
    startDialogue(lines, activeTarget.npc);
    return;
  }

  const id = activeTarget.spot.id;
  if (id === 'desk') {
    openQuiz();
  } else if (id === 'board') {
    if (state.day === 2 && !state.flags.d2_board) {
      state.flags.d2_board = true;
      advanceTime(15);
      startDialogue([
        { speaker: 'Papan Pengumuman', role: 'Koridor Sekolah', emo: 'neutral', text: 'Catatan Baru: "Kotak perlengkapan biru dari kelas 10-A dipindahkan sementara ke Gudang OSIS oleh Klub Musik."' },
        { speaker: 'Luna', role: 'Siswi 10-A', emo: 'joy', text: 'Aha! Itu pasti kotak yang dicari! Aku harus beri tahu Nadia di kantin.' },
      ]);
    } else {
      startDialogue([
        { speaker: 'Papan Pengumuman', role: 'Koridor Sekolah', emo: 'neutral', text: 'Jadwal Festival Sekolah SMA Harapan: Panggung utama dibuka 3 hari lagi!' },
      ]);
    }
  } else if (id === 'canteen') {
    if (state.energy >= 95) {
      showToast('Energimu masih penuh!');
    } else {
      state.energy += 30;
      advanceTime(20);
      luna.setExpression('joy');
      setTimeout(() => luna.setExpression('neutral'), 1800);
      showToast('Makan roti & susu hangat! +30 Energi');
    }
  } else if (id === 'gate') {
    handleEndOfDay();
  }
}

function handleEndOfDay() {
  if (state.day === 1 && !state.flags.d1_nadia) {
    showToast('Selesaikan misi Hari 1 dulu sebelum pulang!');
    return;
  }
  if (state.day === 2 && !state.flags.d2_raka) {
    showToast('Selesaikan misi Hari 2 dulu sebelum pulang!');
    return;
  }
  if (state.day === 3 && !state.flags.d3_busari) {
    showToast('Temui Bu Sari di kelas dulu untuk laporan akhir!');
    return;
  }

  if (state.day < 3) {
    $('summary-badge').textContent = `HARI ${state.day} SELESAI`;
    $('summary-title').textContent = `Pulang Sekolah — Hari ${state.day}`;
    $('summary-desc').textContent = 'Luna pulang ke rumah untuk beristirahat. Bersiaplah menghadapi kelanjutan misteri Festival Sekolah besok!';
    $('btn-next-day').textContent = `Lanjut ke Hari ${state.day + 1}`;
    $('btn-next-day').onclick = () => {
      state.day += 1;
      state.minutes = 7 * 60 + 30;
      state.energy = 100;
      luna.root.position.set(0, 0, 15.5);
      summaryModal.classList.remove('active');
      refreshHud();
      showToast(`Selamat datang di Hari ${state.day}!`);
    };
  } else {
    const score = state.academic + state.social;
    let title = 'Good Ending: Festival Hangat';
    let desc = 'Festival Sekolah berjalan lancar dan penuh tawa. Luna, Raka, dan Nadia merayakan keberhasilan mereka di halaman sekolah!';
    if (score >= 150) {
      title = 'Best Ending: Festival Spektakuler!';
      desc = 'Berkat ketelitian dan kerja sama luar biasa, Festival Sekolah menjadi acara terbaik tahun ini. Bu Sari, Raka, dan Nadia memberi tepuk tangan meriah untuk Luna!';
    } else if (state.academic >= 80 && state.social >= 70) {
      title = 'Secret Ending: Detektif Sekolah!';
      desc = 'Luna tidak hanya menyukseskan Festival, tetapi juga memecahkan misteri berkas hilang dengan cepat dan rapi!';
    }
    $('summary-badge').textContent = 'TAMAT — FESTIVAL SEKOLAH';
    $('summary-title').textContent = title;
    $('summary-desc').textContent = desc;
    $('btn-next-day').textContent = 'Main Lagi dari Hari 1';
    $('btn-next-day').onclick = () => {
      state = defaultState();
      luna.root.position.set(0, 0, 15.5);
      summaryModal.classList.remove('active');
      refreshHud();
    };
  }

  $('summary-stats').innerHTML = `
    <div class="summary-stat"><span>Energi</span><strong>${state.energy}</strong></div>
    <div class="summary-stat"><span>Akademik</span><strong>${state.academic}</strong></div>
    <div class="summary-stat"><span>Sosial</span><strong>${state.social}</strong></div>
  `;
  summaryModal.classList.add('active');
}

// Menu & Custom VRM Uploader
$('btn-bio').onclick = () => bioModal.classList.add('active');
creatorPill.onclick = () => bioModal.classList.add('active');
$('btn-close-bio').onclick = () => bioModal.classList.remove('active');
$('btn-menu').onclick = () => menuModal.classList.add('active');
$('btn-close-menu').onclick = () => menuModal.classList.remove('active');
$('btn-reset-save').onclick = () => {
  localStorage.removeItem(SAVE_KEY);
  state = defaultState();
  luna.root.position.set(0, 0, 15.5);
  menuModal.classList.remove('active');
  refreshHud();
  showToast('Progres cerita direset ke Hari 1.');
};

document.querySelectorAll('input[data-slot]').forEach((input) => {
  input.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const slot = input.dataset.slot;
    showToast(`Memuat ${file.name}...`);
    try {
      if (slot === 'luna') await luna.replaceFromFile(file);
      else if (slot === 'busari') await busari.replaceFromFile(file);
      else if (slot === 'nadia') await nadia.replaceFromFile(file);
      else if (slot === 'raka') {
        const customRaka = new VrmCharacter(scene, URL.createObjectURL(file));
        await customRaka.load();
        raka.attachVrm(customRaka);
      }
      showToast(`Berhasil mengganti karakter ${slot}!`);
    } catch (err) {
      showToast(`Gagal memuat VRM: ${err.message}`);
    }
  };
});

// Input Listeners
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyE') handleInteract();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

canvas.addEventListener('mousedown', (e) => {
  isDragging = true;
  prevMouse = { x: e.clientX, y: e.clientY };
});
window.addEventListener('mouseup', () => { isDragging = false; });
window.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  camYaw -= (e.clientX - prevMouse.x) * 0.006;
  camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - prevMouse.y) * 0.005, 0.08, 0.95);
  prevMouse = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('wheel', (e) => {
  camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.003, 2.2, 8.5);
}, { passive: true });

interactPrompt.onclick = handleInteract;
touchInteract.onclick = handleInteract;

// Touch Joystick
const joyZone = $('joystick-zone');
const joyKnob = $('joystick-knob');
joyZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  const rect = joyZone.getBoundingClientRect();
  const touch = e.touches[0];
  let dx = touch.clientX - (rect.left + rect.width / 2);
  let dy = touch.clientY - (rect.top + rect.height / 2);
  const maxR = 36;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec = { x: dx / maxR, y: dy / maxR };
}, { passive: false });
joyZone.addEventListener('touchend', () => {
  joyKnob.style.transform = 'translate(0, 0)';
  joyVec = { x: 0, y: 0 };
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main Loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const uiBlocked = activeDialogue || quizModal.classList.contains('active') || menuModal.classList.contains('active') || summaryModal.classList.contains('active') || bioModal.classList.contains('active');

  if (!uiBlocked && luna.vrm) {
    let moveX = joyVec.x;
    let moveZ = joyVec.y;
    if (keys['KeyW'] || keys['ArrowUp']) moveZ -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) moveZ += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) moveX -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) moveX += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 0.05) {
      moveX /= len;
      moveZ /= len;
      const forward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
      const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
      const dir = forward.multiplyScalar(-moveZ).add(right.multiplyScalar(moveX)).normalize();

      const running = keys['ShiftLeft'] || keys['ShiftRight'];
      const speed = running ? 5.6 : 3.2;
      luna.root.position.addScaledVector(dir, speed * dt);
      world.resolveCollision(luna.root.position);
      luna.targetYaw = Math.atan2(dir.x, dir.z);
      luna.isMoving = true;
      luna.isRunning = running;
    } else {
      luna.isMoving = false;
      luna.isRunning = false;
    }

    // Check closest interactable
    activeTarget = null;
    let bestDist = Infinity;
    for (const npc of npcs) {
      const dist = luna.root.position.distanceTo(npc.char.root.position);
      if (dist < npc.radius && dist < bestDist) {
        bestDist = dist;
        activeTarget = { type: 'npc', npc, label: `Bicara dengan ${npc.name}` };
      }
    }
    for (const spot of world.interactables) {
      const dist = luna.root.position.distanceTo(spot.position);
      if (dist < spot.radius && dist < bestDist) {
        bestDist = dist;
        activeTarget = { type: 'spot', spot, label: spot.label };
      }
    }

    if (activeTarget) {
      interactLabel.textContent = activeTarget.label;
      interactPrompt.classList.remove('hidden');
      touchInteract.textContent = activeTarget.label.split(' ')[0];
      touchInteract.classList.remove('hidden');
    } else {
      interactPrompt.classList.add('hidden');
      touchInteract.classList.add('hidden');
    }
  } else {
    luna.isMoving = false;
  }

  // Update Characters & World
  luna.update(dt);
  busari.update(dt);
  nadia.update(dt);
  raka.update(dt);
  world.update(elapsed);

  // Camera follow (cinematic zoom during dialogue)
  if (activeDialogue && activeNpc) {
    const mid = luna.root.position.clone().lerp(activeNpc.char.root.position, 0.5);
    const offset = luna.root.position.clone().sub(activeNpc.char.root.position).normalize();
    const side = new THREE.Vector3(-offset.z, 0, offset.x).multiplyScalar(1.8);
    const camTarget = mid.clone().add(side).add(new THREE.Vector3(0, 1.45, 0));
    camera.position.lerp(camTarget, Math.min(1, dt * 6));
    camera.lookAt(mid.x, 1.25, mid.z);
  } else {
    const focus = luna.root.position.clone().add(new THREE.Vector3(0, 1.25, 0));
    const cx = focus.x + camDist * Math.sin(camYaw) * Math.cos(camPitch);
    const cy = focus.y + camDist * Math.sin(camPitch);
    const cz = focus.z + camDist * Math.cos(camYaw) * Math.cos(camPitch);
    camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 12));
    camera.lookAt(focus);
  }

  renderer.render(scene, camera);
}

initModels();
animate();
