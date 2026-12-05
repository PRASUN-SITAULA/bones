#!/usr/bin/env python3
"""Build the web BodyParts3D skeleton asset from the official 4.0 OBJ archive.

Example:
  python3 scripts/build_bodyparts3d.py \
    --zip /tmp/bp3d/isa_BP3D_4.0_obj_99.zip \
    --parts /tmp/bp3d/isa_parts_list_e.txt \
    --elements /tmp/bp3d/isa_element_parts.txt

The script uses only the Python standard library. It converts millimeter/Z-up
OBJ coordinates into the viewer's normalized Y-up coordinate system and writes
a meshopt-compressed glTF binary plus a provenance manifest.
"""

import argparse
import json
import math
import struct
import subprocess
import zipfile
from array import array
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "assets" / "anatomy"
GLB_OUT = OUT_DIR / "bodyparts3d-skeleton.glb"
MANIFEST_OUT = OUT_DIR / "bodyparts3d-manifest.json"
ATTRIBUTION_OUT = OUT_DIR / "ATTRIBUTION.md"
GENERATED_TS_OUT = ROOT / "src" / "features" / "anatomy" / "data" / "bodyparts3d-generated.ts"
COMPRESS_SCRIPT = ROOT / "scripts" / "compress_glb_meshopt.mjs"

TARGET_MIN_Y = -1.72
TARGET_MAX_Y = 3.66

ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"]
FINGERS = ["thumb", "index finger", "middle finger", "ring finger", "little finger"]
TOES = ["big toe", "second toe", "third toe", "fourth toe", "little toe"]
CARPALS = ["scaphoid", "lunate", "triquetral", "pisiform", "trapezium", "trapezoid", "capitate", "hamate"]


def write_compressed_glb(mesh_records, output_path: Path, compression_args=None):
    uncompressed_path = output_path.with_name(f"{output_path.stem}.uncompressed.glb")
    try:
        build_glb(mesh_records, uncompressed_path)
        subprocess.run(
            ["node", str(COMPRESS_SCRIPT), str(uncompressed_path), str(output_path), *(compression_args or [])],
            cwd=ROOT,
            check=True,
        )
    finally:
        uncompressed_path.unlink(missing_ok=True)


def hand_concepts(side: str) -> list[str]:
    names = [f"{side} {bone}" for bone in CARPALS]
    names.extend(f"{side} {ORDINALS[index]} metacarpal bone" for index in range(5))
    for finger in FINGERS:
        names.append(f"proximal phalanx of {side} {finger}")
        if finger != "thumb":
            names.append(f"middle phalanx of {side} {finger}")
        names.append(f"distal phalanx of {side} {finger}")
    return names


def foot_concepts(side: str) -> list[str]:
    names = [
        f"navicular bone of {side} foot",
        f"{side} cuboid bone",
        f"{side} medial cuneiform bone",
        f"{side} intermediate cuneiform bone",
        f"{side} lateral cuneiform bone",
    ]
    names.extend(f"{side} {ORDINALS[index]} metatarsal bone" for index in range(5))
    for toe in TOES:
        names.append(f"proximal phalanx of {side} {toe}")
        if toe != "big toe":
            names.append(f"middle phalanx of {side} {toe}")
        names.append(f"distal phalanx of {side} {toe}")
    return names


def sided_major_bone_names(base: str) -> tuple[str, str]:
    return f"left {base}", f"right {base}"


