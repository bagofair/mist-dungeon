import * as THREE from 'three';
import { createPooledPointLight } from '../systems/LightPool.js';

export class LanternPost {
  constructor(textures, x = 0, z = 0) {
    this.x = x;
    this.z = z;
    this.radius = 0.28;
    this.kind = 'lantern_post';

    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);

    this._disposables = [];
    this.lanternPivot = null;
    this.light = null;
    this._buildMesh(textures);
  }

  _track(geo, mat) {
    if (geo) this._disposables.push(geo);
    if (mat) this._disposables.push(mat);
  }

  _buildMesh(textures) {
    const poleMat = new THREE.MeshStandardMaterial({
      map: textures.treeBark,
      color: 0x6b4b32,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    });
    const ironMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      color: 0x3b3532,
      roughness: 0.55,
      metalness: 0.65,
      flatShading: true,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.mossyRock,
      color: 0x7c827b,
      roughness: 0.92,
      metalness: 0.06,
      flatShading: true,
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffd27c });
    this._disposables.push(poleMat, ironMat, stoneMat, glowMat);

    // Small mossy stone base anchoring the post at the fork entrance
    const baseGeo = new THREE.CylinderGeometry(0.28, 0.36, 0.22, 6);
    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.y = 0.11;
    base.castShadow = true;
    base.receiveShadow = true;
    this.group.add(base);
    this._track(baseGeo);

    // Tall vertical wooden post
    const postGeo = new THREE.CylinderGeometry(0.065, 0.095, 2.75, 6);
    const post = new THREE.Mesh(postGeo, poleMat);
    post.position.y = 1.375;
    post.castShadow = true;
    post.receiveShadow = true;
    this.group.add(post);
    this._track(postGeo);

    // Slight iron collar near top
    const collarGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.09, 6);
    const collar = new THREE.Mesh(collarGeo, ironMat);
    collar.position.y = 2.58;
    this.group.add(collar);
    this._track(collarGeo);

    // Forward-reaching cross-arm facing south toward the approaching player
    const armGeo = new THREE.BoxGeometry(0.085, 0.085, 0.68);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0, 2.58, 0.3);
    arm.castShadow = true;
    this.group.add(arm);
    this._track(armGeo);

    // Angled wooden brace supporting the cross-arm
    const braceGeo = new THREE.BoxGeometry(0.06, 0.06, 0.46);
    const brace = new THREE.Mesh(braceGeo, poleMat);
    brace.position.set(0, 2.38, 0.18);
    brace.rotation.x = 0.68;
    this.group.add(brace);
    this._track(braceGeo);

    // Weathered wooden crossroads signs pointing left (-X) and right (+X)
    const signWoodMat = new THREE.MeshStandardMaterial({
      map: textures.woodIron,
      color: 0x86613e,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    });
    const signTrimMat = new THREE.MeshStandardMaterial({
      color: 0x2b211a,
      roughness: 0.9,
      metalness: 0.1,
      flatShading: true,
    });
    this._disposables.push(signWoodMat, signTrimMat);

    const createSignBoard = (dir) => {
      // Pointed arrow-shaped plank extending from x=0 toward dir * 0.96 (strictly CCW winding)
      const shape = new THREE.Shape();
      const len = 0.72;
      const tip = 0.96;
      const halfH = 0.125;
      if (dir > 0) {
        shape.moveTo(-0.08, -halfH);
        shape.lineTo(len, -halfH);
        shape.lineTo(tip, 0);
        shape.lineTo(len, halfH);
        shape.lineTo(-0.08, halfH);
      } else {
        shape.moveTo(0.08, -halfH);
        shape.lineTo(0.08, halfH);
        shape.lineTo(-len, halfH);
        shape.lineTo(-tip, 0);
        shape.lineTo(-len, -halfH);
      }
      shape.closePath();

      const boardGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.045,
        bevelEnabled: false,
      });
      boardGeo.translate(0, 0, -0.0225);
      this._track(boardGeo);

      const signGroup = new THREE.Group();
      const board = new THREE.Mesh(boardGeo, signWoodMat);
      board.castShadow = true;
      board.receiveShadow = true;
      signGroup.add(board);

      // Subtle dark carved lines on front & top face for readability from overhead camera
      const etchGeo = new THREE.BoxGeometry(0.46, 0.028, 0.052);
      this._track(etchGeo);
      const etch1 = new THREE.Mesh(etchGeo, signTrimMat);
      etch1.position.set(dir * 0.38, 0.032, 0);
      signGroup.add(etch1);

      const etch2 = new THREE.Mesh(etchGeo, signTrimMat);
      etch2.scale.set(0.7, 1, 1);
      etch2.position.set(dir * 0.33, -0.036, 0);
      signGroup.add(etch2);

      // Iron nail bolts anchoring plank to the post
      const nailGeo = new THREE.BoxGeometry(0.04, 0.04, 0.065);
      this._track(nailGeo);
      const nail = new THREE.Mesh(nailGeo, ironMat);
      nail.position.set(0, 0, 0.01);
      signGroup.add(nail);

      return signGroup;
    };

    const leftSign = createSignBoard(-1);
    leftSign.position.set(-0.04, 1.82, 0.075);
    leftSign.rotation.set(-0.12, 0.14, 0.06);
    this.group.add(leftSign);

    const rightSign = createSignBoard(1);
    rightSign.position.set(0.04, 1.5, 0.075);
    rightSign.rotation.set(-0.12, -0.14, -0.05);
    this.group.add(rightSign);

    // Hanging lantern swaying gently
    this.lanternPivot = new THREE.Group();
    this.lanternPivot.position.set(0, 2.54, 0.56);

    const hookGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.24, 5);
    const hook = new THREE.Mesh(hookGeo, ironMat);
    hook.position.y = -0.12;
    this.lanternPivot.add(hook);
    this._track(hookGeo);

    const capGeo = new THREE.ConeGeometry(0.15, 0.12, 6);
    const cap = new THREE.Mesh(capGeo, ironMat);
    cap.position.y = -0.28;
    this.lanternPivot.add(cap);
    this._track(capGeo);

    const glassGeo = new THREE.BoxGeometry(0.18, 0.24, 0.18);
    const glass = new THREE.Mesh(glassGeo, glowMat);
    glass.position.y = -0.44;
    this.lanternPivot.add(glass);
    this._track(glassGeo);

    const basePlateGeo = new THREE.BoxGeometry(0.2, 0.045, 0.2);
    const basePlate = new THREE.Mesh(basePlateGeo, ironMat);
    basePlate.position.y = -0.57;
    this.lanternPivot.add(basePlate);
    this._track(basePlateGeo);

    this.light = createPooledPointLight(0xffbe62, 9.2, 13.5, 1.35);
    this.light.position.set(0, -0.44, 0);
    this.lanternPivot.add(this.light);

    this.group.add(this.lanternPivot);
  }

  update(time) {
    if (this.lanternPivot) {
      this.lanternPivot.rotation.z = Math.sin(time * 2.0 + this.x) * 0.055;
      this.lanternPivot.rotation.x = Math.cos(time * 1.6 + this.z) * 0.025;
    }
    if (this.light) {
      this.light.intensity = 9.2 + Math.sin(time * 9.2 + this.z) * 0.85;
    }
  }

  dispose() {
    this.light?.dispose?.();
    for (const item of this._disposables) {
      item.dispose?.();
    }
    this._disposables.length = 0;
  }
}
