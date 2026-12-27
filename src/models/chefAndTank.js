import * as THREE from 'three';
import { buildVoxelDinerSquad } from './voxelDinerFactory.js';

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

  // Right-back green plastic catch basket on corner counter (clear of right-side flankers!)
  const sideCounter = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.2, 2.8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 })
  );
  sideCounter.position.set(9.55, 1.1, -6.2);
  group.add(sideCounter);

  const catchBasket = new THREE.Group();
  catchBasket.position.set(9.5, 2.25, -6.2);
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

const _UP = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _tmpMount = new THREE.Vector3();
const _tmpShoulder = new THREE.Vector3();

function connectShaft(shaftMesh, gripMesh, handWorld, mountWorld) {
  _tmpDir.subVectors(mountWorld, handWorld);
  const len = _tmpDir.length();
  if (len < 0.05) return;
  _tmpDir.divideScalar(len);
  _tmpMid.addVectors(handWorld, mountWorld).multiplyScalar(0.5);
  shaftMesh.position.copy(_tmpMid);
  shaftMesh.scale.set(1, len, 1);
  shaftMesh.quaternion.setFromUnitVectors(_UP, _tmpDir);

  gripMesh.position.copy(handWorld).addScaledVector(_tmpDir, 0.22);
  gripMesh.quaternion.copy(shaftMesh.quaternion);
}

/**
 * 可惡邪惡千海大廚 Boss — stands behind tank at (x, 0, -6.8) facing +Z
 */
