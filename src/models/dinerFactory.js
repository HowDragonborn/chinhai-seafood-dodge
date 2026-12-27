import * as THREE from 'three';

function makeEcoBagTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 64px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.fillText('回本', 128, 92);
  ctx.font = '900 54px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('環保袋', 128, 168);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloralTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a21caf';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const x = (i * 73) % 256;
    const y = (i * 119) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fde047';
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSingletTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 84px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('回本', 128, 130);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLivePhoneTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e3a5f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(14, 18, 100, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE ●', 64, 37);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 24px "Microsoft JhengHei", sans-serif';
  ctx.fillText('千海', 64, 118);
  ctx.fillText('即撈!', 64, 152);
  ctx.fillStyle = '#fb7185';
  ctx.font = '700 22px sans-serif';
  ctx.fillText('♥ 9.9k', 64, 210);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const DROOL_MAT_BASE = {
  color: 0xbae6fd,
  roughness: 0.08,
  metalness: 0.12,
  transparent: true,
  opacity: 0.86,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.28,
};

function makeDroolRig(headPivot, dual = false) {
  const mat = new THREE.MeshStandardMaterial(DROOL_MAT_BASE);
  const streams = [];
  const xs = dual ? [-0.28, 0.28] : [0.24];
  xs.forEach((dx, idx) => {
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.56, 8), mat);
    stream.position.set(dx, -0.58, 0.88);
    headPivot.add(stream);

    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), mat);
    bead.scale.set(0.85, 1.35, 0.85);
    bead.position.set(dx, -0.82, 0.88);
    headPivot.add(bead);

    streams.push({ stream, bead, dx, idx });
  });

  return {
    update(time, hidden = false) {
      streams.forEach(({ stream, bead, dx, idx }) => {
        stream.visible = !hidden;
        bead.visible = !hidden;
        if (hidden) return;
        const cycle = ((time * (1.25 + idx * 0.2) + idx * 0.55) % 1.0);
        const lenScale = 0.72 + Math.sin(cycle * Math.PI) * 0.75;
        stream.scale.set(1, lenScale, 1);
        stream.position.set(dx, -0.34 - 0.28 * lenScale, 0.88);
        bead.position.set(dx, -0.62 - cycle * 0.65, 0.88);
        const bs = 0.75 + Math.sin(cycle * Math.PI) * 0.45;
        bead.scale.set(bs * 0.82, bs * 1.35, bs * 0.82);
      });
    },
  };
}

