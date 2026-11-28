#!/usr/bin/env python3
"""Build aligned knee ligament/cartilage meshes from the HRA Visible Human Male GLB.

Example:
  python3 scripts/build_hra_ligaments.py \
    --hra-glb /tmp/hra/3d-vh-m-united.glb \
    --bp3d-glb public/assets/anatomy/bodyparts3d-skeleton.glb

The script uses only the Python standard library. It extracts the major knee
ligaments and menisci from the CC BY 4.0 Human Reference Atlas united male
model, registers each side onto the BodyParts3D skeleton with a uniform-scale
long-axis alignment, and writes a small meshopt-compressed glTF binary plus provenance metadata.
"""

import argparse
import json
import math
import struct
from datetime import datetime, timezone
from pathlib import Path

from build_bodyparts3d import bounds_for, compute_normals, write_compressed_glb

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "assets" / "anatomy"
GLB_OUT = OUT_DIR / "hra-knee-ligaments.glb"
MANIFEST_OUT = OUT_DIR / "hra-ligaments-manifest.json"
GENERATED_TS_OUT = ROOT / "src" / "features" / "anatomy" / "data" / "hra-ligaments-generated.ts"

STRUCTURE_SOURCES = {
    "acl-left": "VH_M_anterior_cruciate_ligament_of_knee_joint_L",
    "acl-right": "VH_M_anterior_cruciate_ligament_of_knee_joint_R",
    "pcl-left": "VH_M_posterior_cruciate_ligament_of_knee_joint_L",
    "pcl-right": "VH_M_posterior_cruciate_ligament_of_knee_joint_R",
    "mcl-left": "VH_M_left_tibial_collateral_ligament",
    "mcl-right": "VH_M_right_tibial_collaterial_ligament",
    "lcl-left": "VH_M_fibular_collateral_ligament_L",
    "lcl-right": "VH_M_fibular_collateral_ligament_R",
    "patellar-ligament-left": "VH_M_patellar_ligament_L",
    "patellar-ligament-right": "VH_M_patellar_ligament_R",
    "meniscus-left": "VH_M_meniscus_L",
    "meniscus-right": "VH_M_meniscus_R",
}


def load_glb(path: Path):
    data = path.read_bytes()
    if data[:4] != b"glTF":
        raise RuntimeError(f"{path} is not a binary glTF file")
    json_length, json_type = struct.unpack_from("<II", data, 12)
    if json_type != 0x4E4F534A:
        raise RuntimeError(f"{path} does not start with a JSON glTF chunk")
    gltf = json.loads(data[20:20 + json_length])
    binary_offset = 20 + json_length
    binary_length, binary_type = struct.unpack_from("<II", data, binary_offset)
    if binary_type != 0x004E4942:
        raise RuntimeError(f"{path} does not contain a binary glTF chunk")
    return gltf, data[binary_offset + 8:binary_offset + 8 + binary_length]


def accessor_data(gltf, binary, accessor_index):
    accessor = gltf["accessors"][accessor_index]
    buffer_view = gltf["bufferViews"][accessor["bufferView"]]
    base = buffer_view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
    component_count = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[accessor["type"]]
    component_type = accessor["componentType"]
    fmt = {5120: "b", 5121: "B", 5122: "h", 5123: "H", 5125: "I", 5126: "f"}[component_type]
    stride = buffer_view.get("byteStride")
    size = struct.calcsize("<" + fmt * component_count)
    values = []
    for index in range(accessor["count"]):
        position = base + index * (stride or size)
        unpacked = struct.unpack_from("<" + fmt * component_count, binary, position)
        values.append(unpacked[0] if component_count == 1 else tuple(unpacked))
    return values


def mesh_by_node_name(gltf, binary, node_name):
    node = next((candidate for candidate in gltf["nodes"] if candidate.get("name") == node_name), None)
    if node is None or "mesh" not in node:
        raise RuntimeError(f"Mesh node {node_name} was not found")
    mesh = gltf["meshes"][node["mesh"]]
    if len(mesh["primitives"]) != 1:
        raise RuntimeError(f"{node_name} has {len(mesh['primitives'])} primitives; expected one")
    primitive = mesh["primitives"][0]
    positions = accessor_data(gltf, binary, primitive["attributes"]["POSITION"])
    indices = accessor_data(gltf, binary, primitive["indices"])
    return positions, indices