export function createChefBoss() {
  const group = new THREE.Group();
  group.position.set(0, 0, -6.8);

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const coatMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7c39c, roughness: 0.46 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.52 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.48 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.22, metalness: 0.18 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.38 });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xfffef5, roughness: 0.2, emissive: 0x443c22, emissiveIntensity: 0.2 });

  // Broad imposing double-breasted white chef coat torso (Y = 2.8..5.6)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.48, 2.95, 18), coatMat);
  torso.position.y = 4.18;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Dark shoulder epaulets for menacing silhouette
  [-1.18, 1.18].forEach((sx) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), cuffMat);
    pad.scale.set(1.05, 0.72, 0.95);
    pad.position.set(sx, 5.25, 0.1);
    bodyRoot.add(pad);
  });

  // Double row of dark buttons
  [-0.32, 0.32].forEach((bx) => {
    for (let i = 0; i < 3; i++) {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), darkMat);
      btn.position.set(bx, 4.92 - i * 0.55, 1.24 + i * 0.04);
      bodyRoot.add(btn);
    }
  });

  // Sharp crimson neckerchief
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.15, 10, 20), redMat);
  scarf.rotation.x = Math.PI / 2 - 0.1;
  scarf.position.set(0, 5.48, 0.08);
  bodyRoot.add(scarf);
  const scarfTail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 4), redMat);
  scarfTail.rotation.x = Math.PI;
  scarfTail.position.set(0, 5.04, 1.02);
  bodyRoot.add(scarfTail);

  // "千海" red-gold chest badge
  const badge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.36),
    new THREE.MeshBasicMaterial({ map: makeChestBadgeTexture() })
  );
  badge.position.set(-0.68, 4.95, 1.18);
  badge.rotation.y = -0.36;
  bodyRoot.add(badge);

  // Head pivot (center Y = 6.52)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 6.52, 0.08);
  bodyRoot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.08, 22, 18), skinMat);
  head.scale.set(1.04, 1.02, 0.96);
  head.castShadow = true;
  headPivot.add(head);

  // Menacing brow shadow band across eye sockets
  const eyeShadow = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.42, 0.25),
    new THREE.MeshBasicMaterial({ color: 0x1e1318, transparent: true, opacity: 0.46 })
  );
  eyeShadow.position.set(0, 0.2, 0.92);
  headPivot.add(eyeShadow);

  // Sharp hooked nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 6), new THREE.MeshStandardMaterial({ color: 0xe69772, roughness: 0.48 }));
  nose.rotation.x = Math.PI / 2 + 0.18;
  nose.position.set(0, -0.04, 1.12);
  headPivot.add(nose);

  // Curled villain handlebar mustache (tips curl sharply upward!)
  [-1, 1].forEach((side) => {
    const stacheCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.05, -0.22, 1.02),
      new THREE.Vector3(side * 0.36, -0.28, 0.98),
      new THREE.Vector3(side * 0.62, -0.14, 0.86),
      new THREE.Vector3(side * 0.68, 0.02, 0.78),
    ]);
    const stache = new THREE.Mesh(new THREE.TubeGeometry(stacheCurve, 12, 0.075, 8, false), darkMat);
    headPivot.add(stache);
  });

  // Pointed villain goatee
  const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 6), darkMat);
  goatee.rotation.x = Math.PI + 0.18;
  goatee.position.set(0, -0.82, 0.84);
  headPivot.add(goatee);

  // Wide wicked toothy grin ("evilGrinGroup")
  const evilGrinGroup = new THREE.Group();
  evilGrinGroup.position.set(0, -0.46, 0.95);
  const mouthCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.30, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x450a0a, roughness: 0.45 })
  );
  evilGrinGroup.add(mouthCavity);
  const upperTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.095, 0.2), toothMat);
  upperTeeth.position.set(0, 0.08, 0.02);
  evilGrinGroup.add(upperTeeth);
  const lowerTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.19), toothMat);
  lowerTeeth.position.set(0, -0.085, 0.02);
  evilGrinGroup.add(lowerTeeth);
  // Corner fangs / wicked smirk tilt
  [-0.36, 0.36].forEach((fx) => {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), new THREE.MeshStandardMaterial({ color: 0x450a0a }));
    corner.position.set(fx, 0.08, 0.01);
    corner.rotation.z = fx > 0 ? 0.52 : -0.52;
    evilGrinGroup.add(corner);
  });
  evilGrinGroup.rotation.z = -0.06;
  headPivot.add(evilGrinGroup);

  // Fierce V-angled thick black eyebrows
  const brows = [];
  [-1, 1].forEach((side) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.145, 0.14), darkMat);
    brow.position.set(side * 0.36, 0.44, 1.02);
    brow.rotation.z = side * 0.38; // inner corners sharply slammed down!
    headPivot.add(brow);
    brows.push({ mesh: brow, side });
  });

  // Narrow slanted villain black-framed glasses + glowing sinister slit pupils behind lenses!
  const glassesFlashMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.85,
    transparent: true,
    opacity: 0.58,
    emissive: 0xffffff,
    emissiveIntensity: 0.08,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 }); // sickly gold -> blood red!
  const glassesGroup = new THREE.Group();
  [-0.38, 0.38].forEach((gx) => {
    const side = gx > 0 ? 1 : -1;
    // Glowing sinister eye pupil behind tinted lens
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pupilMat);
    pupil.scale.set(0.85, 0.68, 0.45);
    pupil.position.set(gx * 0.94, 0.18, 0.96);
    glassesGroup.add(pupil);

    // Narrow angular frame + tinted lens
    const frame = new THREE.Group();
    frame.position.set(gx, 0.2, 1.02);
    frame.rotation.z = side * 0.16;
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.28, 0.03), glassesFlashMat);
    frame.add(lens);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.06), darkMat);
    topBar.position.y = 0.15;
    frame.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.055), darkMat);
    botBar.position.y = -0.14;
    frame.add(botBar);
    [-0.27, 0.27].forEach((ex) => {
      const sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.055), darkMat);
      sideBar.position.x = ex;
      frame.add(sideBar);
    });
    glassesGroup.add(frame);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), darkMat);
  bridge.position.set(0, 0.2, 1.03);
  glassesGroup.add(bridge);
  headPivot.add(glassesGroup);

  // Phase 3-4 forehead anger vein
  const angerMark = new THREE.Group();
  angerMark.position.set(0.66, 0.72, 0.86);
  angerMark.visible = false;
  [0, Math.PI / 2].forEach((rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.06), redMat);
    m.rotation.z = rot + 0.78;
    angerMark.add(m);
  });
  headPivot.add(angerMark);

  // KO Eyes ("X X") + Spinning Stun Stars (hidden until Win cutscene)
  const koEyes = new THREE.Group();
  koEyes.visible = false;
  [-0.38, 0.38].forEach((gx) => {
    [0.78, -0.78].forEach((rot) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), darkMat);
      bar.position.set(gx, 0.18, 1.06);
      bar.rotation.z = rot;
      koEyes.add(bar);
    });
  });
  headPivot.add(koEyes);

  const stunStars = new THREE.Group();
  stunStars.position.set(0, 1.58, 0.25);
  stunStars.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), starMat);
    star.position.set(Math.cos(a) * 1.48, Math.sin(a * 2) * 0.12, Math.sin(a) * 0.96);
    stunStars.add(star);
  }
  headPivot.add(stunStars);

  // Detachable tall pleated chef hat (chefHat, Y = 7.2..8.8)
  const chefHat = new THREE.Group();
  chefHat.position.set(0, 7.22, 0.05);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.92, 0.62, 18), coatMat);
  band.position.y = 0.31;
  chefHat.add(band);
  // Menacing crimson ribbon band around hat base
  const hatRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.97, 0.96, 0.14, 18), redMat);
  hatRibbon.position.y = 0.12;
  chefHat.add(hatRibbon);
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

  // Long forward-reaching two-segment arms with black rubber seafood gloves
  const makeArm = (xPos) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xPos, 5.15, 0.2);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.05, 6, 10), coatMat);
    upperArm.position.set(0, -0.45, 0.42);
    upperArm.rotation.x = 0.72;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), coatMat);
    elbow.position.set(0, -0.92, 0.88);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.05, 6, 10), coatMat);
    forearm.position.set(0, -1.2, 1.44);
    forearm.rotation.x = 1.05;
    forearm.castShadow = true;
    shoulder.add(forearm);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.26, 10), cuffMat);
    cuff.position.set(0, -1.36, 1.82);
    cuff.rotation.x = 1.05;
    shoulder.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), gloveMat);
    hand.position.set(0, -1.48, 2.06);
    hand.castShadow = true;
    shoulder.add(hand);

    bodyRoot.add(shoulder);
    return { shoulder, hand };
  };
  const rightArm = makeArm(-1.42);
  const leftArm = makeArm(1.42);

  return {
    group,
    parts: { bodyRoot, headPivot, chefHat, rightArm, leftArm, glassesGroup, glassesFlashMat, pupilMat, angerMark, koEyes, stunStars, mouth: evilGrinGroup, brows },
    reset() {
      group.position.set(0, 0, -6.8);
      bodyRoot.position.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      chefHat.position.set(0, 7.22, 0.05);
      chefHat.rotation.set(0, 0, 0);
      koEyes.visible = false;
      glassesGroup.visible = true;
      stunStars.visible = false;
      angerMark.visible = false;
      pupilMat.color.setHex(0xfbbf24);
      glassesFlashMat.color.setHex(0x0f172a);
      glassesFlashMat.emissive.setHex(0xffffff);
      glassesFlashMat.emissiveIntensity = 0.08;
      evilGrinGroup.scale.set(1, 1, 1);
      rightArm.shoulder.rotation.set(0, 0, 0);
      leftArm.shoulder.rotation.set(0, 0, 0);
    },
    setMood(phase, flashAmount = 0) {
      brows.forEach(({ mesh, side }) => {
        const angle = 0.36 + (phase - 1) * 0.065; // menacing V-angle getting sharper!
        mesh.rotation.z = side * angle;
        mesh.position.y = 0.44 - (phase - 1) * 0.03;
      });
      angerMark.visible = phase >= 3;
      if (phase >= 3) {
        pupilMat.color.setHex(0xff1e38);
      } else {
        pupilMat.color.setHex(0xfbbf24);
      }
      if (phase >= 4) {
        glassesFlashMat.emissive.setHex(0xff1e38);
        glassesFlashMat.emissiveIntensity = 0.48 + flashAmount * 1.1;
      } else {
        glassesFlashMat.emissive.setHex(0xffffff);
        glassesFlashMat.emissiveIntensity = 0.08 + flashAmount * 1.15;
      }
      evilGrinGroup.scale.set(1 + flashAmount * 0.14, 0.95 + (phase - 1) * 0.1 + flashAmount * 0.38, 1);
    },
    setKO(active, time = 0) {
      koEyes.visible = active;
      glassesGroup.visible = !active;
      stunStars.visible = active;
      if (active) {
        stunStars.rotation.y = time * 4.8;
        evilGrinGroup.scale.set(0.65, 1.35, 1);
      }
    },
    setBodyPose({ x = 0, leanForward = 0, twistY = 0 } = {}) {
      group.position.x = Math.max(-4.4, Math.min(4.4, x));
      bodyRoot.rotation.x = leanForward;
      bodyRoot.rotation.y = twistY;
    },
    getHandWorldPos(side, outVec = new THREE.Vector3()) {
      const arm = side === 'right' ? rightArm : leftArm;
      return arm.hand.getWorldPosition(outVec);
    },
    aimArm(side, worldTarget) {
      const arm = side === 'right' ? rightArm : leftArm;
      arm.shoulder.getWorldPosition(_tmpShoulder);
      _tmpDir.subVectors(worldTarget, _tmpShoulder);
      const horiz = Math.hypot(_tmpDir.x, _tmpDir.z);
      const yaw = Math.atan2(_tmpDir.x, Math.max(0.4, _tmpDir.z));
      const pitch = Math.atan2(_tmpDir.y, Math.max(0.5, horiz));
      // Rest vector from shoulder to hand is (0, -1.48, 2.06) -> rest pitch ≈ -0.623 rad
      arm.shoulder.rotation.y = Math.max(-0.85, Math.min(0.85, yaw));
      arm.shoulder.rotation.x = Math.max(-1.05, Math.min(0.52, -(pitch + 0.62)));
    },
  };
}

