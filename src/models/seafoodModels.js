import * as THREE from 'three';

// Shared helper to create glossy seafood materials cleanly
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.3,
    metalness: opts.metalness ?? 0.08,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  });
}

/**
 * 爆膏大頭蝦 (Giant Freshwater Prawn / Macrobrachium rosenbergii)
 * Forward axis: +Z. Total length ~1.45 units.
 */
export function createGiantPrawn({ isPlayer = false, isCooked = false } = {}) {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);

  // Palette
  const shellMain = isCooked
    ? mat(0xf2441d, { roughness: 0.22, metalness: 0.06, emissive: 0x3b0800, emissiveIntensity: 0.16 })
    : mat(isPlayer ? 0x26b2a3 : 0x249a8e, {
        roughness: 0.26,
        metalness: 0.08,
        transparent: true,
        opacity: 0.87,
        emissive: isPlayer ? 0x0c4f49 : 0x052825,
        emissiveIntensity: isPlayer ? 0.35 : 0.15,
      });

  const shellSeg = isCooked
    ? mat(0xff6629, { roughness: 0.22, metalness: 0.05 })
    : mat(isPlayer ? 0x56d1c0 : 0x4db8aa, { roughness: 0.28, metalness: 0.06 });

  const bellyMeat = mat(isCooked ? 0xfff3e0 : 0x9ce3d6, { roughness: 0.35, metalness: 0.02 });
  const roeMat = mat(isCooked ? 0xff7700 : 0xff9f1c, {
    roughness: 0.22,
    emissive: isCooked ? 0xff4500 : 0xff7b00,
    emissiveIntensity: isCooked ? 0.45 : 0.72,
  });

  const clawBlue = isCooked
    ? mat(0xe03a16, { roughness: 0.24, metalness: 0.08 })
    : mat(isPlayer ? 0x2186f5 : 0x1d75d8, {
        roughness: 0.24,
        metalness: 0.18,
        emissive: isPlayer ? 0x0a397a : 0x051c3d,
        emissiveIntensity: 0.28,
      });

  const clawTip = isCooked
    ? mat(0xff9b54, { roughness: 0.25 })
    : mat(0x6bb8ff, { roughness: 0.26, metalness: 0.12 });

  const goldJoint = mat(isCooked ? 0xffb347 : 0xf5b82e, { roughness: 0.28, metalness: 0.35 });
  const eyeMat = mat(0x11161c, { roughness: 0.06, metalness: 0.25 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const antennaMat = mat(isCooked ? 0xf97316 : 0xe05d38, { roughness: 0.38 });
  const legMat = mat(isCooked ? 0xf97316 : 0x2da39a, { roughness: 0.36 });

  // Player cyan-gold locator ring on floor
  let playerRing = null;
  if (isPlayer && !isCooked) {
    const ringGeo = new THREE.RingGeometry(0.58, 0.74, 36);
    ringGeo.rotateX(-Math.PI / 2);
    playerRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38f9d7,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    playerRing.position.y = 0.04;
    group.add(playerRing);

    const innerGeo = new THREE.RingGeometry(0.46, 0.52, 36);
    innerGeo.rotateX(-Math.PI / 2);
    const innerRing = new THREE.Mesh(
      innerGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
      })
    );
    innerRing.position.y = 0.05;
    playerRing.add(innerRing);
  }

  // Body pivot for bob/tilt
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Carapace (head-thorax)
  const carapaceGeo = new THREE.SphereGeometry(0.32, 18, 14);
  const carapace = new THREE.Mesh(carapaceGeo, shellMain);
  carapace.scale.set(0.95, 0.85, 1.55);
  carapace.position.set(0, 0.34, 0.22);
  carapace.castShadow = true;
  bodyPivot.add(carapace);

  // Glowing roe core inside translucent carapace ("爆膏")
  const roeCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), roeMat);
  roeCore.scale.set(0.85, 0.65, 1.15);
  roeCore.position.set(0, 0.38, 0.26);
  bodyPivot.add(roeCore);

  // Dorsal gold ridge line on carapace
  const ridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.42, 4, 8), goldJoint);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, 0.58, 0.24);
  bodyPivot.add(ridge);

  // Rostrum (蝦槍) + 3 serrated teeth on top
  const rostrum = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), shellSeg);
  rostrum.rotation.x = Math.PI / 2 - 0.14;
  rostrum.position.set(0, 0.46, 0.78);
  rostrum.castShadow = true;
  bodyPivot.add(rostrum);
  for (let i = 0; i < 3; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 4), goldJoint);
    tooth.position.set(0, 0.505 + i * 0.008, 0.64 + i * 0.09);
    tooth.rotation.x = 0.22;
    bodyPivot.add(tooth);
  }

  // Expressive Eyes on stalks
  const makeEye = (side) => {
    const stalk = new THREE.Group();
    stalk.position.set(side * 0.16, 0.46, 0.51);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.11, 8), shellSeg);
    stem.rotation.z = -side * 0.45;
    stem.rotation.x = 0.45;
    stem.position.set(side * 0.025, 0.02, 0.03);
    stalk.add(stem);

    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), eyeMat);
    ball.position.set(side * 0.04, 0.04, 0.05);
    stalk.add(ball);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), glintMat);
    glint.position.set(side * 0.065, 0.08, 0.13);
    stalk.add(glint);

    const glint2 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), glintMat);
    glint2.position.set(side * 0.02, 0.03, 0.14);
    stalk.add(glint2);

    bodyPivot.add(stalk);
    return stalk;
  };
  const leftEye = makeEye(1);
  const rightEye = makeEye(-1);

  // Expressive eyebrows + sweat drop (player only)
  const brows = [];
  let sweatDrop = null;
  if (isPlayer && !isCooked) {
    const browMat = mat(0x181c24, { roughness: 0.4 });
    [1, -1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.03), browMat);
      brow.position.set(side * 0.2, 0.62, 0.62);
      brow.rotation.z = -side * 0.22;
      bodyPivot.add(brow);
      brows.push({ mesh: brow, side });
    });

    sweatDrop = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.16, 10),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 })
    );
    sweatDrop.position.set(-0.34, 0.72, 0.48);
    sweatDrop.rotation.z = 0.25;
    sweatDrop.visible = false;
    bodyPivot.add(sweatDrop);
  }

  // Long graceful antennae (蝦鬚)
  const makeAntenna = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.15, 0.42, 0.62);
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.28, 0.16, 0.34),
      new THREE.Vector3(side * 0.56, 0.26, -0.02),
      new THREE.Vector3(side * 0.78, 0.20, -0.58),
      new THREE.Vector3(side * 0.92, 0.12, -1.08),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.016, 6, false), antennaMat);
    pivot.add(tube);

    // Secondary shorter inner feeler
    const pts2 = [
      new THREE.Vector3(0, -0.03, 0),
      new THREE.Vector3(side * 0.16, 0.02, 0.38),
      new THREE.Vector3(side * 0.24, -0.04, 0.62),
    ];
    const feeler = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts2), 10, 0.01, 5, false),
      antennaMat
    );
    pivot.add(feeler);
    bodyPivot.add(pivot);
    return pivot;
  };
  const leftAntenna = makeAntenna(1);
  const rightAntenna = makeAntenna(-1);

  // Signature Long Royal-Blue Chelipeds (長螯鉗)
  const makeClawArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.26, 0.42);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.30, 5, 8), clawBlue);
    upperArm.rotation.x = Math.PI / 2 - 0.18;
    upperArm.rotation.z = -side * 0.28;
    upperArm.position.set(side * 0.06, -0.03, 0.16);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), goldJoint);
    elbowJoint.position.set(side * 0.13, -0.06, 0.33);
    shoulder.add(elbowJoint);

    const forearmPivot = new THREE.Group();
    forearmPivot.position.copy(elbowJoint.position);
    shoulder.add(forearmPivot);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.34, 5, 8), clawBlue);
    forearm.rotation.x = Math.PI / 2;
    forearm.rotation.z = side * 0.14;
    forearm.position.set(-side * 0.02, 0.0, 0.20);
    forearm.castShadow = true;
    forearmPivot.add(forearm);

    const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), goldJoint);
    wristJoint.position.set(-side * 0.05, 0.0, 0.39);
    forearmPivot.add(wristJoint);

    const hand = new THREE.Group();
    hand.position.copy(wristJoint.position);
    forearmPivot.add(hand);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), clawBlue);
    palm.scale.set(0.85, 0.72, 1.45);
    palm.position.set(0, 0, 0.08);
    palm.castShadow = true;
    hand.add(palm);

    const clawUpper = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.26, 6), clawTip);
    clawUpper.rotation.x = Math.PI / 2 - 0.18;
    clawUpper.position.set(0, 0.036, 0.23);
    hand.add(clawUpper);

    const clawLower = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.23, 6), clawTip);
    clawLower.rotation.x = Math.PI / 2 + 0.22;
    clawLower.position.set(0, -0.034, 0.21);
    hand.add(clawLower);

    bodyPivot.add(shoulder);
    return { shoulder, forearmPivot, clawUpper, clawLower, side };
  };
  const leftClawArm = makeClawArm(1);
  const rightClawArm = makeClawArm(-1);

  // 4 pairs of walking legs (步足)
  const legs = [];
  for (let i = 0; i < 4; i++) {
    [1, -1].forEach((side) => {
      const lp = new THREE.Group();
      lp.position.set(side * 0.21, 0.21, 0.34 - i * 0.15);
      const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.012, 0.22, 6), legMat);
      seg1.rotation.z = -side * 0.95;
      seg1.position.set(side * 0.09, -0.06, 0);
      lp.add(seg1);

      const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.2, 6), legMat);
      seg2.rotation.z = side * 0.35;
      seg2.position.set(side * 0.18, -0.19, 0.02);
      lp.add(seg2);

      bodyPivot.add(lp);
      legs.push({ pivot: lp, idx: i, side });
    });
  }

  // 5 Articulated Tail Segments (向 -Z 延伸，熟蝦捲成誘人 C 字形)
  const tailSegments = [];
  let parent = bodyPivot;
  const segSpecs = [
    { rTop: 0.23, rBot: 0.20, len: 0.21, pos: [0, 0.33, -0.18] },
    { rTop: 0.20, rBot: 0.17, len: 0.19, pos: [0, -0.02, -0.17] },
    { rTop: 0.17, rBot: 0.14, len: 0.18, pos: [0, -0.02, -0.16] },
    { rTop: 0.14, rBot: 0.11, len: 0.16, pos: [0, -0.015, -0.15] },
    { rTop: 0.11, rBot: 0.08, len: 0.14, pos: [0, -0.01, -0.13] },
  ];

  segSpecs.forEach((sp, i) => {
    const segPivot = new THREE.Group();
    segPivot.position.set(sp.pos[0], sp.pos[1], sp.pos[2]);

    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(sp.rBot, sp.rTop, sp.len, 14),
      i % 2 === 0 ? shellSeg : shellMain
    );
    shell.rotation.x = Math.PI / 2;
    shell.scale.set(1.0, 1.0, 0.88);
    shell.position.set(0, 0, -sp.len * 0.42);
    shell.castShadow = true;
    segPivot.add(shell);

    // Subtle cream band showing sweet meat between segments
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(sp.rBot * 0.9, isCooked ? 0.026 : 0.016, 6, 14),
      bellyMeat
    );
    band.position.set(0, -0.01, -sp.len * 0.82);
    band.scale.set(1.0, 0.82, 1.0);
    segPivot.add(band);

    // Tail base curl for cooked shrimp C-shape
    if (isCooked) {
      segPivot.rotation.x = 0.46 + i * 0.04;
    }

    parent.add(segPivot);
    tailSegments.push(segPivot);
    parent = segPivot;
  });

  // 5-blade fan tail (尾扇)
  const tailFan = new THREE.Group();
  tailFan.position.set(0, 0, -0.14);
  for (let b = -2; b <= 2; b++) {
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(b === 0 ? 0.068 : 0.078, b === 0 ? 0.25 : 0.28, 6),
      b % 2 === 0 ? goldJoint : shellSeg
    );
    blade.scale.set(1.0, 1.0, 0.25);
    blade.rotation.x = -Math.PI / 2;
    blade.rotation.z = b * 0.34;
    blade.position.set(Math.sin(b * 0.34) * 0.14, 0, -Math.cos(b * 0.34) * 0.13);
    tailFan.add(blade);
  }
  parent.add(tailFan);

  // Subtle roe-awakening aura ring (soft golden halo behind/under prawn in Win cutscene)
  const auraMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.055, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.0, depthWrite: false })
  );
  auraMesh.position.set(0, 0.42, -0.35);
  auraMesh.visible = false;
  bodyPivot.add(auraMesh);

  return {
    group,
    parts: { bodyPivot, carapace, roeCore, leftEye, rightEye, leftClawArm, rightClawArm, tailSegments, tailFan, playerRing, auraMesh, sweatDrop },
    anim: {
      update(dt, time, state = {}) {
        const speed = state.speed ?? 1;
        const isDashing = Boolean(state.isDashing);
        const isPanicked = Boolean(state.isPanicked);
        const isVictory = Boolean(state.isVictory);
        const isStruggling = Boolean(state.isStruggling);
        const phaseOff = state.phaseOffset ?? 0;

        if (playerRing) {
          const pulse = 1 + Math.sin(time * (isPanicked ? 12 : 5)) * 0.08;
          playerRing.scale.set(pulse, 1, pulse);
          playerRing.material.color.setHex(isDashing ? 0xffe066 : isPanicked ? 0xff5964 : 0x38f9d7);
        }

        if (isCooked) {
          // Gentle steam-warm shimmer only
          bodyPivot.position.y = Math.sin(time * 2.5 + phaseOff) * 0.012;
          return;
        }

        // Tail flap sine wave
        const tailFreq = isDashing ? 28 : isStruggling ? 30 : 7 + speed * 2.1;
        const tailAmp = isDashing ? 0.36 : isStruggling ? 0.38 : 0.11 + Math.min(0.14, speed * 0.025);
        tailSegments.forEach((seg, idx) => {
          if (isStruggling) {
            seg.rotation.x = Math.sin(time * tailFreq - idx * 0.65) * 0.25 + 0.14;
            seg.rotation.y = Math.cos(time * 22 + idx * 0.5) * 0.18;
          } else {
            seg.rotation.x = Math.sin(time * tailFreq - idx * 0.55) * tailAmp * (idx === 0 ? 0.55 : 1.0);
            seg.rotation.y = Math.cos(time * (tailFreq * 0.5) - idx * 0.35) * 0.04;
          }
        });

        // Body bobbing
        bodyPivot.position.y = Math.sin(time * (isDashing ? 16 : 4.2) + phaseOff) * (isDashing ? 0.05 : 0.035);
        bodyPivot.rotation.x = isDashing ? 0.14 : isVictory ? -0.15 : 0;

        // Antennae trailing wave
        const antFreq = isDashing ? 20 : 5 + speed * 0.9;
        leftAntenna.rotation.y = Math.sin(time * antFreq + phaseOff) * (0.12 + (isDashing ? 0.15 : 0)) - (isDashing ? 0.32 : 0);
        rightAntenna.rotation.y = -Math.sin(time * antFreq + 0.7 + phaseOff) * (0.12 + (isDashing ? 0.15 : 0)) + (isDashing ? 0.32 : 0);

        // Walking legs alternate paddle
        legs.forEach((l) => {
          const swing = Math.sin(time * (isDashing ? 26 : 8 + speed * 2) + l.idx * 0.9 + (l.side > 0 ? 0 : Math.PI));
          l.pivot.rotation.x = swing * 0.36;
        });

        // Long royal-blue claws
        [leftClawArm, rightClawArm].forEach((arm) => {
          if (isVictory) {
            arm.shoulder.rotation.x = -0.95 + Math.sin(time * 10 + arm.side) * 0.16;
            arm.shoulder.rotation.z = arm.side * (0.28 + Math.sin(time * 8) * 0.08);
            arm.forearmPivot.rotation.x = -0.25;
            arm.clawUpper.rotation.x = Math.PI / 2 - 0.38;
            arm.clawLower.rotation.x = Math.PI / 2 + 0.42;
          } else if (isDashing) {
            arm.shoulder.rotation.x = -0.05;
            arm.shoulder.rotation.z = -arm.side * 0.18;
            arm.forearmPivot.rotation.x = 0.0;
            arm.clawUpper.rotation.x = Math.PI / 2 - 0.08;
            arm.clawLower.rotation.x = Math.PI / 2 + 0.08;
          } else {
            const wave = Math.sin(time * 4.5 + arm.side * 1.4 + phaseOff);
            arm.shoulder.rotation.x = wave * 0.09;
            arm.shoulder.rotation.z = arm.side * 0.06;
            arm.forearmPivot.rotation.x = Math.cos(time * 3.8 + arm.side) * 0.06;
            arm.clawUpper.rotation.x = Math.PI / 2 - (0.18 + Math.abs(wave) * 0.14);
            arm.clawLower.rotation.x = Math.PI / 2 + (0.20 + Math.abs(wave) * 0.14);
          }
        });

        // Brows & sweat drop
        if (brows.length > 0) {
          brows.forEach(({ mesh, side }) => {
            mesh.rotation.z = isVictory
              ? -side * 0.38
              : isPanicked
              ? side * 0.42
              : isDashing
              ? -side * 0.45
              : -side * 0.16;
            mesh.position.y = isPanicked ? 0.655 : 0.62;
          });
        }
        if (sweatDrop) {
          sweatDrop.visible = isPanicked;
          if (isPanicked) {
            sweatDrop.position.y = 0.72 + Math.sin(time * 18) * 0.04;
          }
        }
        if (auraMesh && state.auraOpacity !== undefined) {
          auraMesh.material.opacity = state.auraOpacity;
          auraMesh.visible = state.auraOpacity > 0.02;
          auraMesh.rotation.z = time * 4;
          const sc = 1 + Math.sin(time * 14) * 0.12;
          auraMesh.scale.set(sc, sc, 1);
        } else {
          auraMesh.visible = false;
        }
      },
    },
  };
}

