"""Exercise the loopback preview endpoint without opening any printer connection."""
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError
import argparse
import json
import re
import sys

ROOT=Path(__file__).resolve().parents[1]
WORK=ROOT/'.cache'/'print-verification'
DEFAULT=dict(device="a1",material="pla",nozzle=.4,layer=.2,temp=220,plate=55,
             support="normal",threshold=45,plateOnly=False,fill=15,walls=3,speed=60,brim=0)
CASES=[
    ("baseline","textbook51",{}),
    ("no-support","textbook51",{"support":"off"}),
    ("trees","textbook51",{"support":"tree","plateOnly":True}),
    ("grid-tree","textbook51",{"support":"tree"}),
    ("layer12","textbook51",{"layer":.12}),
    ("layer28","textbook51",{"layer":.28}),
    ("fine","textbook51",{"nozzle":.2,"layer":.1,"device":"mini"}),
    ("wide","textbook51",{"nozzle":.6,"layer":.3,"device":"p1s"}),
    ("draft","textbook51",{"nozzle":.8,"layer":.4,"device":"p2s"}),
    ("creality","textbook55",{"device":"ke","material":"petg","temp":245,"plate":70}),
    ("creality-k1c","textbook56",{"device":"k1c","support":"off"}),
    ("prusa","fit6",{"device":"mk4s","support":"off"}),
    ("core","fit8",{"device":"core","support":"off"}),
    ("hinge","hinge",{"brim":4}),
    ("hinge-tree","hinge",{"brim":4,"support":"tree"}),
    ("pulley","pulley",{"brim":2})
]


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--port',type=int,default=5187)
    args=ap.parse_args()
    base='http://127.0.0.1:'+str(args.port)
    if not json.load(urlopen(base+'/_print/capabilities.json',timeout=5))['slice']:
        sys.exit('Start the local server with PrusaSlicer enabled.')
    failed=[]
    rows=[]
    for name,part,changes in CASES:
        opts={**DEFAULT,**changes}
        blob=(WORK/(part+'.stl')).read_bytes()
        req=Request(base+'/_print/slice',blob,headers={
            "X-Local-Print":"1","Origin":base,"Content-Type":"application/octet-stream",
            "X-Lab-Options":json.dumps(opts)})
        try:
            with urlopen(req,timeout=105) as response:
                data=response.read()
        except HTTPError as e:
            failed.append((name,e.code,e.read().decode()))
            print(failed[-1],flush=True)
            continue
        text=data.decode()
        if not re.search(r'^G1\s+.*E',text,re.M) or re.search(r'^(?:G28|M104|M109|M140|M190|M84|; generated)',text,re.M):
            raise RuntimeError('Unexpected output vocabulary: '+name)
        support=text.count(';TYPE:Support material')
        if opts['support']=='off' and support:
            raise RuntimeError('Unexpected support: '+name)
        if name in ('baseline','trees','hinge-tree','hinge') and not support:
            raise RuntimeError('Missing support: '+name)
        # The retained data are preview segments only, with no machine scripts.
        (WORK/(name+'.preview.txt')).write_bytes(data)
        row={'name':name,'part':part,'options':opts,'bytes':len(data),'supportBlocks':support,
             'summary':[s for s in text.splitlines() if s.startswith(('; estimated printing time','; filament used [g]'))]}
        rows.append(row)
        print(name,len(data),support,row['summary'],flush=True)
    (WORK/'slicer-results.json').write_text(json.dumps(rows,indent=2),encoding='utf8')
    print('passed',len(rows),'of',len(CASES))
    if failed:
        sys.exit(str(failed))


if __name__=='__main__':
    main()
