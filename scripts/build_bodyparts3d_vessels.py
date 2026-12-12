#!/usr/bin/env python3
"""Build BodyParts3D vascular meshes for the anatomy viewer."""

import argparse
import json
import subprocess
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from build_hra_ligaments import accessor_data, load_glb
from build_bodyparts3d import (
    TARGET_MAX_Y,
    TARGET_MIN_Y,
    bounds_for,
    compute_normals,
    parse_obj,
    read_metadata,
    resolve_elements,
    structure_definitions,
    write_compressed_glb,
)
from build_bodyparts3d_muscles import normalize_transform, weld_mesh

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "assets" / "anatomy"
GLB_OUT = OUT_DIR / "bodyparts3d-vessels.glb"
MANIFEST_OUT = OUT_DIR / "bodyparts3d-vessels-manifest.json"
GENERATED_TS_OUT = ROOT / "src" / "features" / "anatomy" / "data" / "bodyparts3d-vessels-generated.ts"
ATTRIBUTION_OUT = OUT_DIR / "ATTRIBUTION.md"

VESSEL_SECTION_START = "## BodyParts3D vascular system extractions"
VESSEL_SECTION_END = "<!-- /bodyparts3d-vessel-attribution -->"


def compressed_geometry_by_node(glb_path: Path):
    with tempfile.TemporaryDirectory(prefix="bones-bp3d-vessels-") as directory:
        decompressed = Path(directory) / "bodyparts3d-vessels.decompressed.glb"
        subprocess.run(
            ["node", str(ROOT / "scripts" / "decompress_glb_meshopt.mjs"), str(glb_path), str(decompressed)],
            cwd=ROOT,
            check=True,
            stdout=subprocess.DEVNULL,
        )
        gltf, binary = load_glb(decompressed)
    geometry = {}
    for node in gltf["nodes"]:
        if "mesh" not in node:
            continue
        primitive = gltf["meshes"][node["mesh"]]["primitives"][0]
        positions = accessor_data(gltf, binary, primitive["attributes"]["POSITION"])
        indices = accessor_data(gltf, binary, primitive["indices"])
        geometry[node["name"]] = {
            "vertexCount": len(positions),
            "triangleCount": len(indices) // 3,
            "bounds": bounds_for(positions),
        }
    return geometry


def vessel_structure_definitions() -> dict[str, dict[str, object]]:
    definitions = {
        "aorta": {
            "role": "artery",
            "parts": [{"name": "arch of aorta"}, {"name": "descending thoracic aorta"}, {"name": "abdominal aorta"}],
        },
        "vena-cava": {
            "role": "vein",
            "parts": [{"name": "superior vena cava"}, {"name": "inferior vena cava"}],
        },
    }
    bilateral = [
        ("subclavian-artery", "artery", ["{side} subclavian artery"]),
        ("axillary-artery", "artery", ["{side} axillary artery"]),
        ("brachial-artery", "artery", ["{side} brachial artery"]),
        ("radial-artery", "artery", ["{side} radial artery"]),
        ("ulnar-artery", "artery", ["{side} ulnar artery"]),
        ("iliac-artery", "artery", ["{side} common iliac artery", "{side} external iliac artery"]),
        ("femoral-artery", "artery", ["{side} femoral artery"]),
        ("popliteal-artery", "artery", ["{side} popliteal artery"]),
        ("subclavian-vein", "vein", ["{side} subclavian vein"]),
        ("brachial-vein", "vein", ["{side} medial brachial vein"]),
        ("iliac-vein", "vein", ["{side} common iliac vein", "{side} external iliac vein"]),
        ("femoral-vein", "vein", ["{side} femoral vein"]),
    ]
    for side in ("left", "right"):
        for base_id, role, part_names in bilateral:
            definitions[f"{base_id}-{side}"] = {
                "role": role,
                "parts": [{"name": name.format(side=side)} for name in part_names],
            }
    return definitions


