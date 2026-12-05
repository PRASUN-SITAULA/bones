#!/usr/bin/env python3
"""Build BodyParts3D muscle and selected tendon meshes for the anatomy viewer."""

import argparse
import json
import math
import subprocess
import tempfile
import zipfile
from collections import defaultdict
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

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "assets" / "anatomy"
GLB_OUT = OUT_DIR / "bodyparts3d-muscles.glb"
MANIFEST_OUT = OUT_DIR / "bodyparts3d-muscles-manifest.json"
GENERATED_TS_OUT = ROOT / "src" / "features" / "anatomy" / "data" / "bodyparts3d-muscles-generated.ts"
ATTRIBUTION_OUT = OUT_DIR / "ATTRIBUTION.md"

MUSCLE_SECTION_START = "## BodyParts3D muscles and upper/posterior tendon extractions"
MUSCLE_SECTION_END = "<!-- /bodyparts3d-muscle-attribution -->"
EPSILON = 1e-7


def compressed_geometry_by_node(glb_path: Path):
    with tempfile.TemporaryDirectory(prefix="bones-bp3d-muscles-") as directory:
        decompressed = Path(directory) / "bodyparts3d-muscles.decompressed.glb"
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


def muscle_structure_definitions() -> dict[str, dict[str, object]]:
    definitions = {}
    for side in ("left", "right"):
        lateral_cut = ("x", 0.43, True) if side == "left" else ("x", -0.43, False)
        definitions[f"deltoid-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"clavicular part of {side} deltoid"},
                {"name": f"acromial part of {side} deltoid"},
                {"name": f"spinal part of {side} deltoid"},
            ],
        }
        definitions[f"biceps-muscle-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"long head of {side} biceps brachii", "clip": ("y", 2.45, False)},
                {"name": f"short head of {side} biceps brachii"},
            ],
        }
        definitions[f"biceps-tendon-{side}"] = {
            "role": "tendon",
            "parts": [
                {"name": f"long head of {side} biceps brachii", "clip": ("y", 2.43, True)},
            ],
        }
        definitions[f"rotator-cuff-{side}"] = {
            "role": "tendon",
            "parts": [
                {"name": f"{side} supraspinatus", "clip": lateral_cut},
                {"name": f"{side} infraspinatus muscle", "clip": lateral_cut},
                {"name": f"{side} teres minor", "clip": lateral_cut},
                {"name": f"{side} subscapularis", "clip": lateral_cut},
            ],
        }
        definitions[f"quadriceps-muscle-{side}"] = {
            "role": "muscle",
            "taperQuadriceps": True,
            "parts": [
                {"name": f"{side} rectus femoris"},
                {"name": f"{side} vastus lateralis"},
                {"name": f"{side} vastus medialis"},
                {"name": f"{side} vastus intermedius"},
            ],
        }
        definitions[f"hamstrings-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"long head of {side} biceps femoris", "clip": ("y", -0.20, True)},
                {"name": f"short head of {side} biceps femoris", "clip": ("y", -0.20, True)},
                {"name": f"{side} semitendinosus", "clip": ("y", -0.20, True)},
                {"name": f"{side} semimembranosus", "clip": ("y", -0.20, True)},
            ],
        }
        definitions[f"hamstring-tendons-{side}"] = {
            "role": "tendon",
            "parts": [
                {"name": f"long head of {side} biceps femoris", "clip": ("y", -0.18, False)},
                {"name": f"short head of {side} biceps femoris", "clip": ("y", -0.18, False)},
                {"name": f"{side} semitendinosus", "clip": ("y", -0.18, False)},
                {"name": f"{side} semimembranosus", "clip": ("y", -0.18, False)},
            ],
        }
        definitions[f"pectoralis-major-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"clavicular part of {side} pectoralis major"},
                {"name": f"sternocostal part of {side} pectoralis major"},
                {"name": f"abdominal part of {side} pectoralis major"},
            ],
        }
        definitions[f"trapezius-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"descending part of {side} trapezius"},
                {"name": f"transverse part of {side} trapezius"},
                {"name": f"ascending part of {side} trapezius"},
            ],
        }
        definitions[f"serratus-anterior-{side}"] = {
            "role": "muscle",
            "parts": [{"name": f"{side} serratus anterior"}],
        }
        definitions[f"external-oblique-{side}"] = {
            "role": "muscle",
            "parts": [{"name": f"{side} external oblique"}],
        }
        definitions[f"erector-spinae-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"{side} iliocostalis lumborum"},
                {"name": f"{side} iliocostalis thoracis"},
                {"name": f"{side} longissimus thoracis"},
                {"name": f"{side} spinalis thoracis"},
            ],
        }
        definitions[f"sternocleidomastoid-{side}"] = {
            "role": "muscle",
            "parts": [{"name": f"{side} sternocleidomastoid"}],
        }
        definitions[f"triceps-brachii-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"long head of {side} triceps brachii"},
                {"name": f"lateral head of {side} triceps brachii"},
                {"name": f"medial head of {side} triceps brachii"},
            ],
        }
        definitions[f"forearm-flexors-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"{side} flexor carpi radialis"},
                {"name": f"{side} flexor digitorum superficialis"},
                {"name": f"{side} flexor digitorum profundus"},
            ],
        }
        definitions[f"forearm-extensors-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"{side} brachioradialis"},
                {"name": f"{side} extensor carpi radialis longus"},
                {"name": f"{side} extensor carpi radialis brevis"},
                {"name": f"{side} extensor digitorum"},
                {"name": f"{side} extensor carpi ulnaris"},
            ],
        }
        definitions[f"gluteus-maximus-{side}"] = {
            "role": "muscle",
            "parts": [{"name": f"{side} gluteus maximus"}],
        }
        definitions[f"gluteus-medius-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"{side} gluteus medius"},
                {"name": f"{side} gluteus minimus"},
            ],
        }
        definitions[f"hip-adductors-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"{side} adductor longus"},
                {"name": f"{side} adductor brevis"},
                {"name": f"{side} adductor magnus"},
                {"name": f"{side} gracilis"},
            ],
        }
        definitions[f"soleus-{side}"] = {
            "role": "muscle",
            "parts": [{"name": f"{side} soleus"}],
        }
        definitions[f"tibialis-anterior-{side}"] = {
            "role": "muscle",
            "parts": [{"name": f"{side} tibialis anterior"}],
        }
        definitions[f"gastrocnemius-{side}"] = {
            "role": "muscle",
            "parts": [
                {"name": f"medial head of {side} gastrocnemius"},
                {"name": f"lateral head of {side} gastrocnemius"},
            ],
        }
    return definitions


