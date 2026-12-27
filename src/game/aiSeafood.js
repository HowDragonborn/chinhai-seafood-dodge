import * as THREE from 'three';
import {
  createGiantPrawn,
  createThreeSpotCrab,
  createMantisShrimp,
  createAbalone,
  createClam,
} from '../models/seafoodModels.js';
import { TANK } from '../models/chefAndTank.js';

const ROSTER = [
  // 3 AI giant prawns
  { type: 'prawn', name: '爆膏大頭蝦阿強', emoji: '🦐' },
  { type: 'prawn', name: '游水大頭蝦細B', emoji: '🦐' },
  { type: 'prawn', name: '頂角大頭蝦明仔', emoji: '🦐' },
  // 5 three-spot crabs
  { type: 'crab', name: '橫行三點蟹', emoji: '🦀' },
  { type: 'crab', name: '爆肉三點蟹', emoji: '🦀' },
  { type: 'crab', name: '惡霸三點蟹', emoji: '🦀' },
  { type: 'crab', name: '走佬三點蟹', emoji: '🦀' },
  { type: 'crab', name: '蟹膏王三點蟹', emoji: '🦀' },
  // 4 mantis shrimp
  { type: 'mantis', name: '爆漿瀨尿蝦', emoji: '🦞' },
  { type: 'mantis', name: '重拳瀨尿蝦', emoji: '🦞' },
  { type: 'mantis', name: '閃電瀨尿蝦', emoji: '🦞' },
  { type: 'mantis', name: '椒鹽候補瀨尿蝦', emoji: '🦞' },
  // 3 live abalone
  { type: 'abalone', name: '頑強鮑魚', emoji: '🐚' },
  { type: 'abalone', name: '厚肉鮑魚', emoji: '🐚' },
  { type: 'abalone', name: '蒜蓉候補鮑魚', emoji: '🐚' },
  // 4 clams
  { type: 'clam', name: '彈跳沙白蜆', emoji: '🦪' },
  { type: 'clam', name: '吐沙沙白蜆', emoji: '🦪' },
  { type: 'clam', name: '鮮甜沙白蜆', emoji: '🦪' },
  { type: 'clam', name: '迷你沙白蜆', emoji: '🦪' },
];

export const TOTAL_AI_COUNT = ROSTER.length; // 19

export class AISeafoodManager {
  constructor(scene, catchBasket) {
    this.scene = scene;
    this.catchBasket = catchBasket;
    this.entities = [];
    this.basketCount = 0;
  }

  _buildModel(type) {
    switch (type) {
      case 'prawn':
        return createGiantPrawn({ isPlayer: false, isCooked: false });
      case 'crab':
        return createThreeSpotCrab();
      case 'mantis':
        return createMantisShrimp();
      case 'abalone':
        return createAbalone();
      default:
        return createClam();
    }
  }

  reset() {
    this.entities.forEach((e) => {
      if (e.model.group.parent) {
        e.model.group.parent.remove(e.model.group);
      }
    });
    this.entities = [];
    this.basketCount = 0;

    ROSTER.forEach((spec, idx) => {
      const model = this._buildModel(spec.type);
      const scale = spec.type === 'prawn' ? 0.88 : spec.type === 'mantis' ? 0.96 : 1.0;
      model.group.scale.setScalar(scale);

      // Spread neatly around tank, away from center player spawn (0, 0, 1.5)
      let sx = 0;
      let sz = 0;
      for (let attempt = 0; attempt < 24; attempt++) {
        sx = (Math.random() * 2 - 1) * (TANK.PLAY_X - 0.7);
        sz = (Math.random() * 2 - 1) * (TANK.PLAY_Z - 0.6);
        if (Math.hypot(sx, sz - 1.5) > 2.2) break;
      }

      const baseY =
        spec.type === 'prawn'
          ? 0.45 + Math.random() * 0.85
          : spec.type === 'mantis'
          ? 0.25 + Math.random() * 0.45
          : 0.05;

      model.group.position.set(sx, baseY, sz);
      this.scene.add(model.group);

      const angle = Math.random() * Math.PI * 2;
      const baseSpeed =
        spec.type === 'prawn'
          ? 2.25
          : spec.type === 'mantis'
          ? 2.65
          : spec.type === 'crab'
          ? 1.7
          : spec.type === 'clam'
          ? 1.15
          : 0.72;

      this.entities.push({
        id: idx,
        type: spec.type,
        name: spec.name,
        emoji: spec.emoji,
        model,
        pos: new THREE.Vector3(sx, baseY, sz),
        vel: new THREE.Vector3(Math.cos(angle) * baseSpeed, 0, Math.sin(angle) * baseSpeed),
        baseY,
        baseSpeed,
        scale,
        state: 'ALIVE', // ALIVE | SCOOPED | FLYING_TO_BASKET | BASKET
        wanderTimer: 0.6 + Math.random() * 1.8,
        burstTimer: 0.8 + Math.random() * 2.2,
        phaseOffset: Math.random() * Math.PI * 2,
        flyStart: new THREE.Vector3(),
        flyTarget: new THREE.Vector3(),
        flyT: 0,
        attachedTool: null,
        scoopTimer: 0,
      });
    });
  }

