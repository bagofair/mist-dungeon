import * as THREE from 'three';

function normalizeSection(sec) {
  return {
    x: sec.x || 0,
    y: sec.y || 0,
    z: sec.z || 0,
    rx: sec.rx || 0,
    rz: sec.rz || 0,
    tiltX: sec.tiltX || 0,
    skewZ: sec.skewZ || 0,
  };
}

function sectionDistance(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const drx = b.rx - a.rx;
  const drz = b.rz - a.rz;
  return Math.max(1e-4, Math.sqrt(dx * dx + dy * dy + dz * dz + drx * drx + drz * drz));
}

function lerpScalar(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Evaluates a single scalar channel using the Barry-Goldman centripetal
 * Catmull-Rom formulation over knot times t0 < t1 < t2 < t3.
 */
function evalCatmullRom(p0, p1, p2, p3, t0, t1, t2, t3, t) {
  const d10 = Math.max(1e-6, t1 - t0);
  const d21 = Math.max(1e-6, t2 - t1);
  const d32 = Math.max(1e-6, t3 - t2);
  const d20 = Math.max(1e-6, t2 - t0);
  const d31 = Math.max(1e-6, t3 - t1);

  const a1 = ((t1 - t) / d10) * p0 + ((t - t0) / d10) * p1;
  const a2 = ((t2 - t) / d21) * p1 + ((t - t1) / d21) * p2;
  const a3 = ((t3 - t) / d32) * p2 + ((t - t2) / d32) * p3;

  const b1 = ((t2 - t) / d20) * a1 + ((t - t0) / d20) * a2;
  const b2 = ((t3 - t) / d31) * a2 + ((t - t1) / d31) * a3;

  return ((t2 - t) / d21) * b1 + ((t - t1) / d21) * b2;
}

function reflectSection(anchor, neighbor) {
  return {
    x: 2 * anchor.x - neighbor.x,
    y: 2 * anchor.y - neighbor.y,
    z: 2 * anchor.z - neighbor.z,
    rx: Math.max(0, 2 * anchor.rx - neighbor.rx),
    rz: Math.max(0, 2 * anchor.rz - neighbor.rz),
    tiltX: 2 * anchor.tiltX - neighbor.tiltX,
    skewZ: 2 * anchor.skewZ - neighbor.skewZ,
  };
}

/**
 * Smoothly subdivides cross-section rings using centripetal Catmull-Rom
 * interpolation so curved armor, torsos, helmets, and limbs have no stepped facets.
 */
function interpolateSections(rawSections, subdivisions) {
  const n = rawSections.length;
  if (n < 2 || subdivisions <= 0) {
    return rawSections.map(normalizeSection);
  }

  const pts = rawSections.map(normalizeSection);
  if (n === 2) {
    const [p1, p2] = pts;
    const out = [p1];
    for (let step = 1; step <= subdivisions; step++) {
      const f = step / (subdivisions + 1);
      out.push({
        x: lerpScalar(p1.x, p2.x, f),
        y: lerpScalar(p1.y, p2.y, f),
        z: lerpScalar(p1.z, p2.z, f),
        rx: p1.rx === 0 && p2.rx === 0 ? 0 : Math.max(0.001, lerpScalar(p1.rx, p2.rx, f)),
        rz: p1.rz === 0 && p2.rz === 0 ? 0 : Math.max(0.001, lerpScalar(p1.rz, p2.rz, f)),
        tiltX: lerpScalar(p1.tiltX, p2.tiltX, f),
        skewZ: lerpScalar(p1.skewZ, p2.skewZ, f),
      });
    }
    out.push(p2);
    return out;
  }

  const alpha = 0.5;
  const out = [];

  for (let i = 0; i < n - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p0 = i > 0 ? pts[i - 1] : reflectSection(p1, p2);
    const p3 = i + 2 < n ? pts[i + 2] : reflectSection(p2, p1);

    const t0 = 0;
    const t1 = t0 + Math.pow(sectionDistance(p0, p1), alpha);
    const t2 = t1 + Math.pow(sectionDistance(p1, p2), alpha);
    const t3 = t2 + Math.pow(sectionDistance(p2, p3), alpha);

    out.push(p1);

    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);

    for (let step = 1; step <= subdivisions; step++) {
      const f = step / (subdivisions + 1);
      const t = t1 + (t2 - t1) * f;

      const interpY = evalCatmullRom(p0.y, p1.y, p2.y, p3.y, t0, t1, t2, t3, t);
      const interpRx = evalCatmullRom(p0.rx, p1.rx, p2.rx, p3.rx, t0, t1, t2, t3, t);
      const interpRz = evalCatmullRom(p0.rz, p1.rz, p2.rz, p3.rz, t0, t1, t2, t3, t);

      out.push({
        x: evalCatmullRom(p0.x, p1.x, p2.x, p3.x, t0, t1, t2, t3, t),
        y: Math.min(maxY, Math.max(minY, interpY)),
        z: evalCatmullRom(p0.z, p1.z, p2.z, p3.z, t0, t1, t2, t3, t),
        rx: p1.rx === 0 && p2.rx === 0 ? 0 : Math.max(0.001, interpRx),
        rz: p1.rz === 0 && p2.rz === 0 ? 0 : Math.max(0.001, interpRz),
        tiltX: evalCatmullRom(p0.tiltX, p1.tiltX, p2.tiltX, p3.tiltX, t0, t1, t2, t3, t),
        skewZ: evalCatmullRom(p0.skewZ, p1.skewZ, p2.skewZ, p3.skewZ, t0, t1, t2, t3, t),
      });
    }
  }

  out.push(pts[n - 1]);
  return out;
}

