"""Read the exported GLB and Vork tracks, then measure each stored cloth pose."""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import struct

import numpy as np


def glb_arrays(path):
    blob = path.read_bytes()
    magic, version, size, size_json, tag = struct.unpack_from('<4s4I', blob)
    assert (magic, version, size, tag) == (b'glTF', 2, len(blob), 0x4E4F534A)
    model = json.loads(blob[20:20 + size_json])
    offset = 20 + size_json
    size_bin, kind = struct.unpack_from('<2I', blob, offset)
    assert kind == 0x004E4942 and offset + 8 + size_bin == size

    def array(index):
        accessor = model['accessors'][index]
        view = model['bufferViews'][accessor['bufferView']]
        assert view['buffer'] == 0 and 'sparse' not in accessor
        dt = np.dtype({5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[accessor['componentType']])
        width = {'VEC3': 3, 'SCALAR': 1}[accessor['type']]
        start = offset + 8 + view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
        stride = view.get('byteStride', dt.itemsize * width)
        return np.ndarray((accessor['count'], width), dtype=dt, buffer=blob,
                          offset=start, strides=(stride, dt.itemsize))

    return model, array


def face_distance(triangles, center):
    # The nearest point lies either on one of the three closed edges or in the
    # triangle interior at the orthogonal projection of the sphere centre.
    a, b, c = triangles.transpose(1, 0, 2) - center
    dot = lambda left, right: np.einsum('ij,ij->i', left, right)
    normal = np.cross(b - a, c - a)
    n2 = dot(normal, normal)
    plane_dot = dot(normal, a)
    projection = normal * (plane_dot / np.maximum(n2, 1e-30))[:, None]
    inside = n2 > 1e-24
    min2 = np.full(len(triangles), np.inf)
    for start, end in ((a, b), (b, c), (c, a)):
        edge = end - start
        u = np.clip(-dot(start, edge) / np.maximum(dot(edge, edge), 1e-30), 0, 1)
        closest = start + u[:, None] * edge
        min2 = np.minimum(min2, dot(closest, closest))
        inside &= dot(normal, np.cross(edge, projection - start)) >= 0
    min2[inside] = np.minimum(min2[inside], dot(projection[inside], projection[inside]))
    return float(np.sqrt(min2.min()))


def verify(folder):
    transfer = json.loads((folder / 'transfer.json').read_text(encoding='utf-8'))
    scene = json.loads((folder / 'scene.json').read_text(encoding='utf-8'))
    asset = next(node for node in scene['nodes'] if node['name'] == 'model')
    model, array = glb_arrays(folder / asset['file'])
    nodes = {n['name']: n for n in model['nodes']}
    # This fixture uses a flat, unscaled export. Fail explicitly on a new rig
    # until its node transforms are accounted for rather than mixing spaces.
    assert not any(k in asset for k in ('rotation', 'translation', 'scale', 'matrix'))
    assert all(not set(n).intersection(('children', 'matrix', 'rotation', 'scale')) for n in nodes.values())
    assert 'translation' not in nodes['scarf']
    cloth = model['meshes'][nodes['scarf']['mesh']]
    poses, fps = transfer['poses'], scene['render']['fps']
    assert fps == transfer['fps'] and round(scene['render']['duration'] * fps) == poses
    names = cloth['extras']['targetNames']
    assert len(names) + 1 == poses and not any(cloth.get('weights', []))
    tracks = [t for layer in scene['animation'] for t in layer['tracks']
              if t['path'][:-1] == ['nodes','model','nodes','scarf','morph_weights']]
    assert tracks == json.loads((folder / 'motion.json').read_text(encoding='utf-8'))
    assert len(tracks) == len(names) and {t['path'][-1] for t in tracks} == set(names)
    weights = np.zeros((poses, len(names)))
    seconds = np.arange(poses, dtype=float) / fps
    for track in tracks:
        assert track.get('interpolation', 'LINEAR') == 'LINEAR'
        times, values = zip(*track['keys'])
        times = [float(Fraction(t)) for t in times]
        weights[:, names.index(track['path'][-1])] = np.interp(seconds, times, values)
    np.testing.assert_allclose(weights, np.eye(poses)[:, 1:], atol=1e-7)

    bases, deltas, faces = [], [], []
    offset = 0
    for primitive in cloth['primitives']:
        assert primitive.get('mode', 4) == 4
        base = array(primitive['attributes']['POSITION']).astype(float)
        bases.append(base)
        deltas.append(np.stack([array(t['POSITION']) for t in primitive['targets']]))
        faces.append(array(primitive['indices']).ravel().astype(int).reshape(-1, 3) + offset)
        offset += len(base)
    base = np.concatenate(bases)
    delta = np.concatenate(deltas, axis=1)
    faces = np.concatenate(faces)
    spheres = {}
    for name, radius in [('jade', 1.), ('copper', .67)]:
        sphere = nodes[name]
        primitive = model['meshes'][sphere['mesh']]['primitives'][0]
        lengths = np.linalg.norm(array(primitive['attributes']['POSITION']), axis=1)
        np.testing.assert_allclose(lengths, radius, atol=2e-5)
        spheres[name] = (np.array(sphere['translation']), radius)
    ground = next(n for n in scene['nodes'] if n['name'] == 'ground')
    threshold = transfer['vertex_contact_tolerance']
    rows, vertex_onset, face_onset = [], {}, {}
    for frame, w in enumerate(weights, 1):
        p = base.copy()
        for target in np.flatnonzero(w):
            p += w[target] * delta[target]
        tri = p[faces]
        row = {'frame': frame, 'floor': float(p[:, 1].min() - ground['translation'][1])}
        for name, (center, radius) in spheres.items():
            vertex = float(np.linalg.norm(p - center, axis=1).min() - radius)
            face = face_distance(tri, center) - radius
            if vertex <= threshold:
                vertex_onset.setdefault(name, frame)
            if face <= threshold:
                face_onset.setdefault(name, frame)
            row[name + '_vertex'] = vertex
            row[name + '_surface'] = face
        rows.append(row)
    minimum = {k: min(r[k] for r in rows) for k in rows[0] if k != 'frame'}
    assert vertex_onset == transfer['contact_frames']
    for name in spheres:
        np.testing.assert_allclose(minimum[name + '_vertex'], transfer['minimum_vertex_gaps'][name], atol=1e-5)
    np.testing.assert_allclose(minimum['floor'], transfer['minimum_floor_gap'], atol=1e-5)
    assert min(minimum.values()) >= 0, minimum
    return {'frames': poses, 'primitive_count': len(bases), 'triangles_per_pose': len(faces),
            'vertex_contact_tolerance': threshold, 'first_vertex_contact': vertex_onset,
            'first_surface_contact': face_onset, 'minimum_gaps': minimum, 'measurements': rows}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--folder', type=Path, default=Path(__file__).resolve().parent / 'cloth')
    parser.add_argument('--report', type=Path)
    args = parser.parse_args()
    report = verify(args.folder)
    if args.report:
        args.report.write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps({k: v for k, v in report.items() if k != 'measurements'}, indent=2))
