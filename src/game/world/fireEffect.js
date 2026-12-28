import * as THREE from 'three';

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds a clean, upright low-poly stylized flame body (broad rounded base,
 * crisp flat facets, sharp straight peak — no bending or twisting).
 */
function createUprightFlameGeometry({
  radius = 0.3,
  height = 1.0,
  radialSegments = 6,
  heightSegments = 4,
} = {}) {
  const positions = [];
  const indices = [];

  for (let iy = 0; iy <= heightSegments; iy++) {
    const t = iy / heightSegments;
    const y = t * height;

    // Classic chunky campfire teardrop: full wide belly near base, clean straight taper to tip
    const baseRound = t < 0.25 ? 0.68 + 0.32 * Math.sin((t / 0.25) * (Math.PI * 0.5)) : 1.0;
    const taper = t >= 0.25 ? Math.pow(1 - (t - 0.25) / 0.75, 1.15) : 1.0;
    const r = radius * baseRound * taper;

    for (let ix = 0; ix <= radialSegments; ix++) {
      const a = (ix / radialSegments) * Math.PI * 2;
      positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
    }
  }

  const row = radialSegments + 1;
  for (let iy = 0; iy < heightSegments; iy++) {
    for (let ix = 0; ix < radialSegments; ix++) {
      const a = iy * row + ix;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const flatGeo = geo.toNonIndexed();
  geo.dispose();
  flatGeo.computeVertexNormals();
  return flatGeo;
}

/**
 * Crisp, iconic stylized low-poly flame assembly (upright layered flame crest +
 * rising detached flame shards + tumbling diamond sparks).
 * Shared by both Bonfire.js (blue pedestal fire) and CampBonfire.js (camp bonfire).
 */
export function createStylizedFire(options = {}) {
  const {
    width = 1.0,
    height = 1.3,
    colorOuter = 0xd9291c,
    colorMid = 0xff621a,
    colorCore = 0xffe484,
    glowColor = colorMid,
    emberHot = colorCore,
    emberFade = colorOuter,
    emberCount = 16,
    emberHeight = height * 1.65,
    emberSpread = width * 0.42,
    seed = 7,
  } = options;

  const rng = makeRng(seed);
  const group = new THREE.Group();
  const disposables = [];
  const layers = [];
  const wisps = [];
  const sparks = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color: colorOuter,
    transparent: true,
    opacity: 0.88,
  });
  const midMat = new THREE.MeshBasicMaterial({
    color: colorMid,
    transparent: true,
    opacity: 0.94,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: colorCore,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: glowColor,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparkHotMat = new THREE.MeshBasicMaterial({
    color: emberHot,
    transparent: true,
    opacity: 0.95,
  });
  const sparkFadeMat = new THREE.MeshBasicMaterial({
    color: emberFade,
    transparent: true,
    opacity: 0.9,
  });
  disposables.push(outerMat, midMat, coreMat, glowMat, sparkHotMat, sparkFadeMat);

  // Subtle flat base glow disc nestled inside the embers
  const glowGeo = new THREE.CircleGeometry(width * 0.48, 8);
  glowGeo.rotateX(-Math.PI / 2);
  const glowDisc = new THREE.Mesh(glowGeo, glowMat);
  glowDisc.position.y = 0.025;
  group.add(glowDisc);
  disposables.push(glowGeo);

  // Upright layered flame geometries (zero bend, zero twist)
  const outerMainGeo = createUprightFlameGeometry({
    radius: width * 0.38,
    height: height * 0.96,
    radialSegments: 6,
    heightSegments: 4,
  });
  const outerShoulderGeo = createUprightFlameGeometry({
    radius: width * 0.24,
    height: height * 0.62,
    radialSegments: 5,
    heightSegments: 3,
  });
  const midMainGeo = createUprightFlameGeometry({
    radius: width * 0.27,
    height: height * 0.74,
    radialSegments: 6,
    heightSegments: 3,
  });
  const coreMainGeo = createUprightFlameGeometry({
    radius: width * 0.16,
    height: height * 0.46,
    radialSegments: 5,
    heightSegments: 3,
  });
  const smallShardGeo = createUprightFlameGeometry({
    radius: width * 0.125,
    height: height * 0.36,
    radialSegments: 4,
    heightSegments: 2,
  });
  const puffGeo = new THREE.OctahedronGeometry(width * 0.125, 0);
  const sparkGeo = new THREE.OctahedronGeometry(0.028 * Math.max(0.85, width * 0.9), 0);
  disposables.push(
    outerMainGeo,
    outerShoulderGeo,
    midMainGeo,
    coreMainGeo,
    smallShardGeo,
    puffGeo,
    sparkGeo
  );

  const addLayer = ({
    geo,
    mat,
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    scale = 1,
    spinSpeed = 0,
    squashSpeed = 8.0,
    squashAmp = 0.12,
    phase = 0,
  }) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.scale.setScalar(scale);
    group.add(mesh);
    layers.push({
      mesh,
      baseY: y,
      baseRotY: rotY,
      baseScale: scale,
      spinSpeed,
      squashSpeed,
      squashAmp,
      phase,
    });
  };

  // Outer shell: one unified chunky central flame + 3 tightly tucked upright shoulders
  addLayer({
    geo: outerMainGeo,
    mat: outerMat,
    rotY: rng() * Math.PI * 2,
    spinSpeed: 0.45,
    squashSpeed: 7.4,
    squashAmp: 0.11,
    phase: 0.0,
  });

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const dist = width * 0.31;
    addLayer({
      geo: outerShoulderGeo,
      mat: outerMat,
      x: Math.cos(a) * dist,
      y: -0.01,
      z: Math.sin(a) * dist,
      rotY: a,
      scale: 0.92 + (i % 2) * 0.12,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * 0.3,
      squashSpeed: 9.2 + i * 1.1,
      squashAmp: 0.16,
      phase: i * 2.1 + 0.6,
    });
  }

  // Ring of 6 smaller upright flame shards spread around the outside of the main flame
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.18 + (rng() - 0.5) * 0.24;
    const dist = width * (0.42 + rng() * 0.09);
    addLayer({
      geo: smallShardGeo,
      mat: i % 3 === 0 ? midMat : outerMat,
      x: Math.cos(a) * dist,
      y: -0.015 + (i % 2) * 0.02,
      z: Math.sin(a) * dist,
      rotY: a + rng() * 0.6,
      scale: 0.8 + (i % 3) * 0.18,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * 0.35,
      squashSpeed: 10.2 + rng() * 2.4,
      squashAmp: 0.22,
      phase: i * 1.05 + rng() * 0.7,
    });
  }

  // Vivid mid body tucked cleanly inside the outer shell
  addLayer({
    geo: midMainGeo,
    mat: midMat,
    y: 0.02,
    rotY: rng() * Math.PI * 2,
    spinSpeed: -0.75,
    squashSpeed: 9.4,
    squashAmp: 0.13,
    phase: 1.5,
  });

  // Bright hot inner core
  addLayer({
    geo: coreMainGeo,
    mat: coreMat,
    y: 0.03,
    rotY: rng() * Math.PI * 2,
    spinSpeed: 1.05,
    squashSpeed: 11.8,
    squashAmp: 0.12,
    phase: 2.8,
  });

  // Detached rising stylized flame slivers around the outside/upper shoulders of the main flame
  const puffCount = 6;
  for (let i = 0; i < puffCount; i++) {
    const mat = i % 2 === 0 ? midMat : outerMat;
    const mesh = new THREE.Mesh(puffGeo, mat);
    group.add(mesh);
    wisps.push({
      mesh,
      phase: i / puffCount + rng() * 0.12,
      speed: 0.58 + rng() * 0.26,
      angle: (i / puffCount) * Math.PI * 2 + rng() * 0.5,
      radius: (0.28 + rng() * 0.22) * width,
      startY: height * (0.42 + rng() * 0.18),
      riseY: height * (0.58 + rng() * 0.26),
      baseScale: 0.68 + rng() * 0.42,
      spinY: (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * 1.4),
    });
  }

  // Crisp rising low-poly diamond sparks above the flame
  const sparkCount = Math.max(8, Math.min(18, emberCount));
  for (let i = 0; i < sparkCount; i++) {
    const mesh = new THREE.Mesh(sparkGeo, i % 3 === 0 ? sparkFadeMat : sparkHotMat);
    group.add(mesh);
    sparks.push({
      mesh,
      phase: rng(),
      speed: 0.34 + rng() * 0.32,
      angle: rng() * Math.PI * 2,
      orbitSpeed: (rng() < 0.5 ? -1 : 1) * (0.6 + rng() * 0.9),
      radius: (0.22 + rng() * 0.72) * emberSpread,
      height: emberHeight * (0.72 + rng() * 0.35),
      baseScale: 0.65 + rng() * 0.85,
      spinX: (rng() - 0.5) * 5.0,
      spinY: (rng() - 0.5) * 5.0,
    });
  }

  return {
    group,
    update(time, intensityScale = 1.0) {
      const clampedInt = Math.max(0.35, Math.min(1.6, intensityScale));
      const heightBoost = Math.pow(clampedInt, 0.9);
      const widthBoost = 0.82 + 0.18 * clampedInt;

      // Volume-preserving squash-and-stretch breathing (pure upright flame feel)
      for (const l of layers) {
        const wave =
          Math.sin(time * l.squashSpeed + l.phase) * l.squashAmp +
          Math.cos(time * (l.squashSpeed * 1.55) - l.phase) * (l.squashAmp * 0.4);
        const sy = l.baseScale * heightBoost * (1 + wave);
        const sxz = l.baseScale * widthBoost * (1 - wave * 0.35);
        l.mesh.scale.set(sxz, sy, sxz);
        l.mesh.position.y = l.baseY;
        l.mesh.rotation.y = l.baseRotY + time * l.spinSpeed;
      }

      // Detached rising flame slivers floating outside the crest and shrinking away
      for (const w of wisps) {
        const life = (time * w.speed + w.phase) % 1;
        const grow = Math.min(1, life / 0.16);
        const shrink = Math.pow(Math.max(0, 1 - life), 0.85);
        const s = w.baseScale * grow * shrink * (0.8 + 0.25 * clampedInt);
        const r = w.radius * (0.95 + life * 0.22);
        const y = (w.startY + life * w.riseY) * heightBoost;
        w.mesh.position.set(
          Math.cos(w.angle + time * 0.55) * r,
          y,
          Math.sin(w.angle + time * 0.55) * r
        );
        // Stretch vertically into crisp slender rising flame slivers
        w.mesh.scale.set(
          Math.max(0.001, s * 0.55),
          Math.max(0.001, s * 1.95),
          Math.max(0.001, s * 0.55)
        );
        w.mesh.visible = s > 0.03;
        w.mesh.rotation.y = time * w.spinY;
      }

      // Base glow disc pulse
      const glowPulse = 0.9 + 0.12 * Math.sin(time * 9.5 + seed);
      glowDisc.scale.setScalar(widthBoost * glowPulse);
      glowMat.opacity = Math.min(0.5, (0.24 + 0.12 * clampedInt) * glowPulse);

      // Rising tumbling sparks
      for (const s of sparks) {
        const life = (time * s.speed + s.phase) % 1;
        const fadeIn = Math.min(1, life / 0.12);
        const fadeOut = Math.max(0, 1 - Math.max(0, life - 0.35) / 0.65);
        const sc = s.baseScale * fadeIn * fadeOut * (0.78 + 0.25 * clampedInt);
        const a = s.angle + time * s.orbitSpeed + life * 1.4;
        const r = s.radius * (0.45 + life * 0.68);
        s.mesh.position.set(
          Math.cos(a) * r,
          life * s.height * (0.76 + 0.24 * clampedInt),
          Math.sin(a) * r
        );
        s.mesh.scale.setScalar(Math.max(0.001, sc));
        s.mesh.visible = sc > 0.02;
        s.mesh.rotation.x = time * s.spinX;
        s.mesh.rotation.y = time * s.spinY;
      }
    },
    dispose() {
      for (const item of disposables) {
        item.dispose?.();
      }
      disposables.length = 0;
    },
  };
}