function makeGreedyFace(headPivot, { skinColor = 0xf8c9a4, glassesStyle = 'thin', hasMustache = false, dualDrool = false } = {}) {
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.46 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xfffef5, roughness: 0.2, emissive: 0x443c22, emissiveIntensity: 0.2 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, roughness: 0.3, emissive: 0x881337, emissiveIntensity: 0.2 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.84, 20, 16), skinMat);
  head.scale.set(1.02, 1.0, 0.94);
  head.castShadow = true;
  headPivot.add(head);

  // Brow shadow for intense greedy look
  const shadowBand = new THREE.Mesh(
    new THREE.BoxGeometry(1.16, 0.30, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x1e1318, transparent: true, opacity: 0.38 })
  );
  shadowBand.position.set(0, 0.18, 0.72);
  headPivot.add(shadowBand);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe69772, roughness: 0.48 }));
  nose.position.set(0, -0.02, 0.84);
  headPivot.add(nose);

  // Glowing greedy slit pupils
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const eyeGroup = new THREE.Group();
  [-0.29, 0.29].forEach((ex) => {
    const side = ex > 0 ? 1 : -1;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    sclera.scale.set(1.05, 0.85, 0.5);
    sclera.position.set(ex, 0.15, 0.72);
    eyeGroup.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), pupilMat);
    pupil.scale.set(0.85, 0.85, 0.45);
    pupil.position.set(ex, 0.15, 0.77);
    eyeGroup.add(pupil);

    if (glassesStyle !== 'none') {
      const fMat = glassesStyle === 'thick' ? darkMat : new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.25 });
      const rim = new THREE.Mesh(
        glassesStyle === 'thick' ? new THREE.BoxGeometry(0.38, 0.24, 0.04) : new THREE.TorusGeometry(0.18, 0.028, 6, 18),
        glassesStyle === 'thick' ? new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.25 }) : fMat
      );
      rim.position.set(ex, 0.15, 0.8);
      rim.rotation.z = glassesStyle === 'thick' ? side * 0.12 : 0;
      eyeGroup.add(rim);
      if (glassesStyle === 'thick') {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.05), darkMat);
        bar.position.set(ex, 0.26, 0.82);
        bar.rotation.z = side * 0.12;
        eyeGroup.add(bar);
      }
    }
  });
  headPivot.add(eyeGroup);

  // Fierce V-angled thick eyebrows
  const brows = [];
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.1), darkMat);
    brow.position.set(side * 0.28, 0.36, 0.78);
    brow.rotation.z = side * 0.34;
    headPivot.add(brow);
    brows.push({ mesh: brow, side });
  });

  if (hasMustache) {
    [-1, 1].forEach((side) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.04, -0.15, 0.8),
        new THREE.Vector3(side * 0.28, -0.2, 0.76),
        new THREE.Vector3(side * 0.48, -0.08, 0.66),
      ]);
      headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.055, 6, false), darkMat));
    });
  }

  // Open greedy mouth + white teeth + licking pink tongue!
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.34, 0.73);
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.16), new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.5 }));
  mouthGroup.add(cavity);
  const upperTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.18), toothMat);
  upperTeeth.position.set(0, 0.08, 0.01);
  mouthGroup.add(upperTeeth);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), tongueMat);
  tongue.scale.set(1.1, 0.65, 1.35);
  tongue.position.set(0.08, -0.10, 0.12);
  mouthGroup.add(tongue);
  headPivot.add(mouthGroup);

  // Sparkling animated drool rig ("垂涎三尺"!)
  const drool = makeDroolRig(headPivot, dualDrool);

  // Anger mark (Phase 3-4)
  const angerMark = new THREE.Group();
  angerMark.position.set(0.5, 0.58, 0.66);
  angerMark.visible = false;
  [0, Math.PI / 2].forEach((rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.05), redMat);
    m.rotation.z = rot + 0.78;
    angerMark.add(m);
  });
  headPivot.add(angerMark);

  // KO X_X eyes + spinning gold stars
  const koEyes = new THREE.Group();
  koEyes.visible = false;
  [-0.29, 0.29].forEach((ex) => {
    [0.78, -0.78].forEach((rot) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.08, 0.06), darkMat);
      bar.position.set(ex, 0.15, 0.85);
      bar.rotation.z = rot;
      koEyes.add(bar);
    });
  });
  headPivot.add(koEyes);

  const stunStars = new THREE.Group();
  stunStars.position.set(0, 1.25, 0.18);
  stunStars.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), starMat);
    star.position.set(Math.cos(a) * 1.05, Math.sin(a * 2) * 0.1, Math.sin(a) * 0.72);
    stunStars.add(star);
  }
  headPivot.add(stunStars);

  return { eyeGroup, pupilMat, brows, mouthGroup, tongue, drool, angerMark, koEyes, stunStars };
}

function makeTwoSegArm(xPos, sleeveColor, handColor = 0xf7c39c, isActive = true) {
  const shoulder = new THREE.Group();
  shoulder.position.set(xPos, 4.78, 0.18);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.5 });
  const handMat = new THREE.MeshStandardMaterial({ color: handColor, roughness: 0.3 });

  if (isActive) {
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.92, 6, 8), sleeveMat);
    upper.position.set(0, -0.4, 0.36);
    upper.rotation.x = 0.72;
    shoulder.add(upper);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 8), sleeveMat);
    elbow.position.set(0, -0.82, 0.78);
    shoulder.add(elbow);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.94, 6, 8), sleeveMat);
    fore.position.set(0, -1.06, 1.28);
    fore.rotation.x = 1.05;
    shoulder.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), handMat);
    hand.position.set(0, -1.32, 1.85);
    shoulder.add(hand);
    return { shoulder, hand };
  }

  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 1.15, 6, 8), sleeveMat);
  arm.position.set(0, -0.55, 0.25);
  arm.rotation.x = 0.42;
  shoulder.add(arm);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), handMat);
  hand.position.set(0, -1.12, 0.48);
  shoulder.add(hand);
  return { shoulder, hand };
}

const _tmpShoulder = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpHand = new THREE.Vector3();

