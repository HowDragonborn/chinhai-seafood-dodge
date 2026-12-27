import * as THREE from 'three';

// 1:1 Voxel Citizen visual DNA ported from ig_comic_factory/assets/3d/yebi/build_yebi_model.py
// (ShamShuiPoV4 AVoxelCitizen), adapted to Three.js (+Y up, +Z forward facing into tank).

function voxMat(hex, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.0,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

function addBox(parent, w, h, d, x, y, z, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function scaleColor(hex, factor) {
  const c = new THREE.Color(hex);
  c.r = Math.min(1, c.r * factor);
  c.g = Math.min(1, c.g * factor);
  c.b = Math.min(1, c.b * factor);
  return c.getHex();
}

// ===== Shared Canvas Textures for signature voxel props =====
function makeEcoBagTex() {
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
  ctx.font = '900 66px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.fillText('回本', 128, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
  ctx.fillText('環保袋', 128, 170);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSingletTex() {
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
  ctx.fillText('回本', 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLivePhoneTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(14, 18, 100, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIVE ●', 64, 39);
  ctx.fillStyle = '#fde047';
  ctx.font = '900 26px "Microsoft JhengHei", sans-serif';
  ctx.fillText('千海', 64, 120);
  ctx.fillText('即撈!', 64, 156);
  ctx.fillStyle = '#fb7185';
  ctx.font = '700 22px sans-serif';
  ctx.fillText('♥ 9.9k', 64, 210);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ===== 3D Comic Speech Bubble System =====
function renderBubbleCanvas(text, style = 'normal') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 148);

  const schemes = {
    normal: { bg: '#fffef5', border: '#111827', fg: '#111827' },
    laugh: { bg: '#fef08a', border: '#b45309', fg: '#78350f' },
    rage: { bg: '#fee2e2', border: '#dc2626', fg: '#991b1b' },
    panic: { bg: '#e0f2fe', border: '#0284c7', fg: '#0c4a6e' },
  };
  const sc = schemes[style] || schemes.normal;

  // Rounded comic balloon
  const x = 16, y = 10, w = 480, h = 100, r = 28;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(286, y + h);
  ctx.lineTo(256, 140); // comic pointer tail
  ctx.lineTo(226, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = sc.bg;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = sc.border;
  ctx.stroke();

  // Dynamic bold font fit for mobile Threads legibility
  let fontSize = 44;
  if (text.length >= 13) fontSize = 33;
  else if (text.length >= 10) fontSize = 38;
  ctx.fillStyle = sc.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${fontSize}px "Microsoft JhengHei", "Noto Sans TC", "PingFang HK", sans-serif`;
  ctx.fillText(text, 256, 61);
  return c;
}

function createSpeechBubble(parent, yOffset = 2.52) {
  const tex = new THREE.CanvasTexture(renderBubbleCanvas('...', 'normal'));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(0, yOffset, 0.25);
  sprite.scale.set(5.4, 1.56, 1);
  sprite.renderOrder = 25;
  sprite.visible = false;
  parent.add(sprite);

  let timer = 0;
  let duration = 2.2;

  return {
    sprite,
    isActive: () => timer > 0,
    say(text, dur = 2.3, style = 'normal') {
      const nextCanvas = renderBubbleCanvas(text, style);
      mat.map.dispose();
      const nextTex = new THREE.CanvasTexture(nextCanvas);
      nextTex.colorSpace = THREE.SRGBColorSpace;
      mat.map = nextTex;
      mat.needsUpdate = true;
      duration = dur;
      timer = dur;
      sprite.visible = true;
    },
    clear() {
      timer = 0;
      sprite.visible = false;
    },
    update(dt) {
      if (timer <= 0) return;
      timer -= dt;
      if (timer <= 0) {
        sprite.visible = false;
        return;
      }
      const elapsed = duration - timer;
      const pop = elapsed < 0.14 ? 0.45 + (elapsed / 0.14) * 0.62 : elapsed < 0.22 ? 1.07 - ((elapsed - 0.14) / 0.08) * 0.07 : 1.0;
      sprite.scale.set(5.4 * pop, 1.56 * pop, 1);
      mat.opacity = timer < 0.35 ? Math.max(0, timer / 0.35) : 1;
    },
  };
}

// ===== Dialogue Bank (35+ hilarious HK Chinhai Cantonese lines!) =====
const DIALOGUES = {
  idle: [
    '流晒口水呀！！🤤',
    '今日必食回本！！',
    '大頭蝦好肥美呀！',
    '排咗兩個鐘終於到我！',
    'CCTV冇影住我袋呀嘛👀',
    '唔好走呀靚蝦！',
    '好想白灼蘸豉油！',
    '今晚放題食夠30隻！',
    '快啲撈多幾隻！',
    '爆膏呀！我要爆膏！',
  ],
  attack: {
    auntie: ['塞滿個環保袋！', '大媽出手唔好走！', '呢隻最大隻歸我！'],
    uncle: ['睇我大夾夾爆你！', '正呀配凍啤酒！', '回本全靠呢一夾！'],
    hk_girl: ['唔好郁我要影Story！', 'LIVE觀眾睇我撈！', '嘩好靚呀夾隻先！'],
    hoodie: ['我流咗三尺口水啦！', '今晚食夠100蚊一隻！', '爆膏大頭蝦別走！'],
    left_net: ['左邊包抄你！！', '想走去邊呀？！', '掃蟹師兄落網啦！'],
    left_tongs: ['側面偷襲夾死你！', '呢邊有隻大頭蝦！', '快手夾起落鍋！'],
    right_tongs: ['右翼封死你退路！', '餓到發癲啦！！', '大夾準備咔嚓！'],
    right_net: ['右邊打卡開撈！', '網網千斤撈晒佢！', '睇你仲走得去邊！'],
  },
  scoop: [
    '哈哈撈中啦！！',
    '正呀即刻落鍋！',
    '回本＋1隻！爽！',
    '呢隻又大又鮮！',
    '今晚賺晒啦！！',
    '開餐啦喂！！',
  ],
  miss: [
    '喂隻蝦識飄移嘅？！',
    '哎呀甩手添！',
    '隻蝦練過輕功？！',
    '唔服氣再撈過！',
    '走咁快做乜呀？！',
  ],
  catch: [
    '哈哈捉到你啦蝦王！',
    '今晚第一碟白灼就係你！',
    '爆膏大頭蝦入鍋啦！',
    '終於夾到你啦！！',
  ],
  panic: [
    '救命呀隻蝦打人！！',
    '我個環保袋飛走咗😭',
    '嘩大頭蝦反殺呀！',
    '唔敢食放題啦😭',
    '報警呀CCTV呀！！',
    '我條大金鏈甩咗！',
  ],
};

// ===== Exact 1:1 AVoxelCitizen Hair Cloud Generator =====
function buildVoxelHair(headPivot, hairHex, hairStyle = 'cloud') {
  const hBase = voxMat(hairHex);
  const hMid = voxMat(scaleColor(hairHex, 1.24));
  const hLit = voxMat(scaleColor(hairHex, 1.48));

  if (hairStyle === 'bald_sides') {
    // Classic HK uncle receding crown with blocky side/back hair tufts
    addBox(headPivot, 0.28, 0.56, 0.72, -0.78, 0.14, -0.06, hBase);
    addBox(headPivot, 0.28, 0.56, 0.72, 0.78, 0.14, -0.06, hBase);
    addBox(headPivot, 1.42, 0.48, 0.36, 0, 0.12, -0.68, hMid);
    return;
  }

  if (hairStyle === 'cap') {
    const capMat = voxMat(0x1d4ed8);
    const brimMat = voxMat(0x1e3a8a);
    addBox(headPivot, 1.44, 0.44, 1.26, 0, 0.62, -0.02, capMat);
    addBox(headPivot, 1.28, 0.22, 0.68, 0, 0.44, 0.74, brimMat);
    addBox(headPivot, 1.40, 0.38, 0.36, 0, 0.16, -0.64, hBase);
    return;
  }

  // Ported 32-bit seed voxel hair cloud (build_yebi_model.py L648-L677)
  const cell = 0.24;
  for (let ix = -3; ix <= 3; ix++) {
    for (let iy = 0; iy <= 3; iy++) {
      for (let iz = -3; iz <= 2; iz++) {
        const seed = (((ix + 9) * 73856093) ^ ((iz + 9) * 19349663) ^ ((iy + 3) * 83492791)) >>> 0;
        const px = ix * cell;
        const py = 0.22 + iy * cell;
        const pz = iz * cell - 0.08;
        const rounded = (px / 0.86) ** 2 + (pz / 0.80) ** 2 + ((py - 0.42) / 0.68) ** 2;
        if (rounded > 1.52 || py > 1.02) continue;
        const isCrown = py > 0.60;
        const isBack = pz < -0.44;
        const isSide = Math.abs(px) > 0.62 && py > 0.26;
        const isFringe = pz > 0.40 && py > 0.42 + ((ix + 4) % 3) * 0.07;
        if (!isCrown && !isBack && !isSide && !isFringe) continue;
        if (rounded > 1.25 && seed % 5 === 0) continue;
        const m = seed % 7 === 0 ? hLit : seed % 3 === 0 ? hMid : hBase;
        addBox(headPivot, cell + 0.02, cell + 0.02, cell + 0.02, px, py, pz, m);
      }
    }
  }
  // Signature messy voxel crown tufts (Yebi DNA!)
  addBox(headPivot, 0.30, 0.22, 0.28, -0.24, 0.98, -0.02, hMid);
  addBox(headPivot, 0.32, 0.20, 0.28, 0.18, 0.95, -0.18, hBase);

  if (hairStyle === 'long') {
    addBox(headPivot, 0.28, 1.08, 0.46, -0.78, -0.16, -0.16, hBase);
    addBox(headPivot, 0.28, 1.08, 0.46, 0.78, -0.16, -0.16, hBase);
  }
  if (hairStyle === 'perm') {
    addBox(headPivot, 0.44, 0.44, 0.44, -0.82, 0.56, -0.14, hMid);
    addBox(headPivot, 0.44, 0.44, 0.44, 0.82, 0.56, -0.14, hMid);
    addBox(headPivot, 0.56, 0.40, 0.52, 0, 1.02, -0.06, hBase);
  }
  if (hairStyle === 'spiky') {
    for (let i = -2; i <= 2; i++) {
      addBox(headPivot, 0.22, 0.40, 0.24, i * 0.26, 0.98 + (i % 2 === 0 ? 0.1 : 0), 0.02, hLit);
    }
  }
}

// ===== Animated Voxel Drool Rig ("垂涎三尺"!) =====
function makeVoxelDrool(headPivot, dual = false) {
  const mat = voxMat(0x7dd3fc, {
    roughness: 0.12,
    transparent: true,
    opacity: 0.88,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.42,
  });
  const xs = dual ? [-0.22, 0.22] : [0.2];
  const rigs = xs.map((dx, idx) => {
    const stream = addBox(headPivot, 0.11, 0.48, 0.11, dx, -0.44, 0.68, mat);
    const bead = addBox(headPivot, 0.15, 0.18, 0.15, dx, -0.78, 0.68, mat);
    return { stream, bead, dx, idx };
  });
  return {
    update(time, hidden = false) {
      rigs.forEach(({ stream, bead, dx, idx }) => {
        stream.visible = !hidden;
        bead.visible = !hidden;
        if (hidden) return;
        const cycle = (time * (1.28 + idx * 0.22) + idx * 0.45) % 1.0;
        const lenScale = 0.68 + Math.sin(cycle * Math.PI) * 0.82;
        stream.scale.set(1, lenScale, 1);
        stream.position.set(dx, -0.26 - 0.24 * lenScale, 0.68);
        bead.position.set(dx, -0.52 - cycle * 0.62, 0.68);
      });
    },
  };
}

// ===== Build Single Voxel Citizen Diner =====
function buildVoxelDiner(spec, createScoopNet, createSeafoodTongs) {
  const isActive = Boolean(spec.toolType);
  const group = new THREE.Group();
  group.position.set(spec.baseX, spec.baseY ?? 0, spec.baseZ);
  group.rotation.y = spec.facingYaw ?? 0;

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // Palette derived from AVoxelCitizen jacket layering
  const jBase = voxMat(spec.jacketHex);
  const jLight = voxMat(scaleColor(spec.jacketHex, 1.24));
  const jDark = voxMat(scaleColor(spec.jacketHex, 0.72));
  const teeMat = spec.shirtTex
    ? new THREE.MeshStandardMaterial({ map: spec.shirtTex, roughness: 0.62 })
    : voxMat(spec.teeHex ?? 0xe4ddcf);
  const skinMat = voxMat(spec.skinHex ?? 0xeabda2);
  const blushMat = voxMat(0xd29c91);
  const darkMat = voxMat(0x17171e);
  const redMat = voxMat(0xdc2626);

  // --- Boxy Torso (Y = 2.4..4.45) ---
  addBox(bodyRoot, 1.48, 1.85, 0.96, 0, 3.45, -0.06, jBase);
  addBox(bodyRoot, 1.42, 0.30, 1.04, 0, 4.26, -0.02, jLight); // shoulder highlight cap
  addBox(bodyRoot, 1.48, 0.24, 1.02, 0, 2.52, -0.06, jDark);  // bottom hem
  addBox(bodyRoot, 0.74, 1.72, 0.16, 0, 3.40, 0.42, teeMat);  // inner T-shirt chest panel
  addBox(bodyRoot, 0.32, 1.48, 0.22, -0.58, 3.55, 0.42, jLight); // lapels
  addBox(bodyRoot, 0.32, 1.48, 0.22, 0.58, 3.55, 0.42, jBase);
  addBox(bodyRoot, 0.64, 0.38, 0.60, 0, 4.52, 0.0, skinMat); // neck block

  // --- Boxy Head Pivot (Y = 5.18) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 5.18, 0.0);
  bodyRoot.add(headPivot);

  addBox(headPivot, 1.42, 1.24, 1.22, 0, 0.12, 0.0, skinMat); // main voxel cube head!
  addBox(headPivot, 1.14, 0.22, 1.08, 0, -0.44, 0.02, skinMat); // chin cube
  addBox(headPivot, 0.24, 0.48, 0.36, -0.80, 0.06, -0.04, skinMat); // left ear
  addBox(headPivot, 0.24, 0.48, 0.36, 0.80, 0.06, -0.04, skinMat);  // right ear
  addBox(headPivot, 0.24, 0.11, 0.06, -0.48, -0.10, 0.62, blushMat); // blush pixels
  addBox(headPivot, 0.24, 0.11, 0.06, 0.48, -0.10, 0.62, blushMat);
  addBox(headPivot, 0.14, 0.14, 0.12, 0, -0.04, 0.65, blushMat); // small square nose

  // Exact AVoxelCitizen hair cloud + custom style
  buildVoxelHair(headPivot, spec.hairHex ?? 0x29252b, spec.hairStyle ?? 'cloud');

  // --- Boxy Eyes, Pupils, Glasses, Brows ---
  const eyeGroup = new THREE.Group();
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  [-0.36, 0.36].forEach((ex) => {
    const side = ex > 0 ? 1 : -1;
    addBox(eyeGroup, 0.34, 0.30, 0.08, ex, 0.18, 0.61, voxMat(0xfcf1db)); // cream sclera
    addBox(eyeGroup, 0.20, 0.24, 0.08, ex * 0.96, 0.16, 0.64, pupilMat);  // glowing greedy iris
    addBox(eyeGroup, 0.12, 0.12, 0.06, ex * 0.96, 0.20, 0.67, darkMat);   // crisp dark center
    addBox(eyeGroup, 0.08, 0.08, 0.05, ex + 0.06, 0.24, 0.69, voxMat(0xffffff)); // pixel glint
    if (spec.glasses === 'thick' || spec.glasses === 'thin') {
      const fMat = voxMat(spec.glasses === 'thick' ? 0x111827 : 0x334155);
      addBox(eyeGroup, 0.44, 0.06, 0.07, ex, 0.35, 0.69, fMat);
      addBox(eyeGroup, 0.44, 0.05, 0.07, ex, 0.02, 0.69, fMat);
      addBox(eyeGroup, 0.05, 0.38, 0.07, ex - 0.22 * side, 0.18, 0.69, fMat);
      addBox(eyeGroup, 0.05, 0.38, 0.07, ex + 0.22 * side, 0.18, 0.69, fMat);
    }
  });
  headPivot.add(eyeGroup);

  const brows = [];
  [-1, 1].forEach((side) => {
    const b = addBox(headPivot, 0.42, 0.11, 0.09, side * 0.36, 0.44, 0.65, darkMat);
    b.rotation.z = side * 0.28;
    brows.push({ mesh: b, side });
  });

  if (spec.mustache) {
    addBox(headPivot, 0.34, 0.12, 0.1, -0.22, -0.18, 0.65, darkMat);
    addBox(headPivot, 0.34, 0.12, 0.1, 0.22, -0.18, 0.65, darkMat);
  }

  // Open hungry square mouth + pink pixel tongue + drool!
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.32, 0.62);
  addBox(mouthGroup, 0.56, 0.28, 0.12, 0, 0, 0, voxMat(0x4a161b));
  addBox(mouthGroup, 0.48, 0.07, 0.14, 0, 0.09, 0.01, voxMat(0xfffef5));
  const tongue = addBox(mouthGroup, 0.26, 0.16, 0.22, 0.06, -0.10, 0.10, voxMat(0xfb7185, { emissive: 0x881337, emissiveIntensity: 0.22 }));
  headPivot.add(mouthGroup);

  const drool = makeVoxelDrool(headPivot, spec.dualDrool);

  // Anger mark (Phase 3-4)
  const angerMark = new THREE.Group();
  angerMark.position.set(0.56, 0.58, 0.62);
  angerMark.visible = false;
  [0, Math.PI / 2].forEach((rot) => {
    const m = addBox(angerMark, 0.26, 0.08, 0.06, 0, 0, 0, redMat);
    m.rotation.z = rot + 0.78;
  });
  headPivot.add(angerMark);

  // KO X_X voxel eyes + 4 spinning voxel gold stars
  const koEyes = new THREE.Group();
  koEyes.visible = false;
  [-0.36, 0.36].forEach((ex) => {
    [0.78, -0.78].forEach((rot) => {
      const bar = addBox(koEyes, 0.34, 0.09, 0.08, ex, 0.18, 0.68, darkMat);
      bar.rotation.z = rot;
    });
  });
  headPivot.add(koEyes);

  const stunStars = new THREE.Group();
  stunStars.position.set(0, 1.38, 0.1);
  stunStars.visible = false;
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), starMat);
    star.position.set(Math.cos(a) * 1.15, Math.sin(a * 2) * 0.1, Math.sin(a) * 0.85);
    star.rotation.set(0.6, 0.6, 0.6);
    stunStars.add(star);
  }
  headPivot.add(stunStars);

  // --- Boxy Two-Segment Arms ---
  const makeArm = (xPos, isToolHand) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(xPos, 4.18, 0.06);
    if (isToolHand) {
      const up = addBox(shoulder, 0.44, 0.96, 0.48, 0, -0.34, 0.32, jBase);
      up.rotation.x = 0.72;
      addBox(shoulder, 0.46, 0.24, 0.50, 0, -0.68, 0.68, jLight);
      const fore = addBox(shoulder, 0.40, 0.96, 0.42, 0, -0.94, 1.18, jBase);
      fore.rotation.x = 1.05;
      addBox(shoulder, 0.42, 0.22, 0.42, 0, -1.08, 1.56, jDark);
      const hand = addBox(shoulder, 0.40, 0.36, 0.40, 0, -1.18, 1.82, voxMat(0x111827, { roughness: 0.3 }));
      return { shoulder, hand };
    }
    const arm = addBox(shoulder, 0.42, 1.18, 0.46, 0, -0.52, 0.22, jBase);
    arm.rotation.x = 0.35;
    const hand = addBox(shoulder, 0.38, 0.34, 0.38, 0, -1.08, 0.42, skinMat);
    return { shoulder, hand };
  };
  const activeArm = makeArm(-0.98, isActive);
  const offArm = makeArm(0.98, false);
  bodyRoot.add(activeArm.shoulder, offArm.shoulder);

  // --- Signature Voxel Props (and flyingProp for Win KO!) ---
  let flyingProp = null;
  let flyingPropOrigin = new THREE.Vector3(0, 4.8, 0.4);

  if (spec.prop === 'ecobag') {
    const bagG = new THREE.Group();
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 1.32, 0.48),
      new THREE.MeshStandardMaterial({ map: makeEcoBagTex(), roughness: 0.55 })
    );
    bagG.add(bag);
    addBox(bagG, 0.14, 0.56, 0.14, -0.34, 0.88, 0, voxMat(0xfef08a));
    addBox(bagG, 0.14, 0.56, 0.14, 0.34, 0.88, 0, voxMat(0xfef08a));
    addBox(bagG, 0.82, 0.14, 0.14, 0, 1.12, 0, voxMat(0xfef08a));
    bagG.position.set(1.18, 3.65, 0.52);
    bagG.rotation.y = -0.22;
    bodyRoot.add(bagG);
    flyingProp = bagG;
    flyingPropOrigin.copy(bagG.position);
  } else if (spec.prop === 'goldchain') {
    const cg = new THREE.Group();
    const gMat = voxMat(0xfacc15, { metalness: 0.9, roughness: 0.18, emissive: 0x713f12, emissiveIntensity: 0.25 });
    for (let i = -2; i <= 2; i++) {
      addBox(cg, 0.22, 0.22, 0.14, i * 0.22, Math.abs(i) * 0.18, 0.52, gMat);
    }
    addBox(cg, 0.42, 0.42, 0.16, 0, -0.26, 0.56, gMat);
    cg.position.set(0, 4.18, 0.05);
    bodyRoot.add(cg);
    flyingProp = cg;
    flyingPropOrigin.copy(cg.position);
  } else if (spec.prop === 'livephone') {
    offArm.shoulder.rotation.x = -1.65;
    const pg = new THREE.Group();
    addBox(pg, 0.44, 0.82, 0.10, 0, 0, 0, voxMat(0x0f172a));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.72), new THREE.MeshBasicMaterial({ map: makeLivePhoneTex() }));
    scr.position.z = 0.055;
    pg.add(scr);
    pg.position.set(1.18, 5.55, 0.72);
    bodyRoot.add(pg);
    flyingProp = pg;
    flyingPropOrigin.copy(pg.position);
  } else if (spec.prop === 'headphones') {
    const hg = new THREE.Group();
    const rMat = voxMat(0xef4444, { roughness: 0.3, metalness: 0.3 });
    addBox(hg, 1.06, 0.16, 0.18, 0, 0.42, 0.1, darkMat);
    addBox(hg, 0.24, 0.48, 0.42, -0.58, 0.16, 0.26, rMat);
    addBox(hg, 0.24, 0.48, 0.42, 0.58, 0.16, 0.26, rMat);
    hg.position.set(0, 4.25, 0.22);
    bodyRoot.add(hg);
    flyingProp = hg;
    flyingPropOrigin.copy(hg.position);
  } else if (spec.prop === 'bow') {
    const bg = new THREE.Group();
    const bMat = voxMat(0xec4899);
    addBox(bg, 0.34, 0.26, 0.18, -0.26, 0, 0, bMat);
    addBox(bg, 0.34, 0.26, 0.18, 0.26, 0, 0, bMat);
    addBox(bg, 0.18, 0.18, 0.22, 0, 0, 0.04, bMat);
    bg.position.set(0, 6.26, 0.28);
    bodyRoot.add(bg);
    flyingProp = bg;
    flyingPropOrigin.copy(bg.position);
  } else if (spec.prop === 'bucket_blue' || spec.prop === 'bucket_red') {
    offArm.shoulder.rotation.x = -1.1;
    const bMat = voxMat(spec.prop === 'bucket_blue' ? 0x0284c7 : 0xdc2626);
    addBox(bodyRoot, 0.64, 0.66, 0.64, 1.06, 4.78, 0.85, bMat);
  } else if (spec.prop === 'chopsticks') {
    offArm.shoulder.rotation.x = -1.25;
    addBox(bodyRoot, 0.08, 1.35, 0.08, 0.96, 5.15, 0.82, voxMat(0xb45309));
    addBox(bodyRoot, 0.08, 1.35, 0.08, 1.12, 5.15, 0.82, voxMat(0xb45309));
  }

  // Optional speech bubble hanging cleanly above head
  const bubble = createSpeechBubble(headPivot, 2.52);

  const tool = isActive ? (spec.toolType === 'net' ? createScoopNet() : createSeafoodTongs()) : null;
  if (tool) {
    tool.group.rotation.y = spec.facingYaw ?? 0;
  }

  const _tmpLocal = new THREE.Vector3();
  const _tmpHand = new THREE.Vector3();

  return {
    id: spec.id,
    name: spec.name,
    shortName: spec.shortName,
    catchLine: spec.catchLine,
    side: spec.side, // 'top' | 'left' | 'right' | 'crowd'
    facingYaw: spec.facingYaw ?? 0,
    toolType: spec.toolType ?? null,
    baseX: spec.baseX,
    baseZ: spec.baseZ,
    group,
    tool,
    bubble,
    flyingProp,
    flyingPropOrigin: flyingPropOrigin.clone(),
    parts: { bodyRoot, headPivot, activeArm, offArm, eyeGroup, pupilMat, brows, mouthGroup, tongue, angerMark, koEyes, stunStars },
    reset() {
      group.position.set(spec.baseX, spec.baseY ?? 0, spec.baseZ);
      group.rotation.y = spec.facingYaw ?? 0;
      bodyRoot.position.set(0, 0, 0);
      bodyRoot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      koEyes.visible = false;
      eyeGroup.visible = true;
      stunStars.visible = false;
      angerMark.visible = false;
      pupilMat.color.setHex(0xfbbf24);
      mouthGroup.scale.set(1, 1, 1);
      activeArm.shoulder.rotation.set(0, 0, 0);
      offArm.shoulder.rotation.set(spec.prop === 'livephone' ? -1.65 : spec.prop === 'chopsticks' ? -1.25 : spec.prop === 'bucket_blue' || spec.prop === 'bucket_red' ? -1.1 : 0, 0, 0);
      bubble.clear();
      if (flyingProp) {
        flyingProp.position.copy(flyingPropOrigin);
        flyingProp.rotation.set(0, spec.prop === 'ecobag' ? -0.22 : 0, 0);
      }
    },
    setMood(phase, flashAmount = 0) {
      brows.forEach(({ mesh, side }) => {
        mesh.rotation.z = side * (0.28 + (phase - 1) * 0.08);
        mesh.position.y = 0.44 - (phase - 1) * 0.025;
      });
      angerMark.visible = phase >= 3;
      pupilMat.color.setHex(phase >= 3 ? 0xff1e38 : 0xfbbf24);
      mouthGroup.scale.set(1 + flashAmount * 0.12, 0.94 + (phase - 1) * 0.1 + flashAmount * 0.32, 1);
    },
    updateDrool(time, hidden = false) {
      drool.update(time, hidden);
      tongue.visible = !hidden;
      if (!hidden) {
        tongue.position.x = Math.sin(time * 5.0 + spec.baseX + spec.baseZ) * 0.08;
      }
    },
    setKO(active, time = 0) {
      koEyes.visible = active;
      eyeGroup.visible = !active;
      stunStars.visible = active;
      if (active) {
        stunStars.rotation.y = time * 4.8;
      }
    },
    setPose({ x = spec.baseX, z = spec.baseZ, leanForward = 0, twistY = 0, bobY = 0 } = {}) {
      group.position.set(x, (spec.baseY ?? 0), z);
      bodyRoot.rotation.x = leanForward;
      bodyRoot.rotation.y = twistY;
      bodyRoot.position.y = bobY;
    },
    setToolVisible(vis) {
      if (!tool) return;
      tool.group.visible = vis;
      tool.shaftGroup.visible = vis;
    },
    syncTool(worldTarget, tongOpen = 0.55) {
      if (!tool) return;
      tool.group.position.copy(worldTarget);
      tool.group.rotation.y = spec.facingYaw ?? 0;
      if (spec.toolType === 'tongs') {
        tool.setOpenAmount(tongOpen);
      }
      // Convert worldTarget into bodyRoot local coordinates so LEFT/RIGHT/TOP arms ALL aim cleanly!
      bodyRoot.updateMatrixWorld(true);
      bodyRoot.worldToLocal(_tmpLocal.copy(worldTarget));
      const dx = _tmpLocal.x - activeArm.shoulder.position.x;
      const dy = _tmpLocal.y - activeArm.shoulder.position.y;
      const dz = _tmpLocal.z - activeArm.shoulder.position.z;
      const horiz = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, Math.max(0.4, dz));
      const pitch = Math.atan2(dy, Math.max(0.5, horiz));
      activeArm.shoulder.rotation.y = Math.max(-0.92, Math.min(0.92, yaw));
      activeArm.shoulder.rotation.x = Math.max(-1.05, Math.min(0.58, -(pitch + 0.58)));

      group.updateMatrixWorld(true);
      activeArm.hand.getWorldPosition(_tmpHand);
      tool.connectToHand(_tmpHand);
    },
  };
}

export function buildVoxelDinerSquad(createScoopNet, createSeafoodTongs) {
  const root = new THREE.Group();

  // ===== 8 Active Voxel Raiders across TOP (4) + LEFT (2) + RIGHT (2) =====
  const ACTIVE_SPECS = [
    // TOP (Z = -6.3, facing +Z)
    { id: 'auntie', name: '掃貨環保袋師奶', shortName: '環保袋師奶', catchLine: '「環保袋師奶：呢隻爆膏大頭蝦塞入環保袋…唔係，落鍋先！」', side: 'top', facingYaw: 0, toolType: 'net', baseX: -4.5, baseZ: -6.3, jacketHex: 0xa21caf, hairHex: 0x5c2620, hairStyle: 'perm', glasses: 'thin', prop: 'ecobag' },
    { id: 'uncle', name: '大金鏈背心阿叔', shortName: '大金鏈阿叔', catchLine: '「大金鏈阿叔：正呀！鮮甜爆膏配凍啤酒，今日必食回本！」', side: 'top', facingYaw: 0, toolType: 'tongs', baseX: -1.5, baseZ: -6.3, jacketHex: 0xe2e8f0, shirtTex: makeSingletTex(), hairHex: 0x1f2937, hairStyle: 'bald_sides', mustache: true, dualDrool: true, prop: 'goldchain' },
    { id: 'hk_girl', name: '打卡開LIVE港女', shortName: 'LIVE 港女', catchLine: '「LIVE 港女：家陣即刻影 Story 先！嘩好肥美呀～」', side: 'top', facingYaw: 0, toolType: 'tongs', baseX: 1.5, baseZ: -6.3, jacketHex: 0xf472b6, hairHex: 0x92400e, hairStyle: 'long', prop: 'livephone' },
    { id: 'hoodie', name: '流口水Hoodie回本仔', shortName: '回本仔', catchLine: '「回本仔：流晒口水啦！120分鐘食夠30隻大頭蝦先走！」', side: 'top', facingYaw: 0, toolType: 'net', baseX: 4.5, baseZ: -6.3, jacketHex: 0x2563eb, hairHex: 0x111827, hairStyle: 'spiky', glasses: 'thick', dualDrool: true, prop: 'headphones' },

    // LEFT flank (X = -8.65, facing +X into tank!)
    { id: 'left_net', name: '左側掃蟹師兄', shortName: '掃蟹師兄', catchLine: '「掃蟹師兄：左邊偷襲得手！呢隻蝦真係肥美！」', side: 'left', facingYaw: Math.PI / 2, toolType: 'net', baseX: -8.65, baseZ: -1.7, jacketHex: 0x0f766e, hairHex: 0x29252b, hairStyle: 'cap', prop: 'bucket_blue' },
    { id: 'left_tongs', name: '左側搶蝦大叔', shortName: '搶蝦大叔', catchLine: '「搶蝦大叔：左翼夾實唔放手！即刻落邊爐！」', side: 'left', facingYaw: Math.PI / 2, toolType: 'tongs', baseX: -8.65, baseZ: 1.7, jacketHex: 0xb45309, hairHex: 0x271919, hairStyle: 'cloud', mustache: true, dualDrool: true, prop: 'chopsticks' },

    // RIGHT flank (X = +8.65, facing -X into tank!)
    { id: 'right_tongs', name: '右側放題肥仔', shortName: '放題肥仔', catchLine: '「放題肥仔：右邊包抄成功！好餓呀要連殼吞！」', side: 'right', facingYaw: -Math.PI / 2, toolType: 'tongs', baseX: 8.65, baseZ: -1.7, jacketHex: 0x778c71, hairHex: 0x1f2937, hairStyle: 'spiky', glasses: 'thick', dualDrool: true, prop: 'chopsticks' },
    { id: 'right_net', name: '右側打卡妹', shortName: '打卡妹', catchLine: '「打卡妹：右翼一網打盡！影相放 Threads 先！」', side: 'right', facingYaw: -Math.PI / 2, toolType: 'net', baseX: 8.65, baseZ: 1.7, jacketHex: 0xbe123c, hairHex: 0x54433d, hairStyle: 'long', prop: 'bow' },
  ];

  // ===== 3 Back-row Peeking Voxel Crowd Members =====
  const CROWD_SPECS = [
    { id: 'crowd_0', name: '阿伯', shortName: '阿伯', side: 'crowd', facingYaw: 0, baseX: -3.0, baseY: 0.55, baseZ: -8.4, jacketHex: 0x365b70, hairHex: 0x334155, hairStyle: 'cap', prop: 'bucket_blue' },
    { id: 'crowd_1', name: '肥仔王', shortName: '肥仔王', side: 'crowd', facingYaw: 0, baseX: 0.0, baseY: 0.55, baseZ: -8.4, jacketHex: 0xd97706, hairHex: 0x111827, hairStyle: 'cloud', dualDrool: true, prop: 'chopsticks' },
    { id: 'crowd_2', name: '排隊OL', shortName: '排隊OL', side: 'crowd', facingYaw: 0, baseX: 3.0, baseY: 0.55, baseZ: -8.4, jacketHex: 0x6d28d9, hairHex: 0x271919, hairStyle: 'long', glasses: 'thin', dualDrool: true, prop: 'bucket_red' },
  ];

  const diners = ACTIVE_SPECS.map((sp) => buildVoxelDiner(sp, createScoopNet, createSeafoodTongs));
  const crowd = CROWD_SPECS.map((sp) => buildVoxelDiner(sp, createScoopNet, createSeafoodTongs));
  const allCharacters = [...diners, ...crowd];
  allCharacters.forEach((c) => root.add(c.group));

  let chatterTimer = 0.2;
  let lineCursor = 0;

  function activeBubbleCount() {
    let n = 0;
    for (let i = 0; i < allCharacters.length; i++) {
      if (allCharacters[i].bubble.isActive()) n++;
    }
    return n;
  }

  function triggerLine(diner, category, customText = null, dur = 2.3) {
    if (!diner) return;
    const isPriority = category === 'catch' || category === 'panic';
    if (!isPriority && activeBubbleCount() >= 3) return;
    let text = customText;
    let style = 'normal';
    if (!text) {
      if (category === 'attack') {
        const list = DIALOGUES.attack[diner.id] || DIALOGUES.idle;
        text = list[(lineCursor++) % list.length];
        style = 'rage';
      } else if (category === 'scoop') {
        text = DIALOGUES.scoop[(lineCursor++) % DIALOGUES.scoop.length];
        style = 'laugh';
      } else if (category === 'miss') {
        text = DIALOGUES.miss[(lineCursor++) % DIALOGUES.miss.length];
        style = 'panic';
      } else if (category === 'catch') {
        text = DIALOGUES.catch[(lineCursor++) % DIALOGUES.catch.length];
        style = 'laugh';
      } else if (category === 'panic') {
        text = DIALOGUES.panic[(lineCursor++) % DIALOGUES.panic.length];
        style = 'panic';
      } else {
        text = DIALOGUES.idle[(lineCursor++) % DIALOGUES.idle.length];
      }
    }
    diner.bubble.say(text, dur, style);
  }

  return {
    group: root,
    diners,
    crowd,
    allTools: diners.map((d) => d.tool),
    triggerLine,
    resetAll() {
      allCharacters.forEach((c) => c.reset());
      chatterTimer = 0.5;
    },
    updateAllBubbles(dt) {
      allCharacters.forEach((c) => c.bubble.update(dt));
    },
    updateIdleChatter(dt, isTitle = false) {
      chatterTimer -= dt;
      if (chatterTimer <= 0) {
        const pick = allCharacters[Math.floor(Math.random() * allCharacters.length)];
        if (!pick.bubble.isActive()) {
          triggerLine(pick, 'idle', null, isTitle ? 2.8 : 2.1);
        }
        chatterTimer = isTitle ? 1.35 : 2.6;
      }
    },
    updateCrowd(_dt, time, phase, koActive = false) {
      crowd.forEach((c, i) => {
        const bounce = koActive ? 0.1 : Math.abs(Math.sin(time * (3.0 + phase * 0.65) + i * 1.9)) * 0.24;
        c.parts.bodyRoot.position.y = bounce;
        c.parts.bodyRoot.rotation.x = koActive ? -0.24 : 0.08 + Math.sin(time * 2.5 + i) * 0.05;
        c.setMood(phase, 0);
        c.updateDrool(time + i * 0.8, koActive);
        c.setKO(koActive, time + i * 0.6);
      });
    },
  };
}
