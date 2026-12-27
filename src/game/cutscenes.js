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
    this.koHits = [];
    this.steamFired = false;
    this.resultFired = false;
    this.caughtByDiner = null;

    // 3D confetti burst for Win cutscene
    this.confettiGroup = new THREE.Group();
    this.confettiPieces = [];
    const palette = [0xffd166, 0x06d6a0, 0xef476f, 0x38bdf8, 0xffffff, 0xf97316];
    for (let i = 0; i < 84; i++) {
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
    this.t = skipIntro ? 2.8 : 0;
    this.koHits = this.diners.map(() => false);
    this.resultFired = false;
    this.stats = stats;
    this.startPlayerPos.copy(this.playerModel.group.position);
    this.squad.resetAll();
    this.diners.forEach((d) => d.setToolVisible(false));
    this.audio.playWinFanfare();
    if (!skipIntro) {
      this.cb.onShowBanner('全池唯一生還者！爆膏大頭蝦橫掃 3 面食客！');
    } else {
      this.koHits = this.diners.map(() => true);
      this._spawnConfetti();
      this._triggerPanicBubbles();
    }
  }

  _triggerPanicBubbles() {
    this.squad.triggerLine(this.diners[0], 'panic', '我個環保袋飛走咗呀😭', 6.0);
    this.squad.triggerLine(this.diners[2], 'panic', '救命呀隻蝦打人！！', 6.0);
    this.squad.triggerLine(this.diners[4], 'panic', '左邊全軍覆沒啦！', 6.0);
  }

  _spawnConfetti() {
    this.confettiPieces.forEach((p) => {
      p.visible = true;
      p.position.set((Math.random() - 0.5) * 14.0, 5.5 + Math.random() * 3.0, -3.5 + Math.random() * 5.0);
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
      this.squad.triggerLine(this.caughtByDiner, 'catch', null, 3.0);
      this.cb.onShowBanner(`中招啦！被「${this.caughtByDiner.shortName}」撈起！`);
    }
  }

  reset() {
    this.mode = null;
    this.t = 0;
    this.koHits = [];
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

      if (this.t < 0.75) {
        const u = this.t / 0.75;
        p.group.position.lerpVectors(this.startPlayerPos, new THREE.Vector3(0, 1.35, 1.6), u);
        p.group.rotation.set(0, Math.PI, 0);
        p.anim.update(dt, time, { speed: 3, isVictory: true, auraOpacity: u * 0.9 });
        this.camera.position.lerp(new THREE.Vector3(0, 5.2, 10.2), dt * 4.5);
        this.camera.lookAt(0, 2.5, -0.5);
      } else if (this.t < 1.95) {
        // U-shaped high-speed torpedo sweep: Left -> Top -> Right knocking ALL 8 active diners KO!
        const u = (this.t - 0.75) / 1.2;
        const pts = [
          new THREE.Vector3(-8.0, 5.0, 1.7),
          new THREE.Vector3(-8.0, 5.4, -1.7),
          new THREE.Vector3(-4.5, 5.6, -5.6),
          new THREE.Vector3(0, 5.9, -5.8),
          new THREE.Vector3(4.5, 5.6, -5.6),
          new THREE.Vector3(8.0, 5.4, -1.7),
          new THREE.Vector3(8.0, 5.0, 1.7),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        const pos = curve.getPoint(Math.min(1, u));
        const tang = curve.getTangent(Math.min(0.99, u));
        p.group.position.copy(pos);
        p.group.rotation.y = Math.atan2(tang.x, tang.z);
        p.anim.update(dt, time, { speed: 9, isDashing: true, auraOpacity: 0.9 });

        this.diners.forEach((d, i) => {
          const hitThreshold = (i / Math.max(1, this.diners.length)) * 0.85;
          if (u >= hitThreshold) {
            if (!this.koHits[i]) {
              this.koHits[i] = true;
              this.shockwave.position.set(d.baseX, 5.2, d.baseZ);
              this.shockwave.visible = true;
              this.shockwave.scale.setScalar(0.8);
              this.shockwave.material.opacity = 1;
              this.cb.onWhiteFlash(0.32);
            }
            const ku = Math.min(1, (u - hitThreshold) / 0.25);
            this._animateDinerKO(d, i, ku, time);
          } else {
            d.setMood(4, 1);
          }
        });
        this.cb.onWhiteFlash(Math.max(0, 0.35 - ((this.t * 4.5) % 1) * 0.35));
        this.camera.position.lerp(new THREE.Vector3(0, 9.8, 17.5), dt * 4);
        this.camera.lookAt(0, 3.2, -2.0);
      } else {
        if (this.confettiPieces[0] && !this.confettiPieces[0].visible) {
          this._spawnConfetti();
          this._triggerPanicBubbles();
          this.cb.onHideBanner();
        }
        const u = this.t - 1.95;
        this.cb.onWhiteFlash(Math.max(0, 0.35 - u * 2.5));
        this.shockwave.scale.setScalar(1 + Math.min(1, u / 0.5) * 9);
        this.shockwave.material.opacity = Math.max(0, (1 - Math.min(1, u / 0.5)) * 0.75);

        this.diners.forEach((d, i) => {
          this._animateDinerKO(d, i, Math.min(1, 0.8 + u * 0.8), time, u);
        });

        const land = Math.min(1, u / 0.65);
        p.group.position.lerpVectors(new THREE.Vector3(7.2, 5.0, 1.5), new THREE.Vector3(0, TANK.RIM_Y + 0.45, TANK.D / 2 - 0.12), land);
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
            c.position.y = 8.8;
            c.userData.vel.y = 1.5;
          }
        });

        const aspect = window.innerWidth / Math.max(1, window.innerHeight);
        const targetZ = aspect < 0.85 ? 21.8 : 18.0;
        const targetY = aspect < 0.85 ? 11.4 : 9.4;
        this.camera.position.lerp(new THREE.Vector3(Math.sin(u * 0.3) * 0.6, targetY, targetZ), dt * 3.8);
        this.camera.lookAt(0, 3.6, -2.2);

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
          catcher.setPose({ x: catcher.baseX, z: catcher.baseZ, leanForward: 0.12 - u * 0.18, twistY: 0 });
          catcher.syncTool(this.playerModel.group.position, 0.05);
        }
        const shake = Math.max(0, 0.28 - u * 0.22);
        this.camera.position.set((Math.random() - 0.5) * shake, 10.6, 17.6);
        this.camera.lookAt(this.playerModel.group.position.x * 0.25, 3.2, -1.6);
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
      z: d.baseZ,
      leanForward: -ku * 0.24,
      twistY: Math.sin(idx * 2.1) * ku * 0.25,
      bobY: Math.sin(ku * Math.PI) * 0.28,
    });
    d.parts.headPivot.rotation.x = -ku * 0.08;
    d.parts.activeArm.shoulder.rotation.x = -1.7 + Math.sin(time * 8 + idx) * 0.14;
    d.parts.offArm.shoulder.rotation.x = -1.55 - Math.sin(time * 8 + idx) * 0.14;
    d.setKO(true, time + idx * 0.5);

    if (d.flyingProp) {
      const ft = Math.min(1.15, ku + extraT * 0.18);
      const base = d.flyingPropOrigin;
      const sideDir = idx % 2 === 0 ? -1 : 1;
      d.flyingProp.position.set(
        base.x + sideDir * ft * 0.9,
        Math.min(8.2, base.y + ft * 2.2 + Math.sin(time * 3.5 + idx) * 0.16),
        base.z + ft * 0.35
      );
      d.flyingProp.rotation.z = sideDir * (time * 3.4 + idx);
      d.flyingProp.rotation.x = Math.sin(time * 2.6 + idx) * 0.85;
    }
  }
}
