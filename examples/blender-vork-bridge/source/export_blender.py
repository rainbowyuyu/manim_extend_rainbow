"""Export the editable Blender studies into assets and exact-frame Vork tracks.

Run in a fresh, background Blender process with the source .blend already open.
No changes are saved to the input project.
"""
import argparse
import json
from pathlib import Path
import struct
import sys

import bpy
import numpy as np


def save(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def export_glb(path, objects, *, morph=False):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    result = bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_yup=True,
        export_animations=False, export_current_frame=True, export_apply=not morph,
        export_morph=morph, export_morph_normal=morph, export_try_sparse_sk=False,
        export_cameras=False, export_lights=False,
    )
    if result != {"FINISHED"}:
        raise RuntimeError(f"glTF export returned {result}")
    with path.open("rb") as file:
        magic, version, size, length, chunk = struct.unpack("<4s4I", file.read(20))
        assert (magic, version, size, chunk) == (b"glTF", 2, path.stat().st_size, 0x4E4F534A)
        return json.loads(file.read(length))


def time(frame, fps):
    return f"{frame - 1}/{fps}"


def coords(collection):
    array = np.empty(len(collection) * 3, dtype=np.float32)
    collection.foreach_get("co", array)
    return array.reshape(-1, 3)


def optic(folder, args):
    scene = bpy.context.scene
    root = bpy.data.objects["CONTROL / axial separation"]
    groups = sorted(root.children, key=lambda obj: obj.name)
    assert len(groups) == 8
    source_names = [obj.name for obj in groups]
    root.name = "assembly_root"
    for index, group in enumerate(groups, 1):
        group.name = f"axial_{index:02d}"
    objects = [root, *root.children_recursive]
    iris = [o for o in objects if o.name.startswith("Iris leaf")]
    assert len(iris) == 9
    for obj in objects:
        obj.name = obj.name.replace("/", "-")
    scene.frame_set(1)
    gltf = export_glb(folder / "model.glb", objects)
    nodes = {n["name"]: n for n in gltf["nodes"]}
    graph = bpy.context.evaluated_depsgraph_get()
    tracks = [{"path": ["nodes", "model", "nodes", obj.name, "translation"], "keys": []}
              for obj in groups]
    spans = []
    for frame in range(1, scene.frame_end + 1):
        scene.frame_set(frame)
        positions = []
        for obj, track in zip(groups, tracks):
            x, y, z = obj.evaluated_get(graph).location
            position = [round(x, 7), round(z, 7), round(-y, 7)]
            if frame == 1:
                assert np.allclose(nodes[obj.name]["translation"], position, atol=1e-6)
            track["keys"].append([time(frame, scene.render.fps), position])
            positions.append(z)
        assert min(np.diff(positions)) > 0
        spans.append(positions[-1] - positions[0])
    save(folder / "motion.json", tracks)
    return gltf, dict(groups=source_names, iris_leaves=len(iris), fps=scene.render.fps,
                      frames=scene.frame_end, axial_span=[round(min(spans), 5), round(max(spans), 5)])


def timber_texture(mat, color, roughness):
    height, width = 256, 512
    v, u = np.mgrid[:height, :width] / np.array([height, width])[:, None, None]
    turn = 2 * np.pi
    bend = .014 * np.sin(turn * u) + .006 * np.sin(turn * (2 * u + v))
    fiber = v + bend + .003 * np.sin(turn * (3 * v - u))
    grain = (.047 * np.sin(turn * (7 * fiber + .18 * np.sin(turn * 2 * v)))
             + .036 * np.sin(turn * 19 * fiber) + .019 * np.sin(turn * (32 * fiber + u))
             - .056 * np.maximum(0, np.cos(turn * (12 * fiber + .17 * np.sin(turn * v)))) ** 6)
    pixels = np.ones((height, width, 4), dtype=np.float32)
    pixels[:, :, :3] = np.array(color) * (1 + grain[:, :, None])
    image = bpy.data.images.new(mat.name + ' / grain', width, height, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    tree = mat.node_tree
    tree.nodes.clear()
    texture = tree.nodes.new('ShaderNodeTexImage')
    texture.image = image
    shader = tree.nodes.new('ShaderNodeBsdfPrincipled')
    shader.inputs['Roughness'].default_value = roughness
    tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
    tree.links.new(shader.outputs['BSDF'], tree.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])


