import * as THREE from 'three';
import { SoundEngine } from './audio.js';
import { createGiantPrawn, createCookedDishStudio } from './models/seafoodModels.js';
import { TANK, createChinhaiTank, createDinerSquad } from './models/chefAndTank.js';
import { AISeafoodManager, TOTAL_AI_COUNT } from './game/aiSeafood.js';
import { ChefAIDirector, TOTAL_SURVIVAL_SEC } from './game/chefAI.js';
import { CutsceneDirector } from './game/cutscenes.js';
import { GameHUD } from './ui/hud.js';

const NEAR_MISS_QUOTES = [
  '差啲變白灼！好險！',
  '蝦尾彈射靚閃！',
  '食客空撈！',
  '爆膏神操作！',
  '極限擦網 -0.6s CD！',
];

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

// Renderer setup
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111a26);
scene.fog = new THREE.FogExp2(0x111a26, 0.015);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);

function applyBaseCameraLayout() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.85) {
    camera.fov = 64;
    camera.position.set(0, 12.6, 20.6);
  } else {
    camera.fov = 52;
    camera.position.set(0, 10.6, 17.6);
  }
  camera.updateProjectionMatrix();
  camera.lookAt(0, 2.7, -1.6);
}
applyBaseCameraLayout();

// Lighting rig
const hemiLight = new THREE.HemisphereLight(0x9be7ff, 0x164e63, 1.1);
scene.add(hemiLight);

const mainSpot = new THREE.SpotLight(0xfff4dc, 128, 44, Math.PI * 0.48, 0.42, 1.12);
mainSpot.position.set(0, 14.8, 5.8);
mainSpot.castShadow = true;
mainSpot.shadow.mapSize.set(1024, 1024);
mainSpot.shadow.bias = -0.0005;
mainSpot.target.position.set(0, 0, -2.2);
scene.add(mainSpot);
scene.add(mainSpot.target);

const warmBackLeft = new THREE.PointLight(0xff7852, 42, 24, 1.35);
warmBackLeft.position.set(-10, 7.6, -5.0);
scene.add(warmBackLeft);

const warmBackRight = new THREE.PointLight(0xffb466, 40, 24, 1.35);
warmBackRight.position.set(10, 7.6, -5.0);
scene.add(warmBackRight);

const crowdFill = new THREE.PointLight(0xffe8c2, 34, 20, 1.4);
crowdFill.position.set(0, 7.2, -4.6);
scene.add(crowdFill);

const tankGlow = new THREE.PointLight(0x38bdf8, 28, 18, 1.5);
tankGlow.position.set(0, 2.2, 2.8);
scene.add(tankGlow);

// World entities
const audio = new SoundEngine();
const unlockAudioOnce = () => audio.unlock();
window.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });
window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });

const tank = createChinhaiTank();
scene.add(tank.group);

const dinerSquad = createDinerSquad();
scene.add(dinerSquad.group);
dinerSquad.allTools.forEach((tool) => {
  scene.add(tool.group);
  scene.add(tool.shaftGroup);
});

const dishStudio = createCookedDishStudio();
scene.add(dishStudio.group);

const playerModel = createGiantPrawn({ isPlayer: true, isCooked: false });
playerModel.group.scale.setScalar(1.08);
scene.add(playerModel.group);

const aiManager = new AISeafoodManager(scene, tank.catchBasket);

// Dash water-burst rings pool
const dashRings = [];
function spawnDashBurst(x, y, z) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.45, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x38f9d7, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.position.set(x, y, z);
  scene.add(ring);
  dashRings.push({ mesh: ring, t: 0 });
}

// Game State
const player = {
  pos: new THREE.Vector3(0, 0.65, 1.5),
  vel: new THREE.Vector3(0, 0, 0),
  facing: 0,
  baseSpeed: 6.2,
  dashTimer: 0,
  dashCooldown: 0,
  dashCooldownMax: 1.8,
  invulnTimer: 0,
  dashDir: new THREE.Vector3(0, 0, -1),
};

let gameState = 'TITLE'; // TITLE | PLAYING | WIN_CUTSCENE | LOSE_CUTSCENE
let elapsed = 0;
let nearMisses = 0;
let lastRemaining = TOTAL_AI_COUNT;
let lastCatcherDiner = dinerSquad.diners[0];
let time = 0;
let forcedNextLoseDish = null;