def structure_definitions() -> dict[str, list[str]]:
    skull = [
        "frontal bone",
        "occipital bone",
        "sphenoid bone",
        "ethmoid",
        "vomer",
    ]
    for side in ("left", "right"):
        skull.extend([
            f"{side} temporal bone",
            f"{side} parietal bone",
            f"{side} maxilla",
            f"{side} zygomatic bone",
            f"{side} nasal bone",
            f"{side} lacrimal bone",
            f"{side} palatine bone",
            f"{side} inferior nasal concha",
        ])

    definitions = {
        "skull": skull,
        "mandible": ["mandible"],
        "cervical-vertebrae": ["atlas", "axis"] + [f"{ORDINALS[index + 2]} cervical vertebra" for index in range(5)],
        "thoracic-vertebrae": [f"{ORDINALS[index]} thoracic vertebra" for index in range(12)],
        "lumbar-vertebrae": [f"{ORDINALS[index]} lumbar vertebra" for index in range(5)],
        "sacrum": ["sacrum"],
        "sternum": ["manubrium", "body of sternum", "xiphoid process"],
        "ribs": [f"{side} {ORDINALS[index]} rib" for side in ("left", "right") for index in range(12)],
        "pelvis": ["left hip bone", "right hip bone"],
    }

    for base, structure in (
        ("clavicle", "clavicle"),
        ("scapula", "scapula"),
        ("humerus", "humerus"),
        ("radius", "radius"),
        ("ulna", "ulna"),
        ("femur", "femur"),
        ("patella", "patella"),
        ("tibia", "tibia"),
        ("fibula", "fibula"),
        ("talus", "talus"),
        ("calcaneus", "calcaneus"),
    ):
        left, right = sided_major_bone_names(base)
        definitions[f"{structure}-left"] = [left]
        definitions[f"{structure}-right"] = [right]

    definitions["hand-bones-left"] = hand_concepts("left")
    definitions["hand-bones-right"] = hand_concepts("right")
    definitions["foot-bones-left"] = foot_concepts("left")
    definitions["foot-bones-right"] = foot_concepts("right")
    return definitions


def read_metadata(parts_path: Path, elements_path: Path):
    concept_names: dict[str, str] = {}
    name_to_concepts: dict[str, list[str]] = defaultdict(list)
    for line in parts_path.read_text().splitlines()[1:]:
        if not line.strip():
            continue
        concept_id, _representation_id, name = line.split("\t")[:3]
        concept_names[concept_id] = name
        name_to_concepts[name.lower()].append(concept_id)

    concept_elements: dict[str, list[str]] = defaultdict(list)
    element_concept: dict[str, str] = {}
    for line in elements_path.read_text().splitlines()[1:]:
        if not line.strip():
            continue
        concept_id, _name, element_id = line.split("\t")[:3]
        concept_elements[concept_id].append(element_id)
        element_concept.setdefault(element_id, concept_id)
    return concept_names, name_to_concepts, concept_elements, element_concept


def resolve_elements(definitions, name_to_concepts, concept_elements):
    resolved = {}
    missing = []
    for structure_id, concept_names in definitions.items():
        element_ids = []
        used_concepts = []
        for name in concept_names:
            concepts = name_to_concepts.get(name.lower(), [])
            if not concepts:
                missing.append((structure_id, name))
                continue
            for concept_id in concepts:
                elements = concept_elements.get(concept_id, [])
                if elements:
                    used_concepts.append((concept_id, name))
                    for element_id in elements:
                        if element_id not in element_ids:
                            element_ids.append(element_id)
        if not element_ids:
            missing.append((structure_id, f"no elements for {concept_names[0]}"))
        resolved[structure_id] = {"elements": element_ids, "concepts": used_concepts}
    if missing:
        details = "\n".join(f"  {structure}: {name}" for structure, name in missing)
        raise RuntimeError(f"Missing BodyParts3D concepts:\n{details}")
    return resolved


def parse_obj(data: bytes, element_id: str):
    vertices = []
    normals = []
    indices = []
    vertex_count = 0

    for raw_line in data.decode("utf-8", errors="replace").splitlines():
        if raw_line.startswith("v "):
            x, y, z = (float(value) for value in raw_line.split()[1:4])
            # BodyParts3D is millimeters/Z-up. Convert to meters/Y-up before normalization.
            vertices.append((x * 0.001, z * 0.001, -y * 0.001))
            vertex_count += 1
        elif raw_line.startswith("vn "):
            x, y, z = (float(value) for value in raw_line.split()[1:4])
            normals.append((x, z, -y))
        elif raw_line.startswith("f "):
            face = []
            for token in raw_line.split()[1:]:
                raw_index = int(token.split("/")[0])
                face.append(vertex_count + raw_index if raw_index < 0 else raw_index - 1)
            for index in range(1, len(face) - 1):
                indices.extend((face[0], face[index], face[index + 1]))

    if not vertices or not indices:
        raise RuntimeError(f"{element_id} did not contain polygon geometry")
    if max(indices) >= len(vertices) or min(indices) < 0:
        raise RuntimeError(f"{element_id} contains out-of-range face indices")
    if len(normals) != len(vertices):
        normals = []
    return vertices, normals, indices


