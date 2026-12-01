#!/usr/bin/env python3
"""Export the shared model.js geometry through Blender.

Run with Python. The script reads geometry from model.js and starts Blender.
No separately maintained geometry is used. GLB/OBJ/BLEND are in metres;
STL is a watertight union in millimetres, with a Z-up coordinate system.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
import struct
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'downloads'


def source_spec():
    code = """
import {pathToFileURL} from 'node:url';
const m = await import(pathToFileURL(process.argv[1]).href);
console.log(JSON.stringify({
  parameters: m.DEFAULTS,
  dimensions: m.roomSpec(m.DEFAULTS),
  parts: m.modelParts(m.DEFAULTS),
  materials: m.MATERIALS,
  coordinates: {browserAndGLB: '+X east, +Y up, +Z south; metres', blenderAndOBJ: '+X east, +Y north, +Z up; metres', STL: '+X east, +Y north, +Z up; millimetres'},
  assumptions: ['All dimensions are inner clear dimensions.', 'Exterior elevation layout confirmed by the user: south window west, south door east, east window south.', 'Door width 1.00 m and height 2.00 m confirmed by user.', 'Wall thickness is assumed to be 0.20 m and extends outwards.', 'Floor slab thickness is an illustrative 0.12 m.', 'Window trim is schematic; openings retain their clear dimensions.', 'No ceiling, glass, door leaf, or hinge direction was specified.'],
  southElevationChainMetres: [1.2, 1.2, 1.8, 1.0, 2.0],
  source: 'User-provided hand sketch, 2026-11-24'
}, null, 2));
"""
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code, str(ROOT / 'model.js')], text=True))


def watertight_union(parts):
    """Exact rectilinear union: partition at every box plane, emit boundary only."""
    bounds = []
    axes = [set(), set(), set()]
    for part in parts:
        low = [round(c - s / 2, 8) for c, s in zip(part['position'], part['size'])]
        high = [round(c + s / 2, 8) for c, s in zip(part['position'], part['size'])]
        bounds.append((low, high))
        for a in range(3):
            axes[a].update([low[a], high[a]])
    axes = [sorted(a) for a in axes]
    maps = [{value: i for i, value in enumerate(a)} for a in axes]
    filled = set()
    for low, high in bounds:
        starts = [maps[a][low[a]] for a in range(3)]
        ends = [maps[a][high[a]] for a in range(3)]
        for i in range(starts[0], ends[0]):
            for j in range(starts[1], ends[1]):
                for k in range(starts[2], ends[2]):
                    filled.add((i, j, k))
    vertices, faces, lookup = [], [], {}
    def vertex(indices):
        if indices not in lookup:
            x, y, z = [axes[a][indices[a]] for a in range(3)]
            lookup[indices] = len(vertices)
            vertices.append((x, -z, y))  # Blender: Z up.
        return lookup[indices]
    directions = [
        ((-1, 0, 0), [(0,0,0),(0,0,1),(0,1,1),(0,1,0)]),
        (( 1, 0, 0), [(1,0,0),(1,1,0),(1,1,1),(1,0,1)]),
        ((0,-1, 0), [(0,0,0),(1,0,0),(1,0,1),(0,0,1)]),
        ((0, 1, 0), [(0,1,0),(0,1,1),(1,1,1),(1,1,0)]),
        ((0, 0,-1), [(0,0,0),(0,1,0),(1,1,0),(1,0,0)]),
        ((0, 0, 1), [(0,0,1),(1,0,1),(1,1,1),(0,1,1)]),
    ]
    for i, j, k in sorted(filled):
        for direction, corners in directions:
            neighbor = (i + direction[0], j + direction[1], k + direction[2])
            if neighbor not in filled:
                faces.append([vertex((i+di,j+dj,k+dk)) for di,dj,dk in corners])
    return vertices, faces


def binary_stl(path, vertices, quads):
    triangles = []
    for a,b,c,d in quads:
        triangles.extend([(a,b,c),(a,c,d)])
    with path.open('wb') as f:
        f.write(b'Measured room; Z up; UNIT=MILLIMETRES; exact closed union'.ljust(80, b'\0'))
        f.write(struct.pack('<I', len(triangles)))
        for tri in triangles:
            points = [[v*1000 for v in vertices[i]] for i in tri]
            u = [points[1][i]-points[0][i] for i in range(3)]
            v = [points[2][i]-points[0][i] for i in range(3)]
            n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
            length = math.sqrt(sum(x*x for x in n))
            n = [x/length for x in n]
            f.write(struct.pack('<12fH', *n, *points[0], *points[1], *points[2], 0))
    return len(triangles)


def build_in_blender():
    import bpy
    import bmesh
    spec = json.loads((OUT / 'model-spec.json').read_text())
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'METERS'
    scene.unit_settings.scale_length = 1.0
    bpy.context.preferences.filepaths.save_version = 0
    scene['source'] = spec['source']
    scene['dimensions'] = 'Inner clear dimensions 7.20 x 6.00 x 3.00 m'
    scene['assumptions'] = ' | '.join(spec['assumptions'])
    materials = {}
    for key, info in spec['materials'].items():
        mat = bpy.data.materials.new(key + '_material')
        color = info['color']
        rgb = [((color >> shift) & 255)/255 for shift in [16,8,0]]
        # Three.js hex colors are sRGB inputs; Blender stores linear channels.
        rgb_linear = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in rgb]
        mat.diffuse_color = (*rgb_linear, 1)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*rgb_linear, 1)
        bsdf.inputs['Roughness'].default_value = info['roughness']
        bsdf.inputs['Metallic'].default_value = info['metalness']
        materials[key] = mat
    groups = {}
    root = bpy.data.objects.new('Measured_Room_7_2x6_0x3_0m', None)
    scene.collection.objects.link(root)
    root['units'] = 'metres'
    root['origin'] = 'Inner southwest floor corner'
    for part in spec['parts']:
        group_name = part['group']
        if group_name not in groups:
            group = bpy.data.objects.new(group_name, None)
            scene.collection.objects.link(group)
            group.parent = root
            groups[group_name] = group
        x,y,z = part['position']
        sx,sy,sz = part['size']
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x,-z,y))
        obj = bpy.context.object
        obj.name = part['name']
        obj.dimensions = (sx,sz,sy)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.data.materials.append(materials[part['material']])
        obj.parent = groups[group_name]
        obj['source_dimensions_metres'] = json.dumps(part['size'])
        obj['schematic_trim'] = part['group'] == 'optional_frames'
    # Prepare useful viewport without adding scene objects to the model.
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.shading.type = 'MATERIAL'
                space.region_3d.view_distance = 13
                space.region_3d.view_location = (3.6,3,1.1)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'room.blend'))
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'room.glb'), export_format='GLB', export_yup=True, export_cameras=False, export_lights=False, export_extras=True)
    bpy.ops.wm.obj_export(filepath=str(OUT / 'room.obj'), forward_axis='Y', up_axis='Z', global_scale=1.0, export_materials=True, export_uv=False, export_normals=True, export_object_groups=True)
    # Add clear unit metadata to the plain-text OBJ.
    objfile = OUT / 'room.obj'
    objfile.write_text('# UNITS: metres; X east, Y north, Z up\n' + objfile.read_text())
    vertices, faces = watertight_union(spec['parts'])
    union_mesh = bpy.data.meshes.new('Closed_union_validation')
    union_mesh.from_pydata(vertices, [], faces)
    union_mesh.update()
    bm = bmesh.new()
    bm.from_mesh(union_mesh)
    nonmanifold = sum(not edge.is_manifold for edge in bm.edges)
    assert nonmanifold == 0, f'Nonmanifold union: {nonmanifold}'
    assert all(face.calc_area() > 0 for face in bm.faces), 'Degenerate faces'
    volume = bm.calc_volume(signed=True)
    assert volume > 0, 'Wrong winding'
    bm.free()
    triangles = binary_stl(OUT / 'room.stl', vertices, faces)
    spec['verification'] = {
        'meshComponents': len(spec['parts']),
        'closedUnionVertices': len(vertices),
        'closedUnionTriangles': triangles,
        'closedUnionNonmanifoldEdges': nonmanifold,
        'solidVolumeCubicMetres': volume,
        'southChainSumMetres': sum(spec['southElevationChainMetres']),
        'outerBoundsMetresYUp': [[-.2,-.12,-6.2],[7.4,3,.2]],
        'clearWindowAperturesMetres': [spec['dimensions']['windowWidth'],spec['dimensions']['windowHeight']],
        'clearDoorApertureMetres': [spec['dimensions']['doorWidth'],spec['dimensions']['doorHeight']],
    }
    (OUT / 'model-spec.json').write_text(json.dumps(spec, ensure_ascii=False, indent=2)+'\n')
    print('MODEL_EXPORT_VERIFICATION ' + json.dumps(spec['verification']))


if __name__ == '__main__':
    if '--inside-blender' in sys.argv:
        build_in_blender()
    else:
        OUT.mkdir(parents=True, exist_ok=True)
        (OUT / 'model-spec.json').write_text(json.dumps(source_spec(), ensure_ascii=False, indent=2)+'\n')
        subprocess.run([shutil.which('blender') or '/Applications/Blender.app/Contents/MacOS/Blender', '--background', '--python', str(Path(__file__).resolve()), '--', '--inside-blender'], check=True)