function buildFrontDiner(spec, createScoopNet, createSeafoodTongs) {
  const group = new THREE.Group();
  group.position.set(spec.baseX, 0, -6.7);
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Torso (Y = 2.6..4.95)
  const torsoMat = spec.shirtTex
    ? new THREE.MeshStandardMaterial({ map: spec.shirtTex, roughness: 0.52 })
    : new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.52 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.12, 2.55, 16), torsoMat);
  torso.position.y = 3.78;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Head pivot (Y = 5.75)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 5.75, 0.06);
  bodyRoot.add(headPivot);

  const face = makeGreedyFace(headPivot, {
    skinColor: spec.skinColor,
    glassesStyle: spec.glassesStyle,
    hasMustache: spec.hasMustache,
    dualDrool: spec.dualDrool,
  });

  // Arms: activeArm holds net/tongs on right side (-X), offArm holds signature prop (+X)
  const activeArm = makeTwoSegArm(-1.08, spec.sleeveColor, 0x0f172a, true);
  const offArm = makeTwoSegArm(1.08, spec.sleeveColor, spec.skinColor, false);
  bodyRoot.add(activeArm.shoulder, offArm.shoulder);

  // Character-specific hair & signature flyingProp!
  let flyingProp = null;
  let flyingPropOrigin = new THREE.Vector3(0, 5.5, 0.4);

  if (spec.id === 'auntie') {
    // Red-brown curly perm hair
    const permMat = new THREE.MeshStandardMaterial({ color: 0x5c2620, roughness: 0.78 });
    for (let i = 0; i < 9; i++) {
      const a = -0.35 + (i / 8) * (Math.PI + 0.7);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), permMat);
      puff.position.set(Math.cos(a) * 0.72, 0.52 + (i % 2) * 0.16, -0.18 + Math.sin(a) * 0.25);
      headPivot.add(puff);
    }
    const topPuff = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), permMat);
    topPuff.position.set(0, 0.76, -0.12);
    headPivot.add(topPuff);

    // Iconic giant green "回本環保袋" eco-bag!
    const bagGroup = new THREE.Group();
    const bagMat = new THREE.MeshStandardMaterial({ map: makeEcoBagTexture(), roughness: 0.5 });
    const bag = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 0.46), bagMat);
    bagGroup.add(bag);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0xfef08a }));
    strap.position.y = 0.66;
    bagGroup.add(strap);
    bagGroup.position.set(1.22, 3.85, 0.68);
    bagGroup.rotation.y = -0.25;
    bodyRoot.add(bagGroup);
    flyingProp = bagGroup;
    flyingPropOrigin.copy(bagGroup.position);
    offArm.shoulder.rotation.z = -0.22;
  } else if (spec.id === 'uncle') {
    // Balding top with side tufts
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7 });
    [-0.78, 0.78].forEach((hx) => {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), hairMat);
      tuft.scale.set(0.65, 1.1, 1.1);
      tuft.position.set(hx, 0.22, -0.05);
      headPivot.add(tuft);
    });
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.66, 12, 10), hairMat);
    backHair.scale.set(1.15, 0.85, 0.65);
    backHair.position.set(0, 0.24, -0.46);
    headPivot.add(backHair);

    // Chunky shiny gold chain ("大金鏈")!
    const chainGroup = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.16, emissive: 0x713f12, emissiveIntensity: 0.22 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.095, 10, 22), goldMat);
    ring.rotation.x = 0.92;
    chainGroup.add(ring);
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), goldMat);
    med.rotation.x = Math.PI / 2;
    med.position.set(0, -0.38, 0.48);
    chainGroup.add(med);
    chainGroup.position.set(0, 4.78, 0.45);
    bodyRoot.add(chainGroup);
    flyingProp = chainGroup;
    flyingPropOrigin.copy(chainGroup.position);
    offArm.shoulder.rotation.z = -0.35;
  } else if (spec.id === 'hk_girl') {
    // Golden-brown long wavy hair + pink bow headband
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.55 });
    const topHair = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 12), hairMat);
    topHair.scale.set(1.06, 0.92, 1.0);
    topHair.position.set(0, 0.28, -0.14);
    headPivot.add(topHair);
    [-0.78, 0.78].forEach((hx) => {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.45, 6, 8), hairMat);
      lock.position.set(hx, -0.36, -0.18);
      headPivot.add(lock);
    });
    const bowMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.35 });
    [-0.24, 0.24].forEach((bx) => {
      const loop = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 6), bowMat);
      loop.rotation.z = bx > 0 ? Math.PI / 2 : -Math.PI / 2;
      loop.position.set(bx, 0.98, 0.24);
      headPivot.add(loop);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), bowMat);
    knot.position.set(0, 0.98, 0.26);
    headPivot.add(knot);

    // Raised glowing LIVE selfie phone!
    offArm.shoulder.rotation.x = -1.65;
    offArm.shoulder.rotation.z = -0.25;
    const phoneGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.76, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25 }));
    phoneGroup.add(body);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.68), new THREE.MeshBasicMaterial({ map: makeLivePhoneTexture() }));
    screen.position.z = 0.045;
    phoneGroup.add(screen);
    phoneGroup.position.set(1.38, 6.08, 0.76);
    bodyRoot.add(phoneGroup);
    flyingProp = phoneGroup;
    flyingPropOrigin.copy(phoneGroup.position);
  } else {
    // Hoodie guy spiky black hair + red-black headphones around neck!
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.86, 14, 10), hairMat);
    cap.scale.set(1.04, 0.78, 1.0);
    cap.position.set(0, 0.36, -0.1);
    headPivot.add(cap);
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.56, 6), hairMat);
      spike.position.set(-0.5 + i * 0.2, 0.95 + (i % 2) * 0.14, -0.05);
      spike.rotation.z = (i - 2.5) * -0.22;
      headPivot.add(spike);
    }

    const hpGroup = new THREE.Group();
    const hpRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.35 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.068, 8, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0x111827 }));
    band.rotation.x = Math.PI / 2 + 0.35;
    hpGroup.add(band);
    [-0.56, 0.56].forEach((hx) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12), hpRed);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, 0, 0.45);
      hpGroup.add(cup);
    });
    hpGroup.position.set(0, 4.95, 0.16);
    bodyRoot.add(hpGroup);
    flyingProp = hpGroup;
    flyingPropOrigin.copy(hpGroup.position);
    offArm.shoulder.rotation.x = -0.7;
  }

  const tool = spec.toolType === 'net' ? createScoopNet() : createSeafoodTongs();

  return {
    id: spec.id,
    name: spec.name,
    shortName: spec.shortName,
    catchLine: spec.catchLine,
    toolType: spec.toolType,
    baseX: spec.baseX,
    group,
    tool,
    flyingProp,
    flyingPropOrigin: flyingPropOrigin.clone(),
    parts: { bodyRoot, headPivot, activeArm, offArm, ...face },
    reset() {
      group.position.set(spec.baseX, 0, -6.7);
      bodyRoot.position.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      face.koEyes.visible = false;
      face.eyeGroup.visible = true;
      face.stunStars.visible = false;
      face.angerMark.visible = false;
      face.pupilMat.color.setHex(0xfbbf24);
      face.mouthGroup.scale.set(1, 1, 1);
      activeArm.shoulder.rotation.set(0, 0, 0);
      if (spec.id === 'hk_girl') {
        offArm.shoulder.rotation.set(-1.65, 0, -0.25);
      } else {
        offArm.shoulder.rotation.set(spec.id === 'hoodie' ? -0.7 : 0, 0, spec.id === 'auntie' ? -0.22 : -0.35);
      }
      if (flyingProp) {
        flyingProp.position.copy(flyingPropOrigin);
        flyingProp.rotation.set(0, spec.id === 'auntie' ? -0.25 : 0, 0);
      }
    },
    setMood(phase, flashAmount = 0) {
      face.brows.forEach(({ mesh, side }) => {
        mesh.rotation.z = side * (0.32 + (phase - 1) * 0.06);
        mesh.position.y = 0.36 - (phase - 1) * 0.025;
      });
      face.angerMark.visible = phase >= 3;
      face.pupilMat.color.setHex(phase >= 3 ? 0xff1e38 : 0xfbbf24);
      face.mouthGroup.scale.set(1 + flashAmount * 0.12, 0.92 + (phase - 1) * 0.1 + flashAmount * 0.34, 1);
    },
    updateDrool(time, hidden = false) {
      face.drool.update(time, hidden);
      face.tongue.visible = !hidden;
      if (!hidden) {
        face.tongue.position.x = Math.sin(time * 5.2 + spec.baseX) * 0.11;
      }
    },
    setKO(active, time = 0) {
      face.koEyes.visible = active;
      face.eyeGroup.visible = !active;
      face.stunStars.visible = active;
      if (active) {
        face.stunStars.rotation.y = time * 4.8;
      }
    },
    setPose({ x = spec.baseX, leanForward = 0, twistY = 0, bobY = 0 } = {}) {
      group.position.x = Math.max(-5.5, Math.min(5.5, x));
      bodyRoot.rotation.x = leanForward;
      bodyRoot.rotation.y = twistY;
      bodyRoot.position.y = bobY;
    },
    setToolVisible(vis) {
      tool.group.visible = vis;
      tool.shaftGroup.visible = vis;
    },
    syncTool(worldTarget, tongOpen = 0.55) {
      tool.group.position.copy(worldTarget);
      if (spec.toolType === 'tongs') {
        tool.setOpenAmount(tongOpen);
      }
      group.updateMatrixWorld(true);
      activeArm.shoulder.getWorldPosition(_tmpShoulder);
      _tmpDir.subVectors(worldTarget, _tmpShoulder);
      const horiz = Math.hypot(_tmpDir.x, _tmpDir.z);
      const yaw = Math.atan2(_tmpDir.x, Math.max(0.4, _tmpDir.z));
      const pitch = Math.atan2(_tmpDir.y, Math.max(0.5, horiz));
      activeArm.shoulder.rotation.y = Math.max(-0.9, Math.min(0.9, yaw));
      activeArm.shoulder.rotation.x = Math.max(-1.05, Math.min(0.55, -(pitch + 0.62)));

      group.updateMatrixWorld(true);
      activeArm.hand.getWorldPosition(_tmpHand);
      tool.connectToHand(_tmpHand);
    },
  };
}

