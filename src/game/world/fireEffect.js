import * as THREE from 'three';

const FLAME_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uIntensity;
  uniform float uSway;

  varying vec2 vUv;
  varying float vSeed;

  void main() {
    vUv = uv;
    vSeed = uPhase;

    vec3 pos = position;
    // Narrow slightly near the very top and sway with rising turbulence
    float h = clamp(uv.y, 0.0, 1.0);
    float sway = sin(uTime * 3.8 + uPhase * 4.3 + h * 4.2) * 0.075
               + cos(uTime * 6.4 - uPhase * 2.7 + h * 6.8) * 0.032;
    pos.x += sway * h * h * uSway;
    pos.z += cos(uTime * 3.1 + uPhase * 5.1 + h * 3.6) * 0.045 * h * h * uSway;

    // Gentle breathing height & width scaled by fire intensity
    float breathe = 1.0 + sin(uTime * 7.2 + uPhase * 3.0) * 0.06
                        + cos(uTime * 11.4 + uPhase * 1.7) * 0.035;
    pos.y *= uIntensity * breathe;
    pos.x *= mix(0.75, 1.08, clamp(uIntensity, 0.2, 1.4));

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uIntensity;
  uniform float uOpacity;
  uniform vec3 uColorOuter;
  uniform vec3 uColorMid;
  uniform vec3 uColorCore;

  varying vec2 vUv;
  varying float vSeed;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float x = (uv.x - 0.5) * 2.0;
    float y = uv.y;

    // Rising turbulent noise coordinates
    float n1 = fbm(vec2(uv.x * 3.4 + uPhase, uv.y * 3.0 - uTime * 2.55));
    float n2 = fbm(vec2(uv.x * 6.2 - uPhase * 0.7, uv.y * 4.8 - uTime * 3.9));
    float n = n1 * 0.68 + n2 * 0.32;

    // Teardrop silhouette pinched softly at bottom, tapering sharply into licking wisps at top
    float width = mix(0.82, 0.14, pow(y, 0.78));
    float baseRound = smoothstep(0.0, 0.18, y);
    float dist = abs(x + (n - 0.5) * mix(0.18, 0.72, y)) / max(0.05, width * mix(0.65, 1.0, baseRound));

    // Carve flame shape with scrolling noise erosion so tips break into organic tongues
    float shape = 1.0 - dist;
    float heightFade = smoothstep(1.0, 0.12, y);
    float field = shape * heightFade + (n - 0.42) * mix(0.18, 0.78, y);

    float alpha = smoothstep(0.16, 0.52, field) * baseRound;
    // Softly dissolve very top edge
    alpha *= smoothstep(1.0, 0.72, y + (n2 - 0.5) * 0.25);

    if (alpha < 0.01) discard;

    // Temperature gradient from cool outer rim -> vivid mid flame -> bright hot core
    float heat = clamp(field * 1.15 + (1.0 - y) * 0.32, 0.0, 1.0);
    vec3 col = mix(uColorOuter, uColorMid, smoothstep(0.18, 0.56, heat));
    col = mix(col, uColorCore, smoothstep(0.56, 0.92, heat));

    // Slight intensity boost at base core when ignited
    float boost = mix(0.82, 1.25, clamp(uIntensity, 0.0, 1.4));
    gl_FragColor = vec4(col * boost, alpha * uOpacity);
  }
`;

const GLOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float d = length((vUv - 0.5) * 2.0);
    float falloff = smoothstep(1.0, 0.0, d);
    float pulse = 0.88 + 0.12 * sin(uTime * 8.4) + 0.06 * cos(uTime * 13.7);
    float a = falloff * falloff * uOpacity * pulse;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

const EMBER_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aSpeed;
  attribute float aRadius;
  attribute float aSize;

  uniform float uTime;
  uniform float uHeight;
  uniform float uSpread;
  uniform float uIntensity;

  varying float vLife;
  varying float vSeed;

  void main() {
    float life = fract(uTime * aSpeed + aSeed);
    vLife = life;
    vSeed = aSeed;

    float angle = aSeed * 6.2831853 + uTime * (0.9 + aSpeed * 1.4) + life * 2.6;
    float radial = aRadius * uSpread * (0.45 + life * 0.85);
    vec3 pos = vec3(
      cos(angle) * radial + sin(uTime * 2.4 + aSeed * 19.0) * 0.05 * life,
      life * uHeight * mix(0.7, 1.15, clamp(uIntensity, 0.2, 1.4)),
      sin(angle) * radial + cos(uTime * 2.1 + aSeed * 13.0) * 0.05 * life
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float sizeFade = smoothstep(0.0, 0.14, life) * smoothstep(1.0, 0.35, life);
    gl_PointSize = aSize * sizeFade * (180.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const EMBER_FRAG = /* glsl */ `
  uniform vec3 uColorHot;
  uniform vec3 uColorFade;
  uniform float uOpacity;
  uniform float uTime;

  varying float vLife;
  varying float vSeed;

  void main() {
    float d = length((gl_PointCoord - 0.5) * 2.0);
    float circle = smoothstep(1.0, 0.15, d);
    if (circle < 0.01) discard;

    float twinkle = 0.72 + 0.28 * sin(uTime * 12.0 + vSeed * 43.0);
    float fade = smoothstep(0.0, 0.12, vLife) * smoothstep(1.0, 0.45, vLife);
    vec3 col = mix(uColorHot, uColorFade, smoothstep(0.15, 0.85, vLife));
    gl_FragColor = vec4(col * 1.25, circle * fade * twinkle * uOpacity);
  }