// HUD
const hud = new GameHUD(uiRoot, {
  onStart: () => startGame(),
  onRestart: () => startGame(),
  onToggleMute: () => {
    audio.unlock();
    audio.setMuted(!audio.isMuted());
    hud.setMuteUI(audio.isMuted());
  },
  onSwitchDish: () => {
    const next = (dishStudio.getDishIndex() + 1) % 3;
    dishStudio.showDish(next);
    hud.showLoseResult(next, { elapsed, nearMisses, remaining: lastRemaining }, lastCatcherDiner);
  },
  onMobileDash: () => triggerDash(),
});

const cutscenes = new CutsceneDirector(scene, camera, playerModel, dinerSquad, dishStudio, audio, {
  onShowBanner: (txt) => hud.setBanner(txt),
  onHideBanner: () => hud.setBanner(''),
  onWhiteFlash: (op) => hud.setWhiteFlash(op),
  onSteamTransition: (op) => hud.setSteam(op),
  onWinResult: (stats) => hud.showWinResult(stats),
  onLoseResult: (dishIdx, stats, diner) => {
    lastCatcherDiner = diner || lastCatcherDiner;
    hud.showLoseResult(dishIdx, { ...stats, remaining: lastRemaining }, lastCatcherDiner);
  },
});

const chefAI = new ChefAIDirector(scene, dinerSquad, audio, aiManager, {
  onPhaseChange: (phase) => hud.setPhase(phase),
  onCrittersScooped: (caught, diner) => {
    audio.playCritterScooped();
    const names = caught.map((c) => `${c.emoji}${c.name}`).slice(0, 2).join('、');
    const suffix = caught.length > 2 ? ` 等 ${caught.length} 隻` : '';
    const who = diner ? `${diner.shortName} ` : '';
    hud.pushToast(`${who}撈走 ${names}${suffix}！`);
    lastRemaining = aiManager.getAliveCount();
    if (gameState === 'PLAYING' && lastRemaining === 0) {
      triggerWin();
    }
  },
  onNearMiss: () => {
    nearMisses++;
    player.dashCooldown = Math.max(0, player.dashCooldown - 0.6);
    audio.playNearMiss();
    hud.pushToast(NEAR_MISS_QUOTES[nearMisses % NEAR_MISS_QUOTES.length], 'near');
  },
  onPlayerCaught: (_type, diner) => {
    if (gameState !== 'PLAYING') return;
    triggerLose(diner);
  },
});

function resetEntities() {
  cutscenes.reset();
  chefAI.reset();
  aiManager.reset();
  dashRings.forEach((r) => scene.remove(r.mesh));
  dashRings.length = 0;

  player.pos.set(0, 0.65, 1.5);
  player.vel.set(0, 0, 0);
  player.facing = Math.PI;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.invulnTimer = 0;
  playerModel.group.position.copy(player.pos);
  playerModel.group.rotation.set(0, player.facing, 0);

  elapsed = 0;
  nearMisses = 0;
  lastRemaining = TOTAL_AI_COUNT;
  lastCatcherDiner = dinerSquad.diners[0];
  applyBaseCameraLayout();
}

function startGame() {
  audio.unlock();
  resetEntities();
  gameState = 'PLAYING';
  hud.showPlaying();
  hud.setPhase(1);
  hud.updateStats(TOTAL_AI_COUNT, TOTAL_SURVIVAL_SEC, 0, 1);
  chefAI.start();
  audio.startBgm();
}

function triggerWin(skipIntro = false) {
  gameState = 'WIN_CUTSCENE';
  chefAI.stop();
  dinerSquad.diners.forEach((d) => d.setToolVisible(false));
  hud.showCutsceneMode();
  cutscenes.startWin({ elapsed, nearMisses }, skipIntro);
}

function triggerLose(diner = dinerSquad.diners[0], forcedDishIdx = null, skipIntro = false) {
  const chosenDish = forcedDishIdx !== null ? forcedDishIdx : forcedNextLoseDish;
  forcedNextLoseDish = null;
  lastRemaining = aiManager.getAliveCount();
  lastCatcherDiner = diner || dinerSquad.diners[0];
  gameState = 'LOSE_CUTSCENE';
  chefAI.stop();
  hud.showCutsceneMode();
  cutscenes.startLose({ elapsed, nearMisses }, lastCatcherDiner, chosenDish, skipIntro);
}