function buildCrowdMember(spec) {
  const group = new THREE.Group();
  group.position.set(spec.x, 0.58, -8.85);

  const body = new THREE.Group();
  group.add(body);

  const shirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.9, 2.2, 12),
    new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.58 })
  );
  shirt.position.y = 3.85;
  body.add(shirt);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 5.55, 0.08);
  body.add(headPivot);

  const face = makeGreedyFace(headPivot, {
    skinColor: spec.skinColor,
    glassesStyle: spec.glassesStyle,
    dualDrool: spec.dualDrool,
  });

  // Hat / hair silhouettes for variety
  const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.72 });
  if (spec.prop === 'cap') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 8), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
    cap.scale.y = 0.62;
    cap.position.y = 0.42;
    headPivot.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.72), new THREE.MeshStandardMaterial({ color: 0x1e40af }));
    brim.position.set(0, 0.34, 0.66);
    headPivot.add(brim);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.84, 12, 10), hairMat);
    hair.scale.set(1.04, 0.74, 1.0);
    hair.position.set(0, 0.36, -0.14);
    headPivot.add(hair);
  }

  // Raised eager arms + waving bucket/chopsticks/phone!
  const lArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.05, 5, 8), new THREE.MeshStandardMaterial({ color: spec.shirtColor }));
  lArm.position.set(-0.92, 4.95, 0.25);
  lArm.rotation.x = -0.7;
  body.add(lArm);
  const rArm = lArm.clone();
  rArm.position.x = 0.92;
  body.add(rArm);

  if (spec.prop === 'bucket_blue' || spec.prop === 'bucket_red') {
    const bColor = spec.prop === 'bucket_blue' ? 0x0284c7 : 0xdc2626;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.56, 12), new THREE.MeshStandardMaterial({ color: bColor, roughness: 0.4 }));
    bucket.position.set(0.92, 5.7, 0.65);
    body.add(bucket);
  } else if (spec.prop === 'chopsticks') {
    [-0.08, 0.08].forEach((dx) => {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 6), new THREE.MeshStandardMaterial({ color: 0xb45309 }));
      stick.position.set(0.92 + dx, 5.85, 0.65);
      stick.rotation.z = dx * 1.4;
      body.add(stick);
    });
  } else if (spec.prop === 'phone') {
    const ph = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.52, 0.06), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45 }));
    ph.position.set(0.92, 5.82, 0.68);
    body.add(ph);
  }

  return { group, body, headPivot, face, basePhase: spec.phase };
}

