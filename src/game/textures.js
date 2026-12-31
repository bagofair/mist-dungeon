import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';

const BASE = import.meta.env.BASE_URL;
const VERSION_QS = typeof __APP_VERSION__ !== 'undefined' ? `?v=${encodeURIComponent(__APP_VERSION__)}` : '';

const TEXTURE_BASES = {
  forestFloor: 'forest_floor',
  grassGround: 'grass_ground',
  treeBark: 'tree_bark',
  deadBark: 'dead_bark',
  pineFoliage: 'pine_foliage',
  bushFoliage: 'bush_foliage',
  mossyRock: 'mossy_rock',
  heroArmor: 'hero_armor',
  goblinSkin: 'goblin_skin',
  rustedBlade: 'rusted_blade',
  woodIron: 'wood_iron',
  cloakCrimson: 'cloak_crimson',
  cityWallStone: 'city_wall_stone',
  riverWater: 'river_water',
};

const TEXTURE_PATHS = Object.fromEntries(
  Object.entries(TEXTURE_BASES).map(([key, name]) => [
    key,
    `${BASE}textures/${name}.jpg${VERSION_QS}`,
  ])
);

const KTX2_TEXTURE_PATHS = Object.fromEntries(
  Object.entries(TEXTURE_BASES).map(([key, name]) => [
    key,
    `${BASE}textures/${name}.ktx2${VERSION_QS}`,
  ])
);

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
  if (tex.isCompressedTexture) {
    // KTX2 files ship pre-baked GPU mipmaps; keep them unless crisp sampling is requested
    tex.minFilter = crisp ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
  } else {
    // Slightly gritty retro sampling while avoiding harsh shimmering on top-down stone
    tex.minFilter = crisp ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    if (crisp) tex.generateMipmaps = false;
  }
  tex.needsUpdate = true;
  return tex;
}

export async function loadGothicTextures(renderer, onAssetLoaded) {
  const jpgLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  let ktx2Loader = null;
  try {
    ktx2Loader = new KTX2Loader();
    ktx2Loader.setTranscoderPath(`${BASE}basis/`);
    ktx2Loader.detectSupport(renderer);
  } catch {
    ktx2Loader = null;
  }

  const loadJpg = (url) =>
    new Promise((resolve, reject) => {
      jpgLoader.load(
        url,
        (tex) => resolve(tex),
        undefined,
        (err) => reject(new Error(`Failed to load texture ${url}: ${err}`))
      );
    });

  const loadKtx2WithFallback = async (key) => {
    const jpgUrl = TEXTURE_PATHS[key];
    if (!ktx2Loader) {
      return loadJpg(jpgUrl);
    }
    try {
      return await ktx2Loader.loadAsync(KTX2_TEXTURE_PATHS[key]);
    } catch {
      return loadJpg(jpgUrl);
    }
  };

  try {
    const keys = Object.keys(TEXTURE_BASES);
    const loaded = await Promise.all(
      keys.map(async (key) => {
        const tex = await loadKtx2WithFallback(key);
        onAssetLoaded?.();
        return [key, configureTexture(tex, 1, 1, maxAniso)];
      })
    );
    return Object.fromEntries(loaded);
  } finally {
    ktx2Loader?.dispose();
  }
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