export function createDinerSquad() {
  return buildVoxelDinerSquad(createScoopNet, createSeafoodTongs);
}

/**
 * 大撈網 (Scoop Net) with dynamically connected shaft anchored straight into chef's gloved fist!
 */
export function createScoopNet() {
  const group = new THREE.Group();
  const shaftGroup = new THREE.Group();
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const handleGrip = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });

  // Chrome rim hoop (radius 1.65) lying horizontally on XZ at local origin
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.088, 10, 32), chromeMat);
  hoop.rotation.x = Math.PI / 2;
  hoop.castShadow = true;
  group.add(hoop);

  // Rear chrome ferrule socket where shaft joins hoop
  const mountNode = new THREE.Object3D();
  mountNode.position.set(0, 0, -1.62);
  group.add(mountNode);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10), chromeMat);
  ferrule.rotation.x = Math.PI / 2;
  ferrule.position.set(0, 0, -1.7);
  group.add(ferrule);

  // Mesh net bag hanging below hoop
  const bagGeo = new THREE.SphereGeometry(1.6, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const bagFill = new THREE.Mesh(
    bagGeo,
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
  );
  bagFill.scale.y = 0.72;
  group.add(bagFill);

  const bagWire = new THREE.Mesh(
    bagGeo,
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.58 })
  );
  bagWire.scale.y = 0.73;
  group.add(bagWire);

  // Continuous stainless shaft bridged straight from chef hand -> hoop ferrule
  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 1.0, 10), chromeMat);
  shaftGroup.add(shaftMesh);
  const gripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 10), handleGrip);
  shaftGroup.add(gripMesh);

  // Anchor node where scooped AI seafood wiggle inside the net
  const caughtAnchor = new THREE.Group();
  caughtAnchor.position.set(0, -0.42, 0);
  group.add(caughtAnchor);

  return {
    group,
    shaftGroup,
    caughtAnchor,
    connectToHand(handWorldPos) {
      group.updateMatrixWorld(true);
      mountNode.getWorldPosition(_tmpMount);
      connectShaft(shaftMesh, gripMesh, handWorldPos, _tmpMount);
    },
  };
}

