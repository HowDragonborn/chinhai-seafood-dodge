import * as THREE from 'three';
import { TANK } from '../models/chefAndTank.js';

export class CutsceneDirector {
  constructor(scene, camera, playerModel, dinerSquad, dishStudio, audio, hudCallbacks) {
    this.scene = scene;
    this.camera = camera;
    this.playerModel = playerModel;
    this.squad = dinerSquad;
    this.diners = dinerSquad.diners;
    this.dishStudio = dishStudio;
    this.audio = audio;
    this.cb = hudCallbacks;

    this.mode = null; // null | 'WIN' | 'LOSE'
    this.t = 0;
    this.koHits = [false, false, false, false];
    this.steamFired = false;
    this.resultFired = false;
    this.caughtByDiner = null;

    // 3D confetti burst for Win cutscene
    this.confettiGroup = new THREE.Group();
    this.confettiPieces = [];
    const palette = [0xffd166, 0x06d6a0, 0xef476f, 0x38bdf8, 0xffffff, 0xf97316];
    for (let i = 0; i < 80; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.16),
        new THREE.MeshBasicMaterial({ color: palette[i % palette.length], side: THREE.DoubleSide })
      );
      m.visible = false;
      m.userData = { vel: new THREE.Vector3(), rot: new THREE.Vector3() };
      this.confettiGroup.add(m);
      this.confettiPieces.push(m);
    }
    this.scene.add(this.confettiGroup);

    // KO shockwave ring
    this.shockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.95, 36),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    this.shockwave.visible = false;
    this.scene.add(this.shockwave);

    this.startPlayerPos = new THREE.Vector3();
    this.stats = { elapsed: 0, nearMisses: 0 };
  }

  startWin(stats, skipIntro = false) {
    this.mode = 'WIN';
    this.t = skipIntro ? 2.6 : 0;
    this.koHits = [false, false, false, false];
    this.resultFired = false;
    this.stats = stats;
    this.startPlayerPos.copy(this.playerModel.group.position);
    this.squad.resetAll();
    this.diners.forEach((d) => d.setToolVisible(false));
    this.audio.playWinFanfare();
    if (!skipIntro) {
      this.cb.onShowBanner('全池唯一生還者！爆膏大頭蝦一挑四覺醒！');
    } else {
      this.koHits = [true, true, true, true];
      this._spawnConfetti();
    }
  }

  _spawnConfetti() {
    this.confettiPieces.forEach((p) => {
      p.visible = true;
      p.position.set((Math.random() - 0.5) * 9.5, 5.5 + Math.random() * 2.8, -3.5 + Math.random() * 4.5);
      p.userData.vel.set((Math.random() - 0.5) * 8, 2.5 + Math.random() * 5.2, (Math.random() - 0.5) * 6);
      p.userData.rot.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    });
  }

  startLose(stats, diner, forcedDishIdx = null, skipIntro = false) {
    this.mode = 'LOSE';
    this.t = skipIntro ? 1.85 : 0;
    this.steamFired = skipIntro;
    this.resultFired = false;
    this.stats = stats;
    this.caughtByDiner = diner || this.diners[0];
    this.startPlayerPos.copy(this.playerModel.group.position);

    const dishIdx = forcedDishIdx !== null ? forcedDishIdx : Math.floor(Math.random() * 3);
    this.dishStudio.showDish(dishIdx);
    this.audio.playLoseCooked();

    if (skipIntro) {
      this.cb.onSteamTransition(0);
      this.cb.onHideBanner();
      this.cb.onLoseResult(dishIdx, stats, this.caughtByDiner);
      this.resultFired = true;
    } else {
      this.cb.onShowBanner(`中招啦！被「${this.caughtByDiner.shortName}」撈起！`);
    }
  }

  reset() {
    this.mode = null;
    this.t = 0;
    this.koHits = [false, false, false, false];
    this.steamFired = false;
    this.resultFired = false;
    this.caughtByDiner = null;
    this.shockwave.visible = false;
    this.confettiPieces.forEach((p) => { p.visible = false; });
    this.squad.resetAll();
    this.diners.forEach((d) => d.setToolVisible(true));
    if (this.playerModel.group.parent !== this.scene) {
      this.scene.add(this.playerModel.group);
    }
    this.playerModel.group.scale.setScalar(1.08);
    this.playerModel.group.rotation.set(0, 0, 0);
    this.cb.onHideBanner();
    this.cb.onSteamTransition(0);
    this.cb.onWhiteFlash(0);
  }

  update(dt, time) {
    if (!this.mode) return false;
    this.t += dt;

    if (this.mode === 'WIN') {
      const p = this.playerModel;

      if (this.t < 0.8) {
        // Phase A: Dramatic zoom-in & golden roe awakening aura
        const u = this.t / 0.8;
        p.group.position.lerpVectors(this.startPlayerPos, new THREE.Vector3(0, 1.35, 1.6), u);
        p.group.rotation.set(0, Math.PI, 0);
        p.anim.update(dt, time, { speed: 3, isVictory: true, auraOpacity: u * 0.9 });
        this.camera.position.lerp(new THREE.Vector3(0, 4.4, 7.6), dt * 4.5);
        this.camera.lookAt(0, 2.4, -0.5);
      } else if (this.t < 1.85) {
        // Phase B: Torpedo Z-dash sweeping ALL 4 diners left -> right!
        const u = (this.t - 0.8) / 1.05;
        const idxFloat = u * 4;
        const x = THREE.MathUtils.lerp(-5.2, 5.2, u);
        const y = 5.4 + Math.sin(u * Math.PI * 4) * 0.55;
        const z = -5.4 + Math.sin(u * Math.PI) * 0.6;
        p.group.position.set(x, y, z);
        p.group.rotation.set(0.2, Math.PI / 2, 0);
        p.anim.update(dt, time, { speed: 9, isDashing: true, auraOpacity: 0.9 });

        this.diners.forEach((d, i) => {
          if (idxFloat >= i + 0.45) {
            if (!this.koHits[i]) {
              this.koHits[i] = true;
              this.shockwave.position.set(d.baseX, 5.6, -5.6);
              this.shockwave.visible = true;
              this.shockwave.scale.setScalar(0.8);
              this.shockwave.material.opacity = 1;
              this.cb.onWhiteFlash(0.45);
            }
            const ku = Math.min(1, (this.t - (0.8 + ((i + 0.45) / 4) * 1.05)) / 0.55);
            this._animateDinerKO(d, i, ku, time);
          } else {
            d.setMood(4, 1);
          }
        });
        this.cb.onWhiteFlash(Math.max(0, 0.45 - ((this.t * 4) % 1) * 0.4));
        this.camera.position.lerp(new THREE.Vector3(0, 5.8, 12.8), dt * 4);
        this.camera.lookAt(0, 4.8, -4.5);
      } else {
        // Phase C: All 4 diners knocked dizzy with flying props + hero prawn on tank rim!
        if (this.confettiPieces[0] && !this.confettiPieces[0].visible) {
          this._spawnConfetti();
          this.cb.onHideBanner();
        }
        const u = this.t - 1.85;
        this.cb.onWhiteFlash(Math.max(0, 0.45 - u * 3));
        this.shockwave.scale.setScalar(1 + Math.min(1, u / 0.5) * 9);
        this.shockwave.material.opacity = Math.max(0, (1 - Math.min(1, u / 0.5)) * 0.8);

        this.diners.forEach((d, i) => {
          this._animateDinerKO(d, i, Math.min(1, 0.8 + u * 0.8), time, u);
        });

        // Hero prawn lands proudly on front rim facing camera with raised royal-blue claws!
        const land = Math.min(1, u / 0.65);
        p.group.position.lerpVectors(new THREE.Vector3(4.2, 5.4, -5.2), new THREE.Vector3(0, TANK.RIM_Y + 0.48, TANK.D / 2 - 0.12), land);
        p.group.position.y += Math.sin(land * Math.PI) * 1.8;
        p.group.scale.setScalar(1.32);
        p.group.rotation.set(0, 0.1 * Math.sin(time * 3), 0);
        p.anim.update(dt, time, { isVictory: true, auraOpacity: 0.0 });

        this.confettiPieces.forEach((c) => {
          c.userData.vel.y -= 6.2 * dt;
          c.position.addScaledVector(c.userData.vel, dt);
          c.rotation.x += c.userData.rot.x * dt;
          c.rotation.y += c.userData.rot.y * dt;
          if (c.position.y < -1.0) {
            c.position.y = 8.4;
            c.userData.vel.y = 1.5;
          }
        });

        this.camera.position.lerp(new THREE.Vector3(Math.sin(u * 0.35) * 0.6, 6.2, 15.6), dt * 3.8);
        this.camera.lookAt(0, 4.2, -3.6);

        if (!this.resultFired && u >= 0.75) {
          this.resultFired = true;
          this.cb.onWinResult(this.stats);
        }
      }
      return true;
    }

    if (this.mode === 'LOSE') {
      if (this.t < 1.05) {
        const u = this.t / 1.05;
        this.playerModel.group.position.set(
          this.startPlayerPos.x,
          THREE.MathUtils.lerp(this.startPlayerPos.y, TANK.WATER_Y + 3.2, u),
          this.startPlayerPos.z
        );
        this.playerModel.group.rotation.z = Math.sin(time * 28) * 0.35;
        this.playerModel.anim.update(dt, time, { isStruggling: true, isPanicked: true });

        const catcher = this.caughtByDiner;
        if (catcher) {
          catcher.setMood(4, 1);
          catcher.setToolVisible(true);
          catcher.setPose({ x: THREE.MathUtils.lerp(catcher.baseX, this.startPlayerPos.x, 0.45), leanForward: 0.14 - u * 0.18, twistY: 0 });
          catcher.syncTool(this.playerModel.group.position, 0.05);
        }
        // Other 3 diners turn enviously watching the catch!
        this.diners.forEach((d, i) => {
          if (d !== catcher) {
            d.setMood(2, 0);
            d.parts.headPivot.rotation.y = Math.max(-0.5, Math.min(0.5, (this.startPlayerPos.x - d.baseX) * 0.14));
            d.syncTool(new THREE.Vector3(d.baseX, d.toolType === 'tongs' ? 3.2 : 4.0, d.toolType === 'tongs' ? -2.4 : -2.05), 0.55);
          }
        });
        const shake = Math.max(0, 0.28 - u * 0.22);
        this.camera.position.set((Math.random() - 0.5) * shake, 8.6, 14.8);
        this.camera.lookAt(this.playerModel.group.position.x * 0.25, 4.0, -2.0);
      } else if (this.t < 1.45) {
        const u = (this.t - 1.05) / 0.4;
        this.cb.onSteamTransition(u);
      } else {
        if (!this.steamFired) {
          this.steamFired = true;
          this.cb.onHideBanner();
        }
        const fade = Math.max(0, 1 - (this.t - 1.45) / 0.55);
        this.cb.onSteamTransition(fade);

        const orb = (this.t - 1.45) * 0.32;
        this.camera.position.set(
          60 + Math.sin(orb) * 7.6,
          4.8 + Math.sin(orb * 0.7) * 0.25,
          Math.cos(orb) * 7.6
        );
        this.camera.lookAt(60, -0.35, 0);
        this.dishStudio.update(dt, time);

        if (!this.resultFired && this.t > 1.85) {
          this.resultFired = true;
          this.cb.onLoseResult(this.dishStudio.getDishIndex(), this.stats, this.caughtByDiner);
        }
      }
      return true;
    }

    return false;
  }

  _animateDinerKO(d, idx, ku, time, extraT = 0) {
    d.setPose({
      x: d.baseX,
      leanForward: -ku * 0.22,
      twistY: Math.sin(idx * 2.1) * ku * 0.28,
      bobY: Math.sin(ku * Math.PI) * 0.32,
    });
    d.parts.headPivot.rotation.x = -ku * 0.1;
    d.parts.activeArm.shoulder.rotation.x = -1.75 + Math.sin(time * 8 + idx) * 0.14;
    d.parts.offArm.shoulder.rotation.x = -1.6 - Math.sin(time * 8 + idx) * 0.14;
    d.setKO(true, time + idx * 0.5);

    // Launch each diner's signature prop spinning overhead (eco bag / gold chain / LIVE phone / headphones)!
    if (d.flyingProp) {
      const ft = Math.min(1.15, ku + extraT * 0.18);
      const base = d.flyingPropOrigin;
      const sideDir = idx % 2 === 0 ? -1 : 1;
      d.flyingProp.position.set(
        base.x + sideDir * ft * 1.15,
        Math.min(8.6, base.y + ft * 2.4 + Math.sin(time * 3.5 + idx) * 0.18),
        base.z + ft * 0.45
      );
      d.flyingProp.rotation.z = sideDir * (time * 3.6 + idx);
      d.flyingProp.rotation.x = Math.sin(time * 2.8 + idx) * 0.9;
    }
  }
}
