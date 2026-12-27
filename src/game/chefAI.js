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
  1: { name: '階段一 · 食客剛入座試撈', color: '#38bdf8' },
  2: { name: '階段二 · 全員衝出搶大頭蝦', color: '#facc15' },
  3: { name: '階段三 · 師奶環保袋橫掃千軍', color: '#fb923c' },
  4: { name: '階段四 · 最後 10 秒截單狂掃！', color: '#ef4444' },
};

export class ChefAIDirector {
  constructor(scene, dinerSquad, audio, aiManager, callbacks = {}) {
    this.scene = scene;
    this.squad = dinerSquad;
    this.diners = dinerSquad.diners;
    this.audio = audio;
    this.aiManager = aiManager;
    this.cb = callbacks; // { onPlayerCaught(type, diner), onNearMiss(), onCrittersScooped(caught, diner), onPhaseChange(p) }

    this.arrowTex = makeSweepArrowTexture();
    this.attacks = [];
    this.splashRings = [];
    this.phase = 1;
    this.waveTimer = 0.7;
    this.active = false;
    this.flashTimer = 0;

    // Per-diner live pose targets
    this.dinerState = this.diners.map((d) => ({
      x: d.baseX,
      lean: 0.04,
      twist: 0,
      toolPos: new THREE.Vector3(d.baseX, d.toolType === 'tongs' ? 3.25 : 4.05, d.toolType === 'tongs' ? -2.4 : -2.1),
      tongOpen: 0.55,
      flash: 0,
    }));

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

  _isDinerBusy(dinerIdx) {
    return this.attacks.some((a) => a.dinerIdx === dinerIdx);
  }

  _pickIdleDiner(toolType, targetX) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < this.diners.length; i++) {
      const d = this.diners[i];
      if (d.toolType !== toolType) continue;
      if (this._isDinerBusy(i)) continue;
      const dist = Math.abs(d.baseX - targetX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  reset() {
    this.clearVisuals();
    this.phase = 1;
    this.waveTimer = 0.7;
    this.flashTimer = 0;
    this.active = false;
    this.squad.resetAll();
    this.diners.forEach((d, i) => {
      this.dinerState[i].x = d.baseX;
      this.dinerState[i].lean = 0.04;
      this.dinerState[i].twist = 0;
      this.dinerState[i].flash = 0;
      this.dinerState[i].toolPos.set(d.baseX, d.toolType === 'tongs' ? 3.25 : 4.05, d.toolType === 'tongs' ? -2.4 : -2.1);
      d.setToolVisible(true);
      d.setMood(1, 0);
      d.syncTool(this.dinerState[i].toolPos, 0.55);
    });
  }

  start() {
    this.reset();
    this.active = true;
    this.waveTimer = 0.45;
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
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    floorShrink.position.y = 0.07;
    g.add(floorShrink);

    const waterOuter = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.12, radius, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
    );
    waterOuter.position.y = TANK.WATER_Y + 0.03;
    g.add(waterOuter);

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

  _spawnCircleAttack(type, x, z, radius, telegraph, targetedIds, dinerIdx) {
    if (dinerIdx < 0) return;
    const pos = this._clampTank(x, z, radius * 0.42);
    const vis = this._buildCircleTelegraph(pos.x, pos.z, radius, type === 'tong');
    this.audio.playTelegraph(type === 'tong' ? 'tong' : 'net');
    this.dinerState[dinerIdx].flash = 0.35;

    this.attacks.push({
      type,
      dinerIdx,
      x: pos.x,
      z: pos.z,
      radius,
      telegraph,
      elapsed: 0,
      state: 'WARN',
      strikeT: 0,
      visual: vis.group,
      parts: vis,
      targetedIds,
      resolved: false,
      nearMissTriggered: false,
    });
  }

  _spawnSweepAttack(laneZ, halfDepth, telegraph, direction, dinerIdx) {
    if (dinerIdx < 0) return;
    const vis = this._buildSweepTelegraph(laneZ, halfDepth, direction);
    this.audio.playTelegraph('sweep');
    this.dinerState[dinerIdx].flash = 0.45;

    this.attacks.push({
      type: 'sweep',
      dinerIdx,
      laneZ,
      halfDepth,
      direction,
      curX: -direction * (TANK.W / 2 - 1.0),
      prevX: -direction * (TANK.W / 2 - 1.0),
      telegraph,
      elapsed: 0,
      sweepDur: 0.64,
      state: 'WARN',
      strikeT: 0,
      visual: vis.group,
      parts: vis,
      targetedIds: [],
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
      // 1 diner strikes at a time (alternate nets and tongs for lively variety!)
      const activeCount = this.attacks.length;
      if (activeCount < 1) {
        const useNet = Math.random() < 0.6;
        const tx = shouldClear ? cluster.x : leadX;
        const tz = shouldClear ? cluster.z : leadZ;
        let idx = this._pickIdleDiner(useNet ? 'net' : 'tongs', tx);
        if (idx < 0) idx = this._pickIdleDiner(useNet ? 'tongs' : 'net', tx);
        if (idx >= 0) {
          const isTong = this.diners[idx].toolType === 'tongs';
          this._spawnCircleAttack(
            isTong ? 'tong' : 'net',
            tx, tz,
            isTong ? 1.48 : 1.95,
            0.92,
            shouldClear ? cluster.ids : [],
            idx
          );
        }
      }
      this.waveTimer = 1.25;
    } else if (this.phase === 2) {
      // Up to 2 diners tag-teaming the tank!
      const nIdx = this._pickIdleDiner('net', shouldClear ? cluster.x : leadX);
      if (nIdx >= 0) {
        this._spawnCircleAttack('net', shouldClear ? cluster.x : leadX, shouldClear ? cluster.z : leadZ, 1.9, 0.80, shouldClear ? cluster.ids : [], nIdx);
      }
      const tIdx = this._pickIdleDiner('tongs', leadX);
      if (tIdx >= 0 && this.attacks.length < 2) {
        this._spawnCircleAttack('tong', leadX + (Math.random() - 0.5) * 0.9, leadZ + (Math.random() - 0.5) * 0.7, 1.42, 0.84, [], tIdx);
      }
      this.waveTimer = 1.05;
    } else if (this.phase === 3) {
      // Auntie or Hoodie sweeps REAL net across lane + tongs sniper!
      const nIdx = this._pickIdleDiner('net', playerPos.x);
      if (nIdx >= 0) {
        if (Math.random() < 0.48) {
          const laneZ = Math.max(-TANK.PLAY_Z + 1.5, Math.min(TANK.PLAY_Z - 1.5, playerPos.z));
          this._spawnSweepAttack(laneZ, 1.52, 0.95, Math.random() < 0.5 ? 1 : -1, nIdx);
        } else {
          this._spawnCircleAttack('net', shouldClear ? cluster.x : leadX, shouldClear ? cluster.z : leadZ, 1.95, 0.76, shouldClear ? cluster.ids : [], nIdx);
        }
      }
      const tIdx = this._pickIdleDiner('tongs', leadX);
      if (tIdx >= 0) {
        this._spawnCircleAttack('tong', leadX, leadZ, 1.42, 0.74, [], tIdx);
      }
      this.waveTimer = 0.88;
    } else {
      // Phase 4 (last 10s): ALL 4 diners go red-eyed crazy!
      const nIdx = this._pickIdleDiner('net', shouldClear ? cluster.x : leadX);
      if (nIdx >= 0) {
        if (Math.random() < 0.4 && !forceClear) {
          const laneZ = Math.max(-TANK.PLAY_Z + 1.5, Math.min(TANK.PLAY_Z - 1.5, playerPos.z));
          this._spawnSweepAttack(laneZ, 1.48, 0.84, Math.random() < 0.5 ? 1 : -1, nIdx);
        } else {
          this._spawnCircleAttack('net', shouldClear ? cluster.x : leadX, shouldClear ? cluster.z : leadZ, 2.0, 0.65, cluster.ids, nIdx);
        }
      }
      const t1 = this._pickIdleDiner('tongs', leadX);
      if (t1 >= 0) {
        this._spawnCircleAttack('tong', leadX, leadZ, 1.42, 0.64, [], t1);
      }
      const n2 = this._pickIdleDiner('net', playerPos.x + 2);
      if (n2 >= 0 && forceClear) {
        this._spawnCircleAttack('net', cluster.x, cluster.z, 2.05, 0.64, cluster.ids, n2);
      } else {
        const t2 = this._pickIdleDiner('tongs', leadX - 1.5);
        if (t2 >= 0) {
          this._spawnCircleAttack('tong', leadX + (Math.random() - 0.5) * 2.2, leadZ + (Math.random() - 0.5) * 1.6, 1.38, 0.74, [], t2);
        }
      }
      this.waveTimer = 0.68;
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

    const rem = this.aiManager.getAliveCount();
    const newPhase = this.getPhaseFromElapsed(elapsed);
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.audio.setPhase(newPhase);
      if (this.cb.onPhaseChange) this.cb.onPhaseChange(newPhase);
    }

    this.waveTimer -= dt;
    if (this.waveTimer <= 0 && rem > 0) {
      this._spawnWave(player.pos, player.vel, elapsed);
    }

    // Default idle targets for all 4 diners
    const targetPose = this.diners.map((d, i) => ({
      x: d.baseX,
      lean: 0.04 + Math.sin(time * 2.2 + i * 1.4) * 0.03,
      twist: 0,
      toolPos: new THREE.Vector3(
        d.baseX,
        (d.toolType === 'tongs' ? 3.2 : 4.0) + Math.sin(time * 2.6 + i * 1.7) * 0.18,
        d.toolType === 'tongs' ? -2.45 : -2.05
      ),
      tongOpen: 0.48 + Math.abs(Math.sin(time * 3.6 + i)) * 0.28,
      hasOverride: false,
    }));

    for (let i = this.attacks.length - 1; i >= 0; i--) {
      const a = this.attacks[i];
      const d = this.diners[a.dinerIdx];
      const tp = targetPose[a.dinerIdx];
      a.elapsed += dt;
      tp.hasOverride = true;

      if (a.type === 'sweep') {
        a.parts.tex.offset.x += dt * (a.direction > 0 ? -2.2 : 2.2);
        if (a.state === 'WARN') {
          const p = Math.min(1, a.elapsed / a.telegraph);
          const flash = p > 0.78 && Math.sin(time * 40) > 0;
          a.parts.floorBand.material.opacity = flash ? 0.95 : 0.45 + p * 0.35;
          const startX = -a.direction * (TANK.W / 2 - 1.1);
          tp.toolPos.set(startX, TANK.WATER_Y + 2.3 - p * 1.0, a.laneZ);
          tp.x = Math.max(-5.2, Math.min(5.2, startX * 0.75));
          tp.lean = -0.10;
          tp.twist = a.direction * -0.22;
          if (a.elapsed >= a.telegraph) {
            a.state = 'STRIKE';
            a.strikeT = 0;
            this.audio.playSplash(1.1);
          }
        } else if (a.state === 'STRIKE') {
          a.strikeT += dt;
          const t = Math.min(1, a.strikeT / a.sweepDur);
          a.prevX = a.curX;
          a.curX = a.direction * (-TANK.W / 2 + 1.0 + t * (TANK.W - 2.0));
          tp.toolPos.set(a.curX, 0.72, a.laneZ);
          tp.x = Math.max(-5.2, Math.min(5.2, a.curX * 0.78));
          tp.lean = 0.28;
          tp.twist = (a.curX - this.dinerState[a.dinerIdx].x) * -0.08;
          if (Math.random() < 0.45) {
            this._spawnSplashRing(a.curX, a.laneZ, 1.45);
          }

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
              this._applyDinerPoses(dt, time, player, targetPose);
              if (this.cb.onPlayerCaught) this.cb.onPlayerCaught('sweep', d);
              return;
            }
          }

          const sweepAllowed = this.getMaxCatchAllowed(elapsed, 2);
          if (sweepAllowed > 0) {
            const minX = Math.min(a.prevX, a.curX) - 0.7;
            const maxX = Math.max(a.prevX, a.curX) + 0.7;
            const caught = this.aiManager.captureInSweep(
              (minX + maxX) / 2,
              a.laneZ - a.halfDepth,
              a.laneZ + a.halfDepth,
              (maxX - minX) / 2,
              d.tool.caughtAnchor,
              sweepAllowed
            );
            if (caught.length > 0 && this.cb.onCrittersScooped) {
              this.cb.onCrittersScooped(caught, d);
            }
          }

          if (t >= 1) {
            this.warningGroup.remove(a.visual);
            this.attacks.splice(i, 1);
          }
        }
        continue;
      }

      // Circle attack (net or tongs) executed physically by assigned diner!
      if (a.state === 'WARN') {
        const p = Math.min(1, a.elapsed / a.telegraph);
        const s = 1 - p * 0.88;
        a.parts.floorShrink.scale.set(s, 1, s);

        if (p > 0.78) {
          const blink = Math.sin(time * 48) > 0;
          a.parts.floorOuter.material.color.setHex(blink ? 0xfff3b0 : 0xff2a4b);
          a.parts.waterOuter.material.color.setHex(blink ? 0xfff3b0 : 0xff2a4b);
        }

        const hoverY = a.type === 'tong' ? TANK.WATER_Y + 1.9 - p * 0.6 : TANK.WATER_Y + 2.5 - p * 0.85;
        tp.toolPos.set(a.x, hoverY, a.z);
        tp.x = THREE.MathUtils.lerp(d.baseX, a.x, 0.35);
        tp.lean = -0.09;
        tp.twist = (a.x - d.baseX) * 0.08;
        tp.tongOpen = 0.95;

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
        const t = Math.min(1, a.strikeT / 0.14);
        const yPos = THREE.MathUtils.lerp(TANK.WATER_Y + 1.4, 0.35, t);
        tp.toolPos.set(a.x, yPos, a.z);
        tp.x = THREE.MathUtils.lerp(d.baseX, a.x, 0.45);
        tp.lean = 0.30;
        tp.tongOpen = 1 - t;

        if (!a.resolved && t >= 0.72) {
          a.resolved = true;
          const dist = Math.hypot(player.pos.x - a.x, player.pos.z - a.z);
          if (dist < a.radius * 0.86) {
            if (player.invulnTimer > 0) {
              if (this.cb.onNearMiss) this.cb.onNearMiss();
            } else {
              this._applyDinerPoses(dt, time, player, targetPose);
              if (this.cb.onPlayerCaught) this.cb.onPlayerCaught(a.type, d);
              return;
            }
          } else if (dist < a.radius + 0.85) {
            if (this.cb.onNearMiss) this.cb.onNearMiss();
          }

          const allowed = this.getMaxCatchAllowed(elapsed, a.type === 'tong' ? 1 : 2);
          if (allowed > 0) {
            const caught = this.aiManager.captureInVolume(a.x, a.z, a.radius, d.tool.caughtAnchor, allowed);
            if (caught.length > 0 && this.cb.onCrittersScooped) {
              this.cb.onCrittersScooped(caught, d);
            }
          }
        }

        if (a.strikeT >= 0.28) {
          a.state = 'RETRACT';
          a.strikeT = 0;
        }
      } else if (a.state === 'RETRACT') {
        a.strikeT += dt;
        const t = Math.min(1, a.strikeT / 0.44);
        const yPos = THREE.MathUtils.lerp(0.35, TANK.WATER_Y + 3.0, t);
        tp.toolPos.set(a.x, yPos, a.z);
        tp.x = THREE.MathUtils.lerp(d.baseX, a.x, 0.28);
        tp.lean = THREE.MathUtils.lerp(0.28, -0.04, t);
        tp.tongOpen = 0.08;

        if (t >= 1) {
          this.attacks.splice(i, 1);
        }
      }
    }

    this._applyDinerPoses(dt, time, player, targetPose);
  }

  _applyDinerPoses(dt, time, player, targetPose) {
    const smoothPos = Math.min(1, dt * 8.5);
    const smoothTool = Math.min(1, dt * 15);
    this.diners.forEach((d, i) => {
      const ds = this.dinerState[i];
      const tp = targetPose[i];
      ds.flash = Math.max(0, ds.flash - dt);
      ds.x = THREE.MathUtils.lerp(ds.x, tp.x, smoothPos);
      ds.lean = THREE.MathUtils.lerp(ds.lean, tp.lean, smoothPos);
      ds.twist = THREE.MathUtils.lerp(ds.twist, tp.twist, smoothPos);
      ds.tongOpen = tp.tongOpen;
      if (tp.hasOverride) {
        ds.toolPos.copy(tp.toolPos);
      } else {
        ds.toolPos.lerp(tp.toolPos, smoothTool * 0.45);
      }

      d.setMood(this.phase, ds.flash > 0 ? 1 : 0);
      d.setPose({ x: ds.x, leanForward: ds.lean, twistY: ds.twist, bobY: Math.sin(time * (2.6 + this.phase * 0.5) + i * 1.3) * 0.07 });
      d.parts.headPivot.rotation.y = Math.max(-0.42, Math.min(0.42, (player.pos.x - ds.x) * 0.065));
      d.syncTool(ds.toolPos, ds.tongOpen);
    });
  }
}