function triggerDash() {
  if (gameState !== 'PLAYING') return;
  if (player.dashCooldown > 0 || player.dashTimer > 0) return;

  const dir = getInputVector();
  if (dir.lengthSq() > 0.01) {
    player.dashDir.set(dir.x, 0, dir.y).normalize();
  } else {
    player.dashDir.set(Math.sin(player.facing), 0, Math.cos(player.facing)).normalize();
  }
  player.dashTimer = 0.24;
  player.invulnTimer = 0.26;
  player.dashCooldown = player.dashCooldownMax;
  audio.playDash();
  spawnDashBurst(player.pos.x, 0.2, player.pos.z);
}

// ===== Inputs: Keyboard + Mouse steering + Mobile Virtual Joystick =====
const keys = new Set();
let pointerActive = false;
let lastMouseMoveTime = -10;
const pointerNDC = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
const swimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.65);
const pointerWorld = new THREE.Vector3();

let touchJoyId = null;
const joyOrigin = new THREE.Vector2();
const joyVec = new THREE.Vector2();

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
    e.preventDefault();
  }
  keys.add(code);
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
    pointerActive = false;
  }
  if (gameState === 'PLAYING' && (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight')) {
    triggerDash();
  } else if ((gameState === 'WIN_CUTSCENE' || gameState === 'LOSE_CUTSCENE') && (code === 'KeyR' || code === 'Space')) {
    startGame();
  } else if (gameState === 'TITLE' && code === 'Space') {
    startGame();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && gameState === 'PLAYING') {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    pointerActive = true;
    lastMouseMoveTime = time;
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && gameState === 'PLAYING') {
    audio.unlock();
    if (e.button === 2) {
      triggerDash();
    } else if (e.button === 0) {
      pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
      pointerActive = true;
      lastMouseMoveTime = time;
      triggerDash();
    }
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('touchstart', (e) => {
  audio.unlock();
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.clientX < window.innerWidth * 0.6 && touchJoyId === null && gameState === 'PLAYING') {
      touchJoyId = t.identifier;
      joyOrigin.set(t.clientX, t.clientY);
      joyVec.set(0, 0);
      hud.setJoystick(true, t.clientX, t.clientY, 0, 0);
    }
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  if (touchJoyId === null) return;
  for (let i = 0; i < e.changedTouches.length; i++) {
    const t = e.changedTouches[i];
    if (t.identifier === touchJoyId) {
      const dx = t.clientX - joyOrigin.x;
      const dy = t.clientY - joyOrigin.y;
      const maxR = 46;
      const len = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, len);
      const nx = len > 1 ? (dx / len) * clamped : 0;
      const ny = len > 1 ? (dy / len) * clamped : 0;
      joyVec.set(nx / maxR, ny / maxR);
      hud.setJoystick(true, joyOrigin.x, joyOrigin.y, nx, ny);
    }
  }
}, { passive: false });

const endTouch = (e) => {
  for (let i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === touchJoyId) {
      touchJoyId = null;
      joyVec.set(0, 0);
      hud.setJoystick(false);
    }
  }
};
canvas.addEventListener('touchend', endTouch);
canvas.addEventListener('touchcancel', endTouch);

function getInputVector() {
  const v = new THREE.Vector2(0, 0);
  if (keys.has('KeyW') || keys.has('ArrowUp')) v.y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) v.y += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) v.x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) v.x += 1;

  if (v.lengthSq() > 0) {
    return v.normalize();
  }
  if (touchJoyId !== null && joyVec.lengthSq() > 0.04) {
    return joyVec.clone();
  }
  if (pointerActive && time - lastMouseMoveTime < 3.0) {
    raycaster.setFromCamera(pointerNDC, camera);
    if (raycaster.ray.intersectPlane(swimPlane, pointerWorld)) {
      const dx = pointerWorld.x - player.pos.x;
      const dz = pointerWorld.z - player.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.35) {
        return new THREE.Vector2(dx / d, dz / d);
      }
    }
  }
  return v;
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (gameState !== 'WIN_CUTSCENE' && gameState !== 'LOSE_CUTSCENE') {
    applyBaseCameraLayout();
  } else {
    camera.updateProjectionMatrix();
  }
});

