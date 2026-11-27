#!/usr/bin/env python3
"""Native millimetre DXF exports from the confirmed model-spec.json."""
from pathlib import Path
import json, math, struct
import ezdxf
from ezdxf import units
from ezdxf.enums import TextEntityAlignment
from ezdxf.math import Vec3
from ezdxf.render import MeshBuilder, MeshVertexMerger
from ezdxf.acis import api as acis

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'downloads'
spec = json.loads((OUT / 'model-spec.json').read_text())
d = spec['dimensions']
assert d['elevationView'] == 'exterior', 'Expected the confirmed exterior layout'
mm = lambda x: round(x * 1000, 6)
W,D,H,T = [mm(d[k]) for k in ('width','depth','height','thickness')]
WW,WH,SILL,DH,DW = [mm(d[k]) for k in ('windowWidth','windowHeight','windowSill','doorHeight','doorWidth')]
SW,SD = mm(d['southWindow']['min'][0]), mm(d['southDoor']['min'][0])
EY = mm(-d['eastWindow']['max'][2])  # north-positive CAD Y; south corner at Y=0
assert (W,D,H,SW,SD,EY) == (7200,6000,3000,1200,4200,1200)
LAYERS = {'A-WALL':7,'A-WINDOW':4,'A-DOOR':30,'A-DIMS':8,'A-TEXT':7,'A-REFERENCE':8,
          'A-FLOOR':9,'A-WALL-N':7,'A-WALL-S':7,'A-WALL-E':7,'A-WALL-W':7,'A-WINDOW-TRIM':4,'A-MESH':7}
def new_doc():
    doc = ezdxf.new('R2010')
    doc.units = units.MM
    doc.header['$MEASUREMENT'] = 1
    doc.header['$LUNITS'] = 2
    doc.header['$LUPREC'] = 0
    doc.header['$LTSCALE'] = 1
    for name,color in LAYERS.items():
        doc.layers.new(name,dxfattribs={'color':color})
    doc.dimstyles.new('ROOM_MM',dxfattribs={'dimtxt':150,'dimasz':75,'dimexo':55,'dimexe':90,'dimgap':48,'dimdec':0,'dimtad':1,'dimlfac':1,'dimzin':8,'dimtih':0,'dimtoh':0})
    return doc
class Drawing:
    def __init__(self, doc, origin=(0,0)):
        self.m = doc.modelspace()
        self.ox,self.oy = origin
    def p(self,x,y): return (self.ox+x,self.oy+y)
    def poly(self,pts,layer='A-WALL',closed=True):
        return self.m.add_lwpolyline([self.p(*p) for p in pts],close=closed,dxfattribs={'layer':layer})
    def line(self,x1,y1,x2,y2,layer='A-WALL'):
        return self.m.add_line(self.p(x1,y1),self.p(x2,y2),dxfattribs={'layer':layer})
    def rect(self,x1,y1,x2,y2,layer='A-WALL'):
        return self.poly([(x1,y1),(x2,y1),(x2,y2),(x1,y2)],layer)
    def text(self,x,y,s,h=180,center=False,layer='A-TEXT'):
        e=self.m.add_text(s,dxfattribs={'height':h,'layer':layer})
        e.set_placement(self.p(x,y),align=TextEntityAlignment.MIDDLE_CENTER if center else TextEntityAlignment.LEFT)
        return e
    def dh(self,x1,x2,y,at):
        dim=self.m.add_linear_dim(base=self.p(x1,at),p1=self.p(x1,y),p2=self.p(x2,y),angle=0,dimstyle='ROOM_MM',dxfattribs={'layer':'A-DIMS'})
        dim.render()
    def dv(self,y1,y2,x,at):
        dim=self.m.add_linear_dim(base=self.p(at,y1),p1=self.p(x,y1),p2=self.p(x,y2),angle=90,dimstyle='ROOM_MM',dxfattribs={'layer':'A-DIMS'})
        dim.render()
    def chain_h(self,vals,y,at):
        for a,b in zip(vals,vals[1:]):self.dh(a,b,y,at)
    def chain_v(self,vals,x,at):
        for a,b in zip(vals,vals[1:]):self.dv(a,b,x,at)

