import * as THREE from 'three';

function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Builds a sculpted, slightly S-curved low-poly teardrop flame tongue
 * (swelled belly near the base, sharp tapered tip, flat-faceted silhouette).
 */
function createFlameTongueGeometry({
  radius = 0.25,
  height = 1.0,
  radialSegments = 5,
  heightSegments = 5,
  bendX = 0.08,
  bendZ = 0.04,
  twist = 0.35,
} = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iy = 0; iy <= heightSegments; iy++) {
    const t = iy / heightSegments;
    const y = t * height;

    // Teardrop profile: slightly tucked base, full belly at ~26%, crisp tapering tip
    const baseTuck = t < 0.26 ? 0.58 + 0.42 * Math.sin((t / 0.26) * (Math.PI * 0.5)) : 1.0;
    const tipTaper = t >= 0.26 ? Math.pow(1 - (t - 0.26) / 0.74, 1.38) : 1.0;
    const r = radius * baseTuck * tipTaper;

    // Subtle organic S-curve sway baked into the tongue silhouette
    const curve = Math.sin(t * Math.PI * 1.15) * t;
    const ox = bendX * curve;
    const oz = bendZ * Math.sin(t * Math.PI * 0.9) * t;
    const ringTwist = twist * t;

    for (let ix = 0; ix <= radialSegments; ix++) {
      const u = ix / radialSegments;
      const a = u * Math.PI * 2 + ringTwist;
      const ripple = 1 + 0.08 * Math.sin(a * 2 + t * 3.0);
      const px = ox + Math.cos(a) * r * ripple;
      const pz = oz + Math.sin(a) * r * ripple;
      positions.push(px, y, pz);
      uvs.push(u, t);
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const flatGeo = geo.toNonIndexed();
  geo.dispose();
  flatGeo.computeVertexNormals();
  return flatGeo;
}

/**
 * Stylized, detailed low-poly flame assembly shared by both the blue sanctuary pedestal
 * fire (Bonfire.js) and the warm red-orange camp bonfire (CampBonfire.js).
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
  const tongues = [];
  const sparks = [];

  const outerMat = new THREE.MeshBasicMaterial({
    color: colorOuter,
    transparent: true,
    opacity: 0.86,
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
    opacity: 0.34,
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

  // Subtle stylized base glow disc nestled inside the embers
  const glowGeo = new THREE.CircleGeometry(width * 0.48, 8);
  glowGeo.rotateX(-Math.PI / 2);
  const glowDisc = new THREE.Mesh(glowGeo, glowMat);
  glowDisc.position.y = 0.025;
  group.add(glowDisc);
  disposables.push(glowGeo);

  const addTongue = ({
    geo,
    mat,
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    tiltX = 0,
    tiltZ = 0,
    scale = 1,
    spinSpeed = 0,
    swayAmp = 0.1,
    swaySpeed = 5.5,
    pulseAmp = 0.12,
    pulseSpeed = 8.5,
    phase = 0,
  }) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(tiltX, rotY, tiltZ);
    mesh.scale.setScalar(scale);
    group.add(mesh);
    tongues.push({
      mesh,
      baseY: y,
      baseRotY: rotY,
      baseTiltX: tiltX,
      baseTiltZ: tiltZ,
      baseScale: scale,
      spinSpeed,
      swayAmp,
      swaySpeed,
      pulseAmp,
      pulseSpeed,
      phase,
    });
  };

  // Sculpted reusable low-poly flame geometries
  const heroOuterGeo = createFlameTongueGeometry({
    radius: width * 0.34,
    height: height * 0.98,
    radialSegments: 6,
    heightSegments: 5,
    bendX: width * 0.09,
    bendZ: width * 0.04,
    twist: 0.42,
  });
  const sideOuterGeo = createFlameTongueGeometry({
    radius: width * 0.21,
    height: height * 0.7,
    radialSegments: 5,
    heightSegments: 4,
    bendX: width * 0.12,
    bendZ: width * 0.05,
    twist: 0.28,
  });
  const skirtOuterGeo = createFlameTongueGeometry({
    radius: width * 0.15,
    height: height * 0.42,
    radialSegments: 5,
    heightSegments: 3,
    bendX: width * 0.1,
    bendZ: width * 0.03,
    twist: -0.2,
  });
  const heroMidGeo = createFlameTongueGeometry({
    radius: width * 0.24,
    height: height * 0.78,
    radialSegments: 6,
    heightSegments: 5,
    bendX: -width * 0.07,
    bendZ: width * 0.04,
    twist: -0.36,
  });
  const sideMidGeo = createFlameTongueGeometry({
    radius: width * 0.145,
    height: height * 0.54,
    radialSegments: 5,
    heightSegments: 4,
    bendX: width * 0.09,
    bendZ: -width * 0.03,
    twist: 0.32,
  });
  const coreGeo = createFlameTongueGeometry({
    radius: width * 0.15,
    height: height * 0.52,
    radialSegments: 5,
    heightSegments: 4,
    bendX: width * 0.04,
    bendZ: -width * 0.03,
    twist: 0.22,
  });
  const heartGeo = new THREE.OctahedronGeometry(width * 0.12, 0);
  disposables.push(
    heroOuterGeo,
    sideOuterGeo,
    skirtOuterGeo,
    heroMidGeo,
    sideMidGeo,
    coreGeo,
    heartGeo
  );

  // Outer crown: central hero flame
  addTongue({
    geo: heroOuterGeo,
    mat: outerMat,
    y: 0,
    rotY: rng() * Math.PI * 2,
    spinSpeed: 0.55,
    swayAmp: 0.07,
    swaySpeed: 4.8,
    pulseAmp: 0.1,
    pulseSpeed: 7.8,
    phase: rng() * 6.28,
  });

  // Outer angled side licks (4 fanning tongues for rich silhouette from all angles)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35 + (rng() - 0.5) * 0.22;
    const dist = width * (0.14 + rng() * 0.05);
    addTongue({
      geo: sideOuterGeo,
      mat: outerMat,
      x: Math.cos(a) * dist,
      y: -0.02,
      z: Math.sin(a) * dist,
      rotY: -a + Math.PI * 0.5,
      tiltX: 0.18 + rng() * 0.12,
      tiltZ: (rng() - 0.5) * 0.14,
      scale: 0.85 + rng() * 0.28,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * 0.22,
      swayAmp: 0.14,
      swaySpeed: 6.2 + rng() * 1.6,
      pulseAmp: 0.16,
      pulseSpeed: 9.2 + rng() * 2.2,
      phase: i * 1.57 + rng() * 0.8,
    });
  }

  // Low perimeter base licks hugging the coal ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4 + (rng() - 0.5) * 0.2;
    const dist = width * (0.24 + rng() * 0.05);
    addTongue({
      geo: skirtOuterGeo,
      mat: i % 2 === 0 ? outerMat : midMat,
      x: Math.cos(a) * dist,
      y: -0.03,
      z: Math.sin(a) * dist,
      rotY: -a + Math.PI * 0.5,
      tiltX: 0.28 + rng() * 0.12,
      scale: 0.8 + rng() * 0.3,
      spinSpeed: (i % 2 === 0 ? -1 : 1) * 0.15,
      swayAmp: 0.16,
      swaySpeed: 7.4 + rng() * 1.8,
      pulseAmp: 0.2,
      pulseSpeed: 10.6 + rng() * 2.4,
      phase: i * 1.9 + rng() * 0.9,
    });
  }

  // Mid layer: counter-rotating inner sculpted body
  addTongue({
    geo: heroMidGeo,
    mat: midMat,
    y: 0.02,
    rotY: rng() * Math.PI * 2,
    spinSpeed: -0.82,
    swayAmp: 0.08,
    swaySpeed: 6.0,
    pulseAmp: 0.12,
    pulseSpeed: 9.6,
    phase: 1.4 + rng() * 2.0,
  });

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.18;
    const dist = width * 0.085;
    addTongue({
      geo: sideMidGeo,
      mat: midMat,
      x: Math.cos(a) * dist,
      y: 0.02,
      z: Math.sin(a) * dist,
      rotY: -a + Math.PI * 0.5,
      tiltX: 0.12 + rng() * 0.08,
      scale: 0.82 + rng() * 0.22,
      spinSpeed: i % 2 === 0 ? 0.35 : -0.35,
      swayAmp: 0.12,
      swaySpeed: 7.2 + rng() * 1.4,
      pulseAmp: 0.15,
      pulseSpeed: 10.2 + rng() * 1.8,
      phase: 3.1 + i * 2.1,
    });
  }

  // Hot inner core tongue + faceted heart gem
  addTongue({
    geo: coreGeo,
    mat: coreMat,
    y: 0.04,
    rotY: rng() * Math.PI * 2,
    spinSpeed: 1.15,
    swayAmp: 0.06,
    swaySpeed: 7.8,
    pulseAmp: 0.11,
    pulseSpeed: 12.0,
    phase: 0.7 + rng() * 2.0,
  });

  const heart = new THREE.Mesh(heartGeo, coreMat);
  heart.position.y = height * 0.11;
  heart.scale.set(1.0, 1.35, 1.0);
  group.add(heart);

  // Stylized rising low-poly diamond sparks (crisp octahedrons, no blurry smoke)
  const sparkCount = Math.max(8, Math.min(24, emberCount));
  const sparkGeo = new THREE.OctahedronGeometry(0.032 * Math.max(0.85, width * 0.9), 0);
  disposables.push(sparkGeo);

  for (let i = 0; i < sparkCount; i++) {
    const mesh = new THREE.Mesh(sparkGeo, i % 3 === 0 ? sparkFadeMat : sparkHotMat);
    group.add(mesh);
    sparks.push({
      mesh,
      phase: rng(),
      speed: 0.36 + rng() * 0.34,
      angle: rng() * Math.PI * 2,
      orbitSpeed: (rng() < 0.5 ? -1 : 1) * (0.8 + rng() * 1.1),
      radius: (0.28 + rng() * 0.72) * emberSpread,
      height: emberHeight * (0.72 + rng() * 0.38),
      baseScale: 0.65 + rng() * 0.9,
      spinX: (rng() - 0.5) * 6.0,
      spinY: (rng() - 0.5) * 6.0,
    });
  }

  return {
    group,
    update(time, intensityScale = 1.0) {
      const clampedInt = Math.max(0.35, Math.min(1.6, intensityScale));
      const heightBoost = Math.pow(clampedInt, 0.9);
      const widthBoost = 0.8 + 0.2 * clampedInt;

      for (const t of tongues) {
        const pulse =
          Math.sin(time * t.pulseSpeed + t.phase) * t.pulseAmp +
          Math.cos(time * (t.pulseSpeed * 1.63) - t.phase) * (t.pulseAmp * 0.45);
        const swayX = Math.sin(time * t.swaySpeed + t.phase) * t.swayAmp;
        const swayZ = Math.cos(time * (t.swaySpeed * 0.82) + t.phase * 1.3) * t.swayAmp;

        const sx = t.baseScale * widthBoost * (1 + pulse * 0.48);
        const sy = t.baseScale * heightBoost * (1 + pulse * 1.05);
        t.mesh.scale.set(sx, sy, sx);
        t.mesh.position.y = t.baseY + Math.max(0, pulse) * 0.03;
        t.mesh.rotation.y = t.baseRotY + time * t.spinSpeed;
        t.mesh.rotation.x = t.baseTiltX + swayX;
        t.mesh.rotation.z = t.baseTiltZ + swayZ;
      }

      // Heart core pulsing briskly
      const heartPulse = 1 + Math.sin(time * 13.5 + seed) * 0.16;
      heart.scale.set(
        widthBoost * heartPulse,
        heightBoost * 1.35 * heartPulse,
        widthBoost * heartPulse
      );
      heart.rotation.y = -time * 1.8;

      // Stylized base glow disc breathing
      const glowPulse = 0.9 + 0.12 * Math.sin(time * 9.5 + seed);
      glowDisc.scale.setScalar(widthBoost * glowPulse);
      glowMat.opacity = Math.min(0.55, (0.26 + 0.14 * clampedInt) * glowPulse);

      // Rising tumbling low-poly diamond sparks
      for (const s of sparks) {
        const life = (time * s.speed + s.phase) % 1;
        const fadeIn = Math.min(1, life / 0.12);
        const fadeOut = Math.max(0, 1 - Math.max(0, life - 0.35) / 0.65);
        const sc = s.baseScale * fadeIn * fadeOut * (0.78 + 0.28 * clampedInt);

        const a = s.angle + time * s.orbitSpeed + life * 1.8;
        const r = s.radius * (0.45 + life * 0.72);
        s.mesh.position.set(
          Math.cos(a) * r,
          life * s.height * (0.75 + 0.28 * clampedInt),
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