export function buildDinerSquad(createScoopNet, createSeafoodTongs) {
  const root = new THREE.Group();

  const FRONT_SPECS = [
    {
      id: 'auntie',
      name: '掃貨環保袋師奶',
      shortName: '環保袋師奶',
      catchLine: '「環保袋師奶：呢隻爆膏大頭蝦咁大隻，點可以放過！落鍋先！」',
      toolType: 'net',
      baseX: -4.6,
      shirtTex: makeFloralTexture(),
      sleeveColor: 0xa21caf,
      skinColor: 0xf7c5a1,
      glassesStyle: 'thin',
      hasMustache: false,
      dualDrool: false,
    },
    {
      id: 'uncle',
      name: '大金鏈背心阿叔',
      shortName: '大金鏈阿叔',
      catchLine: '「大金鏈阿叔：正呀！鮮甜爆膏配凍啤酒，今日一定食回本！」',
      toolType: 'tongs',
      baseX: -1.55,
      shirtTex: makeSingletTexture(),
      sleeveColor: 0xf7c5a1,
      skinColor: 0xeeb48b,
      glassesStyle: 'none',
      hasMustache: true,
      dualDrool: true,
    },
    {
      id: 'hk_girl',
      name: '打卡開LIVE港女',
      shortName: 'LIVE 港女',
      catchLine: '「LIVE 港女：家陣即刻影張相出 Story 先！嘩好肥美呀～」',
      toolType: 'tongs',
      baseX: 1.55,
      shirtColor: 0xf472b6,
      sleeveColor: 0xf472b6,
      skinColor: 0xfde2cc,
      glassesStyle: 'none',
      hasMustache: false,
      dualDrool: false,
    },
    {
      id: 'hoodie',
      name: '流口水Hoodie回本仔',
      shortName: '回本仔',
      catchLine: '「回本仔：嘩流晒口水啦！120 分鐘放題食夠 30 隻大頭蝦先走！」',
      toolType: 'net',
      baseX: 4.6,
      shirtColor: 0x2563eb,
      sleeveColor: 0x2563eb,
      skinColor: 0xf6c9a4,
      glassesStyle: 'thick',
      hasMustache: false,
      dualDrool: true,
    },
  ];

  const diners = FRONT_SPECS.map((sp) => buildFrontDiner(sp, createScoopNet, createSeafoodTongs));
  diners.forEach((d) => root.add(d.group));

  const CROWD_SPECS = [
    { x: -6.35, shirtColor: 0x0f766e, hairColor: 0x334155, skinColor: 0xf0be96, glassesStyle: 'none', prop: 'cap', dualDrool: false, phase: 0.2 },
    { x: -3.1, shirtColor: 0x6d28d9, hairColor: 0x271919, skinColor: 0xfbe0c8, glassesStyle: 'thin', prop: 'bucket_blue', dualDrool: true, phase: 1.3 },
    { x: 0.0, shirtColor: 0xd97706, hairColor: 0x111827, skinColor: 0xf4bf96, glassesStyle: 'none', prop: 'chopsticks', dualDrool: true, phase: 2.1 },
    { x: 3.1, shirtColor: 0x334155, hairColor: 0x451a03, skinColor: 0xf7caa5, glassesStyle: 'thick', prop: 'chopsticks', dualDrool: false, phase: 3.0 },
    { x: 6.35, shirtColor: 0xbe123c, hairColor: 0x1c1917, skinColor: 0xfde2cc, glassesStyle: 'none', prop: 'bucket_red', dualDrool: true, phase: 4.2 },
  ];

  const crowd = CROWD_SPECS.map((sp) => buildCrowdMember(sp));
  crowd.forEach((c) => root.add(c.group));

  return {
    group: root,
    diners,
    crowd,
    allTools: diners.map((d) => d.tool),
    resetAll() {
      diners.forEach((d) => d.reset());
      crowd.forEach((c) => {
        c.body.rotation.set(0, 0, 0);
        c.body.position.set(0, 0, 0);
        c.face.koEyes.visible = false;
        c.face.eyeGroup.visible = true;
      });
    },
    updateCrowd(_dt, time, phase, koActive = false) {
      crowd.forEach((c, i) => {
        const bounce = koActive ? 0.1 : Math.abs(Math.sin(time * (3.0 + phase * 0.65) + c.basePhase)) * 0.24;
        c.body.position.y = bounce;
        c.body.rotation.x = koActive ? -0.24 : 0.08 + Math.sin(time * 2.5 + i) * 0.05;
        c.face.pupilMat.color.setHex(phase >= 3 ? 0xff1e38 : 0xfbbf24);
        c.face.drool.update(time + c.basePhase, koActive);
        c.face.tongue.visible = !koActive;
        c.face.koEyes.visible = koActive;
        c.face.eyeGroup.visible = !koActive;
        c.face.angerMark.visible = !koActive && phase >= 3;
      });
    },
  };
}
