function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

self.onmessage = (event) => {
  const {
    jobId,
    chunkIdx,
    seed,
    zMin,
    chunkLength,
    halfWidth,
    maxBlades,
    puddles,
    clearZones,
    offsets,
    angles,
    scales,
    tints,
  } = event.data;

  const outOffsets = offsets || new Float32Array(maxBlades * 3);
  const outAngles = angles || new Float32Array(maxBlades);
  const outScales = scales || new Float32Array(maxBlades);
  const outTints = tints || new Float32Array(maxBlades);

  const rng = mulberry32(seed);
  const spanX = (halfWidth + 1.1) * 2;
  const minX = -(halfWidth + 1.1);
  const puddlesLen = puddles ? puddles.length : 0;
  const clearLen = clearZones ? clearZones.length : 0;

  let bladeCount = 0;
  for (let i = 0; i < maxBlades; i++) {
    const gx = minX + rng() * spanX;
    const gz = zMin + rng() * chunkLength;

    let blocked = false;
    for (let pi = 0; pi < puddlesLen; pi++) {
      const p = puddles[pi];
      const dx = p.x - gx;
      const dz = p.z - gz;
      const r = p.r * 1.02;
      if (dx * dx + dz * dz < r * r) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    for (let ci = 0; ci < clearLen; ci++) {
      const c = clearZones[ci];
      const dx = c.x - gx;
      const dz = c.z - gz;
      if (dx * dx + dz * dz < c.r * c.r) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const o3 = bladeCount * 3;
    outOffsets[o3] = gx;
    outOffsets[o3 + 1] = -0.01;
    outOffsets[o3 + 2] = gz;
    outAngles[bladeCount] = rng() * Math.PI * 2;
    outScales[bladeCount] = 0.72 + rng() * 0.62;
    outTints[bladeCount] = rng();
    bladeCount++;
  }

  self.postMessage(
    {
      jobId,
      chunkIdx,
      bladeCount,
      offsets: outOffsets,
      angles: outAngles,
      scales: outScales,
      tints: outTints,
    },
    [outOffsets.buffer, outAngles.buffer, outScales.buffer, outTints.buffer]
  );
};