/**
 * Averages vertex normals across the duplicate UV seam vertices (i = 0 and i = radialSegments)
 * on every ring so smooth shading wraps seamlessly around closed lofts.
 */
function weldSeamNormals(geo, ringCount, stride, radialSegments) {
  const normalAttr = geo.getAttribute('normal');
  if (!normalAttr) return;
  const arr = normalAttr.array;

  for (let s = 0; s < ringCount; s++) {
    const i0 = (s * stride) * 3;
    const i1 = (s * stride + radialSegments) * 3;

    let nx = arr[i0] + arr[i1];
    let ny = arr[i0 + 1] + arr[i1 + 1];
    let nz = arr[i0 + 2] + arr[i1 + 2];
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);

    if (len > 1e-8) {
      nx /= len;
      ny /= len;
      nz /= len;
      arr[i0] = nx;
      arr[i0 + 1] = ny;
      arr[i0 + 2] = nz;
      arr[i1] = nx;
      arr[i1 + 1] = ny;
      arr[i1 + 2] = nz;
    }
  }

  normalAttr.needsUpdate = true;
}

function getDefaultSubdivisions(sectionCount, allowLowPoly) {
  if (allowLowPoly) return 0;
  if (sectionCount <= 6) return 3;
  if (sectionCount <= 12) return 2;
  return 1;
}

/**
 * Builds a continuous, watertight smooth BufferGeometry by lofting a sequence
 * of anatomical cross-section rings (like extruding edge loops in Blender).
 *
 * Each section: { y, z = 0, x = 0, rx, rz, tiltX = 0, skewZ = 0 }
 * - rx: half-width along X
 * - rz: half-depth along Z
 * - tiltX: optional pitch tilt of the ring in radians
 *
 * Options:
 * - capBottom (true): cap the bottom ring
 * - capTop (true): cap the top ring
 * - uvScaleX (1), uvScaleY (1): UV repeat scaling
 * - allowLowPoly (false): if true, honors low radialSegments and skips auto-subdivision
 * - subdivisions: number of interpolated rings between each section pair
 */
