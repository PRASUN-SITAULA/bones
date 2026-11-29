#!/usr/bin/env python3
"""Build registered lower-limb tendon and ligament meshes from the CC0 Universiti Malaya MRI dataset.

Example:
  python3 scripts/build_um_lower_limb.py \
    --stl-zip /tmp/um-lower-limb/final-model-stl.zip \
    --bp3d-glb public/assets/anatomy/bodyparts3d-skeleton.glb

The dataset archive is not committed. Download it from the dataset page/DOI:
https://doi.org/10.22452/RD/5T6TZ7

The script uses only the Python standard library plus the repository's existing
Node meshopt compression helper. It converts the right-sided MRI segmentations
into the viewer's normalized coordinate system, mirrors them for the left side,
welds duplicate STL vertices, generates fiber-aligned texture coordinates, and
writes a compressed glTF binary, provenance manifest, and generated centers.
"""

import argparse
import json
import math
import struct
import subprocess
import tempfile
import zipfile
from datetime import datetime, timezone
from pathlib import Path

from build_bodyparts3d import bounds_for, compute_normals, write_compressed_glb
from build_hra_ligaments import endpoint_centroid, length, load_glb, mesh_by_prefix, sub

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "assets" / "anatomy"
GLB_OUT = OUT_DIR / "um-lower-limb-soft-tissues.glb"
MANIFEST_OUT = OUT_DIR / "um-lower-limb-manifest.json"
GENERATED_TS_OUT = ROOT / "src" / "features" / "anatomy" / "data" / "um-lower-limb-generated.ts"
ATTRIBUTION_OUT = OUT_DIR / "ATTRIBUTION.md"
DECOMPRESS_SCRIPT = ROOT / "scripts" / "decompress_glb_meshopt.mjs"

STL_DIRECTORY = "Final Model STL files/"
STRUCTURE_SOURCES = {
    "achilles": {
        "file": "Segmentation_Tendon_Archilles .stl",
        "conceptName": "Achilles tendon",
        "sourceRole": "tendon",
    },
    "quadriceps-tendon": {
        "file": "Segmentation_Tendon_Quadriceps .stl",
        "conceptName": "quadriceps tendon",
        "sourceRole": "tendon",
    },
    "patellar-ligament": {
        "file": "Segmentation_Ligament_Patella .stl",
        "conceptName": "patellar ligament",
        "sourceRole": "ligament",
    },
    "acl": {
        "file": "Segmentation_Ligament_ACL.stl",
        "conceptName": "anterior cruciate ligament",
        "sourceRole": "ligament",
    },
    "pcl": {
        "file": "Segmentation_Ligament_PCL.stl",
        "conceptName": "posterior cruciate ligament",
        "sourceRole": "ligament",
    },
    "mcl": {
        "file": "Segmentation_Ligament_MCL.stl",
        "conceptName": "medial collateral ligament",
        "sourceRole": "ligament",
    },
    "lcl": {
        "file": "Segmentation_Ligament_LCL.stl",
        "conceptName": "lateral collateral ligament",
        "sourceRole": "ligament",
    },
}

REGISTRATION_BONES = {
    "femur": "Segmentation_Bone_Femur.stl",
    "tibia": "Segmentation_Bone_Tibia.stl",
    "calcaneus": "Segmentation_Bone_Calcaneus.stl",
}

UM_SECTION_START = "## Universiti Malaya lower-extremity MRI soft tissues"
UM_SECTION_END = "<!-- /um-lower-limb-attribution -->"


def read_binary_stl(data: bytes, name: str):
    if len(data) < 84:
        raise RuntimeError(f"{name} is too short to be a binary STL")
    triangle_count = struct.unpack_from("<I", data, 80)[0]
    expected = 84 + triangle_count * 50
    if len(data) < expected:
        raise RuntimeError(f"{name} is truncated: expected at least {expected} bytes, found {len(data)}")
    vertices = []
    indices = []
    offset = 84
    for _triangle in range(triangle_count):
        base = len(vertices)
        for vertex_index in range(3):
            vertices.append(struct.unpack_from("<fff", data, offset + 12 + vertex_index * 12))
        indices.extend((base, base + 1, base + 2))
        offset += 50
    return vertices, indices