`;

const WISP_VERT = /* glsl */ `
  attribute float aSeed;
  attribute float aSpeed;
  attribute float aSize;

  uniform float uTime;
  uniform float uHeight;
  uniform float uSpread;

  varying float vLife;

  void main() {
    float life = fract(uTime * aSpeed + aSeed);
    vLife = life;

    float angle = aSeed * 6.2831853 + life * 1.5;
    float r = uSpread * (0.2 + life * 0.9);
    vec3 pos = vec3(
      cos(angle) * r + sin(uTime * 1.1 + aSeed * 11.0) * 0.08 * life,
      0.35 + life * uHeight,
      sin(angle) * r + cos(uTime * 0.9 + aSeed * 7.0) * 0.08 * life
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * (0.75 + life * 0.9) * (170.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WISP_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vLife;

  void main() {
    float d = length((gl_PointCoord - 0.5) * 2.0);
    float puff = smoothstep(1.0, 0.0, d);
    float alpha = puff * puff * smoothstep(0.0, 0.22, vLife) * smoothstep(1.0, 0.35, vLife);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha * uOpacity);
  }
`;

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Builds a layered volumetric-feeling stylized fire with crossed GLSL flame ribbons,
 * an animated coal glow disc, slight rising ember sparks, and soft drifting wisps.
 */
export function createStylizedFire({
  width = 0.78,
  height = 1.05,
  colorOuter = 0xd9291c,
  colorMid = 0xff6b1a,
  colorCore = 0xffdf7e,
  glowColor = 0xff5a22,
  emberHot = 0xffe49e,
  emberFade = 0xff4518,
  wispColor = 0x5c5350,
  wispOpacity = 0.16,
  emberCount = 22,
  emberHeight = 1.85,
  emberSpread = 0.36,
  wispCount = 6,
  seed = 17,
} = {}) {
  const group = new THREE.Group();
  const disposables = [];
  const flameMaterials = [];
  const rng = seededRand(seed);

  // Soft radial glow disc sitting right above the ember bed
  const glowGeo = new THREE.PlaneGeometry(width * 1.45, width * 1.45);
  glowGeo.rotateX(-Math.PI / 2);
  const glowMat = new THREE.ShaderMaterial({
    vertexShader: GLOW_VERT,
    fragmentShader: GLOW_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(glowColor) },
      uOpacity: { value: 0.55 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.position.y = 0.03;
  group.add(glowMesh);
  disposables.push(glowGeo, glowMat);

  // Helper to create a curved vertical flame ribbon anchored at y = 0
  const makeFlamePlane = (w, h, rotY, phase, opacity, sway, yOffset = 0, radiusOffset = 0) => {
    const geo = new THREE.PlaneGeometry(w, h, 3, 6);
    geo.translate(0, h * 0.5, 0);
    // Subtle vertical curve so the flame reads with volume from top-down camera angles
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const t = y / h;
      const curveZ = -Math.sin(t * Math.PI) * (0.045 * w) + (x * x) * 0.14;
      pos.setZ(i, pos.getZ(i) + curveZ);
    }
    geo.computeVertexNormals();

    const mat = new THREE.ShaderMaterial({
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: phase },
        uIntensity: { value: 1.0 },
        uOpacity: { value: opacity },
        uSway: { value: sway },
        uColorOuter: { value: new THREE.Color(colorOuter) },
        uColorMid: { value: new THREE.Color(colorMid) },
        uColorCore: { value: new THREE.Color(colorCore) },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.y = rotY;
    mesh.position.set(
      Math.cos(rotY) * radiusOffset,
      yOffset,
      Math.sin(rotY) * radiusOffset
    );
    group.add(mesh);
    flameMaterials.push(mat);
    disposables.push(geo, mat);
  };

  // Outer crossed main flame ribbons (3 planes spaced 60°)
  for (let i = 0; i < 3; i++) {
    makeFlamePlane(
      width * (0.94 + i * 0.05),
      height * (0.92 + (i === 1 ? 0.1 : 0.0)),
      (i * Math.PI) / 3,
      i * 1.9 + seed * 0.13,
      0.86,
      1.0
    );
  }

  // Hotter inner core ribbons (2 crossed smaller planes)
  for (let i = 0; i < 2; i++) {
    makeFlamePlane(
      width * 0.62,
      height * 0.72,
      Math.PI / 6 + (i * Math.PI) / 2,
      5.2 + i * 2.4 + seed * 0.17,
      0.92,
      0.65,
      0.02
    );
  }

  // 3 small angled perimeter licks so the base looks rich and organic from above
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    makeFlamePlane(
      width * 0.44,
      height * 0.56,
      a,
      9.4 + i * 2.1 + seed * 0.11,
      0.72,
      1.15,
      0.0,
      width * 0.2
    );
  }

  // Rising glowing ember / spark particles
  const emberGeo = new THREE.BufferGeometry();
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount);
  const emberSpeeds = new Float32Array(emberCount);
  const emberRadii = new Float32Array(emberCount);
  const emberSizes = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberSeeds[i] = rng();
    emberSpeeds[i] = 0.28 + rng() * 0.34;
    emberRadii[i] = 0.2 + rng() * 0.85;
    emberSizes[i] = 0.16 + rng() * 0.22;
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  emberGeo.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds, 1));
  emberGeo.setAttribute('aSpeed', new THREE.BufferAttribute(emberSpeeds, 1));
  emberGeo.setAttribute('aRadius', new THREE.BufferAttribute(emberRadii, 1));
  emberGeo.setAttribute('aSize', new THREE.BufferAttribute(emberSizes, 1));

  const emberMat = new THREE.ShaderMaterial({
    vertexShader: EMBER_VERT,
    fragmentShader: EMBER_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uHeight: { value: emberHeight },
      uSpread: { value: emberSpread },
      uIntensity: { value: 1.0 },
      uColorHot: { value: new THREE.Color(emberHot) },
      uColorFade: { value: new THREE.Color(emberFade) },
      uOpacity: { value: 0.92 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  group.add(embers);
  disposables.push(emberGeo, emberMat);

  // Subtle low-opacity rising wisps / smoke puffs
  let wispMat = null;
  if (wispCount > 0) {
    const wispGeo = new THREE.BufferGeometry();
    const wispPos = new Float32Array(wispCount * 3);
    const wispSeeds = new Float32Array(wispCount);
    const wispSpeeds = new Float32Array(wispCount);
    const wispSizes = new Float32Array(wispCount);
    for (let i = 0; i < wispCount; i++) {
      wispSeeds[i] = rng();
      wispSpeeds[i] = 0.14 + rng() * 0.12;
      wispSizes[i] = 0.8 + rng() * 0.7;
    }
    wispGeo.setAttribute('position', new THREE.BufferAttribute(wispPos, 3));
    wispGeo.setAttribute('aSeed', new THREE.BufferAttribute(wispSeeds, 1));
    wispGeo.setAttribute('aSpeed', new THREE.BufferAttribute(wispSpeeds, 1));
    wispGeo.setAttribute('aSize', new THREE.BufferAttribute(wispSizes, 1));

    wispMat = new THREE.ShaderMaterial({
      vertexShader: WISP_VERT,
      fragmentShader: WISP_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uHeight: { value: emberHeight * 0.95 },
        uSpread: { value: emberSpread * 0.85 },
        uColor: { value: new THREE.Color(wispColor) },
        uOpacity: { value: wispOpacity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const wisps = new THREE.Points(wispGeo, wispMat);
    wisps.frustumCulled = false;
    group.add(wisps);
    disposables.push(wispGeo, wispMat);
  }

  return {
    group,
    update(time, intensityScale = 1.0) {
      for (const mat of flameMaterials) {
        mat.uniforms.uTime.value = time;
        mat.uniforms.uIntensity.value = intensityScale;
      }
      glowMat.uniforms.uTime.value = time;
      glowMat.uniforms.uOpacity.value = 0.42 + 0.2 * Math.min(1.4, intensityScale);
      emberMat.uniforms.uTime.value = time;
      emberMat.uniforms.uIntensity.value = intensityScale;
      emberMat.uniforms.uOpacity.value = Math.min(1.0, 0.55 + 0.35 * intensityScale);
      if (wispMat) {
        wispMat.uniforms.uTime.value = time;
        wispMat.uniforms.uOpacity.value = wispOpacity * (0.65 + 0.35 * Math.min(1.3, intensityScale));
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
