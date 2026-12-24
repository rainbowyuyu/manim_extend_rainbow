"""Art direction for three Blender assets on the Vork 0.6.0 timeline."""
import argparse
import json
import math
from pathlib import Path


def material(color, roughness, metal=0, **inputs):
    return {"inputs": dict(base_color=color, specular_roughness=roughness, base_metalness=metal, **inputs)}


def softbox(name, position, target, size, height, power, color):
    return dict(type="light", name=name, shape="rectangle", translation=position, target=target,
                size=size, size_y=height, energy=power, color=color, visible_camera=False)


def camera_track(node, points):
    keys = []
    for i, (t, value) in enumerate(points):
        tangent = [0.0] * 3
        if 0 < i < len(points) - 1:
            t0, p0 = points[i - 1]
            t1, p1 = points[i + 1]
            tangent = [(b - a) / (t1 - t0) for a, b in zip(p0, p1)]
        keys.append([t, value, tangent, tangent])
    return {"path": ["nodes", node, "translation"], "interpolation": "CUBICSPLINE", "keys": keys}


def studio_backdrop():
    # A tangent quarter-circle takes the lit floor up the back wall.
    profile = [(120, 0, 1, 0)]
    for i in range(17):
        angle = math.pi * i / 32
        profile.append((-24 - 12 * math.sin(angle), 12 * (1 - math.cos(angle)),
                        math.cos(angle), math.sin(angle)))
    profile.append((-36, 120, 0, 1))
    positions, normals, indices = [], [], []
    for z, y, ny, nz in profile:
        for x in (-180, 180):
            positions.append([x, y, z])
            normals.append([0, ny, nz])
    for i in range(0, len(positions) - 2, 2):
        indices.extend([i, i + 1, i + 2, i + 2, i + 1, i + 3])
    return {"attributes": {"POSITION": {"type": "vec3", "data": positions},
                           "NORMAL": {"type": "vec3", "data": normals}},
            "indices": {"type": "u32", "data": indices}}


def optic():
    mats = {
        "Anodized graphite": material([.036, .054, .058], .25, .79),
        "Champagne brass": material([.69, .34, .073], .27, .87),
        "Diamond cut aluminium": material([.72, .79, .8], .21, .93),
        "Titanium iris": material([.25, .32, .32], .32, .78),
        "Fine grip / graphite": material([.022, .033, .032], .43, .19),
        "Vermilion index": material([.87, .105, .022], .33, .20),
        "Engraving infill": material([.82, .72, .43], .36, .24),
        "Coated optical crown": material([.95, .99, .98], .055, specular_ior=1.49,
            transmission_weight=.98, transmission_color=[.62, .91, .88], transmission_depth=.73,
            thin_film_weight=.28, thin_film_thickness=.39),
        "Rear optical flint": material([.98, .96, .99], .06, specular_ior=1.59,
            transmission_weight=.96, transmission_color=[.77, .72, .93], transmission_depth=.62),
    }
    target = [0, 2.75, 0]
    return dict(mats=mats, floor=material([.048, .077, .08], .54), level=0, lens=43, seconds=4,
        background=[.045, .069, .072], ambient=[.76, .89, 1], energy=.30,
        camera=[(0,[3.8,4.32,6.20]),(.63,[3.32,4.43,7.15]),(1.68,[.80,5.18,10.6]),
                (2.52,[-.83,5.2,12.45]),(3.0,[-1.1,5.08,12.57]),(4,[2.42,4.31,7.35])],
        aim=[(0,[.09,2.79,.04]),(2.5,[.15,2.79,.12]),(4,[.06,2.76,.03])], lights=[
            softbox("long_key", [-2,8.8,4], target, 7.4, 2.9, 1400, [.87,.94,1]),
            softbox("brass_edge", [1.5,6,-4.6], target, 7, 1.3, 1600, [1,.66,.37]),
            softbox("vertical_strip", [-6,3,1], target, 1.15, 5, 850, [.54,.84,1]),
            softbox("front_reflection", [6.3,4.6,4.8], target, 1.5, 4.3, 600, [1,.93,.8]),
        ])


def gallery():
    mats = {
        "Steam bent larch": None,  # Use the exported UV grain.
        "Sealed end grain": material([.29, .119, .052], .46),
        "Salt washed deck": None,
        "Weathered piles": material([.095, .145, .133], .46, .35),
    }
    target = [0, .6, -7]
    return dict(mats=mats, floor=material([.26,.322,.31],.75), level=-2.87, lens=31, seconds=4,
        background=[.35,.43,.43], ambient=[.78,.89,1], energy=.44,
        camera=[(0,[13.8,8.8,9.2]),(1.25,[10.6,6.2,6.8]),(2.55,[3.15,2.97,5.35]),
                (3.3,[.76,2.10,2.7]),(4,[.23,1.8,-1.25])],
        aim=[(0,[0, .58, -6.1]),(1.25,[0,.85,-5.2]),(2.55,[.08,1.50,-6.9]),(4,[.1,1.95,-12.5])], lights=[
            softbox("sun_window", [-8.2,7,-7], target, 3.9, 9.0, 5400, [1,.82,.60]),
            softbox("sky", [4,10,-7.5], target, 11, 9, 2850, [.72,.87,1]),
            softbox("entry_bounce", [2,4.5,5.5], [0,1,-2], 5, 6, 750, [1,.92,.77]),
        ])