def gallery_uv(mesh, span, crown, ribs):
    # Locate each corner along the bent timber's centreline. Face width supplies
    # the other coordinate, so the grain follows the arch through its apex.
    a = np.linspace(0, np.pi, 61)
    arc = np.column_stack((2.34 * np.cos(a) + .35 * np.sin(a) ** 2, 3.45 * np.sin(a) - .035))
    segments = np.diff(arc, axis=0)
    lengths = np.linalg.norm(segments, axis=1)
    distances = np.r_[0, np.cumsum(lengths)]
    xyz = coords(mesh.vertices)
    station = np.clip(np.rint(xyz[:, 1] * (ribs - 1) / span), 0, ribs - 1)
    flat = np.c_[xyz[:, 0], xyz[:, 2] / (1 + crown * np.sin(np.pi * station / (ribs - 1)))]
    offsets = flat[:, None, :] - arc[None, :-1, :]
    along = np.clip((offsets * segments).sum(axis=2) / lengths ** 2, 0, 1)
    perpendicular = offsets - along[:, :, None] * segments
    nearest = np.argmin((perpendicular ** 2).sum(axis=2), axis=1)
    rows = np.arange(len(xyz))
    arc_u = distances[nearest] + along[rows, nearest] * lengths[nearest]
    outward = np.column_stack((segments[:, 1], -segments[:, 0])) / lengths[:, None]
    radial = (perpendicular[rows, nearest] * outward[nearest]).sum(axis=1)
    uv = mesh.uv_layers.new(name='Timber grain')
    uv.active_render = True
    mesh.uv_layers.active = uv
    for face in mesh.polygons:
        name = mesh.materials[face.material_index].name
        for loop_id in face.loop_indices:
            vertex = mesh.loops[loop_id].vertex_index
            x, y, z = xyz[vertex]
            if name == 'Steam bent larch':
                rib = station[vertex]
                width = radial[vertex] if abs(face.normal.y) > .6 else y - rib * span / (ribs - 1)
                pair = (arc_u[vertex] * .39 + rib * .283, width * 1.75 + rib * .371)
            elif name == 'Salt washed deck' and face.center.z > .3:
                pair = (y * .31, (x if abs(face.normal.z) > .6 else z) * 1.3)
            else:
                pair = (x * .35, (y if abs(face.normal.z) > .6 else z) * 1.45)
            uv.data[loop_id].uv = pair


def gallery(folder, args):
    obj = bpy.data.objects["CONTROL / tidal gallery"]
    modifier = obj.modifiers[0]
    sockets = {s.name: s.identifier for s in modifier.node_group.interface.items_tree if s.in_out == "INPUT"}
    tree = bpy.data.node_groups.new("Export realized instances", "GeometryNodeTree")
    for io in ("INPUT", "OUTPUT"):
        tree.interface.new_socket(name="Geometry", in_out=io, socket_type="NodeSocketGeometry")
    source = tree.nodes.new("NodeGroupInput")
    realize = tree.nodes.new("GeometryNodeRealizeInstances")
    output = tree.nodes.new("NodeGroupOutput")
    tree.links.new(source.outputs[0], realize.inputs["Geometry"])
    tree.links.new(realize.outputs["Geometry"], output.inputs[0])
    obj.modifiers.new("Realize for glTF", "NODES").node_group = tree
    counts = {}
    for ribs in (35, args.ribs):
        modifier[sockets["Ribs"]] = ribs
        obj.update_tag()
        bpy.context.view_layer.update()
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = evaluated.to_mesh()
        counts[ribs] = len(mesh.polygons)
        evaluated.to_mesh_clear()
    assert counts[35] - counts[args.ribs] == (35 - args.ribs) * len(obj.data.polygons)
    span = modifier[sockets['Span (m)']]
    crown = modifier[sockets['Crown rise']]
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = bpy.data.meshes.new_from_object(evaluated)
    gallery_uv(mesh, span, crown, args.ribs)
    timber_texture(bpy.data.materials['Steam bent larch'], (.75, .54, .36), .44)
    timber_texture(bpy.data.materials['Salt washed deck'], (.57, .48, .37), .55)
    realized = bpy.data.objects.new('realized_gallery', mesh)
    bpy.context.collection.objects.link(realized)
    realized.matrix_world = obj.matrix_world.copy()
    gltf = export_glb(folder / 'model.glb', [realized])
    assert len(gltf['images']) == 2 and all('bufferView' in image for image in gltf['images'])
    for primitive in gltf['meshes'][0]['primitives']:
        mat = gltf['materials'][primitive['material']]
        if mat['name'] in {'Steam bent larch', 'Salt washed deck'}:
            assert 'baseColorTexture' in mat['pbrMetallicRoughness'] and 'TEXCOORD_0' in primitive['attributes']
    return gltf, dict(ribs=args.ribs, faces_by_rib_count=counts, span_m=span, crown_rise=crown,
                      embedded_grain=[image['name'] for image in gltf['images']])