/**
 * 三點蟹 (Three-Spot Crab) — ~1.15 wide
 */
export function createThreeSpotCrab() {
  const group = new THREE.Group();
  const shellMat = mat(0x5c8d89, { roughness: 0.35, metalness: 0.08 });
  const rimMat = mat(0xd87c4a, { roughness: 0.35 });
  const spotMat = mat(0x8f1d21, { roughness: 0.3 });
  const clawMat = mat(0xe86f3a, { roughness: 0.28, metalness: 0.08 });
  const legMat = mat(0x6c9f97, { roughness: 0.35 });
  const eyeMat = mat(0x11151b, { roughness: 0.08 });

  const body = new THREE.Group();
  group.add(body);

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.42, 0.24, 6), shellMat);
  shell.scale.set(1.25, 1.0, 0.85);
  shell.position.y = 0.22;
  shell.castShadow = true;
  body.add(shell);

  // Subtle orange rim spines
  [-1, 1].forEach((side) => {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 6), rimMat);
    spine.rotation.z = -side * Math.PI / 2;
    spine.position.set(side * 0.62, 0.22, 0);
    body.add(spine);
  });

  // Iconic 3 dark-red spots on carapace
  [
    [-0.24, 0.345, -0.05],
    [0.24, 0.345, -0.05],
    [0, 0.345, 0.14],
  ].forEach(([x, y, z]) => {
    const spot = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 14), spotMat);
    spot.position.set(x, y, z);
    body.add(spot);
  });

  // Eyes on upright stalks
  [-0.14, 0.14].forEach((x) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.12, 8), rimMat);
    st.position.set(x, 0.36, 0.31);
    body.add(st);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), eyeMat);
    eye.position.set(x, 0.43, 0.32);
    body.add(eye);
  });

  // Front orange pincers
  const claws = [];
  [-1, 1].forEach((side) => {
    const cp = new THREE.Group();
    cp.position.set(side * 0.42, 0.20, 0.28);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.26), clawMat);
    arm.position.set(side * 0.06, 0, 0.1);
    arm.rotation.y = side * 0.35;
    cp.add(arm);
    const pincer = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), clawMat);
    pincer.scale.set(0.85, 0.72, 1.35);
    pincer.position.set(side * 0.08, 0.02, 0.28);
    cp.add(pincer);
    body.add(cp);
    claws.push({ cp, side });
  });

  // 3 jointed legs per side (6 total)
  const legs = [];
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 3; i++) {
      const lp = new THREE.Group();
      lp.position.set(side * 0.48, 0.17, 0.12 - i * 0.18);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.06), legMat);
      upper.position.set(side * 0.12, 0.01, 0);
      upper.rotation.z = side * 0.22;
      lp.add(upper);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.26, 6), rimMat);
      tip.position.set(side * 0.28, -0.09, 0);
      tip.rotation.z = side * 2.55;
      lp.add(tip);
      body.add(lp);
      legs.push({ lp, side, idx: i });
    }
  });

  return {
    group,
    anim: {
      update(_dt, time, state = {}) {
        const freq = state.isStruggling ? 24 : 8 + (state.speed ?? 1) * 1.8;
        legs.forEach(({ lp, side, idx }) => {
          lp.rotation.y = Math.sin(time * freq + idx * 1.4 + side) * 0.28;
          lp.rotation.z = Math.cos(time * freq + idx * 1.2) * 0.14;
        });
        claws.forEach(({ cp, side }) => {
          cp.rotation.x = state.isStruggling ? -0.45 + Math.sin(time * 22 + side) * 0.3 : Math.sin(time * 4 + side) * 0.12;
        });
        body.position.y = Math.abs(Math.sin(time * freq * 0.5)) * 0.025;
      },
    },
  };
}