def endpoint_centroid_z(vertices, high: bool, fraction=0.06):
    z_values = [vertex[2] for vertex in vertices]
    minimum = min(z_values)
    maximum = max(z_values)
    cutoff = maximum - (maximum - minimum) * fraction if high else minimum + (maximum - minimum) * fraction
    points = [vertex for vertex in vertices if vertex[2] >= cutoff] if high else [vertex for vertex in vertices if vertex[2] <= cutoff]
    return tuple(sum(point[axis] for point in points) / len(points) for axis in range(3))


def welds_and_reindex(vertices, indices):
    remapping = {}
    welded_vertices = []
    welded_indices = []
    for index in indices:
        vertex = vertices[index]
        key = vertex
        welded = remapping.get(key)
        if welded is None:
            welded = len(welded_vertices)
            remapping[key] = welded
            welded_vertices.append(vertex)
        welded_indices.append(welded)
    return welded_vertices, welded_indices



def taubin_smooth(vertices, indices, iterations=3, lambda_factor=0.42, mu_factor=-0.44):
    """Smooth segmentation voxel noise while limiting gross shrinkage with a Taubin lambda/mu pair."""
    adjacency = [set() for _ in vertices]
    for offset in range(0, len(indices), 3):
        a, b, c = indices[offset:offset + 3]
        adjacency[a].update((b, c))
        adjacency[b].update((a, c))
        adjacency[c].update((a, b))

    smoothed = [tuple(vertex) for vertex in vertices]
    for _ in range(iterations):
        for factor in (lambda_factor, mu_factor):
            next_vertices = []
            for index, vertex in enumerate(smoothed):
                neighbors = adjacency[index]
                if not neighbors:
                    next_vertices.append(vertex)
                    continue
                center = tuple(sum(smoothed[neighbor][axis] for neighbor in neighbors) / len(neighbors) for axis in range(3))
                next_vertices.append(tuple(vertex[axis] + factor * (center[axis] - vertex[axis]) for axis in range(3)))
            smoothed = next_vertices
    return smoothed


def fiber_uvs(vertices):
    x_values = [vertex[0] for vertex in vertices]
    y_values = [vertex[1] for vertex in vertices]
    min_x = min(x_values)
    min_y = min(y_values)
    x_range = max(max(x_values) - min_x, 0.0001)
    y_range = max(max(y_values) - min_y, 0.0001)
    return [((vertex[0] - min_x) / x_range, (vertex[1] - min_y) / y_range) for vertex in vertices]


def reverse_winding(indices):
    reversed_indices = []
    for offset in range(0, len(indices), 3):
        a, b, c = indices[offset:offset + 3]
        reversed_indices.extend((a, c, b))
    return reversed_indices


def center_of_bounds(bounds):
    return tuple((bounds[0][axis] + bounds[1][axis]) / 2 for axis in range(3))


def load_registration_skeleton(bp3d_glb: Path):
    """Load the skeleton, transparently decompressing the repository's meshopt fallback format."""
    gltf, binary = load_glb(bp3d_glb)
    compressed = any(
        "EXT_meshopt_compression" in (view.get("extensions") or {})
        for view in gltf.get("bufferViews", [])
    )
    if not compressed:
        return gltf, binary

    with tempfile.TemporaryDirectory(prefix="bones-bp3d-decompressed-") as directory:
        decompressed = Path(directory) / "bodyparts3d-skeleton.decompressed.glb"
        subprocess.run(
            ["node", str(DECOMPRESS_SCRIPT), str(bp3d_glb), str(decompressed)],
            cwd=ROOT,
            check=True,
            stdout=subprocess.DEVNULL,
        )
        return load_glb(decompressed)


def axis_permutation_registration(source_bones, target_gltf, target_binary):
    source_femur = source_bones["femur"][0]
    source_tibia = source_bones["tibia"][0]
    target_femur, _target_indices = mesh_by_prefix(target_gltf, target_binary, "femur-right")
    target_tibia, _target_indices = mesh_by_prefix(target_gltf, target_binary, "tibia-right")

    source_hip = endpoint_centroid_z(source_femur, high=True)
    source_ankle = endpoint_centroid_z(source_tibia, high=False)
    target_hip = endpoint_centroid(target_femur, high=True)
    target_ankle = endpoint_centroid(target_tibia, high=False)
    source_axis = sub(source_ankle, source_hip)
    target_axis = sub(target_ankle, target_hip)
    scale = length(target_axis) / length(source_axis)

    source_joint = tuple(
        (endpoint_centroid_z(source_femur, high=False)[axis] + endpoint_centroid_z(source_tibia, high=True)[axis]) / 2
        for axis in range(3)
    )
    target_joint = tuple(
        (endpoint_centroid(target_femur, high=False)[axis] + endpoint_centroid(target_tibia, high=True)[axis]) / 2
        for axis in range(3)
    )

    def transform(point):
        x, y, z = point
        return (
            (x - source_joint[0]) * scale + target_joint[0],
            (z - source_joint[2]) * scale + target_joint[1],
            -(y - source_joint[1]) * scale + target_joint[2],
        )

    return {
        "transform": transform,
        "scale": scale,
        "sourceJoint": source_joint,
        "targetJoint": target_joint,
        "sourceHip": source_hip,
        "sourceAnkle": source_ankle,
        "targetHip": target_hip,
        "targetAnkle": target_ankle,
    }