// Boot scene & check QA demo / promo recording URL parameters
resetEntities();
const params = new URLSearchParams(window.location.search);
const demoMode = params.get('demo');
if (params.get('recAudio') === '1') {
  audio.enableRecorder();
  window.__promoApi = {
    getSnapshot: () => ({
      gameState,
      elapsed,
      remaining: aiManager.getAliveCount(),
      nearMisses,
      dishIndex: dishStudio.getDishIndex(),
      player: { x: player.pos.x, z: player.pos.z, dashCooldown: player.dashCooldown },
      warnings: chefAI.getActiveWarnings().map((w) => ({
        type: w.type,
        x: w.x ?? 0,
        z: w.z ?? w.laneZ ?? 0,
        radius: w.radius ?? w.halfDepth ?? 1.5,
        timeLeft: Math.max(0, w.telegraph - w.elapsed),
      })),
    }),
    forceNextLoseDish: (idx) => {
      forcedNextLoseDish = Number(idx);
    },
    stopAudioBase64: () => audio.stopAndExportBase64(),
  };
}
if (demoMode === 'win') {
  elapsed = TOTAL_SURVIVAL_SEC;
  nearMisses = 7;
  aiManager.entities.forEach((e) => {
    e.state = 'BASKET';
    e.model.group.visible = false;
  });
  triggerWin(true);
} else if (demoMode === 'lose') {
  elapsed = 23.8;
  nearMisses = 3;
  lastRemaining = 11;
  const dishParam = Number(params.get('dish') ?? 0);
  const dishIdx = Number.isFinite(dishParam) ? Math.max(0, Math.min(2, dishParam)) : 0;
  triggerLose(dinerSquad.diners[0], dishIdx, true);
}