/**
 * 瀨尿蝦 (Mantis Shrimp) — ~1.35 long
 */
export function createMantisShrimp() {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const armorMat = mat(0x9db574, { roughness: 0.32, metalness: 0.1 });
  const seamMat = mat(0x4c5e3a, { roughness: 0.5 });
  const cyanMat = mat(0x2dd4bf, { roughness: 0.25, emissive: 0x0c4f49, emissiveIntensity: 0.25 });
  const pinkMat = mat(0xec4899, { roughness: 0.25, emissive: 0x5c1138, emissiveIntensity: 0.22 });
  const eyeMat = mat(0x1a1f24, { roughness: 0.12 });

  const segs = [];
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Group();
    const w = 0.28 - Math.abs(i - 2.5) * 0.02;
    const z = 0.42 - i * 0.17;
    sp.position.set(0, 0.22, z);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w * 2, 0.16, 0.16), armorMat);
    plate.castShadow = true;
    sp.add(plate);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(w * 2.04, 0.17, 0.028), seamMat);
    seam.position.z = -0.08;
    sp.add(seam);
    body.add(sp);
    segs.push(sp);
  }

  // Fluorescent cyan + hot-pink mantis tail fan
  const tailFan = new THREE.Group();
  tailFan.position.set(0, 0.2, -0.58);
  [-0.24, -0.1, 0, 0.1, 0.24].forEach((x, i) => {
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.26, 6), i % 2 === 0 ? pinkMat : cyanMat);
    blade.rotation.x = Math.PI / 2;
    blade.scale.set(1.0, 1.0, 0.3);
    blade.position.set(x, 0, -0.1);
    blade.rotation.z = -x * 1.4;
    tailFan.add(blade);
  });
  body.add(tailFan);

  // Folded mantis boxing raptorial claws
  const fistClaws = [];
  [-1, 1].forEach((side) => {
    const fist = new THREE.Group();
    fist.position.set(side * 0.16, 0.18, 0.56);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.24), cyanMat);
    arm.position.set(0, 0.02, 0.12);
    fist.add(arm);
    const club = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), pinkMat);
    club.position.set(0, -0.02, 0.22);
    fist.add(club);
    body.add(fist);
    fistClaws.push({ fist, side });
  });

  // Twin stalked compound eyes
  [-0.1, 0.1].forEach((x) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.025, 0.14, 8), cyanMat);
    st.position.set(x, 0.34, 0.5);
    st.rotation.x = 0.25;
    body.add(st);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), eyeMat);
    e.position.set(x, 0.42, 0.53);
    body.add(e);
  });

  return {
    group,
    anim: {
      update(_dt, time, state = {}) {
        const freq = state.isStruggling ? 28 : 9 + (state.speed ?? 1) * 1.8;
        segs.forEach((sp, i) => {
          sp.position.y = 0.22 + Math.sin(time * freq - i * 0.6) * 0.032;
        });
        tailFan.rotation.x = Math.sin(time * freq) * 0.22;
        fistClaws.forEach(({ fist, side }) => {
          fist.rotation.x = Math.sin(time * 7 + side) * 0.2;
        });
      },
    },
  };
}