def achilles_alignment_offset(registration, source_bones, target_gltf, target_binary):
    transformed_calcaneus = [registration["transform"](vertex) for vertex in source_bones["calcaneus"][0]]
    target_calcaneus, _target_indices = mesh_by_prefix(target_gltf, target_binary, "calcaneus-right")
    source_bounds = bounds_for(transformed_calcaneus)
    target_bounds = bounds_for(target_calcaneus)
    source_center = center_of_bounds(source_bounds)
    target_center = center_of_bounds(target_bounds)
    return (
        target_center[0] - source_center[0],
        target_bounds[0][1] - source_bounds[0][1],
        target_bounds[0][2] - source_bounds[0][2],
    )


def mirror_right_to_left(vertices, indices):
    mirrored = [(-vertex[0], vertex[1], vertex[2]) for vertex in vertices]
    return mirrored, reverse_winding(indices)


def generated_ts(centers):
    return (
        "// Generated by scripts/build_um_lower_limb.py. Do not edit by hand.\n"
        "export const UM_LOWER_LIMB_CENTERS: Record<string, [number, number, number]> = "
        + json.dumps(centers, indent=2)
        + ";\n"
    )


def update_attribution():
    existing = ATTRIBUTION_OUT.read_text() if ATTRIBUTION_OUT.exists() else "# Anatomy data attribution\n"
    section = f"""{UM_SECTION_START}

Achilles tendon, quadriceps tendon, patellar ligament, anterior cruciate ligament, posterior cruciate ligament, medial collateral ligament, and lateral collateral ligament meshes are derived from the Universiti Malaya lower-extremity MRI segmentation dataset, licensed under CC0 1.0 Universal.

- Dataset: https://doi.org/10.22452/RD/5T6TZ7
- License: https://creativecommons.org/publicdomain/zero/1.0/
- Source files: right-lower-limb binary STL segmentations from the dataset's `Final Model STL files` archive

Although CC0 does not legally require attribution, this provenance is retained so the origin and processing of the anatomy remain auditable.

Adaptations: selected STL structures were extracted, duplicate STL vertices were welded, segmentation stair-stepping was reduced with Taubin smoothing, units and axes were converted into the viewer's normalized coordinate system, geometry was geometrically registered against the BodyParts3D femur/tibia and locally adjusted at the calcaneus for the Achilles tendon, texture coordinates for procedural fiber shading were generated, right-sided anatomy was mirrored to create left-sided geometry, meshes were exported as glTF binary, and meshopt compression was applied. These adaptations are educational visual approximations and are not specimen-specific or clinically validated registrations.

{UM_SECTION_END}
"""
    if UM_SECTION_START in existing and UM_SECTION_END in existing:
        before = existing[:existing.index(UM_SECTION_START)].rstrip() + "\n\n"
        after_marker = existing.index(UM_SECTION_END) + len(UM_SECTION_END)
        after = existing[after_marker:].lstrip("\n")
        updated = before + section + (("\n" + after) if after else "")
    else:
        updated = existing.rstrip() + "\n\n" + section
    ATTRIBUTION_OUT.write_text(updated)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--stl-zip", required=True, type=Path, help="Path to the dataset zip containing Final Model STL files/*.stl")
    parser.add_argument("--bp3d-glb", required=True, type=Path, help="Path to the generated BodyParts3D skeleton GLB")
    args = parser.parse_args()

    target_gltf, target_binary = load_registration_skeleton(args.bp3d_glb)

    with zipfile.ZipFile(args.stl_zip) as archive:
        def read_stl(filename):
            member = STL_DIRECTORY + filename
            try:
                return read_binary_stl(archive.read(member), member)
            except KeyError as error:
                raise RuntimeError(f"{member} is missing from {args.stl_zip}") from error

        source_bones = {name: read_stl(filename) for name, filename in REGISTRATION_BONES.items()}
        source_structures = {
            base_id: {**definition, "mesh": read_stl(definition["file"])}
            for base_id, definition in STRUCTURE_SOURCES.items()
        }

    registration = axis_permutation_registration(source_bones, target_gltf, target_binary)
    achilles_offset = achilles_alignment_offset(registration, source_bones, target_gltf, target_binary)

    mesh_records = []
    manifest_structures = []
    centers = {}
    total_triangles = 0

    for base_id, definition in source_structures.items():
        source_vertices, source_indices = definition["mesh"]
        transformed = [registration["transform"](vertex) for vertex in source_vertices]
        if base_id == "achilles":
            transformed = [
                (
                    vertex[0] + achilles_offset[0],
                    vertex[1] + achilles_offset[1],
                    vertex[2] + achilles_offset[2],
                )
                for vertex in transformed
            ]

        right_vertices, right_indices = welds_and_reindex(transformed, source_indices)
        right_vertices = taubin_smooth(right_vertices, right_indices)
        sided_meshes = [("right", right_vertices, right_indices)]
        sided_meshes.append(("left", *mirror_right_to_left(right_vertices, right_indices)))

        for side, vertices, indices in sided_meshes:
            structure_id = f"{base_id}-{side}"
            normals = compute_normals(vertices, indices)
            uvs = fiber_uvs(vertices)
            node_name = f"{structure_id}:UM_{definition['file'].replace('Segmentation_', '').replace(' ', '_').replace('.stl', '')}"
            mesh_records.append({
                "structureId": structure_id,
                "elementId": definition["file"],
                "conceptId": "Universiti Malaya lower-extremity MRI dataset",
                "conceptName": definition["conceptName"],
                "nodeName": node_name,
                "vertices": vertices,
                "normals": normals,
                "uvs": uvs,
                "indices": indices,
            })
            triangle_count = len(indices) // 3
            total_triangles += triangle_count
            bounds = bounds_for(vertices)
            centers[structure_id] = [round((bounds[0][axis] + bounds[1][axis]) / 2, 4) for axis in range(3)]
            manifest_structures.append({
                "structureId": structure_id,
                "elements": [{
                    "elementId": definition["file"],
                    "conceptId": "Universiti Malaya lower-extremity MRI dataset",
                    "conceptName": definition["conceptName"],
                    "nodeName": node_name,
                    "vertexCount": len(vertices),
                    "triangleCount": triangle_count,
                    "bounds": bounds,
                    "sourceRole": definition["sourceRole"],
                    "mirroredFromRight": side == "left",
                }],
                "elementCount": 1,
            })

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_compressed_glb(mesh_records, GLB_OUT)
    GENERATED_TS_OUT.write_text(generated_ts(centers))
    update_attribution()

    manifest = {
        "asset": GLB_OUT.name,
        "sourceVersion": "Universiti Malaya lower-extremity MRI segmentation dataset, DOI 10.22452/RD/5T6TZ7",
        "license": "CC0 1.0 Universal",
        "attribution": "Universiti Malaya lower-extremity MRI segmentation dataset, dedicated to the public domain under CC0 1.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "coordinateTransform": "right lower-limb millimeter/Z-up source geometry converted by axis permutation (source x/y/z to target x/z/-y), uniformly scaled from femur-tibia hip-to-ankle length, translated at the knee, mirrored for the left side, with a calcaneus-derived local correction for the Achilles tendon",
        "geometryCompression": "EXT_meshopt_compression; positions use a lossy 14-bit exponential filter, normals use 8-bit octahedral normalized bytes, texture coordinates are meshopt-compressed floats, and triangle indices are narrowed/meshopt-compressed",
        "registration": {
            "scale": registration["scale"],
            "sourceJoint": registration["sourceJoint"],
            "targetJoint": registration["targetJoint"],
            "sourceHip": registration["sourceHip"],
            "sourceAnkle": registration["sourceAnkle"],
            "targetHip": registration["targetHip"],
            "targetAnkle": registration["targetAnkle"],
            "achillesOffset": achilles_offset,
        },
        "structures": manifest_structures,
        "structureCount": len(manifest_structures),
        "meshCount": len(mesh_records),
        "triangleCount": total_triangles,
        "limitations": "Right-sided scan-derived anatomy mirrored for the left and registered across datasets. The result is an educational approximation, not a specimen-specific or clinically validated registration.",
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