def cloth(folder, args):
    scene = bpy.context.scene
    scene.frame_set(1)
    scarf = bpy.data.objects["SILK / baked from cloth solve"]
    balls = [bpy.data.objects["Collider / " + name] for name in ("jade", "copper")]
    keys = scarf.data.shape_keys
    blocks = keys.key_blocks
    assert not keys.use_relative and len(blocks) == scene.frame_end
    # glTF carries relative targets. Each solved pose is absolute in the .blend.
    # Rebase all targets to the first pose; adjacent weights interpolate linearly.
    keys.animation_data_clear()
    keys.use_relative = True
    tracks = []
    contacts = {}
    centers = [(o.name.split()[-1], np.array(o.location), radius) for o, radius in zip(balls, (1.0, .67))]
    closest = {name: 10.0 for name, _, _ in centers}
    floor_gap = 10.0
    for frame, key in enumerate(blocks, 1):
        positions = coords(key.data)
        floor_gap = min(floor_gap, float(positions[:, 2].min()))
        for name, center, radius in centers:
            gap = float(np.linalg.norm(positions - center, axis=1).min() - radius)
            closest[name] = min(gap, closest[name])
            if gap <= .045:
                contacts.setdefault(name, frame)
        if frame == 1:
            continue
        key.relative_key = blocks[0]
        key.name = f"pose_{frame:03d}"
        key.value = 0.0
        k = [[time(frame - 1, scene.render.fps), 0], [time(frame, scene.render.fps), 1]]
        if frame < len(blocks):
            k.append([time(frame + 1, scene.render.fps), 0])
        tracks.append({"path": ["nodes", "model", "nodes", "scarf", "morph_weights", key.name], "keys": k})
    for name, frame in contacts.items():
        assert scene.timeline_markers[name.title() + " / contact shell"].frame == frame
    assert len(contacts) == 2
    # Transfer the smooth-shaded simulation cage with stable topology. The original
    # render subdivision, procedural weave and shell thickness stay in Blender.
    for modifier in list(scarf.modifiers):
        scarf.modifiers.remove(modifier)
    scarf.name = "scarf"
    for obj, name in zip(balls, ("jade", "copper")):
        obj.name = name
    gltf = export_glb(folder / "model.glb", [scarf, *balls], morph=True)
    scarf_node = next(n for n in gltf["nodes"] if n["name"] == "scarf")
    exported = gltf["meshes"][scarf_node["mesh"]]
    assert exported["extras"]["targetNames"] == [k.name for k in list(blocks)[1:]]
    save(folder / "motion.json", tracks)
    return gltf, dict(solver_vertices=len(scarf.data.vertices), poses=len(blocks), fps=scene.render.fps,
                      contact_frames=contacts, vertex_contact_tolerance=.045,
                      minimum_vertex_gaps={k: round(v, 5) for k, v in closest.items()},
                      minimum_floor_gap=round(floor_gap, 5))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("case", choices=("optic", "gallery", "cloth"))
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--ribs", type=int, default=23, choices=range(4, 101), metavar="4..100")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    folder = args.out.resolve() / args.case
    folder.mkdir(parents=True, exist_ok=True)
    gltf, report = {"optic": optic, "gallery": gallery, "cloth": cloth}[args.case](folder, args)
    report.update(blender=bpy.app.version_string, nodes=len(gltf["nodes"]),
                  materials=[m["name"] for m in gltf["materials"]], source=Path(bpy.data.filepath).name)
    save(folder / "transfer.json", report)
    print("TRANSFER", args.case, json.dumps(report, ensure_ascii=True))