/**
 * 生猛鮑魚 (Live Abalone) — ~0.85 long
 */
export function createAbalone() {
  const group = new THREE.Group();
  const shellMat = mat(0x3d4a35, { roughness: 0.48, metalness: 0.08 });
  const holeMat = mat(0x161c12, { roughness: 0.8 });
  const footMat = mat(0xe7d8b1, { roughness: 0.42 });

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.11, 18), footMat);
  foot.scale.set(0.86, 1.0, 1.24);
  foot.position.y = 0.06;
  foot.castShadow = true;
  group.add(foot);

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), shellMat);
  shell.scale.set(0.85, 0.56, 1.22);
  shell.position.y = 0.09;
  shell.castShadow = true;
  group.add(shell);

  // Spiral knob
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), shellMat);
  knob.position.set(0.11, 0.24, -0.2);
  group.add(knob);

  // Row of 5 breathing pores along edge
  for (let i = 0; i < 5; i++) {
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), holeMat);
    hole.rotation.z = Math.PI / 2 - 0.3;
    hole.position.set(-0.2 + i * 0.03, 0.19, 0.24 - i * 0.11);
    group.add(hole);
  }

  return {
    group,
    anim: {
      update(_dt, time, state = {}) {
        const w = 1 + Math.sin(time * (state.isStruggling ? 20 : 4)) * 0.06;
        foot.scale.set(0.86 * w, 1.0, 1.24 / w);
      },
    },
  };
}

