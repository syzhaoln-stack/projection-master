"""Offline conversion of the project's December 24 LEAP-1C render meshes.

Run once with Python, NumPy, SciPy, VTK and fast-simplification 0.2.0.
The checked-in compressed geometry is sufficient for normal builds. Input
files are read only. They contain material batches of separate CAD bodies.
"""
import argparse
import json
from pathlib import Path
import struct
import zlib
import fast_simplification
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from vtkmodules.util.numpy_support import numpy_to_vtk, numpy_to_vtkIdTypeArray, vtk_to_numpy
from vtkmodules.vtkCommonCore import vtkPoints
from vtkmodules.vtkCommonDataModel import vtkCellArray, vtkPolyData
from vtkmodules.vtkFiltersCore import vtkPolyDataNormals


def load_pack(path):
    with path.open('rb') as src:
        items = {}
        for _ in range(struct.unpack('<i', src.read(4))[0]):
            nch, nv, nf = struct.unpack('<iii', src.read(12))
            key = tuple(src.read(nch).decode('ascii').split('|'))
            v = np.frombuffer(src.read(nv*12), '<f4').reshape(nv, 3)
            f = np.frombuffer(src.read(nf*12), '<i4').reshape(nf, 3)
            assert key not in items and np.isfinite(v).all() and f.min() >= 0 and f.max() < nv
            items[key] = v, f
        assert not src.read(1)
        return items


def bodies(v, f):
    # Preserve even very small fasteners. Reduce each connected body separately.
    edge = (f.ravel(), np.roll(f, -1, axis=1).ravel())
    adj = coo_matrix((np.ones(f.size, np.int8), edge), shape=(len(v), len(v)))
    count, group = connected_components(adj, directed=False)
    labels = group[f[:, 0]]
    order = labels.argsort(kind='stable')
    bounds = np.cumsum(np.bincount(labels, minlength=count))
    for ids in np.split(order, bounds[:-1]):
        assert len(ids)
        take, remap = np.unique(f[ids].ravel(), return_inverse=True)
        yield v[take], remap.reshape(-1, 3).astype(np.int32)


def reduce_body(tag, mat, v, f):
    size = np.ptp(v, axis=0)
    ratio = .24
    if tag in ('lpShaft','hpShaft','spinner','inlet'):
        ratio = .42
    elif tag in ('pylon','reverser','trunks','fanDress','loom'):
        ratio = .16
    elif tag == 'fan':
        ratio = .20 if mat == 'blackfin' else .14
    elif tag.endswith(('S','R')):
        ratio = .30
    goal = max(24, round(len(f)*ratio))
    if goal >= len(f):
        return v, f
    for n in (goal, (goal+len(f))//2):
        points, faces = fast_simplification.simplify(v.copy(), f.copy(), target_count=n, agg=5)
        if len(faces) < 10 or not np.isfinite(points).all():
            continue
        # Reject collapsed bodies, significant shifts or overshooting silhouettes.
        error = np.maximum(abs(points.min(0)-v.min(0)), abs(points.max(0)-v.max(0)))
        if (error < np.maximum(size*.05, .00065)).all():
            return points.astype('<f4'), faces.astype('<i4')
    return v, f


def normals(v, f):
    mesh = vtkPolyData()
    pts = vtkPoints()
    pts.SetData(numpy_to_vtk(np.ascontiguousarray(v), deep=True))
    cells = vtkCellArray()
    cells.SetData(3, numpy_to_vtkIdTypeArray(f.ravel().astype(np.int64), deep=True))
    mesh.SetPoints(pts)
    mesh.SetPolys(cells)
    op = vtkPolyDataNormals()
    op.SetInputData(mesh)
    op.SplittingOn()
    op.SetFeatureAngle(34)
    op.ConsistencyOff()
    op.AutoOrientNormalsOff()
    op.ComputePointNormalsOn()
    op.Update()
    result = op.GetOutput()
    verts = vtk_to_numpy(result.GetPoints().GetData())
    norm = vtk_to_numpy(result.GetPointData().GetNormals())
    faces = vtk_to_numpy(result.GetPolys().GetConnectivityArray())
    assert len(norm) == len(verts) and np.isfinite(norm).all() and len(faces) == f.size
    return verts.copy(), norm.copy(), faces.copy()


def encode(keys, source, target, common=()):
    header = []
    sections = []
    for tag, mat in keys:
        v, f = source[tag, mat]
        vs, fs, offset = [], [], 0
        for verts, faces in bodies(v, f):
            a, b = reduce_body(tag, mat, verts, faces)
            vs.append(a)
            fs.append(b+offset)
            offset += len(a)
        # Rhino X/Y/Z to viewer X/-Z/Y (the viewer uses Y up and looks along -Z).
        points = np.vstack(vs)[:, [0, 2, 1]].copy()
        points[:, 2] *= -1
        pos, nrm, ind = normals(points, np.vstack(fs))
        origin, span = pos.min(0), np.ptp(pos, axis=0)
        assert (span > 0).all() and ind.min() >= 0 and ind.max() < len(pos)
        encoded = np.rint((pos-origin)/span*65535).astype('<u2')
        # Store first differences, separated by component, for DEFLATE.
        coords = np.diff(encoded.T, axis=1, prepend=np.zeros((3, 1), dtype='<u2')).astype('<u2')
        sections.append(coords.tobytes())
        sections.append(np.rint(nrm.T*127).astype('i1').tobytes())
        indices = np.diff(ind, prepend=0).astype('<u2' if len(pos) <= 65535 else '<u4')
        sections.append(indices.tobytes())
        header.append(dict(tag=tag, mat=mat, solids=len(vs), nv=len(pos), ni=len(ind),
                           min=origin.tolist(), span=span.tolist(), shared=(tag, mat) in common))
    meta = json.dumps(header, separators=(',', ':')).encode('ascii')
    body = b'LC01' + struct.pack('<I', len(meta)) + meta + b''.join(sections)
    packed = zlib.compress(body, 9)
    assert zlib.decompress(packed) == body
    target.write_bytes(packed)
    print(target.name, len(packed), 'bytes', sum(d['ni']//3 for d in header), 'faces',
          sum(d['solids'] for d in header), 'bodies')
    return header


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, help='Folder with cut_hero.pack and full_hero.pack')
    parser.add_argument('--out', type=Path, default=Path('assets/leap1c'))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    cut, full = [load_pack(args.directory / f'{key}_hero.pack') for key in ('cut', 'full')]
    common = {key for key, (v, f) in full.items() if key in cut
              and np.array_equal(v, cut[key][0]) and np.array_equal(f, cut[key][1])}
    a = encode(list(cut), cut, args.out/'section-v1.bin', common)
    b = encode([k for k in full if k not in common], full, args.out/'solid-v1.bin')
    assert sum(d['solids'] for d in a) == 3921
    assert sum(d['solids'] for d in b + [row for row in a if row['shared']]) == 6502