def resolve_muscle_elements(name_to_concepts, concept_elements):
    definitions = muscle_structure_definitions()
    concept_lookup = {structure_id: [part["name"] for part in definition["parts"]] for structure_id, definition in definitions.items()}
    resolved_names = resolve_elements(concept_lookup, name_to_concepts, concept_elements)
    resolved = {}
    for structure_id, definition in definitions.items():
        parts = []
        name_to_resolved = defaultdict(list)
        for concept_id, concept_name in resolved_names[structure_id]["concepts"]:
            name_to_resolved[concept_name].append(concept_id)
        for part in definition["parts"]:
            concept_ids = []
            for concept_name in [part["name"]]:
                for concept_id in name_to_concepts.get(concept_name.lower(), []):
                    elements = concept_elements.get(concept_id, [])
                    if elements:
                        concept_ids.append((concept_id, elements))
            if not concept_ids:
                raise RuntimeError(f"Missing BodyParts3D concept: {part['name']}")
            parts.append({**part, "concepts": concept_ids})
        resolved[structure_id] = {**definition, "parts": parts}
    return resolved


def vertex_key(vertex):
    return (round(vertex[0], 8), round(vertex[1], 8), round(vertex[2], 8))


def add_vertex(vertex, vertices, remapping):
    key = vertex_key(vertex)
    index = remapping.get(key)
    if index is None:
        index = len(vertices)
        remapping[key] = index
        vertices.append(tuple(vertex))
    return index

def weld_mesh(input_vertices, input_indices):
    vertices = []
    remapping = {}
    indices = []
    for index in input_indices:
        indices.append(add_vertex(input_vertices[index], vertices, remapping))
    return vertices, indices