/**
 * 沙白蜆 (Manila/White Clam) — ~0.62 wide
 */
export function createClam() {
  const group = new THREE.Group();
  const shellMat = mat(0xede0c8, { roughness: 0.38, metalness: 0.04 });
  const stripeMat = mat(0xcbb394, { roughness: 0.45 });

  const hinge = new THREE.Group();
  hinge.position.set(0, 0.12, -0.14);
  group.add(hinge);

  const upper = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), shellMat);
  upper.scale.set(1.12, 0.52, 0.96);
  upper.position.set(0, 0, 0.14);
  upper.castShadow = true;
  hinge.add(upper);

  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), stripeMat);
  lower.scale.set(1.12, 0.48, 0.96);
  lower.position.set(0, 0.02, 0.14);
  group.add(lower);

  return {
    group,
    anim: {
      update(_dt, time, state = {}) {
        const open = state.isStruggling
          ? 0.25 + Math.abs(Math.sin(time * 22)) * 0.35
          : Math.max(0, Math.sin(time * 3.1)) * 0.18;
        hinge.rotation.x = -open;
      },
    },
  };
}

/**
 * 獨立 3D 港式海鮮料理展示台（位於座標 (60, 0, 0)）
 * 支援 3 款爆笑料理結局：
 *   0 = 白灼爆膏大頭蝦
 *   1 = 千海麻辣鴛鴦打邊爐
 *   2 = 蒜蓉開邊蒸大頭蝦
 */