def plan(doc, origin=(0,0)):
    g=Drawing(doc,origin)
    # Three connected wall polygons, split only at actual door/window apertures.
    g.poly([(SD+DW,-T),(W+T,-T),(W+T,EY),(W,EY),(W,0),(SD+DW,0)])
    g.poly([(W+T,EY+WW),(W+T,D+T),(-T,D+T),(-T,-T),(SW,-T),(SW,0),(0,0),(0,D),(W,D),(W,EY+WW)])
    g.rect(SW+WW,-T,SD,0)
    for k in (0,T/3,2*T/3,T): g.line(SW,-k,SW+WW,-k,'A-WINDOW')
    for x in (SW,SW+WW):g.line(x,-T,x,0,'A-WINDOW')
    for k in (0,T/3,2*T/3,T):g.line(W+k,EY,W+k,EY+WW,'A-WINDOW')
    for y in (EY,EY+WW):g.line(W,y,W+T,y,'A-WINDOW')
    # Door aperture has no leaf/swing. Dashed threshold is not a wall.
    for x in range(int(SD),int(SD+DW),150):g.line(x,-T/2,min(x+75,SD+DW),-T/2,'A-DOOR')
    g.dh(0,W,D+T,D+T+600);g.dv(0,D,-T,-T-650)
    g.chain_h([0,SW,SW+WW,SD,SD+DW,W],-T,-T-560)
    g.chain_v([0,EY,EY+WW,D],W+T,W+T+620)
    g.text(W/2,D/2+200,'43.20 m2',330,True)
    g.text(W/2,D/2-180,'CLEAR ROOM HEIGHT: 3000 mm',155,True)
    g.text(W/2,D-260,'NORTH WALL',155,True)
    g.text(260,D/2,'WEST WALL',155)
    g.text(SW+WW/2,230,'SOUTH WINDOW',145,True)
    g.text(SD+DW/2,230,'DOOR',145,True)
    g.text(W-1800,EY+WW/2,'EAST WINDOW',145)
    g.line(W-420,D-1150,W-420,D-550,'A-REFERENCE')
    g.poly([(W-420,D-460),(W-505,D-680),(W-335,D-680)],'A-REFERENCE')
    g.text(W-420,D-310,'N',160,True)
    g.text(0,D+T+1150,'01  FLOOR PLAN  |  NORTH UP',260)
    g.text(0,-T-1100,'CLEAR INTERNAL DIMENSIONS; WALL THICKNESS 200 mm',150)

def elevation(doc, side, origin=(0,0)):
    g=Drawing(doc,origin)
    width=D if side in ('east','west') else W
    haswin=side in ('south','east')
    wx=SW if side=='south' else EY
    if side=='south':
        # Trace actual wall silhouette: door is open at floor.
        g.poly([(0,0),(SD,0),(SD,DH),(SD+DW,DH),(SD+DW,0),(width,0),(width,H),(0,H)])
    else:g.rect(0,0,width,H)
    if haswin:
        g.rect(wx,SILL,wx+WW,SILL+WH,'A-WINDOW')
        g.line(wx,SILL,wx+WW,SILL+WH,'A-REFERENCE')
        g.dv(0,SILL,wx,wx-300);g.dv(SILL,SILL+WH,wx,wx-300)
        g.text(wx+WW/2,SILL+WH/2,'WINDOW',130,True)
    if side=='south':
        g.dv(0,DH,SD+DW,SD+DW+320)
        g.text(SD+DW/2,DH/2,'DOOR',130,True)
        g.chain_h([0,SW,SW+WW,SD,SD+DW,width],0,-600)
    elif side=='east':g.chain_h([0,wx,wx+WW,width],0,-600)
    else:g.text(width/2,H/2,'NO OPENINGS',180,True)
    g.dh(0,width,H,H+500);g.dv(0,H,0,-650)
    n={'south':'02','east':'03','north':'04','west':'05'}[side]
    g.text(0,H+1050,f'{n}  {side.upper()} ELEVATION  |  EXTERIOR VIEW',260)

def save(doc,name,center,height):
    vport=doc.set_modelspace_vport(height,center=center)
    if name.startswith('room-'):
        vport.dxf.direction=(1,-1,1)
        vport.dxf.target=(W/2,D/2,H/2)
        vport.dxf.center=(0,0)
        vport.dxf.render_mode=1
    path=OUT/name
    doc.saveas(path)
    re=ezdxf.readfile(path)
    audit=re.audit()
    assert not audit.errors, (name,audit.errors)
    assert not audit.fixes, (name,audit.fixes)
    assert re.units==units.MM
    return re

