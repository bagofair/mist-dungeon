import * as THREE from 'three';

const TEXTURE_PATHS = {
  forestFloor: '/textures/forest_floor.jpg',
  grassGround: '/textures/grass_ground.jpg',
  treeBark: '/textures/tree_bark.jpg',
  pineFoliage: '/textures/pine_foliage.jpg',
  mossyRock: '/textures/mossy_rock.jpg',
  heroArmor: '/textures/hero_armor.jpg',
  goblinSkin: '/textures/goblin_skin.jpg',
  rustedBlade: '/textures/rusted_blade.jpg',
  woodIron: '/textures/wood_iron.jpg',
  cloakCrimson: '/textures/cloak_crimson.jpg',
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