export function createCookedDishStudio() {
  const studio = new THREE.Group();
  studio.position.set(60, 0, 0);

  // Warm Hong Kong restaurant wood table
  const tableCanvas = document.createElement('canvas');
  tableCanvas.width = 512;
  tableCanvas.height = 512;
  const tctx = tableCanvas.getContext('2d');
  tctx.fillStyle = '#5c341d';
  tctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) {
    tctx.fillStyle = i % 2 === 0 ? 'rgba(130,72,38,0.22)' : 'rgba(40,18,8,0.2)';
    tctx.fillRect(0, i * 8, 512, 4 + (i % 3));
  }
  const woodTex = new THREE.CanvasTexture(tableCanvas);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  const table = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.6, 12),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55, metalness: 0.05 })
  );
  table.position.y = -0.32;
  table.receiveShadow = true;
  studio.add(table);

  // Checkered HK diner placemat
  const matCanvas = document.createElement('canvas');
  matCanvas.width = 256;
  matCanvas.height = 256;
  const mctx = matCanvas.getContext('2d');
  mctx.fillStyle = '#f8f2e4';
  mctx.fillRect(0, 0, 256, 256);
  mctx.fillStyle = 'rgba(204, 41, 54, 0.35)';
  for (let x = 0; x < 256; x += 32) {
    mctx.fillRect(x, 0, 16, 256);
    mctx.fillRect(0, x, 256, 16);
  }
  const clothTex = new THREE.CanvasTexture(matCanvas);
  clothTex.colorSpace = THREE.SRGBColorSpace;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 6.2),
    new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.85 })
  );
  cloth.rotation.x = -Math.PI / 2;
  cloth.position.y = 0.01;
  cloth.receiveShadow = true;
  studio.add(cloth);

  // Warm overhead backdrop wall
  const backdrop = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11, 12, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x3b1f14, roughness: 0.85, side: THREE.BackSide })
  );
  backdrop.position.y = 4.5;
  studio.add(backdrop);

  // Warm spotlights inside studio
  const spot = new THREE.SpotLight(0xffdfb0, 95, 26, Math.PI * 0.36, 0.45, 1.3);
  spot.position.set(2.2, 8.2, 4.0);
  spot.target.position.set(0, 0.5, 0);
  studio.add(spot);
  studio.add(spot.target);

  const rimLight = new THREE.PointLight(0xff8c42, 32, 16, 1.6);
  rimLight.position.set(-4.5, 4.2, -3.5);
  studio.add(rimLight);

  const dishRoots = [];

  // ==== Dish 0: 白灼爆膏大頭蝦 ====
  const dish0 = new THREE.Group();
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 1.85, 0.32, 40),
    mat(0xfaf8f2, { roughness: 0.14, metalness: 0.04 })
  );
  plate.scale.set(1.22, 1.0, 0.88);
  plate.position.y = 0.16;
  plate.receiveShadow = true;
  dish0.add(plate);

  // Classic blue-and-white porcelain rim
  const blueRim = new THREE.Mesh(
    new THREE.TorusGeometry(2.42, 0.07, 10, 48),
    mat(0x1e4ea8, { roughness: 0.18 })
  );
  blueRim.rotation.x = Math.PI / 2;
  blueRim.scale.set(1.22, 0.88, 1.0);
  blueRim.position.y = 0.32;
  dish0.add(blueRim);

  // Main cooked prawn centerpiece (angled sideways so C-curl tail & claws read clearly!)
  const d0Prawn = createGiantPrawn({ isCooked: true });
  d0Prawn.group.scale.setScalar(1.88);
  d0Prawn.group.position.set(-0.25, 0.38, 0.12);
  d0Prawn.group.rotation.y = 1.18;
  dish0.add(d0Prawn.group);

  // Scallion shreds & red chili slices
  const greenMat = mat(0x2d9c3c, { roughness: 0.4 });
  const chiliMat = mat(0xd91f26, { roughness: 0.25 });
  for (let i = 0; i < 14; i++) {
    const scallion = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), greenMat);
    scallion.rotation.set(Math.PI / 2, 0, Math.random() * Math.PI);
    scallion.position.set((Math.random() - 0.5) * 2.2, 0.38 + (i % 3) * 0.06, (Math.random() - 0.5) * 1.4);
    dish0.add(scallion);
  }
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), chiliMat);
    ring.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.3;
    ring.position.set((Math.random() - 0.5) * 2.8, 0.36, (Math.random() - 0.5) * 1.6);
    dish0.add(ring);
  }

  // Soy sauce dipping dish on the side (clearly visible above lose card, zero Z-fighting!)
  const soyGroup = new THREE.Group();
  soyGroup.position.set(3.55, 0, -0.35);
  const soyBase = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.48, 0.18, 28), mat(0xf6f3ea, { roughness: 0.18 }));
  soyBase.position.y = 0.09;
  soyGroup.add(soyBase);
  const soyRim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.065, 10, 28).rotateX(Math.PI / 2), mat(0xf6f3ea, { roughness: 0.16 }));
  soyRim.position.y = 0.21;
  soyGroup.add(soyRim);
  const soySauce = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.56, 0.04, 28), mat(0x2a1206, { roughness: 0.08 }));
  soySauce.position.y = 0.22; // cleanly above soyBase top (0.18) -> zero Z-fighting!
  soyGroup.add(soySauce);
  for (let i = 0; i < 5; i++) {
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.035, 10), chiliMat);
    cr.position.set((Math.random() - 0.5) * 0.46, 0.26, (Math.random() - 0.5) * 0.46);
    soyGroup.add(cr);
  }
  dish0.add(soyGroup);

  // Wooden chopsticks resting squarely centered across the blue porcelain rest (clear of soy dish!)
  const chopRest = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 0.24), mat(0x1e4ea8, { roughness: 0.2 }));
  chopRest.position.set(4.55, 0.08, -1.65);
  chopRest.rotation.y = -0.18;
  dish0.add(chopRest);
  const chopsticks = new THREE.Group();
  const chopMat = mat(0x9a5f32, { roughness: 0.42 });
  [-0.09, 0.09].forEach((offset, idx) => {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.066, 3.2, 10), chopMat);
    stick.rotation.x = Math.PI / 2;
    stick.rotation.z = idx === 0 ? 0.04 : -0.04;
    stick.position.set(offset, 0, 0);
    chopsticks.add(stick);
  });
  chopsticks.position.set(4.55, 0.22, -1.65);
  chopsticks.rotation.y = -0.18;
  dish0.add(chopsticks);
  studio.add(dish0);
  dishRoots.push(dish0);

  // ==== Dish 1: 千海麻辣鴛鴦打邊爐 ====
  const dish1 = new THREE.Group();
  const potWall = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.15, 1.35, 36, 1, true),
    mat(0xc8d2da, { roughness: 0.18, metalness: 0.88, side: THREE.DoubleSide })
  );
  potWall.position.y = 0.68;
  dish1.add(potWall);
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(2.36, 0.1, 10, 42), mat(0xdde6ed, { roughness: 0.16, metalness: 0.92 }));
  potRim.rotation.x = Math.PI / 2;
  potRim.position.y = 1.35;
  dish1.add(potRim);
  const potBase = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.14, 36), mat(0x9ca7b0, { roughness: 0.25, metalness: 0.8 }));
  potBase.position.y = 0.07;
  dish1.add(potBase);

  // Two side handles
  [-1, 1].forEach((s) => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 16, Math.PI), mat(0xdbe4eb, { roughness: 0.2, metalness: 0.9 }));
    h.rotation.z = -s * Math.PI / 2;
    h.rotation.x = 0.2;
    h.position.set(s * 2.36, 1.05, 0);
    dish1.add(h);
  });

  // True S-curve spicy red broth half + creamy white broth half matching S-divider!
  const potR = 2.28;
  const sDividerX = (zNorm) => Math.sin(zNorm * Math.PI) * 0.56; // exact S wave (-1..1 -> x)
  const buildHalfSoup = (isRightWhite) => {
    const shape = new THREE.Shape();
    const segs = 32;
    // Trace along S-divider from bottom (y=-potR) to top (y=+potR) in shape XY (= world X, -Z)
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = -potR + t * potR * 2;
      const x = sDividerX(z / potR);
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    }
    // Close along outer semicircular wall without self-intersection!
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const angle = isRightWhite
        ? -Math.PI / 2 + t * Math.PI
        : -Math.PI / 2 - t * Math.PI;
      const x = Math.cos(angle) * potR;
      const sy = Math.sin(angle) * potR;
      shape.lineTo(x, sy);
    }
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    return geo;
  };

  const redSoup = new THREE.Mesh(
    buildHalfSoup(false),
    mat(0xb8190d, { roughness: 0.14, emissive: 0x450600, emissiveIntensity: 0.45 })
  );
  redSoup.position.y = 1.148;
  dish1.add(redSoup);

  const whiteSoup = new THREE.Mesh(
    buildHalfSoup(true),
    mat(0xf5ead2, { roughness: 0.2, emissive: 0x3b301c, emissiveIntensity: 0.18 })
  );
  whiteSoup.position.y = 1.15;
  dish1.add(whiteSoup);

  // S-divider matching the EXACT same sDividerX(z / potR) curve!
  const divPts = [];
  for (let i = 0; i <= 24; i++) {
    const z = -potR + (i / 24) * potR * 2;
    divPts.push(new THREE.Vector3(sDividerX(z / potR), 1.09, z));
  }
  const divCurve = new THREE.CatmullRomCurve3(divPts);
  const divider = new THREE.Mesh(
    new THREE.TubeGeometry(divCurve, 32, 0.095, 10, false),
    mat(0xdce3e8, { roughness: 0.15, metalness: 0.92 })
  );
  divider.scale.y = 3.2;
  divider.position.y = -2.22;
  dish1.add(divider);

  // Toppings in white broth: corn, tofu, shiitake
  for (let i = 0; i < 3; i++) {
    const corn = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.24, 12), mat(0xfacc15, { roughness: 0.35 }));
    corn.position.set(0.75 + i * 0.45, 1.19, -0.8 + i * 0.72);
    corn.rotation.z = Math.PI / 2;
    dish1.add(corn);
  }
  const tofu = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.45), mat(0xfffdf5, { roughness: 0.6 }));
  tofu.position.set(1.1, 1.17, 0.85);
  dish1.add(tofu);
  const mush = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), mat(0x4f3222, { roughness: 0.42 }));
  mush.scale.y = 0.45;
  mush.position.set(0.65, 1.18, -1.2);
  dish1.add(mush);

  // Dried chilies & peppercorns floating in red spicy broth
  for (let i = 0; i < 8; i++) {
    const pepper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 8), mat(0x880808, { roughness: 0.2 }));
    pepper.rotation.set(Math.PI / 2, 0, Math.random() * Math.PI);
    pepper.position.set(-0.55 - Math.random() * 1.2, 1.2, (Math.random() - 0.5) * 2.4);
    dish1.add(pepper);
  }

  // Boiling red cooked prawn soaking in hotpot (angled sideways to show C-curl!)
  const d1Prawn = createGiantPrawn({ isCooked: true });
  d1Prawn.group.scale.setScalar(1.75);
  d1Prawn.group.position.set(-0.78, 0.96, 0.08);
  d1Prawn.group.rotation.set(-0.14, 1.15, 0.08);
  dish1.add(d1Prawn.group);

  // Boiling bubbles
  const soupBubbles = [];
  for (let i = 0; i < 16; i++) {
    const isRed = i < 9;
    const b = new THREE.Mesh(
      new THREE.SphereGeometry(0.08 + Math.random() * 0.08, 10, 8),
      mat(isRed ? 0xf97316 : 0xffffff, { roughness: 0.1, transparent: true, opacity: 0.85 })
    );
    b.position.set(isRed ? -0.35 - Math.random() * 1.6 : 0.35 + Math.random() * 1.5, 1.16, (Math.random() - 0.5) * 2.8);
    b.userData = { speed: 1.5 + Math.random() * 2.5, phase: Math.random() * Math.PI * 2 };
    dish1.add(b);
    soupBubbles.push(b);
  }
  studio.add(dish1);
  dishRoots.push(dish1);

  // ==== Dish 2: 蒜蓉開邊蒸大頭蝦 ====
  const dish2 = new THREE.Group();
  const bambooMat = mat(0xd3a76a, { roughness: 0.72 });
  const bambooDark = mat(0xa8793e, { roughness: 0.76 });
  const steamerWall = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.05, 36, 1, true), bambooMat);
  steamerWall.position.y = 0.54;
  dish2.add(steamerWall);
  const steamerRim = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.11, 10, 40), bambooDark);
  steamerRim.rotation.x = Math.PI / 2;
  steamerRim.position.y = 1.04;
  dish2.add(steamerRim);
  const steamerBottom = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.38, 0.16, 36), bambooDark);
  steamerBottom.position.y = 0.16;
  dish2.add(steamerBottom);

  // Glassy vermicelli noodles bed (粉絲團)
  const noodleMat = mat(0xf6f0dc, { roughness: 0.25, transparent: true, opacity: 0.88 });
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const rad = 0.7 + (i % 3) * 0.45;
    const noodle = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.045, 6, 14),
      noodleMat
    );
    noodle.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.25;
    noodle.position.set(Math.cos(angle) * rad * 0.7, 0.36 + (i % 3) * 0.04, Math.sin(angle) * rad * 0.7);
    dish2.add(noodle);
  }

  const d2Prawn = createGiantPrawn({ isCooked: true });
  d2Prawn.group.scale.setScalar(1.48);
  d2Prawn.group.position.set(-0.22, 0.56, -0.18);
  d2Prawn.group.rotation.y = 0.92;
  dish2.add(d2Prawn.group);

  // Generous heap of golden fried garlic bits + green scallions right atop the prawn back & vermicelli
  const garlicMat = mat(0xf5b82e, { roughness: 0.42, emissive: 0x704200, emissiveIntensity: 0.28 });
  for (let i = 0; i < 48; i++) {
    const g = new THREE.Mesh(new THREE.DodecahedronGeometry(0.075 + Math.random() * 0.045, 0), garlicMat);
    const onBack = i < 28;
    g.position.set(
      onBack ? -0.15 + (Math.random() - 0.5) * 1.15 : (Math.random() - 0.5) * 2.2,
      onBack ? 1.16 + Math.random() * 0.22 : 0.48 + Math.random() * 0.18,
      onBack ? -0.12 + (Math.random() - 0.5) * 0.85 : (Math.random() - 0.5) * 1.8
    );
    dish2.add(g);
  }
  for (let i = 0; i < 16; i++) {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 6), greenMat);
    sc.rotation.set(Math.PI / 2, 0, Math.random() * Math.PI);
    sc.position.set(-0.12 + (Math.random() - 0.5) * 1.45, 1.24 + Math.random() * 0.18, -0.1 + (Math.random() - 0.5) * 0.95);
    dish2.add(sc);
  }
  studio.add(dish2);
  dishRoots.push(dish2);

  // Soft feathery radial-gradient billboard steam wisps (no faceted spheres!)
  const steamCanvas = document.createElement('canvas');
  steamCanvas.width = 128;
  steamCanvas.height = 128;
  const sctx = steamCanvas.getContext('2d');
  const sgrad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sgrad.addColorStop(0, 'rgba(255, 252, 246, 0.65)');
  sgrad.addColorStop(0.45, 'rgba(255, 248, 238, 0.25)');
  sgrad.addColorStop(1, 'rgba(255, 248, 238, 0.0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);
  const steamTex = new THREE.CanvasTexture(steamCanvas);

  const steamGroup = new THREE.Group();
  const steamPuffs = [];
  for (let i = 0; i < 24; i++) {
    const sm = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0.3, depthWrite: false })
    );
    sm.userData = {
      ox: (Math.random() - 0.5) * 3.0,
      oz: (Math.random() - 0.5) * 2.0,
      phase: Math.random() * 3.0,
      speed: 0.72 + Math.random() * 0.6,
    };
    steamGroup.add(sm);
    steamPuffs.push(sm);
  }
  studio.add(steamGroup);

  let currentDish = 0;
  function showDish(idx) {
    currentDish = ((idx % 3) + 3) % 3;
    dishRoots.forEach((d, i) => {
      d.visible = i === currentDish;
    });
  }
  showDish(0);

  return {
    group: studio,
    showDish,
    getDishIndex: () => currentDish,
    update(dt, time) {
      // Chopsticks rest neatly atop blue porcelain rest
      chopsticks.position.y = 0.22;

      // Boiling bob on dish 1
      d1Prawn.group.position.y = 0.96 + Math.sin(time * 4.5) * 0.05;
      soupBubbles.forEach((b) => {
        const s = 0.35 + Math.abs(Math.sin(time * b.userData.speed + b.userData.phase)) * 0.95;
        b.scale.setScalar(s);
        b.position.y = 1.12 + s * 0.07;
      });

      // Soft rising steam sprites
      steamPuffs.forEach((p) => {
        const life = ((time * p.userData.speed + p.userData.phase) % 3.0) / 3.0;
        p.position.set(
          p.userData.ox + Math.sin(time * 1.4 + p.userData.phase) * 0.32,
          1.15 + life * 4.0,
          p.userData.oz + Math.cos(time * 1.1 + p.userData.phase) * 0.22
        );
        const sc = 1.5 + life * 2.4;
        p.scale.set(sc, sc * 1.15, 1);
        p.material.opacity = Math.sin(life * Math.PI) * (currentDish === 2 ? 0.42 : 0.32);
      });
    },
  };
}
