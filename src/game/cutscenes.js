import * as THREE from 'three';
import { TANK } from '../models/chefAndTank.js';

export class CutsceneDirector {
  constructor(scene, camera, playerModel, chef, dishStudio, audio, hudCallbacks) {
    this.scene = scene;
    this.camera = camera;
    this.playerModel = playerModel;
    this.chef = chef;
    this.dishStudio = dishStudio;
    this.audio = audio;
    this.cb = hudCallbacks; // { onShowBanner, onHideBanner, onWhiteFlash, onSteamTransition, onWinResult, onLoseResult }

    this.mode = null; // null | 'WIN' | 'LOSE'
    this.t = 0;
    this.koFired = false;
    this.steamFired = false;
    this.resultFired = false;
    this.caughtTool = null;

    // 3D confetti burst for Win cutscene
    this.confettiGroup = new THREE.Group();
    this.confettiPieces = [];
    const palette = [0xffd166, 0x06d6a0, 0xef476f, 0x38bdf8, 0xffffff, 0xf97316];
    for (let i = 0; i < 70; i++) {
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
      new THREE.RingGeometry(0.6, 1.0, 36),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    this.shockwave.visible = false;
    this.scene.add(this.shockwave);

    this.startPlayerPos = new THREE.Vector3();
    this.stats = { elapsed: 0, nearMisses: 0 };
  }

  startWin(stats, skipIntro = false) {
    this.mode = 'WIN';
    this.t = skipIntro ? 2.4 : 0;
    this.koFired = false;
    this.resultFired = false;
    this.stats = stats;
    this.startPlayerPos.copy(this.playerModel.group.position);
    this.chef.reset();
    this.audio.playWinFanfare();
    if (!skipIntro) {
      this.cb.onShowBanner('全池唯一生還者！爆膏大頭蝦覺醒！');
    } else {
      this._triggerKOEffects();
    }
  }

  _triggerKOEffects() {
    this.koFired = true;
    this.shockwave.position.set(0, 6.2, -5.6);
    this.shockwave.visible = true;
    this.shockwave.scale.setScalar(0.5);
    this.shockwave.material.opacity = 1;

    this.confettiPieces.forEach((p) => {
      p.visible = true;
      p.position.set((Math.random() - 0.5) * 4.5, 5.5 + Math.random() * 2.5, -2.5 + Math.random() * 4.0);
      p.userData.vel.set((Math.random() - 0.5) * 8, 3 + Math.random() * 5.5, (Math.random() - 0.5) * 6);
      p.userData.rot.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    });
  }

  startLose(stats, tool, forcedDishIdx = null, skipIntro = false) {
    this.mode = 'LOSE';
    this.t = skipIntro ? 1.8 : 0;
    this.steamFired = skipIntro;
    this.resultFired = false;
    this.stats = stats;
    this.caughtTool = tool;
    this.startPlayerPos.copy(this.playerModel.group.position);

    const dishIdx = forcedDishIdx !== null ? forcedDishIdx : Math.floor(Math.random() * 3);
    this.dishStudio.showDish(dishIdx);
    this.audio.playLoseCooked();

    if (skipIntro) {
      this.cb.onSteamTransition(0);
      this.cb.onHideBanner();
      this.cb.onLoseResult(dishIdx, stats);
      this.resultFired = true;
    } else {
      this.cb.onShowBanner('中招啦！被大廚撈起！');
    }
  }

  reset() {
    this.mode = null;
    this.t = 0;
    this.koFired = false;
    this.steamFired = false;
    this.resultFired = false;
    this.shockwave.visible = false;
    this.confettiPieces.forEach((p) => { p.visible = false; });
    this.chef.reset();
    this.chef.setKO(false, 0);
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
      const chef = this.chef;

      if (this.t < 0.85) {
        // Phase A: Dramatic zoom-in & golden roe awakening aura
        const u = this.t / 0.85;
        p.group.position.lerpVectors(this.startPlayerPos, new THREE.Vector3(0, 1.35, 1.8), u);
        p.group.rotation.set(0, Math.PI, 0); // face chef (-Z)
        p.anim.update(dt, time, { speed: 3, isVictory: true, auraOpacity: u * 0.95 });
        this.camera.position.lerp(new THREE.Vector3(0.4, 4.2, 6.8), dt * 4.5);
        this.camera.lookAt(0, 2.2, 0.2);
      } else if (this.t < 1.65) {
        // Phase B: Torpedo rocket launch from water straight at Chef's face!
        const u = (this.t - 0.85) / 0.8;
        const ease = u * u;
        p.group.position.lerpVectors(new THREE.Vector3(0, 1.35, 1.8), new THREE.Vector3(0, 6.1, -5.75), ease);
        p.group.position.y += Math.sin(u * Math.PI) * 1.4;
        p.group.rotation.set(0.25, Math.PI, 0);
        p.anim.update(dt, time, { speed: 8, isDashing: true, auraOpacity: 0.95 });

        chef.parts.headPivot.rotation.x = -0.15;
        chef.parts.mouth.scale.y = 1.05;
        chef.parts.rightArm.shoulder.rotation.x = -2.2;
        chef.parts.leftArm.shoulder.rotation.x = -2.2;

        this.camera.position.lerp(new THREE.Vector3(3.6, 5.2, 5.2), dt * 4);
        this.camera.lookAt(0, 4.8, -4.5);
      } else {
        // Phase C: KO impact -> flying hat -> stunned X_X chef + hero prawn on tank rim!
        if (!this.koFired) {
          this._triggerKOEffects();
          this.cb.onWhiteFlash(0.95);
          this.cb.onHideBanner();
        }
        const u = this.t - 1.65;
        this.cb.onWhiteFlash(Math.max(0, 0.95 - u * 3.8));

        // Shockwave expansion
        const sw = Math.min(1, u / 0.55);
        this.shockwave.scale.setScalar(0.5 + sw * 8.5);
        this.shockwave.material.opacity = Math.max(0, (1 - sw) * 0.95);

        // Chef recoils back dizzy with spinning hat (kept well forward of back wall & clearly visible!)
        const fall = Math.min(1, u / 0.65);
        chef.parts.bodyRoot.rotation.x = -fall * 0.22;
        chef.parts.bodyRoot.position.z = -fall * 0.35;
        chef.parts.bodyRoot.position.y = Math.sin(fall * Math.PI) * 0.3;
        chef.parts.headPivot.rotation.x = -fall * 0.08;
        chef.parts.rightArm.shoulder.rotation.x = -1.9 + Math.sin(time * 8) * 0.12;
        chef.parts.leftArm.shoulder.rotation.x = -1.8 - Math.sin(time * 8) * 0.12;
        chef.setKO(true, time);

        // Chef hat flies high and tumbles away visibly in upper right
        const hatT = Math.min(1.4, u);
        chef.parts.chefHat.position.set(
          Math.min(4.6, hatT * 3.1),
          7.15 + hatT * 4.4 - 3.3 * hatT * hatT,
          -hatT * 0.8
        );
        chef.parts.chefHat.position.y = Math.max(5.6, chef.parts.chefHat.position.y);
        chef.parts.chefHat.rotation.z = -hatT * 5.2;
        chef.parts.chefHat.rotation.x = hatT * 3.1;

        // Hero prawn stands proudly ABOVE the front rim facing camera with raised blue claws!
        const land = Math.min(1, u / 0.65);
        p.group.position.lerpVectors(new THREE.Vector3(0, 6.1, -5.75), new THREE.Vector3(-0.35, TANK.RIM_Y + 0.48, TANK.D / 2 - 0.12), land);
        p.group.position.y += Math.sin(land * Math.PI) * 1.9;
        p.group.scale.setScalar(1.32);
        p.group.rotation.set(0, 0.1 * Math.sin(time * 3), 0);
        p.anim.update(dt, time, { isVictory: true, auraOpacity: 0.0 });

        // Confetti physics
        this.confettiPieces.forEach((c) => {
          c.userData.vel.y -= 6.5 * dt;
          c.position.addScaledVector(c.userData.vel, dt);
          c.rotation.x += c.userData.rot.x * dt;
          c.rotation.y += c.userData.rot.y * dt;
          if (c.position.y < -1.0) {
            c.position.y = 8.2;
            c.userData.vel.y = 1.5;
          }
        });

        // Camera framing: hero prawn + dizzy KO chef + gold stars + all 3 neon signs cleanly above card!
        const shake = Math.max(0, 0.55 - u * 1.1);
        const sx = (Math.random() - 0.5) * shake;
        const sy = (Math.random() - 0.5) * shake;
        this.camera.position.lerp(new THREE.Vector3(Math.sin(u * 0.4) * 0.8 + sx, 5.9 + sy, 14.2), dt * 3.8);
        this.camera.lookAt(0, 4.1, -3.6);

        if (!this.resultFired && u >= 1.25) {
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
        if (this.caughtTool) {
          this.caughtTool.group.visible = true;
          this.caughtTool.group.position.copy(this.playerModel.group.position);
        }
        const shake = Math.max(0, 0.3 - u * 0.25);
        this.camera.position.set((Math.random() - 0.5) * shake, 7.6, 12.2);
        this.camera.lookAt(this.playerModel.group.position.x * 0.5, 3.6, this.playerModel.group.position.z * 0.3);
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

        // Orbit smoothly around 3D cooked dish studio at (60, 0, 0), framed clearly ABOVE lose card!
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
          this.cb.onLoseResult(this.dishStudio.getDishIndex(), this.stats);
        }
      }
      return true;
    }

    return false;
  }
}
