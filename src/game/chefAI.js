import * as THREE from 'three';
import { TANK } from '../models/chefAndTank.js';

function makeSweepArrowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.92)';
  ctx.lineWidth = 14;
  for (let x = 20; x < 260; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x - 20, 18);
    ctx.lineTo(x + 18, 64);
    ctx.lineTo(x - 20, 110);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const TOTAL_SURVIVAL_SEC = 45.0;

export const PHASE_META = {
  1: { name: '階段一 · 熱身單網撈', color: '#38bdf8' },
  2: { name: '階段二 · 鐵夾連擊', color: '#facc15' },
  3: { name: '階段三 · 雙手＋橫掃大網', color: '#fb923c' },
  4: { name: '階段四 · 最後 10 秒殺紅眼！', color: '#ef4444' },
};

export class ChefAIDirector {
  constructor(scene, chef, net, tongs, audio, aiManager, callbacks = {}) {
    this.scene = scene;
    this.chef = chef;
    this.net = net;
    this.tongs = tongs;
    this.audio = audio;
    this.aiManager = aiManager;
    this.cb = callbacks; // { onPlayerCaught, onNearMiss, onCrittersScooped, onPhaseChange }

    this.arrowTex = makeSweepArrowTexture();
    this.attacks = [];
    this.splashRings = [];
    this.phase = 1;
    this.waveTimer = 1.0;
    this.active = false;
    this.flashTimer = 0;

    // Reusable secondary tool clone for dual-net / multi-tong strikes
    this.warningGroup = new THREE.Group();
    this.scene.add(this.warningGroup);
  }

  getPhaseFromElapsed(elapsed) {
    if (elapsed < 11) return 1;
    if (elapsed < 23) return 2;
    if (elapsed < 35) return 3;
    return 4;
  }

  getTargetRemaining(elapsed) {
    if (elapsed >= TOTAL_SURVIVAL_SEC - 0.7) return 0;
    const total = this.aiManager.entities.length || 19;
    return Math.ceil(total * Math.max(0, 1 - elapsed / TOTAL_SURVIVAL_SEC));
  }

  getMaxCatchAllowed(elapsed, defaultMax) {
    const alive = this.aiManager.getAliveCount();
    const target = this.getTargetRemaining(elapsed);
    const budget = Math.max(0, alive - target);
    if (budget <= 0) return 0;
    return Math.min(budget, elapsed >= 43.0 ? alive : Math.min(2, defaultMax));
  }

  reset() {
    this.clearVisuals();
    this.phase = 1;
    this.waveTimer = 1.0;
    this.flashTimer = 0;
    this.active = false;
    this.net.group.visible = false;
    this.tongs.group.visible = false;
    this.chef.reset();
    this.chef.setMood(1, 0);
  }

  start() {
    this.reset();
    this.active = true;
    this.waveTimer = 0.65;
    this.audio.setPhase(1);
    if (this.cb.onPhaseChange) this.cb.onPhaseChange(1);
  }

  stop() {
    this.active = false;
    this.clearVisuals();
  }

  clearVisuals() {
    this.attacks.forEach((a) => {
      if (a.visual && a.visual.parent) a.visual.parent.remove(a.visual);
      if (a.toolVisual && a.toolVisual !== this.net.group && a.toolVisual !== this.tongs.group && a.toolVisual.parent) {
        a.toolVisual.parent.remove(a.toolVisual);
      }
    });
    this.attacks = [];
    this.splashRings.forEach((r) => {
      if (r.mesh.parent) r.mesh.parent.remove(r.mesh);
    });
    this.splashRings = [];
  }

  _buildCircleTelegraph(x, z, radius, isTong = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const col = isTong ? 0xff9f1c : 0xff2a4b;

    // Floor outer ring + inner shrinking fill
    const floorOuter = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.14, radius, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
    );
    floorOuter.position.y = 0.06;
    g.add(floorOuter);

