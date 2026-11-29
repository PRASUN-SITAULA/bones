#!/usr/bin/env node
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const typesPackagePath = require.resolve("@types/three/package.json");
const meshoptRequire = createRequire(typesPackagePath);
const decoderPath = meshoptRequire.resolve("meshoptimizer/decoder");
const { MeshoptDecoder } = await import(pathToFileURL(decoderPath).href);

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

async function decompressMeshopt(inputPath, outputPath) {
  const { json, binary } = parseGlb(readFileSync(inputPath));
  await MeshoptDecoder.ready;

  let uncompressedLength = 0;
  for (const view of json.bufferViews ?? []) {
    const extension = view.extensions?.EXT_meshopt_compression;
    if (!extension) throw new Error("Encountered a buffer view without EXT_meshopt_compression");
    uncompressedLength = Math.max(uncompressedLength, (view.byteOffset ?? 0) + view.byteLength);
  }

  const uncompressed = new Uint8Array(uncompressedLength);
  const newBufferViews = [];
  for (const view of json.bufferViews ?? []) {
    const extension = view.extensions.EXT_meshopt_compression;
    const source = new Uint8Array(binary.buffer, binary.byteOffset + (extension.byteOffset ?? 0), extension.byteLength);
    const target = new Uint8Array(extension.count * extension.byteStride);
    MeshoptDecoder.decodeGltfBuffer(target, extension.count, extension.byteStride, source, extension.mode, extension.filter ?? "NONE");
    uncompressed.set(target, view.byteOffset ?? 0);
    const { extensions: _extensions, ...plainView } = view;
    plainView.buffer = 0;
    newBufferViews.push(plainView);
  }

  json.bufferViews = newBufferViews;
  json.buffers = [{ byteLength: uncompressed.byteLength }];
  for (const key of ["extensionsUsed", "extensionsRequired"]) {
    if (!Array.isArray(json[key])) continue;
    json[key] = json[key].filter((name) => name !== "EXT_meshopt_compression" && name !== "KHR_mesh_quantization");
    if (json[key].length === 0) delete json[key];
  }

  const output = writeGlb(json, uncompressed);
  writeFileSync(outputPath, output);
  return {
    inputBytes: readFileSync(inputPath).byteLength,
    outputBytes: output.byteLength,
    decompressedViews: newBufferViews.length,
  };
}

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath || !outputPath) {
  console.error("Usage: node scripts/decompress_glb_meshopt.mjs <input.glb> <output.glb>");
  process.exit(1);
}
console.log(JSON.stringify(await decompressMeshopt(inputPath, outputPath)));
