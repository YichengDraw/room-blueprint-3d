#!/usr/bin/env python3
"""Apply confirmed millimetre door correction, regenerate and verify every export."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json, math, subprocess, sys, shutil, re
from PIL import Image
import ezdxf

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'downloads'
def edit(path, pairs):
    p=ROOT/path
    s=p.read_text()
    for old,new in pairs:
        if old not in s:
            raise ValueError(f'Missing expected source text in {path}: {old}')
        s=s.replace(old,new)
    p.write_text(s)

# Update the actual geometry, not just annotation strings.
edit('model.js',[
    ('doorHeight: 2.15,','doorHeight: 2.105,'),
    ('p.width - 5.15','p.width - 5.105'),
    ('doorWidth: 0.95','doorWidth: 0.905'),
    ('southDoorX + 0.95','southDoorX + 0.905'),
    ('Door height interpreted as 2.15 m by default','Door width 0.905 m and height 2.105 m confirmed by user on 2026-11-27'),
])
edit('blueprint.js',[
    ('doorHeight: 2.15,','doorHeight: 2.105,'),
    ('const f = v => Number(v).toFixed(2);','const f = v => Number(v).toFixed(Math.abs(Number(v)*100-Math.round(Number(v)*100))>1e-7?3:2);'),
    ('p.width-5.15','p.width-5.105'),
    ('.95*s','.905*s'),
    ('southDoor+.95','southDoor+.905'),
    ('southDoor+.475','southDoor+.4525'),
    ('[2.05,.95,1.8,1.2,1.2]','[2.095,.905,1.8,1.2,1.2]'),
    ('[1.2,1.2,1.8,.95,','[1.2,1.2,1.8,.905,'),
    ('len-5.15','len-5.105'),
    ('${f(p.doorHeight)}*','${f(p.doorHeight)}'),
    ('02  * 门高笔迹暂按','02  门高确认值'),
    ('门宽 0.95 m','门宽 0.905 m'),
    ('+ 0.95 + 2.05','+ 0.905 + 2.095'),
    ('* 门高暂按','门高'),
    ('门高暂定','门高'),
])
# Strings containing JS template interpolations use literal dollar-brace.
# The previous replacement is checked above.
edit('main.js',[
    ('params.doorHeight.toFixed(2)','params.doorHeight.toFixed(3)'),
    ('DEFAULTS.doorHeight.toFixed(2)','DEFAULTS.doorHeight.toFixed(3)'),
])
edit('index.html',[
    ('REV. 03','REV. 04'),
    ('0.95','0.905'),('2.15','2.105'),('2.05','2.095'),
    ('flex:.95','flex:.905'),
    ('高度待核对','门宽及门高已确认'),
    ('value="2.105" min="1.80" max="2.80" step="0.01"','value="2.105" min="1.80" max="2.80" step="0.001"'),
    ('南墙水平尺寸链来自原始手稿','南墙水平尺寸链按最新确认值修正'),
    ('门高暂读作 2.105 m','门宽 0.905 m、门高 2.105 m 已确认'),
    ('门高笔迹暂按 2.105 m 识读','门宽 0.905 m、门高 2.105 m、右侧墙长 2.095 m 已按 2026.11.27 最新要求修正'),
])
edit('scripts/build_models.py',[
    ('Door height is interpreted as 2.15 m; handwriting is ambiguous.','Door width 0.905 m and height 2.105 m confirmed by user.'),
    ('[1.2, 1.2, 1.8, 0.95, 2.05]','[1.2, 1.2, 1.8, 0.905, 2.095]'),
])
edit('scripts/export_dxf.py',[
    ('door height 2150 mm (assumed)','door height 2105 mm (confirmed)'),
])
edit('README.md',[
    ('0.95','0.905'),('2.05','2.095'),('2.15','2.105'),('2150','2105'),
    ('门高笔迹暂读作 2.105 米，网站可调整。','门宽 0.905 米、门高 2.105 米经用户确认；网站可调整门高。'),
])
edit('downloads/DXF-README.txt',[
    ('门宽 950 mm、门高暂按 2150 mm','门宽 905 mm、门高 2105 mm（已确认）；门右边距东墙 2095 mm'),
])

# Export directly from the same parametric sources used by the website.
def run(*args): subprocess.run(args,cwd=ROOT,check=True)
run('node','--check','main.js')
run('node','--input-type=module','-e', '''
import {DEFAULTS,roomSpec} from './model.js';
import {blueprintSVG} from './blueprint.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const s=roomSpec(DEFAULTS);
assert.equal(s.southDoor.min[0],4.2);
assert.equal(s.southDoor.max[0],5.105);
assert.equal(s.doorWidth,.905);
assert.equal(s.southDoor.max[1],2.105);
assert.ok(Math.abs(s.width-s.southDoor.max[0]-2.095)<1e-9);
for(const view of ['all','plan','south','east','north','west']){
 let svg=blueprintSVG(DEFAULTS,view,'paper');
 if(['all','plan','south'].includes(view)) {
   assert.ok(svg.includes('0.905'));
   assert.ok(svg.includes('2.095'));
 }
 writeFileSync('downloads/blueprint'+(view==='all'?'':'-'+view)+'.svg',svg);
}
writeFileSync('downloads/blueprint-blue.svg',blueprintSVG(DEFAULTS,'all','blueprint'));
''')
run(sys.executable,'scripts/build_models.py')
run(sys.executable,'scripts/generate_blueprint_pdf.py')
run(sys.executable,'scripts/export_dxf.py')
run('blender','--background','--python','scripts/render_preview.py')
preview=ROOT/'assets/preview.png'
Image.open(preview).save(ROOT/'assets/preview.webp',quality=87)
preview.unlink()
s=json.loads((OUT/'model-spec.json').read_text())
d=s['dimensions']
assert d['southDoor']['min'][0]==4.2 and d['southDoor']['max'][0]==5.105
assert d['southDoor']['max'][1]==2.105
assert s['verification']['closedUnionNonmanifoldEdges']==0
assert math.isclose(sum(s['southElevationChainMetres']),7.2)
for name in ('blueprint.dxf','blueprint-plan.dxf','blueprint-south.dxf'):
    doc=ezdxf.readfile(OUT/name)
    dims=[round(abs(e.get_measurement()),3) for e in doc.modelspace().query('DIMENSION')]
    assert 905 in dims and 2095 in dims and 950 not in dims and 2050 not in dims
    if name!='blueprint-plan.dxf': assert 2105 in dims and 2150 not in dims
    assert not doc.audit().errors
with ZipFile(OUT/'room-dxf.zip','w',ZIP_DEFLATED) as z:
    for f in sorted(OUT.glob('*.dxf'))+[OUT/'DXF-README.txt']:z.write(f,f.name)
with ZipFile(OUT/'room-complete.zip','w',ZIP_DEFLATED) as z:
    for f in sorted(OUT.iterdir()):
        if f.is_file() and f.suffix!='.zip':z.write(f,f.name)
    for f in [ROOT/'README.md',ROOT/'assets/original-sketch.jpg',ROOT/'assets/preview.webp']:z.write(f,f.name)
for name in ['room-dxf.zip','room-complete.zip']:
    with ZipFile(OUT/name) as z:assert z.testzip() is None
run('pdfinfo',str(OUT/'blueprint.pdf'))
print('VERIFIED: 905 x 2105 mm south door; 2095 mm right pier; all downloads regenerated.')