    const floorFill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false })
    );
    floorFill.position.y = 0.05;
    g.add(floorFill);

    const floorShrink = new THREE.Mesh(
      new THREE.RingGeometry(0.08, radius, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false })
    );
    floorShrink.position.y = 0.07;
    g.add(floorShrink);

    // Water-surface matching ring (zero 3D depth misread!)
    const waterOuter = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.12, radius, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    waterOuter.position.y = TANK.WATER_Y + 0.03;
    g.add(waterOuter);

    // Translucent vertical cylinder beam connecting water & floor
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, TANK.WATER_Y, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.position.y = TANK.WATER_Y / 2;
    g.add(beam);

    this.warningGroup.add(g);
    return { group: g, floorOuter, floorFill, floorShrink, waterOuter, beam };
  }

  _buildSweepTelegraph(laneZ, halfDepth, direction) {
    const g = new THREE.Group();
    const width = TANK.W - 0.4;
    const depth = halfDepth * 2;

    const tex = this.arrowTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(direction > 0 ? 5 : -5, 1);

    const floorBand = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    floorBand.position.set(0, 0.06, laneZ);
    g.add(floorBand);

    const waterBand = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
    );
    waterBand.position.set(0, TANK.WATER_Y + 0.04, laneZ);
    g.add(waterBand);

    // Glowing border rails
    const railMat = new THREE.MeshBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0.9 });
    [-halfDepth, halfDepth].forEach((dz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, 0.14), railMat);
      rail.position.set(0, 0.08, laneZ + dz);
      g.add(rail);
    });

    this.warningGroup.add(g);
    return { group: g, floorBand, waterBand, tex };
  }

  _spawnSplashRing(x, z, radius, color = 0xe0f8ff) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.45, radius * 0.65, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.position.set(x, TANK.WATER_Y + 0.06, z);
    this.scene.add(ring);
    this.splashRings.push({ mesh: ring, elapsed: 0, dur: 0.48 });
  }

  _pickDensestClusterTarget(alive) {
    if (alive.length === 0) return { x: 0, z: 0, ids: [] };
    if (alive.length <= 2) {
      return { x: alive[0].pos.x, z: alive[0].pos.z, ids: [alive[0].id] };
    }
    let best = alive[0];
    let bestScore = -1;
    let bestIds = [best.id];
    for (let i = 0; i < alive.length; i++) {
      const c = alive[i];
      const near = [];
      for (let j = 0; j < alive.length; j++) {
        if (Math.hypot(alive[j].pos.x - c.pos.x, alive[j].pos.z - c.pos.z) <= 2.15) {
          near.push(alive[j].id);
        }
      }
      if (near.length > bestScore) {
        bestScore = near.length;
        best = c;
        bestIds = near;
      }
    }
    return { x: best.pos.x, z: best.pos.z, ids: bestIds };
  }

  _clampTank(x, z, margin = 0.8) {
    return {
      x: Math.max(-TANK.PLAY_X + margin, Math.min(TANK.PLAY_X - margin, x)),
      z: Math.max(-TANK.PLAY_Z + margin, Math.min(TANK.PLAY_Z - margin, z)),
    };
  }

  _spawnCircleAttack(type, x, z, radius, telegraph, targetedIds = [], toolRole = 'net') {
    const pos = this._clampTank(x, z, radius * 0.42);
    const vis = this._buildCircleTelegraph(pos.x, pos.z, radius, type === 'tong');
    this.audio.playTelegraph(type === 'tong' ? 'tong' : 'net');
    this.flashTimer = 0.25;

    let toolVisual = null;
    if (toolRole === 'net') {
      toolVisual = this.net.group;
    } else if (toolRole === 'tongs') {
      toolVisual = this.tongs.group;
    } else {
      // Extra concurrent attack indicator ring-net proxy
      toolVisual = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.92, 0.08, 8, 28).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 })
      );
      this.scene.add(toolVisual);
    }

    this.attacks.push({
      type,
      x: pos.x,
      z: pos.z,
      radius,
      telegraph,
      elapsed: 0,
      state: 'WARN', // WARN | STRIKE | RETRACT
      strikeT: 0,
      visual: vis.group,
      parts: vis,
      targetedIds,
      toolRole,
      toolVisual,
      resolved: false,
      nearMissTriggered: false,
    });
  }

  _spawnSweepAttack(laneZ, halfDepth, telegraph, direction) {
    const vis = this._buildSweepTelegraph(laneZ, halfDepth, direction);
    this.audio.playTelegraph('sweep');
    this.flashTimer = 0.35;

    // Wide sweeping visual scoop net moving across lane
    const sweepMesh = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 3.3, halfDepth * 2),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xef4444, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.85 })
    );
    frame.position.y = 1.65;
    sweepMesh.add(frame);
    const meshNet = new THREE.Mesh(
      new THREE.PlaneGeometry(halfDepth * 2, 3.1).rotateY(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 })
    );
    meshNet.position.set(-direction * 0.14, 1.6, 0);
    sweepMesh.add(meshNet);
    sweepMesh.position.set(-direction * (TANK.W / 2 + 1.0), 0, laneZ);
    sweepMesh.visible = false;
    this.scene.add(sweepMesh);

    this.attacks.push({
      type: 'sweep',
      laneZ,
      halfDepth,
      direction,
      curX: -direction * (TANK.W / 2),
      prevX: -direction * (TANK.W / 2),
      telegraph,
      elapsed: 0,
      sweepDur: 0.56,
      state: 'WARN',
      strikeT: 0,
      visual: vis.group,
      parts: vis,
      targetedIds: [],
      toolRole: 'sweep',
      toolVisual: sweepMesh,
      resolved: false,
      nearMissTriggered: false,
    });
  }

  _spawnWave(playerPos, playerVel, elapsed = 0) {
    const alive = this.aiManager.getAlive();
    if (alive.length === 0) return;

    const budget = Math.max(0, alive.length - this.getTargetRemaining(elapsed));
    const cluster = this._pickDensestClusterTarget(alive);
    const leadX = playerPos.x + playerVel.x * 0.34;
    const leadZ = playerPos.z + playerVel.z * 0.34;
    const forceClear = elapsed >= 43.0;
    const shouldClear = forceClear || (budget > 0 && Math.random() < 0.78);

    if (this.phase === 1) {
      if (shouldClear) {
        this._spawnCircleAttack('net', cluster.x, cluster.z, 1.95, 0.92, cluster.ids, 'net');
      } else {
        this._spawnCircleAttack('net', leadX, leadZ, 1.85, 0.92, [], 'net');
      }
      this.waveTimer = 1.38;
    } else if (this.phase === 2) {
      const roll = Math.random();
      if (shouldClear && roll < 0.55) {
        this._spawnCircleAttack('net', cluster.x, cluster.z, 1.9, 0.78, cluster.ids, 'net');
        this._spawnCircleAttack('tong', leadX, leadZ, 1.35, 0.80, [], 'tongs');
      } else if (roll < 0.82) {
        this._spawnCircleAttack('tong', leadX, leadZ, 1.38, 0.78, shouldClear ? cluster.ids : [], 'tongs');
        this._spawnCircleAttack('tong', leadX + (Math.random() - 0.5) * 1.4, leadZ + (Math.random() - 0.5) * 1.2, 1.35, 1.04, [], 'extra');
      } else {
        this._spawnCircleAttack('net', leadX, leadZ, 1.95, 0.80, shouldClear ? cluster.ids : [], 'net');
      }
      this.waveTimer = 1.12;
    } else if (this.phase === 3) {
      const roll = Math.random();
      if (roll < 0.45) {
        const targetZ = Math.random() < 0.55 ? playerPos.z : cluster.z;
        const laneZ = Math.max(-TANK.PLAY_Z + 1.5, Math.min(TANK.PLAY_Z - 1.5, targetZ));
        this._spawnSweepAttack(laneZ, 1.5, 0.98, Math.random() < 0.5 ? 1 : -1);
        this._spawnCircleAttack('net', shouldClear ? cluster.x : leadX, shouldClear ? cluster.z : leadZ, 1.85, 0.82, shouldClear ? cluster.ids : [], 'net');
      } else {
        this._spawnCircleAttack('net', shouldClear ? cluster.x : leadX, shouldClear ? cluster.z : leadZ, 1.92, 0.76, shouldClear ? cluster.ids : [], 'net');
        this._spawnCircleAttack('tong', leadX, leadZ, 1.42, 0.72, [], 'tongs');
      }
      this.waveTimer = 0.95;
    } else {
      // Phase 4 (last 10 seconds): FRENZY! Force-clear remaining AI & relentless chase!
      this._spawnCircleAttack('net', shouldClear ? cluster.x : leadX, shouldClear ? cluster.z : leadZ, 2.02, 0.64, cluster.ids, 'net');
      this._spawnCircleAttack('tong', leadX, leadZ, 1.4, 0.64, [], 'tongs');
      if (Math.random() < 0.52) {
        this._spawnSweepAttack(
          Math.max(-TANK.PLAY_Z + 1.5, Math.min(TANK.PLAY_Z - 1.5, playerPos.z)),
          1.45,
          0.88,
          Math.random() < 0.5 ? 1 : -1
        );
      } else {
        this._spawnCircleAttack(
          'tong',
          playerPos.x + (Math.random() - 0.5) * 1.6,
          playerPos.z + (Math.random() - 0.5) * 1.6,
          1.34,
          0.88,
          [],
          'extra'
        );
      }
      this.waveTimer = 0.80;
    }
  }

  getActiveWarnings() {
    return this.attacks.filter((a) => a.state === 'WARN');
  }

  getTargetedIds() {
    const s = new Set();
    for (let i = 0; i < this.attacks.length; i++) {
      const a = this.attacks[i];
      if (a.state === 'WARN' && a.targetedIds) {
        a.targetedIds.forEach((id) => s.add(id));
      }
    }
    return s;
  }

  update(dt, time, player, elapsed = 0) {
    // Update splash rings even after stopping
    for (let i = this.splashRings.length - 1; i >= 0; i--) {
      const r = this.splashRings[i];
      r.elapsed += dt;
      const p = r.elapsed / r.dur;
      r.mesh.scale.setScalar(1 + p * 1.9);
      r.mesh.material.opacity = Math.max(0, (1 - p) * 0.85);
      if (p >= 1) {
        this.scene.remove(r.mesh);
        this.splashRings.splice(i, 1);
      }
    }

    if (!this.active) return;

    // Update dynamic phase driven by 45-second survival elapsed time
    const rem = this.aiManager.getAliveCount();
    const newPhase = this.getPhaseFromElapsed(elapsed);
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.audio.setPhase(newPhase);
      if (this.cb.onPhaseChange) this.cb.onPhaseChange(newPhase);
    }

    this.flashTimer = Math.max(0, this.flashTimer - dt);
    this.chef.setMood(this.phase, this.flashTimer > 0 ? 1 : 0);

    // Subtle chef body breathing & tracking player
    this.chef.parts.headPivot.rotation.y = Math.max(-0.45, Math.min(0.45, player.pos.x * 0.08));
    this.chef.parts.bodyRoot.position.y = Math.sin(time * (2.6 + this.phase * 0.6)) * 0.09;

    this.waveTimer -= dt;
    if (this.waveTimer <= 0 && rem > 0) {
      this._spawnWave(player.pos, player.vel, elapsed);
    }

    // Drive every active attack telegraph & strike animation
    let netClaimed = false;
    let tongsClaimed = false;

    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const a = this.attacks[i];
      a.elapsed += dt;

      if (a.type === 'sweep') {
        a.parts.tex.offset.x += dt * (a.direction > 0 ? -2.2 : 2.2);
        if (a.state === 'WARN') {
          const p = Math.min(1, a.elapsed / a.telegraph);
          const flash = p > 0.78 && Math.sin(time * 40) > 0;
          a.parts.floorBand.material.opacity = flash ? 0.95 : 0.45 + p * 0.35;
          if (a.elapsed >= a.telegraph) {
            a.state = 'STRIKE';
            a.strikeT = 0;
            a.toolVisual.visible = true;
            this.audio.playSplash(1.1);
          }
        } else if (a.state === 'STRIKE') {
          a.strikeT += dt;
          const t = Math.min(1, a.strikeT / a.sweepDur);
          a.prevX = a.curX;
          a.curX = a.direction * (-TANK.W / 2 + t * TANK.W);
          a.toolVisual.position.set(a.curX, 0, a.laneZ);
          if (Math.random() < 0.4) {
            this._spawnSplashRing(a.curX, a.laneZ, 1.35);
          }

          // Check player hit along swept band
          const nearZ = Math.abs(player.pos.z - a.laneZ) < a.halfDepth * 0.92;
          const sweptX =
            (a.prevX <= player.pos.x + 0.5 && a.curX >= player.pos.x - 0.5) ||
            (a.curX <= player.pos.x + 0.5 && a.prevX >= player.pos.x - 0.5);
          if (nearZ && sweptX) {
            if (player.invulnTimer > 0) {
              if (!a.nearMissTriggered) {
                a.nearMissTriggered = true;
                if (this.cb.onNearMiss) this.cb.onNearMiss();
              }
            } else {
              if (this.cb.onPlayerCaught) this.cb.onPlayerCaught('sweep', this.net);
              return;
            }
          }

          // Capture AI seafood caught in sweep path (budget-gated for 45s pacing!)
          const sweepAllowed = this.getMaxCatchAllowed(elapsed, 2);
          if (sweepAllowed > 0) {
            const minX = Math.min(a.prevX, a.curX) - 0.6;
            const maxX = Math.max(a.prevX, a.curX) + 0.6;
            const midX = (minX + maxX) / 2;
            const halfW = (maxX - minX) / 2;
            const caught = this.aiManager.captureInSweep(
              midX,
              a.laneZ - a.halfDepth,
              a.laneZ + a.halfDepth,
              halfW,
              this.net.caughtAnchor,
              sweepAllowed
            );
            if (caught.length > 0 && this.cb.onCrittersScooped) {
              this.cb.onCrittersScooped(caught);
            }
          }

          if (t >= 1) {
            this.warningGroup.remove(a.visual);
            this.scene.remove(a.toolVisual);
            this.attacks.splice(i, 1);
          }
        }
        continue;
      }

      // Circle attacks: NET_DROP & TONG_SNAP
      if (a.state === 'WARN') {
        const p = Math.min(1, a.elapsed / a.telegraph);
        const s = 1 - p * 0.88;
        a.parts.floorShrink.scale.set(s, 1, s);

        const urgent = p > 0.78;
        if (urgent) {
          const blink = Math.sin(time * 48) > 0;
          a.parts.floorOuter.material.color.setHex(blink ? 0xfff3b0 : 0xff2a4b);
          a.parts.waterOuter.material.color.setHex(blink ? 0xfff3b0 : 0xff2a4b);
        }

        // Hover tool above target during telegraph
        if (a.toolRole === 'net') {
          netClaimed = true;
          a.toolVisual.visible = true;
          a.toolVisual.position.set(a.x, TANK.WATER_Y + 2.8 - p * 0.9, a.z);
          this.chef.aimArm('right', a.toolVisual.position);
        } else if (a.toolRole === 'tongs') {
          tongsClaimed = true;
          a.toolVisual.visible = true;
          a.toolVisual.position.set(a.x, TANK.WATER_Y + 2.2 - p * 0.7, a.z);
          this.tongs.setOpenAmount(0.85);
          this.chef.aimArm('left', a.toolVisual.position);
        } else {
          a.toolVisual.position.set(a.x, TANK.WATER_Y + 2.0 - p * 0.7, a.z);
        }

        if (a.elapsed >= a.telegraph) {
          a.state = 'STRIKE';
          a.strikeT = 0;
          this.warningGroup.remove(a.visual);
          this._spawnSplashRing(a.x, a.z, a.radius, a.type === 'tong' ? 0xffe066 : 0xe0f8ff);
          if (a.type === 'tong') {
            this.audio.playTongClang();
            this.audio.playSplash(0.65);
          } else {
            this.audio.playSplash(1.0);
          }
        }
      } else if (a.state === 'STRIKE') {
        a.strikeT += dt;
        const dropDur = 0.14;
        const t = Math.min(1, a.strikeT / dropDur);
        const yPos = THREE.MathUtils.lerp(TANK.WATER_Y + 1.5, 0.35, t);
        a.toolVisual.position.set(a.x, yPos, a.z);
        if (a.toolRole === 'net') {
          netClaimed = true;
          this.chef.aimArm('right', a.toolVisual.position);
        } else if (a.toolRole === 'tongs') {
          tongsClaimed = true;
          this.tongs.setOpenAmount(1 - t);
          this.chef.aimArm('left', a.toolVisual.position);
        }

        if (!a.resolved && t >= 0.72) {
          a.resolved = true;
          const dist = Math.hypot(player.pos.x - a.x, player.pos.z - a.z);
          if (dist < a.radius * 0.86) {
            if (player.invulnTimer > 0) {
              if (this.cb.onNearMiss) this.cb.onNearMiss();
            } else {
              const caughtTool = a.toolRole === 'tongs' ? this.tongs : this.net;
              if (this.cb.onPlayerCaught) this.cb.onPlayerCaught(a.type, caughtTool);
              return;
            }
          } else if (dist < a.radius + 0.85) {
            if (this.cb.onNearMiss) this.cb.onNearMiss();
          }

          // Capture AI seafood in radius (budget-gated for smooth 45s pacing!)
          const allowed = this.getMaxCatchAllowed(elapsed, a.type === 'tong' ? 1 : 2);
          if (allowed > 0) {
            const anchor = a.toolRole === 'tongs' ? this.tongs.caughtAnchor : this.net.caughtAnchor;
            const caught = this.aiManager.captureInVolume(a.x, a.z, a.radius, anchor, allowed);
            if (caught.length > 0 && this.cb.onCrittersScooped) {
              this.cb.onCrittersScooped(caught);
            }
          }
        }

        if (a.strikeT >= 0.28) {
          a.state = 'RETRACT';
          a.strikeT = 0;
        }
      } else if (a.state === 'RETRACT') {
        a.strikeT += dt;
        const t = Math.min(1, a.strikeT / 0.42);
        const yPos = THREE.MathUtils.lerp(0.35, TANK.WATER_Y + 3.4, t);
        a.toolVisual.position.set(a.x, yPos, a.z);
        if (a.toolRole === 'net') {
          netClaimed = true;
          this.chef.aimArm('right', a.toolVisual.position);
        } else if (a.toolRole === 'tongs') {
          tongsClaimed = true;
          this.chef.aimArm('left', a.toolVisual.position);
        }

        if (t >= 1) {
          if (a.toolRole === 'extra' && a.toolVisual.parent) {
            a.toolVisual.parent.remove(a.toolVisual);
          }
          this.attacks.splice(i, 1);
        }
      }
    }

    if (!netClaimed && this.net.group.visible && this.attacks.every((a) => a.toolRole !== 'net')) {
      this.net.group.position.lerp(new THREE.Vector3(-4.2, 6.2, -4.6), dt * 4);
    }
    if (!tongsClaimed && this.tongs.group.visible && this.attacks.every((a) => a.toolRole !== 'tongs')) {
      this.tongs.group.position.lerp(new THREE.Vector3(4.2, 6.2, -4.6), dt * 4);
    }
  }
}