export function createLoftedMeshGeometry(sections, radialSegments = 20, options = {}) {
  const {
    capBottom = true,
    capTop = true,
    uvScaleX = 1,
    uvScaleY = 1,
    allowLowPoly = false,
    subdivisions,
  } = options;

  const effectiveRadial = allowLowPoly
    ? Math.max(3, Math.round(radialSegments))
    : Math.max(16, radialSegments <= 12 ? Math.round(radialSegments * 2) : Math.round(radialSegments));

  const baseOrdered =
    sections.length > 1 && sections[sections.length - 1].y < sections[0].y
      ? [...sections].reverse()
      : sections;

  const effectiveSubdivisions =
    typeof subdivisions === 'number'
      ? Math.max(0, Math.round(subdivisions))
      : getDefaultSubdivisions(baseOrdered.length, allowLowPoly);

  const ordered = interpolateSections(baseOrdered, effectiveSubdivisions);

  const positions = [];
  const uvs = [];
  const indices = [];

  const ringCount = ordered.length;
  const stride = effectiveRadial + 1;

  for (let s = 0; s < ringCount; s++) {
    const sec = ordered[s];
    const cx = sec.x || 0;
    const cy = sec.y || 0;
    const cz = sec.z || 0;
    const rx = sec.rx;
    const rz = sec.rz;
    const tiltX = sec.tiltX || 0;
    const cosT = Math.cos(tiltX);
    const sinT = Math.sin(tiltX);
    const v = (s / Math.max(1, ringCount - 1)) * uvScaleY;

    for (let i = 0; i <= effectiveRadial; i++) {
      const uFrac = i / effectiveRadial;
      const angle = uFrac * Math.PI * 2;
      // Rotate by half-step so front (+Z) and sides (+-X) remain symmetrical
      const a = angle + Math.PI / effectiveRadial;
      const lx = Math.sin(a) * rx;
      const lz = Math.cos(a) * rz;

      // Apply optional ring pitch tilt
      const py = cy - lz * sinT;
      const pz = cz + lz * cosT;
      const px = cx + lx;

      positions.push(px, py, pz);
      uvs.push(uFrac * uvScaleX, v);
    }
  }

  for (let s = 0; s < ringCount - 1; s++) {
    const rowA = s * stride;
    const rowB = (s + 1) * stride;
    for (let i = 0; i < effectiveRadial; i++) {
      const a = rowA + i;
      const b = rowA + i + 1;
      const c = rowB + i;
      const d = rowB + i + 1;
      // Outward CCW winding: (b - a) = +X, (c - a) = +Y => (+X) x (+Y) = +Z outward
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }

  if (capBottom && ordered.length > 0) {
    const sec = ordered[0];
    const centerIdx = positions.length / 3;
    positions.push(sec.x || 0, sec.y || 0, sec.z || 0);
    uvs.push(0.5, 0);
    for (let i = 0; i < effectiveRadial; i++) {
      indices.push(centerIdx, i + 1, i);
    }
  }

  if (capTop && ordered.length > 0) {
    const sec = ordered[ringCount - 1];
    const centerIdx = positions.length / 3;
    const topRow = (ringCount - 1) * stride;
    positions.push(sec.x || 0, sec.y || 0, sec.z || 0);
    uvs.push(0.5, uvScaleY);
    for (let i = 0; i < effectiveRadial; i++) {
      indices.push(centerIdx, topRow + i, topRow + i + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  weldSeamNormals(geo, ringCount, stride, effectiveRadial);
  return geo;
}

/**
 * Builds a continuous smooth limb (arm or leg) along -Y from origin (0,0,0)
 * using cross-section rings, with integrated joint caps at the ends so the
 * limb never detaches from its socket when rotated.
 */
export function createLimbGeometry(sections, radialSegments = 16, options = {}) {
  return createLoftedMeshGeometry(sections, radialSegments, {
    ...options,
    capBottom: true,
    capTop: true,
  });
}

/**
 * Builds a smooth spherical joint cap for seamless elbow, knee, and shoulder joints.
 */
export function createRoundedJointGeometry(radius = 0.1, widthSegments = 16, heightSegments = 12) {
  return new THREE.SphereGeometry(
    radius,
    Math.max(8, Math.round(widthSegments)),
    Math.max(6, Math.round(heightSegments)),
  );
}

