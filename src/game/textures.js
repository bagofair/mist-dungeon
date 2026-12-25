import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL;

const TEXTURE_PATHS = {
  forestFloor: `${BASE}textures/forest_floor.jpg`,
  grassGround: `${BASE}textures/grass_ground.jpg`,
  treeBark: `${BASE}textures/tree_bark.jpg`,
  pineFoliage: `${BASE}textures/pine_foliage.jpg`,
  mossyRock: `${BASE}textures/mossy_rock.jpg`,
  heroArmor: `${BASE}textures/hero_armor.jpg`,
  goblinSkin: `${BASE}textures/goblin_skin.jpg`,
  rustedBlade: `${BASE}textures/rusted_blade.jpg`,
  woodIron: `${BASE}textures/wood_iron.jpg`,
  cloakCrimson: `${BASE}textures/cloak_crimson.jpg`,
};

function configureTexture(tex, repeatX = 1, repeatY = 1, maxAniso = 4) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  // Slightly gritty retro sampling while avoiding harsh shimmering on top-down stone
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export async function loadGothicTextures(renderer) {
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const entries = Object.entries(TEXTURE_PATHS);
  const loaded = await Promise.all(
    entries.map(
      ([key, url]) =>
        new Promise((resolve, reject) => {
          loader.load(
            url,
            (tex) => resolve([key, configureTexture(tex, 1, 1, maxAniso)]),
            undefined,
            (err) => reject(new Error(`Failed to load texture ${url}: ${err}`))
          );
        })
    )
  );

  return Object.fromEntries(loaded);
}

export function cloneTiledTexture(baseTex, repeatX, repeatY) {
  const tex = baseTex.clone();
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
