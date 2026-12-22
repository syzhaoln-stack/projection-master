"""Replay export fixtures with native OCCT, ElementTree and binary STL.

Run after npm run parts and node tools/print-fixtures.mjs.
OCP (cadquery-ocp) is a verification dependency only. Set PRUSASLICER_BIN
or use --slicer to add a separate slicer read-back of every generated file.
"""
import argparse
from collections import Counter
from functools import lru_cache
from itertools import combinations
import json
import math
from pathlib import Path
import os
import re
import struct
import subprocess
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from OCP.STEPControl import STEPControl_Reader
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE,TopAbs_SOLID
from OCP.TopoDS import TopoDS
from OCP.GeomAbs import GeomAbs_Cylinder
from OCP.BRepAdaptor import BRepAdaptor_Surface
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepGProp import BRepGProp
from OCP.GProp import GProp_GProps
from OCP.BRepBndLib import BRepBndLib
from OCP.Bnd import Bnd_Box
from OCP.IFSelect import IFSelect_RetDone

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / ".cache" / "print-public"
CHECK = ROOT / ".cache" / "print-verification"


def require(condition, *detail):
    if not condition:
        raise AssertionError(detail)


def close_dims(x, y, tol=.05):
    return len(x) == len(y) and all(abs(a - b) <= tol for a, b in zip(x, y))


def extent(vertices):
    axes = list(zip(*vertices))
    return [min(a) for a in axes], [max(a) for a in axes]


@lru_cache(maxsize=None)
def read_step(name):
    reader = STEPControl_Reader()
    require(reader.ReadFile(str(ASSETS / name)) == IFSelect_RetDone, name)
    require(reader.TransferRoots() == 1, name)
    solid = reader.OneShape()
    require(BRepCheck_Analyzer(solid).IsValid(), name, "BRep")
    count = TopExp_Explorer(solid, TopAbs_SOLID)
    require(count.More(), name)
    count.Next()
    require(not count.More(), name, "not one solid")
    g = GProp_GProps()
    BRepGProp.VolumeProperties_s(solid, g)
    box = Bnd_Box()
    BRepBndLib.AddOptimal_s(solid, box, False, False)
    size = [b - a for a, b in zip(box.Get()[:3], box.Get()[3:])]
    cylinders = []
    e = TopExp_Explorer(solid, TopAbs_FACE)
    while e.More():
        face = TopoDS.Face_s(e.Current())
        a = BRepAdaptor_Surface(face)
        if a.GetType() == GeomAbs_Cylinder:
            c = a.Cylinder()
            cylinders.append((round(2*c.Radius(), 4), c.Axis().Direction().Coord(),
                              c.Axis().Location().Coord()))
        e.Next()
    return size, g.Mass(), cylinders


def check_mesh(nodes, faces):
    edges = Counter()
    volume = 0
    for i, j, k in faces:
        require(min(i, j, k) >= 0 and max(i, j, k) < len(nodes) and len({i,j,k}) == 3, "invalid indices")
        a, b, c = nodes[i], nodes[j], nodes[k]
        volume += (a[0]*(b[1]*c[2]-c[1]*b[2])+a[1]*(b[2]*c[0]-c[2]*b[0])+a[2]*(b[0]*c[1]-c[0]*b[1]))/6
        for pair in [(i, j), (j, k), (k, i)]:
            edges[pair] += 1
    require(all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items()), "unpaired edge")
    require(volume > 0, "orientation")
    return volume


def read_stl(path):
    data = path.read_bytes()
    count, = struct.unpack_from("<I", data, 80)
    require(len(data) == 84 + 50 * count, path)
    nodes, faces = {}, []
    for values in struct.iter_unpack("<12fH", data[84:]):
        faces.append([nodes.setdefault(values[i:i+3], len(nodes)) for i in (3,6,9)])
    return check_mesh(list(nodes), faces)