// Main Animation Loop
let lastNow = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  time += dt;

  tank.update(dt, time);

  // Dash burst rings update
  for (let i = dashRings.length - 1; i >= 0; i--) {
    const r = dashRings[i];
    r.t += dt;
    const p = r.t / 0.35;
    r.mesh.scale.setScalar(1 + p * 2.2);
    r.mesh.material.opacity = Math.max(0, (1 - p) * 0.9);
    if (p >= 1) {
      scene.remove(r.mesh);
      dashRings.splice(i, 1);
    }
  }

  if (gameState === 'TITLE') {
    aiManager.update(dt, time, [], new Set());
    const px = Math.sin(time * 0.65) * 3.1;
    const pz = 1.15 + Math.cos(time * 0.85) * 1.2;
    const vx = Math.cos(time * 0.65) * 3.1 * 0.65;
    const vz = -Math.sin(time * 0.85) * 1.2 * 0.85;
    playerModel.group.position.set(px, 0.72 + Math.sin(time * 2.6) * 0.14, pz);
    playerModel.group.rotation.y = Math.atan2(vx, vz);
    playerModel.anim.update(dt, time, { speed: Math.hypot(vx, vz) });

    // All 8 active 3-side raiders + 3 crowd drooling eagerly & chatting comic bubbles!
    dinerSquad.diners.forEach((d, i) => {
      d.setToolVisible(true);
      d.setMood(2, Math.sin(time * 2.4 + i * 1.1) > 0.86 ? 0.85 : 0);
      d.setPose({
        x: d.baseX,
        z: d.baseZ,
        leanForward: 0.10 + Math.sin(time * 2.6 + i * 1.2) * 0.04,
        twistY: Math.sin(time * 0.9 + i) * 0.06,
        bobY: Math.sin(time * 3.1 + i * 1.5) * 0.07,
      });
      const bob = Math.sin(time * 2.8 + i * 1.5) * 0.16;
      let restPos;
      if (d.side === 'left') restPos = new THREE.Vector3(d.baseX + 3.6, (d.toolType === 'tongs' ? 3.1 : 3.9) + bob, d.baseZ);
      else if (d.side === 'right') restPos = new THREE.Vector3(d.baseX - 3.6, (d.toolType === 'tongs' ? 3.1 : 3.9) + bob, d.baseZ);
      else restPos = new THREE.Vector3(d.baseX, (d.toolType === 'tongs' ? 3.1 : 3.9) + bob, d.baseZ + 3.7);
      d.syncTool(restPos, 0.45 + Math.abs(Math.sin(time * 3.8 + i)) * 0.35);
      d.updateDrool(time + i * 0.7, false);
    });
    dinerSquad.updateCrowd(dt, time, 2, false);
    dinerSquad.updateIdleChatter(dt, true);
    dinerSquad.updateAllBubbles(dt);

    camera.position.x = Math.sin(time * 0.32) * 0.45;
    camera.lookAt(0, 2.7, -1.6);
  } else if (gameState === 'PLAYING') {
    elapsed += dt;

    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.vel.copy(player.dashDir).multiplyScalar(player.baseSpeed * 2.8);
      if (Math.random() < 0.45) {
        spawnDashBurst(player.pos.x, 0.18, player.pos.z);
      }
    } else {
      const inp = getInputVector();
      const targetVx = inp.x * player.baseSpeed;
      const targetVz = inp.y * player.baseSpeed;
      const accel = inp.lengthSq() > 0.01 ? 14 : 9.5;
      player.vel.x = THREE.MathUtils.lerp(player.vel.x, targetVx, Math.min(1, accel * dt));
      player.vel.z = THREE.MathUtils.lerp(player.vel.z, targetVz, Math.min(1, accel * dt));
    }

    player.pos.x += player.vel.x * dt;
    player.pos.z += player.vel.z * dt;
    player.pos.x = Math.max(-TANK.PLAY_X + 0.45, Math.min(TANK.PLAY_X - 0.45, player.pos.x));
    player.pos.z = Math.max(-TANK.PLAY_Z + 0.45, Math.min(TANK.PLAY_Z - 0.45, player.pos.z));

    const speed = Math.hypot(player.vel.x, player.vel.z);
    if (speed > 0.25) {
      const targetAngle = Math.atan2(player.vel.x, player.vel.z);
      let diff = targetAngle - player.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      player.facing += diff * Math.min(1, dt * 13);
    }

    const activeWarnings = chefAI.getActiveWarnings();
    let inDanger = false;
    for (let i = 0; i < activeWarnings.length; i++) {
      const w = activeWarnings[i];
      if (w.type === 'sweep') {
        if (Math.abs(player.pos.z - w.laneZ) < w.halfDepth) inDanger = true;
      } else if (Math.hypot(player.pos.x - w.x, player.pos.z - w.z) < w.radius + 0.4) {
        inDanger = true;
      }
    }

    playerModel.group.position.set(
      player.pos.x,
      0.65 + (player.dashTimer > 0 ? 0.35 : Math.sin(time * 3.8) * 0.1),
      player.pos.z
    );
    playerModel.group.rotation.y = player.facing;
    playerModel.anim.update(dt, time, {
      speed,
      isDashing: player.dashTimer > 0,
      isPanicked: inDanger,
    });

    aiManager.update(dt, time, activeWarnings, chefAI.getTargetedIds());
    chefAI.update(dt, time, player, elapsed);
    dinerSquad.diners.forEach((d, i) => d.updateDrool(time + i * 0.65, false));
    dinerSquad.updateCrowd(dt, time, chefAI.phase, false);
    dinerSquad.updateIdleChatter(dt, false);
    dinerSquad.updateAllBubbles(dt);

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const baseZ = aspect < 0.85 ? 20.6 : 17.6;
    const baseY = aspect < 0.85 ? 12.6 : 10.6;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, player.pos.x * 0.1, dt * 4);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, baseY, dt * 4);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseZ + player.pos.z * 0.08, dt * 4);
    camera.lookAt(player.pos.x * 0.08, 2.7, -1.6);

    const remaining = aiManager.getAliveCount();
    const dashReadyRatio = 1 - player.dashCooldown / player.dashCooldownMax;
    const timeLeft = Math.max(0, TOTAL_SURVIVAL_SEC - elapsed);
    hud.updateStats(remaining, timeLeft, nearMisses, dashReadyRatio);

    if (gameState === 'PLAYING' && (remaining === 0 || elapsed >= TOTAL_SURVIVAL_SEC)) {
      aiManager.getAlive().forEach((e) => {
        e.state = 'BASKET';
        e.model.group.visible = false;
      });
      triggerWin();
    }
  } else if (gameState === 'WIN_CUTSCENE' || gameState === 'LOSE_CUTSCENE') {
    aiManager.update(dt, time, [], new Set());
    const isWin = gameState === 'WIN_CUTSCENE';
    dinerSquad.diners.forEach((d, i) => d.updateDrool(time + i * 0.6, isWin));
    dinerSquad.updateCrowd(dt, time, 4, isWin);
    dinerSquad.updateAllBubbles(dt);
    cutscenes.update(dt, time);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
