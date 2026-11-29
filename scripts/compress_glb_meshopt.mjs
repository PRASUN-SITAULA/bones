#!/usr/bin/env node
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const typesPackagePath = require.resolve("@types/three/package.json");
const meshoptRequire = createRequire(typesPackagePath);
const encoderPath = meshoptRequire.resolve("meshoptimizer/encoder");
const { MeshoptEncoder } = await import(pathToFileURL(encoderPath).href);

const COMPONENT = {
  BYTE: 5120,
  UNSIGNED_SHORT: 5123,
  UNSIGNED_INT: 5125,
  FLOAT: 5126,
};
const TARGET_ARRAY = 34962;
const TARGET_ELEMENT_ARRAY = 34963;

function align4(value) {
  return (value + 3) & ~3;
}

function padBinary(bytes, fill = 0) {
  const paddedLength = align4(bytes.length);
  if (paddedLength === bytes.length) return bytes;
  const result = new Uint8Array(paddedLength);
  result.set(bytes);
  result.fill(fill, bytes.length);
  return result;
}

function parseGlb(input) {
  if (input.readUInt32LE(0) !== 0x46546c67) throw new Error("Input is not a GLB file");
  if (input.readUInt32LE(4) !== 2) throw new Error("Only GLB version 2 is supported");
  const jsonLength = input.readUInt32LE(12);
  const jsonType = input.readUInt32LE(16);
  if (jsonType !== 0x4e4f534a) throw new Error("First GLB chunk is not JSON");
  const jsonStart = 20;
  const jsonEnd = jsonStart + jsonLength;
  const json = JSON.parse(input.subarray(jsonStart, jsonEnd).toString("utf8"));
  let offset = jsonEnd;
  let binary = new Uint8Array(0);
  while (offset + 8 <= input.length) {
    const chunkLength = input.readUInt32LE(offset);
    const chunkType = input.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;
    if (chunkType === 0x004e4942) {
      binary = new Uint8Array(input.buffer, input.byteOffset + chunkStart, chunkLength);
      break;
    }
    offset = chunkStart + chunkLength;
  }
  return { json, binary };
}

function writeGlb(json, binary) {
  let jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  jsonBytes = padBinary(jsonBytes, 0x20);
  const binaryBytes = padBinary(binary);
  const totalLength = 12 + 8 + jsonBytes.length + 8 + binaryBytes.length;
  const output = Buffer.alloc(totalLength);
  output.writeUInt32LE(0x46546c67, 0);
  output.writeUInt32LE(2, 4);
  output.writeUInt32LE(totalLength, 8);
  output.writeUInt32LE(jsonBytes.length, 12);
  output.writeUInt32LE(0x4e4f534a, 16);
  output.set(jsonBytes, 20);
  const binaryHeader = 20 + jsonBytes.length;
  output.writeUInt32LE(binaryBytes.length, binaryHeader);
  output.writeUInt32LE(0x004e4942, binaryHeader + 4);
  output.set(binaryBytes, binaryHeader + 8);
  return output;
}

function accessorBytes(json, binary, accessorIndex) {
  const accessor = json.accessors[accessorIndex];
  const bufferView = json.bufferViews[accessor.bufferView];
  if (!bufferView) throw new Error(`Accessor ${accessorIndex} has no buffer view`);
  if ((accessor.byteOffset ?? 0) !== 0) throw new Error(`Accessor ${accessorIndex} uses a nonzero byte offset`);
  const start = (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  return {
    accessor,
    bufferView,
    bytes: new Uint8Array(binary.buffer, binary.byteOffset + start, bufferView.byteLength),
  };
}

function floatVector3(bytes) {
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
}

function padNormals(normals) {
  const count = normals.length / 3;
  const result = new Float32Array(count * 4);
  for (let index = 0; index < count; index += 1) {
    result[index * 4] = normals[index * 3];
    result[index * 4 + 1] = normals[index * 3 + 1];
    result[index * 4 + 2] = normals[index * 3 + 2];
  }
  return result;
}

function compressedView(kind, data, count, stride, mode, filter) {
  const encoded = MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode);
  return {
    encoded,
    extension: {
      buffer: 0,
      byteOffset: 0,
      byteLength: encoded.byteLength,
      byteStride: stride,
      mode,
      ...(filter ? { filter } : {}),
      count,
    },
    uncompressedByteLength: stride * count,
    kind,
  };
}

