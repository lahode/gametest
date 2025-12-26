import * as THREE from "three";

// Object helpers extracted from proto-3d.js

export function createDefaultObjectSpriteTexture() {
  const width = 64;
  const height = 120;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#f7d045";
  ctx.fillRect(width * 0.35, height * 0.25, width * 0.3, height * 0.55);
  ctx.fillStyle = "#b95c00";
  ctx.fillRect(width * 0.28, height * 0.1, width * 0.44, height * 0.2);
  ctx.fillStyle = "#fff";
  ctx.fillRect(width * 0.35, height * 0.75, width * 0.12, height * 0.2);
  ctx.fillRect(width * 0.53, height * 0.75, width * 0.12, height * 0.2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createObjectSprite(loader, spriteUrl, onTextureLoad, defaultTextureFactory = createDefaultObjectSpriteTexture) {
  let texture;
  if (spriteUrl) {
    texture = loader.load(spriteUrl, tex => onTextureLoad?.(tex));
  } else {
    texture = defaultTextureFactory();
    onTextureLoad?.(texture);
  }
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    sizeAttenuation: true,
    toneMapped: false,
    opacity: 1,
    alphaTest: 0.001,
    color: 0xffffff
  });
  const sprite = new THREE.Sprite(material);
  sprite.frustumCulled = false;
  sprite.center.set(0.5, 0);
  sprite.renderOrder = 40;
  sprite.scale.set(80, 80, 1);
  return { texture, mesh: sprite };
}

export function destroyObjectSpriteMesh(object) {
  if (!object?.spriteMesh) return;
  if (object.spriteMesh.material?.map) {
    object.spriteMesh.material.map.dispose?.();
  }
  object.spriteMesh.material?.dispose?.();
  object.spriteMesh.geometry?.dispose?.();
  if (object.spriteMesh.parent) {
    object.spriteMesh.parent.remove(object.spriteMesh);
  }
  object.spriteMesh = null;
  object.spriteTexture = null;
}