def bounds_for(vertices):
    return [
        [min(vertex[axis] for vertex in vertices) for axis in range(3)],
        [max(vertex[axis] for vertex in vertices) for axis in range(3)],
    ]


def normalize_vector(vector):
    length = math.sqrt(sum(value * value for value in vector))
    if length == 0:
        return (0.0, 1.0, 0.0)
    return tuple(value / length for value in vector)


def compute_normals(vertices, indices):
    normals = [[0.0, 0.0, 0.0] for _ in vertices]
    for offset in range(0, len(indices), 3):
        a, b, c = indices[offset:offset + 3]
        pa, pb, pc = vertices[a], vertices[b], vertices[c]
        ab = tuple(pb[axis] - pa[axis] for axis in range(3))
        ac = tuple(pc[axis] - pa[axis] for axis in range(3))
        normal = (
            ab[1] * ac[2] - ab[2] * ac[1],
            ab[2] * ac[0] - ab[0] * ac[2],
            ab[0] * ac[1] - ab[1] * ac[0],
        )
        for index in (a, b, c):
            normals[index][0] += normal[0]
            normals[index][1] += normal[1]
            normals[index][2] += normal[2]
    return [normalize_vector(tuple(vector)) for vector in normals]


def align4(blob: bytearray):
    while len(blob) % 4:
        blob.append(0)


def append_buffer_view(blob: bytearray, values, fmt: str, target: int):
    align4(blob)
    offset = len(blob)
    blob.extend(array(fmt, values).tobytes())
    return {"buffer": 0, "byteOffset": offset, "byteLength": len(values) * array(fmt).itemsize, "target": target}


def build_glb(mesh_records, output_path: Path):
    blob = bytearray()
    buffer_views = []
    accessors = []
    meshes = []
    nodes = []

    def add_positions(values):
        flat = [component for vertex in values for component in vertex]
        view_index = len(buffer_views)
        buffer_views.append(append_buffer_view(blob, flat, "f", 34962))
        minimum = [min(vertex[axis] for vertex in values) for axis in range(3)]
        maximum = [max(vertex[axis] for vertex in values) for axis in range(3)]
        accessors.append({
            "bufferView": view_index,
            "componentType": 5126,
            "count": len(values),
            "type": "VEC3",
            "min": minimum,
            "max": maximum,
        })
        return len(accessors) - 1

    def add_normals(values):
        flat = [component for vertex in values for component in vertex]
        view_index = len(buffer_views)
        buffer_views.append(append_buffer_view(blob, flat, "f", 34962))
        accessors.append({"bufferView": view_index, "componentType": 5126, "count": len(values), "type": "VEC3"})
        return len(accessors) - 1

    def add_uvs(values):
        flat = [component for uv in values for component in uv]
        view_index = len(buffer_views)
        buffer_views.append(append_buffer_view(blob, flat, "f", 34962))
        accessors.append({"bufferView": view_index, "componentType": 5126, "count": len(values), "type": "VEC2"})
        return len(accessors) - 1

    def add_indices(values):
        view_index = len(buffer_views)
        buffer_views.append(append_buffer_view(blob, values, "I", 34963))
        accessors.append({"bufferView": view_index, "componentType": 5125, "count": len(values), "type": "SCALAR"})
        return len(accessors) - 1

    for record in mesh_records:
        position_accessor = add_positions(record["vertices"])
        normal_accessor = add_normals(record["normals"])
        index_accessor = add_indices(record["indices"])
        attributes = {"POSITION": position_accessor, "NORMAL": normal_accessor}
        if "uvs" in record:
            attributes["TEXCOORD_0"] = add_uvs(record["uvs"])
        meshes.append({
            "name": record["nodeName"],
            "primitives": [{
                "attributes": attributes,
                "indices": index_accessor,
                "material": 0,
                "mode": 4,
            }],
        })
        nodes.append({
            "name": record["nodeName"],
            "mesh": len(meshes) - 1,
            "extras": {
                "anatomyId": record["structureId"],
                "sourceElementId": record["elementId"],
                "sourceConceptId": record["conceptId"],
                "sourceConceptName": record["conceptName"],
            },
        })

    align4(blob)
    gltf = {
        "asset": {"version": "2.0", "generator": "bones build_bodyparts3d.py"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes))), "name": "BodyParts3D skeleton"}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [{
            "name": "ivory-bone",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.82, 0.74, 0.59, 1.0],
                "metallicFactor": 0.02,
                "roughnessFactor": 0.62,
            },
        }],
        "bufferViews": buffer_views,
        "accessors": accessors,
        "buffers": [{"byteLength": len(blob)}],
    }
    json_chunk = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_chunk) % 4:
        json_chunk += b" "
    while len(blob) % 4:
        blob.append(0)

    total_length = 12 + 8 + len(json_chunk) + 8 + len(blob)
    output_path.write_bytes(
        struct.pack("<III", 0x46546C67, 2, total_length)
        + struct.pack("<II", len(json_chunk), 0x4E4F534A)
        + json_chunk
        + struct.pack("<II", len(blob), 0x004E4942)
        + bytes(blob)
    )


