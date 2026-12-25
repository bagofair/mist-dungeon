import * as THREE from 'three';

// Lightweight particle bursts, dash afterimage ghosts, and floating DOM damage numbers.
export class Effects {
  constructor(scene, fxLayer) {
    this.scene = scene;
    this.fxLayer = fxLayer;
    this.particles = [];
    this.ghosts = [];
    this.ripples = [];
    this.phantomSlashes = [];
    this.boxGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.ghostGeo = new THREE.CylinderGeometry(0.28, 0.36, 1.35, 6);
    this.rippleGeo = new THREE.RingGeometry(0.14, 0.19, 28);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.phantomBladeGeo = new THREE.BoxGeometry(0.11, 0.04, 1.65);
    this.phantomBladeGeo.translate(0, 0, 1.05);
    this.phantomArcGeo = new THREE.RingGeometry(1.15, 2.05, 18, 1, -1.15, 2.3);
    this.phantomArcGeo.rotateX(-Math.PI / 2);
    this.tempVec = new THREE.Vector3();
  }

  spawnBurst(x, y, z, color, count = 8, speed = 4.2, spreadY = 3.2) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(this.boxGeo, mat);
      const scale = 0.65 + Math.random() * 0.95;
      mesh.scale.setScalar(scale);
      mesh.position.set(x, y, z);

      const angle = Math.random() * Math.PI * 2;
      const spd = (0.45 + Math.random() * 0.75) * speed;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx: Math.cos(angle) * spd,
        vy: 1.4 + Math.random() * spreadY,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.28,
        rotSpeed: (Math.random() - 0.5) * 14,
      });
    }
  }

  spawnDashGhost(x, z, facing, color = 0xc84440) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ghostGeo, mat);
    mesh.position.set(x, 0.72, z);
    mesh.rotation.y = facing;
    this.scene.add(mesh);
    this.ghosts.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.24,
    });
  }

  spawnPhantomSlash(x, z, facing, direction = 1) {
    const root = new THREE.Group();
    root.position.set(x, 1.02, z);
    root.rotation.y = facing;

    const bladeMat = new THREE.MeshBasicMaterial({
      color: 0xffb357,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const blade = new THREE.Mesh(this.phantomBladeGeo, bladeMat);
    const bladePivot = new THREE.Group();
    bladePivot.add(blade);
    root.add(bladePivot);

    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const arc = new THREE.Mesh(this.phantomArcGeo, arcMat);
    arc.rotation.y = Math.PI / 2;
    arc.scale.x = direction;
    root.add(arc);

    this.scene.add(root);
    this.phantomSlashes.push({
      root,
      bladePivot,
      bladeMat,
      arcMat,
      direction,
      life: 0,
      maxLife: 0.24,
    });
    this.spawnBurst(x, 1.0, z, 0xffaa44, 6, 4.2, 2.0);
  }

  spawnClashSparks(x, y, z) {
    // Crisp ordinary blade-clink spark burst (no big shock ring)
    this.spawnBurst(x, y, z, 0xfff0c2, 6, 4.9, 3.0);
    this.spawnBurst(x, y, z, 0xffaa38, 5, 4.0, 2.4);
  }

  spawnPuddleRipple(x, z, puddleRadius = 1.0, withSplash = true) {
    const maxScale = Math.min(3.5, Math.max(1.85, puddleRadius * 2.15));
    for (let ring = 0; ring < 2; ring++) {
      const mat = new THREE.MeshBasicMaterial({
        color: ring === 0 ? 0xa6d0e2 : 0x7caac0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.rippleGeo, mat);
      mesh.position.set(x, 0.032, z);
      mesh.scale.setScalar(0.45);
      mesh.visible = ring === 0;
      this.scene.add(mesh);
      this.ripples.push({
        mesh,
        mat,
        life: ring === 0 ? 0 : -0.11,
        maxLife: ring === 0 ? 0.62 : 0.56,
        startScale: 0.45,
        endScale: ring === 0 ? maxScale : maxScale * 0.78,
        peakOpacity: ring === 0 ? 0.62 : 0.45,
      });
    }

    if (withSplash) {
      this.spawnBurst(x, 0.08, z, 0x8db8cc, 4, 1.9, 1.4);
    }
  }

  spawnFloatingText(camera, containerRect, x, y, z, text, kind = 'enemy') {
    if (!this.fxLayer || !containerRect.width) return;
    this.tempVec.set(x, y, z);
    this.tempVec.project(camera);

    const sx = (this.tempVec.x * 0.5 + 0.5) * containerRect.width;
    const sy = (-this.tempVec.y * 0.5 + 0.5) * containerRect.height;

    const el = document.createElement('div');
    el.className = `dmg-num ${kind}`;
    el.textContent = text;
    el.style.left = `${sx + (Math.random() - 0.5) * 14}px`;
    el.style.top = `${sy}px`;
    this.fxLayer.appendChild(el);

    window.setTimeout(() => {
      el.remove();
    }, 700);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy -= 12.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * 0.7 * dt;
      p.mat.opacity = 1 - t * t;
      p.mesh.scale.setScalar((1 - t * 0.55) * 0.9);
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life += dt;
      if (g.life >= g.maxLife) {
        this.scene.remove(g.mesh);
        g.mat.dispose();
        if (g.isClashRing) g.mesh.geometry.dispose();
        this.ghosts.splice(i, 1);
        continue;
      }
      const t = g.life / g.maxLife;
      if (g.isClashRing) {
        g.mat.opacity = 0.95 * (1 - t);
        const s = 1 + t * 3.8;
        g.mesh.scale.set(s, s, s);
      } else {
        g.mat.opacity = 0.42 * (1 - t);
        g.mesh.scale.set(1 + t * 0.12, 1 - t * 0.18, 1 + t * 0.12);
      }
    }

    for (let i = this.phantomSlashes.length - 1; i >= 0; i--) {
      const ps = this.phantomSlashes[i];
      ps.life += dt;
      if (ps.life >= ps.maxLife) {
        this.scene.remove(ps.root);
        ps.bladeMat.dispose();
        ps.arcMat.dispose();
        this.phantomSlashes.splice(i, 1);
        continue;
      }
      const t = ps.life / ps.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      ps.bladePivot.rotation.y = (-1.45 + 2.9 * eased) * ps.direction;
      ps.bladeMat.opacity = 0.88 * (1 - t);
      ps.arcMat.opacity = 0.62 * (1 - t * t);
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += dt;
      if (r.life < 0) continue;
      if (!r.mesh.visible) r.mesh.visible = true;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const t = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 2);
      const s = r.startScale + (r.endScale - r.startScale) * eased;
      r.mesh.scale.setScalar(s);
      r.mat.opacity = r.peakOpacity * (1 - t) * (1 - t);
    }
  }
}