def clip_mesh_plane(input_vertices, input_indices, axis_name, cut, keep_ge):
    axis = {"x": 0, "y": 1, "z": 2}[axis_name]
    triangles = [input_indices[offset:offset + 3] for offset in range(0, len(input_indices), 3)]
    vertices = []
    vertex_remap = {}
    intersection_cache = {}
    boundary_edge_counts = defaultdict(int)
    indices = []

    def inside(vertex):
        return vertex[axis] >= cut - EPSILON if keep_ge else vertex[axis] <= cut + EPSILON

    def on_cut(vertex):
        return abs(vertex[axis] - cut) <= EPSILON * 10

    def intersection(a, b):
        key = tuple(sorted((vertex_key(a), vertex_key(b))))
        cached = intersection_cache.get(key)
        if cached is not None:
            return cached
        value_a = a[axis] - cut
        value_b = b[axis] - cut
        ratio = value_a / (value_a - value_b) if abs(value_a - value_b) > EPSILON else 0.0
        point = tuple(a[component] + (b[component] - a[component]) * ratio for component in range(3))
        point = tuple(cut if component == axis else point[component] for component in range(3))
        intersection_cache[key] = point
        return point

    for triangle in triangles:
        polygon = [input_vertices[index] for index in triangle]
        clipped = []
        for position, current in enumerate(polygon):
            following = polygon[(position + 1) % len(polygon)]
            current_inside = inside(current)
            following_inside = inside(following)
            if current_inside:
                clipped.append(current)
            if current_inside != following_inside:
                clipped.append(intersection(current, following))
        if len(clipped) < 3:
            continue
        polygon_indices = [add_vertex(vertex, vertices, vertex_remap) for vertex in clipped]
        first = polygon_indices[0]
        for index in range(1, len(polygon_indices) - 1):
            indices.extend((first, polygon_indices[index], polygon_indices[index + 1]))
        for position, current in enumerate(clipped):
            following = clipped[(position + 1) % len(clipped)]
            if on_cut(current) and on_cut(following) and vertex_key(current) != vertex_key(following):
                boundary_edge_counts[tuple(sorted((vertex_key(current), vertex_key(following))))] += 1

    if not indices:
        return [], []

    boundary_edges = [edge for edge, count in boundary_edge_counts.items() if count == 1]
    if len(boundary_edges) < 3:
        return vertices, indices

    adjacency = defaultdict(list)
    points_by_key = {}
    for first, second in boundary_edges:
        adjacency[first].append(second)
        adjacency[second].append(first)
        points_by_key[first] = first
        points_by_key[second] = second

    loops = []
    visited_edges = set()
    for start, second in boundary_edges:
        edge_key = tuple(sorted((start, second)))
        if edge_key in visited_edges:
            continue
        loop = [start]
        previous = None
        current = start
        while True:
            neighbors = adjacency[current]
            following = next((neighbor for neighbor in neighbors if neighbor != previous and tuple(sorted((current, neighbor))) not in visited_edges), None)
            if following is None:
                break
            visited_edges.add(tuple(sorted((current, following))))
            previous, current = current, following
            if current == start:
                break
            loop.append(current)
            if len(loop) > len(boundary_edges) + 1:
                break
        if len(loop) >= 3:
            loops.append(loop)

    if not loops:
        keys = sorted(points_by_key)
        loops = [keys]

    def polygon_normal(points):
        normal = [0.0, 0.0, 0.0]
        for position, current in enumerate(points):
            following = points[(position + 1) % len(points)]
            normal[0] += (current[1] - following[1]) * (current[2] + following[2])
            normal[1] += (current[2] - following[2]) * (current[0] + following[0])
            normal[2] += (current[0] - following[0]) * (current[1] + following[1])
        return tuple(normal)

    outward_sign = -1.0 if keep_ge else 1.0
    for loop in loops:
        points = [tuple(key) for key in loop]
        if polygon_normal(points)[axis] * outward_sign < 0:
            points.reverse()
        centroid = tuple(sum(vertex[component] for vertex in points) / len(points) for component in range(3))
        center_index = add_vertex(centroid, vertices, vertex_remap)
        loop_indices = [add_vertex(vertex, vertices, vertex_remap) for vertex in points]
        for position, index in enumerate(loop_indices):
            following = loop_indices[(position + 1) % len(loop_indices)]
            indices.extend((center_index, index, following))

    return vertices, indices


def taper_quadriceps(vertices, indices, side):
    tx = 0.262 if side == "left" else -0.262
    tz = 0.032
    shaped = []
    for x, y, z in vertices:
        if y < -0.10:
            t = min(1.0, (-0.10 - y) / 0.41)
            y = -0.10 - 0.068 * (1.0 - (1.0 - t) ** 2)
            weight = 0.42 * (t ** 2)
            x = x + (tx - x) * weight
            z = z + (tz - z) * weight
        shaped.append((x, y, z))
    return shaped, compute_normals(shaped, indices)


def fiber_uvs(vertices, structure_id):
    x_values = [vertex[0] for vertex in vertices]
    y_values = [vertex[1] for vertex in vertices]
    min_x = min(x_values)
    min_y = min(y_values)
    x_range = max(max(x_values) - min_x, 0.0001)
    y_range = max(max(y_values) - min_y, 0.0001)
    if structure_id.startswith("rotator-cuff-"):
        abs_x_values = [abs(vertex[0]) for vertex in vertices]
        min_abs_x = min(abs_x_values)
        abs_x_range = max(max(abs_x_values) - min_abs_x, 0.0001)
        return [
            ((vertex[1] - min_y) / y_range, (abs(vertex[0]) - min_abs_x) / abs_x_range)
            for vertex in vertices
        ]
    return [((vertex[0] - min_x) / x_range, (vertex[1] - min_y) / y_range) for vertex in vertices]


def normalize_transform(vertex, scale, center_x, center_z, min_source_y):
    return (
        (vertex[0] - center_x) * scale,
        vertex[1] * scale + TARGET_MIN_Y - min_source_y * scale,
        (vertex[2] - center_z) * scale,
    )