def cloth():
    mats = {
        "Midnight peacock silk": material([.022,.102,.177],.38,.07, fuzz_weight=.26, fuzz_color=[.31,.56,.78]),
        "Bone silk selvage": material([.74,.59,.31],.4,.05, fuzz_weight=.27),
        "Vermilion thread": material([.72,.116,.041],.41,.04, fuzz_weight=.26),
        "Ink selvage": material([.014,.041,.065],.43,.05, fuzz_weight=.28),
        "Deep green serpentine": material([.051,.144,.109],.25,.22),
        "Brushed copper": material([.61,.226,.084],.28,.87),
    }
    for name in ("Midnight peacock silk", "Bone silk selvage", "Vermilion thread", "Ink selvage"):
        mats[name]["inputs"]["specular_roughness_anisotropy"] = .26
    target = [0, 1.1, 0]
    return dict(mats=mats, floor=material([.46,.365,.267],.72), level=0, lens=44, seconds=3.5,
        background=[.38,.34,.31], ambient=[.86,.92,1], energy=.33,
        camera=[(0,[-2.7,5.25,8.55]),(.92,[-4.25,4.74,6.96]),(1.38,[-5.85,4.35,4.85]),
                (2.4,[-7.25,4.35,-.65]),(3.5,[-5.35,4.65,-6.3])],
        aim=[(0,[0,1.89,-.15]),(.9,[0,1.63,-.12]),(1.5,[0,1.19,-.06]),(3.5,[-.05,.77,-.16])],
        lights=[softbox("silk_window", [-3.8,6,4.7], target, 4.6, 4.8, 700, [1,.91,.78]),
                softbox("fold_rim", [2.3,5.5,-3.6], target, 2.2, 5.3, 820, [.69,.85,1]),
                softbox("copper_strip", [4.4,3,3.9], target, 1.4, 4.5, 280, [1,.89,.70])])


CASES = {"optic": optic, "gallery": gallery, "cloth": cloth}


def build(case, folder):
    s = CASES[case]()
    source_materials = json.loads((folder / "transfer.json").read_text(encoding="utf-8"))["materials"]
    if set(source_materials) != set(s["mats"]):
        raise ValueError(f"{case}: imported material names changed: {source_materials}")
    materials = {"floor": s["floor"]}
    overrides = {}
    for i, name in enumerate(source_materials):
        if s["mats"][name] is None:
            continue
        token = f"surface_{i:02d}"
        materials[token] = s["mats"][name]
        overrides[name] = token
    nodes = [
        {"type":"asset", "name":"model", "file":"model.glb", "materials":overrides},
        {"type":"mesh", "name":"ground", "geometry":"studio" if case != "cloth" else {"std":"grid","size":[280,280]},
         "materials":["floor"], "translation":[0,s["level"],0]},
        {"type":"node", "name":"aim", "translation":s["aim"][0][1]},
        {"type":"camera", "name":"camera", "translation":s["camera"][0][1], "target":"aim",
         "material":{"program":"std/camera","inputs":{"lens":s["lens"],"clip_start":.04,"clip_end":350}}},
        {"type":"light", "name":"fill", "shape":"environment", "color":s["ambient"], "energy":s["energy"]},
        *s["lights"],
    ]
    layers = []
    if case in ("optic", "cloth"):
        tracks = json.loads((folder / "motion.json").read_text(encoding="utf-8"))
        layers.append({"name":"Blender evaluated at 24 fps", "tracks":tracks})
    layers.append({"name":"Vork camera", "tracks":[camera_track("camera",s["camera"]),camera_track("aim",s["aim"])]})
    scene = {"version":2, "nodes":nodes, "materials":materials, "animation":layers,
             "render":{"camera":"camera", "fps":24, "duration":s["seconds"], "resolution":[1280,720],
                       "background":s["background"], "motion_blur":{"shutter":.25}}}
    if case != "cloth":
        scene["geometry"] = {"studio": studio_backdrop()}
    (folder / "scene.json").write_text(json.dumps(scene, ensure_ascii=False, separators=(",",":")), encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cases", nargs="*", metavar="CASE", help="optic, gallery, cloth (default: all)")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent)
    opts = parser.parse_args()
    for case in opts.cases or CASES:
        if case not in CASES:
            parser.error(f"unknown case {case!r}")
        build(case, opts.root / case)
