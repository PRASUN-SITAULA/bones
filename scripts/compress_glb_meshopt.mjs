#!/usr/bin/env node
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const typesPackagePath = require.resolve("@types/three/package.json");
const meshoptRequire = createRequire(typesPackagePath);
const encoderPath = meshoptRequire.resolve("meshoptimizer/encoder");
const simplifierPath = meshoptRequire.resolve("meshoptimizer/simplifier");
const { MeshoptEncoder } = await import(pathToFileURL(encoderPath).href);
const { MeshoptSimplifier } = await import(pathToFileURL(simplifierPath).href);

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

const ACCESSOR_COMPONENTS = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
};
const COMPONENT_ARRAYS = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};

function typedAccessorValues(json, binary, accessorIndex) {
  const { accessor, bytes } = accessorBytes(json, binary, accessorIndex);
  const ArrayType = COMPONENT_ARRAYS[accessor.componentType];
  if (!ArrayType) throw new Error(`Unsupported accessor component type ${accessor.componentType}`);
  const componentCount = ACCESSOR_COMPONENTS[accessor.type];
  if (!componentCount) throw new Error(`Unsupported accessor type ${accessor.type}`);
  const valueCount = accessor.count * componentCount;
  const byteLength = valueCount * ArrayType.BYTES_PER_ELEMENT;
  return {
    accessor,
    componentCount,
    ArrayType,
    values: new ArrayType(bytes.buffer, bytes.byteOffset, byteLength / ArrayType.BYTES_PER_ELEMENT),
  };
}

function compactAttribute(values, componentCount, ArrayType, remap, vertexCount) {
  const compacted = new ArrayType(vertexCount * componentCount);
  for (const [sourceIndex, targetIndex] of remap) {
    for (let component = 0; component < componentCount; component += 1) {
      compacted[targetIndex * componentCount + component] = values[sourceIndex * componentCount + component];
    }
  }
  return compacted;
}

function simplifyPrimitiveIndices(json, binary, primitive, maxTriangles) {
  if (primitive.indices === undefined || primitive.mode !== undefined && primitive.mode !== 4) return null;
  const indexData = typedAccessorValues(json, binary, primitive.indices);
  const positionAccessorIndex = primitive.attributes?.POSITION;
  if (positionAccessorIndex === undefined) return null;
  const positionData = typedAccessorValues(json, binary, positionAccessorIndex);
  if (!(positionData.values instanceof Float32Array) || positionData.componentCount !== 3) {
    throw new Error("--max-triangles requires float VEC3 positions");
  }
  const triangleCount = indexData.accessor.count / 3;
  if (triangleCount <= maxTriangles) return null;

  const sourceIndices = indexData.values instanceof Uint32Array
    ? indexData.values
    : new Uint32Array(indexData.values);
  const targetIndexCount = Math.floor(maxTriangles) * 3;
  const [simplifiedIndices] = MeshoptSimplifier.simplify(
    sourceIndices,
    positionData.values,
    3,
    targetIndexCount,
    0.02,
  );

  const remap = new Map();
  const compactedIndices = new Uint32Array(simplifiedIndices.length);
  for (let index = 0; index < simplifiedIndices.length; index += 1) {
    const sourceIndex = simplifiedIndices[index];
    let targetIndex = remap.get(sourceIndex);
    if (targetIndex === undefined) {
      targetIndex = remap.size;
      remap.set(sourceIndex, targetIndex);
    }
    compactedIndices[index] = targetIndex;
  }

  const replacements = new Map();
  for (const accessorIndex of Object.values(primitive.attributes ?? {})) {
    const attribute = typedAccessorValues(json, binary, accessorIndex);
    const compacted = compactAttribute(
      attribute.values,
      attribute.componentCount,
      attribute.ArrayType,
      remap,
      remap.size,
    );
    const replacement = {
      bytes: new Uint8Array(compacted.buffer, compacted.byteOffset, compacted.byteLength),
      count: remap.size,
      componentType: attribute.accessor.componentType,
    };
    if (accessorIndex === positionAccessorIndex) {
      const minimum = [Infinity, Infinity, Infinity];
      const maximum = [-Infinity, -Infinity, -Infinity];
      for (let index = 0; index < compacted.length; index += 3) {
        for (let axis = 0; axis < 3; axis += 1) {
          minimum[axis] = Math.min(minimum[axis], compacted[index + axis]);
          maximum[axis] = Math.max(maximum[axis], compacted[index + axis]);
        }
      }
      replacement.min = minimum;
      replacement.max = maximum;
    }
    replacements.set(accessorIndex, replacement);
  }
  replacements.set(primitive.indices, {
    bytes: new Uint8Array(compactedIndices.buffer, compactedIndices.byteOffset, compactedIndices.byteLength),
    count: compactedIndices.length,
    componentType: COMPONENT.UNSIGNED_INT,
  });
  return replacements;
}