  getAlive() {
    return this.entities.filter((e) => e.state === 'ALIVE');
  }

  getAliveCount() {
    let count = 0;
    for (let i = 0; i < this.entities.length; i++) {
      if (this.entities[i].state === 'ALIVE') count++;
    }
    return count;
  }

  update(dt, time, activeWarnings = [], targetedIds = new Set()) {
    const alive = this.getAlive();

    for (let i = 0; i < alive.length; i++) {
      const e = alive[i];
      e.wanderTimer -= dt;
      e.burstTimer -= dt;

      if (e.wanderTimer <= 0) {
        e.wanderTimer = e.type === 'abalone' ? 2.2 + Math.random() * 1.8 : 0.9 + Math.random() * 1.6;
        const a = Math.random() * Math.PI * 2;
        e.vel.x = Math.cos(a) * e.baseSpeed;
        e.vel.z = Math.sin(a) * e.baseSpeed;
      }

      // Species locomotion flair
      let speedMult = 1.0;
      if (e.type === 'mantis' && e.burstTimer < 0.25 && e.burstTimer > 0) {
        speedMult = 1.9;
      } else if (e.type === 'mantis' && e.burstTimer <= 0) {
        e.burstTimer = 1.8 + Math.random() * 2.2;
      }
      if (e.type === 'clam') {
        speedMult = Math.sin(time * 3.1 + e.phaseOffset) > 0.72 ? 2.1 : 0.35;
      }

      // Panic scatter away from telegraph circles (unless targeted right before impact!)
      let isTargetedSoon = false;
      for (let w = 0; w < activeWarnings.length; w++) {
        const warn = activeWarnings[w];
        const remaining = warn.telegraph - warn.elapsed;
        if (warn.type !== 'sweep') {
          const d = Math.hypot(e.pos.x - warn.x, e.pos.z - warn.z);
          if (targetedIds.has(e.id) && remaining < 0.28) {
            isTargetedSoon = true;
            speedMult *= 0.16; // "scared stiff" so chef cleanly clears pool
          } else if (d < warn.radius + 1.9 && d > 0.05) {
            const push = (1 - d / (warn.radius + 1.9)) * 4.8;
            e.vel.x += ((e.pos.x - warn.x) / d) * push * dt;
            e.vel.z += ((e.pos.z - warn.z) / d) * push * dt;
          }
        }
      }

      // Soft separation force from neighbors
      for (let j = 0; j < alive.length; j++) {
        if (i === j) continue;
        const o = alive[j];
        const dx = e.pos.x - o.pos.x;
        const dz = e.pos.z - o.pos.z;
        const dist = Math.hypot(dx, dz);
        const minDist = 1.1;
        if (dist > 0.01 && dist < minDist) {
          const rep = ((minDist - dist) / minDist) * 4.2;
          e.vel.x += (dx / dist) * rep * dt;
          e.vel.z += (dz / dist) * rep * dt;
        }
      }

      // Clamp speed
      const maxSpd = e.baseSpeed * (isTargetedSoon ? 0.35 : 1.5);
      const curSpd = Math.hypot(e.vel.x, e.vel.z);
      if (curSpd > maxSpd && curSpd > 0.001) {
        e.vel.x = (e.vel.x / curSpd) * maxSpd;
        e.vel.z = (e.vel.z / curSpd) * maxSpd;
      }

      e.pos.x += e.vel.x * speedMult * dt;
      e.pos.z += e.vel.z * speedMult * dt;

      // Tank wall bounce
      const limX = TANK.PLAY_X - 0.5;
      const limZ = TANK.PLAY_Z - 0.5;
      if (e.pos.x > limX) { e.pos.x = limX; e.vel.x = -Math.abs(e.vel.x); }
      if (e.pos.x < -limX) { e.pos.x = -limX; e.vel.x = Math.abs(e.vel.x); }
      if (e.pos.z > limZ) { e.pos.z = limZ; e.vel.z = -Math.abs(e.vel.z); }
      if (e.pos.z < -limZ) { e.pos.z = -limZ; e.vel.z = Math.abs(e.vel.z); }

      const bobY =
        e.type === 'prawn'
          ? Math.sin(time * 2.8 + e.phaseOffset) * 0.14
          : e.type === 'clam'
          ? Math.max(0, Math.sin(time * 3.1 + e.phaseOffset) - 0.7) * 0.75
          : 0;

      e.model.group.position.set(e.pos.x, e.baseY + bobY, e.pos.z);

      // Crabs walk sideways!
      if (curSpd > 0.08) {
        const heading = Math.atan2(e.vel.x, e.vel.z);
        e.model.group.rotation.y = e.type === 'crab' ? heading + Math.PI / 2 : heading;
      }

      e.model.anim.update(dt, time, {
        speed: curSpd * speedMult,
        isPanicked: activeWarnings.length > 0 && isTargetedSoon,
        phaseOffset: e.phaseOffset,
      });
    }

    // Update scooped critters wiggling inside net/tongs & flying into catch basket
    for (let i = 0; i < this.entities.length; i++) {
      const e = this.entities[i];
      if (e.state === 'SCOOPED') {
        e.scoopTimer += dt;
        e.model.anim.update(dt, time, { isStruggling: true, phaseOffset: e.phaseOffset });
        e.model.group.rotation.z = Math.sin(time * 24 + e.phaseOffset) * 0.35;
        if (e.scoopTimer > 0.62) {
          // Toss from net world position into right-side green basket!
          const worldPos = new THREE.Vector3();
          e.model.group.getWorldPosition(worldPos);
          this.scene.add(e.model.group);
          e.model.group.position.copy(worldPos);
          e.flyStart.copy(worldPos);
          const slot = this.basketCount++;
          const col = slot % 3;
          const row = Math.floor(slot / 3) % 3;
          const layer = Math.floor(slot / 9);
          e.flyTarget.set(
            this.catchBasket.position.x + (col - 1) * 0.56 + (Math.random() - 0.5) * 0.14,
            this.catchBasket.position.y + 0.25 + layer * 0.34,
            this.catchBasket.position.z + (row - 1) * 0.64 + (Math.random() - 0.5) * 0.14
          );
          e.flyT = 0;
          e.state = 'FLYING_TO_BASKET';
        }
      } else if (e.state === 'FLYING_TO_BASKET') {
        e.flyT += dt * 1.95;
        const t = Math.min(1, e.flyT);
        e.model.group.position.lerpVectors(e.flyStart, e.flyTarget, t);
        e.model.group.position.y += Math.sin(t * Math.PI) * 3.1;
        e.model.group.rotation.x += dt * 8.5;
        e.model.group.rotation.y += dt * 6.0;
        e.model.anim.update(dt, time, { isStruggling: true, phaseOffset: e.phaseOffset });
        if (t >= 1) {
          e.state = 'BASKET';
          e.model.group.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.4);
          e.model.group.scale.setScalar(e.scale * 0.8);
        }
      } else if (e.state === 'BASKET') {
        // Gentle occasional twitch in basket
        e.model.anim.update(dt, time * 0.4, { speed: 0.3, phaseOffset: e.phaseOffset });
      }
    }
  }

  captureInVolume(cx, cz, radius, caughtAnchor, maxCatch = 4) {
    const caught = [];
    const alive = this.getAlive();
    // Sort closest first
    alive.sort((a, b) => Math.hypot(a.pos.x - cx, a.pos.z - cz) - Math.hypot(b.pos.x - cx, b.pos.z - cz));
    for (let i = 0; i < alive.length && caught.length < maxCatch; i++) {
      const e = alive[i];
      const d = Math.hypot(e.pos.x - cx, e.pos.z - cz);
      if (d <= radius * 1.05) {
        this._attachCaught(e, caughtAnchor, caught.length);
        caught.push(e);
      }
    }
    return caught;
  }

  captureInSweep(x, zMin, zMax, halfWidth, caughtAnchor, maxCatch = 5) {
    const caught = [];
    const alive = this.getAlive();
    for (let i = 0; i < alive.length && caught.length < maxCatch; i++) {
      const e = alive[i];
      if (Math.abs(e.pos.x - x) <= halfWidth && e.pos.z >= zMin && e.pos.z <= zMax) {
        this._attachCaught(e, caughtAnchor, caught.length);
        caught.push(e);
      }
    }
    return caught;
  }

  _attachCaught(e, anchor, idx) {
    e.state = 'SCOOPED';
    e.scoopTimer = 0;
    if (anchor) {
      anchor.add(e.model.group);
      e.model.group.position.set(
        Math.cos(idx * 2.1) * 0.35,
        0.05 + idx * 0.14,
        Math.sin(idx * 2.1) * 0.35
      );
      e.model.group.rotation.set(0.2, idx * 1.2, 0);
    }
  }
}