def mesh_by_prefix(gltf, binary, prefix):
    node = next((candidate for candidate in gltf["nodes"] if candidate.get("name", "").startswith(prefix + ":")), None)
    if node is None:
        raise RuntimeError(f"Mesh node prefix {prefix} was not found")
    return mesh_by_node_name(gltf, binary, node["name"])


def sub(a, b):
    return tuple(a[index] - b[index] for index in range(3))


def add(a, b):
    return tuple(a[index] + b[index] for index in range(3))


def mul(a, scalar):
    return tuple(value * scalar for value in a)


def dot(a, b):
    return sum(a[index] * b[index] for index in range(3))


def cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def length(vector):
    return math.sqrt(dot(vector, vector))


def unit(vector):
    size = length(vector)
    if size == 0:
        raise RuntimeError("Cannot normalize a zero-length vector")
    return tuple(value / size for value in vector)


def centroid(points):
    return tuple(sum(point[axis] for point in points) / len(points) for axis in range(3))


def endpoint_centroid(vertices, high: bool, fraction=0.06):
    y_values = [vertex[1] for vertex in vertices]
    minimum = min(y_values)
    maximum = max(y_values)
    cutoff = maximum - (maximum - minimum) * fraction if high else minimum + (maximum - minimum) * fraction
    points = [vertex for vertex in vertices if vertex[1] >= cutoff] if high else [vertex for vertex in vertices if vertex[1] <= cutoff]
    return centroid(points)


