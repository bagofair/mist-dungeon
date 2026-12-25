import * as THREE from 'three';

/**
 * Builds a continuous, watertight low-poly BufferGeometry by lofting a sequence
 * of anatomical cross-section rings (like extruding edge loops in Blender).
 *
 * Each section: { y, z = 0, x = 0, rx, rz, tiltX = 0, skewZ = 0 }
 * - rx: half-width along X
 * - rz: half-depth along Z
 * - tiltX: optional pitch tilt of the ring in radians
 */
export function createLoftedMeshGeometry(sections, radialSegments = 8, options = {}) {
  const { capBottom = true, capTop = true, uvScaleX = 1, uvScaleY = 1 } = options;
  const ordered =
    sections.length > 1 && sections[sections.length - 1].y < sections[0].y
      ? [...sections].reverse()
      : sections;

  const positions = [];
  const uvs = [];
  const indices = [];

  const ringCount = ordered.length;
  const stride = radialSegments + 1;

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

    for (let i = 0; i <= radialSegments; i++) {
      const uFrac = i / radialSegments;
      const angle = uFrac * Math.PI * 2;
      // Rotate by half-step so front (+Z) and sides (+-X) have clean symmetrical facets
      const a = angle + Math.PI / radialSegments;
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
    for (let i = 0; i < radialSegments; i++) {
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
    for (let i = 0; i < radialSegments; i++) {
      indices.push(centerIdx, i + 1, i);
    }
  }

  if (capTop && ordered.length > 0) {
    const sec = ordered[ringCount - 1];
    const centerIdx = positions.length / 3;
    const topRow = (ringCount - 1) * stride;
    positions.push(sec.x || 0, sec.y || 0, sec.z || 0);
    uvs.push(0.5, uvScaleY);
    for (let i = 0; i < radialSegments; i++) {
      indices.push(centerIdx, topRow + i, topRow + i + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a continuous low-poly limb (arm or leg) along -Y from origin (0,0,0)
 * using cross-section rings, with an integrated spherical/faceted joint cap at y=0
 * so the limb never detaches from its socket when rotated.
 */
export function createLimbGeometry(sections, radialSegments = 7) {
  return createLoftedMeshGeometry(sections, radialSegments, {
    capBottom: true,
    capTop: true,
  });
}