def read_3mf(path, expected, design):
    ns = "{http://schemas.microsoft.com/3dmanufacturing/core/2015/02}"
    with ZipFile(path) as archive:
        doc = ET.fromstring(archive.read("3D/3dmodel.model"))
    require(doc.attrib["unit"] == "millimeter", path)
    objects = {o.attrib["id"]: o for o in doc.find(ns+"resources")}
    placed, boxes, volume = [], [], 0
    require(len(objects) == len(doc.find(ns+"build")) == expected["solids"], path)
    for item, ref in zip(doc.find(ns+"build"), expected["objects"]):
        obj = objects[item.attrib["objectid"]]
        require(obj.attrib["name"] == ref["name"], path, ref)
        transform = list(map(float, item.attrib["transform"].split()))
        require(transform == [1,0,0,0,1,0,0,0,1,90,90,0], path)
        mesh = obj.find(ns+"mesh")
        points = [[float(x.attrib[key]) for key in "xyz"] for x in mesh.find(ns+"vertices")]
        faces = [[int(x.attrib[key]) for key in ("v1","v2","v3")] for x in mesh.find(ns+"triangles")]
        v = check_mesh(points, faces)
        volume += v
        lo, hi = extent(points)
        require(abs(lo[2]) < .001, path, "off plate")
        size = [b-a for a,b in zip(lo,hi)]
        require(close_dims(sorted(size),sorted(ref["size"])), path, size)
        actual, mass, cylinders = read_step(ref["path"])
        require(close_dims(sorted(size),sorted(actual)), ref["path"], actual, size)
        require(abs(v/mass-1) < .012, ref, v, mass)
        if design and ref["id"] in ("left_leaf", "right_leaf", "clevis", "wheel"):
            axis = 1 if design["key"] == "hinge" else 2
            bore = [dia for dia, vec, pt in cylinders if abs(vec[axis]) > .9999
                    and all(abs(p) < .0001 for i,p in enumerate(pt) if i != axis)]
            require(design["bore"] in bore, ref["path"], design["bore"], bore)
        if ref["id"] == "plate":
            d = int(path.stem[3])
            holes = sorted(dia for dia, vec, pt in cylinders if abs(pt[1] - 2.6) < .001)
            require(close_dims(holes, [d+.4,d+.6,d+.7,d+.8], .001), path, holes)
        boxes.append((lo,hi))
        placed.extend(points)
    for (a,b), (c,d) in combinations(boxes,2):
        require(any(max(a[i]-d[i],c[i]-b[i])>=13.999 for i in (0,1)),path,"spacing")
    lo,hi = extent(placed)
    require(close_dims([b-a for a,b in zip(lo,hi)],expected["size"]), path)
    require(all(abs(a+b)<.001 for a,b in zip(lo[:2],hi[:2])),path,"center")
    return volume


def run():
    ap = argparse.ArgumentParser()
    ap.add_argument("--slicer", default=os.environ.get("PRUSASLICER_BIN"))
    args = ap.parse_args()
    docs = json.loads((CHECK/"fixtures.json").read_text("utf8"))
    designs = json.loads((ASSETS/"assembly/dimensions.json").read_text("utf8"))
    results = []
    for key, expected in docs.items():
        model, stl = CHECK/(key+".3mf"), CHECK/(key+".stl")
        v = read_3mf(model, expected, designs.get(key.removesuffix("-spin")))
        for measured in [v, read_stl(stl)]:
            require(math.isclose(measured, expected["volume"], rel_tol=.00002),key,measured,expected["volume"])
        if args.slicer:
            for path in [model, stl]:
                r = subprocess.run([args.slicer,"--info",str(path)], stdout=subprocess.PIPE,
                                   stderr=subprocess.STDOUT, timeout=60, check=True)
                log = r.stdout.decode("utf8",errors="replace")
                count = len(re.findall(r"manifold\s*=\s*yes",log))
                require(count==(expected["solids"] if path==model else 1), key,log[-800:])
                require(sum(map(int,re.findall(r"number_of_parts\s*=\s*(\d+)",log)))==expected["solids"],key,log)
        print(key, expected["solids"], "solids", round(v,3), "mm3",flush=True)
        results.append({"key":key,"solids":expected["solids"],"volume":v})
    parses = read_step.cache_info().currsize
    require(parses==34, "expected 8 textbook, 3 chapter 13, 19 components and 4 coupon files", parses)
    summary = {"STEP":parses,"STL":len(results),"3MF":len(results),
               "slicer_reads":len(results)*2 if args.slicer else 0}
    print(summary)
    (CHECK/"exchange.json").write_text(json.dumps({"summary":summary,"records":results},indent=2),encoding="utf8")


if __name__ == "__main__":
    run()
