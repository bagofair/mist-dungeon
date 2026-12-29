import * as THREE from 'three';

const BASE = import.meta.env.BASE_URL;
const VERSION_QS = typeof __APP_VERSION__ !== 'undefined' ? `?v=${encodeURIComponent(__APP_VERSION__)}` : '';

const TEXTURE_PATHS = {
  forestFloor: `${BASE}textures/forest_floor.jpg${VERSION_QS}`,
  grassGround: `${BASE}textures/grass_ground.jpg${VERSION_QS}`,
  treeBark: `${BASE}textures/tree_bark.jpg${VERSION_QS}`,
  deadBark: `${BASE}textures/dead_bark.jpg${VERSION_QS}`,
  pineFoliage: `${BASE}textures/pine_foliage.jpg${VERSION_QS}`,
  bushFoliage: `${BASE}textures/bush_foliage.jpg${VERSION_QS}`,
  mossyRock: `${BASE}textures/mossy_rock.jpg${VERSION_QS}`,
  heroArmor: `${BASE}textures/hero_armor.jpg${VERSION_QS}`,
  goblinSkin: `${BASE}textures/goblin_skin.jpg${VERSION_QS}`,
  rustedBlade: `${BASE}textures/rusted_blade.jpg${VERSION_QS}`,
  woodIron: `${BASE}textures/wood_iron.jpg${VERSION_QS}`,
  cloakCrimson: `${BASE}textures/cloak_crimson.jpg${VERSION_QS}`,
  cityWallStone: `${BASE}textures/city_wall_stone.jpg${VERSION_QS}`,
  riverWater: `${BASE}textures/river_water.jpg${VERSION_QS}`,
};

const UI_IMAGE_PATHS = [
  `${BASE}textures/title_cover.jpg${VERSION_QS}`,
  `${BASE}textures/old_paper.jpg${VERSION_QS}`,
  `${BASE}textures/low_hp_vignette.jpg${VERSION_QS}`,
];

export function getTextureAssetCount() {
  return Object.keys(TEXTURE_PATHS).length;
}

export function getUiImageAssetCount() {
  return UI_IMAGE_PATHS.length;
}

export async function preloadUiImages(onAssetLoaded) {
  await Promise.all(
    UI_IMAGE_PATHS.map(
      (url) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            onAssetLoaded?.();
            resolve();
          };
          img.onerror = () => {
            onAssetLoaded?.();
            resolve();
          };
          img.src = url;
        })
    )
  );
}

function configureTexture(tex, repeatX = 1, repeatY = 1, maxAniso = 4, options = {}) {
  const { clamp = false, crisp = false } = options;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = crisp ? 1 : Math.min(4, maxAniso);
  // Slightly gritty retro sampling while avoiding harsh shimmering on top-down stone
  tex.minFilter = crisp ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (crisp) tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export async function loadGothicTextures(renderer, onAssetLoaded) {
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const entries = Object.entries(TEXTURE_PATHS);
  const loaded = await Promise.all(
    entries.map(
      ([key, url]) =>
        new Promise((resolve, reject) => {
          loader.load(
            url,
            (tex) => {
              onAssetLoaded?.();
              resolve([key, configureTexture(tex, 1, 1, maxAniso)]);
            },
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
