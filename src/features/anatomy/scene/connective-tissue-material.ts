import * as THREE from "three";

let fiberTexture: THREE.CanvasTexture | null = null;

function createFiberTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not create connective-tissue fiber texture");

  const image = context.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const broad = Math.sin(x * 0.31) * 10 + Math.sin(x * 0.073 + 1.7) * 16;
      const fine = Math.sin(x * 1.73 + y * 0.035) * 7;
      const grain = Math.sin((x * 37 + y * 91) % 256) * 3;
      const value = Math.max(204, Math.min(255, 238 + broad * 0.55 + fine * 0.55 + grain));
      const offset = (y * size + x) * 4;
      image.data[offset] = value;
      image.data[offset + 1] = value - 1;
      image.data[offset + 2] = value - 4;
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2.6, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export const TENDON_NATURAL_BASE_COLOR = "#ece6d8";
export const LIGAMENT_NATURAL_BASE_COLOR = "#cde3db";

export function createConnectiveTissueMaterial(role: "tendon" | "ligament" = "tendon") {
  fiberTexture ??= createFiberTexture();
  const ligament = role === "ligament";
  return new THREE.MeshPhysicalMaterial({
    color: ligament ? LIGAMENT_NATURAL_BASE_COLOR : TENDON_NATURAL_BASE_COLOR,
    map: fiberTexture,
    bumpMap: fiberTexture,
    bumpScale: ligament ? 0.008 : 0.006,
    roughness: 0.68,
    metalness: 0,
    clearcoat: 0.09,
    clearcoatRoughness: 0.58,
    sheen: 0.28,
    sheenColor: new THREE.Color(ligament ? "#e6faf2" : "#fffaf0"),
    sheenRoughness: 0.72,
  });
}