def update_attribution():
    existing = ATTRIBUTION_OUT.read_text() if ATTRIBUTION_OUT.exists() else "# Anatomy data attribution\n"
    section = f"""{MUSCLE_SECTION_START}

Deltoid, pectoralis major, trapezius, serratus anterior, external oblique, erector spinae, sternocleidomastoid, biceps brachii, triceps brachii, forearm flexor/extensor groups, rotator cuff, gluteal, hip adductor, quadriceps, hamstring, gastrocnemius, soleus, and tibialis anterior meshes, together with selected long-head biceps, rotator-cuff, and distal hamstring tendon continuations, are extracted from BodyParts3D 4.0 (`isa_BP3D_4.0_obj_99.zip`), licensed under CC BY 4.0 by The Database Center for Life Science.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/

Adaptations: muscle and myotendinous geometry was transformed with the same normalization as the BodyParts3D skeleton, duplicate source vertices were welded, geometry was split into muscle and tendon portions with exact triangle-plane clipping and closed caps, clipped laterally for rotator-cuff insertions, distally tapered for quadriceps convergence into the Universiti Malaya quadriceps tendon, assigned fiber-aligned texture coordinates for procedural shading, exported as glTF binary, simplified to at most 8,000 triangles per high-resolution mesh, and meshopt-compressed. The quadriceps taper and cross-dataset tendon continuity are educational visual adaptations, not clinically validated anatomy.

{MUSCLE_SECTION_END}
"""
    if MUSCLE_SECTION_START in existing and MUSCLE_SECTION_END in existing:
        before = existing[:existing.index(MUSCLE_SECTION_START)].rstrip() + "\n\n"
        after_marker = existing.index(MUSCLE_SECTION_END) + len(MUSCLE_SECTION_END)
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

    concept_names, name_to_concepts, concept_elements, element_concept = read_metadata(args.parts, args.elements)
    skeleton_resolved = resolve_elements(structure_definitions(), name_to_concepts, concept_elements)
    muscle_resolved = resolve_muscle_elements(name_to_concepts, concept_elements)

    skeleton_element_ids = {
        element_id
        for structure in skeleton_resolved.values()
        for element_id in structure["elements"]
    }
    muscle_element_ids = set()
    for structure in muscle_resolved.values():
        for part in structure["parts"]:
            for _concept_id, element_ids in part["concepts"]:
                muscle_element_ids.update(element_ids)

    required_element_ids = skeleton_element_ids | muscle_element_ids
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
    total_triangles = 0

    for structure_id, structure in muscle_resolved.items():
        side = structure_id.rsplit("-", 1)[-1]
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
                    clipped = False
                    if "clip" in part:
                        axis_name, cut, keep_ge = part["clip"]
                        vertices, indices = clip_mesh_plane(vertices, indices, axis_name, cut, keep_ge)
                        clipped = True
                    if not vertices or not indices:
                        raise RuntimeError(f"{part['name']} ({element_id}) was empty after clipping")

                    if structure.get("taperQuadriceps"):
                        vertices, normals = taper_quadriceps(vertices, indices, side)
                    elif clipped:
                        normals = compute_normals(vertices, indices)
                    else:
                        normals = compute_normals(vertices, indices)

                    uvs = fiber_uvs(vertices, structure_id)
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
                        "uvs": uvs,
                        "indices": indices,
                    })
                    triangle_count = len(indices) // 3
                    total_triangles += triangle_count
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
                        "processing": [
                            *(["triangle-plane clip with closed centroid cap"] if clipped else []),
                            *(["distal tendon-attachment taper"] if structure.get("taperQuadriceps") else []),
                            "fiber-aligned UVs",
                        ],
                    })

        centers[structure_id] = [round((structure_min[axis] + structure_max[axis]) / 2, 4) for axis in range(3)]
        manifest_structures.append({
            "structureId": structure_id,
            "sourceRole": structure["role"],
            "elements": element_manifest,
            "elementCount": len(element_manifest),
        })

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_compressed_glb(mesh_records, GLB_OUT, ["--max-triangles", "8000"])
    GENERATED_TS_OUT.write_text(
        "// Generated by scripts/build_bodyparts3d_muscles.py. Do not edit by hand.\n"
        "export const BODYPARTS3D_MUSCLE_CENTERS: Record<string, [number, number, number]> = "
        + json.dumps(centers, indent=2)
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
        "geometryCompression": "EXT_meshopt_compression; meshes above 8,000 triangles are meshopt-simplified, positions use a lossy 14-bit exponential filter, normals use 8-bit octahedral normalized bytes, texture coordinates are meshopt-compressed floats, and triangle indices are narrowed/meshopt-compressed",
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
        "limitations": "Myotendinous clipping, distal quadriceps tapering, and cross-dataset tendon continuity are educational visual adaptations rather than clinically validated anatomy.",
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