function compressMeshopt(inputPath, outputPath) {
  const { json, binary } = parseGlb(readFileSync(inputPath));
  if (!json.accessors || !json.bufferViews || !json.meshes) throw new Error("GLB has no mesh accessors");

  const compressedChunks = [];
  let compressedOffset = 0;
  let uncompressedOffset = 0;
  const newBufferViews = [];
  const attributeUse = new Map();

  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      for (const [name, accessorIndex] of Object.entries(primitive.attributes ?? {})) {
        attributeUse.set(accessorIndex, { kind: "attribute", name });
      }
      if (primitive.indices !== undefined) attributeUse.set(primitive.indices, { kind: "indices" });
    }
  }

  const compressedByBufferView = new Map();
  for (let accessorIndex = 0; accessorIndex < json.accessors.length; accessorIndex += 1) {
    const { accessor, bufferView, bytes } = accessorBytes(json, binary, accessorIndex);
    const use = attributeUse.get(accessorIndex);
    if (!use) continue;

    let prepared;
    if (use.kind === "indices") {
      if (accessor.componentType !== COMPONENT.UNSIGNED_INT && accessor.componentType !== COMPONENT.UNSIGNED_SHORT) {
        throw new Error(`Unsupported index component type ${accessor.componentType}`);
      }
      const source = accessor.componentType === COMPONENT.UNSIGNED_INT
        ? new Uint32Array(bytes.buffer, bytes.byteOffset, accessor.count)
        : new Uint32Array(new Uint16Array(bytes.buffer, bytes.byteOffset, accessor.count));
      const maxIndex = source.reduce((max, value) => Math.max(max, value), 0);
      let indexBytes;
      let componentType;
      let stride;
      if (maxIndex < 65535) {
        const narrow = new Uint16Array(source);
        indexBytes = new Uint8Array(narrow.buffer, narrow.byteOffset, narrow.byteLength);
        componentType = COMPONENT.UNSIGNED_SHORT;
        stride = 2;
      } else {
        indexBytes = new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
        componentType = COMPONENT.UNSIGNED_INT;
        stride = 4;
      }
      prepared = compressedView("indices", indexBytes, accessor.count, stride, "TRIANGLES");
      accessor.componentType = componentType;
    } else if (use.name === "POSITION" && accessor.componentType === COMPONENT.FLOAT && accessor.type === "VEC3") {
      const positions = floatVector3(bytes);
      const filtered = MeshoptEncoder.encodeFilterExp(positions, accessor.count, 12, 14);
      prepared = compressedView("position", filtered, accessor.count, 12, "ATTRIBUTES", "EXPONENTIAL");
    } else if (use.name === "NORMAL" && accessor.componentType === COMPONENT.FLOAT && accessor.type === "VEC3") {
      const normals = padNormals(floatVector3(bytes));
      const filtered = MeshoptEncoder.encodeFilterOct(normals, accessor.count, 4, 8);
      prepared = compressedView("normal", filtered, accessor.count, 4, "ATTRIBUTES", "OCTAHEDRAL");
      accessor.componentType = COMPONENT.BYTE;
      accessor.normalized = true;
    } else if (use.name === "TEXCOORD_0" && accessor.componentType === COMPONENT.FLOAT && accessor.type === "VEC2") {
      prepared = compressedView("texcoord", bytes, accessor.count, 8, "ATTRIBUTES");
    } else {
      continue;
    }

    const alignedCompressedOffset = compressedOffset;
    compressedChunks.push(prepared.encoded);
    compressedOffset += prepared.encoded.byteLength;
    compressedOffset = align4(compressedOffset);
    prepared.extension.byteOffset = alignedCompressedOffset;

    const alignedUncompressedOffset = uncompressedOffset;
    uncompressedOffset += prepared.uncompressedByteLength;
    uncompressedOffset = align4(uncompressedOffset);

    compressedByBufferView.set(accessor.bufferView, {
      compressed: prepared,
      parent: {
        buffer: 1,
        byteOffset: alignedUncompressedOffset,
        byteLength: prepared.uncompressedByteLength,
        ...(bufferView.target === TARGET_ARRAY ? { target: TARGET_ARRAY } : bufferView.target === TARGET_ELEMENT_ARRAY ? { target: TARGET_ELEMENT_ARRAY } : {}),
        ...(prepared.kind === "normal" ? { byteStride: 4 } : {}),
        extensions: {
          EXT_meshopt_compression: prepared.extension,
        },
      },
    });
  }

  if (compressedByBufferView.size === 0) throw new Error("No compressible mesh buffer views found");

  for (let index = 0; index < json.bufferViews.length; index += 1) {
    const replacement = compressedByBufferView.get(index);
    if (!replacement) throw new Error(`Buffer view ${index} was not compressed; mixed-layout GLBs are not supported`);
    newBufferViews.push(replacement.parent);
  }

  const paddedCompressed = padBinary(new Uint8Array(compressedOffset));
  let writeOffset = 0;
  for (const chunk of compressedChunks) {
    paddedCompressed.set(chunk, writeOffset);
    writeOffset += chunk.byteLength;
    writeOffset = align4(writeOffset);
  }

  json.bufferViews = newBufferViews;
  json.buffers = [
    { byteLength: paddedCompressed.byteLength },
    {
      byteLength: uncompressedOffset,
      extensions: { EXT_meshopt_compression: { fallback: true } },
    },
  ];
  json.extensionsUsed = Array.from(new Set([...(json.extensionsUsed ?? []), "EXT_meshopt_compression", "KHR_mesh_quantization"]));
  json.extensionsRequired = Array.from(new Set([...(json.extensionsRequired ?? []), "EXT_meshopt_compression", "KHR_mesh_quantization"]));

  const output = writeGlb(json, paddedCompressed);
  writeFileSync(outputPath, output);
  return {
    inputBytes: readFileSync(inputPath).byteLength,
    outputBytes: output.byteLength,
    compressedViews: compressedByBufferView.size,
  };
}

await MeshoptEncoder.ready;
const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  console.error("Usage: node scripts/compress_glb_meshopt.mjs <input.glb> <output.glb>");
  process.exit(1);
}
const result = compressMeshopt(inputPath, outputPath);
console.log(JSON.stringify(result));