def write_attribution():
    ATTRIBUTION_OUT.write_text("""# Anatomy data attribution

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/
- Source geometry: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0
- Publication: Mitsuhashi et al. (2009), BodyParts3D: 3D structure database for anatomical concepts. https://doi.org/10.1093/nar/gkn613

Adaptations: coordinates converted from millimeters/Z-up into the viewer's normalized Y-up coordinate system, uniformly scaled and centered for the application viewport, exported as glTF binary, and grouped into application-level anatomical structures. Geometry topology and source structure identities are otherwise preserved.

BodyParts3D represents an adult male reference anatomy based on TARO MRI and anatomical illustration refinements. It is not a complete model of every possible human anatomical structure or variation. The upstream project warns that some concepts are missing or may contain errors. This viewer integration is educational prototype software and is not a clinical tool.

## HuBMAP Human Reference Atlas knee soft tissues

Knee ligament and meniscus meshes are extracted from the HuBMAP Human Reference Atlas united Visible Human Male reference object (`3d-vh-m-united.glb`, v1.10), licensed under CC BY 4.0. The underlying reference anatomy was created using Visible Human Male data provided by the National Library of Medicine.

- License: https://creativecommons.org/licenses/by/4.0/
- Source library: https://github.com/hubmapconsortium/ccf-3d-reference-object-library
- Related citation: Browne et al., HuBMAP CCF 3D Reference Object Library.
- Visible Human bibliography: Spitzer et al. (1996), https://doi.org/10.1136/jamia.1996.96236280; Ackerman (1998), https://doi.org/10.1109/5.662875

Adaptations: ACL, PCL, medial collateral, lateral collateral, patellar ligament, and meniscus meshes were extracted, exported as glTF binary, and geometrically registered to the BodyParts3D skeleton with a uniform-scale long-axis transform. This is reference anatomy fitted across datasets, not specimen-specific or clinically validated registration.
""")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", required=True, type=Path, help="Path to isa_BP3D_4.0_obj_99.zip")
    parser.add_argument("--parts", required=True, type=Path, help="Path to isa_parts_list_e.txt")
    parser.add_argument("--elements", required=True, type=Path, help="Path to isa_element_parts.txt")
    args = parser.parse_args()

    concept_names, name_to_concepts, concept_elements, element_concept = read_metadata(args.parts, args.elements)
    definitions = structure_definitions()
    resolved = resolve_elements(definitions, name_to_concepts, concept_elements)

    with zipfile.ZipFile(args.zip) as archive:
        archive_names = {Path(name).name: name for name in archive.namelist() if name.endswith(".obj")}
        parsed = {}
        for structure in resolved.values():
            for element_id in structure["elements"]:
                if element_id in parsed:
                    continue
                filename = f"{element_id}.obj"
                if filename not in archive_names:
                    raise RuntimeError(f"{filename} is missing from {args.zip}")
                parsed[element_id] = parse_obj(archive.read(archive_names[filename]), element_id)

    all_vertices = [vertex for vertices, _normals, _indices in parsed.values() for vertex in vertices]
    source_bounds = bounds_for(all_vertices)
    source_height = source_bounds[1][1] - source_bounds[0][1]
    scale = (TARGET_MAX_Y - TARGET_MIN_Y) / source_height
    center_x = (source_bounds[0][0] + source_bounds[1][0]) / 2
    center_z = (source_bounds[0][2] + source_bounds[1][2]) / 2

    mesh_records = []
    manifest_structures = []
    total_triangles = 0

    for structure_id, structure in resolved.items():
        element_manifest = []
        concept_by_element = defaultdict(list)
        for concept_id, concept_name in structure["concepts"]:
            for element_id in concept_elements.get(concept_id, []):
                concept_by_element[element_id].append((concept_id, concept_name))

        for element_id in structure["elements"]:
            vertices, normals, indices = parsed[element_id]
            vertices = [
                (
                    (vertex[0] - center_x) * scale,
                    vertex[1] * scale + TARGET_MIN_Y - source_bounds[0][1] * scale,
                    (vertex[2] - center_z) * scale,
                )
                for vertex in vertices
            ]
            if normals:
                normals = [normalize_vector(normal) for normal in normals]
            else:
                normals = compute_normals(vertices, indices)
            concept_id = element_concept.get(element_id, "")
            concept_pairs = concept_by_element.get(element_id) or [(concept_id, concept_names.get(concept_id, element_id))]
            concept_id, concept_name = concept_pairs[0]
            node_name = f"{structure_id}:{element_id}"
            mesh_records.append({
                "structureId": structure_id,
                "elementId": element_id,
                "conceptId": concept_id,
                "conceptName": concept_name,
                "nodeName": node_name,
                "vertices": vertices,
                "normals": normals,
                "indices": indices,
            })
            total_triangles += len(indices) // 3
            element_manifest.append({
                "elementId": element_id,
                "conceptId": concept_id,
                "conceptName": concept_name,
                "nodeName": node_name,
                "vertexCount": len(vertices),
                "triangleCount": len(indices) // 3,
                "bounds": bounds_for(vertices),
            })
        manifest_structures.append({
            "structureId": structure_id,
            "elements": element_manifest,
            "elementCount": len(element_manifest),
        })

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_compressed_glb(mesh_records, GLB_OUT)
    write_attribution()
    manifest = {
        "asset": "bodyparts3d-skeleton.glb",
        "sourceVersion": "BodyParts3D 4.0 isa_BP3D_4.0_obj_99",
        "license": "CC BY 4.0",
        "attribution": "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "coordinateTransform": "millimeters/Z-up converted to normalized Y-up application coordinates; uniformly scaled and centered",
        "geometryCompression": "EXT_meshopt_compression; positions use a lossy 14-bit exponential filter, normals use 8-bit octahedral normalized bytes, and triangle indices are narrowed/meshopt-compressed",
        "targetBoundsY": [TARGET_MIN_Y, TARGET_MAX_Y],
        "scale": scale,
        "structures": manifest_structures,
        "structureCount": len(manifest_structures),
        "meshCount": len(mesh_records),
        "triangleCount": total_triangles,
    }
    MANIFEST_OUT.write_text(json.dumps(manifest, indent=2) + "\n")

    centers = {}
    for structure in manifest_structures:
        minimum = [min(element["bounds"][0][axis] for element in structure["elements"]) for axis in range(3)]
        maximum = [max(element["bounds"][1][axis] for element in structure["elements"]) for axis in range(3)]
        centers[structure["structureId"]] = [
            round((minimum[axis] + maximum[axis]) / 2, 4) for axis in range(3)
        ]
    GENERATED_TS_OUT.write_text(
        "// Generated by scripts/build_bodyparts3d.py. Do not edit by hand.\n"
        "export const BODYPARTS3D_CENTERS: Record<string, [number, number, number]> = "
        + json.dumps(centers, indent=2)
        + ";\n"
    )
    print(json.dumps({
        "structures": len(manifest_structures),
        "meshes": len(mesh_records),
        "triangles": total_triangles,
        "glbBytes": GLB_OUT.stat().st_size,
        "manifest": str(MANIFEST_OUT),
    }, indent=2))


if __name__ == "__main__":
    main()