function rebuildAccessorsWithReplacements(json, binary, replacements) {
  const bufferViewUse = new Map();
  for (const accessor of json.accessors) {
    if (bufferViewUse.has(accessor.bufferView)) {
      throw new Error("--max-triangles requires one accessor per buffer view");
    }
    bufferViewUse.set(accessor.bufferView, accessor);
  }

  const rebuilt = new Uint8Array(binary.byteLength);
  let length = 0;
  const newBufferViews = [];
  for (let accessorIndex = 0; accessorIndex < json.accessors.length; accessorIndex += 1) {
    const { accessor, bufferView, bytes } = accessorBytes(json, binary, accessorIndex);
    const replacement = replacements.get(accessorIndex);
    const outputBytes = replacement?.bytes ?? bytes;
    while (length % 4) length += 1;
    if (rebuilt.byteLength < length + outputBytes.byteLength) {
      throw new Error("Internal error: rebuilt binary buffer is too small");
    }
    rebuilt.set(outputBytes, length);
    newBufferViews.push({
      buffer: 0,
      byteOffset: length,
      byteLength: outputBytes.byteLength,
      ...(bufferView.target ? { target: bufferView.target } : {}),
    });
    accessor.bufferView = newBufferViews.length - 1;
    accessor.byteOffset = 0;
    if (replacement) {
      accessor.count = replacement.count;
      accessor.componentType = replacement.componentType;
      if (replacement.min) accessor.min = replacement.min;
      if (replacement.max) accessor.max = replacement.max;
    }
    length += outputBytes.byteLength;
  }

  json.bufferViews = newBufferViews;
  json.buffers = [{ byteLength: align4(length) }];
  return new Uint8Array(rebuilt.buffer, rebuilt.byteOffset, align4(length));
}

function simplifyMeshes(json, binary, maxTriangles) {
  const replacements = new Map();
  const accessorUseCount = new Map();
  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      for (const accessorIndex of Object.values(primitive.attributes ?? {})) {
        accessorUseCount.set(accessorIndex, (accessorUseCount.get(accessorIndex) ?? 0) + 1);
      }
      if (primitive.indices !== undefined) accessorUseCount.set(primitive.indices, (accessorUseCount.get(primitive.indices) ?? 0) + 1);
    }
  }

  let simplifiedMeshCount = 0;
  for (const mesh of json.meshes) {
    for (const primitive of mesh.primitives) {
      const primitiveReplacements = simplifyPrimitiveIndices(json, binary, primitive, maxTriangles);
      if (!primitiveReplacements) continue;
      for (const [accessorIndex] of primitiveReplacements) {
        if ((accessorUseCount.get(accessorIndex) ?? 0) !== 1) {
          throw new Error("--max-triangles does not support shared mesh accessors");
        }
      }
      for (const [accessorIndex, replacement] of primitiveReplacements) replacements.set(accessorIndex, replacement);
      simplifiedMeshCount += 1;
    }
  }
  if (simplifiedMeshCount === 0) return { binary, simplifiedMeshCount };
  return { binary: rebuildAccessorsWithReplacements(json, binary, replacements), simplifiedMeshCount };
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

function compressMeshopt(inputPath, outputPath, maxTriangles = null) {
  const parsed = parseGlb(readFileSync(inputPath));
  const json = parsed.json;
  const simplified = maxTriangles === null
    ? { binary: parsed.binary, simplifiedMeshCount: 0 }
    : simplifyMeshes(json, parsed.binary, maxTriangles);
  const binary = simplified.binary;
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
    simplifiedMeshes: simplified.simplifiedMeshCount,
  };
}

await MeshoptEncoder.ready;
const positional = [];
let maxTriangles = null;
for (let index = 0; index < process.argv.slice(2).length; index += 1) {
  const argument = process.argv.slice(2)[index];
  if (argument === "--max-triangles") {
    const rawValue = process.argv.slice(2)[index + 1];
    maxTriangles = Number.parseInt(rawValue ?? "", 10);
    if (!Number.isFinite(maxTriangles) || maxTriangles <= 0) throw new Error("--max-triangles requires a positive integer");
    index += 1;
  } else {
    positional.push(argument);
  }
}
const [inputPath, outputPath] = positional;
if (!inputPath || !outputPath) {
  console.error("Usage: node scripts/compress_glb_meshopt.mjs [--max-triangles N] <input.glb> <output.glb>");
  process.exit(1);
}
if (maxTriangles !== null) await MeshoptSimplifier.ready;
const result = compressMeshopt(inputPath, outputPath, maxTriangles);
console.log(JSON.stringify(result));
