import * as THREE from "three";

let muscleTexture: THREE.CanvasTexture | null = null;
let muscleBumpTexture: THREE.CanvasTexture | null = null;

function smoothstep(edge0: number, edge1: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createMuscleTextures() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create muscle tissue texture");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpContext = bumpCanvas.getContext("2d");
  if (!bumpContext) throw new Error("Could not create muscle tissue bump texture");

  const image = context.createImageData(size, size);
  const bumpImage = bumpContext.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x += 1) {
      const u = x / (size - 1);
      const fascicle = Math.sin(x * 0.42 + Math.sin(y * 0.018) * 1.8) * 15;
      const fineFiber = Math.sin(x * 1.84 + y * 0.022) * 8;
      const bundle = Math.sin(x * 0.071 + y * 0.011 + 1.3) * 18;
      const grain = Math.sin((x * 41 + y * 83) % 251) * 4;
      const intensity = fascicle + fineFiber + bundle + grain;

      const distalFeather = 0.14 + Math.sin(u * Math.PI * 7.0 + 0.8) * 0.018 + Math.sin(u * Math.PI * 17.0) * 0.006;
      const proximalFeather = 0.88 + Math.sin(u * Math.PI * 6.0 + 2.1) * 0.016 + Math.sin(u * Math.PI * 15.0 + 0.4) * 0.005;
      const distalTendon = 1 - smoothstep(Math.max(0, distalFeather - 0.045), distalFeather, v);
      const proximalTendon = smoothstep(proximalFeather, Math.min(1, proximalFeather + 0.045), v);
      const tendonBlend = Math.max(distalTendon, proximalTendon);

      const muscleRed = 168 + intensity;
      const muscleGreen = 56 + intensity * 0.38;
      const muscleBlue = 60 + intensity * 0.34;
      const tendonStriation = Math.sin(x * 0.74 + y * 0.018) * 6;
      const tendonRed = 220 + tendonStriation;
      const tendonGreen = 208 + tendonStriation * 0.8;
      const tendonBlue = 194 + tendonStriation * 0.65;

      const offset = (y * size + x) * 4;
      image.data[offset] = muscleRed + (tendonRed - muscleRed) * tendonBlend;
      image.data[offset + 1] = muscleGreen + (tendonGreen - muscleGreen) * tendonBlend;
      image.data[offset + 2] = muscleBlue + (tendonBlue - muscleBlue) * tendonBlend;
      image.data[offset + 3] = 255;

      const bump = Math.max(0, Math.min(255, 128 + intensity * 1.5 + tendonBlend * tendonStriation));
      bumpImage.data[offset] = bump;
      bumpImage.data[offset + 1] = bump;
      bumpImage.data[offset + 2] = bump;
      bumpImage.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  bumpContext.putImageData(bumpImage, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(2.2, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.ClampToEdgeWrapping;
  bumpTexture.repeat.set(2.2, 1);
  bumpTexture.anisotropy = 4;
  return { texture, bumpTexture };
}

export const MUSCLE_NATURAL_BASE_COLOR = "#ffffff";

export function createMuscleTissueMaterial() {
  if (!muscleTexture || !muscleBumpTexture) {
    const textures = createMuscleTextures();
    muscleTexture = textures.texture;
    muscleBumpTexture = textures.bumpTexture;
  }
  return new THREE.MeshPhysicalMaterial({
    color: MUSCLE_NATURAL_BASE_COLOR,
    map: muscleTexture,
    bumpMap: muscleBumpTexture,
    bumpScale: 0.008,
    roughness: 0.56,
    metalness: 0.02,
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
    sheen: 0.22,
    sheenColor: new THREE.Color("#f0b8b8"),
    sheenRoughness: 0.72,
  });
}
