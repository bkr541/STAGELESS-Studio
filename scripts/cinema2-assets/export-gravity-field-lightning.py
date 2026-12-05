"""Evaluate the supplied Geometry Nodes, exporting their arc motion for Cinema.
Run Blender --background --disable-autoexec SOURCE.blend --python THIS.py -- OUTPUT.bin
The source file is read only; its original node group is never edited or saved.
"""
import bpy
import hashlib
import json
import math
from pathlib import Path
import struct
import sys
from mathutils import Vector

output = Path(sys.argv[sys.argv.index('--') + 1])
group = bpy.data.node_groups['Lightning Arcs Generator'].copy()
group.name = 'Cinema Gravity Field export'
# Preserve the authored curve deformation, trimming and timing. Replace only the
# final tube conversion with profile-free edges so Three can pool the same tubes.
converter = group.nodes.new('GeometryNodeCurveToMesh')
group.links.new(group.nodes['Curve to Mesh'].inputs['Curve'].links[0].from_socket, converter.inputs['Curve'])
group.links.new(converter.outputs['Mesh'], next(n for n in group.nodes if n.bl_idname == 'NodeGroupOutput').inputs['Geometry'])
carrier = bpy.data.objects.new('Cinema lightning export', bpy.data.meshes.new('Export carrier'))
bpy.context.collection.objects.link(carrier)
modifier = carrier.modifiers.new('Authored lightning', 'NODES')
modifier.node_group = group
fps, frame_count, arc_count = 24, 48, 14
payload = bytearray(struct.pack('<4sIIII', b'GFAR', 1, fps, frame_count, arc_count))
point_count = 0
maximum = 0
for frame in range(frame_count):
    bpy.context.scene.frame_set(frame + 1)
    bpy.context.view_layer.update()
    evaluated = carrier.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    adjacent = [[] for _ in mesh.vertices]
    for edge in mesh.edges:
        a, b = edge.vertices
        adjacent[a].append(b)
        adjacent[b].append(a)
    visited, arcs = set(), {}
    for start in range(len(adjacent)):
        if start in visited or len(adjacent[start]) != 1:
            continue
        indices, previous, current = [], -1, start
        while current not in visited:
            visited.add(current)
            indices.append(current)
            next_indices = [i for i in adjacent[current] if i != previous]
            if not next_indices:
                break
            previous, current = current, next_indices[0]
        if len(indices) < 2:
            continue
        arc_id = mesh.attributes['PID'].data[indices[0]].value
        begin, end = mesh.vertices[indices[0]].co, mesh.vertices[indices[-1]].co
        axis = end - begin
        length = axis.length
        if length < .001:
            continue
        axis.normalize()
        side = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < .9 else Vector((0, 1, 0))).normalized()
        up = axis.cross(side).normalized()
        points = []
        for index in indices:
            delta = (mesh.vertices[index].co - begin) / length
            # grad is the generator's authored thickness envelope.
            radius = mesh.attributes['grad'].data[index].value
            points.extend((delta.dot(side), delta.dot(up), delta.dot(axis), max(0, min(1, radius))))
        assert all(math.isfinite(v) for v in points)
        arcs[arc_id] = points
    for arc_id in range(arc_count):
        points = arcs.get(arc_id, [])
        count = len(points) // 4
        maximum = max(maximum, count)
        payload.extend(struct.pack('<I', count))
        payload.extend(struct.pack('<' + 'f' * len(points), *points))
        point_count += count
    evaluated.to_mesh_clear()
output.parent.mkdir(parents=True, exist_ok=True)
output.write_bytes(payload)
source = Path(bpy.data.filepath)
record = {
    'sourceFile': source.name, 'sourceSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
    'sourceBytes': source.stat().st_size, 'sourceNodeGroup': 'Lightning Arcs Generator',
    'sourceAttribution': 'Owner-supplied artifact; embedded catalog description references Assets (By Bipro).',
    'license': 'No license field embedded in the supplied Geometry Nodes asset.',
    'blenderVersion': bpy.app.version_string, 'runtimePath': '/cinema2/geometry/' + output.name,
    'runtimeSha256': hashlib.sha256(payload).hexdigest(), 'runtimeBytes': len(payload),
    'format': 'GFAR v1: uint32 version/fps/frameCount/arcCount; per frame/arc uint32 pointCount, float32 x/y/z/thickness',
    'fps': fps, 'frameCount': frame_count, 'arcCount': arc_count, 'maxPointsPerArc': maximum,
    'totalPoints': point_count,
    'adaptation': 'Original default source geometry, node deformation, trimming and timing evaluated at frames 1–48. Each connected arc is expressed in its endpoint basis for attachment to orbiting Gravity Field fragments. No source file or node graph is saved.'
}
record_path = Path('assets/gravity-field/lightning.json')
record_path.write_text(json.dumps(record, indent=2) + '\n')
print(json.dumps(record))
