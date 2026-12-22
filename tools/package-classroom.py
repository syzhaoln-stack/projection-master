"""Build a private classroom archive from an existing Vite build (no service credentials)."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import sys
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

ROOT = Path(__file__).resolve().parents[1]
CORE = ROOT / "dist" / "client"
PREFIX = "现代机械制图_离线课堂版"
DEPENDENCIES = ("three", "three-bvh-csg", "three-mesh-bvh", "replicad",
                "replicad-opencascadejs", "replicad-threejs-helper",
                "occt-import-js", "flatbush", "flatqueue", "opentype.js",
                "string.prototype.codepointat", "tiny-inflate")
START = {
    "01 课堂导览": "-Guide",
    "02 打印工作台": "",
    "03 兼容模式": "-Guide -Classroom",
    "专题入口/01 点的投影": "-Point",
    "专题入口/02 分步看组合体": "-Reading",
    "专题入口/03 补出左视图的点": "-Plot",
    "专题入口/04 各章配套练习": "-Chapter 1",
    "专题入口/05 耳板支座核图": "-Bracket",
    "专题入口/06 合页项目课": "-Lesson",
    "专题入口/07 虎钳装配": "-Vise",
    "专题入口/08 虎钳剖视与传动": "-Section",
    "专题入口/09 空间练习": "-Practice",
    "专题入口/10 跟着做例5-1": "-Construct",
    "专题入口/11 三视图对齐": "-Align",
    "专题入口/12 看面和构件投影": "-Faces",
    "专题入口/13 拖动切刀": "-Cut",
    "专题入口/14 选面与移刀演示": "-ProjectionGuide",
    "专题入口/15 通槽开口练习": "-Chapter 5",
}


def launcher(folder, flags):
    return ('@echo off\r\nsetlocal\r\n'
            'powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass '
            f'-File "%~dp0{folder}start-projection-master.ps1" {flags}\r\n'
            'if errorlevel 1 pause\r\n').encode("ascii")


def licenses():
    for name in DEPENDENCIES:
        dep = ROOT / "node_modules" / name
        version = json.loads((dep/"package.json").read_text(encoding="utf8"))["version"]
        docs = [f for f in dep.iterdir() if f.is_file() and
                f.name.lower().startswith(("license", "licence", "copying"))]
        if not docs:
            raise ValueError("Missing license for "+name)
        for path in docs:
            yield name+"-"+version+"/"+path.name, path.read_bytes()
    for f in (ROOT / "docs/licenses").glob("*.txt"):
        yield f.name, f.read_bytes()


def build(target, extras):
    required = ["index.html", "course/index.html", "course/walkthrough.mp4",
                "course/build51.mp4", "course/build51.vtt", "course/build51-steps.vtt",
                "readings/textbook51-cut-3.bin", "course/faces.mp4", "course/faces.srt",
                "course/projection-steps.js", "course/projection-sheet.html",
                "course/worksheet.html", "readings/textbook13C.bin", "parts/textbook13C.step",
                "cases/hinge-tree.plz", "occt/license.occt.txt", "assets/vice-lab/index.html"]
    required.extend(f"readings/cases/{n}{which}.bin" for n in [1, 2, 4, 5, 6, 7, 8]
                    for which in ("a" if n == 1 else "ab"))
    for name in required:
        if not (CORE/name).is_file():
            raise FileNotFoundError("Run npm run build first. Missing "+name)
    for path in (ROOT / "course").iterdir():
        if path.is_file() and path.read_bytes() != (CORE/"course"/path.name).read_bytes():
            raise ValueError("Rebuild after changing "+path.name)
    target.parent.mkdir(parents=True, exist_ok=True)
    manifest = {}
    with ZipFile(target, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
        def add(path, data):
            if path in manifest or path.startswith("/") or ".." in path.split("/"):
                raise ValueError("Invalid bundle path "+path)
            if re.search(r"(?i)(^|/)(\.env|\.git|\.cache|node_modules|\.dev\.vars)(/|$)", path):
                raise ValueError("Local file "+path)
            if re.search(rb"sk-(?:proj-)?[A-Za-z0-9_-]{36,}",data):
                raise ValueError("Review possible credential in "+path)
            if path.endswith((".gcode",".exe",".dll",".log",".map",".pem",".key")):
                raise ValueError("Unexpected classroom artifact "+path)
            manifest[path] = hashlib.sha256(data).hexdigest()
            kind = ZIP_STORED if path.endswith((".mp4",".zip",".bin",".plz")) else ZIP_DEFLATED
            archive.writestr(PREFIX+"/"+path, data, compress_type=kind)

        for path in sorted(CORE.rglob("*")):
            if path.is_file() and path.name!=".assetsignore":
                add("dist/client/"+path.relative_to(CORE).as_posix(),path.read_bytes())
        for name in ("tools/classroom-server.ps1","tools/print-server.py",
                     "start-projection-master.ps1","start-projection-master.bat"):
            add(name,(ROOT/name).read_bytes())
        for name,flags in START.items():
            add(name+".bat",launcher("..\\" if "/" in name else "",flags))
        add("请先阅读.txt",(ROOT/"docs/classroom.txt").read_text(encoding="utf-8-sig").replace("\n","\r\n").encode("utf-8-sig"))
        for name,data in licenses():
            add("第三方许可/"+name,data)
        if extras:
            for file in ("课堂任务单.pdf","教师核对页.pdf","示例试制包.zip"):
                add(file,(extras/file).read_bytes())
            for file in ("选面与移刀_学生任务单.pdf","选面与移刀_教师核对页.pdf",
                         "例5-6_底槽与支撑对照.pdf","例5-6_切前切后试制包.zip"):
                if (extras/file).is_file():
                    add(file,(extras/file).read_bytes())
        archive.writestr(PREFIX+"/SHA256SUMS.txt",
                         "".join(f"{digest}  {path}\n" for path,digest in sorted(manifest.items())).encode("utf8"))
    verify(target)
    print(f"Verified {len(manifest)} files, {target.stat().st_size} bytes, "+str(target))
    print("SHA256",hashlib.sha256(target.read_bytes()).hexdigest())


def verify(target):
    with ZipFile(target) as bundle:
        if bundle.testzip() is not None:
            raise ValueError("Failed ZIP checksum")
        items = bundle.read(PREFIX+"/SHA256SUMS.txt").decode("utf8").splitlines()
        if len(items)+1!=len(bundle.namelist()):
            raise ValueError("Unexpected file count")
        for line in items:
            digest, name = line.split("  ",1)
            if hashlib.sha256(bundle.read(PREFIX+"/"+name)).hexdigest()!=digest:
                raise ValueError("Invalid SHA256 "+name)


if __name__=="__main__":
    sys.stdout.reconfigure(encoding="utf8")
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out",type=Path,default=ROOT/".cache"/(PREFIX+".zip"))
    parser.add_argument("--extras",type=Path,help="Include classroom PDFs and the prepared sample archive.")
    parser.add_argument("--verify-only",action="store_true")
    opt=parser.parse_args()
    if opt.verify_only:
        verify(opt.out)
        print("OK",opt.out)
    else:
        build(opt.out,opt.extras)
