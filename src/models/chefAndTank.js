import * as THREE from 'three';

export const TANK = {
  W: 14.4,
  D: 9.6,
  PLAY_X: 6.4,
  PLAY_Z: 4.1,
  FLOOR_Y: 0.0,
  WATER_Y: 3.2,
  RIM_Y: 3.6,
};

function makeTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f6a82';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const shade = ((x / step + y / step) % 2 === 0) ? '#14849e' : '#11748c';
      ctx.fillStyle = shade;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(130, 232, 255, 0.08)';
      ctx.fillRect(x + 6, y + 6, step - 12, 10);
    }
  }

  // Caustic highlights baked subtly for crisp depth
  ctx.strokeStyle = 'rgba(170, 245, 255, 0.16)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.arc((i * 113) % 512, (i * 179) % 512, 28 + (i % 4) * 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCausticOverlay() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(180, 250, 255, 0.25)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 24; i++) {
    const cx = (i * 97 + 40) % 512;
    const cy = (i * 139 + 20) % 512;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 48 + (i % 3) * 20, 28 + (i % 2) * 16, i * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(width, height, bgHex, borderHex, mainText, subText = '', fontSize = 84) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  // Deep glossy signboard background
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(1, '#081b2a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer & inner neon border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, width - 20, height - 20);
  ctx.strokeStyle = 'rgba(255, 224, 102, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, width - 44, height - 44);

  // Main bold Traditional Chinese text
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${fontSize}px "Microsoft JhengHei", "Noto Sans TC", "PingFang HK", sans-serif`;
  ctx.shadowColor = borderHex;
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#fff5cc';
  ctx.fillText(mainText, width / 2, subText ? height * 0.42 : height / 2);

  if (subText) {
    ctx.shadowBlur = 10;
    ctx.font = `700 ${Math.round(fontSize * 0.42)}px "Microsoft JhengHei", "Noto Sans TC", sans-serif`;
    ctx.fillStyle = '#67e8f9';
    ctx.fillText(subText, width / 2, height * 0.78);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChestBadgeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = '#fff8dc';
  ctx.font = '900 72px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('千海', 128, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChinhaiTank() {
  const group = new THREE.Group();

  // Floor mosaic tiles
  const tileTex = makeTileTexture();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(TANK.W, TANK.D),
    new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.25, metalness: 0.08 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = TANK.FLOOR_Y;
  floor.receiveShadow = true;
  group.add(floor);

  // Moving caustic layer
  const causticTex = makeCausticOverlay();
  const caustics = new THREE.Mesh(
    new THREE.PlaneGeometry(TANK.W - 0.1, TANK.D - 0.1),
    new THREE.MeshBasicMaterial({ map: causticTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  caustics.rotation.x = -Math.PI / 2;
  caustics.position.y = 0.02;
  group.add(caustics);

  // Tank pedestal base
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.45, metalness: 0.5 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(TANK.W + 0.8, 1.8, TANK.D + 0.8), baseMat);
  base.position.y = -0.92;
  base.receiveShadow = true;
  group.add(base);

  // Surrounding warm-dark Hong Kong hotpot restaurant floor
  const restFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 46),
    new THREE.MeshStandardMaterial({ color: 0x1a1518, roughness: 0.78 })
  );
  restFloor.rotation.x = -Math.PI / 2;
  restFloor.position.y = -1.82;
  group.add(restFloor);

  // Translucent glass walls
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8ae9ff,
    transparent: true,
    opacity: 0.11,
    roughness: 0.08,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(TANK.W, TANK.RIM_Y), glassMat);
  frontGlass.position.set(0, TANK.RIM_Y / 2, TANK.D / 2);
  group.add(frontGlass);
  const leftGlass = new THREE.Mesh(new THREE.PlaneGeometry(TANK.D, TANK.RIM_Y), glassMat);
  leftGlass.rotation.y = Math.PI / 2;
  leftGlass.position.set(-TANK.W / 2, TANK.RIM_Y / 2, 0);
  group.add(leftGlass);
  const rightGlass = new THREE.Mesh(new THREE.PlaneGeometry(TANK.D, TANK.RIM_Y), glassMat);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(TANK.W / 2, TANK.RIM_Y / 2, 0);
  group.add(rightGlass);

  // Back wall: lower opaque teal reflector + upper glass revealing chef
  const backLower = new THREE.Mesh(
    new THREE.BoxGeometry(TANK.W, 1.55, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0d5066, roughness: 0.35, metalness: 0.2 })
  );
  backLower.position.set(0, 0.78, -TANK.D / 2 - 0.06);
  group.add(backLower);
  const backGlass = new THREE.Mesh(new THREE.PlaneGeometry(TANK.W, TANK.RIM_Y - 1.5), glassMat);
  backGlass.position.set(0, 1.55 + (TANK.RIM_Y - 1.5) / 2, -TANK.D / 2);
  group.add(backGlass);

  // Water surface film (Y = 3.2)
  const waterSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(TANK.W - 0.08, TANK.D - 0.08, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      roughness: 0.08,
      metalness: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.y = TANK.WATER_Y;
  group.add(waterSurface);

  // Stainless steel frame pillars & rims
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.88 });
  [
    [-TANK.W / 2, -TANK.D / 2],
    [TANK.W / 2, -TANK.D / 2],
    [-TANK.W / 2, TANK.D / 2],
    [TANK.W / 2, TANK.D / 2],
  ].forEach(([px, pz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, TANK.RIM_Y + 0.16, 0.28), steelMat);
    col.position.set(px, TANK.RIM_Y / 2, pz);
    group.add(col);
  });
  const topBars = [
    [TANK.W + 0.3, 0.22, 0.26, 0, TANK.RIM_Y, -TANK.D / 2],
    [TANK.W + 0.3, 0.22, 0.26, 0, TANK.RIM_Y, TANK.D / 2],
    [0.26, 0.22, TANK.D + 0.3, -TANK.W / 2, TANK.RIM_Y, 0],
    [0.26, 0.22, TANK.D + 0.3, TANK.W / 2, TANK.RIM_Y, 0],
  ];
  topBars.forEach(([w, h, d, x, y, z]) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steelMat);
    bar.position.set(x, y, z);
    group.add(bar);
  });

  // Two white air stones at back bottom corners
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 });
  [-5.2, 5.2].forEach((ax) => {
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.35, 10), stoneMat);
    stone.rotation.z = Math.PI / 2;
    stone.position.set(ax, 0.14, -TANK.D / 2 + 0.55);
    group.add(stone);
  });

  // 140 rising oxygen bubbles via InstancedMesh
  const BUBBLE_COUNT = 140;
  const bubbleGeo = new THREE.SphereGeometry(0.08, 8, 6);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xe0f8ff, transparent: true, opacity: 0.55, depthWrite: false });
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, BUBBLE_COUNT);
  const bubbleData = [];
  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const cluster = i < 100 ? (i % 2 === 0 ? -5.2 : 5.2) : (Math.random() - 0.5) * 12;
    bubbleData.push({
      x: cluster + (Math.random() - 0.5) * 1.4,
      y: Math.random() * TANK.WATER_Y,
      z: (i < 100 ? -TANK.D / 2 + 0.55 : (Math.random() - 0.5) * 7.8) + (Math.random() - 0.5) * 0.5,
      speed: 1.0 + Math.random() * 1.5,
      scale: 0.5 + Math.random() * 1.15,
      phase: Math.random() * Math.PI * 2,
    });
  }
  group.add(bubbles);

  // Warm dark hotpot restaurant background wall & glowing red lanterns (pushed back to prevent KO clipping!)
  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 22),
    new THREE.MeshStandardMaterial({ color: 0x24161a, roughness: 0.92 })
  );
  backWall.position.set(0, 6.8, -11.6);
  group.add(backWall);

  // Neon sign: 千海水產 · 即撈海鮮池 (positioned cleanly ABOVE chef hat!)
  const mainSignTex = makeSignTexture(1024, 192, '#0b2c44', '#22d3ee', '千海水產 · 即撈海鮮池', '', 88);
  const mainSign = new THREE.Mesh(
    new THREE.BoxGeometry(12.2, 1.85, 0.25),
    [
      new THREE.MeshStandardMaterial({ color: 0x0f2538 }),
      new THREE.MeshStandardMaterial({ color: 0x0f2538 }),
      new THREE.MeshStandardMaterial({ color: 0x0f2538 }),
      new THREE.MeshStandardMaterial({ color: 0x0f2538 }),
      new THREE.MeshBasicMaterial({ map: mainSignTex }),
      new THREE.MeshStandardMaterial({ color: 0x0f2538 }),
    ]
  );
  mainSign.position.set(0, 10.65, -11.1);
  group.add(mainSign);

  // Two side plaques
  const leftSignTex = makeSignTexture(512, 160, '#102a43', '#f59e0b', '爆膏大頭蝦', 'FRESH PRAWN', 64);
  const leftSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.42), new THREE.MeshBasicMaterial({ map: leftSignTex }));
  leftSign.position.set(-9.1, 9.85, -10.95);
  group.add(leftSign);

  const rightSignTex = makeSignTexture(512, 160, '#3b0d14', '#fb7185', '即撈即煮', '海鮮火鍋放題', 60);
  const rightSign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.42), new THREE.MeshBasicMaterial({ map: rightSignTex }));
  rightSign.position.set(9.1, 9.85, -10.95);
  group.add(rightSign);

  // Glowing warm red lantern silhouettes on both sides
  [-12.4, -10.1, 10.1, 12.4].forEach((lx, idx) => {
    const lantern = new THREE.Group();
    lantern.position.set(lx, 6.7 + (idx % 2) * 0.65, -10.0);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xd92638, emissive: 0xff3b30, emissiveIntensity: 0.72, roughness: 0.35 })
    );
    bulb.scale.set(0.88, 1.15, 0.88);
    lantern.add(bulb);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5 }));
    capTop.position.y = 0.78;
    lantern.add(capTop);
    const capBot = capTop.clone();
    capBot.position.y = -0.78;
    lantern.add(capBot);
    group.add(lantern);
  });

  // Right-side green plastic catch basket on side counter
  const sideCounter = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.2, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 })
  );
  sideCounter.position.set(8.9, 1.1, -2.8);
  group.add(sideCounter);

  const catchBasket = new THREE.Group();
  catchBasket.position.set(8.7, 2.25, -2.8);
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.48, metalness: 0.06, side: THREE.DoubleSide });
  const bFloor = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 2.4), basketMat);
  catchBasket.add(bFloor);
  [
    [2.1, 0.95, 0.12, 0, 0.48, 1.2],
    [2.1, 0.95, 0.12, 0, 0.48, -1.2],
    [0.12, 0.95, 2.4, -1.05, 0.48, 0],
    [0.12, 0.95, 2.4, 1.05, 0.48, 0],
  ].forEach(([w, h, d, x, y, z]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), basketMat);
    wall.position.set(x, y, z);
    catchBasket.add(wall);
  });
  group.add(catchBasket);

  const dummy = new THREE.Object3D();
  return {
    group,
    catchBasket,
    update(dt, time) {
      causticTex.offset.x = (time * 0.06) % 1;
      causticTex.offset.y = Math.sin(time * 0.35) * 0.08;
      tileTex.offset.x = Math.sin(time * 0.25) * 0.015;
      waterSurface.position.y = TANK.WATER_Y + Math.sin(time * 2.2) * 0.035;

      for (let i = 0; i < BUBBLE_COUNT; i++) {
        const b = bubbleData[i];
        b.y += b.speed * dt;
        if (b.y > TANK.WATER_Y - 0.08) {
          b.y = 0.12;
        }
        dummy.position.set(b.x + Math.sin(time * 3 + b.phase) * 0.12, b.y, b.z);
        dummy.scale.setScalar(b.scale * (0.85 + 0.25 * (b.y / TANK.WATER_Y)));
        dummy.updateMatrix();
        bubbles.setMatrixAt(i, dummy.matrix);
      }
      bubbles.instanceMatrix.needsUpdate = true;
    },
  };
}

/**
 * 千海大廚 Boss — stands at (0, 0, -6.8) facing +Z
 */
export function createChefBoss() {
  const group = new THREE.Group();
  group.position.set(0, 0, -6.8);

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xffcfa8, roughness: 0.48 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });

  // Double-breasted white chef coat torso (Y = 2.8..5.5)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.38, 2.9, 18), coatMat);
  torso.position.y = 4.15;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Double row of black buttons
  [-0.3, 0.3].forEach((bx) => {
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), darkMat);
      btn.position.set(bx, 4.9 - i * 0.55, 1.12 + i * 0.04);
      bodyRoot.add(btn);
    }
  });

  // Red neckerchief
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.14, 10, 20), redMat);
  scarf.rotation.x = Math.PI / 2 - 0.1;
  scarf.position.set(0, 5.42, 0.08);
  bodyRoot.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 6), redMat);
  scarfTail.rotation.x = Math.PI;
  scarfTail.position.set(0, 5.08, 0.92);
  bodyRoot.add(scarfTail);

  // "千海" red-gold chest badge
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.34),
    new THREE.MeshBasicMaterial({ map: makeChestBadgeTexture() })
  );
  badge.position.set(-0.62, 4.92, 1.07);
  badge.rotation.y = -0.36;
  bodyRoot.add(badge);

  // Head pivot (center Y = 6.45)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 6.45, 0.05);
  bodyRoot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.06, 22, 18), skinMat);
  head.scale.set(1.02, 1.0, 0.96);
  head.castShadow = true;
  headPivot.add(head);

  // Nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf4a582, roughness: 0.48 }));
  nose.position.set(0, -0.04, 1.02);
  headPivot.add(nose);

  // Smug mustache
  [-1, 1].forEach((side) => {
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), darkMat);
    stache.rotation.z = Math.PI / 2 - side * 0.25;
    stache.position.set(side * 0.26, -0.24, 0.95);
    headPivot.add(stache);
  });

  // Mouth (scales open during shouts / attacks)
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.4 }));
  mouth.scale.set(1.25, 0.35, 0.35);
  mouth.position.set(0, -0.45, 0.91);
  headPivot.add(mouth);

  // Expressive thick eyebrows
  const brows = [];
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.12), darkMat);
    brow.position.set(side * 0.36, 0.46, 0.96);
    headPivot.add(brow);
    brows.push({ mesh: brow, side });
  });

  // Iconic round glasses with flashing lenses (white flash before attack / red in Phase 4)
  const glassesFlashMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.85,
    emissive: 0xffffff,
    emissiveIntensity: 0.2,
  });
  const glassesGroup = new THREE.Group();
  [-0.38, 0.38].forEach((gx) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 22), darkMat);
    rim.position.set(gx, 0.18, 0.99);
    glassesGroup.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.25, 18), glassesFlashMat);
    lens.position.set(gx, 0.18, 0.985);
    glassesGroup.add(lens);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), darkMat);
  bridge.position.set(0, 0.19, 1.0);
  glassesGroup.add(bridge);
  headPivot.add(glassesGroup);

  // Phase 3-4 forehead anger vein
  const angerMark = new THREE.Group();
  angerMark.position.set(0.62, 0.72, 0.82);
  angerMark.visible = false;
  [0, Math.PI / 2].forEach((rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), redMat);
    m.rotation.z = rot + 0.78;
    angerMark.add(m);
  });
  headPivot.add(angerMark);

  // KO Eyes ("X X") + Spinning Stun Stars (hidden until Win cutscene)
  const koEyes = new THREE.Group();
  koEyes.visible = false;
  [-0.38, 0.38].forEach((gx) => {
    [0.78, -0.78].forEach((rot) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.08), darkMat);
      bar.position.set(gx, 0.18, 1.03);
      bar.rotation.z = rot;
      koEyes.add(bar);
    });
  });
  headPivot.add(koEyes);

  const stunStars = new THREE.Group();
  stunStars.position.set(0, 1.55, 0.25);
  stunStars.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), starMat);
    star.position.set(Math.cos(a) * 1.45, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.95);
    stunStars.add(star);
  }
  headPivot.add(stunStars);

  // Detachable tall pleated chef hat (chefHat, Y = 7.1..8.75)
  const chefHat = new THREE.Group();
  chefHat.position.set(0, 7.15, 0);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.92, 0.62, 18), coatMat);
  band.position.y = 0.31;
  chefHat.add(band);
  // Pleated puffy crown
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), coatMat);
    puff.position.set(Math.cos(a) * 0.42, 1.08, Math.sin(a) * 0.42);
    chefHat.add(puff);
  }
  const topCenter = new THREE.Mesh(new THREE.SphereGeometry(0.66, 12, 10), coatMat);
  topCenter.position.y = 1.18;
  chefHat.add(topCenter);
  group.add(chefHat);

  // Arm joints (rightArm = viewer's left side -X, leftArm = viewer's right side +X)
  const makeArm = (xPos) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xPos, 5.1, 0.15);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.45, 6, 10), coatMat);
    sleeve.position.set(0, -0.75, 0.25);
    sleeve.rotation.x = 0.32;
    shoulder.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skinMat);
    hand.position.set(0, -1.55, 0.55);
    shoulder.add(hand);
    bodyRoot.add(shoulder);
    return { shoulder, hand };
  };
  const rightArm = makeArm(-1.42);
  const leftArm = makeArm(1.42);

  return {
    group,
    parts: { bodyRoot, headPivot, chefHat, rightArm, leftArm, glassesGroup, glassesFlashMat, angerMark, koEyes, stunStars, mouth, brows },
    reset() {
      bodyRoot.position.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      chefHat.position.set(0, 7.15, 0);
      chefHat.rotation.set(0, 0, 0);
      koEyes.visible = false;
      glassesGroup.visible = true;
      stunStars.visible = false;
      angerMark.visible = false;
      glassesFlashMat.emissive.setHex(0xffffff);
      glassesFlashMat.emissiveIntensity = 0.2;
      rightArm.shoulder.rotation.set(0, 0, 0);
      leftArm.shoulder.rotation.set(0, 0, 0);
    },
    setMood(phase, flashAmount = 0) {
      brows.forEach(({ mesh, side }) => {
        const angle = 0.14 + (phase - 1) * 0.14;
        mesh.rotation.z = side * angle;
        mesh.position.y = 0.46 - (phase - 1) * 0.04;
      });
      angerMark.visible = phase >= 3;
      if (phase >= 4) {
        glassesFlashMat.emissive.setHex(0xff2a2a);
        glassesFlashMat.emissiveIntensity = 0.65 + flashAmount * 1.1;
      } else {
        glassesFlashMat.emissive.setHex(0xffffff);
        glassesFlashMat.emissiveIntensity = 0.15 + flashAmount * 1.25;
      }
      mouth.scale.y = 0.35 + (phase >= 3 ? 0.3 : 0) + flashAmount * 0.45;
    },
    setKO(active, time = 0) {
      koEyes.visible = active;
      glassesGroup.visible = !active;
      stunStars.visible = active;
      if (active) {
        stunStars.rotation.y = time * 4.8;
      }
    },
    aimArm(side, worldTarget) {
      const arm = side === 'right' ? rightArm : leftArm;
      const shoulderWorld = new THREE.Vector3();
      arm.shoulder.getWorldPosition(shoulderWorld);
      const dir = new THREE.Vector3().subVectors(worldTarget, shoulderWorld);
      const horiz = Math.hypot(dir.x, dir.z);
      arm.shoulder.rotation.y = Math.atan2(dir.x, dir.z) * 0.45;
      arm.shoulder.rotation.x = Math.max(-1.4, Math.min(0.6, -Math.atan2(dir.y, Math.max(0.5, horiz)) - 1.15));
    },
  };
}

/**
 * 大撈網 (Scoop Net) with caughtAnchor inside net bag
 */
export function createScoopNet() {
  const group = new THREE.Group();
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const handleGrip = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });

  // Chrome rim hoop (radius 1.65) lying horizontally on XZ at local origin
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.08, 10, 32), chromeMat);
  hoop.rotation.x = Math.PI / 2;
  hoop.castShadow = true;
  group.add(hoop);

  // Mesh net bag hanging below hoop
  const bagGeo = new THREE.SphereGeometry(1.6, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const bagFill = new THREE.Mesh(
    bagGeo,
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  bagFill.scale.y = 0.72;
  group.add(bagFill);

  const bagWire = new THREE.Mesh(
    bagGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.55 })
  );
  bagWire.scale.y = 0.73;
  group.add(bagWire);

  // Long handle extending upward/back toward chef (-Z, +Y)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 8.2, 10), chromeMat);
  pole.position.set(0, 2.2, -4.6);
  pole.rotation.x = Math.PI / 2 + 0.45;
  group.add(pole);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 1.4, 10), handleGrip);
  grip.position.set(0, 3.85, -7.85);
  grip.rotation.x = Math.PI / 2 + 0.45;
  group.add(grip);

  // Anchor node where scooped AI seafood wiggle inside the net
  const caughtAnchor = new THREE.Group();
  caughtAnchor.position.set(0, -0.42, 0);
  group.add(caughtAnchor);

  group.visible = false;
  return { group, caughtAnchor };
}

/**
 * 不鏽鋼長柄海鮮夾 (Stainless Steel Seafood Tongs)
 */
export function createSeafoodTongs() {
  const group = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.14, metalness: 0.94 });

  // Pivots at top handle spring, extending downward toward target (0,0,0)
  const topPivot = new THREE.Group();
  topPivot.position.set(0, 5.8, -1.6);
  group.add(topPivot);

  const leftProng = new THREE.Group();
  const rightProng = new THREE.Group();
  topPivot.add(leftProng, rightProng);

  const buildProng = (prong, side) => {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.2, 0.09), steelMat);
    shaft.position.set(side * 0.28, -3.0, 0.85);
    shaft.rotation.x = -0.26;
    shaft.castShadow = true;
    prong.add(shaft);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.12), steelMat);
    tip.position.set(side * 0.34, -5.8, 1.55);
    tip.rotation.x = -0.22;
    prong.add(tip);

    // Serrated teeth inside claw
    for (let i = 0; i < 4; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 4), steelMat);
      tooth.rotation.z = side * Math.PI / 2;
      tooth.position.set(side * 0.12, -5.5 - i * 0.18, 1.56);
      prong.add(tooth);
    }
  };
  buildProng(leftProng, -1);
  buildProng(rightProng, 1);

  const caughtAnchor = new THREE.Group();
  caughtAnchor.position.set(0, -0.1, 0);
  group.add(caughtAnchor);

  group.visible = false;
  return {
    group,
    caughtAnchor,
    setOpenAmount(amount) {
      const a = Math.max(0, Math.min(1, amount));
      leftProng.rotation.z = -a * 0.22;
      rightProng.rotation.z = a * 0.22;
    },
  };
}