def box_mesh(pos,size):
    # Browser coordinates X east,Y up,Z south -> CAD X east,Y north,Z up.
    cx,cy,cz=[mm(v) for v in (pos[0],-pos[2],pos[1])]
    sx,sy,sz=[mm(v) for v in (size[0],size[2],size[1])]
    x0,x1=cx-sx/2,cx+sx/2;y0,y1=cy-sy/2,cy+sy/2;z0,z1=cz-sz/2,cz+sz/2
    mesh=MeshBuilder()
    mesh.vertices=[Vec3(v) for v in [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]]
    mesh.faces=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]
    return mesh
def bounds(vertices):
    return tuple(round(f(v[i] for v in vertices),3) for f in (min,max) for i in range(3))

def export():
    result={}
    for side in ['plan','south','east','north','west']:
        doc=new_doc()
        if side=='plan':plan(doc);ctr=(W/2,D/2);vh=9600
        else:elevation(doc,side);ctr=((D if side in ('east','west') else W)/2,H/2);vh=6200
        name=f'blueprint-{side}.dxf'
        re=save(doc,name,ctr,vh)
        ds=list(re.modelspace().query('DIMENSION'))
        result[name]={'dimensions':len(ds),'measurements_mm':sorted(round(abs(e.get_measurement()),3) for e in ds)}
    doc=new_doc()
    plan(doc)
    for side,o in [('south',(10500,3800)),('east',(20000,3800)),('north',(10500,-1800)),('west',(20000,-1800))]: elevation(doc,side,o)
    g=Drawing(doc);g.text(0,9000,'ROOM BLUEPRINT  |  1:1  |  ALL DIMENSIONS IN mm',400)
    g.text(0,-2450,'7.20 x 6.00 x 3.00 m clear;  door height 2105 mm (confirmed);  wall thickness 200 mm (assumed).',210)
    re=save(doc,'blueprint.dxf',(13000,3500),13000)
    result['blueprint.dxf']={'dimensions':len(re.modelspace().query('DIMENSION'))}
    # ACIS SAT solids are native 3DSOLID entities, individually editable.
    doc=new_doc();ms=doc.modelspace();expected=[]
    layers={'floor':'A-FLOOR','wall_north':'A-WALL-N','wall_south':'A-WALL-S','wall_east':'A-WALL-E','wall_west':'A-WALL-W','optional_frames':'A-WINDOW-TRIM'}
    doc.appids.new('ROOM_PART')
    for part in spec['parts']:
        mesh=box_mesh(part['position'],part['size'])
        solid=ms.add_3dsolid(dxfattribs={'layer':layers[part['group']]})
        acis.export_dxf(solid,[acis.body_from_mesh(mesh)])
        solid.set_xdata('ROOM_PART',[(1000,part['name'])])
        expected.append(bounds(mesh.vertices))
    re=save(doc,'room-3d.dxf',(W/2,D/2),10000)
    solids=list(re.modelspace().query('3DSOLID'))
    assert len(solids)==len(spec['parts'])
    recovered=[]
    for solid in solids:
        meshes=[mesh for body in acis.load_dxf(solid) for mesh in acis.mesh_from_body(body)]
        assert len(meshes)==1
        recovered.append(bounds(meshes[0].vertices))
    assert sorted(recovered)==sorted(expected),(recovered,expected)
    result['room-3d.dxf']={'native_3DSOLID_entities':len(solids),'bounds_mm':bounds([v for p in spec['parts'] for v in box_mesh(p['position'],p['size']).vertices])}
    # Direct conversion of the existing closed STL, preserving its triangulation.
    raw=(OUT/'room.stl').read_bytes();n=struct.unpack_from('<I',raw,80)[0];assert len(raw)==84+50*n
    mesh=MeshVertexMerger()
    for i in range(n):
        vals=struct.unpack_from('<12fH',raw,84+50*i)
        mesh.add_face([Vec3(vals[j:j+3]) for j in (3,6,9)])
    edges={}
    for face in mesh.faces:
        for a,b in zip(face,face[1:]+face[:1]):
            k=tuple(sorted((a,b)));edges[k]=edges.get(k,0)+1
    assert all(v==2 for v in edges.values())
    doc=new_doc();mesh.render_mesh(doc.modelspace(),dxfattribs={'layer':'A-MESH'})
    re=save(doc,'room-mesh.dxf',(W/2,D/2),10000)
    entity=re.modelspace().query('MESH').first
    assert len(entity.faces)==n and len(entity.vertices)==len(mesh.vertices)
    result['room-mesh.dxf']={'triangles':n,'vertices':len(mesh.vertices),'nonmanifold_edges':0,'bounds_mm':bounds(mesh.vertices)}
    for name,r in result.items():print(name,json.dumps(r))
if __name__=='__main__':export()