/**
 * 不鏽鋼長柄海鮮夾 (Stainless Steel Seafood Tongs) physically gripped by chef's left hand!
 */
export function createSeafoodTongs() {
  const group = new THREE.Group();
  const shaftGroup = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.14, metalness: 0.94 });
  const handleGrip = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 });

  // Compact menacing serrated pincer head (y = 0..1.95)
  const hingeNode = new THREE.Object3D();
  hingeNode.position.set(0, 1.95, 0);
  group.add(hingeNode);

  const springCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.28, 10), steelMat);
  springCap.position.set(0, 1.95, 0);
  group.add(springCap);

  const topPivot = new THREE.Group();
  topPivot.position.set(0, 1.92, 0);
  group.add(topPivot);

  const leftProng = new THREE.Group();
  const rightProng = new THREE.Group();
  topPivot.add(leftProng, rightProng);

  const buildProng = (prong, side) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.95, 0.1), steelMat);
    arm.position.set(side * 0.24, -0.95, 0);
    arm.rotation.z = side * 0.08;
    arm.castShadow = true;
    prong.add(arm);

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.22), steelMat);
    jaw.position.set(side * 0.34, -1.75, 0);
    prong.add(jaw);

    for (let i = 0; i < 4; i++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 4), steelMat);
      tooth.rotation.z = side * Math.PI / 2;
      tooth.position.set(side * 0.12, -1.52 - i * 0.15, 0);
      prong.add(tooth);
    }
  };
  buildProng(leftProng, -1);
  buildProng(rightProng, 1);

  // Continuous stainless shaft bridged straight from chef left hand -> tongs spring hinge
  const shaftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 1.0, 10), steelMat);
  shaftGroup.add(shaftMesh);
  const gripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.85, 10), handleGrip);
  shaftGroup.add(gripMesh);

  const caughtAnchor = new THREE.Group();
  caughtAnchor.position.set(0, 0.15, 0);
  group.add(caughtAnchor);

  return {
    group,
    shaftGroup,
    caughtAnchor,
    setOpenAmount(amount) {
      const a = Math.max(0, Math.min(1, amount));
      leftProng.rotation.z = -a * 0.34;
      rightProng.rotation.z = a * 0.34;
    },
    connectToHand(handWorldPos) {
      group.updateMatrixWorld(true);
      hingeNode.getWorldPosition(_tmpMount);
      connectShaft(shaftMesh, gripMesh, handWorldPos, _tmpMount);
    },
  };
}