def resolve_vessel_elements(name_to_concepts, concept_elements):
    definitions = vessel_structure_definitions()
    resolved = {}
    for structure_id, definition in definitions.items():
        parts = []
        for part in definition["parts"]:
            concept_ids = []
            for concept_id in name_to_concepts.get(part["name"].lower(), []):
                elements = concept_elements.get(concept_id, [])
                if elements:
                    concept_ids.append((concept_id, elements))
            if not concept_ids:
                raise RuntimeError(f"Missing BodyParts3D concept: {part['name']}")
            parts.append({**part, "concepts": concept_ids})
        resolved[structure_id] = {**definition, "parts": parts}
    return resolved


def update_attribution():
    existing = ATTRIBUTION_OUT.read_text() if ATTRIBUTION_OUT.exists() else "# Anatomy data attribution\n"
    section = f"""{VESSEL_SECTION_START}

Aorta, vena cava, subclavian, axillary, brachial, radial, ulnar, iliac, femoral, and popliteal artery meshes, together with subclavian, brachial, iliac, and femoral vein meshes, are extracted from BodyParts3D 4.0 (`isa_BP3D_4.0_obj_99.zip`), licensed under CC BY 4.0 by The Database Center for Life Science.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/

Adaptations: vascular geometry was transformed with the same normalization as the BodyParts3D skeleton, duplicate source vertices were welded, normals were recomputed, meshes were exported as glTF binary, simplified to at most 4,000 triangles per mesh, and meshopt-compressed. Vessel paths are educational visual representations, not clinically validated anatomy.

{VESSEL_SECTION_END}
"""
    if VESSEL_SECTION_START in existing and VESSEL_SECTION_END in existing:
        before = existing[:existing.index(VESSEL_SECTION_START)].rstrip() + "\n\n"
        after_marker = existing.index(VESSEL_SECTION_END) + len(VESSEL_SECTION_END)
        after = existing[after_marker:].lstrip("\n")
        updated = before + section + (("\n" + after) if after else "")
    else:
        updated = existing.rstrip() + "\n\n" + section
    ATTRIBUTION_OUT.write_text(updated)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", required=True, type=Path, help="Path to isa_BP3D_4.0_obj_99.zip")
    parser.add_argument("--parts", required=True, type=Path, help="Path to isa_parts_list_e.txt")
    parser.add_argument("--elements", required=True, type=Path, help="Path to isa_element_parts.txt")
    args = parser.parse_args()

    concept_names, name_to_concepts, concept_elements, _element_concept = read_metadata(args.parts, args.elements)
    skeleton_resolved = resolve_elements(structure_definitions(), name_to_concepts, concept_elements)
    vessel_resolved = resolve_vessel_elements(name_to_concepts, concept_elements)

    skeleton_element_ids = {
        element_id
        for structure in skeleton_resolved.values()
        for element_id in structure["elements"]
    }
    vessel_element_ids = set()
    for structure in vessel_resolved.values():
        for part in structure["parts"]:
            for _concept_id, element_ids in part["concepts"]:
                vessel_element_ids.update(element_ids)

    required_element_ids = skeleton_element_ids | vessel_element_ids
    parsed = {}
    with zipfile.ZipFile(args.zip) as archive:
        archive_names = {Path(name).name: name for name in archive.namelist() if name.endswith(".obj")}
        for element_id in sorted(required_element_ids):
            filename = f"{element_id}.obj"
            if filename not in archive_names:
                raise RuntimeError(f"{filename} is missing from {args.zip}")
            parsed[element_id] = parse_obj(archive.read(archive_names[filename]), element_id)

    skeleton_vertices = [
        vertex
        for element_id in skeleton_element_ids
        for vertex in parsed[element_id][0]
    ]
    source_bounds = bounds_for(skeleton_vertices)
    source_height = source_bounds[1][1] - source_bounds[0][1]
    scale = (TARGET_MAX_Y - TARGET_MIN_Y) / source_height
    center_x = (source_bounds[0][0] + source_bounds[1][0]) / 2
    center_z = (source_bounds[0][2] + source_bounds[1][2]) / 2
    min_source_y = source_bounds[0][1]

    mesh_records = []
    manifest_structures = []
    centers = {}
    roles = {}

    for structure_id, structure in vessel_resolved.items():
        element_manifest = []
        structure_min = [float("inf"), float("inf"), float("inf")]
        structure_max = [float("-inf"), float("-inf"), float("-inf")]

        for part in structure["parts"]:
            for concept_id, element_ids in part["concepts"]:
                for element_id in element_ids:
                    source_vertices, _source_normals, source_indices = parsed[element_id]
                    vertices = [
                        normalize_transform(vertex, scale, center_x, center_z, min_source_y)
                        for vertex in source_vertices
                    ]
                    vertices, indices = weld_mesh(vertices, source_indices)
                    if not vertices or not indices:
                        raise RuntimeError(f"{part['name']} ({element_id}) was empty")
                    normals = compute_normals(vertices, indices)
                    concept_name = concept_names.get(concept_id, part["name"])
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
                    triangle_count = len(indices) // 3
                    bounds = bounds_for(vertices)
                    for axis in range(3):
                        structure_min[axis] = min(structure_min[axis], bounds[0][axis])
                        structure_max[axis] = max(structure_max[axis], bounds[1][axis])
                    element_manifest.append({
                        "elementId": element_id,
                        "conceptId": concept_id,
                        "conceptName": concept_name,
                        "nodeName": node_name,
                        "vertexCount": len(vertices),
                        "triangleCount": triangle_count,
                        "bounds": bounds,
                        "sourceRole": structure["role"],
                        "processing": ["vertex weld", "recomputed normals"],
                    })

        centers[structure_id] = [round((structure_min[axis] + structure_max[axis]) / 2, 4) for axis in range(3)]
        roles[structure_id] = structure["role"]
        manifest_structures.append({
            "structureId": structure_id,
            "sourceRole": structure["role"],
            "elements": element_manifest,
            "elementCount": len(element_manifest),
        })

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_compressed_glb(mesh_records, GLB_OUT, ["--max-triangles", "4000"])

    vessel_ids = sorted(vessel_resolved.keys())
    GENERATED_TS_OUT.write_text(
        "// Generated by scripts/build_bodyparts3d_vessels.py. Do not edit by hand.\n"
        'import type { Vec3 } from "@/features/anatomy/types/anatomy";\n\n'
        "export const BODYPARTS3D_VESSEL_IDS: readonly string[] = "
        + json.dumps(vessel_ids, indent=2)
        + ";\n\n"
        "export const BODYPARTS3D_VESSEL_CENTERS: Record<string, Vec3> = "
        + json.dumps(centers, indent=2)
        + ";\n\n"
        'export const BODYPARTS3D_VESSEL_ROLES: Record<string, "artery" | "vein"> = '
        + json.dumps(roles, indent=2)
        + ";\n"
    )
    update_attribution()

    compressed_geometry = compressed_geometry_by_node(GLB_OUT)
    total_triangles = 0
    for structure in manifest_structures:
        for element in structure["elements"]:
            element.update(compressed_geometry[element["nodeName"]])
            total_triangles += element["triangleCount"]

    manifest = {
        "asset": GLB_OUT.name,
        "sourceVersion": "BodyParts3D 4.0 isa_BP3D_4.0_obj_99",
        "license": "CC BY 4.0",
        "attribution": "BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "coordinateTransform": "millimeters/Z-up converted to normalized Y-up application coordinates using the exact skeleton-derived scale and centering transform",
        "geometryCompression": "EXT_meshopt_compression; meshes above 4,000 triangles are meshopt-simplified, positions use a lossy 14-bit exponential filter, normals use 8-bit octahedral normalized bytes, and triangle indices are narrowed/meshopt-compressed",
        "skeletonTransform": {
            "scale": scale,
            "centerX": center_x,
            "centerZ": center_z,
            "sourceMinY": min_source_y,
            "targetBoundsY": [TARGET_MIN_Y, TARGET_MAX_Y],
        },
        "structures": manifest_structures,
        "structureCount": len(manifest_structures),
        "meshCount": len(mesh_records),
        "triangleCount": total_triangles,
        "limitations": "Vessel paths are educational visual representations rather than clinically validated anatomy.",
    }
    MANIFEST_OUT.write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps({
        "structures": len(manifest_structures),
        "meshes": len(mesh_records),
        "triangles": total_triangles,
        "glbBytes": GLB_OUT.stat().st_size,
        "manifest": str(MANIFEST_OUT),
    }, indent=2))


if __name__ == "__main__":
    main()