def rotation_aligning(source_unit, target_unit):
    rotation_axis = cross(source_unit, target_unit)
    cosine = max(-1.0, min(1.0, dot(source_unit, target_unit)))
    sine = length(rotation_axis)
    if sine < 1e-9:
        return [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
    x, y, z = (value / sine for value in rotation_axis)
    angle = math.acos(cosine)
    angle_sine = math.sin(angle)
    complement = 1.0 - cosine
    return [
        [x * x * complement + cosine, x * y * complement - z * angle_sine, x * z * complement + y * angle_sine],
        [y * x * complement + z * angle_sine, y * y * complement + cosine, y * z * complement - x * angle_sine],
        [z * x * complement - y * angle_sine, z * y * complement + x * angle_sine, z * z * complement + cosine],
    ]


def apply_rotation(matrix, point):
    return tuple(sum(matrix[row][axis] * point[axis] for axis in range(3)) for row in range(3))


def registration_for_side(side, hra_gltf, hra_binary, bp_gltf, bp_binary):
    bp_side = "left" if side == "L" else "right"
    hra_femur, _ = mesh_by_node_name(hra_gltf, hra_binary, f"VH_M_femur_{side}")
    hra_tibia, _ = mesh_by_node_name(hra_gltf, hra_binary, f"VH_M_tibia_{side}")
    bp_femur, _ = mesh_by_prefix(bp_gltf, bp_binary, f"femur-{bp_side}")
    bp_tibia, _ = mesh_by_prefix(bp_gltf, bp_binary, f"tibia-{bp_side}")

    source_hip = endpoint_centroid(hra_femur, high=True)
    source_ankle = endpoint_centroid(hra_tibia, high=False)
    target_hip = endpoint_centroid(bp_femur, high=True)
    target_ankle = endpoint_centroid(bp_tibia, high=False)
    source_axis = sub(source_ankle, source_hip)
    target_axis = sub(target_ankle, target_hip)
    scale = length(target_axis) / length(source_axis)
    rotation = rotation_aligning(unit(source_axis), unit(target_axis))

    source_joint = tuple(
        (endpoint_centroid(hra_femur, high=False)[axis] + endpoint_centroid(hra_tibia, high=True)[axis]) / 2
        for axis in range(3)
    )
    target_joint = tuple(
        (endpoint_centroid(bp_femur, high=False)[axis] + endpoint_centroid(bp_tibia, high=True)[axis]) / 2
        for axis in range(3)
    )

    def transform(point):
        return add(target_joint, mul(apply_rotation(rotation, sub(point, source_joint)), scale))

    return {
        "transform": transform,
        "scale": scale,
        "rotation": rotation,
        "sourceJoint": source_joint,
        "targetJoint": target_joint,
    }


def write_generated_ts(centers):
    GENERATED_TS_OUT.write_text(
        "// Generated by scripts/build_hra_ligaments.py. Do not edit by hand.\n"
        "export const HRA_LIGAMENT_CENTERS: Record<string, [number, number, number]> = "
        + json.dumps(centers, indent=2)
        + ";\n"
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--hra-glb", required=True, type=Path, help="Path to 3d-vh-m-united.glb")
    parser.add_argument("--bp3d-glb", required=True, type=Path, help="Path to the generated BodyParts3D skeleton GLB")
    args = parser.parse_args()

    hra_gltf, hra_binary = load_glb(args.hra_glb)
    bp_gltf, bp_binary = load_glb(args.bp3d_glb)
    registrations = {
        side: registration_for_side(side, hra_gltf, hra_binary, bp_gltf, bp_binary)
        for side in ("L", "R")
    }

    mesh_records = []
    manifest_structures = []
    total_triangles = 0
    centers = {}

    for structure_id, source_node in STRUCTURE_SOURCES.items():
        side = "L" if structure_id.endswith("-left") else "R"
        registration = registrations[side]
        source_vertices, indices = mesh_by_node_name(hra_gltf, hra_binary, source_node)
        vertices = [registration["transform"](vertex) for vertex in source_vertices]
        normals = compute_normals(vertices, indices)
        node_name = f"{structure_id}:{source_node}"
        mesh_records.append({
            "structureId": structure_id,
            "elementId": source_node,
            "conceptId": "HRA Visible Human Male",
            "conceptName": source_node.replace("VH_M_", "").replace("_", " "),
            "nodeName": node_name,
            "vertices": vertices,
            "normals": normals,
            "indices": indices,
        })
        triangle_count = len(indices) // 3
        total_triangles += triangle_count
        bounds = bounds_for(vertices)
        centers[structure_id] = [round((bounds[0][axis] + bounds[1][axis]) / 2, 4) for axis in range(3)]
        manifest_structures.append({
            "structureId": structure_id,
            "elements": [{
                "elementId": source_node,
                "conceptId": "HRA Visible Human Male",
                "conceptName": source_node.replace("VH_M_", "").replace("_", " "),
                "nodeName": node_name,
                "vertexCount": len(vertices),
                "triangleCount": triangle_count,
                "bounds": bounds,
            }],
            "elementCount": 1,
        })

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_compressed_glb(mesh_records, GLB_OUT)
    write_generated_ts(centers)
    manifest = {
        "asset": "hra-knee-ligaments.glb",
        "sourceVersion": "HuBMAP Human Reference Atlas united male v1.10 / Visible Human Male",
        "license": "CC BY 4.0",
        "attribution": "HuBMAP Human Reference Atlas, Visible Human Male reference geometry, licensed under CC BY 4.0",
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "coordinateTransform": "per-side uniform-scale long-axis registration from Visible Human Male anatomy onto the generated BodyParts3D skeleton",
        "geometryCompression": "EXT_meshopt_compression; positions use a lossy 14-bit exponential filter, normals use 8-bit octahedral normalized bytes, and triangle indices are narrowed/meshopt-compressed",
        "registrations": {
            side: {
                "scale": registration["scale"],
                "sourceJoint": registration["sourceJoint"],
                "targetJoint": registration["targetJoint"],
                "rotation": registration["rotation"],
            }
            for side, registration in registrations.items()
        },
        "structures": manifest_structures,
        "structureCount": len(manifest_structures),
        "meshCount": len(mesh_records),
        "triangleCount": total_triangles,
        "limitations": "Registered reference anatomy. The transform is geometrically consistent with the surrounding bones but is not a specimen-specific or clinically validated registration.",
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
